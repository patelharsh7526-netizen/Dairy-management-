"use strict";

function srAmountWords(amount){
  const n=Math.round(Number(amount)||0);
  if(n<=0)return 'Zero Rupees Only';
  const ones=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
  const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
  const two=x=>x<20?ones[x]:tens[Math.floor(x/10)]+(x%10?' '+ones[x%10]:'');
  const three=x=>x<100?two(x):ones[Math.floor(x/100)]+' Hundred'+(x%100?' and '+two(x%100):'');
  let rem=n,parts=[];
  const cr=Math.floor(rem/10000000);rem%=10000000;
  const lk=Math.floor(rem/100000);rem%=100000;
  const th=Math.floor(rem/1000);rem%=1000;
  if(cr>0)parts.push(two(cr)+' Crore');
  if(lk>0)parts.push(two(lk)+' Lakh');
  if(th>0)parts.push(two(th)+' Thousand');
  if(rem>0)parts.push(three(rem));
  return 'Rupees '+parts.join(' ')+' Only';
}

function srFilteredRecords(){
  const q=srSearch.trim().toLowerCase();
  if(!q)return SR().records;
  return SR().records.filter(r=>String(r.farmerName||'').toLowerCase().includes(q)||String(r.memberCode||'').toLowerCase().includes(q)||String(r.accountNo||'').toLowerCase().includes(q)||String(r.serialNo||'')===q);
}

function srParseLines(lines){
  const clean=lines.map(l=>String(l||'').replace(/\u00A0/g,' ').trim()).filter(Boolean);
  let soc='',bank='',dt='';
  for(let i=0;i<Math.min(clean.length,20);i++){
    const l=clean[i];if(/^[-=_*]{4,}$/.test(l))continue;
    if(!soc&&/(M\.?\s*P\.?\s*C\.?\s*S|MANDALI|DAIRY|CO[\s-]*OP|DUDH|UTPADAK|SOCIETY|LTD)/i.test(l)&&!/bank/i.test(l)){soc=l;continue;}
    if(!bank&&/(BANK|KDCC|PAYMENT\s+STATEMENT|BRANCH|IFSC|SBI|BOB|BARODA)/i.test(l)&&!/^(no|sr|ac\s*no|code)/i.test(l)){bank=l;continue;}
    if(!dt&&/(FROM\s*DATE|TO\s*DATE|SHIFT|DATE\s*:|PERIOD|BILL\s*DATE|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/i.test(l)){dt=l;continue;}
  }
  if(!soc&&clean.length&&!/^\d/.test(clean[0]))soc=clean[0];
  const recs=[];
  const pA=/^(\d{1,4})\s+([A-Z0-9\-\/]{5,22})\s+(\d{1,6})\s+(.+?)\s+([\d,]+\.\d{1,2}|\d[\d,]*)(?:\s+([\d,]+\.\d{1,2}|\d[\d,]*))?$/i;
  const pB=/^(\d{1,4})\s+(\d{1,6})\s+([A-Za-z\u0A80-\u0AFF\s\.\(\)\-\/]+?)\s+([A-Z0-9\-\/]{6,22})\s+([\d,]+\.\d{1,2}|\d[\d,]*)(?:\s+([\d,]+\.\d{1,2}|\d[\d,]*))?$/i;
  const pC=/^(\d{1,4})\s+(\d{1,5})\s+([A-Z0-9\-\/]{7,22})\s+(.+?)\s+([\d,]+\.\d{1,2}|\d[\d,]*)(?:\s+([\d,]+\.\d{1,2}|\d[\d,]*))?$/i;
  const pD=/^(\d{1,5})\s+([A-Z0-9\-\/]{6,22})\s+([A-Za-z\u0A80-\u0AFF\s\.\(\)\-]+?)\s+([\d,]+\.\d{1,2}|\d[\d,]*)$/i;
  for(const l of clean){
    if(/^[-=_*\.]{3,}$/.test(l)||/(TOTAL\s+FARMER|GRAND\s+TOTAL|PAGE\s+TOTAL|SUB\s+TOTAL|PAYMENT\s+STATEMENT|M\.P\.C\.S|FROM\s+DATE)/i.test(l)||/^(no|sr\.?\s*no|sl\.?\s*no)\s+(ac|account|code|member)/i.test(l))continue;
    let m=l.match(pA);
    if(m){
      const c2=m[2].trim(),c3=m[3].trim(),nm=m[4].trim(),amt=parseFloat(m[5].replace(/,/g,'')),wdr=m[6]?parseFloat(m[6].replace(/,/g,'')):'';
      const swap=c2.length<=5&&c3.length>=7;
      if(!isNaN(amt)&&nm.length>=2){recs.push({id:'sr_'+recs.length+'_'+Date.now(),serialNo:+m[1]||recs.length+1,accountNo:swap?c3:c2,memberCode:swap?c2:c3,farmerName:nm.replace(/\s+/g,' '),amount:amt,withdrawAmount:wdr||''});continue;}
    }
    m=l.match(pB);
    if(m){const amt=parseFloat(m[5].replace(/,/g,'')),wdr=m[6]?parseFloat(m[6].replace(/,/g,'')):'';if(!isNaN(amt)){recs.push({id:'sr_'+recs.length+'_'+Date.now(),serialNo:+m[1]||recs.length+1,accountNo:m[4].trim(),memberCode:m[2].trim(),farmerName:m[3].trim().replace(/\s+/g,' '),amount:amt,withdrawAmount:wdr||''});continue;}}
    m=l.match(pC);
    if(m){const amt=parseFloat(m[5].replace(/,/g,'')),wdr=m[6]?parseFloat(m[6].replace(/,/g,'')):'';if(!isNaN(amt)){recs.push({id:'sr_'+recs.length+'_'+Date.now(),serialNo:+m[1]||recs.length+1,accountNo:m[3].trim(),memberCode:m[2].trim(),farmerName:m[4].trim().replace(/\s+/g,' '),amount:amt,withdrawAmount:wdr||''});continue;}}
    m=l.match(pD);
    if(m){const amt=parseFloat(m[4].replace(/,/g,''));if(!isNaN(amt)){recs.push({id:'sr_'+recs.length+'_'+Date.now(),serialNo:recs.length+1,accountNo:m[2].trim(),memberCode:m[1].trim(),farmerName:m[3].trim().replace(/\s+/g,' '),amount:amt,withdrawAmount:''});continue;}}
  }
  return {societyName:soc,bankName:bank,dateShift:dt,records:recs,rawLines:clean};
}

function srParseExcelRows(rows){
  const rawLines=[];let soc='',bank='',dt='',hdrIdx=-1;
  rows.forEach(r=>{if(Array.isArray(r)){const c=r.map(x=>String(x??'').trim()).filter(Boolean);if(c.length)rawLines.push(c.join('   '));}});
  const cm={no:-1,ac:-1,code:-1,name:-1,amt:-1,wdr:-1};
  for(let i=0;i<Math.min(rows.length,20);i++){
    const row=rows[i];if(!Array.isArray(row))continue;
    const ne=row.map(c=>String(c??'').trim()).filter(Boolean);if(!ne.length)continue;
    const j=ne.join(' ');
    if(!soc&&/(M\.?\s*P\.?\s*C\.?\s*S|MANDALI|DAIRY|CO[\s-]*OP|SOCIETY|LTD)/i.test(j)&&!/bank/i.test(j))soc=j;
    else if(!bank&&/(BANK|KDCC|PAYMENT\s+STATEMENT|BRANCH)/i.test(j)&&ne.length<=4)bank=j;
    else if(!dt&&/(FROM\s*DATE|TO\s*DATE|SHIFT|PERIOD)/i.test(j))dt=j;
    const lc=row.map(c=>String(c??'').trim().toLowerCase());
    if(lc.some(c=>/(name|farmer|member\s*name|producer|નામ)/i.test(c))&&lc.some(c=>/(amount|net\s*pay|payable|total\s*amt|credit|રકમ)/i.test(c))){
      hdrIdx=i;
      lc.forEach((cell,idx)=>{
        if(cm.no===-1&&/^(no|sr\.?\s*no|sl\.?\s*no|sr|ક્રમ)$/i.test(cell))cm.no=idx;
        else if(cm.ac===-1&&/(ac\s*no|account|a\/c|bank\s*ac|ખાતા)/i.test(cell))cm.ac=idx;
        else if(cm.code===-1&&/(code|member\s*id|emp\s*code|કોડ)/i.test(cell))cm.code=idx;
        else if(cm.name===-1&&/(name|farmer|producer|નામ)/i.test(cell))cm.name=idx;
        else if(cm.wdr===-1&&/(withdraw|deduct|ઉપાડ)/i.test(cell))cm.wdr=idx;
        else if(cm.amt===-1&&/(amount|net|pay|credit|રકમ)/i.test(cell))cm.amt=idx;
      });
      break;
    }
  }
  const recs=[];
  if(hdrIdx!==-1){
    for(let i=hdrIdx+1;i<rows.length;i++){
      const row=rows[i];if(!Array.isArray(row))continue;
      const rt=row.map(c=>String(c||'').trim()).join(' ');
      if(!rt||/(total\s*farmer|grand\s*total|page\s*total|કુલ)/i.test(rt))continue;
      const nm=cm.name!==-1?String(row[cm.name]||'').trim():'';
      const amt=cm.amt!==-1?parseFloat(String(row[cm.amt]||'').replace(/,/g,'').trim()):NaN;
      if(!nm||isNaN(amt))continue;
      const nv=cm.no!==-1?parseInt(row[cm.no],10):recs.length+1;
      const wr=cm.wdr!==-1?String(row[cm.wdr]||'').replace(/,/g,'').trim():'';
      recs.push({id:'sr_'+recs.length+'_'+Date.now(),serialNo:!isNaN(nv)?nv:recs.length+1,accountNo:cm.ac!==-1?String(row[cm.ac]||'').trim()||'-':'-',memberCode:cm.code!==-1?String(row[cm.code]||'').trim()||String(recs.length+1).padStart(4,'0'):String(recs.length+1).padStart(4,'0'),farmerName:nm,amount:amt,withdrawAmount:wr&&!isNaN(parseFloat(wr))?parseFloat(wr):''});
    }
  }
  if(!recs.length)return srParseLines(rawLines);
  return {societyName:soc,bankName:bank,dateShift:dt,records:recs,rawLines};
}

async function handleSrFileUpload(file){
  if(!file)return;
  srOriginalFile=file;
  const ext=file.name.split('.').pop().toLowerCase();
  try{
    let res=null;
    if(ext==='pdf'&&typeof pdfjsLib!=='undefined'){
      const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
      const lines=[];
      for(let p=1;p<=pdf.numPages;p++){
        const tc=await (await pdf.getPage(p)).getTextContent();
        const buckets=[];
        tc.items.forEach(it=>{
          const str=(it.str||'').trim();if(!str)return;
          let b=buckets.find(x=>Math.abs(x.y-it.transform[5])<=3.5);
          if(!b){b={y:it.transform[5],items:[]};buckets.push(b);}
          b.items.push({x:it.transform[4],str});
        });
        buckets.sort((a,b)=>b.y-a.y).forEach(b=>{b.items.sort((a,c)=>a.x-c.x);const lt=b.items.map(i=>i.str).join('   ').trim();if(lt)lines.push(lt);});
      }
      res=srParseLines(lines);
    }else if(['xlsx','xls','csv'].includes(ext)&&typeof XLSX!=='undefined'){
      const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
      const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''});
      res=srParseExcelRows(rows);
    }else{toast('Unsupported format. Use .pdf, .xlsx, .xls, or .csv');return;}
    if(!res)return;
    if(res.societyName)S().society.nameEn=res.societyName;
    if(res.bankName)S().signRegister.bankHeader=res.bankName;
    if(res.dateShift)S().signRegister.dateShiftHeader=res.dateShift;
    SR().fileName=file.name;SR().rawLines=res.rawLines;SR().records=res.records;
    if(!res.records.length)srView='raw';
    saveDB();go('sign-register');toast(`Loaded ${file.name} (${res.records.length} farmers, ${res.rawLines.length} lines)`);
  }catch(err){toast('Error reading file');}
}

function srDefaultEmailBody(){
  const list=SR().records||[],totAmt=sum(list,r=>r.amount);
  return `Dear Sir/Madam,\n\nPlease find attached the Bank Payment Statement Excel file for ${S().society.nameEn}.\n\nPeriod: ${S().signRegister.dateShiftHeader}\nTotal Farmers: ${list.length}\nTotal Payment Amount: Rs. ${fmt(totAmt,2)}\n\nRegards,\n${S().society.nameEn}`;
}
function srDefaultEmailSubject(){
  return `${S().society.nameEn} - Bank Payment Statement (${S().signRegister.dateShiftHeader})`;
}

function vSignRegister(){
  const sr=SR(),q=srSearch.trim().toLowerCase();
  const list=srFilteredRecords(),totAmt=sum(list,r=>r.amount),totWdr=sum(list,r=>r.withdrawAmount);
  const rawFiltered=(sr.rawLines||[]).map((t,i)=>({n:i+1,t})).filter(x=>!q||x.t.toLowerCase().includes(q));
  const bc=S().signRegister.bcOd||{societyHeader:'ધી વાસણા (બો) (68) દૂધ ઉત્પાદક સહકારી મંડળી લિ., મુ. વાસણા, તા. બોરસદ',title:'પેમેન્ટ વખતે આપવાનો અધિકારપત્ર',date:'30/11/2026',amount:'2,00,000',chairman:'શ્રી ચૌહાણ ધ્રુપદસિંહ ચતુરભાઈ',cashier:'શ્રી પટેલ હર્ષકુમાર દિનેશભાઈ'};
  const ec=S().signRegister.emailConfig||{savedEmails:['borsad@kdccbank.in'],lastEmailed:'',appsScriptUrl:''};
  const savedEmails=Array.isArray(ec.savedEmails)&&ec.savedEmails.length?ec.savedEmails:['borsad@kdccbank.in'];
  const fileReady=Boolean(srOriginalFile);

  const subNavHtml=`<div class="card no-print" style="padding:10px 14px;margin-bottom:12px">
    <div class="sr-subtabs" style="margin-bottom:0;align-items:center">
      <button type="button" class="btn sm ${srSubTab==='register'?'primary':''}" data-sr-subtab="register">1. Bank Payment Statement &amp; Sign Register</button>
      <button type="button" class="btn sm ${srSubTab==='bcod'?'primary':''}" data-sr-subtab="bcod">2. BC OD Cash Payment Form (અધિકારપત્ર)</button>
      <button type="button" class="btn sm ${srSubTab==='email'?'primary':''}" data-sr-subtab="email">3. Direct Email (સીધો મેઈલ) ${fileReady?'<span style="background:#10b981;color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;margin-left:4px">File Ready</span>':''}</button>
    </div>
  </div>`;

  if(srSubTab==='bcod'){
    return subNavHtml+`<div class="card no-print" style="margin-bottom:12px">
      <div class="toolbar">
        <div>
          <h2 class="gu" style="margin:0">BC OD કેશ પેમેન્ટ અધિકારપત્ર <small>(સુધારેલ ફોર્મ)</small></h2>
          <div class="hint">Click any underlined text on the letter below to edit Date, Amount, Chairman, or Cashier directly before printing.</div>
        </div>
        <span class="sp"></span>
        <label style="font-size:12px;font-weight:700">રકમ (₹): <input type="text" id="bcod-amt-inp" value="${esc(bc.amount)}" style="width:105px"></label>
        <label style="font-size:12px;font-weight:700">તારીખ: <input type="text" id="bcod-date-inp" value="${esc(bc.date)}" style="width:105px"></label>
        <button type="button" class="btn sm" id="btn-bcod-reset">↺ Reset Default</button>
        <button type="button" class="btn primary sm" id="btn-print-page">🖨 Print Letter (A4)</button>
      </div>
    </div>
    <div class="bc-od-sheet gu">
      <div style="text-align:center;border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:22px">
        <h2 id="bcOdSocietyHeader" contenteditable="true" spellcheck="false" class="editable-header" style="margin:0;font-size:20px;font-weight:800;color:#0f172a">${esc(bc.societyHeader)}</h2>
        <div style="margin-top:8px"><span id="bcOdTitle" contenteditable="true" spellcheck="false" class="editable-header" style="font-size:17px;font-weight:700;text-decoration:underline;text-underline-offset:4px">${esc(bc.title)}</span></div>
      </div>
      <div style="display:flex;justify-content:flex-end;margin-bottom:20px;font-size:15px;font-weight:700">
        <span>તા. <span id="bcOdDateDisplay" contenteditable="true" spellcheck="false" class="editable-inline">${esc(bc.date)}</span></span>
      </div>
      <div style="margin-bottom:20px;font-size:15px;font-weight:600;line-height:1.7">
        <div>પ્રતિ શ્રી,</div>
        <div contenteditable="true" spellcheck="false" class="editable-inline" style="display:inline-block;margin-top:4px">સિનિ. બ્રાન્ચ મેનેજર શ્રી, બોરસદ શાખા.</div>
      </div>
      <div style="font-size:15px;text-align:justify;line-height:2.1;color:#0f172a;margin-bottom:36px">
        <p style="margin:0">
          અમો વાસણા (બો) દૂધ ઉત્પાદક સહકારી મંડળીની બેંક સાથી તરીકે થયેલ નિમણૂક અંતર્ગત આજરોજ બેંકના ખાતેદારોને જરૂર મુજબ ચુકવણી કરવા સારું
          રૂ. <span id="bcOdAmountBody" contenteditable="true" spellcheck="false" class="editable-inline" style="font-weight:800;text-decoration:underline">${esc(bc.amount)}</span>/- નો ઉપાડ આપશો.
          આ અંગે મંડળી વતી અમો
          <span id="bcOdChairman" contenteditable="true" spellcheck="false" class="editable-inline" style="font-weight:700">${esc(bc.chairman)}</span> (ચેરમેન)
          તથા
          <span id="bcOdCashier" contenteditable="true" spellcheck="false" class="editable-inline" style="font-weight:700">${esc(bc.cashier)}</span> (કેશિયર)
          ને રોકડા નાણાં મેળવવા માટે મંડળીએ અધિકૃત કરેલ છે.
          અમોને મળેલ રોકડમાંથી બેંકના ખાતેદારોને પેમેન્ટ કર્યા બાદ સાંજે ૪ વાગ્યા સુધી જે રકમ વધે તે મંડળીના એફ.ડી.ઓડી. (FD OD) ખાતામાં ઉધાર કરવાનો અધિકાર
          <span contenteditable="true" spellcheck="false" class="editable-inline" style="font-weight:700">ધી ખેડા જિલ્લા મધ્યસ્થ સહકારી બેંક લિ., બોરસદ શાખા</span>ને આપીએ છીએ.
        </p>
      </div>
      <div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:20px;padding-top:28px;padding-bottom:34px;border-bottom:1px dashed #64748b">
        <div style="font-size:14px;font-weight:700">મંડળીના સહી સિક્કા</div>
        <div style="font-size:14px;font-weight:700;text-align:center"><div style="width:220px;border-top:1px solid #0f172a;padding-top:6px">( ચેરમેન / સેક્રેટરી / કેશિયર )</div></div>
      </div>
      <div style="margin-top:34px">
        <p style="font-size:15px;font-weight:700;color:#0f172a">આજરોજ રૂ. <span id="bcOdAmountReceipt" contenteditable="true" spellcheck="false" class="editable-inline" style="font-weight:800;text-decoration:underline">${esc(bc.amount)}</span>/- રોકડ અમોને મળેલ છે.</p>
        <div style="margin-top:52px;display:flex;justify-content:flex-end">
          <div style="text-align:center;font-size:15px;font-weight:700"><div style="width:170px;border-top:1px dotted #0f172a;padding-top:6px">કેશિયરની સહી</div></div>
        </div>
      </div>
    </div>`;
  }

  if(srSubTab==='email'){
    const fileKb=fileReady?(srOriginalFile.size/1024).toFixed(1):'';
    const webhookSet=Boolean(ec.appsScriptUrl);
    return subNavHtml+`<div class="card no-print" style="margin-bottom:12px">
      <div class="toolbar">
        <div>
          <h2 style="margin:0">📎 Original Uploaded File for Email</h2>
          <div class="hint">${fileReady?`<b>${esc(srOriginalFile.name)}</b> (${fileKb} KB) • Ready to attach exact uploaded file`:'No file uploaded yet. Upload your Bank Payment Statement (.xlsx / .xls / .csv / .pdf) below or in Tab 1.'}</div>
        </div>
        <span class="sp"></span>
        <button type="button" class="btn sm primary" id="btn-sr-email-upload">📂 Upload File</button>
        ${fileReady?`<button type="button" class="btn sm" id="btn-sr-email-dl">⬇ Download Copy</button>`:''}
      </div>
    </div>
    <div class="card no-print" style="margin-bottom:12px">
      <div class="toolbar" style="margin-bottom:10px">
        <div>
          <h2 class="gu" style="margin:0">✉️ સીધો મેઈલ મોકલો (Direct Email Compose)</h2>
          <div class="hint">અહીંથી તમે અપલોડ કરેલી ઓરિજિનલ Excel Worksheet ફાઈલ સીધી મેઈલ કરી શકો છો.</div>
        </div>
        <span class="sp"></span>
        <button type="button" class="btn sm" id="btn-sr-email-autofill">↺ Auto-Fill Subject &amp; Summary</button>
      </div>
      <div style="margin-bottom:12px">
        <div style="font-size:12px;font-weight:700;margin-bottom:6px">Saved Quick Emails (એક ક્લિકમાં પસંદ કરો):</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px">
          ${savedEmails.map(em=>`<span class="sr-email-chip"><button type="button" data-sr-pick-email="${esc(em)}">${esc(em)}</button><button type="button" data-sr-del-email="${esc(em)}" title="Remove" style="border-left:1px solid rgba(37,99,235,.2)">×</button></span>`).join('')}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-bottom:12px">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
            <label for="sr-email-to" style="font-size:12px;font-weight:700">To (મેઈલ આઈડી) *</label>
            <select id="sr-email-select" style="font-size:11px;padding:2px 6px"><option value="">-- મેઈલ પસંદ કરો --</option>${savedEmails.map(em=>`<option value="${esc(em)}">${esc(em)}${ec.lastEmailed===em?' (છેલ્લે મોકલેલ)':''}</option>`).join('')}</select>
          </div>
          <div style="display:flex;gap:6px">
            <input type="email" id="sr-email-to" value="${esc(ec.lastEmailed||savedEmails[0]||'')}" placeholder="e.g. borsad@kdccbank.in" style="flex:1">
            <button type="button" class="btn sm" id="btn-sr-save-email">Save</button>
          </div>
        </div>
        <div>
          <label for="sr-email-cc" style="font-size:12px;font-weight:700;display:block;margin-bottom:4px">CC (વૈકલ્પિક)</label>
          <input type="email" id="sr-email-cc" placeholder="Optional CC email..." style="width:100%">
        </div>
      </div>
      <div style="margin-bottom:10px">
        <label for="sr-email-sub" style="font-size:12px;font-weight:700;display:block;margin-bottom:4px">Subject (વિષય)</label>
        <input type="text" id="sr-email-sub" value="${esc(srDefaultEmailSubject())}" style="width:100%">
      </div>
      <div style="margin-bottom:12px">
        <label for="sr-email-body" style="font-size:12px;font-weight:700;display:block;margin-bottom:4px">Message (મેસેજ)</label>
        <textarea id="sr-email-body" rows="5" style="width:100%">${esc(srDefaultEmailBody())}</textarea>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding-top:10px;border-top:1px solid var(--line)">
        <button type="button" class="btn success" id="btn-sr-direct-send">🚀 સીધો મેઈલ મોકલો (Direct Send)</button>
        <button type="button" class="btn primary" id="btn-sr-gmail">✉️ Open Gmail Compose</button>
        <button type="button" class="btn" id="btn-sr-share">📤 Share / Attach File</button>
        <span id="sr-email-status" class="hint" style="margin-left:auto"></span>
      </div>
    </div>
    <div class="card no-print" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
      <div class="hint">Google Apps Script 1-Click Send Status: <b style="color:${webhookSet?'var(--ok)':'var(--warn)'}">${webhookSet?'Configured':'Not Configured (configure in Settings)'}</b></div>
      <button type="button" class="btn sm" id="btn-sr-go-settings">⚙️ Configure Email &amp; BC OD Settings</button>
    </div>`;
  }

  return subNavHtml+`<div class="card no-print">
    <div class="toolbar">
      <h2>Bank Payment Statement &amp; Sign Register <small>PDF / Excel Extractor &amp; A4 Print Register</small></h2><span class="sp"></span>
      <button type="button" class="btn sm" id="btn-sr-sample">📥 Load Sample Statement</button>
      <button type="button" class="btn sm" id="btn-sr-add">+ Add Farmer Row</button>
      <button type="button" class="btn sm" id="btn-sr-xlsx">⬇ Export Excel</button>
      ${fileReady?`<button type="button" class="btn success sm" data-sr-subtab="email">✉️ Email Uploaded File</button>`:''}
      <button type="button" class="btn primary sm" id="btn-print-page">🖨 Print A4</button>
    </div>
    <div class="drop-zone" id="sr-drop-zone" style="cursor:pointer">
      <div><b>📄 Drag &amp; Drop Dairy Bank Statement (PDF or Excel)</b><div class="hint">Supports .pdf, .xlsx, .xls, .csv • Loaded: ${esc(sr.fileName||'Sample Statement')} (${sr.records.length} farmers) • Saved for Direct Email</div></div>
      <button type="button" class="btn sm primary" id="btn-sr-browse">Choose File</button>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px">
      <div style="position:relative;flex:1;min-width:220px">
        <input type="text" id="sr-search" value="${esc(srSearch)}" placeholder="Search by Farmer Name, Code (e.g. 0004), or Account No..." style="width:100%;padding-right:64px">
        ${srSearch?`<button type="button" id="btn-sr-clear-search" class="btn xs" style="position:absolute;right:6px;top:50%;transform:translateY(-50%)">Clear</button>`:''}
      </div>
      <div class="seg">
        <button type="button" class="${srView==='table'?'active':''}" data-sr-view="table">Dairy Payment Sign Table</button>
        <button type="button" class="${srView==='raw'?'active':''}" data-sr-view="raw">Raw Text Line List (${(sr.rawLines||[]).length})</button>
      </div>
      <label style="font-size:12px;font-weight:600">Sign Box Height:
        <select id="sr-height-sel">
          <option value="24px" ${S().signRegister.rowHeight==='24px'?'selected':''}>Compact (1-Page Fit - 24px)</option>
          <option value="30px" ${S().signRegister.rowHeight==='30px'?'selected':''}>Standard Register (30px)</option>
          <option value="38px" ${S().signRegister.rowHeight==='38px'?'selected':''}>Spacious Sign Box (38px)</option>
        </select>
      </label>
    </div>
  </div>
  <div class="stats-row no-print" style="margin-bottom:14px">
    <div class="stat"><div class="lbl">Total Farmers</div><div class="val">${list.length}${q&&list.length!==sr.records.length?` <small style="font-size:12px;font-weight:600;color:var(--muted)">of ${sr.records.length}</small>`:''}</div></div>
    <div class="stat ok"><div class="lbl">Total Amount</div><div class="val">₹ ${fmt(totAmt,2)}</div></div>
    <div class="stat warn"><div class="lbl">Withdraw Total</div><div class="val">₹ ${fmt(totWdr,2)}</div></div>
  </div>
  <div class="a4-sheet">
    <div style="text-align:center;border-bottom:2px solid var(--ink);padding-bottom:8px;margin-bottom:10px">
      <div id="sr-hdr-soc" contenteditable="true" spellcheck="false" title="Click to edit Society Name" class="editable-header" style="font-size:18px;font-weight:800;text-transform:uppercase;display:inline-block">${esc(S().society.nameEn)}</div><br>
      <div id="sr-hdr-bank" contenteditable="true" spellcheck="false" title="Click to edit Bank Name" class="editable-header" style="font-weight:700;font-size:13px;display:inline-block">${esc(S().signRegister.bankHeader)}</div>
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;border-top:1px solid var(--line);padding-top:4px;margin-top:4px;font-size:12px;color:var(--ink-2)">
        <span id="sr-hdr-date" contenteditable="true" spellcheck="false" title="Click to edit Date &amp; Shift" class="editable-header">${esc(S().signRegister.dateShiftHeader)}</span>
        <span style="font-size:11px;font-weight:600">Payment Register &amp; Farmer Signature Sheet</span>
      </div>
    </div>
    ${srView==='table'?`
      <div class="table-wrap"><table class="register-table">
        <thead><tr><th class="col-no">No</th><th class="col-ac">Ac No</th><th class="col-code">Code</th><th class="col-name">Farmer Name</th><th class="col-amt">Amount</th><th class="col-withdraw">Withdraw Amount</th><th class="col-sign">Sign</th></tr></thead>
        <tbody>${list.length?list.map((r,i)=>`<tr>
          <td class="col-no">${r.serialNo||i+1}</td><td class="col-ac">${esc(r.accountNo)}</td><td class="col-code">${esc(r.memberCode)}</td>
          <td class="col-name">${esc(r.farmerName)}</td><td class="col-amt">${fmt(r.amount,2)}</td>
          <td class="col-withdraw"><input type="text" inputmode="decimal" class="withdraw-input" data-sr-wdr="${esc(r.id)}" value="${esc(r.withdrawAmount)}"></td>
          <td class="col-sign"></td>
        </tr>`).join(''):'<tr><td colspan="7" class="c">No farmer records match your current search filter.</td></tr>'}</tbody>
        <tfoot><tr><td colspan="4" style="text-align:right">Total Farmers: ${list.length} | Grand Total Amount</td><td class="col-amt">${fmt(totAmt,2)}</td><td class="col-withdraw" id="sr-tot-wdr">${totWdr?fmt(totWdr,2):''}</td><td class="col-sign">Verified</td></tr></tfoot>
      </table></div>
    `:`
      <div class="no-print" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;background:var(--surface-2);padding:8px 12px;border-radius:8px;border:1px solid var(--line);margin-bottom:10px">
        <span style="font-size:12px;color:var(--muted)"><b>Raw Extracted Lines:</b> ${rawFiltered.length} of ${(sr.rawLines||[]).length} lines</span>
        <div style="display:flex;gap:6px">
          <button type="button" class="btn xs primary" id="btn-sr-reparse">Re-Extract Table from Edited Text</button>
          <button type="button" class="btn xs" id="btn-sr-copy-raw">Copy All Lines</button>
        </div>
      </div>
      <ol style="max-height:500px;overflow:auto;font-family:var(--mono);font-size:12px;padding-left:28px;border:1px solid var(--line);border-radius:8px;padding-top:6px;padding-bottom:6px">${rawFiltered.length?rawFiltered.map(x=>`<li value="${x.n}" style="padding:3px 6px;border-bottom:1px solid var(--line-soft)">${esc(x.t)}</li>`).join(''):'<li style="padding:12px;color:var(--muted)">No raw text lines match the current search filter.</li>'}</ol>
      <details class="no-print" style="margin-top:10px;background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:10px">
        <summary style="font-size:12px;font-weight:700;cursor:pointer">Paste or Edit Raw Statement Text Manually</summary>
        <textarea id="sr-raw-editor" rows="7" style="width:100%;margin-top:8px;font-family:var(--mono);font-size:12px" placeholder="Paste raw Dairy Bank Payment Statement lines here...">${esc((sr.rawLines||[]).join('\n'))}</textarea>
        <div style="margin-top:8px;display:flex;justify-content:flex-end"><button type="button" class="btn sm primary" id="btn-sr-parse-raw">Parse Pasted Text</button></div>
      </details>
    `}
    <div style="margin-top:14px;padding-top:10px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:12px;font-size:12px">
      <div>
        <div><b>Total Paid Farmers:</b> ${list.length}</div>
        <div><b>Total Payment Amount:</b> ₹${fmt(totAmt,2)}</div>
        <div style="font-size:11px;color:var(--muted);font-style:italic">${esc(srAmountWords(totAmt))}</div>
      </div>
      <div class="stmt-footer" style="margin-top:0;border-top:none;padding-top:18px;gap:28px"><div>Prepared By (Clerk)</div><div>Secretary Sign &amp; Stamp</div><div>Bank Manager / Cashier</div></div>
    </div>
  </div>`;
}

/* ==========================================================================
   6. MODULE 3: DEPOSIT SLIP & MILK SALE POS
   ========================================================================== */
