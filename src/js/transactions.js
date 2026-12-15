"use strict";

function filteredTx(){
  renumberTxByDate();return TX().records.filter(r=>(!txFrom||r.date>=txFrom)&&(!txTo||r.date<=txTo)&&(!txMember||r.sabhasadNo===Number(txMember))).slice().sort((a,b)=>(a.date<b.date?-1:a.date>b.date?1:(a.entryNo||a.id)-(b.entryNo||b.id)));
}

function vTxDash(){
  const now=new Date(),Y=now.getFullYear(),M=now.getMonth()+1,td=todayIso();
  const ym=`${Y}-${pad2(M)}`,fyY=M>=4?Y:Y-1,fyFrom=`${fyY}-04-01`,fyTo=`${fyY+1}-03-31`;
  const sumR=list=>({cnt:list.length,amt:sum(list,r=>r.amount),fee:sum(list,r=>r.fee)});
  const sTd=sumR(TX().records.filter(r=>r.date===td)),sMo=sumR(TX().records.filter(r=>r.date.startsWith(ym)));
  const sFy=sumR(TX().records.filter(r=>r.date>=fyFrom&&r.date<=fyTo)),sAll=sumR(TX().records);
  const months=[];
  for(let i=5;i>=0;i--){
    const d=new Date(Y,M-1-i,1),k=`${d.getFullYear()}-${pad2(d.getMonth()+1)}`;
    months.push({lbl:MONTHS[d.getMonth()].short,amt:sum(TX().records.filter(r=>r.date.startsWith(k)),r=>r.amount)});
  }
  const maxBar=Math.max(1,...months.map(m=>m.amt));
  const memMap={};
  TX().records.filter(r=>r.date>=fyFrom&&r.date<=fyTo).forEach(r=>{memMap[r.sabhasadNo]=(memMap[r.sabhasadNo]||0)+r.amount;});
  const topMem=Object.entries(memMap).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const recent=TX().records.slice().sort((a,b)=>b.id-a.id).slice(0,8);
  return `<div class="cards-grid">
    <div class="stat-card"><small>Today · ${dmy(td)}</small><b>₹ ${fmt(sTd.amt,2)}</b><span class="sub">${sTd.cnt} entries · Fee ₹ ${fmt(sTd.fee,2)}</span></div>
    <div class="stat-card"><small>${MONTHS[M-1].name} ${Y}</small><b>₹ ${fmt(sMo.amt,2)}</b><span class="sub">${sMo.cnt} entries · Fee ₹ ${fmt(sMo.fee,2)}</span></div>
    <div class="stat-card"><small>FY ${fyY}-${pad2((fyY+1)%100)}</small><b>₹ ${fmt(sFy.amt,2)}</b><span class="sub">${sFy.cnt} entries · Fee ₹ ${fmt(sFy.fee,2)}</span></div>
    <div class="stat-card"><small>All Time</small><b>₹ ${fmt(sAll.amt,2)}</b><span class="sub">${sAll.cnt} entries · Fee ₹ ${fmt(sAll.fee,2)}</span></div>
  </div>
  <div class="tx-layout">
    <div class="card">
      <div class="toolbar"><h2>Last 6 Months Collections</h2></div>
      <div class="bars">${months.map(m=>`<div class="bar-col"><small style="font-size:11px;font-weight:700">${m.amt?fmt(m.amt):'–'}</small><div class="bar-track"><div class="bar-fill" style="height:${Math.round(m.amt/maxBar*100)}%"></div></div><b style="font-size:12px">${m.lbl}</b></div>`).join('')}</div>
    </div>
    <div class="card">
      <div class="toolbar"><h2>Top Members (FY)</h2></div>
      <ol class="rank-list">${topMem.length?topMem.map(([s,a],i)=>`<li><span><b>#${i+1}</b> Sabhasad ${s}</span><b>₹ ${fmt(a,2)}</b></li>`).join(''):'<li class="hint">No entries yet</li>'}</ol>
    </div>
  </div>
  <div class="card">
    <div class="toolbar"><h2>Recent Entries <small>Click any row to edit</small></h2><span class="sp"></span><button type="button" class="btn sm primary" data-go="tx-entry">+ New Tx</button></div>
    <div class="table-wrap"><table>
      <thead><tr><th class="c">No.</th><th class="c">Date</th><th class="c">Sabhasad</th><th>Amount</th><th>Fee</th></tr></thead>
      <tbody>${recent.length?recent.map(r=>`<tr data-tx-edit="${r.id}" style="cursor:pointer"><td class="c"><b>#${r.entryNo||r.id}</b></td><td class="c">${dmy(r.date)}</td><td class="c"><b>${r.sabhasadNo}</b></td><td>₹ ${fmt(r.amount,2)}</td><td>₹ ${fmt(r.fee,2)}</td></tr>`).join(''):'<tr><td colspan="5" class="c">No entries yet</td></tr>'}</tbody>
    </table></div>
  </div>`;
}

function ntxWeekday(iso){try{return new Date(iso+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short'});}catch(e){return '';}}
function ntxRenderRecentHtml(rows){
  if(!rows.length)return `<div style="padding:32px 16px;text-align:center;color:var(--muted);font-size:12px">No transactions saved yet. Enter your first transaction on the left.</div>`;
  return rows.slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.entryNo||b.id)-(a.entryNo||a.id)).slice(0,12).map(r=>`
    <div class="ntx-rec-item" data-tx-edit="${r.id}" style="padding:11px 16px;border-bottom:1px solid var(--line-soft);display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;transition:background .12s">
      <div style="display:flex;align-items:center;gap:10px">
        <span class="mono" style="font-size:11.5px;font-weight:800;padding:4px 8px;border-radius:8px;background:var(--surface-2);color:var(--ink);border:1px solid var(--line)">#${r.entryNo||r.id}</span>
        <div>
          <div style="font-size:12.5px;font-weight:700;color:var(--ink)">Sabhasad No: ${r.sabhasadNo}</div>
          <div style="font-size:11px;color:var(--muted);font-weight:500">${dmy(r.date)} (${ntxWeekday(r.date)})</div>
        </div>
      </div>
      <div class="mono" style="text-align:right">
        <div style="font-size:12.5px;font-weight:800;color:var(--ink)">₹${fmt(r.amount,2)}</div>
        <div style="font-size:11px;font-weight:700;color:var(--ok)">Fee ₹${fmt(r.fee,2)}</div>
      </div>
    </div>`).join('');
}
function ntxBuildDayStatsHtml(d){
  const rows=TX().records,useD=/^\d{4}-\d{2}-\d{2}$/.test(d)?d:todayIso();
  const dayRows=rows.filter(r=>r.date===useD),mKey=useD.slice(0,7),monRows=rows.filter(r=>r.date.slice(0,7)===mKey);
  const [yr,mo]=mKey.split('-').map(Number),mName=MONTHS[(mo||1)-1].name;
  const dAmt=sum(dayRows,r=>r.amount),dFee=sum(dayRows,r=>r.fee),mAmt=sum(monRows,r=>r.amount),mFee=sum(monRows,r=>r.fee);
  return `<div>${dmy(useD)}: ${dayRows.length} ${dayRows.length===1?'entry':'entries'} · Amount ₹${fmt(dAmt,2)} · Fee ₹${fmt(dFee,2)}</div>
    <div style="color:var(--brand-ink);font-weight:700;margin-top:4px">${mName} ${yr}: ${monRows.length} ${monRows.length===1?'entry':'entries'} · Amount ₹${fmt(mAmt,2)} · Fee ₹${fmt(mFee,2)}</div>`;
}

function vTxEntry(){
  const td=todayIso(),rows=TX().records,rate=num(S().transactions.feeRatePercent),cap=num(S().transactions.feeMaxCap);
  return `<div class="tx-layout" style="align-items:start">
    <div class="card" style="padding:0;overflow:hidden">
      <div style="background:#0f172a;color:#fff;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
        <div style="display:flex;align-items:center;gap:10px">
          <div style="width:32px;height:32px;border-radius:8px;background:rgba(37,99,235,.28);border:1px solid rgba(96,165,250,.35);display:flex;align-items:center;justify-content:center;font-size:15px">📝</div>
          <div>
            <h2 style="margin:0;font-size:15px;font-weight:700;color:#fff">New Sabhasad Transaction Entry</h2>
            <div style="font-size:11px;color:#94a3b8;margin-top:2px">Fast keyboard entry • Press Enter to jump &amp; save</div>
          </div>
        </div>
        <span id="ntx-next-id" class="mono" style="font-size:11.5px;font-weight:700;background:#1e293b;color:#93c5fd;border:1px solid #334155;padding:4px 10px;border-radius:6px">Today Entry: #${getNextDailyTxNo(td)}</span>
      </div>
      <form id="form-new-tx" autocomplete="off" novalidate style="padding:18px">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
              <label for="ntx-date" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--muted)">Transaction Date *</label>
              <button type="button" id="btn-ntx-today" style="background:none;border:none;padding:0;color:var(--brand);font-size:11px;font-weight:600">set today</button>
            </div>
            <input type="date" id="ntx-date" value="${td}" required style="width:100%;padding:9px 11px;font-weight:600;background:var(--surface-2);border-radius:10px">
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
              <label for="ntx-sab" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--muted)">Sabhasad No (સભાસદ નં.) *</label>
              <span class="hint">Member ID</span>
            </div>
            <div style="position:relative">
              <input type="number" id="ntx-sab" min="1" step="1" inputmode="numeric" placeholder="e.g. 104" required class="mono" style="width:100%;padding:9px 11px;font-size:14.5px;font-weight:700;border-radius:10px">
              <span id="ntx-mem-hint" style="display:none;position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;background:var(--brand-soft);color:var(--brand-ink);border:1px solid rgba(37,99,235,.25);pointer-events:none"></span>
            </div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
              <label for="ntx-amt" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--muted)">Transaction Amount (₹) *</label>
              <span class="hint">Principal</span>
            </div>
            <input type="number" id="ntx-amt" min="0.01" step="0.01" inputmode="decimal" placeholder="Enter amount (e.g. 3500)" required class="mono" style="width:100%;padding:9px 11px;font-size:14.5px;font-weight:700;border-radius:10px">
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
              <label for="ntx-fee" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--muted)">Transaction Fee (₹)</label>
              <span style="font-size:11px;font-weight:700;color:var(--ok)">Auto-Calculated</span>
            </div>
            <input type="text" id="ntx-fee" readonly tabindex="-1" placeholder="0.00" aria-readonly="true" class="mono" style="width:100%;padding:9px 11px;font-size:14.5px;font-weight:800;color:#065f46;background:#ecfdf5;border:1px solid #6ee7b7;border-radius:10px;cursor:not-allowed">
          </div>
        </div>
        <div style="margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;gap:6px">
          <span class="hint" style="font-weight:600;margin-right:4px">Quick Amount:</span>
          ${[500,1000,2000,3500,4000,5000,10000].map(a=>`<button type="button" class="btn xs mono" data-ntx-qamt="${a}" style="font-weight:700">₹${a.toLocaleString('en-IN')}${a===4000?' (Cap)':''}</button>`).join('')}
        </div>
        <div style="margin-top:12px;background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:11px 13px">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px">
            <span id="ntx-fee-break" class="mono" style="font-weight:700">${rate}% of ₹0.00 = ₹0.00</span>
            <span id="ntx-fee-cap-status" style="font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;background:#d1fae5;color:#065f46">Standard ${rate}% rate (max cap ₹${fmt(cap,2)})</span>
          </div>
          <div style="width:100%;height:6px;background:var(--line);border-radius:999px;overflow:hidden;margin-top:8px">
            <div id="ntx-fee-bar" style="height:100%;width:0%;background:var(--brand);transition:width .15s ease"></div>
          </div>
        </div>
        <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap">
          <span id="ntx-form-msg" style="margin-right:auto;font-size:12.5px;font-weight:700" role="status" aria-live="polite"></span>
          <button type="button" class="btn" id="btn-ntx-clear">Clear Fields</button>
          <button type="submit" class="btn primary" id="btn-ntx-save">✔ Save Entry (Enter)</button>
        </div>
        <div id="ntx-day-stats" style="margin-top:14px;padding:11px 13px;background:var(--brand-soft);border:1px solid rgba(37,99,235,.22);border-radius:10px;font-size:12px;font-weight:600">
          ${ntxBuildDayStatsHtml(td)}
        </div>
      </form>
    </div>
    <div class="card" style="padding:0;overflow:hidden">
      <div style="background:var(--surface-2);padding:12px 16px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px">
        <div>
          <h3 style="margin:0;font-size:14px;font-weight:700">🕒 Recent Saved Entries</h3>
          <div class="hint">Click any row to edit or delete immediately</div>
        </div>
        <button type="button" class="btn xs" data-go="tx-summary" style="color:var(--brand-ink);font-weight:700">Full Register →</button>
      </div>
      <div id="ntx-recent-list" style="max-height:430px;overflow-y:auto">${ntxRenderRecentHtml(rows)}</div>
      <div style="background:var(--surface-2);padding:10px 16px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;font-size:11.5px;color:var(--muted)">
        <span id="ntx-recent-count">${rows.length} total ${rows.length===1?'record':'records'} in database</span>
        <button type="button" class="btn xs" data-go="tx-summary">View All →</button>
      </div>
    </div>
  </div>`;
}

function txSortOptions(){
  if(txView==='daily')return [['default','Date (Default)'],['entryNo','No. (Daily)'],['sabhasadNo','Sabhasad No'],['amount','Amount'],['fee','Fee']];
  if(txView==='dates')return [['default','Date (Default)'],['entries','Entries'],['amount','Amount'],['fee','Fee']];
  if(txView==='monthly')return [['default','Month (Default)'],['entries','Entries'],['amount','Amount'],['fee','Fee']];
  return [['default','Sabhasad No (Default)'],['entries','Entries'],['amount','Amount'],['fee','Fee']];
}
function txDefaultSortCol(){
  return txView==='daily'||txView==='dates'?'date':txView==='monthly'?'month':'sabhasadNo';
}
function txSortTh(col,label,cls=''){
  const defCol=txDefaultSortCol(),active=(txSort==='default'?defCol:txSort)===col;
  const arrow=active?(txSortAsc?' ▲':' ▼'):' ⇅';
  return `<th class="${cls}" data-tx-sort="${col}" style="cursor:pointer;user-select:none;white-space:nowrap" title="Sort by ${label}">${label}<span style="font-size:10px;opacity:${active?'1':'0.45'}">${arrow}</span></th>`;
}
function sortTxDailyRows(list){
  const dir=txSortAsc?1:-1,key=txSort==='default'?'date':txSort;
  return list.slice().sort((a,b)=>{
    let r=0;
    if(key==='entryNo')r=(a.entryNo||a.id)-(b.entryNo||b.id)||a.date.localeCompare(b.date);
    else if(key==='sabhasadNo')r=a.sabhasadNo-b.sabhasadNo||a.date.localeCompare(b.date)||(a.entryNo||a.id)-(b.entryNo||b.id);
    else if(key==='amount')r=a.amount-b.amount||a.date.localeCompare(b.date)||(a.entryNo||a.id)-(b.entryNo||b.id);
    else if(key==='fee')r=a.fee-b.fee||a.date.localeCompare(b.date)||(a.entryNo||a.id)-(b.entryNo||b.id);
    else r=a.date.localeCompare(b.date)||((a.entryNo||a.id)-(b.entryNo||b.id));
    return r*dir;
  });
}
function sortTxAggKeys(map,isNumKey){
  const dir=txSortAsc?1:-1,key=txSort;
  return Object.keys(map).sort((a,b)=>{
    let r=0;
    if(key==='entries')r=map[a].c-map[b].c;
    else if(key==='amount')r=map[a].a-map[b].a;
    else if(key==='fee')r=map[a].f-map[b].f;
    if(r===0)r=isNumKey?(Number(a)-Number(b)):a.localeCompare(b);
    return r*dir;
  });
}

function vTxSummary(){
  const list=filteredTx(),totAmt=sum(list,r=>r.amount),totFee=sum(list,r=>r.fee);
  let head='',body='';
  if(txView==='daily'){
    head=`<tr>${txSortTh('entryNo','No. (Daily)','c')}${txSortTh('date','Date','c')}${txSortTh('sabhasadNo','Sabhasad','c')}${txSortTh('amount','Amount')}${txSortTh('fee','Fee')}</tr>`;
    const sorted=sortTxDailyRows(list);
    const groupByDate=txSubtotals&&(txSort==='default'||txSort==='date');
    let lastD=null,dCnt=0,dAmt=0,dFee=0;const rowsHtml=[];
    sorted.forEach(r=>{
      if(groupByDate&&lastD&&lastD!==r.date){
        rowsHtml.push(`<tr class="total-row"><td class="c" colspan="3">Subtotal (${dmy(lastD)} · ${dCnt} entries)</td><td>₹ ${fmt(dAmt,2)}</td><td>₹ ${fmt(dFee,2)}</td></tr>`);
        dCnt=0;dAmt=0;dFee=0;
      }
      lastD=r.date;dCnt++;dAmt+=r.amount;dFee+=r.fee;
      rowsHtml.push(`<tr data-tx-edit="${r.id}" style="cursor:pointer"><td class="c"><b>#${r.entryNo||dCnt}</b></td><td class="c">${dmy(r.date)}</td><td class="c"><b>${r.sabhasadNo}</b></td><td>${fmt(r.amount,2)}</td><td>${fmt(r.fee,2)}</td></tr>`);
    });
    if(groupByDate&&lastD)rowsHtml.push(`<tr class="total-row"><td class="c" colspan="3">Subtotal (${dmy(lastD)} · ${dCnt} entries)</td><td>₹ ${fmt(dAmt,2)}</td><td>₹ ${fmt(dFee,2)}</td></tr>`);
    body=rowsHtml.join('');
  }else if(txView==='dates'){
    head=`<tr>${txSortTh('date','Date','c')}${txSortTh('entries','Entries','c')}${txSortTh('amount','Amount')}${txSortTh('fee','Fee')}</tr>`;
    const map={};list.forEach(r=>{const m=map[r.date]=map[r.date]||{c:0,a:0,f:0};m.c++;m.a+=r.amount;m.f+=r.fee;});
    body=sortTxAggKeys(map,false).map(d=>`<tr><td class="c">${dmy(d)}</td><td class="c">${map[d].c}</td><td>${fmt(map[d].a,2)}</td><td>${fmt(map[d].f,2)}</td></tr>`).join('');
  }else if(txView==='monthly'){
    head=`<tr>${txSortTh('month','Month','c')}${txSortTh('entries','Entries','c')}${txSortTh('amount','Amount')}${txSortTh('fee','Fee')}</tr>`;
    const map={};list.forEach(r=>{const k=r.date.slice(0,7),m=map[k]=map[k]||{c:0,a:0,f:0};m.c++;m.a+=r.amount;m.f+=r.fee;});
    body=sortTxAggKeys(map,false).map(k=>`<tr><td class="c">${k}</td><td class="c">${map[k].c}</td><td>${fmt(map[k].a,2)}</td><td>${fmt(map[k].f,2)}</td></tr>`).join('');
  }else{
    head=`<tr>${txSortTh('sabhasadNo','Sabhasad No','c')}${txSortTh('entries','Entries','c')}${txSortTh('amount','Amount')}${txSortTh('fee','Fee')}</tr>`;
    const map={};list.forEach(r=>{const m=map[r.sabhasadNo]=map[r.sabhasadNo]||{c:0,a:0,f:0};m.c++;m.a+=r.amount;m.f+=r.fee;});
    body=sortTxAggKeys(map,true).map(k=>`<tr><td class="c">${k}</td><td class="c">${map[k].c}</td><td>${fmt(map[k].a,2)}</td><td>${fmt(map[k].f,2)}</td></tr>`).join('');
  }
  const sortOpts=txSortOptions(),validSort=sortOpts.some(([v])=>v===txSort)?txSort:'default';
  return `<div class="card no-print">
    <div class="toolbar">
      <h2>Sabhasad Transaction Register</h2><span class="sp"></span>
      <input type="date" id="tx-from" value="${txFrom}"><span>→</span><input type="date" id="tx-to" value="${txTo}">
      <input type="number" id="tx-mem" value="${esc(txMember)}" placeholder="Sabhasad" style="width:100px">
      <button type="button" class="btn sm" data-tx-preset="today">Today</button>
      <button type="button" class="btn sm" data-tx-preset="month">This Month</button>
      <button type="button" class="btn sm" id="btn-tx-clear">All</button>
      <button type="button" class="btn sm" id="btn-tx-csv">⬇ CSV</button>
      <button type="button" class="btn primary sm" id="btn-print-page">🖨 Print</button>
    </div>
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
      <div class="seg">
        ${[['daily','Daily Detail'],['dates','Date-wise'],['monthly','Monthly'],['members','Member-wise']].map(([k,l])=>`<button type="button" class="${txView===k?'active':''}" data-tx-v="${k}">${l}</button>`).join('')}
      </div>
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px">
        <label for="tx-sort" style="font-size:12px;font-weight:700;color:var(--muted)">Sort:</label>
        <select id="tx-sort" style="min-width:155px">${sortOpts.map(([v,l])=>`<option value="${v}" ${validSort===v?'selected':''}>${l}</option>`).join('')}</select>
        <button type="button" class="btn sm" id="btn-tx-dir" title="Toggle Ascending / Descending">${txSortAsc?'▲ Ascending':'▼ Descending'}</button>
        ${txView==='daily'?`<label style="display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;margin-left:4px"><input type="checkbox" id="tx-subtotals" ${txSubtotals?'checked':''}> Show daily subtotals</label>`:''}
      </div>
    </div>
  </div>
  <div class="card">
    <div style="text-align:center;border-bottom:2px solid var(--ink);padding-bottom:8px;margin-bottom:10px">
      <div style="font-size:17px;font-weight:800" class="gu">${esc(S().society.nameGu)}</div>
      <div style="font-size:12.5px;font-weight:700">Sabhasad Transaction Register (${txView.toUpperCase()}) · ${list.length} Entries</div>
    </div>
    <div class="table-wrap"><table>
      <thead>${head}</thead>
      <tbody>${body||'<tr><td colspan="5" class="c">No records found</td></tr>'}</tbody>
      <tfoot><tr><td colspan="${txView==='daily'?3:2}" class="l">Grand Total (${list.length} entries)</td><td>₹ ${fmt(totAmt,2)}</td><td>₹ ${fmt(totFee,2)}</td></tr></tfoot>
    </table></div>
  </div>`;
}

/* ==========================================================================
   8. UNIFIED SETTINGS, DATABASE HUB & KEYBOARD SHORTCUTS
   ========================================================================== */
