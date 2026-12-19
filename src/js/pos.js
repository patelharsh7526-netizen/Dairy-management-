"use strict";

const posRupeeSvg='<span class="rupee-svg" aria-hidden="true"><svg viewBox="0 0 24 32" width="18" height="24" style="display:block;height:0.78em;width:auto"><rect x="2" y="3" width="20" height="3.2" fill="#000"/><rect x="2" y="9.5" width="20" height="3.2" fill="#000"/><path d="M5 4.5 H11.5 C15.2 4.5 17.5 6.8 17.5 10.2 C17.5 13.8 15 16.5 10.5 16.8 H6.2 L17.8 29 H13.4 L3.5 17.5 V14.2 H10.2 C12.8 14.2 14.2 12.6 14.2 10.3 C14.2 8.2 12.8 7 10.2 7 H5 Z" fill="#000"/></svg></span>';

function vPosSlips(){
  const td=todayIso(),todaySlips=POS().slips.filter(s=>s.date===td),nextNo=POS().counters.nextSlipNo;
  const sp=S().pos,qTexts=['જમા','ઉધાર','દૂધ જમા','રોકડ','બચત'];
  return `<div class="card no-print" style="padding:12px 16px">
    <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
      <div class="qt-bar"><b style="font-size:12.5px">ઝડપી લખાણ:</b>${qTexts.map(t=>`<button type="button" class="btn sm ${sp.slip1.text===t&&sp.slip2.text===t?'primary':''}" data-pos-qt="${t}">${t}</button>`).join('')}</div>
      <div class="hint">Shortcuts: <b>F1</b> Slip 1 · <b>F2</b> Slip 2 · <b>Enter</b> Custom</div>
    </div>
  </div>
  <div class="pos-grid-3">
    <div class="slip-card">
      <div class="slip-card-head"><span class="slip-num-badge">1</span><div><b>₹${sp.slip1.amount} Slip</b><div class="hint">Counter Slip (F1)</div></div></div>
      <div style="display:flex;gap:6px;padding:10px 12px 0">
        <input type="text" id="pos-t1" value="${esc(sp.slip1.text)}" placeholder="Text" style="flex:1">
        <input type="number" id="pos-a1" value="${sp.slip1.amount}" style="width:76px;text-align:center">
      </div>
      <div class="slip-stage"><div class="paper-preview"><div class="pn gu">${esc(S().society.nameGu)}</div><div class="pa">₹${sp.slip1.amount}</div><div class="pl gu">${esc(sp.slip1.text)}</div><div class="pd"><span>Date: ${dmy(td)}</span><span>No: ${nextNo}</span></div></div></div>
      <div style="padding:0 12px 12px"><button type="button" class="btn success" style="width:100%" id="btn-pos-p1">🖨 Print ₹${sp.slip1.amount} Slip</button></div>
    </div>
    <div class="slip-card">
      <div class="slip-card-head"><span class="slip-num-badge">2</span><div><b>₹${sp.slip2.amount} Slip</b><div class="hint">Counter Slip (F2)</div></div></div>
      <div style="display:flex;gap:6px;padding:10px 12px 0">
        <input type="text" id="pos-t2" value="${esc(sp.slip2.text)}" placeholder="Text" style="flex:1">
        <input type="number" id="pos-a2" value="${sp.slip2.amount}" style="width:76px;text-align:center">
      </div>
      <div class="slip-stage"><div class="paper-preview"><div class="pn gu">${esc(S().society.nameGu)}</div><div class="pa">₹${sp.slip2.amount}</div><div class="pl gu">${esc(sp.slip2.text)}</div><div class="pd"><span>Date: ${dmy(td)}</span><span>No: ${nextNo}</span></div></div></div>
      <div style="padding:0 12px 12px"><button type="button" class="btn primary" style="width:100%" id="btn-pos-p2">🖨 Print ₹${sp.slip2.amount} Slip</button></div>
    </div>
    <div class="slip-card">
      <div class="slip-card-head"><span class="slip-num-badge">3</span><div><b>Custom Slip</b><div class="hint">Manual Amount (Enter)</div></div></div>
      <div class="numpad">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button type="button" data-pos-num="${n}">${n}</button>`).join('')}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px 12px 0">
        <input type="number" id="pos-a3" placeholder="Amount ₹" step="any">
        <input type="date" id="pos-d3" value="${td}">
      </div>
      <div style="padding:6px 12px 0"><input type="text" id="pos-t3" value="${esc(sp.customSlipText)}" style="width:100%"></div>
      <div class="slip-stage" style="min-height:110px;padding:8px"><div class="paper-preview" style="padding:8px 10px"><div class="pn gu" style="font-size:11px">${esc(S().society.nameGu)}</div><div class="pa" id="pos-pa3" style="font-size:26px">₹0</div><div class="pl gu" id="pos-pl3" style="font-size:14px">${esc(sp.customSlipText)}</div><div class="pd" style="font-size:10px"><span id="pos-pd3">Date: ${dmy(td)}</span><span>No: ${nextNo}</span></div></div></div>
      <div style="padding:0 12px 12px;margin-top:auto"><button type="button" class="btn" style="width:100%;background:var(--purple);color:#fff;border-color:var(--purple)" id="btn-pos-p3">🖨 Print Custom Slip</button></div>
    </div>
  </div>
  <div class="pos-split">
    <div class="card">
      <div class="toolbar"><h2>Today's Slips (${todaySlips.length}) <small>Total: ₹ ${fmt(sum(todaySlips,s=>s.amount),2)}</small></h2><span class="sp"></span><button type="button" class="btn sm success" id="btn-pos-daysum">📊 Day Summary</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th class="c">No</th><th class="c">Time</th><th class="l">Type</th><th class="l">Text</th><th>Amount</th><th class="c">Del</th></tr></thead>
        <tbody>${todaySlips.length?todaySlips.slice().reverse().map(s=>`<tr><td class="c"><b>${s.slipNo}</b></td><td class="c">${s.time.slice(0,5)}</td><td class="l">${esc(s.type)}</td><td class="l gu">${esc(s.text)}</td><td><b>₹ ${fmt(s.amount,2)}</b></td><td class="c"><button type="button" class="btn xs danger" data-pos-del="${s.id}">✕</button></td></tr>`).join(''):'<tr><td colspan="6" class="c">No slips printed today</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card">
      <div class="toolbar"><h2>📊 Today &amp; All-Time Summary</h2></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
        <div class="stat ok"><div class="lbl">Today (${todaySlips.length})</div><div class="val">₹ ${fmt(sum(todaySlips,s=>s.amount),2)}</div></div>
        <div class="stat"><div class="lbl">All-Time (${POS().slips.length})</div><div class="val">₹ ${fmt(sum(POS().slips,s=>s.amount),2)}</div></div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th class="l">Slip Type</th><th class="c">Today</th><th>Today ₹</th><th class="c">All</th><th>All ₹</th></tr></thead>
        <tbody>${['Slip 1','Slip 2','Custom'].map(tp=>{
          const tL=todaySlips.filter(x=>x.type===tp),aL=POS().slips.filter(x=>x.type===tp);
          return `<tr><td class="l"><b>${tp}</b></td><td class="c">${tL.length}</td><td>₹ ${fmt(sum(tL,x=>x.amount),2)}</td><td class="c">${aL.length}</td><td>₹ ${fmt(sum(aL,x=>x.amount),2)}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
      <div class="table-wrap" style="margin-top:10px"><table>
        <thead><tr><th class="l">Today By Amount</th><th class="c">Slips</th><th>Total ₹</th></tr></thead>
        <tbody>${(()=>{
          const byA={};todaySlips.forEach(s=>{byA[s.amount]=byA[s.amount]||{c:0,t:0};byA[s.amount].c++;byA[s.amount].t+=num(s.amount);});
          const ks=Object.keys(byA).map(Number).sort((a,b)=>a-b);
          return ks.length?ks.map(a=>`<tr><td class="l"><b>₹ ${fmt(a,2)}</b></td><td class="c">${byA[a].c}</td><td>₹ ${fmt(byA[a].t,2)}</td></tr>`).join(''):'<tr><td colspan="3" class="c">No slips today</td></tr>';
        })()}</tbody>
      </table></div>
    </div>
  </div>`;
}

function vPosMilk(){
  const td=todayIso(),rows=POS().milkSales.filter(r=>r.date===td);
  const rate=milkType==='ભેંસ'?S().pos.buffaloRate:S().pos.cowRate;
  const custs=[...new Set(POS().milkSales.map(r=>r.customerName).filter(Boolean))];
  return `<div class="milk-big-display">
    <div><small>Live Liters (L)</small><b id="mk-big-l">૦.૦</b></div>
    <div style="text-align:right"><small>Live Amount (₹)</small><b id="mk-big-a" style="color:#6ee7b7">૦.૦૦</b></div>
  </div>
  <div class="pos-split">
    <div class="card">
      <div class="toolbar"><h2 class="gu">🥛 સ્થાનિક દૂધ વેચાણ POS <small>Next Slip #${toGu(POS().counters.nextMilkNo)}</small></h2></div>
      <div style="display:grid;gap:10px">
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <b style="width:70px">પ્રકાર:</b>
          <div class="seg"><button type="button" class="${milkPay==='cash'?'active':''}" data-mk-pay="cash">રોકડ (R)</button><button type="button" class="${milkPay==='deposit'?'active':''}" data-mk-pay="deposit">ડિપોઝિટ (D)</button></div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <b style="width:70px">ગ્રાહક:</b>
          <input type="text" id="mk-cust" list="mk-cust-list" placeholder="ડિપોઝિટ માટે ગ્રાહકનું નામ" ${milkPay==='cash'?'disabled':''} style="flex:1">
          <datalist id="mk-cust-list">${custs.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <b style="width:70px">દૂધ:</b>
          <div class="seg"><button type="button" class="${milkType==='ભેંસ'?'active':''}" data-mk-type="ભેંસ">ભેંસ (B)</button><button type="button" class="${milkType==='ગાય'?'active':''}" data-mk-type="ગાય">ગાય (C)</button></div>
          <label style="display:inline-flex;align-items:center;gap:5px;font-weight:600;color:var(--warn)"><input type="checkbox" id="mk-smp"> સેમ્પલ દૂધ</label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px">
          <label><span>લીટર (L)</span><input type="number" id="mk-l" step="0.1" min="0" placeholder="0.0" style="width:100%"></label>
          <label><span>ભાવ (₹/L)</span><input type="number" id="mk-r" step="0.5" value="${rate}" style="width:100%"></label>
          <label><span>રકમ (₹)</span><input type="text" id="mk-a" readonly value="0.00" style="width:100%"></label>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn success" style="flex:2;height:40px;font-size:14px" id="btn-mk-add">✔ એડ અને પ્રિન્ટ (Add &amp; Print)</button>
          <button type="button" class="btn" style="flex:1;height:40px" id="btn-mk-dep">ડિપોઝિટ</button>
          <button type="button" class="btn" style="flex:1;height:40px" id="btn-mk-set">સેટિંગ્સ</button>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="toolbar"><h2 class="gu">આજની એન્ટ્રીઓ (${toGu(rows.length)}) <small>Total: ₹ ${fmt(sum(rows,r=>r.amount),2)}</small></h2><span class="sp"></span><button type="button" class="btn sm" id="btn-mk-ref">🔄 રિફ્રેશ</button></div>
      <div class="table-wrap"><table>
        <thead><tr><th class="c">નં</th><th class="l">ગ્રાહક</th><th class="c">દૂધ</th><th>લીટર</th><th>રકમ</th><th class="c">Del</th></tr></thead>
        <tbody>${rows.length?rows.slice().reverse().map(r=>`<tr><td class="c"><b>${toGu(r.serialNo)}</b></td><td class="l gu">${esc(r.customerName||'રોકડ')}</td><td class="c gu">${r.milkType}${r.isSample?' (સેમ્પલ)':''}</td><td>${toGu(Number(r.liters).toFixed(1))}</td><td>₹ ${toGu(Number(r.amount).toFixed(2))}</td><td class="c"><button type="button" class="btn xs danger" data-mk-del="${r.serialNo}">✕</button></td></tr>`).join(''):'<tr><td colspan="6" class="c">હજી કોઈ એન્ટ્રી નથી</td></tr>'}</tbody>
      </table></div>
    </div>
  </div>
  <div class="card" style="margin-top:14px">
    <div class="toolbar"><h2 class="gu">📊 આજની દૂધ સમરી (Today's Milk Summary)</h2><span class="sp"></span><span class="hint">All-time: ${toGu(POS().milkSales.length)} entries · ₹ ${toGu(sum(POS().milkSales,x=>x.amount).toFixed(2))}</span></div>
    <div class="table-wrap"><table>
      <thead><tr><th class="l">પ્રકાર (Category)</th><th class="c">ગ્રાહકો (Count)</th><th>લીટર (L)</th><th>રકમ (₹)</th></tr></thead>
      <tbody>${(()=>{
        const bCash=rows.filter(r=>r.milkType==='ભેંસ'&&r.paymentType==='cash'),bDep=rows.filter(r=>r.milkType==='ભેંસ'&&r.paymentType==='deposit');
        const cCash=rows.filter(r=>r.milkType==='ગાય'&&r.paymentType==='cash'),cDep=rows.filter(r=>r.milkType==='ગાય'&&r.paymentType==='deposit');
        const allCash=rows.filter(r=>r.paymentType==='cash'),allDep=rows.filter(r=>r.paymentType==='deposit'),smp=rows.filter(r=>r.isSample);
        const mkRow=(lbl,arr,cls='')=>`<tr class="${cls}"><td class="l gu"><b>${lbl}</b></td><td class="c">${toGu(arr.length)}</td><td>${toGu(sum(arr,x=>x.liters).toFixed(1))}</td><td>₹ ${toGu(sum(arr,x=>x.amount).toFixed(2))}</td></tr>`;
        return mkRow('ભેંસ — રોકડ',bCash)+mkRow('ભેંસ — ડિપોઝિટ',bDep)+mkRow('ગાય — રોકડ',cCash)+mkRow('ગાય — ડિપોઝિટ',cDep)+mkRow('કુલ રોકડ (Total Cash)',allCash,'total-row')+mkRow('કુલ ડિપોઝિટ (Total Deposit)',allDep,'total-row')+mkRow('સેમ્પલ દૂધ (Sample)',smp);
      })()}</tbody>
      <tfoot><tr><td class="l gu">કુલ સરવાળો (Grand Total)</td><td class="c">${toGu(rows.length)}</td><td>${toGu(sum(rows,x=>x.liters).toFixed(1))} L</td><td>₹ ${toGu(sum(rows,x=>x.amount).toFixed(2))}</td></tr></tfoot>
    </table></div>
  </div>`;
}

function getFilteredPosSlips(){
  return POS().slips.filter(s=>(!slipFilterDate||s.date===slipFilterDate)&&(!slipFilterType||s.type===slipFilterType)&&(!slipSearch||String(s.slipNo).includes(slipSearch))).slice().sort((a,b)=>{
    let r=0;
    if(slipSort==='date')r=(a.date+a.time).localeCompare(b.date+b.time)||a.slipNo-b.slipNo;
    else if(slipSort==='amount')r=a.amount-b.amount||a.slipNo-b.slipNo;
    else if(slipSort==='type')r=a.type.localeCompare(b.type)||a.slipNo-b.slipNo;
    else r=a.slipNo-b.slipNo;
    return slipSortAsc?r:-r;
  });
}

function renderPosSummaryResultsHtml(){
  const L=getFilteredPosSlips(),byDate={},byType={'Slip 1':{c:0,a:0},'Slip 2':{c:0,a:0},'Custom':{c:0,a:0}};
  POS().slips.forEach(s=>{byDate[s.date]=byDate[s.date]||{c:0,a:0};byDate[s.date].c++;byDate[s.date].a+=num(s.amount);});
  L.forEach(s=>{byType[s.type]=byType[s.type]||{c:0,a:0};byType[s.type].c++;byType[s.type].a+=num(s.amount);});
  const totAmt=sum(L,s=>s.amount);
  return `<div class="cards-grid no-print" style="margin-bottom:12px">
    <div class="stat-card"><small>Filtered Slips (${slipFilterDate?dmy(slipFilterDate):'All Dates'})</small><b>₹ ${fmt(totAmt,2)}</b><span class="sub">${L.length} slips matching filter</span></div>
    <div class="stat-card"><small>Slip 1 (₹${S().pos.slip1.amount})</small><b>₹ ${fmt(byType['Slip 1'].a,2)}</b><span class="sub">${byType['Slip 1'].c} slips</span></div>
    <div class="stat-card"><small>Slip 2 (₹${S().pos.slip2.amount})</small><b>₹ ${fmt(byType['Slip 2'].a,2)}</b><span class="sub">${byType['Slip 2'].c} slips</span></div>
    <div class="stat-card"><small>Custom Slips</small><b>₹ ${fmt(byType['Custom'].a,2)}</b><span class="sub">${byType['Custom'].c} slips</span></div>
  </div>
  <div class="pos-split" style="align-items:start">
    <div class="card">
      <div class="toolbar">
        <h2>📋 Slip Register <small>${L.length} slips · ₹ ${fmt(totAmt,2)}</small></h2>
      </div>
      <div class="table-wrap" style="max-height:460px;overflow-y:auto"><table>
        <thead><tr><th class="c">Slip No</th><th class="c">Date</th><th class="c">Time</th><th class="l">Type</th><th class="l">Text</th><th>Amount</th><th class="c no-print">Del</th></tr></thead>
        <tbody>${L.length?L.map(s=>`<tr><td class="c"><span class="mono" style="font-weight:800;padding:2px 7px;border-radius:6px;background:var(--surface-2);border:1px solid var(--line)">#${s.slipNo}</span></td><td class="c">${dmy(s.date)}</td><td class="c mono">${(s.time||'').slice(0,8)}</td><td class="l"><b>${esc(s.type)}</b></td><td class="l gu">${esc(s.text)}</td><td><b>₹ ${fmt(s.amount,2)}</b></td><td class="c no-print"><button type="button" class="btn xs danger" data-pos-del="${s.id}">✕</button></td></tr>`).join(''):'<tr><td colspan="7" class="c" style="padding:22px;color:var(--muted)">No slips found for current filter</td></tr>'}</tbody>
        <tfoot><tr><td colspan="5" class="l">Total (${L.length} Slips)</td><td>₹ ${fmt(totAmt,2)}</td><td class="no-print"></td></tr></tfoot>
      </table></div>
    </div>
    <div class="card no-print">
      <div class="toolbar"><h2>📅 Date-wise Summary <small>(Click date to filter)</small></h2></div>
      <div class="table-wrap" style="max-height:460px;overflow-y:auto"><table>
        <thead><tr><th class="l">Date</th><th class="c">Slips</th><th>Total ₹</th><th class="c">View</th></tr></thead>
        <tbody>${Object.keys(byDate).sort().reverse().map(d=>`<tr class="${d===slipFilterDate?'total-row':''}"><td class="l"><b>${dmy(d)}</b></td><td class="c">${byDate[d].c}</td><td><b>₹ ${fmt(byDate[d].a,2)}</b></td><td class="c"><button type="button" class="btn xs ${d===slipFilterDate?'primary':''}" data-pos-filterdate="${d}">Filter</button> <button type="button" class="btn xs" data-pos-opendate="${d}">Popup</button></td></tr>`).join('')||'<tr><td colspan="4" class="c">No dates yet</td></tr>'}</tbody>
      </table></div>
    </div>
  </div>`;
}

function vPosSummary(){
  return `<div class="card no-print" style="margin-bottom:12px">
    <div class="toolbar" style="margin-bottom:8px">
      <h2>🧾 Deposit Slip Summary &amp; Search</h2><span class="sp"></span>
      <button type="button" class="btn sm" id="btn-ps-th-list">🧾 Thermal List</button>
      <button type="button" class="btn success sm" id="btn-ps-th-sum">🧾 Thermal Summary</button>
      <button type="button" class="btn sm" id="btn-ps-csv">⬇ Export CSV</button>
      <button type="button" class="btn primary sm" id="btn-print-page">🖨 Print A4</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;align-items:end;background:var(--surface-2);padding:12px;border-radius:10px;border:1px solid var(--line)">
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted);display:block;margin-bottom:4px">🔍 Search Slip Number</label>
        <input type="text" id="ps-q" value="${esc(slipSearch)}" placeholder="Type Slip No (e.g. 121)..." autocomplete="off" style="width:100%;font-weight:700">
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted);display:block;margin-bottom:4px">📅 Filter by Date</label>
        <div style="display:flex;gap:4px">
          <button type="button" class="btn xs" id="btn-ps-prev" title="Previous Day">◀</button>
          <input type="date" id="ps-date" value="${slipFilterDate}" style="flex:1">
          <button type="button" class="btn xs" id="btn-ps-next" title="Next Day">▶</button>
        </div>
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted);display:block;margin-bottom:4px">🏷️ Slip Type</label>
        <select id="ps-type" style="width:100%"><option value="">All Types</option><option ${slipFilterType==='Slip 1'?'selected':''}>Slip 1</option><option ${slipFilterType==='Slip 2'?'selected':''}>Slip 2</option><option ${slipFilterType==='Custom'?'selected':''}>Custom</option></select>
      </div>
      <div>
        <label style="font-size:11px;font-weight:700;color:var(--muted);display:block;margin-bottom:4px">⇅ Sort Order</label>
        <div style="display:flex;gap:4px">
          <select id="ps-sort" style="flex:1"><option value="no" ${slipSort==='no'?'selected':''}>Slip No</option><option value="date" ${slipSort==='date'?'selected':''}>Date &amp; Time</option><option value="amount" ${slipSort==='amount'?'selected':''}>Amount</option><option value="type" ${slipSort==='type'?'selected':''}>Type</option></select>
          <button type="button" class="btn xs" id="btn-ps-dir">${slipSortAsc?'▲ Asc':'▼ Desc'}</button>
        </div>
      </div>
      <div style="display:flex;gap:6px">
        <button type="button" class="btn sm ${!slipFilterDate?'primary':''}" id="btn-ps-all" style="flex:1;justify-content:center">All Dates</button>
        <button type="button" class="btn sm" id="btn-ps-reset" style="flex:1;justify-content:center">Today / Reset</button>
      </div>
    </div>
  </div>
  <div id="pos-summary-results">${renderPosSummaryResultsHtml()}</div>`;
}

function vPosPasses(){
  const n=POS().counters.nextMealPassNo||1,td=todayIso();
  return `<div class="card">
    <div class="toolbar"><h2 class="gu">🍽️ સભાસદ ભોજન પાસ <small>Sequential Thermal Pass Printer</small></h2></div>
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end">
      <label><span>પાસ નંબર (Pass No)</span><input type="number" id="pass-no" min="1" value="${n}" style="width:120px;display:block;margin-top:4px"></label>
      <label><span>તારીખ (Date)</span><input type="date" id="pass-date" value="${td}" style="display:block;margin-top:4px"></label>
      <button type="button" class="btn success" id="btn-pass-print">🖨 Print Pass (Auto Next)</button>
    </div>
    <div class="pass-preview-box">
      <div class="gu" style="font-weight:800;font-size:15px">${esc(S().society.nameGu)}</div>
      <div class="gu" style="font-weight:800;font-size:19px;margin:10px 0">સભાસદ ભોજન પાસ</div>
      <div style="font-size:26px;font-weight:800;border-top:1px solid #000;border-bottom:1px solid #000;padding:6px 0">પાસ નં. <span id="pass-pv-no">${n}</span></div>
      <div class="gu" style="margin-top:8px;font-weight:600">તારીખ (સાંજે): <span id="pass-pv-dt">${dmy(td)}</span></div>
    </div>
  </div>`;
}

function printPosThermalDoc(title,sub,rows,total){
  $('#pos-print-area').innerHTML=`<div class="pos-rec-box"><div class="rt gu">${esc(title)}</div><div style="text-align:center;font-size:12px;font-weight:600;margin-bottom:6px">${esc(sub)}</div>${rows.map(r=>`<div class="rw"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}${total?`<div class="rw tot"><span>${esc(total[0])}</span><span>${esc(total[1])}</span></div>`:''}</div>`;
  triggerPosPrint();
}

function openPosDaySummary(){
  $('#pos-info-title').textContent='📊 Day Summary & Range Report';
  const td=todayIso();
  $('#pos-info-body').innerHTML=`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px">
    <button type="button" class="btn xs" data-pdr="today">Today</button>
    <button type="button" class="btn xs" data-pdr="yesterday">Yesterday</button>
    <button type="button" class="btn xs" data-pdr="7">7 Days</button>
    <button type="button" class="btn xs" data-pdr="month">This Month</button>
    <input type="date" id="pdr-f" value="${td}"><span>to</span><input type="date" id="pdr-t" value="${td}">
    <button type="button" class="btn xs primary" id="btn-pdr-run">View</button>
  </div><div id="pdr-out"></div>`;
  $('#pos-info-foot').innerHTML=`<button type="button" class="btn success" id="btn-pdr-print">🖨 Thermal Print</button><button type="button" class="btn" data-close-modal="pos-info-modal">Close</button>`;
  const runRange=()=>{
    const f=$('#pdr-f').value||td,to=$('#pdr-t').value||td;
    const L=POS().slips.filter(s=>s.date>=f&&s.date<=to);
    const byT={},byD={};
    L.forEach(s=>{byT[s.type]=byT[s.type]||{c:0,t:0};byT[s.type].c++;byT[s.type].t+=num(s.amount);byD[s.date]=byD[s.date]||{c:0,t:0};byD[s.date].c++;byD[s.date].t+=num(s.amount);});
    const tot=sum(L,s=>s.amount);
    posDayRes={f,to,L,byT,byD,tot};
    let h=`<div class="stats-row" style="margin-bottom:10px"><div class="stat"><div class="lbl">Period</div><div class="val" style="font-size:15px">${f===to?dmy(f):dmy(f)+' – '+dmy(to)}</div></div><div class="stat ok"><div class="lbl">Slips</div><div class="val">${L.length}</div></div><div class="stat"><div class="lbl">Total</div><div class="val">₹ ${fmt(tot,2)}</div></div></div>`;
    h+=`<div class="table-wrap"><table><thead><tr><th class="l">Type</th><th class="c">Slips</th><th>Total ₹</th></tr></thead><tbody>${Object.keys(byT).map(tp=>`<tr><td class="l"><b>${esc(tp)}</b></td><td class="c">${byT[tp].c}</td><td>₹ ${fmt(byT[tp].t,2)}</td></tr>`).join('')||'<tr><td colspan="3" class="c">No slips</td></tr>'}</tbody></table></div>`;
    if(f!==to&&Object.keys(byD).length)h+=`<div class="table-wrap" style="margin-top:10px"><table><thead><tr><th class="l">By Date</th><th class="c">Slips</th><th>Total ₹</th></tr></thead><tbody>${Object.keys(byD).sort().map(dt=>`<tr><td class="l">${dmy(dt)}</td><td class="c">${byD[dt].c}</td><td>₹ ${fmt(byD[dt].t,2)}</td></tr>`).join('')}</tbody></table></div>`;
    $('#pdr-out').innerHTML=h;
  };
  $('#btn-pdr-run').onclick=runRange;
  $$('[data-pdr]').forEach(b=>b.onclick=()=>{
    const d=new Date(),k=b.dataset.pdr;let f=td,to=td;
    if(k==='yesterday'){d.setDate(d.getDate()-1);f=to=d.toISOString().slice(0,10);}
    else if(k==='7'){d.setDate(d.getDate()-6);f=d.toISOString().slice(0,10);}
    else if(k==='month')f=td.slice(0,8)+'01';
    $('#pdr-f').value=f;$('#pdr-t').value=to;runRange();
  });
  $('#btn-pdr-print').onclick=()=>{
    if(!posDayRes||!posDayRes.L.length){toast('No slips in range');return;}
    const rows=Object.keys(posDayRes.byT).map(tp=>[`${tp} (${posDayRes.byT[tp].c})`,`Rs.${fmt(posDayRes.byT[tp].t,2)}`]);
    if(posDayRes.f!==posDayRes.to){rows.push(['— By Date —','']);Object.keys(posDayRes.byD).sort().forEach(dt=>rows.push([`${dmy(dt)} (${posDayRes.byD[dt].c})`,`Rs.${fmt(posDayRes.byD[dt].t,2)}`]));}
    printPosThermalDoc(S().society.nameGu,`Summary ${posDayRes.f===posDayRes.to?dmy(posDayRes.f):dmy(posDayRes.f)+' - '+dmy(posDayRes.to)}`,rows,['Total',`Rs.${fmt(posDayRes.tot,2)}`]);
  };
  runRange();$('#pos-info-modal').classList.remove('hidden');
}

function openPosDateSlips(dt){
  const L=POS().slips.filter(s=>s.date===dt);
  $('#pos-info-title').textContent=`Slip Entries — ${dmy(dt)}`;
  $('#pos-info-body').innerHTML=`<div class="table-wrap"><table><thead><tr><th class="c">No</th><th class="c">Time</th><th class="l">Type</th><th class="l">Text</th><th>Amount</th><th class="c">Del</th></tr></thead>
    <tbody>${L.map(s=>`<tr><td class="c"><b>${s.slipNo}</b></td><td class="c">${s.time}</td><td class="l">${esc(s.type)}</td><td class="l gu">${esc(s.text)}</td><td>₹ ${fmt(s.amount,2)}</td><td class="c"><button type="button" class="btn xs danger" data-pos-del="${s.id}" data-pos-reopen="${dt}">✕</button></td></tr>`).join('')||'<tr><td colspan="6" class="c">No slips</td></tr>'}</tbody></table></div>`;
  $('#pos-info-foot').innerHTML=`<button type="button" class="btn" data-close-modal="pos-info-modal">Close</button>`;
  $('#pos-info-modal').classList.remove('hidden');
}

function printPosSlip(amount,text,type,onDate){
  const td=todayIso(),no=type==='Test'?POS().counters.nextSlipNo-1:POS().counters.nextSlipNo++;
  if(type!=='Test')POS().slips.push({id:Date.now()+Math.random(),slipNo:no,date:td,time:nowHms(),type,text,amount:num(amount),slipDate:onDate||td});
  saveDB();
  $('#pos-print-area').innerHTML=`<div class="pos-slip-box"><div class="pn gu">${esc(S().society.nameGu)}</div><div class="pam">${posRupeeSvg}<span>${num(amount)}</span></div><div class="pl gu">${esc(text)}</div><div class="pd"><span>Date: ${dmy(onDate||td)}</span><span>No: ${type==='Test'?'TEST':no}</span></div></div>`;
  triggerPosPrint(()=>{if(curPage==='pos-slips')go('pos-slips');toast(`${type} ₹${amount} printed (Slip #${no})`);});
}

/* ==========================================================================
   7. MODULE 4: SABHASAD TRANSACTION MANAGER
   ========================================================================== */
const calcTxFee=amt=>amt>0?round2(Math.min(amt*(num(S().transactions.feeRatePercent)/100),num(S().transactions.feeMaxCap))):0;

