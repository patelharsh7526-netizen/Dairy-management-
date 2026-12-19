'use strict';

const https = require('https');
const { URL } = require('url');

class SupabaseClient {
  constructor(options = {}) {
    this.url = (options.url || '').replace(/\/+$/, '');
    this.anonKey = options.anonKey || '';
    this.session = options.session || null;
    this.transport = options.transport || https.request;
  }

  isConfigured() {
    return Boolean(this.url && this.anonKey && /^https:\/\//i.test(this.url));
  }

  isAuthenticated() {
    return Boolean(this.session && this.session.access_token && this.session.user && this.session.user.id);
  }

  configure({ url, anonKey }) {
    if (url && !/^https:\/\//i.test(url.trim())) {
      throw new Error('Supabase URL must use HTTPS (TLS certificate validation is always enforced).');
    }
    this.url = (url || '').trim().replace(/\/+$/, '');
    this.anonKey = (anonKey || '').trim();
  }

  setSession(session) {
    this.session = session || null;
  }

  _request(method, endpointPath, bodyObj = null, extraHeaders = {}, options = {}) {
    return new Promise((resolve, reject) => {
      if (!this.isConfigured()) {
        return reject(new Error('Cloud sync is not configured with HTTPS Supabase URL and Anon Key.'));
      }
      const fullUrl = new URL(this.url + endpointPath);
      const bodyStr = bodyObj !== null ? JSON.stringify(bodyObj) : null;
      const headers = {
        apikey: this.anonKey,
        'Content-Type': 'application/json',
        ...extraHeaders
      };
      if (!options.skipSessionAuthorization && this.session && this.session.access_token && !headers.Authorization) {
        headers.Authorization = `Bearer ${this.session.access_token}`;
      }
      if (bodyStr !== null) {
        headers['Content-Length'] = Buffer.byteLength(bodyStr, 'utf8');
      }

      const req = this.transport(
        {
          protocol: fullUrl.protocol,
          hostname: fullUrl.hostname,
          port: fullUrl.port || 443,
          path: fullUrl.pathname + fullUrl.search,
          method,
          headers,
          rejectUnauthorized: true
        },
        (res) => {
          const chunks = [];
          res.on('data', (d) => chunks.push(d));
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            let parsed = null;
            try {
              parsed = raw ? JSON.parse(raw) : null;
            } catch (_) {
              parsed = raw;
            }
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve({ status: res.statusCode, data: parsed });
            } else {
              const msg =
                (parsed && (parsed.error_description || parsed.message || parsed.msg || parsed.error)) ||
                `HTTP ${res.statusCode}`;
              const err = new Error(msg);
              err.statusCode = res.statusCode;
              reject(err);
            }
          });
        }
      );

      req.setTimeout(15000, () => {
        req.destroy(new Error('Cloud request timed out after 15s'));
      });
      req.on('error', reject);
      if (bodyStr !== null) req.write(bodyStr);
      req.end();
    });
  }

  _anonKeyHeaders() {
    if (this.anonKey.indexOf('sb_publishable_') === 0) return {};
    return { Authorization: `Bearer ${this.anonKey}` };
  }

  async testConnection() {
    if (!this.isConfigured()) {
      throw new Error("Enter a valid HTTPS Supabase URL and Anon Key first.");
    }
    // Check GoTrue settings endpoint (requires valid apikey & HTTPS)
    const res = await this._request("GET", "/auth/v1/settings", null, this._anonKeyHeaders(), {
      skipSessionAuthorization: true
    });
    return { ok: true, status: res.status };
  }

  async signInWithPassword(email, password) {
    const res = await this._request(
      'POST',
      '/auth/v1/token?grant_type=password',
      { email, password },
      this._anonKeyHeaders(),
      { skipSessionAuthorization: true }
    );
    this.session = res.data;
    return this.session;
  }

  async refreshSession() {
    if (!this.session || !this.session.refresh_token) {
      throw new Error('No refresh token available.');
    }
    const res = await this._request(
      'POST',
      '/auth/v1/token?grant_type=refresh_token',
      { refresh_token: this.session.refresh_token },
      this._anonKeyHeaders(),
      { skipSessionAuthorization: true }
    );
    this.session = res.data;
    return this.session;
  }

  async signOut() {
    try {
      if (this.isAuthenticated()) {
        await this._request('POST', '/auth/v1/logout', {});
      }
    } finally {
      this.session = null;
    }
  }

  async upsertSnapshot({ userId, deviceId, clientUuid, updatedAt, snapshot }) {
    const row = {
      user_id: userId,
      snapshot_key: 'main',
      device_id: deviceId,
      client_uuid: clientUuid,
      updated_at: updatedAt,
      payload: snapshot
    };
    return this._request(
      'POST',
      '/rest/v1/dairy_snapshots?on_conflict=user_id,snapshot_key',
      row,
      { Prefer: 'resolution=merge-duplicates,return=representation' }
    );
  }

  async fetchLatestSnapshot(userId) {
    const q = `/rest/v1/dairy_snapshots?user_id=eq.${encodeURIComponent(userId)}&snapshot_key=eq.main&select=*&limit=1`;
    const res = await this._request('GET', q, null);
    return Array.isArray(res.data) && res.data.length ? res.data[0] : null;
  }
}

module.exports = { SupabaseClient };
