'use strict';

function mergeByIdWithLww(localArr = [], remoteArr = [], idField = 'id') {
  const map = new Map();
  for (const item of remoteArr) {
    if (item && item[idField] != null) map.set(String(item[idField]), item);
  }
  for (const item of localArr) {
    if (item && item[idField] != null) {
      const key = String(item[idField]);
      if (!map.has(key)) {
        map.set(key, item);
      } else {
        const rem = map.get(key);
        const lTime = Date.parse(item.updatedAt || item.createdAt || 0) || 0;
        const rTime = Date.parse(rem.updatedAt || rem.createdAt || 0) || 0;
        if (lTime >= rTime) map.set(key, item);
      }
    }
  }
  return Array.from(map.values());
}

function resolveSnapshotConflict(localSnap, remoteSnap) {
  if (!remoteSnap) return { winner: 'local', merged: localSnap };
  if (!localSnap) return { winner: 'remote', merged: remoteSnap };

  const localTs = Date.parse(localSnap.updatedAt || 0) || 0;
  const remoteTs = Date.parse(remoteSnap.updatedAt || 0) || 0;
  const primary = remoteTs > localTs ? remoteSnap : localSnap;
  const secondary = remoteTs > localTs ? localSnap : remoteSnap;

  const merged = JSON.parse(JSON.stringify(primary));
  merged.updatedAt = new Date(Math.max(localTs, remoteTs, Date.now())).toISOString();

  // Union-merge append-oriented operational records by unique ID to prevent data loss across devices
  if (merged.modules && secondary.modules) {
    if (merged.modules.pos && secondary.modules.pos) {
      merged.modules.pos.slips = mergeByIdWithLww(
        localSnap.modules?.pos?.slips,
        remoteSnap.modules?.pos?.slips
      );
      merged.modules.pos.milkSales = mergeByIdWithLww(
        localSnap.modules?.pos?.milkSales,
        remoteSnap.modules?.pos?.milkSales
      );
    }
    if (merged.modules.transactions && secondary.modules.transactions) {
      merged.modules.transactions.records = mergeByIdWithLww(
        localSnap.modules?.transactions?.records,
        remoteSnap.modules?.transactions?.records
      );
    }
  }

  return {
    winner: remoteTs > localTs ? 'remote-merged' : 'local-merged',
    merged
  };
}

class SyncEngine {
  constructor({ store, client, onStatusChange }) {
    this.store = store;
    this.client = client;
    this.onStatusChange = typeof onStatusChange === 'function' ? onStatusChange : () => {};
    this.timer = null;
    this.isSyncing = false;
    this.maxRetries = 5;
  }

  startAutoSync(intervalMs = 60000) {
    this.stopAutoSync();
    this.timer = setInterval(() => {
      this.syncNow({ reason: 'auto' }).catch(() => {});
    }, intervalMs);
  }

  stopAutoSync() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async _withRetry(fn) {
    let attempt = 0;
    while (true) {
      try {
        return await fn();
      } catch (err) {
        if (err && err.statusCode === 401 && this.client.session?.refresh_token && attempt === 0) {
          await this.client.refreshSession();
          attempt++;
          continue;
        }
        attempt++;
        if (attempt >= 3) throw err;
        await new Promise((r) => setTimeout(r, Math.min(4000, 500 * Math.pow(2, attempt - 1))));
      }
    }
  }

  async syncNow({ reason = 'manual' } = {}) {
    if (this.isSyncing) return { ok: false, skipped: true, reason: 'already_syncing' };
    if (!this.client.isConfigured()) {
      return { ok: false, skipped: true, reason: 'not_configured' };
    }
    if (!this.client.isAuthenticated()) {
      return { ok: false, skipped: true, reason: 'not_authenticated' };
    }

    this.isSyncing = true;
    this.store.updateSyncState({ status: 'syncing' });
    this.onStatusChange(this.getStatus());

    try {
      const userId = this.client.session.user.id;
      const state = this.store.getSyncState();
      const pending = this.store.getPendingSyncQueue(25);

      // 1. Pull remote snapshot first for conflict resolution & multi-device merge
      const remoteRow = await this._withRetry(() => this.client.fetchLatestSnapshot(userId));
      const localSnap = this.store.getSnapshot();

      if (remoteRow && remoteRow.payload) {
        const { winner, merged } = resolveSnapshotConflict(localSnap, remoteRow.payload);
        if (winner === 'remote-merged' || !localSnap) {
          this.store.saveSnapshot(merged, { queueSync: false });
        }
      }

      // 2. Push pending local changes with duplicate-prevention client_uuid
      let pushedCount = 0;
      const latestSnap = this.store.getSnapshot();
      for (const item of pending) {
        if (item.retry_count >= this.maxRetries) continue;
        try {
          await this._withRetry(() =>
            this.client.upsertSnapshot({
              userId,
              deviceId: state.deviceId,
              clientUuid: item.client_uuid,
              updatedAt: latestSnap?.updatedAt || item.updated_at,
              snapshot: latestSnap
            })
          );
          this.store.markSynced(item.queue_id);
          pushedCount++;
        } catch (err) {
          this.store.markSyncError(item.queue_id, err.message);
          throw err;
        }
      }

      const now = new Date().toISOString();
      this.store.updateSyncState({
        lastSyncAt: now,
        lastPullAt: now,
        status: 'online'
      });
      const out = { ok: true, reason, pushedCount, syncedAt: now, state: this.getStatus() };
      this.onStatusChange(out.state);
      return out;
    } catch (err) {
      this.store.updateSyncState({ status: 'error' });
      const status = this.getStatus();
      status.lastError = err.message;
      this.onStatusChange(status);
      return { ok: false, error: err.message, state: status };
    } finally {
      this.isSyncing = false;
    }
  }

  getStatus() {
    const dbState = this.store.getSyncState();
    return {
      ...dbState,
      configured: this.client.isConfigured(),
      authenticated: this.client.isAuthenticated(),
      userEmail: this.client.session?.user?.email || null
    };
  }
}

module.exports = {
  SyncEngine,
  mergeByIdWithLww,
  resolveSnapshotConflict
};
