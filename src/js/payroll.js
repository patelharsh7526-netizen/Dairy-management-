"use strict";

function salPeriodKey(yr,mo){
  return `${String(yr)}-${String(Number(mo)+1).padStart(2,'0')}`;
}
function calcSalary(e,yr,mo){
  const sl=yr!==undefined?getEmpYearSal(e.id,yr,mo):e.salary;
  const gross=num(sl.basic)+num(sl.allowance)+num(sl.bmc);
  const pfE=(num(sl.basic)+num(sl.allowance))*num(S().payroll.pfRate)/100;
  return {gross,pfE,pfD:pfE,pfT:pfE*2,net:gross-num(sl.loan)-num(sl.tax)-pfE};
}
function calcLeave(e){
  const total=sum(e.leave.periods,p=>num(p.months)*(num(p.basic)+num(p.allowance)));
  const daily=total/365;
  return {total,daily,pay:daily*num(e.leave.days)};
}
function getEmpYearSal(eid,yr,mo){
  const y=String(yr),ys=P().yearlySnapshots.salaries||{};
  if(mo!==undefined&&mo!==null){
    const mk=salPeriodKey(y,mo);
    if(ys[mk]&&ys[mk][String(eid)])return ys[mk][String(eid)];
  }
  if(ys[y]&&ys[y][String(eid)])return ys[y][String(eid)];
  const e=empById(eid);
  if(e&&e.leave&&Array.isArray(e.leave.periods)){
    const lp=e.leave.periods.find(p=>String(p.salYear)===y);
    if(lp&&(num(lp.basic)>0||num(lp.allowance)>0)){
      return {...e.salary,basic:num(lp.basic),allowance:num(lp.allowance)};
    }
  }
  return e?{...e.salary}:{basic:0,allowance:11366,bmc:0,loan:0,tax:150};
}
function syncLeaveWithTemplateAndSalary(forcePullFromSalary=false){
  const tpl=P().leaveSlabTemplate||[];
  P().employees.forEach(emp=>{
    if(!emp.leave)emp.leave={days:0,periods:[]};
    const oldPeriods=Array.isArray(emp.leave.periods)?emp.leave.periods:[];
    emp.leave.periods=tpl.map((t,idx)=>{
      const prev=oldPeriods[idx];
      const sl=getEmpYearSal(emp.id,t.salYear);
      if(!forcePullFromSalary&&prev&&String(prev.salYear)===String(t.salYear)&&(num(prev.basic)>0||num(prev.allowance)>0)){
        return {...t,basic:num(prev.basic),allowance:num(prev.allowance)};
      }
      return {...t,basic:num(sl.basic),allowance:num(sl.allowance)};
    });
  });
}
function getEmpBonus(e,yr){
  const sal=getEmpYearSal(e.id,yr),mult=num(S().payroll.bonusMultiplier)||2;
  const yb=P().yearlySnapshots.bonuses[String(yr)];
  if(!S().payroll.autoSyncBonus&&yb&&yb[String(e.id)]!==undefined)return {basic:sal.basic,allowance:sal.allowance,bonus:num(yb[String(e.id)])};
  return {basic:sal.basic,allowance:sal.allowance,bonus:Math.round((num(sal.basic)+num(sal.allowance))*mult)};
}
function ensurePfYear(yr){
  const k=String(yr);
  if(!P().pfYears[k])P().pfYears[k]={completedMonths:Array(12).fill(false),interestEntries:[]};
  return P().pfYears[k];
}
function computeAllPf(){
  sortEmps();
  const E=P().employees,years=Object.keys(P().pfYears).map(Number).sort((a,b)=>a-b);
  let open=E.map(e=>num(e.pf.openingBalance));
  const byYear={};
  years.forEach((yr,idx)=>{
    const cfg=ensurePfYear(yr),bal=open.slice(),empMonths=E.map(()=>[]);
    for(let m=0;m<12;m++){
      const done=Boolean(cfg.completedMonths[m]),st=bal.slice();
      const pfArr=E.map(e=>done?num(e.pf.monthlyContribution):0);
      const after=st.map((b,i)=>b+pfArr[i]);
      let run=after.slice(),intr=E.map(()=>0),sep=[];
      cfg.interestEntries.forEach((ev,gi)=>{
        if(+ev.month!==m)return;
        const basis=ev.basis==='before'?st:(ev.basis==='running'?run:after);
        const tot=sum(basis);
        const shares=E.map((_,i)=>tot?num(ev.amount)*basis[i]/tot:0);
        run=run.map((rb,i)=>rb+shares[i]);
        shares.forEach((sh,i)=>intr[i]+=sh);
        sep.push({gi,entryNumber:sep.length+1,amount:num(ev.amount),note:ev.note||'',shares,balancesAfterEntry:run.slice(),poolAfterEntry:sum(run)});
      });
      for(let i=0;i<E.length;i++)bal[i]=run[i];
      E.forEach((_,i)=>empMonths[i].push({monthIdx:m,isCompleted:done,open:st[i],pf:pfArr[i],afterPf:after[i],interest:intr[i],close:bal[i],separateEntries:sep}));
    }
    byYear[yr]={year:yr,carriedFrom:idx>0?years[idx-1]:null,opening:open.slice(),closing:bal.slice(),empMonths};
    open=bal.slice();
  });
  return {years,byYear};
}
function periodSelectorHtml(key){
  const pm=P().periodMeta[key]||{month:9,year:2026};
  return `<label>Month:<select data-pm-k="${key}" data-pm-f="month">${MONTHS.map((m,i)=>`<option value="${i}" ${i==pm.month?'selected':''}>${m.name} (${m.gu})</option>`).join('')}</select></label>
  <label>Year:<select data-pm-k="${key}" data-pm-f="year">${PERIOD_YEARS.map(y=>`<option value="${y}" ${y==pm.year?'selected':''}>${y}</option>`).join('')}</select></label>`;
}
const pHeader=(sub,badge)=>`<div class="print-only-header"><div class="p-soc gu">${esc(S().society.nameGu)}</div><div class="p-sub gu">${esc(sub)}</div><div class="p-badge gu">${esc(badge)}</div></div>`;
const pFooter=()=>`<div class="print-only-footer"><div>Prepared By (હિસાબનીશ)</div><div>Secretary (સેક્રેટરી સહી)</div><div>Chairman (ચેરમેન સહી)</div></div>`;

function vPayrollDash(){
  sortEmps();
  const E=P().employees,pfAll=computeAllPf(),yr=P().activePfYear||2026,pfMeta=pfAll.byYear[yr]||pfAll.byYear[pfAll.years[0]];
  const rows=E.map((e,i)=>{
    const s=calcSalary(e,P().periodMeta.regular.year,P().periodMeta.regular.month),b=getEmpBonus(e,P().periodMeta.bonus.year).bonus,l=calcLeave(e),pf=pfMeta.empMonths[i][11].close;
    return {e,net:Math.round(s.net),bonus:b,leave:Math.round(l.pay),pf};
  });
  return `<div class="cards-grid">
    <div class="stat-card"><small>Employees (કર્મચારી)</small><b>${E.length}</b><span class="sub">${esc(S().society.nameEn)}</span></div>
    <div class="stat-card"><small>Net Salary · ${esc(P().labels.regular)}</small><b>₹ ${fmt(sum(rows,r=>r.net))}</b><span class="sub">Bank Payable Total</span></div>
    <div class="stat-card"><small>Bonus · ${esc(P().labels.bonus)}</small><b>₹ ${fmt(sum(rows,r=>r.bonus))}</b><span class="sub">${S().payroll.bonusMultiplier}× (Basic + DA)</span></div>
    <div class="stat-card"><small>Leave Pay · ${esc(P().labels.leave)}</small><b>₹ ${fmt(sum(rows,r=>r.leave))}</b><span class="sub">365-Day Formula</span></div>
    <div class="stat-card"><small>PF Balance (${yr})</small><b>₹ ${fmt(sum(rows,r=>r.pf),2)}</b><span class="sub">Unified Ledger</span></div>
  </div>
  <div class="card">
    <div class="toolbar"><h2>Employee Overview <small class="gu">કર્મચારી સારાંશ પત્રક</small></h2><span class="sp"></span>
      <button type="button" class="btn sm" data-go="settings">⚙️ Unified Settings</button>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th class="c">ક્રમ</th><th class="l">Employee</th><th class="l">KDCC A/c No</th><th>Monthly PF</th><th>Net Salary</th><th>Bonus</th><th>Leave Pay</th><th>PF (${yr})</th><th class="c no-print">Payslip</th></tr></thead>
      <tbody>${rows.map(r=>`<tr>
        <td class="c"><b>${r.e.orderNo}</b></td><td class="name gu"><b>${esc(empName(r.e))}</b></td><td class="l">${esc(r.e.bankAccountNo)}</td>
        <td>₹ ${fmt(r.e.pf.monthlyContribution)}</td><td><b>₹ ${fmt(r.net)}</b></td><td><b>₹ ${fmt(r.bonus)}</b></td><td><b>₹ ${fmt(r.leave)}</b></td>
        <td class="calc strong">₹ ${fmt(r.pf,2)}</td>
        <td class="c no-print"><button type="button" class="btn sm" data-slip-eid="${r.e.id}">📄 Slip</button></td>
      </tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td class="l" colspan="2">Total</td><td>₹ ${fmt(sum(E,e=>e.pf.monthlyContribution))}</td><td>₹ ${fmt(sum(rows,r=>r.net))}</td><td>₹ ${fmt(sum(rows,r=>r.bonus))}</td><td>₹ ${fmt(sum(rows,r=>r.leave))}</td><td>₹ ${fmt(sum(rows,r=>r.pf),2)}</td><td class="no-print"></td></tr></tfoot>
    </table></div>
  </div>`;
}

function vPayrollSalary(){
  sortEmps();
  const yr=P().periodMeta.regular.year,mo=P().periodMeta.regular.month,mShort=MONTHS[mo].short;
  const tots=P().employees.reduce((a,e)=>{
    const sl=getEmpYearSal(e.id,yr,mo),c=calcSalary(e,yr,mo);
    a.gross+=c.gross;a.loan+=num(sl.loan);a.tax+=num(sl.tax);a.pfE+=c.pfE;a.pfD+=c.pfD;a.pfT+=c.pfT;a.net+=c.net;
    return a;
  },{gross:0,loan:0,tax:0,pfE:0,pfD:0,pfT:0,net:0});
  return `<div class="card">
    <div class="toolbar no-print">
      <h2>Salary Sheet <small class="gu">માસિક પગાર પત્રક (${esc(P().labels.regular)})</small></h2><span class="sp"></span>
      ${periodSelectorHtml('regular')}
      <button type="button" class="btn success" id="btn-save-sal">💾 Save ${mShort} ${yr}</button>
      <button type="button" class="btn primary" id="btn-save-sal-year">📅 Save All 12 Months (${yr})</button>
      <button type="button" class="btn" id="btn-print-page">🖨 Print</button>
    </div>
    ${pHeader('કર્મચારી માસિક પગાર પત્રક',P().labels.regular)}
    <div class="table-wrap"><table>
      <thead><tr><th class="c">ક્રમ</th><th class="l">Employee</th><th>Basic</th><th>Allowance</th><th>BMC</th><th>Gross</th><th>Loan</th><th>Tax</th><th>PF (${S().payroll.pfRate}%)</th><th>PF (Dairy)</th><th>Total PF</th><th>Net Salary</th><th class="c no-print">Slip</th></tr></thead>
      <tbody>${P().employees.map(e=>{
        const c=calcSalary(e,yr,mo),sl=getEmpYearSal(e.id,yr,mo);
        return `<tr>
          <td class="c"><b>${e.orderNo}</b></td><td class="name gu"><b>${esc(empName(e))}</b></td>
          <td><input type="number" class="num" data-sal-eid="${e.id}" data-sal-f="basic" value="${sl.basic}"></td>
          <td><input type="number" class="num" data-sal-eid="${e.id}" data-sal-f="allowance" value="${sl.allowance}"></td>
          <td><input type="number" class="num" data-sal-eid="${e.id}" data-sal-f="bmc" value="${sl.bmc}"></td>
          <td class="calc" id="sal-g-${e.id}">${fmt(c.gross)}</td>
          <td><input type="number" class="num" data-sal-eid="${e.id}" data-sal-f="loan" value="${sl.loan}"></td>
          <td><input type="number" class="num" data-sal-eid="${e.id}" data-sal-f="tax" value="${sl.tax}"></td>
          <td class="calc" id="sal-pe-${e.id}">${fmt(c.pfE,2)}</td>
          <td class="calc" id="sal-pd-${e.id}">${fmt(c.pfD,2)}</td>
          <td class="calc" id="sal-pt-${e.id}">${fmt(c.pfT,2)}</td>
          <td class="calc strong" id="sal-n-${e.id}">${fmt(c.net,2)}</td>
          <td class="c no-print"><button type="button" class="btn sm" data-slip-eid="${e.id}">Slip</button></td>
        </tr>`;
      }).join('')}</tbody>
      <tfoot><tr><td></td><td class="l" colspan="4">Total (${mShort} ${yr})</td><td id="sal-tg">${fmt(tots.gross)}</td><td id="sal-tloan">${fmt(tots.loan)}</td><td id="sal-ttax">${fmt(tots.tax)}</td><td id="sal-tpe">${fmt(tots.pfE,2)}</td><td id="sal-tpd">${fmt(tots.pfD,2)}</td><td id="sal-tpt">${fmt(tots.pfT,2)}</td><td id="sal-tn">${fmt(tots.net,2)}</td><td class="no-print"></td></tr></tfoot>
    </table></div>
    ${pFooter()}
  </div>`;
}

function vPayrollBank(){
  sortEmps();
  const names={regular:'Regular Salary (માસિક પગાર)',bonus:'Bonus (બોનસ)',leave:'Leave Pay (રજા પગાર)'};
  const amtFor=e=>bankType==='regular'?Math.round(calcSalary(e,P().periodMeta.regular.year,P().periodMeta.regular.month).net):bankType==='bonus'?Math.round(getEmpBonus(e,P().periodMeta.bonus.year).bonus):Math.round(calcLeave(e).pay);
  return `<div class="card">
    <div class="toolbar no-print">
      <label>Statement:<select id="pb-type">${Object.keys(names).map(k=>`<option value="${k}" ${bankType===k?'selected':''}>${names[k]}</option>`).join('')}</select></label>
      ${periodSelectorHtml(bankType)}
      <span class="sp"></span>
      <button type="button" class="btn" id="btn-pb-csv">⬇ CSV</button>
      <button type="button" class="btn primary" id="btn-print-page">🖨 Print Statement</button>
    </div>
    <div class="stmt-head">
      <div class="soc gu">${esc(S().society.nameGu)}</div>
      <div class="sub-soc">${esc(S().society.bankSubtitle)}</div>
      <div class="period-badge gu">${esc(P().labels[bankType])}</div>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th class="c">No</th><th class="l">KDCC Bank A/c No</th><th class="l">Employee Name</th><th>Final Amount (₹)</th><th class="c">Sign. (સહી)</th></tr></thead>
      <tbody>${P().employees.map(e=>`<tr><td class="c"><b>${e.orderNo}</b></td><td class="l">${esc(e.bankAccountNo)}</td><td class="l gu"><b>${esc(empName(e))}</b></td><td class="calc strong">₹ ${fmt(amtFor(e))}</td><td style="min-width:100px"></td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="3" class="l">Total Bank Payment</td><td>₹ ${fmt(sum(P().employees,amtFor))}</td><td></td></tr></tfoot>
    </table></div>
    <div class="stmt-footer"><div>Prepared By (હિસાબનીશ)</div><div>Secretary (સેક્રેટરી સહી)</div><div>Chairman (ચેરમેન સહી)</div></div>
  </div>`;
}

function vPayrollBonus(){
  sortEmps();
  const yr=P().periodMeta.bonus.year;
  return `<div class="card">
    <div class="toolbar no-print">
      <h2>Bonus Sheet <small class="gu">વાર્ષિક બોનસ પત્રક (${esc(P().labels.bonus)})</small></h2><span class="sp"></span>
      ${periodSelectorHtml('bonus')}
      <button type="button" class="btn success" id="btn-save-bonus">💾 Save ${yr} Bonus</button>
      <button type="button" class="btn" id="btn-print-page">🖨 Print</button>
    </div>
    ${pHeader('કર્મચારી વાર્ષિક બોનસ પત્રક',P().labels.bonus)}
    <div class="table-wrap"><table>
      <thead><tr><th class="c">ક્રમ</th><th class="l">Employee</th><th class="l">KDCC A/c No</th><th>Basic (${yr})</th><th>Allowance (${yr})</th><th>Basic + DA</th><th>Final Bonus (×${S().payroll.bonusMultiplier}) (₹)</th></tr></thead>
      <tbody>${P().employees.map(e=>{
        const b=getEmpBonus(e,yr);
        return `<tr><td class="c"><b>${e.orderNo}</b></td><td class="name gu"><b>${esc(empName(e))}</b></td><td class="l">${esc(e.bankAccountNo)}</td><td>₹ ${fmt(b.basic)}</td><td>₹ ${fmt(b.allowance)}</td><td class="calc">₹ ${fmt(b.basic+b.allowance)}</td><td><input type="number" class="num" data-bon-eid="${e.id}" value="${b.bonus}"></td></tr>`;
      }).join('')}</tbody>
      <tfoot><tr><td></td><td class="l" colspan="5">Total Bonus</td><td id="bon-tot">₹ ${fmt(sum(P().employees,e=>getEmpBonus(e,yr).bonus))}</td></tr></tfoot>
    </table></div>
    ${pFooter()}
  </div>`;
}

function vPayrollLeave(){
  sortEmps();
  syncLeaveWithTemplateAndSalary(false);
  const yr=P().periodMeta.leave.year,tpl=P().leaveSlabTemplate,tplSum=sum(tpl,t=>t.months);
  const availYrs=[...new Set([2023,2024,2025,2026,2027,2028,...Object.keys(P().yearlySnapshots?.salaries||{}).map(Number),...Object.keys(P().pfYears||{}).map(Number)])].sort((a,b)=>a-b);
  return `<div class="card">
    <div class="toolbar no-print">
      <h2>Leave Pay <small class="gu">રજા પગાર પત્રક (${esc(P().labels.leave)})</small></h2><span class="sp"></span>
      ${periodSelectorHtml('leave')}
      <button type="button" class="btn success" id="btn-save-leave">💾 Save ${yr} Leave</button>
      <button type="button" class="btn" id="btn-print-page">🖨 Print</button>
    </div>
    <div class="sal-save-bar no-print" style="flex-direction:column;align-items:stretch;gap:8px">
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
        <b class="gu" style="color:var(--brand-ink);font-size:12px">૧૨ મહિનાના ભાગ:</b>
        <button type="button" class="btn xs ${tpl.length===1?'primary':''}" data-lv-parts="1">1 ભાગ</button>
        <button type="button" class="btn xs ${tpl.length===2?'primary':''}" data-lv-parts="2">2 ભાગ</button>
        <button type="button" class="btn xs ${tpl.length===3?'primary':''}" data-lv-parts="3">3 ભાગ</button>
        <span style="font-size:11.5px;font-weight:700;padding:2px 8px;border-radius:6px;background:${tplSum===12?'var(--ok-soft)':'var(--danger-soft)'};color:${tplSum===12?'var(--ok)':'var(--danger)'}">કુલ: ${tplSum}/12m</span>
        <button type="button" class="btn xs primary" id="btn-lv-pull-sal" style="margin-left:auto">🔄 Load Basic &amp; DA from Salary Sheet</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px">
        ${tpl.map((t,ti)=>`<div style="display:inline-flex;align-items:center;gap:5px;padding:4px 8px;background:var(--surface);border:1px solid var(--line);border-radius:8px;font-size:11.5px">
          <b>ભાગ ${ti+1}:</b>
          <select data-lv-tpl="${ti}" data-lv-tf="salYear" style="padding:2px 5px;font-size:11.5px">${availYrs.map(y=>`<option value="${y}" ${t.salYear==y?'selected':''}>${y}</option>`).join('')}</select>
          <select data-lv-tpl="${ti}" data-lv-tf="fromMonth" style="padding:2px 5px;font-size:11.5px">${MONTHS.map((m,mi)=>`<option value="${mi}" ${t.fromMonth==mi?'selected':''}>${m.short}</option>`).join('')}</select>
          <span>થી</span>
          <select data-lv-tpl="${ti}" data-lv-tf="toMonth" style="padding:2px 5px;font-size:11.5px">${MONTHS.map((m,mi)=>`<option value="${mi}" ${t.toMonth==mi?'selected':''}>${m.short}</option>`).join('')}</select>
          <b style="color:var(--brand)">(${t.months}m)</b>
        </div>`).join('')}
      </div>
    </div>
    ${pHeader('કર્મચારી રજા પગાર ગણતરી પત્રક',P().labels.leave)}
    <div class="table-wrap"><table class="leave-table">
      <thead><tr><th class="c">ક્રમ</th><th class="l">કર્મચારી</th><th class="c">ગાળો</th><th class="c">મહિના</th><th>Basic</th><th>DA</th><th>માસિક ટોટલ</th><th>ગાળાનો કુલ</th><th>૧૨ મહિના કુલ (/365)</th><th class="c">રજાઓ</th><th>રજા પગાર (₹)</th></tr></thead>
      <tbody>${P().employees.map(e=>{
        const lv=calcLeave(e),n=e.leave.periods.length;
        return e.leave.periods.map((p,pi)=>`<tr>
          ${pi===0?`<td class="c" rowspan="${n}"><b>${e.orderNo}</b></td><td class="name gu" rowspan="${n}"><b>${esc(empName(e))}</b></td>`:''}
          <td class="c" style="font-size:11px;font-weight:600">${MONTHS[p.fromMonth||0].short}–${MONTHS[p.toMonth||0].short} ${p.salYear}</td>
          <td class="c"><input type="number" class="num-xs" data-lv-eid="${e.id}" data-lv-pi="${pi}" data-lv-f="months" value="${p.months}"></td>
          <td><input type="number" class="num-sm" data-lv-eid="${e.id}" data-lv-pi="${pi}" data-lv-f="basic" value="${p.basic}"></td>
          <td><input type="number" class="num-sm" data-lv-eid="${e.id}" data-lv-pi="${pi}" data-lv-f="allowance" value="${p.allowance}"></td>
          <td class="calc">${fmt(num(p.basic)+num(p.allowance))}</td>
          <td class="calc">${fmt(num(p.months)*(num(p.basic)+num(p.allowance)))}</td>
          ${pi===0?`<td class="calc" rowspan="${n}"><b>${fmt(lv.total)}</b><div class="hint" style="font-size:10.5px">÷365 = ₹${fmt(lv.daily,2)}/d</div></td>
            <td class="c" rowspan="${n}"><input type="number" step="0.5" class="num-xs" data-lv-days="${e.id}" value="${e.leave.days}"></td>
            <td class="calc strong" rowspan="${n}"><b style="color:var(--ok)">₹ ${fmt(Math.round(lv.pay))}</b></td>`:''}
        </tr>`).join('');
      }).join('')}</tbody>
      <tfoot><tr><td colspan="10" class="l">Total Leave Pay</td><td style="color:var(--ok)">₹ ${fmt(sum(P().employees,e=>Math.round(calcLeave(e).pay)))}</td></tr></tfoot>
    </table></div>
    ${pFooter()}
  </div>`;
}

function vPayrollPF(){
  const all=computeAllPf(),yr=P().activePfYear||2026,cfg=ensurePfYear(yr),meta=all.byYear[yr],E=P().employees,L=meta.empMonths;
  if(pfEmp!=='all'&&!E.some(e=>e.id==pfEmp))pfEmp='all';
  let upTo=-1;for(let i=0;i<12;i++)if(cfg.completedMonths[i])upTo=i;
  let tbl='';
  if(pfEmp==='all'){
    let body=`<tr><td class="l"><b>Opening (01/01/${yr})</b></td>${E.map((_,i)=>`<td class="c">—</td><td class="strong">${fmt(meta.opening[i],2)}</td>`).join('')}<td class="c">—</td><td class="strong">${fmt(sum(meta.opening),2)}</td></tr>`;
    for(let m=0;m<12;m++){
      const done=cfg.completedMonths[m];
      body+=`<tr class="${done?'':'pending-row'}"><td class="l"><b>${MONTHS[m].short}</b></td>
        ${E.map((_,i)=>`<td class="calc">${done?fmt(L[i][m].pf):'0'}</td><td class="calc">${fmt(L[i][m].afterPf,2)}</td>`).join('')}
        <td class="calc">${done?fmt(sum(E,(_,i)=>L[i][m].pf)):'0'}</td><td class="calc strong">${fmt(sum(E,(_,i)=>L[i][m].afterPf),2)}</td></tr>`;
      (L[0]?L[0][m].separateEntries:[]).forEach(ev=>{
        body+=`<tr class="int-row"><td class="l gu">↳ વ્યાજ (${fmt(ev.amount)})</td>${E.map((_,i)=>`<td>${fmt(ev.shares[i],2)}</td><td class="strong">${fmt(ev.balancesAfterEntry[i],2)}</td>`).join('')}<td>${fmt(ev.amount,2)}</td><td class="strong">${fmt(ev.poolAfterEntry,2)}</td></tr>`;
      });
    }
    tbl=`${pHeader('કર્મચારી પી.એફ. અને વ્યાજ જમા ખાતાવહી',`વર્ષ ${yr}`)}
    <table class="pf-all-table">
      <thead><tr><th class="l" rowspan="2">Month (${yr})</th>${E.map(e=>`<th class="c gu" colspan="2">#${e.orderNo} ${esc(empName(e))}</th>`).join('')}<th class="c gu" colspan="2">કુલ સરવાળો</th></tr>
      <tr class="sub-head">${E.map(()=>`<th class="c">PF/વ્યાજ</th><th class="c">સિલક</th>`).join('')}<th class="c">PF/વ્યાજ</th><th class="c">સિલક</th></tr></thead>
      <tbody>${body}</tbody>
      <tfoot><tr><td class="l"><b>આખર સિલક</b></td>${E.map((_,i)=>`<td colspan="2" style="color:var(--ok)">₹ ${fmt(L[i][11].close,2)}</td>`).join('')}<td colspan="2" style="color:var(--ok)">₹ ${fmt(sum(E,(_,i)=>L[i][11].close),2)}</td></tr></tfoot>
    </table>${pFooter()}`;
  }else{
    const idx=E.findIndex(x=>x.id==pfEmp),e=E[idx],rows=L[idx];
    tbl=`${pHeader(`પી.એફ. ખાતાવહી — #${e.orderNo} ${empName(e)}`,`વર્ષ ${yr}`)}
    <table><thead><tr><th class="l">Month (${yr})</th><th class="c">PF Credit</th><th>Open Bal</th><th>PF Deposit</th><th>Interest</th><th>Close Bal</th></tr></thead>
    <tbody>${MONTHS.map((m,mi)=>{
      const r=rows[mi];
      return `<tr class="${r.isCompleted?'':'pending-row'}"><td class="l"><b>${m.name}</b></td><td class="c"><input type="checkbox" data-pf-m="${mi}" ${r.isCompleted?'checked':''}></td><td class="calc">${fmt(r.open,2)}</td><td class="calc">${r.isCompleted?'+ ₹ '+fmt(r.pf):'0'}</td><td class="calc">${r.interest?fmt(r.interest,2):'—'}</td><td class="calc strong">₹ ${fmt(r.close,2)}</td></tr>`;
    }).join('')}</tbody>
    <tfoot><tr><td class="l" colspan="3">Closing Balance (${yr})</td><td>+ ₹ ${fmt(sum(rows,r=>r.pf))}</td><td>+ ₹ ${fmt(sum(rows,r=>r.interest),2)}</td><td>₹ ${fmt(rows[11].close,2)}</td></tr></tfoot></table>${pFooter()}`;
  }
  return `<div class="card">
    <div class="toolbar no-print">
      <h2>PF Ledger <small class="gu">પી.એફ. ખાતાવહી (${yr})</small></h2><span class="sp"></span>
      <label>Year:<select id="pf-yr-sel">${all.years.map(y=>`<option value="${y}" ${y==yr?'selected':''}>${y}</option>`).join('')}</select></label>
      <label>Credit Up To:<select id="pf-upto-sel"><option value="-1" ${upTo===-1?'selected':''}>0 Months</option>${MONTHS.map((m,i)=>`<option value="${i}" ${upTo===i?'selected':''}>${m.name}</option>`).join('')}</select></label>
      <label>Employee:<select id="pf-emp-sel"><option value="all" ${pfEmp==='all'?'selected':''}>All Employees</option>${E.map(e=>`<option value="${e.id}" ${e.id==pfEmp?'selected':''}>#${e.orderNo} ${esc(empName(e))}</option>`).join('')}</select></label>
      <button type="button" class="btn sm" id="btn-pf-int-toggle">💰 Interest (${cfg.interestEntries.length})</button>
      <button type="button" class="btn success" id="btn-print-page">🖨 Print</button>
    </div>
    <div class="no-print ${P().pfShowInterestPanel||cfg.interestEntries.length?'':'hidden'}" style="margin-bottom:12px;padding:10px;background:var(--warn-soft);border:1px solid rgba(180,83,9,.3);border-radius:10px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <b class="gu" style="color:var(--warn)">બેંક વ્યાજ જમા (${yr} · Total: ₹ ${fmt(sum(cfg.interestEntries,x=>x.amount),2)})</b>
        <button type="button" class="btn xs primary" id="btn-pf-add-int">+ Add Interest</button>
      </div>
      ${cfg.interestEntries.map((x,i)=>`<div class="ev">
        <span class="ev-badge">#${i+1}</span>
        <select data-ev-i="${i}" data-ev-f="month">${MONTHS.map((m,mi)=>`<option value="${mi}" ${mi==x.month?'selected':''}>${m.name}</option>`).join('')}</select>
        <input type="number" step="any" class="num" data-ev-i="${i}" data-ev-f="amount" value="${x.amount}" placeholder="Amount">
        <input type="text" data-ev-i="${i}" data-ev-f="note" value="${esc(x.note)}" placeholder="Note" style="width:120px">
        <select data-ev-i="${i}" data-ev-f="basis"><option value="after" ${x.basis==='after'?'selected':''}>After PF</option><option value="before" ${x.basis==='before'?'selected':''}>Before PF</option><option value="running" ${x.basis==='running'?'selected':''}>Running</option></select>
        <button type="button" class="btn xs danger" data-ev-del="${i}">✕</button>
      </div>`).join('')}
    </div>
    <div class="table-wrap">${tbl}</div>
  </div>`;
}

function vPayrollEmp(){
  sortEmps();
  const E=P().employees;
  return `<div class="card">
    <div class="toolbar no-print"><h2>Employees <small class="gu">કર્મચારી યાદી અને માસિક PF</small></h2><span class="sp"></span>
      <button type="button" class="btn sm" id="btn-apply-kram">↕ Apply Kram Order</button>
      <button type="button" class="btn primary" id="btn-open-add-emp">+ Add Employee</button>
    </div>
    <div class="table-wrap"><table>
      <thead><tr><th class="c">ક્રમ</th><th class="c no-print">Order</th><th class="l">Gujarati Name</th><th class="l">English Name</th><th class="l">KDCC A/c No</th><th>Monthly PF</th><th>PF Opening</th><th class="c no-print">Del</th></tr></thead>
      <tbody>${E.map((e,idx)=>`<tr>
        <td class="c"><input type="number" class="kram-inp" data-emp-eid="${e.id}" data-emp-f="orderNo" value="${e.orderNo}"></td>
        <td class="c no-print"><button type="button" class="btn xs" data-emp-mv="${e.id}" data-dir="-1" ${idx===0?'disabled':''}>▲</button> <button type="button" class="btn xs" data-emp-mv="${e.id}" data-dir="1" ${idx===E.length-1?'disabled':''}>▼</button></td>
        <td><input type="text" class="gu" data-emp-eid="${e.id}" data-emp-f="nameGu" value="${esc(e.nameGu)}" style="width:155px"></td>
        <td><input type="text" data-emp-eid="${e.id}" data-emp-f="nameEn" value="${esc(e.nameEn)}" style="width:190px"></td>
        <td><input type="text" data-emp-eid="${e.id}" data-emp-f="bankAccountNo" value="${esc(e.bankAccountNo)}" style="width:130px"></td>
        <td><input type="number" class="num" data-emp-eid="${e.id}" data-emp-f="pf.monthlyContribution" value="${e.pf.monthlyContribution}"></td>
        <td><input type="number" step="0.01" class="num" data-emp-eid="${e.id}" data-emp-f="pf.openingBalance" value="${e.pf.openingBalance}"></td>
        <td class="c no-print"><button type="button" class="btn xs danger" data-emp-del="${e.id}">✕</button></td>
      </tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="5" class="l">Total (${E.length} Employees)</td><td>₹ ${fmt(sum(E,e=>e.pf.monthlyContribution))}</td><td>₹ ${fmt(sum(E,e=>e.pf.openingBalance),2)}</td><td class="no-print"></td></tr></tfoot>
    </table></div>
  </div>`;
}

/* ==========================================================================
   5. MODULE 2: BANK PAYMENT STATEMENT & SIGN REGISTER
   ========================================================================== */
