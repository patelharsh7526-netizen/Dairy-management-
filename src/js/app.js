"use strict";

const focusIfPresent=selector=>{const element=$(selector);if(element)element.focus();};

function afterRender(p){
  const pb=$('#btn-print-page');if(pb)pb.onclick=()=>window.print();
  if(p==='payroll-bank'){
    $('#pb-type').onchange=e=>{bankType=e.target.value;go('payroll-bank');};
    $('#btn-pb-csv').onclick=()=>{
      const amtFor=e=>bankType==='regular'?Math.round(calcSalary(e,P().periodMeta.regular.year,P().periodMeta.regular.month).net):bankType==='bonus'?Math.round(getEmpBonus(e,P().periodMeta.bonus.year).bonus):Math.round(calcLeave(e).pay);
      const rows=['No,Account,Employee,Amount'];
      P().employees.forEach(e=>rows.push(`${e.orderNo},"${e.bankAccountNo}","${empName(e)}",${amtFor(e)}`));
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}));a.download=`bank-${bankType}.csv`;a.click();
    };
  }else if(p==='payroll-salary'){
    const saveAllMonthsForYear=(yr,mo)=>{
      const y=String(yr),recs={};
      P().employees.forEach(e=>{recs[String(e.id)]={...getEmpYearSal(e.id,y,mo)};});
      P().yearlySnapshots.salaries[y]=clone(recs);
      for(let m=0;m<12;m++){
        P().yearlySnapshots.salaries[salPeriodKey(y,m)]=clone(recs);
      }
      saveDB();
    };
    $('#btn-save-sal').onclick=async()=>{
      const y=String(P().periodMeta.regular.year),mo=P().periodMeta.regular.month,mk=salPeriodKey(y,mo),recs={};
      P().employees.forEach(e=>{recs[String(e.id)]={...getEmpYearSal(e.id,y,mo)};});
      P().yearlySnapshots.salaries[mk]=clone(recs);
      P().yearlySnapshots.salaries[y]=clone(recs);
      saveDB();
      if(mo===0){
        if(await uiConfirm(`Save All 12 Months of ${y}?`,`Saved January ${y}. Do you also want to apply these same salary figures to all 12 months (Jan – Dec) of ${y}?`)){
          saveAllMonthsForYear(y,mo);
          toast(`Saved all 12 months (Jan–Dec ${y})!`);
          return;
        }
      }
      toast(`Saved ${MONTHS[mo].short} ${y} Salary!`);
    };
    if($('#btn-save-sal-year'))$('#btn-save-sal-year').onclick=async()=>{
      const y=String(P().periodMeta.regular.year),mo=P().periodMeta.regular.month,mName=MONTHS[mo].name;
      if(await uiConfirm(`Save All 12 Months (${y})?`,`Copy ${mName} ${y} salary values (Basic, Allowance, BMC, Loan, Tax) to ALL 12 months (Jan – Dec) of ${y}?`)){
        saveAllMonthsForYear(y,mo);
        toast(`Saved all 12 months (Jan–Dec ${y})!`);
      }
    };
  }else if(p==='payroll-bonus'){
    $('#btn-save-bonus').onclick=()=>{
      const y=String(P().periodMeta.bonus.year),recs={};
      P().employees.forEach(e=>{recs[String(e.id)]=getEmpBonus(e,y).bonus;});
      P().yearlySnapshots.bonuses[y]=recs;saveDB();toast(`Saved ${y} Bonus!`);
    };
  }else if(p==='payroll-leave'){
    if($('#btn-lv-pull-sal'))$('#btn-lv-pull-sal').onclick=()=>{
      syncLeaveWithTemplateAndSalary(true);saveDB();go('payroll-leave');
      toast('Loaded Basic & DA from Salary Sheet for all selected years!');
    };
    $('#btn-save-leave').onclick=()=>{
      const y=String(P().periodMeta.leave.year),empData={};
      P().employees.forEach(e=>{empData[String(e.id)]={days:e.leave.days,periods:clone(e.leave.periods)};});
      P().yearlySnapshots.leaves[y]={template:clone(P().leaveSlabTemplate),empData};saveDB();toast(`Saved ${y} Leave Pay!`);
    };
  }else if(p==='payroll-pf'){
    $('#pf-yr-sel').onchange=e=>{P().activePfYear=num(e.target.value);go('payroll-pf');};
    $('#pf-upto-sel').onchange=e=>{
      const u=num(e.target.value);ensurePfYear(P().activePfYear).completedMonths=MONTHS.map((_,i)=>i<=u);go('payroll-pf');
    };
    $('#pf-emp-sel').onchange=e=>{pfEmp=e.target.value;go('payroll-pf');};
    $('#btn-pf-int-toggle').onclick=()=>{P().pfShowInterestPanel=!P().pfShowInterestPanel;go('payroll-pf');};
    $('#btn-pf-add-int').onclick=()=>{P().pfShowInterestPanel=true;ensurePfYear(P().activePfYear).interestEntries.push({month:7,amount:0,basis:'after',note:'વ્યાજ જમા'});go('payroll-pf');};
  }else if(p==='payroll-emp'){
    $('#btn-open-add-emp').onclick=()=>$('#add-emp-modal').classList.remove('hidden');
    $('#btn-apply-kram').onclick=()=>{sortEmps();go('payroll-emp');toast('Applied Kram Order');};
  }else if(p==='sign-register'){
    if(srSubTab==='bcod'){
      const bc=S().signRegister.bcOd;
      $('#bcod-amt-inp').oninput=e=>{const v=e.target.value.trim()||'0';bc.amount=v;$('#bcOdAmountBody').textContent=v;$('#bcOdAmountReceipt').textContent=v;saveDB();};
      $('#bcod-date-inp').oninput=e=>{const v=e.target.value.trim();bc.date=v;$('#bcOdDateDisplay').textContent=v;saveDB();};
      $('#bcOdAmountBody').oninput=e=>{const v=e.target.textContent.trim();bc.amount=v;$('#bcOdAmountReceipt').textContent=v;$('#bcod-amt-inp').value=v;saveDB();};
      $('#bcOdDateDisplay').oninput=e=>{const v=e.target.textContent.trim();bc.date=v;$('#bcod-date-inp').value=v;saveDB();};
      $('#bcOdSocietyHeader').oninput=e=>{bc.societyHeader=e.target.textContent.trim();saveDB();};
      $('#bcOdTitle').oninput=e=>{bc.title=e.target.textContent.trim();saveDB();};
      $('#bcOdChairman').oninput=e=>{bc.chairman=e.target.textContent.trim();saveDB();};
      $('#bcOdCashier').oninput=e=>{bc.cashier=e.target.textContent.trim();saveDB();};
      $('#btn-bcod-reset').onclick=()=>{
        S().signRegister.bcOd={societyHeader:'ધી વાસણા (બો) (68) દૂધ ઉત્પાદક સહકારી મંડળી લિ., મુ. વાસણા, તા. બોરસદ',title:'પેમેન્ટ વખતે આપવાનો અધિકારપત્ર',date:'30/11/2026',amount:'2,00,000',chairman:'શ્રી ચૌહાણ ધ્રુપદસિંહ ચતુરભાઈ',cashier:'શ્રી પટેલ હર્ષકુમાર દિનેશભાઈ'};
        saveDB();go('sign-register');toast('BC OD અધિકારપત્ર default values restored');
      };
    }else if(srSubTab==='email'){
      const ec=S().signRegister.emailConfig;
      $('#btn-sr-email-upload').onclick=()=>$('#sr-file-input').click();
      if($('#btn-sr-go-settings'))$('#btn-sr-go-settings').onclick=()=>{go('settings');setTimeout(()=>{const card=$('#card-sr-settings');if(card)card.scrollIntoView({behavior:'smooth',block:'start'});},50);};
      if($('#btn-sr-email-dl'))$('#btn-sr-email-dl').onclick=()=>{
        if(!srOriginalFile)return;
        const u=URL.createObjectURL(srOriginalFile),a=document.createElement('a');a.href=u;a.download=srOriginalFile.name;a.click();URL.revokeObjectURL(u);
      };
      $('#btn-sr-email-autofill').onclick=()=>{$('#sr-email-sub').value=srDefaultEmailSubject();$('#sr-email-body').value=srDefaultEmailBody();toast('Updated Subject & Summary');};
      $('#sr-email-select').onchange=e=>{if(e.target.value)$('#sr-email-to').value=e.target.value;};
      $('#btn-sr-save-email').onclick=()=>{
        const em=$('#sr-email-to').value.trim();if(!em||!em.includes('@')){toast('Enter a valid email');return;}
        ec.savedEmails=[em,...(ec.savedEmails||[]).filter(x=>x.toLowerCase()!==em.toLowerCase())];
        ec.lastEmailed=em;saveDB();go('sign-register');toast(`Saved ${em}`);
      };

      $('#btn-sr-direct-send').onclick=async()=>{
        const to=$('#sr-email-to').value.trim(),cc=$('#sr-email-cc').value.trim(),subject=$('#sr-email-sub').value.trim(),body=$('#sr-email-body').value,url=(ec.appsScriptUrl||'').trim();
        if(!srOriginalFile){toast('Upload your original Excel/PDF file first');return;}
        if(!to){toast('Enter recipient email (To)');return;}
        if(!url){toast('Configure Google Apps Script URL below, or use Open Gmail Compose');return;}
        const st=$('#sr-email-status');st.textContent='Sending original file...';
        try{
          const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>{const s=String(r.result||'');res(s.includes(',')?s.split(',')[1]:s);};r.onerror=rej;r.readAsDataURL(srOriginalFile);});
          const payload={to,cc,subject,body,fileName:srOriginalFile.name,mimeType:srOriginalFile.type||'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',fileBase64:b64};
          if(window.electronAPI&&typeof window.electronAPI.sendEmailWebhook==='function'){
            await window.electronAPI.sendEmailWebhook({url,payload});
          }else{
            await fetch(url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload)});
          }
          ec.lastEmailed=to;if(!ec.savedEmails.includes(to))ec.savedEmails.unshift(to);saveDB();
          st.textContent=`Sent "${srOriginalFile.name}" to ${to}!`;toast(`Direct Email sent to ${to}`);
        }catch(err){st.textContent='Send failed';toast('Send failed: '+err.message);}
      };
      $('#btn-sr-gmail').onclick=()=>{
        const rawTo=$('#sr-email-to').value.trim();
        if(rawTo){ec.lastEmailed=rawTo;if(!ec.savedEmails.includes(rawTo))ec.savedEmails.unshift(rawTo);saveDB();}
        const url=`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(rawTo)}&cc=${encodeURIComponent($('#sr-email-cc').value.trim())}&su=${encodeURIComponent($('#sr-email-sub').value.trim())}&body=${encodeURIComponent($('#sr-email-body').value)}`;
        window.open(url,'_blank','noopener,noreferrer');
        toast(srOriginalFile?`Gmail opened! Attach "${srOriginalFile.name}"`:'Gmail Compose opened');
      };
      $('#btn-sr-share').onclick=async()=>{
        if(!srOriginalFile){toast('Upload your original Excel file first');return;}
        if(navigator.canShare&&navigator.canShare({files:[srOriginalFile]})){
          try{await navigator.share({files:[srOriginalFile],title:$('#sr-email-sub').value.trim(),text:$('#sr-email-body').value});toast('Shared file');}catch(_){}
        }else{toast('Use Open Gmail Compose or Google Apps Script Direct Send');}
      };
    }else{
      $('#btn-sr-sample').onclick=()=>{
        const def=buildDefaultDB();
        DB.modules.signRegister=def.modules.signRegister;
        S().society.nameEn=def.settings.society.nameEn;
        S().signRegister.bankHeader=def.settings.signRegister.bankHeader;
        S().signRegister.dateShiftHeader=def.settings.signRegister.dateShiftHeader;
        srSearch='';saveDB();go('sign-register');toast('Loaded sample Vasana (Bo) 68 statement');
      };
      $('#sr-search').oninput=e=>{
        const pos=e.target.selectionStart;srSearch=e.target.value;go('sign-register');
        const inp=$('#sr-search');if(inp){inp.focus();try{inp.setSelectionRange(pos,pos);}catch(err){}}
      };
      if($('#btn-sr-clear-search'))$('#btn-sr-clear-search').onclick=()=>{srSearch='';go('sign-register');};
      $('#sr-height-sel').onchange=e=>{S().signRegister.rowHeight=e.target.value;applyGlobalThemeAndVars();saveDB();};
      $('#btn-sr-browse').onclick=e=>{e.stopPropagation();$('#sr-file-input').click();};
      const srDz=$('#sr-drop-zone');
      if(srDz){
        srDz.onclick=()=>$('#sr-file-input').click();
        ['dragenter','dragover'].forEach(ev=>srDz.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();srDz.style.borderColor='var(--brand)';srDz.style.background='var(--brand-soft)';}));
        ['dragleave','drop'].forEach(ev=>srDz.addEventListener(ev,e=>{e.preventDefault();e.stopPropagation();srDz.style.borderColor='';srDz.style.background='';}));
        srDz.addEventListener('drop',e=>{const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(f)handleSrFileUpload(f);});
      }
      $('#btn-sr-add').onclick=()=>$('#add-farmer-modal').classList.remove('hidden');
      $('#sr-hdr-soc').oninput=e=>{S().society.nameEn=e.target.textContent.trim();saveDB();};
      $('#sr-hdr-bank').oninput=e=>{S().signRegister.bankHeader=e.target.textContent.trim();saveDB();};
      $('#sr-hdr-date').oninput=e=>{S().signRegister.dateShiftHeader=e.target.textContent.trim();saveDB();};
      if($('#btn-sr-copy-raw'))$('#btn-sr-copy-raw').onclick=()=>{
        const txt=(SR().rawLines||[]).join('\n');
        if(navigator.clipboard)navigator.clipboard.writeText(txt).catch(()=>{});
        toast('Copied all raw statement lines');
      };
      const reparseFromRaw=()=>{
        const txt=$('#sr-raw-editor')?$('#sr-raw-editor').value:(SR().rawLines||[]).join('\n');
        const res=srParseLines(txt.split(/\r?\n/));
        if(res.societyName)S().society.nameEn=res.societyName;
        if(res.bankName)S().signRegister.bankHeader=res.bankName;
        if(res.dateShift)S().signRegister.dateShiftHeader=res.dateShift;
        SR().rawLines=res.rawLines;SR().records=res.records;
        srView='table';saveDB();go('sign-register');toast(`Extracted ${res.records.length} farmer records`);
      };
      if($('#btn-sr-reparse'))$('#btn-sr-reparse').onclick=reparseFromRaw;
      if($('#btn-sr-parse-raw'))$('#btn-sr-parse-raw').onclick=reparseFromRaw;
      $('#btn-sr-xlsx').onclick=()=>{
        if(typeof XLSX==='undefined'){toast('SheetJS still loading');return;}
        const filtered=srFilteredRecords();
        const wsData=[[S().society.nameEn],[S().signRegister.bankHeader],[S().signRegister.dateShiftHeader],[],['No','Ac No','Code','Farmer Name','Amount','Withdraw Amount','Sign']];
        let tA=0,tW=0;
        filtered.forEach((r,i)=>{
          const a=Number(r.amount)||0,w=r.withdrawAmount!==''?Number(r.withdrawAmount)||0:'';
          tA+=a;if(w!=='')tW+=w;wsData.push([r.serialNo||i+1,r.accountNo,r.memberCode,r.farmerName,a,w,'']);
        });
        wsData.push(['','','Total Farmers: '+filtered.length,'GRAND TOTAL',tA,tW>0?tW:'','']);
        const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(wsData),'Payment_Sign_Register');
        XLSX.writeFile(wb,'Dairy_Bank_Payment_Sign_Register.xlsx');toast('Exported Excel (.xlsx)');
      };
    }
  }else if(p==='pos-slips'){
    const sp=S().pos;
    $('#btn-pos-daysum').onclick=openPosDaySummary;
    $('#btn-pos-p1').onclick=()=>printPosSlip(sp.slip1.amount,sp.slip1.text,'Slip 1',todayIso());
    $('#btn-pos-p2').onclick=()=>printPosSlip(sp.slip2.amount,sp.slip2.text,'Slip 2',todayIso());
    $('#btn-pos-p3').onclick=()=>{const v=num($('#pos-a3').value);if(v>0)printPosSlip(v,$('#pos-t3').value||sp.customSlipText,'Custom',$('#pos-d3').value);else toast('Enter amount');};
    $('#pos-t1').onchange=e=>{sp.slip1.text=e.target.value;go('pos-slips');};
    $('#pos-a1').onchange=e=>{sp.slip1.amount=num(e.target.value)||5;go('pos-slips');};
    $('#pos-t2').onchange=e=>{sp.slip2.text=e.target.value;go('pos-slips');};
    $('#pos-a2').onchange=e=>{sp.slip2.amount=num(e.target.value)||10;go('pos-slips');};
    const updC3=()=>{const v=num($('#pos-a3').value);$('#pos-pa3').textContent='₹'+(v>0?v:0);$('#pos-pl3').textContent=$('#pos-t3').value||sp.customSlipText;$('#pos-pd3').textContent='Date: '+dmy($('#pos-d3').value||todayIso());};
    $('#pos-a3').oninput=updC3;$('#pos-d3').oninput=updC3;$('#pos-t3').oninput=updC3;
    $('#pos-t3').onchange=e=>{sp.customSlipText=e.target.value;saveDB();};
  }else if(p==='pos-milk'){
    const updMk=()=>{
      const l=num($('#mk-l').value),r=num($('#mk-r').value),a=$('#mk-smp').checked?0:round2(l*r);
      $('#mk-a').value=a.toFixed(2);$('#mk-big-l').textContent=toGu(l.toFixed(1));$('#mk-big-a').textContent=toGu(a.toFixed(2));
    };
    $('#mk-l').oninput=updMk;$('#mk-r').oninput=updMk;$('#mk-smp').onchange=updMk;
    $('#btn-mk-dep').onclick=()=>{milkPay='deposit';go('pos-milk');setTimeout(()=>focusIfPresent('#mk-cust'),30);};
    $('#btn-mk-set').onclick=()=>go('settings');
    $('#btn-mk-ref').onclick=()=>{go('pos-milk');toast('યાદી તાજી કરી');};
    $('#btn-mk-add').onclick=()=>{
      const l=num($('#mk-l').value),r=num($('#mk-r').value),smp=$('#mk-smp').checked,cust=$('#mk-cust').value.trim();
      if(!(l>0)){toast('લીટર દાખલ કરો');return;}
      if(milkPay==='deposit'&&!cust){toast('ગ્રાહકનું નામ દાખલ કરો');return;}
      const sr=POS().counters.nextMilkNo++;
      const rec={id:Date.now()+Math.random(),serialNo:sr,date:todayIso(),time:nowHms(),milkType:milkType,liters:l,rate:r,amount:smp?0:round2(l*r),paymentType:milkPay,customerName:milkPay==='deposit'?cust:'',isSample:smp};
      POS().milkSales.push(rec);saveDB();
      $('#pos-print-area').innerHTML=`<div class="pos-rec-box"><div class="rt gu">${esc(S().pos.milkTitle)}</div><div class="rw"><span>નં. ${toGu(rec.serialNo)}</span><span>${dmy(rec.date)}</span></div><div class="rw"><span>પ્રકાર:</span><span>${rec.paymentType==='deposit'?'ડિપોઝિટ':'રોકડ'}</span></div>${rec.customerName?`<div class="rw"><span>ગ્રાહક:</span><span>${esc(rec.customerName)}</span></div>`:''}<div class="rw"><span>દૂધ:</span><span>${rec.milkType}${rec.isSample?' (સેમ્પલ)':''}</span></div><div class="rw"><span>લીટર:</span><span>${toGu(rec.liters.toFixed(1))} × Rs.${toGu(rec.rate)}</span></div><div class="rw tot"><span>કુલ રકમ:</span><span>Rs. ${toGu(rec.amount.toFixed(2))}</span></div></div>`;
      triggerPosPrint(()=>{go('pos-milk');toast(`Milk Slip #${rec.serialNo} added`);});
    };
  }else if(p==='pos-summary'){
    const refreshPosSummaryResults=()=>{
      const box=$('#pos-summary-results');
      if(box)box.innerHTML=renderPosSummaryResultsHtml();
      const allBtn=$('#btn-ps-all');
      if(allBtn)allBtn.classList.toggle('primary',!slipFilterDate);
    };
    $('#ps-date').onchange=e=>{slipFilterDate=e.target.value;refreshPosSummaryResults();};
    const stepDay=delta=>{const d=new Date((slipFilterDate||todayIso())+'T00:00:00');d.setDate(d.getDate()+delta);slipFilterDate=d.toISOString().slice(0,10);$('#ps-date').value=slipFilterDate;refreshPosSummaryResults();};
    $('#btn-ps-prev').onclick=()=>stepDay(-1);$('#btn-ps-next').onclick=()=>stepDay(1);
    $('#ps-type').onchange=e=>{slipFilterType=e.target.value;refreshPosSummaryResults();};
    $('#ps-sort').onchange=e=>{slipSort=e.target.value;refreshPosSummaryResults();};
    $('#btn-ps-dir').onclick=()=>{slipSortAsc=!slipSortAsc;$('#btn-ps-dir').textContent=slipSortAsc?'▲ Asc':'▼ Desc';refreshPosSummaryResults();};
    $('#ps-q').oninput=e=>{
      slipSearch=e.target.value.trim();
      if(slipSearch)slipFilterDate='';
      $('#ps-date').value=slipFilterDate;
      refreshPosSummaryResults();
    };
    $('#btn-ps-all').onclick=()=>{slipFilterDate='';$('#ps-date').value='';refreshPosSummaryResults();};
    $('#btn-ps-reset').onclick=()=>{slipFilterDate=todayIso();slipFilterType='';slipSearch='';slipSort='no';slipSortAsc=false;go('pos-summary');};
    $('#btn-ps-csv').onclick=()=>{
      const rows=['Slip No,Date,Time,Type,Text,Amount'];
      getFilteredPosSlips().forEach(s=>rows.push(`${s.slipNo},${s.date},${s.time},"${s.type}","${s.text}",${s.amount}`));
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}));a.download=`slips-${slipFilterDate||'all'}.csv`;a.click();
    };
    $('#btn-ps-th-list').onclick=()=>{
      const L=getFilteredPosSlips();if(!L.length){toast('No slips to print');return;}
      printPosThermalDoc(S().society.nameGu,`Slip List (${slipFilterDate?dmy(slipFilterDate):'All'})`,L.map(s=>[`#${s.slipNo} ${s.time.slice(0,5)} ${s.text}`,`Rs.${fmt(s.amount,2)}`]),[`Total (${L.length})`,`Rs.${fmt(sum(L,s=>s.amount),2)}`]);
    };
    $('#btn-ps-th-sum').onclick=()=>{
      const L=getFilteredPosSlips();if(!L.length){toast('No slips to print');return;}
      const byT={};L.forEach(s=>{byT[s.type]=byT[s.type]||{c:0,t:0};byT[s.type].c++;byT[s.type].t+=num(s.amount);});
      printPosThermalDoc(S().society.nameGu,`Summary (${slipFilterDate?dmy(slipFilterDate):'All'})`,Object.keys(byT).map(tp=>[`${tp} (${byT[tp].c})`,`Rs.${fmt(byT[tp].t,2)}`]),[`Total (${L.length})`,`Rs.${fmt(sum(L,s=>s.amount),2)}`]);
    };
  }else if(p==='pos-passes'){
    const updPass=()=>{$('#pass-pv-no').textContent=$('#pass-no').value||1;$('#pass-pv-dt').textContent=dmy($('#pass-date').value||todayIso());};
    $('#pass-no').oninput=updPass;$('#pass-date').oninput=updPass;
    $('#btn-pass-print').onclick=()=>{
      const n=parseInt($('#pass-no').value,10)||1,dt=$('#pass-date').value||todayIso();
      $('#pos-print-area').innerHTML=`<div class="meal-pass-print"><div style="font-size:15px;font-weight:800;border-bottom:1px solid #000;padding-bottom:6px">${esc(S().society.nameGu)}</div><div style="font-size:20px;font-weight:800;margin:10px 0">સભાસદ ભોજન પાસ</div><div style="font-size:28px;font-weight:800;border-top:1px solid #000;border-bottom:1px solid #000;padding:6px 0">પાસ નં. ${n}</div><div style="font-size:16px;font-weight:700;margin-top:8px">તારીખ (સાંજે): ${dmy(dt)}</div></div>`;
      POS().counters.nextMealPassNo=n+1;saveDB();
      triggerPosPrint(()=>{go('pos-passes');toast(`Printed Pass #${n}, Next: #${n+1}`);});
    };
  }else if(p==='tx-entry'){
    const updNtxFee=()=>{
      const amt=num($('#ntx-amt').value),rate=num(S().transactions.feeRatePercent),cap=num(S().transactions.feeMaxCap);
      const raw=amt>0?amt*(rate/100):0,fee=amt>0?calcTxFee(amt):0;
      $('#ntx-fee').value=amt>0?fee.toFixed(2):'';
      $('#ntx-fee-break').textContent=`${rate}% of ₹${fmt(amt,2)} = ₹${fmt(round2(raw),2)}`;
      const capped=amt>0&&raw>=cap,cs=$('#ntx-fee-cap-status');
      cs.textContent=capped?`Max cap applied: ₹${fmt(cap,2)}`:`Standard ${rate}% rate (max cap ₹${fmt(cap,2)})`;
      cs.style.background=capped?'#fef3c7':'#d1fae5';cs.style.color=capped?'#92400e':'#065f46';
      const bar=$('#ntx-fee-bar');bar.style.width=`${cap>0?Math.min(100,(raw/cap)*100):0}%`;bar.style.background=capped?'#f59e0b':'var(--brand)';
    };
    const updNtxStats=()=>{
      const d=$('#ntx-date').value||todayIso(),rows=TX().records;
      renumberTxByDate();$('#ntx-next-id').textContent=`Date Entry: #${getNextDailyTxNo(d)}`;
      $('#ntx-day-stats').innerHTML=ntxBuildDayStatsHtml(d);
      $('#ntx-recent-list').innerHTML=ntxRenderRecentHtml(rows);
      $('#ntx-recent-count').textContent=`${rows.length} total ${rows.length===1?'record':'records'} in database`;
    };
    const updMemHint=()=>{
      const no=parseInt($('#ntx-sab').value,10),hint=$('#ntx-mem-hint');
      if(!(no>0)){hint.style.display='none';return;}
      const m=TX().records.filter(r=>r.sabhasadNo===no);
      hint.textContent=m.length?`${m.length} prev · ₹${fmt(sum(m,r=>r.amount),2)}`:'New Member';
      hint.style.display='inline-block';
    };
    $('#ntx-amt').oninput=updNtxFee;$('#ntx-sab').oninput=updMemHint;$('#ntx-date').onchange=updNtxStats;
    $('#btn-ntx-today').onclick=()=>{$('#ntx-date').value=todayIso();updNtxStats();};
    $$('[data-ntx-qamt]').forEach(b=>{b.onclick=()=>{$('#ntx-amt').value=b.dataset.ntxQamt;updNtxFee();$('#ntx-amt').focus();};});
    $('#btn-ntx-clear').onclick=()=>{
      $('#ntx-date').value=todayIso();$('#ntx-sab').value='';$('#ntx-amt').value='';
      $('#ntx-mem-hint').style.display='none';$('#ntx-form-msg').textContent='';
      updNtxFee();updNtxStats();$('#ntx-sab').focus();
    };
    $('#form-new-tx').onsubmit=e=>{
      e.preventDefault();
      const msg=$('#ntx-form-msg');msg.textContent='';
      const d=$('#ntx-date').value,sab=parseInt($('#ntx-sab').value,10),amt=num($('#ntx-amt').value);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){msg.style.color='var(--danger)';msg.textContent='Please select a valid date.';return;}
      if(!(sab>0)){msg.style.color='var(--danger)';msg.textContent='Enter a valid Sabhasad No.';$('#ntx-sab').focus();return;}
      if(!(amt>0)){msg.style.color='var(--danger)';msg.textContent='Enter an amount greater than 0.';$('#ntx-amt').focus();return;}
      const fee=calcTxFee(amt),savedId=TX().nextId++,entryNo=getNextDailyTxNo(d);
      TX().records.push({id:savedId,entryNo,date:d,sabhasadNo:sab,amount:round2(amt),fee});
      renumberTxByDate();
      saveDB();
      msg.style.color='var(--ok)';msg.textContent=`Saved ✔ #${entryNo} (${dmy(d)}) · Sabhasad ${sab} · ₹${fmt(amt,2)} (Fee ₹${fmt(fee,2)})`;
      toast(`Saved #${entryNo} · Sabhasad ${sab}`);
      $('#ntx-sab').value='';$('#ntx-amt').value='';$('#ntx-mem-hint').style.display='none';
      updNtxFee();updNtxStats();$('#ntx-sab').focus();
    };
  }else if(p==='tx-summary'){
    if($('#tx-subtotals'))$('#tx-subtotals').onchange=e=>{txSubtotals=e.target.checked;go('tx-summary');};
    $('#tx-sort').onchange=e=>{txSort=e.target.value;go('tx-summary');};
    $('#btn-tx-dir').onclick=()=>{txSortAsc=!txSortAsc;go('tx-summary');};
    $('#tx-from').onchange=e=>{txFrom=e.target.value;go('tx-summary');};
    $('#tx-to').onchange=e=>{txTo=e.target.value;go('tx-summary');};
    $('#tx-mem').oninput=e=>{txMember=e.target.value;go('tx-summary');};
    $('#btn-tx-clear').onclick=()=>{txFrom='';txTo='';txMember='';txSort='default';txSortAsc=true;go('tx-summary');};
    $('#btn-tx-csv').onclick=()=>{
      const rows=['Entry No,Date,Sabhasad,Amount,Fee'];
      sortTxDailyRows(filteredTx()).forEach(r=>rows.push(`${r.entryNo||r.id},${r.date},${r.sabhasadNo},${r.amount},${r.fee}`));
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}));a.download='sabhasad-transactions.csv';a.click();
    };
  }else if(p==='settings'){
    $('#btn-u-backup').onclick=()=>{
      DB.meta.lastBackupAt=new Date().toISOString();saveDB();
      const payload={backupMeta:{app:'Dairy Manager • VASNA (BO) M.P.C.S.LTD. - 68',schema:DB_SCHEMA,version:DB_VERSION,exportedAt:DB.meta.lastBackupAt,counts:{employees:P().employees.length,signRecords:SR().records.length,slips:POS().slips.length,milkSales:POS().milkSales.length,transactions:TX().records.length}},...DB};
      const ts=new Date().toTimeString().slice(0,5).replace(':','');
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
      a.download=`Dairy_Manager_All_DB_Backup_v2_${todayIso()}_${ts}.json`;a.click();
      go('settings');toast('Downloaded Unified v2 JSON Backup');
    };
    $('#btn-u-restore').onclick=()=>$('#unified-restore-file').click();
    const dz=$('#u-restore-dropzone');
    if(dz){
      dz.ondragover=e=>{e.preventDefault();dz.style.background='#d1fae5';};
      dz.ondragleave=()=>{dz.style.background='#ecfdf5';};
      dz.ondrop=e=>{e.preventDefault();dz.style.background='#ecfdf5';const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(f)handleUnifiedRestoreFile(f);};
    }
    $('#btn-u-reset').onclick=async()=>{
      if(await uiConfirm('Restore Default Demo Data?','This will reset all 4 modules (Payroll, Sign Register, POS Slips & Milk, Sabhasad Transactions) and Settings back to the default Vasna (Bo) 68 demo dataset.',true)){
        try{localStorage.removeItem(DB_KEY);}catch(e){}
        DB=buildDefaultDB();DB.meta.lastBackupAt=null;resetUiFilters();applyGlobalThemeAndVars();saveDB();go('settings');
        toast('All 4 modules restored to default demo data');
      }
    };
    $('#btn-u-wipe-empty').onclick=async()=>{
      if(await uiConfirm('Reset All Database Records to 0?','This will permanently clear all Sign Register rows, Deposit Slips, Milk Sales, Sabhasad Transactions, Payroll yearly snapshots & PF interest (Society Name, Settings, Shortcuts & Employees are kept).',true)){
        try{localStorage.removeItem(DB_KEY);}catch(e){}
        DB.modules.signRegister={fileName:'',rawLines:[],records:[]};
        DB.modules.pos={counters:{nextSlipNo:1,nextMilkNo:1,nextMealPassNo:1},slips:[],milkSales:[]};
        DB.modules.transactions={nextId:1,records:[]};
        P().yearlySnapshots={salaries:{},bonuses:{},leaves:{}};
        Object.keys(P().pfYears).forEach(y=>{P().pfYears[y].completedMonths=Array(12).fill(false);P().pfYears[y].interestEntries=[];});
        DB.meta.lastBackupAt=null;resetUiFilters();applyGlobalThemeAndVars();saveDB();go('settings');
        toast('All database records reset to 0!');
      }
    };
    $('#set-bulk-da').onclick=()=>{const da=P().employees[0]?P().employees[0].salary.allowance:11366;P().employees.forEach(x=>x.salary.allowance=num(da));saveDB();toast(`Applied DA ₹${fmt(da)} to all employees`);};
    $('#set-sync-pf').onclick=()=>{const yr=P().periodMeta.regular.year;P().employees.forEach(x=>{const c=calcSalary(x,yr),r=Math.abs(c.pfT-3098.64)<0.01?3098:Math.round(c.pfT);x.pf.monthlyContribution=r;});saveDB();toast('Synced Monthly PF from Salary (24%)');};
    $('#set-sync-bonus').onclick=()=>{S().payroll.autoSyncBonus=true;const m=num(S().payroll.bonusMultiplier)||2;P().employees.forEach(x=>x.bonusAmount=Math.round((num(x.salary.basic)+num(x.salary.allowance))*m));saveDB();toast(`Recalculated Bonus × ${m}`);};
    $('#set-pf-carry').onclick=()=>{const yrs=Object.keys(P().pfYears).map(Number),ny=Math.max(...yrs)+1;ensurePfYear(ny);P().activePfYear=ny;saveDB();go('settings');toast(`Added PF Year ${ny}`);};
    $('#set-load-int').onclick=()=>{P().pfShowInterestPanel=true;ensurePfYear(P().activePfYear).interestEntries=clone(EXCEL_SAMPLE_INTEREST);saveDB();toast('Loaded sample interest (₹44,567)');};
    $('#set-clear-int').onclick=()=>{ensurePfYear(P().activePfYear).interestEntries=[];saveDB();toast(`Cleared interest for ${P().activePfYear}`);};
    $('#set-pos-test').onclick=()=>printPosSlip(S().pos.slip1.amount,S().pos.slip1.text,'Test',todayIso());
    $('#set-tx-recalc').onclick=async()=>{if(await uiConfirm('Recalculate All Tx Fees?',`Apply ${S().transactions.feeRatePercent}% (max ₹${S().transactions.feeMaxCap}) to all ${TX().records.length} entries?`)){TX().records.forEach(r=>r.fee=calcTxFee(r.amount));saveDB();toast('Recalculated all transaction fees');}};
    $('#set-exp-slips').onclick=()=>{const rows=['Date,Slip No,Time,Type,Text,Amount'];POS().slips.forEach(x=>rows.push(`${x.date},${x.slipNo},${x.time},"${x.type}","${x.text}",${x.amount}`));const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}));a.download='slips-all.csv';a.click();};
    $('#set-exp-milk').onclick=()=>{const rows=['Date,Sr No,Time,Type,Customer,Milk,Liter,Rate,Amount,Sample'];POS().milkSales.forEach(x=>rows.push(`${x.date},${x.serialNo},${x.time},${x.paymentType},"${x.customerName}",${x.milkType},${x.liters},${x.rate},${x.amount},${x.isSample?'yes':'no'}`));const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}));a.download='milk-all.csv';a.click();};
    $('#set-btn-del-txid').onclick=async()=>{const id=parseInt($('#set-del-txid').value,10);if(!(id>0))return;if(await uiConfirm('Delete Tx Entry?',`Delete transaction #${id}?`,true)){TX().records=TX().records.filter(r=>r.id!==id);saveDB();go('settings');toast(`Deleted Tx #${id}`);}};
    $('#set-btn-del-txrange').onclick=async()=>{const f=$('#set-del-txf').value,t=$('#set-del-txt').value;if(!f||!t){toast('Select both From and To dates');return;}if(await uiConfirm('Delete Date Range?',`Delete all transactions from ${f} to ${t}?`,true)){const before=TX().records.length;TX().records=TX().records.filter(r=>r.date<f||r.date>t);saveDB();toast(`Deleted ${before-TX().records.length} transactions`);}};
    $('#set-btn-del-txall').onclick=async()=>{if(await uiConfirm('Delete ALL Transactions?','This will remove every transaction entry.',true)){TX().records=[];TX().nextId=1;saveDB();toast('All transactions deleted');}};
    $('#set-clr-milk').onclick=async()=>{if(await uiConfirm('Clear Milk Data?','Delete all Milk Sale entries? Deposit Slips & Settings will stay.',true)){POS().counters.nextMilkNo=1;POS().milkSales=[];saveDB();go('settings');toast('Cleared Milk data');}};
    $('#set-sr-add-email').onclick=()=>{
      const em=$('#set-sr-new-email').value.trim();
      if(!em||!em.includes('@')){toast('Enter a valid email address');return;}
      const ec=S().signRegister.emailConfig||(S().signRegister.emailConfig={savedEmails:[],lastEmailed:'',appsScriptUrl:''});
      ec.savedEmails=[em,...(ec.savedEmails||[]).filter(x=>x.toLowerCase()!==em.toLowerCase())];
      saveDB();go('settings');toast(`Saved ${em}`);
    };
    $('#set-sr-save-webhook').onclick=()=>{
      const u=$('#set-sr-webhook-url').value.trim();
      if(u&&!u.startsWith('https://')){toast('Webhook URL must start with https://');return;}
      const ec=S().signRegister.emailConfig||(S().signRegister.emailConfig={savedEmails:[],lastEmailed:'',appsScriptUrl:''});
      ec.appsScriptUrl=u;saveDB();go('settings');toast(u?'Saved Apps Script URL':'Cleared Webhook URL');
    };
    $('#set-sr-copy-gs').onclick=()=>{
      const c=$('#set-sr-gs-code').textContent;
      if(navigator.clipboard)navigator.clipboard.writeText(c).catch(()=>{});
      toast('Copied Google Apps Script code');
    };
    $('#set-clr-pos').onclick=async()=>{if(await uiConfirm('Clear Slips & Milk Data?','Delete all Deposit Slips and Milk Sale entries? Settings will stay.',true)){POS().counters.nextSlipNo=1;POS().counters.nextMilkNo=1;POS().slips=[];POS().milkSales=[];saveDB();go('settings');toast('Cleared Slips & Milk');}};
  }
}

/* Global Delegated Events */
document.addEventListener('click',async e=>{
  const goBtn=e.target.closest('[data-go]');if(goBtn){go(goBtn.dataset.go);return;}
  const closeM=e.target.closest('[data-close-modal]');if(closeM){$('#'+closeM.dataset.closeModal).classList.add('hidden');return;}
  const slipBtn=e.target.closest('[data-slip-eid]');
  if(slipBtn){
    const yr=P().periodMeta.regular.year,mo=P().periodMeta.regular.month,emp=empById(slipBtn.dataset.slipEid);if(!emp)return;const s=calcSalary(emp,yr,mo),sl=getEmpYearSal(emp.id,yr,mo);
    $('#payslip-body').innerHTML=`<div style="font-weight:700;font-size:16px" class="gu">#${emp.orderNo} ${esc(empName(emp))}</div><div class="hint">A/c: ${esc(emp.bankAccountNo)} · ${esc(P().labels.regular)}</div>
      <div class="slip-grid"><div class="slip-box"><b>EARNINGS</b><div class="slip-row"><span>Basic</span><b>₹ ${fmt(sl.basic)}</b></div><div class="slip-row"><span>DA</span><b>₹ ${fmt(sl.allowance)}</b></div><div class="slip-row"><span>BMC</span><b>₹ ${fmt(sl.bmc)}</b></div><div class="slip-row"><b>Gross</b><b>₹ ${fmt(s.gross)}</b></div></div>
      <div class="slip-box"><b>DEDUCTIONS</b><div class="slip-row"><span>PF (${S().payroll.pfRate}%)</span><b>₹ ${fmt(s.pfE,2)}</b></div><div class="slip-row"><span>Loan</span><b>₹ ${fmt(sl.loan)}</b></div><div class="slip-row"><span>Tax</span><b>₹ ${fmt(sl.tax)}</b></div><div class="slip-row"><b>Net Payable</b><b>₹ ${fmt(s.net,2)}</b></div></div></div>`;
    $('#payslip-modal').classList.remove('hidden');return;
  }
  const lvPart=e.target.closest('[data-lv-parts]');
  if(lvPart){
    const cnt=num(lvPart.dataset.lvParts),yr=P().periodMeta.leave.year;
    if(cnt===1)P().leaveSlabTemplate=[{salYear:yr,fromMonth:3,toMonth:2,months:12}];
    else if(cnt===2)P().leaveSlabTemplate=[{salYear:yr-1,fromMonth:3,toMonth:11,months:9},{salYear:yr,fromMonth:0,toMonth:2,months:3}];
    else P().leaveSlabTemplate=[{salYear:yr-2,fromMonth:3,toMonth:3,months:1},{salYear:yr-1,fromMonth:4,toMonth:11,months:8},{salYear:yr,fromMonth:0,toMonth:2,months:3}];
    syncLeaveWithTemplateAndSalary(true);
    saveDB();
    go('payroll-leave');return;
  }
  const evDel=e.target.closest('[data-ev-del]');if(evDel){ensurePfYear(P().activePfYear).interestEntries.splice(+evDel.dataset.evDel,1);go('payroll-pf');return;}
  const empMv=e.target.closest('[data-emp-mv]');
  if(empMv){sortEmps();const id=num(empMv.dataset.empMv),dir=num(empMv.dataset.dir),E=P().employees,i=E.findIndex(x=>x.id===id),j=i+dir;if(i>=0&&j>=0&&j<E.length){const tmp=E[i].orderNo;E[i].orderNo=E[j].orderNo;E[j].orderNo=tmp;go('payroll-emp');}return;}
  const empDel=e.target.closest('[data-emp-del]');if(empDel){if(await uiConfirm('Delete Employee?','Remove this employee from Payroll?',true)){P().employees=P().employees.filter(x=>x.id!=empDel.dataset.empDel);go('payroll-emp');}return;}
  const srSt=e.target.closest('[data-sr-subtab]');if(srSt){srSubTab=srSt.dataset.srSubtab;go('sign-register');return;}
  const srPick=e.target.closest('[data-sr-pick-email]');if(srPick){if($('#sr-email-to'))$('#sr-email-to').value=srPick.dataset.srPickEmail;if($('#sr-email-select'))$('#sr-email-select').value=srPick.dataset.srPickEmail;return;}
  const setDelEm=e.target.closest('[data-set-del-email]');if(setDelEm){const ec=S().signRegister.emailConfig;ec.savedEmails=(ec.savedEmails||[]).filter(x=>x!==setDelEm.dataset.setDelEmail);saveDB();go('settings');return;}
  const srDelEm=e.target.closest('[data-sr-del-email]');if(srDelEm){const ec=S().signRegister.emailConfig;ec.savedEmails=(ec.savedEmails||[]).filter(x=>x!==srDelEm.dataset.srDelEmail);saveDB();go('sign-register');return;}
  const srV=e.target.closest('[data-sr-view]');if(srV){srView=srV.dataset.srView;go('sign-register');return;}
  const qt=e.target.closest('[data-pos-qt]');if(qt){S().pos.slip1.text=S().pos.slip2.text=S().pos.customSlipText=qt.dataset.posQt;go('pos-slips');return;}
  const pnum=e.target.closest('[data-pos-num]');if(pnum){$('#pos-a3').value=pnum.dataset.posNum;$('#pos-a3').dispatchEvent(new Event('input'));return;}
  const pfilt=e.target.closest('[data-pos-filterdate]');if(pfilt){slipFilterDate=pfilt.dataset.posFilterdate;if($('#ps-date'))$('#ps-date').value=slipFilterDate;if($('#pos-summary-results'))$('#pos-summary-results').innerHTML=renderPosSummaryResultsHtml();else go('pos-summary');return;}
  const popen=e.target.closest('[data-pos-opendate]');if(popen){openPosDateSlips(popen.dataset.posOpendate);return;}
  const pdel=e.target.closest('[data-pos-del]');if(pdel){const reopen=pdel.dataset.posReopen;POS().slips=POS().slips.filter(s=>s.id!=pdel.dataset.posDel);go(curPage);if(reopen)openPosDateSlips(reopen);return;}
  const mkP=e.target.closest('[data-mk-pay]');if(mkP){milkPay=mkP.dataset.mkPay;go('pos-milk');return;}
  const mkT=e.target.closest('[data-mk-type]');if(mkT){milkType=mkT.dataset.mkType;go('pos-milk');return;}
  const mkD=e.target.closest('[data-mk-del]');if(mkD){POS().milkSales=POS().milkSales.filter(r=>r.serialNo!=mkD.dataset.mkDel);go('pos-milk');return;}
  const txV=e.target.closest('[data-tx-v]');if(txV){txView=txV.dataset.txV;if(!txSortOptions().some(([v])=>v===txSort))txSort='default';go('tx-summary');return;}
  const txS=e.target.closest('[data-tx-sort]');if(txS){const col=txS.dataset.txSort,curActive=txSort==='default'?txDefaultSortCol():txSort;if(curActive===col)txSortAsc=!txSortAsc;else{txSort=col;txSortAsc=true;}go('tx-summary');return;}
  const txP=e.target.closest('[data-tx-preset]');if(txP){const td=todayIso(),p=txP.dataset.txPreset;if(p==='today'){txFrom=td;txTo=td;}else if(p==='month'){txFrom=td.slice(0,8)+'01';txTo=td;}else{txFrom='';txTo='';}go('tx-summary');return;}
  const txEd=e.target.closest('[data-tx-edit]');
  if(txEd){
    const r=TX().records.find(x=>x.id==txEd.dataset.txEdit);if(!r)return;
    $('#etx-title').textContent=`Edit Entry #${r.entryNo||r.id} (${dmy(r.date)})`;
    $('#etx-id').value=r.id;$('#etx-date').value=r.date;$('#etx-sab').value=r.sabhasadNo;$('#etx-amt').value=r.amount;$('#etx-fee').value=Number(r.fee).toFixed(2);
    $('#edit-tx-modal').classList.remove('hidden');return;
  }
});

document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.salEid){
    const emp=empById(t.dataset.salEid);if(!emp)return;
    const yr=String(P().periodMeta.regular.year),mo=P().periodMeta.regular.month,mk=salPeriodKey(yr,mo);
    if(!P().yearlySnapshots.salaries[mk]){
      const seed={};
      P().employees.forEach(x=>{seed[String(x.id)]={...getEmpYearSal(x.id,yr,mo)};});
      P().yearlySnapshots.salaries[mk]=seed;
    }
    P().yearlySnapshots.salaries[mk][String(emp.id)][t.dataset.salF]=num(t.value);
    if(!P().yearlySnapshots.salaries[yr])P().yearlySnapshots.salaries[yr]={};
    P().yearlySnapshots.salaries[yr][String(emp.id)]={...P().yearlySnapshots.salaries[mk][String(emp.id)]};
    const c=calcSalary(emp,yr,mo);
    $('#sal-g-'+emp.id).textContent=fmt(c.gross);
    $('#sal-pe-'+emp.id).textContent=fmt(c.pfE,2);
    $('#sal-pd-'+emp.id).textContent=fmt(c.pfD,2);
    $('#sal-pt-'+emp.id).textContent=fmt(c.pfT,2);
    $('#sal-n-'+emp.id).textContent=fmt(c.net,2);
    const tots=P().employees.reduce((a,x)=>{
      const sl=getEmpYearSal(x.id,yr,mo),cx=calcSalary(x,yr,mo);
      a.gross+=cx.gross;a.loan+=num(sl.loan);a.tax+=num(sl.tax);a.pfE+=cx.pfE;a.pfD+=cx.pfD;a.pfT+=cx.pfT;a.net+=cx.net;
      return a;
    },{gross:0,loan:0,tax:0,pfE:0,pfD:0,pfT:0,net:0});
    $('#sal-tg').textContent=fmt(tots.gross);
    if($('#sal-tloan'))$('#sal-tloan').textContent=fmt(tots.loan);
    if($('#sal-ttax'))$('#sal-ttax').textContent=fmt(tots.tax);
    if($('#sal-tpe'))$('#sal-tpe').textContent=fmt(tots.pfE,2);
    if($('#sal-tpd'))$('#sal-tpd').textContent=fmt(tots.pfD,2);
    if($('#sal-tpt'))$('#sal-tpt').textContent=fmt(tots.pfT,2);
    $('#sal-tn').textContent=fmt(tots.net,2);
    saveDB();
  }else if(t.dataset.bonEid){
    const yr=String(P().periodMeta.bonus.year);if(!P().yearlySnapshots.bonuses[yr])P().yearlySnapshots.bonuses[yr]={};
    S().payroll.autoSyncBonus=false;P().yearlySnapshots.bonuses[yr][t.dataset.bonEid]=num(t.value);
    $('#bon-tot').textContent='₹ '+fmt(sum(P().employees,x=>getEmpBonus(x,yr).bonus));saveDB();
  }else if(t.dataset.lvEid){
    const emp=empById(t.dataset.lvEid);if(!emp)return;
    emp.leave.periods[+t.dataset.lvPi][t.dataset.lvF]=num(t.value);saveDB();
  }else if(t.dataset.lvDays){
    const emp=empById(t.dataset.lvDays);if(!emp)return;
    emp.leave.days=num(t.value);saveDB();
  }else if(t.dataset.empEid){
    const emp=empById(t.dataset.empEid);if(!emp)return;
    const f=t.dataset.empF,val=(f==='nameGu'||f==='nameEn'||f==='bankAccountNo')?t.value:num(t.value);
    setPath(emp,f,val);saveDB();
  }else if(t.dataset.srWdr){
    const rec=SR().records.find(r=>r.id===t.dataset.srWdr);
    if(rec){rec.withdrawAmount=t.value;const tot=sum(SR().records,x=>x.withdrawAmount);$('#sr-tot-wdr').textContent=tot?fmt(tot,2):'';saveDB();}
  }else if(t.dataset.evI!==undefined){
    const ev=ensurePfYear(P().activePfYear).interestEntries[+t.dataset.evI];
    if(ev){ev[t.dataset.evF]=t.dataset.evF==='note'?t.value:num(t.value);saveDB();}
  }else if(t.dataset.us){
    const p=t.dataset.us;
    const val=p==='pos.layout.boldText'?Boolean(num(t.value)):(t.type==='number'?num(t.value):t.value);
    setPath(S(),p,val);applyGlobalThemeAndVars();saveDB();
  }
});

document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.pmK){
    const k=t.dataset.pmK,pm=P().periodMeta[k];pm[t.dataset.pmF]=num(t.value);
    const m=MONTHS[pm.month];
    P().labels[k]=k==='regular'?`${m.gu} - ${toGu(pm.year)}`:k==='bonus'?`દિવાળી બોનસ - ${toGu(pm.year)}`:`રજા પગાર - ${toGu(pm.year)}`;
    if(k==='leave'&&t.dataset.pmF==='year'){
      const snapshots=P().yearlySnapshots;
      const savedLv=snapshots&&snapshots.leaves&&snapshots.leaves[String(pm.year)];
      if(savedLv&&savedLv.template){
        P().leaveSlabTemplate=clone(savedLv.template);
        P().employees.forEach(emp=>{
          const ed=savedLv.empData&&savedLv.empData[String(emp.id)];
          if(ed){emp.leave.days=num(ed.days);emp.leave.periods=clone(ed.periods);}
        });
      }else{
        const cnt=P().leaveSlabTemplate.length||3,yr=pm.year;
        if(cnt===1)P().leaveSlabTemplate=[{salYear:yr,fromMonth:3,toMonth:2,months:12}];
        else if(cnt===2)P().leaveSlabTemplate=[{salYear:yr-1,fromMonth:3,toMonth:11,months:9},{salYear:yr,fromMonth:0,toMonth:2,months:3}];
        else P().leaveSlabTemplate=[{salYear:yr-2,fromMonth:3,toMonth:3,months:1},{salYear:yr-1,fromMonth:4,toMonth:11,months:8},{salYear:yr,fromMonth:0,toMonth:2,months:3}];
        syncLeaveWithTemplateAndSalary(true);
      }
    }
    saveDB();
    go(curPage);
  }else if(t.dataset.lvTpl!==undefined){
    const ti=+t.dataset.lvTpl,tf=t.dataset.lvTf,tpl=P().leaveSlabTemplate[ti];
    tpl[tf]=num(t.value);
    let mCnt=tpl.toMonth-tpl.fromMonth+1;if(mCnt<=0)mCnt+=12;tpl.months=mCnt;
    if(tf==='salYear'){
      P().employees.forEach(emp=>{
        const sl=getEmpYearSal(emp.id,tpl.salYear);
        if(emp.leave&&emp.leave.periods&&emp.leave.periods[ti]){
          emp.leave.periods[ti]={...tpl,basic:num(sl.basic),allowance:num(sl.allowance)};
        }
      });
    }else{
      syncLeaveWithTemplateAndSalary(false);
    }
    saveDB();
    go('payroll-leave');
  }else if(t.dataset.pfM!==undefined){
    ensurePfYear(P().activePfYear).completedMonths[+t.dataset.pfM]=t.checked;go('payroll-pf');
  }else if(t.dataset.evI!==undefined){
    const ev=ensurePfYear(P().activePfYear).interestEntries[+t.dataset.evI];
    if(ev){ev[t.dataset.evF]=t.dataset.evF==='basis'||t.dataset.evF==='note'?t.value:num(t.value);go('payroll-pf');}
  }else if(t.dataset.us){
    const p=t.dataset.us;
    const val=p==='pos.layout.boldText'?Boolean(num(t.value)):(t.type==='number'?num(t.value):t.value);
    setPath(S(),p,val);applyGlobalThemeAndVars();saveDB();
  }else if(t.dataset.lvEid||t.dataset.lvDays){
    go('payroll-leave');
  }
});

/* Modals & Forms */
$('#btn-modal-print').onclick=()=>{
  const body=document.body;
  const afterPrint=()=>body.classList.remove('printing-modal');
  body.classList.add('printing-modal');
  window.addEventListener('afterprint',afterPrint,{once:true});
  window.print();
};
$('#btn-theme').onclick=()=>{S().society.theme=S().society.theme==='dark'?'light':'dark';applyGlobalThemeAndVars();saveDB();};
$('#btn-top-shortcuts').onclick=openShortcutsModal;
$('#scm-close').onclick=()=>$('#shortcuts-modal').classList.add('hidden');
$('#scm-done').onclick=()=>$('#shortcuts-modal').classList.add('hidden');
$('#sr-file-input').onchange=e=>{const f=e.target.files[0];e.target.value='';handleSrFileUpload(f);};
$('#unified-restore-file').onchange=e=>{const f=e.target.files[0];e.target.value='';handleUnifiedRestoreFile(f);};

$('#form-add-emp').onsubmit=e=>{
  e.preventDefault();
  const id=Math.max(0,...P().employees.map(x=>x.id))+1,basic=num($('#ae-basic').value),da=num($('#ae-da').value);
  const pf=Math.round((basic+da)*num(S().payroll.pfRate)/100*2);
  P().employees.push({
    id,orderNo:num($('#ae-kram').value)||id,nameGu:$('#ae-gu').value.trim(),nameEn:$('#ae-en').value.trim(),bankAccountNo:$('#ae-ac').value.trim(),
    salary:{basic,allowance:da,bmc:0,loan:0,tax:150},
    bonusAmount:Math.round((basic+da)*num(S().payroll.bonusMultiplier)),
    leave:{days:0,periods:clone(P().leaveSlabTemplate).map(t=>({...t,basic,allowance:da}))},
    pf:{openingBalance:num($('#ae-pfo').value),monthlyContribution:pf}
  });
  saveDB();$('#add-emp-modal').classList.add('hidden');e.target.reset();go('payroll-emp');toast('Added Employee');
};

$('#form-add-farmer').onsubmit=e=>{
  e.preventDefault();
  const serialNo=SR().records.length+1,memberCode=$('#af-code').value.trim(),accountNo=$('#af-ac').value.trim(),farmerName=$('#af-name').value.trim().toUpperCase(),amount=num($('#af-amt').value),wdrRaw=$('#af-wdr').value.trim(),withdrawAmount=wdrRaw?num(wdrRaw):'';
  SR().records.push({id:'sr_'+Date.now(),serialNo,accountNo,memberCode,farmerName,amount,withdrawAmount});
  SR().rawLines.push(`${serialNo}    ${accountNo}    ${memberCode}   ${farmerName}          ${amount.toFixed(2)}`);
  saveDB();$('#add-farmer-modal').classList.add('hidden');e.target.reset();go('sign-register');toast('Added Farmer');
};

$('#etx-amt').oninput=e=>{$('#etx-fee').value=calcTxFee(num(e.target.value)).toFixed(2);};
$('#form-edit-tx').onsubmit=e=>{
  e.preventDefault();
  const r=TX().records.find(x=>x.id==$('#etx-id').value);if(!r)return;
  r.date=$('#etx-date').value;r.sabhasadNo=parseInt($('#etx-sab').value,10);r.amount=round2(num($('#etx-amt').value));r.fee=calcTxFee(r.amount);
  renumberTxByDate();saveDB();
  $('#edit-tx-modal').classList.add('hidden');go(curPage);toast('Updated Transaction');
};
$('#btn-etx-del').onclick=async()=>{
  const id=$('#etx-id').value;
  const r=TX().records.find(x=>x.id==id);
  if(await uiConfirm('Delete Transaction?',`Delete entry #${r?(r.entryNo||r.id):id}?`,true)){
    TX().records=TX().records.filter(x=>x.id!=id);renumberTxByDate();saveDB();$('#edit-tx-modal').classList.add('hidden');go(curPage);toast('Deleted Transaction');
  }
};

/* Global Keyboard Shortcuts */
document.addEventListener('keydown',e=>{
  const openModals=$$('.modal-backdrop:not(.hidden)');
  if(e.key==='Escape'&&openModals.length){e.preventDefault();openModals.forEach(m=>m.classList.add('hidden'));return;}
  if(openModals.length)return;
  if(S().shortcuts.enabled===false)return;
  const sc=S().shortcuts.keys;
  if(e.altKey&&!e.ctrlKey&&!e.metaKey){
    const k=e.key.toLowerCase(),altMap={[sc.mod1]:'payroll-dash',[sc.mod2]:'sign-register',[sc.mod3]:'pos-slips',[sc.mod4]:'tx-dash',[sc.openSettings]:'settings',[sc.newTx]:'tx-entry'};
    if(altMap[k]){e.preventDefault();go(altMap[k]);return;}
  }
  if(curPage==='pos-slips'){
    if(e.key===sc.slip1){e.preventDefault();printPosSlip(S().pos.slip1.amount,S().pos.slip1.text,'Slip 1',todayIso());return;}
    if(e.key===sc.slip2){e.preventDefault();printPosSlip(S().pos.slip2.amount,S().pos.slip2.text,'Slip 2',todayIso());return;}
    if(e.key==='Enter'&&!e.repeat&&(e.target===document.body||['pos-a3','pos-d3','pos-t3'].includes(e.target.id))){
      e.preventDefault();
      const amountInput=$('#pos-a3'),textInput=$('#pos-t3'),dateInput=$('#pos-d3');
      const v=num(amountInput?amountInput.value:undefined);
      if(v>0)printPosSlip(v,(textInput&&textInput.value)||S().pos.customSlipText,'Custom',dateInput?dateInput.value:undefined);else toast('Enter an amount');return;
    }
    if(e.key==='Escape'){const a3=$('#pos-a3');if(a3){a3.value='';a3.focus();}return;}
  }else if(curPage==='pos-milk'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
    if(e.key==='Enter'&&!e.repeat){e.preventDefault();if(e.target.id==='mk-cust')focusIfPresent('#mk-l');else{const addButton=$('#btn-mk-add');if(addButton)addButton.click();}return;}
    if(e.target.tagName==='INPUT'&&['text','number'].includes(e.target.type))return;
    const k=e.key.toLowerCase();
    if(k===sc.milkBuf.toLowerCase()){e.preventDefault();milkType='ભેંસ';go('pos-milk');setTimeout(()=>focusIfPresent('#mk-l'),30);}
    else if(k===sc.milkCow.toLowerCase()){e.preventDefault();milkType='ગાય';go('pos-milk');setTimeout(()=>focusIfPresent('#mk-l'),30);}
    else if(k===sc.milkCash.toLowerCase()){e.preventDefault();milkPay='cash';go('pos-milk');setTimeout(()=>focusIfPresent('#mk-l'),30);}
    else if(k===sc.milkDep.toLowerCase()){e.preventDefault();milkPay='deposit';go('pos-milk');setTimeout(()=>focusIfPresent('#mk-cust'),30);}
  }else if(curPage==='pos-passes'){
    if(e.key==='Enter'&&!e.repeat&&(e.target===document.body||['pass-no','pass-date'].includes(e.target.id))){e.preventDefault();const printButton=$('#btn-pass-print');if(printButton)printButton.click();}
  }else if(curPage==='tx-entry'){
    if(e.key==='Enter'&&e.target.id==='ntx-sab'){e.preventDefault();focusIfPresent('#ntx-amt');}
  }
});

/* Desktop Cloud Status & SQLite Hydration */
function renderCloudPill(st){
  const pill=$("#hdr-cloud-pill"),txt=$("#hdr-cloud-text");
  if(!pill||!txt)return;
  if(!window.electronAPI){pill.classList.add("hidden");return;}
  pill.classList.remove("hidden","online","syncing","error");
  if(!st||!st.configured){txt.textContent="Local SQLite";return;}
  if(!st.authenticated){txt.textContent="Cloud Sign-In";return;}
  if(st.status==="syncing"){pill.classList.add("syncing");txt.textContent="Syncing...";return;}
  if(st.status==="error"){pill.classList.add("error");txt.textContent=`Sync Retry (${st.pendingCount||0})`;return;}
  pill.classList.add("online");
  txt.textContent=st.pendingCount>0?`Synced • ${st.pendingCount} queued`:"Cloud Synced";
}

function wireDesktopSettingsHandlers(){
  if(!window.electronAPI)return;
  const stEl=$("#cloud-settings-status");
  window.electronAPI.cloud.getStatus().then(st=>{
    if($("#cloud-url"))$("#cloud-url").value=st.url||"";
    if($("#cloud-anon")&&st.hasAnonKey)$("#cloud-anon").placeholder="(Saved in userData)";
    if($("#cloud-email")&&st.userEmail)$("#cloud-email").value=st.userEmail;
    if(stEl){
      stEl.textContent=`Device: ${st.deviceId} • Pending Queue: ${st.pendingCount} • Last Sync: ${st.lastSyncAt||"Never"}`;
    }
    renderCloudPill(st);
  }).catch(()=>{});

  const btnAb=$("#btn-open-autobackup");
  if(btnAb)btnAb.onclick=async()=>{
    if(window.electronAPI&&window.electronAPI.openAutoBackupFolder){
      await window.electronAPI.openAutoBackupFolder();
      toast("Opened Auto-Backup folder");
    }
  };
  const btnEx=$("#btn-sqlite-export");
  if(btnEx)btnEx.onclick=async()=>{const r=await window.electronAPI.exportSqliteFile();if(r&&!r.canceled)toast("Exported SQLite database");};
  const btnRes=$("#btn-sqlite-restore");
  if(btnRes)btnRes.onclick=async()=>{
    if(!await uiConfirm("Restore SQLite File?","This replaces the local SQLite database with the selected .sqlite file.",true))return;
    const r=await window.electronAPI.restoreSqliteFile();
    if(r&&r.ok&&r.snapshot){DB=normalizeRestoredDB(r.snapshot);localStorage.setItem(DB_KEY,JSON.stringify(DB));applyGlobalThemeAndVars();go("settings");toast("Restored SQLite database");}
  };
  const btnTest=$("#btn-cloud-test");
  if(btnTest)btnTest.onclick=async()=>{
    try{
      const url=$("#cloud-url").value.trim(),anonKey=$("#cloud-anon").value.trim();
      const r=await window.electronAPI.cloud.testConnection({url,anonKey});
      if(r&&r.ok){
        if(stEl)stEl.textContent="Connection OK (HTTPS verified). Ready to Sign In & Sync.";
        toast("Supabase connection verified!");
      }
    }catch(err){
      if(stEl)stEl.textContent="Connection failed: "+err.message;
      toast("Connection failed: "+err.message);
    }
  };
  const btnCfg=$("#btn-cloud-save-cfg");
  if(btnCfg)btnCfg.onclick=async()=>{
    try{
      const url=$("#cloud-url").value.trim(),anonKey=$("#cloud-anon").value.trim();
      const st=await window.electronAPI.cloud.configure({url,anonKey});
      renderCloudPill(st);toast("Saved Cloud Configuration");
    }catch(err){toast("Error: "+err.message);}
  };
  const btnIn=$("#btn-cloud-signin");
  if(btnIn)btnIn.onclick=async()=>{
    try{
      const email=$("#cloud-email").value.trim(),password=$("#cloud-pass").value;
      const r=await window.electronAPI.cloud.signIn({email,password});
      if(r&&r.status)renderCloudPill(r.status);
      const fresh=await window.electronAPI.loadDB();
      if(fresh){DB=normalizeRestoredDB(fresh);localStorage.setItem(DB_KEY,JSON.stringify(DB));applyGlobalThemeAndVars();}
      toast("Signed in & synced");go(curPage);
    }catch(err){toast("Sign-in failed: "+err.message);}
  };
  const btnOut=$("#btn-cloud-signout");
  if(btnOut)btnOut.onclick=async()=>{
    const r=await window.electronAPI.cloud.signOut();
    if(r&&r.status)renderCloudPill(r.status);
    toast("Signed out of Cloud Sync");
  };
  const btnSync=$("#btn-cloud-sync-now");
  if(btnSync)btnSync.onclick=async()=>{
    const r=await window.electronAPI.cloud.syncNow();
    if(r&&r.ok){
      const fresh=await window.electronAPI.loadDB();
      if(fresh){DB=normalizeRestoredDB(fresh);localStorage.setItem(DB_KEY,JSON.stringify(DB));applyGlobalThemeAndVars();}
      renderCloudPill(r.state);toast("Cloud sync complete");go(curPage);
    }else{
      toast("Sync skipped/failed: "+(r.error||r.reason||"offline"));
    }
  };
}

/* Clock & Init */
setInterval(()=>{$("#hdr-clock").textContent=`${dmy(todayIso())} ${nowHms()}`;},1000);

(async function bootstrapApp(){
  if(window.electronAPI){
    try{
      const sqlSnap=await window.electronAPI.loadDB();
      if(sqlSnap){
        DB=normalizeRestoredDB(sqlSnap);
        localStorage.setItem(DB_KEY,JSON.stringify(DB));
      }else{
        await window.electronAPI.saveDB(DB);
      }
      const st=await window.electronAPI.cloud.getStatus();
      renderCloudPill(st);
      window.electronAPI.cloud.onStatusChanged(renderCloudPill);
      const pill=$("#hdr-cloud-pill");
      if(pill)pill.onclick=()=>go("settings");
    }catch(err){
      console.error("Desktop bootstrap error:",err);
    }
  }
  applyGlobalThemeAndVars();
  go("payroll-dash");
})();
