"use strict";

function vSettings(){
  const s=S(),years=Object.keys(P().pfYears).map(Number).sort((a,b)=>a-b),nextYear=Math.max(...years)+1;
  const dbKb=(new Blob([JSON.stringify(DB)]).size/1024).toFixed(1);
  const empCnt=P().employees.length,srCnt=SR().records.length,slipCnt=POS().slips.length,milkCnt=POS().milkSales.length,txCnt=TX().records.length;
  const lastBkp=DB.meta.lastBackupAt?new Date(DB.meta.lastBackupAt).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'Not backed up yet';
  return `<div class="card" style="padding:0;overflow:hidden;margin-bottom:16px">
    <div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);color:#fff;padding:16px 20px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div style="display:flex;align-items:center;gap:12px">
        <div style="width:40px;height:40px;border-radius:10px;background:rgba(59,130,246,.22);border:1px solid rgba(96,165,250,.35);display:flex;align-items:center;justify-content:center;font-size:20px">🗄️</div>
        <div>
          <h2 style="margin:0;font-size:17px;font-weight:800;color:#fff">All-in-One Unified Database &amp; Settings</h2>
          <div style="font-size:11.5px;color:#94a3b8;margin-top:2px">Normalized Schema v${DB.version} (<code style="color:#93c5fd">${DB.schema}</code>) • Auto-migrates v1 &amp; v2 backups</div>
        </div>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
        <span style="font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px;background:rgba(16,185,129,.18);color:#6ee7b7;border:1px solid rgba(52,211,153,.35)">● ${dbKb} KB Active</span>
        <span style="font-size:11.5px;font-weight:600;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,.08);color:#cbd5e1;border:1px solid rgba(255,255,255,.14)">Auto-Backup: ${esc(lastBkp)}</span>
      </div>
    </div>
    <div style="padding:16px 18px">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:10px;margin-bottom:14px">
        <div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase">👨‍💼 Dairy Payroll</div>
          <div style="font-size:16px;font-weight:800;margin-top:2px">${empCnt} Employees</div>
          <div class="hint">${years.length} PF Years (${years[0]}–${years[years.length-1]})</div>
        </div>
        <div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase">✍️ Sign Register</div>
          <div style="font-size:16px;font-weight:800;margin-top:2px">${srCnt} Farmers</div>
          <div class="hint">${SR().fileName?esc(SR().fileName):'Ready for import'}</div>
        </div>
        <div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase">🧾 POS Slips &amp; Milk</div>
          <div style="font-size:16px;font-weight:800;margin-top:2px">${slipCnt} Slips · ${milkCnt} Milk</div>
          <div class="hint">Meal Pass #${POS().counters.nextMealPassNo}</div>
        </div>
        <div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase">📑 Sabhasad Tx Ledger</div>
          <div style="font-size:16px;font-weight:800;margin-top:2px">${txCnt} Transactions</div>
          <div class="hint">Next ID: #${TX().nextId}</div>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:12px">
        <div style="background:var(--brand-soft);border:1px solid rgba(37,99,235,.25);border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:10px">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:var(--brand-ink)">💾 Download Unified Backup (.json)</div>
            <div class="hint" style="margin-top:3px">Saves all 4 modules, employee PF ledgers, POS slips, milk sales, transactions, settings &amp; shortcuts into one clean v2 JSON file.</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn primary" id="btn-u-backup" style="flex:1;justify-content:center">⬇ Download Backup (.json)</button><button type="button" class="btn" id="btn-open-autobackup" style="justify-content:center" title="Open userData/auto-backups folder">📁 Auto-Backups</button></div>
        </div>
        <div id="u-restore-dropzone" style="background:#ecfdf5;border:1.5px dashed #10b981;border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:10px">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:#065f46">📂 Restore Unified Backup (.json)</div>
            <div style="font-size:11.5px;color:#047857;margin-top:3px">Click below or drag &amp; drop any v1 or v2 Dairy Manager backup JSON here. Shows a record preview before restoring.</div>
          </div>
          <button type="button" class="btn ok" id="btn-u-restore" style="width:100%;justify-content:center">📂 Choose Backup File (.json)</button>
        </div>
        <div style="background:#fff1f2;border:1px solid #fecdd3;border-radius:12px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:10px">
          <div>
            <div style="font-size:13.5px;font-weight:800;color:#9f1239">↺ Reset Unified Database</div>
            <div style="font-size:11.5px;color:#be123c;margin-top:3px">Wipe all 4 modules' records to 0 (keeps Society &amp; Settings), or restore the full Vasna (Bo) 68 demo dataset.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn danger sm" id="btn-u-wipe-empty" style="flex:1;justify-content:center">🧹 Reset All Data (0)</button>
            <button type="button" class="btn sm" id="btn-u-reset" style="flex:1;justify-content:center;border-color:#fda4af;color:#9f1239;background:#fff">↺ Restore Demo Data</button>
          </div>
        </div>
      </div>
    </div>
  </div>
  <div class="card" style="margin-bottom:16px">
    <div class="toolbar" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
      <div>
        <h2 style="margin:0">☁️ Supabase Cloud Connection &amp; Desktop SQLite</h2>
        <div class="hint">Local-first SQLite in Windows userData + encrypted HTTPS multi-device sync</div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn sm" id="btn-sqlite-export">💾 Export .sqlite</button>
        <button type="button" class="btn sm" id="btn-sqlite-restore">📂 Restore .sqlite</button>
        <button type="button" class="btn sm primary" id="btn-cloud-sync-now">🔄 Sync Now</button>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:10px">
      <label><span>Supabase Project URL (HTTPS)</span><input type="url" id="cloud-url" placeholder="https://your-project.supabase.co" style="width:100%;margin-top:4px"></label>
      <label><span>Supabase Publishable / Anon Key (Public Client Key)</span><input type="text" id="cloud-anon" placeholder="sb_publishable_... or eyJhbGciOi..." style="width:100%;margin-top:4px"></label>
      <label><span>Operator Email</span><input type="email" id="cloud-email" placeholder="operator@vasnadairy.org" style="width:100%;margin-top:4px"></label>
      <label><span>Operator Password</span><input type="password" id="cloud-pass" placeholder="••••••••" style="width:100%;margin-top:4px"></label>
    </div>
    <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line-soft);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
      <div id="cloud-settings-status" class="hint">Desktop SQLite ready. Configure Supabase above for optional cloud sync.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn sm" id="btn-cloud-save-cfg">💾 Save Connection</button>
        <button type="button" class="btn sm" id="btn-cloud-test">🔌 Test Connection</button>
        <button type="button" class="btn sm ok" id="btn-cloud-signin">🔐 Sign In &amp; Sync</button>
        <button type="button" class="btn sm danger" id="btn-cloud-signout">Sign Out</button>
      </div>
    </div>
  </div>
  <div class="settings-grid">
    <div class="card">
      <div class="toolbar"><h2 class="gu">🏛️ Society &amp; Payroll Settings <small>Dairy Payroll • VASNA BO (68)</small></h2></div>
      <div class="setting-row"><div><b>Society Name (Gujarati)</b><div class="hint">Top heading for Payroll, POS Slips &amp; Meal Pass</div></div><input type="text" data-us="society.nameGu" value="${esc(s.society.nameGu)}" style="width:210px"></div>
      <div class="setting-row"><div><b>Society Name (English)</b><div class="hint">Heading for Bank Sign Register &amp; Reports</div></div><input type="text" data-us="society.nameEn" value="${esc(s.society.nameEn)}" style="width:210px"></div>
      <div class="setting-row"><div><b>Address / Branch</b></div><input type="text" data-us="society.address" value="${esc(s.society.address)}" style="width:210px"></div>
      <div class="setting-row"><div><b>Bank Statement Subtitle</b></div><input type="text" data-us="society.bankSubtitle" value="${esc(s.society.bankSubtitle)}" style="width:210px"></div>
      <div class="setting-row"><div><b>Employee Name Language</b><div class="hint">Print &amp; Sheet display language</div></div><select data-us="society.printNameLang"><option value="gu" ${s.society.printNameLang!=='en'?'selected':''}>Gujarati Only</option><option value="en" ${s.society.printNameLang==='en'?'selected':''}>English Only</option></select></div>
      <div class="setting-row"><div><b>Month / Date Display Language</b></div><select data-us="society.dateLang"><option value="en" ${s.society.dateLang!=='gu'?'selected':''}>English (OCT - 2026)</option><option value="gu" ${s.society.dateLang==='gu'?'selected':''}>Gujarati (ઓક્ટોબર - ૨૦૨૬)</option></select></div>
      <div class="setting-row"><div><b>PF Contribution Rate (%)</b></div><input type="number" step="any" class="num" data-us="payroll.pfRate" value="${s.payroll.pfRate}"></div>
      <div class="setting-row"><div><b>Bonus Multiplier (Months)</b></div><input type="number" step="0.5" class="num" data-us="payroll.bonusMultiplier" value="${s.payroll.bonusMultiplier}"></div>
    </div>
    <div class="card">
      <div class="toolbar"><h2 class="gu">⚡ Payroll Bulk Actions &amp; PF Tools</h2></div>
      <div class="setting-row"><div><b>Common Allowance (DA) Update</b><div class="hint">Copy Employee #1 DA (₹${fmt(P().employees[0]?P().employees[0].salary.allowance:11366)}) to all</div></div><button type="button" class="btn sm" id="set-bulk-da">⚡ Apply Common DA</button></div>
      <div class="setting-row"><div><b>Sync Monthly PF from Salary (24%)</b><div class="hint">Update each employee's Monthly PF</div></div><button type="button" class="btn sm" id="set-sync-pf">🔄 Sync Monthly PF</button></div>
      <div class="setting-row"><div><b>Recalculate Annual Bonus</b><div class="hint">Set all Bonus = (Basic + DA) × ${s.payroll.bonusMultiplier}</div></div><button type="button" class="btn sm" id="set-sync-bonus">⟳ Recalculate Bonus</button></div>
      <div class="setting-row"><div><b>PF Year Carry-Forward (${Math.max(...years)} → ${nextYear})</b><div class="hint">Create year ${nextYear} with closing balances</div></div><button type="button" class="btn sm primary" id="set-pf-carry">⏭ Add Year ${nextYear}</button></div>
      <div class="setting-row"><div><b>PF Sample Interest (${P().activePfYear})</b><div class="hint">Load or clear sample bank interest (₹44,567)</div></div><div style="display:flex;gap:6px"><button type="button" class="btn sm" id="set-load-int">📥 Load Sample</button><button type="button" class="btn sm danger" id="set-clear-int">✕ Clear</button></div></div>
      <div class="setting-row"><div><b>Sign Register Default Bank &amp; Shift</b></div><div style="display:flex;flex-direction:column;gap:4px;width:210px"><input type="text" data-us="signRegister.bankHeader" value="${esc(s.signRegister.bankHeader)}" placeholder="Bank Header"><input type="text" data-us="signRegister.dateShiftHeader" value="${esc(s.signRegister.dateShiftHeader)}" placeholder="Date &amp; Shift"></div></div>
      <div class="setting-row"><div><b>Sign Register Row Height</b></div><select data-us="signRegister.rowHeight"><option value="24px" ${s.signRegister.rowHeight==='24px'?'selected':''}>Compact (24px)</option><option value="30px" ${s.signRegister.rowHeight==='30px'?'selected':''}>Standard (30px)</option><option value="38px" ${s.signRegister.rowHeight==='38px'?'selected':''}>Spacious (38px)</option></select></div>
    </div>
    <div class="card">
      <div class="toolbar"><h2 class="gu">🧾 Deposit Slip &amp; Milk POS Settings</h2></div>
      <div class="setting-row"><div><b>Printer Name (Label)</b></div><input type="text" data-us="pos.printerName" value="${esc(s.pos.printerName)}" style="width:190px"></div>
      <div class="setting-row"><div><b>Milk Slip Title</b></div><input type="text" data-us="pos.milkTitle" value="${esc(s.pos.milkTitle)}" style="width:190px"></div>
      <div class="setting-row"><div><b>Slip 1 Text / Amount (₹)</b></div><div style="display:flex;gap:6px"><input type="text" data-us="pos.slip1.text" value="${esc(s.pos.slip1.text)}" style="width:110px"><input type="number" class="num" data-us="pos.slip1.amount" value="${s.pos.slip1.amount}" style="width:70px"></div></div>
      <div class="setting-row"><div><b>Slip 2 Text / Amount (₹)</b></div><div style="display:flex;gap:6px"><input type="text" data-us="pos.slip2.text" value="${esc(s.pos.slip2.text)}" style="width:110px"><input type="number" class="num" data-us="pos.slip2.amount" value="${s.pos.slip2.amount}" style="width:70px"></div></div>
      <div class="setting-row"><div><b>Custom Slip Default Text</b></div><input type="text" data-us="pos.customSlipText" value="${esc(s.pos.customSlipText)}" style="width:190px"></div>
      <div class="setting-row"><div><b>Buffalo / Cow Rate (₹/L)</b></div><div style="display:flex;gap:6px"><input type="number" step="0.5" class="num" data-us="pos.buffaloRate" value="${s.pos.buffaloRate}" style="width:70px"><input type="number" step="0.5" class="num" data-us="pos.cowRate" value="${s.pos.cowRate}" style="width:70px"></div></div>
      <div class="setting-row"><div><b>Slip Width (mm) / Shift X (mm)</b></div><div style="display:flex;gap:6px"><input type="number" class="num" data-us="pos.layout.widthMm" value="${s.pos.layout.widthMm}" style="width:70px"><input type="number" class="num" data-us="pos.layout.offsetXMm" value="${s.pos.layout.offsetXMm}" style="width:70px"></div></div>
      <div class="setting-row"><div><b>Font Sizes (Name / Amt / Text / Date px)</b></div><div style="display:flex;gap:4px"><input type="number" class="num" data-us="pos.layout.fontNamePx" value="${s.pos.layout.fontNamePx}" style="width:50px" title="Name"><input type="number" class="num" data-us="pos.layout.fontAmountPx" value="${s.pos.layout.fontAmountPx}" style="width:50px" title="Amount"><input type="number" class="num" data-us="pos.layout.fontTextPx" value="${s.pos.layout.fontTextPx}" style="width:50px" title="Text"><input type="number" class="num" data-us="pos.layout.fontDatePx" value="${s.pos.layout.fontDatePx}" style="width:50px" title="Date"></div></div>
      <div class="setting-row"><div><b>Slip Text Weight &amp; Test Print</b></div><div style="display:flex;gap:6px"><select data-us="pos.layout.boldText" style="width:100px"><option value="1" ${s.pos.layout.boldText?'selected':''}>Bold</option><option value="0" ${!s.pos.layout.boldText?'selected':''}>Medium</option></select><button type="button" class="btn sm" id="set-pos-test">🖨 Test Print</button></div></div>
      <div class="setting-row"><div><b>Direct Silent Print (No Preview)</b><div class="hint">Launch Chrome/Edge with <code>--kiosk-printing</code> on your POS PC for zero-preview printing.</div></div><span class="badge" style="background:var(--ok-soft);color:var(--ok)">80mm Ready</span></div>
    </div>
    <div class="card">
      <div class="toolbar"><h2>📑 Transaction Rules, Exports &amp; Database</h2></div>
      <div class="setting-row"><div><b>Tx Fee Rate (%) / Max Cap (₹)</b><div class="hint">fee = min(amount × rate%, cap)</div></div><div style="display:flex;gap:6px"><input type="number" step="0.001" class="num" data-us="transactions.feeRatePercent" value="${s.transactions.feeRatePercent}" style="width:70px"><input type="number" step="0.01" class="num" data-us="transactions.feeMaxCap" value="${s.transactions.feeMaxCap}" style="width:70px"></div></div>
      <div class="setting-row"><div><b>Recalculate All Old Tx Fees</b></div><button type="button" class="btn sm" id="set-tx-recalc">🔄 Recalculate Fees</button></div>
      <div class="setting-row"><div><b>Tx Report Paper &amp; App Theme</b></div><div style="display:flex;gap:6px"><select data-us="transactions.printPaper" style="width:120px">${['A4 portrait','A4 landscape','A3 portrait','A3 landscape'].map(x=>`<option ${s.transactions.printPaper===x?'selected':''}>${x}</option>`).join('')}</select><select data-us="society.theme" style="width:90px"><option value="light" ${s.society.theme==='light'?'selected':''}>Light</option><option value="dark" ${s.society.theme==='dark'?'selected':''}>Dark</option></select></div></div>
      <div class="setting-row"><div><b>Export Module CSVs</b></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn xs" id="set-exp-slips">⬇ Slips CSV</button><button type="button" class="btn xs" id="set-exp-milk">⬇ Milk CSV</button></div></div>
      <div class="setting-row"><div><b>Delete Tx by ID</b></div><div style="display:flex;gap:6px"><input type="number" id="set-del-txid" placeholder="ID" style="width:75px"><button type="button" class="btn xs danger" id="set-btn-del-txid">Delete</button></div></div>
      <div class="setting-row"><div><b>Delete Tx by Date Range / All</b></div><div style="display:flex;gap:4px;flex-wrap:wrap;align-items:center"><input type="date" id="set-del-txf" style="width:120px"><input type="date" id="set-del-txt" style="width:120px"><button type="button" class="btn xs danger" id="set-btn-del-txrange">Del Range</button><button type="button" class="btn xs danger" id="set-btn-del-txall">Del All Tx</button></div></div>
      <div class="setting-row"><div><b>POS Module Clear</b><div class="hint">Full Backup, Restore &amp; Reset are in the Database Hub above</div></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn xs danger" id="set-clr-milk">Clear Milk</button><button type="button" class="btn xs danger" id="set-clr-pos">Clear Slips+Milk</button></div></div>
    </div>
    <div class="card" id="card-sr-settings">
      <div class="toolbar"><h2 class="gu">✍️ Sign Register, BC OD &amp; Direct Email Settings</h2></div>
      <div class="setting-row"><div><b>BC OD Society Header</b></div><input type="text" data-us="signRegister.bcOd.societyHeader" value="${esc((s.signRegister.bcOd&&s.signRegister.bcOd.societyHeader)||'')}" style="width:230px"></div>
      <div class="setting-row"><div><b>BC OD Letter Title</b></div><input type="text" data-us="signRegister.bcOd.title" value="${esc((s.signRegister.bcOd&&s.signRegister.bcOd.title)||'')}" style="width:230px"></div>
      <div class="setting-row"><div><b>BC OD Chairman (ચેરમેન)</b></div><input type="text" data-us="signRegister.bcOd.chairman" value="${esc((s.signRegister.bcOd&&s.signRegister.bcOd.chairman)||'')}" style="width:230px"></div>
      <div class="setting-row"><div><b>BC OD Cashier (કેશિયર)</b></div><input type="text" data-us="signRegister.bcOd.cashier" value="${esc((s.signRegister.bcOd&&s.signRegister.bcOd.cashier)||'')}" style="width:230px"></div>
      <div class="setting-row"><div><b>BC OD Default Amount / Date</b></div><div style="display:flex;gap:6px"><input type="text" data-us="signRegister.bcOd.amount" value="${esc((s.signRegister.bcOd&&s.signRegister.bcOd.amount)||'2,00,000')}" style="width:110px"><input type="text" data-us="signRegister.bcOd.date" value="${esc((s.signRegister.bcOd&&s.signRegister.bcOd.date)||'30/11/2026')}" style="width:110px"></div></div>
      <div class="setting-row" style="flex-direction:column;align-items:stretch;gap:6px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <b>Saved Quick Email IDs</b>
          <div style="display:flex;gap:6px"><input type="email" id="set-sr-new-email" placeholder="Add email (e.g. borsad@kdccbank.in)" style="width:210px"><button type="button" class="btn sm primary" id="set-sr-add-email">+ Add</button></div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${((s.signRegister.emailConfig&&s.signRegister.emailConfig.savedEmails)||['borsad@kdccbank.in']).map(em=>`<span class="sr-email-chip"><span style="padding:4px 8px">${esc(em)}</span><button type="button" data-set-del-email="${esc(em)}" title="Remove" style="border-left:1px solid rgba(37,99,235,.2)">×</button></span>`).join('')}
        </div>
      </div>
      <div class="setting-row" style="flex-direction:column;align-items:stretch;gap:6px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div><b>Google Apps Script URL (1-Click Direct Email)</b><div class="hint">Paste your deployed Google Apps Script Web App URL</div></div>
          <span style="font-size:11px;padding:2px 8px;border-radius:999px;background:${(s.signRegister.emailConfig&&s.signRegister.emailConfig.appsScriptUrl)?'var(--ok-soft)':'var(--surface-2)'};color:${(s.signRegister.emailConfig&&s.signRegister.emailConfig.appsScriptUrl)?'var(--ok)':'var(--muted)'}">${(s.signRegister.emailConfig&&s.signRegister.emailConfig.appsScriptUrl)?'Configured':'Not Configured'}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <input type="url" id="set-sr-webhook-url" value="${esc((s.signRegister.emailConfig&&s.signRegister.emailConfig.appsScriptUrl)||'')}" placeholder="https://script.google.com/macros/s/.../exec" style="flex:1;min-width:200px;font-family:var(--mono)">
          <button type="button" class="btn sm primary" id="set-sr-save-webhook">Save URL</button>
          <button type="button" class="btn sm" id="set-sr-copy-gs">Copy Script</button>
        </div>
        <details>
          <summary style="font-size:11.5px;font-weight:700;cursor:pointer;color:var(--brand-ink)">View Google Apps Script Code</summary>
          <pre id="set-sr-gs-code" style="background:#0f172a;color:#e2e8f0;padding:10px;border-radius:8px;overflow:auto;font-size:11px;margin:6px 0 0">function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  var blob = Utilities.newBlob(
    Utilities.base64Decode(data.fileBase64),
    data.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    data.fileName
  );
  GmailApp.sendEmail(data.to, data.subject, data.body, {
    cc: data.cc || '',
    attachments: [blob]
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}</pre>
        </details>
      </div>
    </div>
  </div>`;
}

function openShortcutsModal(){
  const sc=S().shortcuts;
  $('#set-sc-enabled').checked=(sc.enabled!==false);
  const items=[
    ['slip1','Slip 1 Print','Deposit Slips',false],['slip2','Slip 2 Print','Deposit Slips',false],
    ['milkBuf','Buffalo Milk (ભેંસ)','Milk Sale POS',true],['milkCow','Cow Milk (ગાય)','Milk Sale POS',true],
    ['milkCash','Cash Pay (રોકડ)','Milk Sale POS',true],['milkDep','Deposit Pay (ડિપોઝિટ)','Milk Sale POS',true],
    ['mod1','Alt + Key → Dairy Payroll','',true],['mod2','Alt + Key → Sign Register','',true],
    ['mod3','Alt + Key → Slip & Milk POS','',true],['mod4','Alt + Key → Tx Manager','',true],
    ['newTx','Alt + Key → New Tx Entry','',true],['openSettings','Alt + Key → Settings','',true]
  ];
  $('#scm-body').innerHTML=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px 18px">${items.map(([k,lbl,sub,uc])=>`<div class="setting-row"><div><b>${lbl}</b>${sub?`<div class="hint">${sub}</div>`:''}</div><input type="text" readonly class="kram-inp" style="width:76px;cursor:pointer${uc?';text-transform:uppercase':''}" data-sc-key="${k}" value="${esc(sc.keys[k]||'')}"></div>`).join('')}</div>`;
  $('#set-sc-enabled').onchange=e=>{S().shortcuts.enabled=Boolean(e.target.checked);saveDB();toast(S().shortcuts.enabled?'Shortcuts enabled':'Shortcuts disabled');};
  $('#set-sc-reset').onclick=()=>{
    S().shortcuts={enabled:true,keys:{slip1:'F1',slip2:'F2',milkBuf:'b',milkCow:'c',milkCash:'r',milkDep:'d',mod1:'1',mod2:'2',mod3:'3',mod4:'4',openSettings:'s',newTx:'n'}};
    saveDB();openShortcutsModal();toast('Reset default shortcuts');
  };
  $$('#scm-body [data-sc-key]').forEach(inp=>{
    inp.onkeydown=ev=>{
      ev.preventDefault();ev.stopPropagation();
      if(['Shift','Control','Alt','Meta'].includes(ev.key))return;
      const val=ev.key.length===1?ev.key.toLowerCase():ev.key;
      S().shortcuts.keys[inp.dataset.scKey]=val;inp.value=val;saveDB();toast(`Shortcut updated to "${val.toUpperCase()}"`);
    };
  });
  $('#shortcuts-modal').classList.remove('hidden');
}

function handleUnifiedRestoreFile(file){
  if(!file)return;
  const r=new FileReader();
  r.onload=async ev=>{
    try{
      const raw=JSON.parse(ev.target.result);
      const src=(raw&&raw.data&&(raw.data.settings||raw.data.modules))?raw.data:raw;
      if(!(src&&src.settings&&(src.modules||src.payroll))){toast('Invalid unified backup JSON');return;}
      const norm=normalizeRestoredDB(raw);
      const summary=`File: ${file.name} | Schema v${norm.version} | Employees: ${norm.modules.payroll.employees.length} | Sign Register: ${norm.modules.signRegister.records.length} | Slips: ${norm.modules.pos.slips.length} | Milk: ${norm.modules.pos.milkSales.length} | Transactions: ${norm.modules.transactions.records.length}`;
      if(await uiConfirm('Restore Unified Backup?',`${summary}. Replace current database with this backup?`,false)){
        DB=norm;resetUiFilters();applyGlobalThemeAndVars();saveDB();go(curPage);toast('Restored Unified All-in-One Backup!');
      }
    }catch(err){toast('Invalid JSON file');}
  };
  r.readAsText(file);
}

/* ==========================================================================
   9. POST-RENDER BINDINGS, EVENT DELEGATION & KEYBOARD SHORTCUTS
   ========================================================================== */
