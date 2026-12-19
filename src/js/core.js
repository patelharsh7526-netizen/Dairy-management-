"use strict";

if(typeof window.pdfjsLib!=='undefined'){
  window.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

/* ==========================================================================
   1. CORE UTILITIES & FORMATTERS
   ========================================================================== */
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const fallbackIfNull=(value,fallback)=>value===null||value===undefined?fallback:value;
const num=v=>{const n=parseFloat(String(fallbackIfNull(v,'')).replace(/,/g,''));return Number.isFinite(n)?n:0;};
const round2=n=>Math.round((n+Number.EPSILON)*100)/100;
const fmt=(n,d=0)=>Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
const esc=s=>String(fallbackIfNull(s,'')).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const clone=o=>JSON.parse(JSON.stringify(o));
const sum=(a,fn)=>a.reduce((t,x,i)=>t+num(fn?fn(x,i):x),0);
const pad2=n=>String(n).padStart(2,'0');
const GU_DIG=['૦','૧','૨','૩','૪','૫','૬','૭','૮','૯'];
const toGu=v=>String(fallbackIfNull(v,'')).replace(/\d/g,d=>GU_DIG[+d]);
const todayIso=()=>{const d=new Date();return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`;};
const dmy=iso=>{if(!iso||!iso.includes('-'))return iso||'';const [y,m,d]=iso.split('-');return `${d}-${m}-${y}`;};
const nowHms=()=>{const d=new Date();return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;};

const MONTHS=[
  {name:'January',short:'JAN',gu:'જાન્યુઆરી'},{name:'February',short:'FEB',gu:'ફેબ્રુઆરી'},
  {name:'March',short:'MAR',gu:'માર્ચ'},{name:'April',short:'APR',gu:'એપ્રિલ'},
  {name:'May',short:'MAY',gu:'મે'},{name:'June',short:'JUN',gu:'જૂન'},
  {name:'July',short:'JUL',gu:'જુલાઈ'},{name:'August',short:'AUG',gu:'ઓગસ્ટ'},
  {name:'September',short:'SEP',gu:'સપ્ટેમ્બર'},{name:'October',short:'OCT',gu:'ઓક્ટોબર'},
  {name:'November',short:'NOV',gu:'નવેમ્બર'},{name:'December',short:'DEC',gu:'ડિસેમ્બર'}
];
const PERIOD_YEARS=[2024,2025,2026,2027,2028,2029,2030];

function toast(msg){
  const el=$('#ui-toast');
  if(!el)return;
  el.textContent=msg;
  el.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer=setTimeout(()=>el.classList.add('hidden'),2600);
}

function uiConfirm(title,msg,danger=false){
  return new Promise(resolve=>{
    const m=$('#ui-confirm-modal'),okBtn=$('#ucm-ok');
    $('#ucm-title').textContent=title;
    $('#ucm-msg').textContent=msg;
    okBtn.className='btn '+(danger?'danger':'primary');
    m.classList.remove('hidden');
    const done=val=>{
      m.classList.add('hidden');
      okBtn.onclick=null;$('#ucm-cancel').onclick=null;$('#ucm-close').onclick=null;
      resolve(val);
    };
    okBtn.onclick=()=>done(true);
    $('#ucm-cancel').onclick=()=>done(false);
    $('#ucm-close').onclick=()=>done(false);
  });
}

/* ==========================================================================
   2. UNIFIED DATABASE ENGINE (Schema v2 · VasnaDairyUnifiedDemo.v1)
   ========================================================================== */
const DB_KEY='VasnaDairyUnifiedDemo.v1';
const DB_SCHEMA='vasna-dairy-unified';
const DB_VERSION=2;

const getPath=(obj,path)=>path.split('.').reduce((o,k)=>o&&o[k]!==undefined?o[k]:undefined,obj);
const setPath=(obj,path,val)=>{
  const parts=path.split('.');
  let cur=obj;
  for(let i=0;i<parts.length-1;i++){
    if(!cur[parts[i]]||typeof cur[parts[i]]!=='object')cur[parts[i]]={};
    cur=cur[parts[i]];
  }
  cur[parts[parts.length-1]]=val;
};

const mkEmp=(id,orderNo,nameGu,nameEn,bankAccountNo,basic,loan,bmc,bonusAmount,leaveDays,lb,openingBalance,monthlyContribution)=>({
  id,
  orderNo,
  nameGu,
  nameEn,
  bankAccountNo,
  salary:{basic,allowance:11366,bmc,loan,tax:150},
  bonusAmount,
  leave:{
    days:leaveDays,
    periods:[
      {salYear:2024,fromMonth:3,toMonth:3,months:1,basic:lb[0],allowance:8167},
      {salYear:2025,fromMonth:4,toMonth:11,months:8,basic:lb[1],allowance:11000},
      {salYear:2026,fromMonth:0,toMonth:2,months:3,basic:lb[2],allowance:11366}
    ]
  },
  pf:{openingBalance,monthlyContribution}
});

const SAMPLE_SR_LINES=[
  'VASANA (BO) M.P.C.S.LTD. - 68',
  'Bank - KDCC BANK Payment Statement',
  'From Date : 01/11/2026 Shift : M To Date : 10/11/2026 Shift : E',
  '----------------------------------------------------------------------------------------',
  'No   Ac No             Code   Farmer Name                        Amount     Withdraw   Sign',
  '----------------------------------------------------------------------------------------',
  '1    10480100001245    0001   PATEL RAMESHBHAI SOMABHAI          6420.50',
  '2    10480100001289    0002   SOLANKI KANUBHAI MANIBHAI          4815.00',
  '3    10480100001312    0003   PATEL KANTABEN HARIBHAI            7290.75',
  '4    10480100001356    0004   PARMAR DINESHBHAI CHHAGANBHAI      3640.00',
  '5    10480100001401    0005   PATEL MUKESHBHAI DAHYABHAI         9150.25',
  '6    10480100001478    0006   THAKOR VIKRAMBHAI SHANKARBHAI      2980.00',
  '7    10480100001523    0007   PATEL SAVITABEN NATUBHAI           5430.50',
  '8    10480100001590    0008   SOLANKI RAJENDRABHAI AMBALAL       6125.00',
  '9    10480100001634    0009   PATEL BHARATBHAI JASHBHAI          8490.00',
  '10   10480100001688    0010   PARMAR KAMLESHBHAI SOMABHAI        3310.75',
  '11   10480100001715    0011   PATEL HANSHABEN MAHENDRABHAI       5875.25',
  '12   10480100001762    0012   CHAUHAN PRAVINBHAI RATILAL         4210.00',
  '13   10480100001809    0013   PATEL JAYANTIBHAI PURSHOTTAMDAS    7640.50',
  '14   10480100001854    0014   SOLANKI MANJULABEN RAMANBHAI       3890.00',
  '15   10480100001911    0015   PATEL ASHOKBHAI VITTHALBHAI        6780.00',
  '16   10480100001967    0016   THAKOR SANJAYBHAI BHIKHABHAI       2745.50',
  '17   10480100002014    0017   PATEL NIRUBEN DILIPBHAI            5190.00',
  '18   10480100002078    0018   PARMAR HITENDRABHAI GOVINDBHAI     4560.25',
  '19   10480100002133    0019   PATEL VIPULBHAI CHANDUBHAI         8920.00',
  '20   10480100002195    0020   SOLANKI KOKILABEN SURESHBHAI       4115.75',
  '----------------------------------------------------------------------------------------',
  'Total Farmers : 20                                               111580.00'
];

const EXCEL_SAMPLE_INTEREST=[
  {month:1,amount:4650,basis:'after',note:'FEB વ્યાજ જમા'},
  {month:5,amount:15500,basis:'after',note:'JUN વ્યાજ જમા'},
  {month:7,amount:10850,basis:'before',note:'AUG વ્યાજ જમા - 1'},
  {month:7,amount:13567,basis:'after',note:'AUG વ્યાજ જમા - 2'}
];

function buildDefaultDB(){
  const td=todayIso(),now=new Date().toISOString();
  return {
    schema:DB_SCHEMA,
    version:DB_VERSION,
    meta:{createdAt:now,updatedAt:now,lastBackupAt:null},
    settings:{
      society:{
        nameGu:'વાસણા (બો) દુધ ઉ.સ.મં.લિ.',
        nameEn:'VASNA (BO) M.P.C.S.LTD. - 68',
        address:'Borsad, Gujarat • KDCC Bank AC-000010',
        bankSubtitle:'KDCC BANK PAYMENT STATEMENT (બોરસદ શાખા)',
        theme:'light',
        printNameLang:'gu',
        dateLang:'en'
      },
      payroll:{pfRate:12,bonusMultiplier:2,autoSyncBonus:true},
      signRegister:{
        bankHeader:'Bank - KDCC BANK Payment Statement',
        dateShiftHeader:'From Date : 01/11/2026 Shift : M To Date : 10/11/2026 Shift : E',
        rowHeight:'30px',bcOd:{societyHeader:'ધી વાસણા (બો) (68) દૂધ ઉત્પાદક સહકારી મંડળી લિ., મુ. વાસણા, તા. બોરસદ',title:'પેમેન્ટ વખતે આપવાનો અધિકારપત્ર',date:'30/11/2026',amount:'2,00,000',chairman:'શ્રી ચૌહાણ ધ્રુપદસિંહ ચતુરભાઈ',cashier:'શ્રી પટેલ હર્ષકુમાર દિનેશભાઈ'},emailConfig:{savedEmails:['borsad@kdccbank.in'],lastEmailed:'',appsScriptUrl:''}
      },
      pos:{
        printerName:'POS-80',
        slip1:{text:'જમા',amount:5},
        slip2:{text:'જમા',amount:10},
        customSlipText:'જમા',
        milkTitle:'દૂધ વેચાણ પાવતી',
        buffaloRate:90,
        cowRate:50,
        layout:{widthMm:60,offsetXMm:0,fontNamePx:15,fontAmountPx:46,fontTextPx:22,fontDatePx:12,boldText:true}
      },
      transactions:{feeRatePercent:0.5,feeMaxCap:20,printPaper:'A4 portrait'},
      shortcuts:{
        enabled:true,
        keys:{slip1:'F1',slip2:'F2',milkBuf:'b',milkCow:'c',milkCash:'r',milkDep:'d',mod1:'1',mod2:'2',mod3:'3',mod4:'4',openSettings:'s',newTx:'n'}
      }
    },
    modules:{
      payroll:{
        activePfYear:2026,
        pfShowInterestPanel:false,
        labels:{regular:'ઓક્ટોબર - ૨૦૨૬',bonus:'દિવાળી બોનસ - ૨૦૨૬',leave:'રજા પગાર - ૨૦૨૬'},
        periodMeta:{regular:{month:9,year:2026},bonus:{month:9,year:2026},leave:{month:2,year:2026}},
        yearlySnapshots:{salaries:{},bonuses:{},leaves:{}},
        pfYears:{
          '2026':{completedMonths:[true,true,true,true,true,true,true,true,true,true,false,false],interestEntries:[]},
          '2027':{completedMonths:Array(12).fill(false),interestEntries:[]}
        },
        leaveSlabTemplate:[
          {salYear:2024,fromMonth:3,toMonth:3,months:1},
          {salYear:2025,fromMonth:4,toMonth:11,months:8},
          {salYear:2026,fromMonth:0,toMonth:2,months:3}
        ],
        employees:[
          mkEmp(1,1,'પરમાર અશોકભાઈ','ASHOKBHAI RAMESHBHAI PARMAR','306070189764',2750,0,930,28232,86,[2290,2650,2750],64967.12,3388),
          mkEmp(2,2,'પટેલ હર્ષ','HARSHKUMAR DINESHBHAI PATEL','306070189640',1810,0,0,26352,86,[1530,1750,1810],63562.31,3162),
          mkEmp(3,3,'પટેલ સંજયભાઈ','SANJAYKUMAR MANUBHAI PATEL','306070190735',1545,0,0,25822,85,[1440,1490,1545],235613.81,3098),
          mkEmp(4,4,'ચૌહાણ સુનીલભાઈ','SUNIL BHUPENDRASINH CHAUHAN','306070096131',1545,2000,0,25822,78.5,[1440,1490,1545],221622.93,3098),
          mkEmp(5,5,'ઠકોર પ્રવીણભાઈ','PRAVAIN HASHMUKHBHAI THAKOR','306070217400',1545,0,930,25822,85.5,[1440,1490,1545],177589.62,3098),
          mkEmp(6,6,'ઠાકોર ગોપાલભાઈ','GOPAL ARVINDBHAI THAKOR','306070191252',1375,3000,0,25482,84,[1280,1325,1375],175584.13,3058),
          mkEmp(7,7,'પરમાર સંજયભાઈ','SANJAY POONAMBHAI PARMAR','306070191514',1810,2000,0,26352,86,[1355,1750,1810],187517.94,3162)
        ]
      },
      signRegister:{
        fileName:'Sample_Vasana_KDCC_Bank_Statement.pdf',
        rawLines:SAMPLE_SR_LINES.slice(),
        records:[
          {id:'sr1',serialNo:1,accountNo:'10480100001245',memberCode:'0001',farmerName:'PATEL RAMESHBHAI SOMABHAI',amount:6420.50,withdrawAmount:''},
          {id:'sr2',serialNo:2,accountNo:'10480100001289',memberCode:'0002',farmerName:'SOLANKI KANUBHAI MANIBHAI',amount:4815.00,withdrawAmount:''},
          {id:'sr3',serialNo:3,accountNo:'10480100001312',memberCode:'0003',farmerName:'PATEL KANTABEN HARIBHAI',amount:7290.75,withdrawAmount:''},
          {id:'sr4',serialNo:4,accountNo:'10480100001356',memberCode:'0004',farmerName:'PARMAR DINESHBHAI CHHAGANBHAI',amount:3640.00,withdrawAmount:''},
          {id:'sr5',serialNo:5,accountNo:'10480100001401',memberCode:'0005',farmerName:'PATEL MUKESHBHAI DAHYABHAI',amount:9150.25,withdrawAmount:''},
          {id:'sr6',serialNo:6,accountNo:'10480100001478',memberCode:'0006',farmerName:'THAKOR VIKRAMBHAI SHANKARBHAI',amount:2980.00,withdrawAmount:''},
          {id:'sr7',serialNo:7,accountNo:'10480100001523',memberCode:'0007',farmerName:'PATEL SAVITABEN NATUBHAI',amount:5430.50,withdrawAmount:''},
          {id:'sr8',serialNo:8,accountNo:'10480100001590',memberCode:'0008',farmerName:'SOLANKI RAJENDRABHAI AMBALAL',amount:6125.00,withdrawAmount:''},
          {id:'sr9',serialNo:9,accountNo:'10480100001634',memberCode:'0009',farmerName:'PATEL BHARATBHAI JASHBHAI',amount:8490.00,withdrawAmount:''},
          {id:'sr10',serialNo:10,accountNo:'10480100001688',memberCode:'0010',farmerName:'PARMAR KAMLESHBHAI SOMABHAI',amount:3310.75,withdrawAmount:''},
          {id:'sr11',serialNo:11,accountNo:'10480100001715',memberCode:'0011',farmerName:'PATEL HANSHABEN MAHENDRABHAI',amount:5875.25,withdrawAmount:''},
          {id:'sr12',serialNo:12,accountNo:'10480100001762',memberCode:'0012',farmerName:'CHAUHAN PRAVINBHAI RATILAL',amount:4210.00,withdrawAmount:''},
          {id:'sr13',serialNo:13,accountNo:'10480100001809',memberCode:'0013',farmerName:'PATEL JAYANTIBHAI PURSHOTTAMDAS',amount:7640.50,withdrawAmount:''},
          {id:'sr14',serialNo:14,accountNo:'10480100001854',memberCode:'0014',farmerName:'SOLANKI MANJULABEN RAMANBHAI',amount:3890.00,withdrawAmount:''},
          {id:'sr15',serialNo:15,accountNo:'10480100001911',memberCode:'0015',farmerName:'PATEL ASHOKBHAI VITTHALBHAI',amount:6780.00,withdrawAmount:''},
          {id:'sr16',serialNo:16,accountNo:'10480100001967',memberCode:'0016',farmerName:'THAKOR SANJAYBHAI BHIKHABHAI',amount:2745.50,withdrawAmount:''},
          {id:'sr17',serialNo:17,accountNo:'10480100002014',memberCode:'0017',farmerName:'PATEL NIRUBEN DILIPBHAI',amount:5190.00,withdrawAmount:''},
          {id:'sr18',serialNo:18,accountNo:'10480100002078',memberCode:'0018',farmerName:'PARMAR HITENDRABHAI GOVINDBHAI',amount:4560.25,withdrawAmount:''},
          {id:'sr19',serialNo:19,accountNo:'10480100002133',memberCode:'0019',farmerName:'PATEL VIPULBHAI CHANDUBHAI',amount:8920.00,withdrawAmount:''},
          {id:'sr20',serialNo:20,accountNo:'10480100002195',memberCode:'0020',farmerName:'SOLANKI KOKILABEN SURESHBHAI',amount:4115.75,withdrawAmount:''}
        ]
      },
      pos:{
        counters:{nextSlipNo:4,nextMilkNo:3,nextMealPassNo:1},
        slips:[
          {id:1,slipNo:1,date:td,time:'08:15:10',type:'Slip 1',text:'જમા',amount:5,slipDate:td},
          {id:2,slipNo:2,date:td,time:'08:22:45',type:'Slip 2',text:'જમા',amount:10,slipDate:td},
          {id:3,slipNo:3,date:td,time:'09:05:12',type:'Custom',text:'દૂધ જમા',amount:25,slipDate:td}
        ],
        milkSales:[
          {id:1,serialNo:1,date:td,time:'07:40:00',milkType:'ભેંસ',liters:2.5,rate:90,amount:225,paymentType:'cash',customerName:'',isSample:false},
          {id:2,serialNo:2,date:td,time:'08:05:00',milkType:'ગાય',liters:3.0,rate:50,amount:150,paymentType:'deposit',customerName:'પટેલ રમેશભાઈ',isSample:false}
        ]
      },
      transactions:{
        nextId:5,
        records:[
          {id:1,date:td,sabhasadNo:101,amount:2500,fee:12.50},
          {id:2,date:td,sabhasadNo:104,amount:6000,fee:20.00},
          {id:3,date:td,sabhasadNo:112,amount:1200,fee:6.00},
          {id:4,date:td,sabhasadNo:101,amount:3400,fee:17.00}
        ]
      }
    }
  };
}

function normalizeRestoredDB(raw){
  const def=buildDefaultDB();
  const src=(raw&&raw.data&&(raw.data.settings||raw.data.modules))?raw.data:raw;
  if(!src||typeof src!=='object')return def;

  if(src.version>=2&&src.modules&&src.settings&&src.settings.society){
    const s=src.settings||{},m=src.modules||{};
    const out=clone(def);
    out.meta={...def.meta,...(src.meta||{})};
    out.settings={
      society:{...def.settings.society,...(s.society||{})},
      payroll:{...def.settings.payroll,...(s.payroll||{})},
      signRegister:{...def.settings.signRegister,...(s.signRegister||{})},
      pos:{
        ...def.settings.pos,...(s.pos||{}),
        slip1:{...def.settings.pos.slip1,...((s.pos&&s.pos.slip1)||{})},
        slip2:{...def.settings.pos.slip2,...((s.pos&&s.pos.slip2)||{})},
        layout:{...def.settings.pos.layout,...((s.pos&&s.pos.layout)||{})}
      },
      transactions:{...def.settings.transactions,...(s.transactions||{})},
      shortcuts:{
        enabled:s.shortcuts&&s.shortcuts.enabled!==undefined?Boolean(s.shortcuts.enabled):def.settings.shortcuts.enabled,
        keys:{...def.settings.shortcuts.keys,...((s.shortcuts&&s.shortcuts.keys)||{})}
      }
    };
    const mp=m.payroll||{},ms=m.signRegister||{},mpos=m.pos||{},mtx=m.transactions||{};
    out.modules.payroll={
      ...def.modules.payroll,...mp,
      labels:{...def.modules.payroll.labels,...(mp.labels||{})},
      periodMeta:{...def.modules.payroll.periodMeta,...(mp.periodMeta||{})},
      yearlySnapshots:{...def.modules.payroll.yearlySnapshots,...(mp.yearlySnapshots||{})},
      pfYears:mp.pfYears||def.modules.payroll.pfYears,
      leaveSlabTemplate:Array.isArray(mp.leaveSlabTemplate)?mp.leaveSlabTemplate:def.modules.payroll.leaveSlabTemplate,
      employees:Array.isArray(mp.employees)?mp.employees:def.modules.payroll.employees
    };
    out.modules.signRegister={
      fileName:ms.fileName||'',
      rawLines:Array.isArray(ms.rawLines)?ms.rawLines:[],
      records:Array.isArray(ms.records)?ms.records:[]
    };
    out.modules.pos={
      counters:{...def.modules.pos.counters,...(mpos.counters||{})},
      slips:Array.isArray(mpos.slips)?mpos.slips:[],
      milkSales:Array.isArray(mpos.milkSales)?mpos.milkSales:[]
    };
    out.modules.transactions={
      nextId:num(mtx.nextId)||1,
      records:Array.isArray(mtx.records)?mtx.records:[]
    };
    return out;
  }

  const s1=src.settings||{},p1=src.payroll||{},sr1=src.signRegister||{},pos1=src.pos||{},tx1=src.tx||{};
  const out=clone(def);
  out.meta.lastBackupAt=src.lastBackupAt||null;
  out.settings.society={
    nameGu:s1.societyGu||def.settings.society.nameGu,
    nameEn:s1.societyEn||def.settings.society.nameEn,
    address:s1.address||def.settings.society.address,
    bankSubtitle:s1.bankSubtitle||def.settings.society.bankSubtitle,
    theme:s1.theme||def.settings.society.theme,
    printNameLang:s1.printNameLang||def.settings.society.printNameLang,
    dateLang:s1.dateLang||def.settings.society.dateLang
  };
  out.settings.payroll={
    pfRate:s1.pfRate!==undefined?num(s1.pfRate):def.settings.payroll.pfRate,
    bonusMultiplier:s1.bonusMult!==undefined?num(s1.bonusMult):def.settings.payroll.bonusMultiplier,
    autoSyncBonus:s1.autoSyncBonus!==undefined?Boolean(s1.autoSyncBonus):def.settings.payroll.autoSyncBonus
  };
  out.settings.signRegister={
    bankHeader:s1.srBank||def.settings.signRegister.bankHeader,
    dateShiftHeader:s1.srDateShift||def.settings.signRegister.dateShiftHeader,
    rowHeight:s1.srRowHeight||def.settings.signRegister.rowHeight
  };
  out.settings.pos={
    printerName:s1.printer||def.settings.pos.printerName,
    slip1:{text:s1.slip1Text||def.settings.pos.slip1.text,amount:s1.slip1Amt!==undefined?num(s1.slip1Amt):def.settings.pos.slip1.amount},
    slip2:{text:s1.slip2Text||def.settings.pos.slip2.text,amount:s1.slip2Amt!==undefined?num(s1.slip2Amt):def.settings.pos.slip2.amount},
    customSlipText:s1.slip3Text||def.settings.pos.customSlipText,
    milkTitle:s1.milkTitle||def.settings.pos.milkTitle,
    buffaloRate:s1.bufRate!==undefined?num(s1.bufRate):def.settings.pos.buffaloRate,
    cowRate:s1.cowRate!==undefined?num(s1.cowRate):def.settings.pos.cowRate,
    layout:{
      widthMm:num(s1.posW)||60,offsetXMm:num(s1.posX)||0,
      fontNamePx:num(s1.posSn)||15,fontAmountPx:num(s1.posSa)||46,
      fontTextPx:num(s1.posSl)||22,fontDatePx:num(s1.posSd)||12,
      boldText:s1.posBold!==undefined?Boolean(s1.posBold):true
    }
  };
  out.settings.transactions={
    feeRatePercent:s1.txFeeRate!==undefined?num(s1.txFeeRate):0.5,
    feeMaxCap:s1.txFeeCap!==undefined?num(s1.txFeeCap):20,
    printPaper:s1.txPaper||'A4 portrait'
  };
  out.settings.shortcuts={
    enabled:s1.shortcutsEnabled!==undefined?Boolean(s1.shortcutsEnabled):true,
    keys:{...def.settings.shortcuts.keys,...(s1.shortcuts||{})}
  };

  const pfYrs={};
  Object.entries(p1.pfYears||def.modules.payroll.pfYears).forEach(([yk,yv])=>{
    pfYrs[yk]={
      completedMonths:Array.isArray(yv.completedMonths)?yv.completedMonths:Array(12).fill(false),
      interestEntries:Array.isArray(yv.interestEntries)?yv.interestEntries:(Array.isArray(yv.interest)?yv.interest:[])
    };
  });
  out.modules.payroll={
    activePfYear:p1.activePfYear||2026,
    pfShowInterestPanel:Boolean(p1.pfShowInterestPanel),
    labels:p1.labels||def.modules.payroll.labels,
    periodMeta:p1.periodMeta||def.modules.payroll.periodMeta,
    yearlySnapshots:{
      salaries:p1.yearlySalaries||{},
      bonuses:p1.yearlyBonuses||{},
      leaves:p1.yearlyLeaves||{}
    },
    pfYears:pfYrs,
    leaveSlabTemplate:Array.isArray(p1.leaveSlabTemplate)?p1.leaveSlabTemplate:def.modules.payroll.leaveSlabTemplate,
    employees:Array.isArray(p1.employees)?p1.employees.map(e=>({
      id:e.id,
      orderNo:num(fallbackIfNull(e.orderNo,e.kram))||e.id,
      nameGu:fallbackIfNull(e.nameGu,fallbackIfNull(e.gu,'')),
      nameEn:fallbackIfNull(e.nameEn,fallbackIfNull(e.en,'')),
      bankAccountNo:fallbackIfNull(e.bankAccountNo,fallbackIfNull(e.ac,'')),
      salary:e.salary?{...e.salary}:{basic:num(e.basic),allowance:num(e.allowance),bmc:num(e.bmc),loan:num(e.loan),tax:num(e.tax)},
      bonusAmount:num(fallbackIfNull(e.bonusAmount,e.bonus)),
      leave:e.leave?clone(e.leave):{
        days:num(e.leaveDays),
        periods:(e.periods||[]).map(pr=>({salYear:pr.salYear,fromMonth:pr.fromMonth,toMonth:pr.toMonth,months:num(pr.months),basic:num(pr.basic),allowance:num(fallbackIfNull(pr.allowance,pr.allow))}))
      },
      pf:e.pf&&!Array.isArray(e.pf)?{...e.pf}:{openingBalance:num(e.pfOpening),monthlyContribution:num(e.monthlyPf)}
    })):def.modules.payroll.employees
  };
  out.modules.signRegister={
    fileName:sr1.fileName||'',
    rawLines:Array.isArray(sr1.rawLines)?sr1.rawLines:[],
    records:Array.isArray(sr1.records)?sr1.records.map((r,i)=>({
      id:r.id||('sr_'+(i+1)),
      serialNo:num(fallbackIfNull(r.serialNo,r.no))||i+1,
      accountNo:fallbackIfNull(r.accountNo,fallbackIfNull(r.acNo,'')),
      memberCode:fallbackIfNull(r.memberCode,fallbackIfNull(r.code,'')),
      farmerName:r.farmerName||'',
      amount:num(r.amount),
      withdrawAmount:r.withdrawAmount!==undefined?r.withdrawAmount:''
    })):[]
  };
  const slips1=Array.isArray(pos1.slips)?pos1.slips:[];
  const milk1=(pos1.milk&&Array.isArray(pos1.milk.rows))?pos1.milk.rows:[];
  out.modules.pos={
    counters:{
      nextSlipNo:(num(pos1.last)||0)+1,
      nextMilkNo:(num(pos1.milk&&pos1.milk.n)||0)+1,
      nextMealPassNo:num(pos1.mealPass&&pos1.mealPass.next)||1
    },
    slips:slips1.map((s,i)=>({
      id:s.id||i+1,slipNo:num(fallbackIfNull(s.slipNo,s.no))||i+1,date:s.date||todayIso(),time:s.time||'00:00:00',
      type:s.type||'Custom',text:s.text||'',amount:num(s.amount),slipDate:s.slipDate||s.on||s.date||todayIso()
    })),
    milkSales:milk1.map((r,i)=>({
      id:r.id||i+1,serialNo:num(fallbackIfNull(r.serialNo,r.sr))||i+1,date:r.date||todayIso(),time:r.time||'00:00:00',
      milkType:fallbackIfNull(r.milkType,fallbackIfNull(r.milk,'ભેંસ')),liters:num(fallbackIfNull(r.liters,r.liter)),rate:num(r.rate),amount:num(r.amount),
      paymentType:fallbackIfNull(r.paymentType,fallbackIfNull(r.ptype,'cash')),customerName:fallbackIfNull(r.customerName,fallbackIfNull(r.customer,'')),isSample:Boolean(fallbackIfNull(r.isSample,r.sample))
    }))
  };
  const txRows1=Array.isArray(tx1.rows)?tx1.rows:[];
  out.modules.transactions={
    nextId:num(tx1.nextId)||(txRows1.length?Math.max(...txRows1.map(r=>num(r.id)))+1:1),
    records:txRows1.map(r=>({
      id:num(r.id),date:r.date||r.entry_date||todayIso(),sabhasadNo:num(fallbackIfNull(r.sabhasadNo,r.sabhasad_no)),
      amount:num(r.amount),fee:num(fallbackIfNull(r.fee,r.transaction_fee))
    }))
  };
  return out;
}

let DB=(()=>{
  try{
    const raw=localStorage.getItem(DB_KEY);
    if(raw){
      const p=JSON.parse(raw);
      if(p&&(p.modules||p.payroll)&&p.settings) return normalizeRestoredDB(p);
    }
  }catch(e){}
  return buildDefaultDB();
})();

let _dbDirty=false;
function saveDB(){
  if(!DB.meta)DB.meta={schema:'vasna-dairy-unified',version:2};
  const _nowIso=new Date().toISOString();DB.meta.updatedAt=_nowIso;DB.meta.lastBackupAt=_nowIso;
  try{localStorage.setItem(DB_KEY,JSON.stringify(DB));}catch(e){}
  const totalRecs=DB.modules.payroll.employees.length+DB.modules.signRegister.records.length+DB.modules.pos.slips.length+DB.modules.pos.milkSales.length+DB.modules.transactions.records.length;
  const txt=$('#hdr-db-text');
  if(txt)txt.textContent=`SQLite v2 · ${totalRecs} records`;
  if(window.electronAPI&&typeof window.electronAPI.saveDB==='function'){
    _dbDirty=true;
    window.electronAPI.saveDB(DB).then(()=>{_dbDirty=false;}).catch(err=>console.error('SQLite save error:',err));
  }
}
if(typeof window!=='undefined'&&typeof window.addEventListener==='function'){
  window.addEventListener('beforeunload',()=>{
    if(_dbDirty&&window.electronAPI&&typeof window.electronAPI.saveDBSync==='function'){
      try{window.electronAPI.saveDBSync(DB);_dbDirty=false;}catch(e){}
    }
  });
}

function applyGlobalThemeAndVars(){
  const s=DB.settings;
  document.documentElement.setAttribute('data-theme',s.society.theme||'light');
  document.documentElement.style.setProperty('--print-row-height',s.signRegister.rowHeight||'30px');
  document.documentElement.style.setProperty('--w',s.pos.layout.widthMm||60);
  document.documentElement.style.setProperty('--x',s.pos.layout.offsetXMm||0);
  document.documentElement.style.setProperty('--sn',(s.pos.layout.fontNamePx||15)+'px');
  document.documentElement.style.setProperty('--sa',(s.pos.layout.fontAmountPx||46)+'px');
  document.documentElement.style.setProperty('--sl',(s.pos.layout.fontTextPx||22)+'px');
  document.documentElement.style.setProperty('--sd',(s.pos.layout.fontDatePx||12)+'px');
  document.documentElement.style.setProperty('--wl',s.pos.layout.boldText?700:500);
  $('#hdr-society').textContent=s.society.nameGu||'વાસણા (બો) દુધ ઉ.સ.મં.લિ.';
}

/* ==========================================================================
   3. ROUTER & 4-FILE BOOKMARK NAVIGATION
   ========================================================================== */
const MODULES=[
  {id:'payroll',icon:'💼',title:'Dairy Payroll',sub:'Salary · PF · Bonus · Leave',defaultPage:'payroll-dash',pages:[
    ['payroll-dash','📊 Overview'],['payroll-salary','💰 Salary'],['payroll-bank','🏦 Bank Stmt'],
    ['payroll-bonus','🎁 Bonus'],['payroll-leave','📅 Leave Pay'],['payroll-pf','📈 PF Ledger'],['payroll-emp','👥 Employees']
  ]},
  {id:'sign',icon:'✍️',title:'Sign Register',sub:'Bank PDF / Excel & A4 Sign',defaultPage:'sign-register',pages:[]},
  {id:'pos',icon:'🧾',title:'Deposit Slip & Milk POS',sub:'80mm Slips · Milk · Meal Pass',defaultPage:'pos-slips',pages:[
    ['pos-slips','🧾 Deposit Slips'],['pos-milk','🥛 Milk Sale POS'],['pos-summary','📋 Slip Summary'],['pos-passes','🍽️ Meal Pass']
  ]},
  {id:'tx',icon:'📑',title:'Transaction Manager',sub:'Sabhasad Ledger & Fees',defaultPage:'tx-dash',pages:[
    ['tx-dash','📊 Dashboard'],['tx-entry','➕ New Entry'],['tx-summary','📑 Ledger & Print']
  ]}
];

let curPage='payroll-dash',bankType='regular',pfEmp='all',srView='table',srSearch='';
let milkType='ભેંસ',milkPay='cash',slipFilterDate=todayIso(),slipSort='no',slipSortAsc=false,posDayRes=null;
let slipFilterType='',slipSearch='',txView='daily',txFrom='',txTo='',txMember='',txSubtotals=true,txSort='default',txSortAsc=true;

function resetUiFilters(){
  bankType='regular';pfEmp='all';srView='table';srSearch='';
  slipFilterDate=todayIso();slipFilterType='';slipSearch='';
  txView='daily';txFrom='';txTo='';txMember='';txSort='default';txSortAsc=true;
}

function renderBookmarkBar(){
  const activeMod=curPage==='settings'?null:MODULES.find(m=>m.id===curPage.split('-')[0]||(m.id==='sign'&&curPage==='sign-register'));
  $('#bookmark-bar').innerHTML=MODULES.map(m=>`<button type="button" class="bm-btn ${activeMod&&activeMod.id===m.id?'active':''}" data-go="${m.defaultPage}">
    <span class="bm-ico">${m.icon}</span><div><div class="bm-title">${m.title}</div><div class="bm-sub">${m.sub}</div></div>
  </button>`).join('');
  const sub=$('#subnav-bar');
  if(activeMod && activeMod.pages.length){
    sub.classList.remove('hidden');
    sub.innerHTML=activeMod.pages.map(([pg,lbl])=>`<button type="button" class="sub-btn ${curPage===pg?'active':''}" data-go="${pg}">${lbl}</button>`).join('');
  }else sub.classList.add('hidden');
  $('#btn-top-settings').classList.toggle('primary',curPage==='settings');
}

function syncPrintStyle(isPos){
  let css='@page{size:A4 portrait;margin:8mm;}';
  if(isPos||document.body.classList.contains('printing-pos')) css='@page{size:80mm auto;margin:0;}';
  else if(curPage==='payroll-pf'&&pfEmp==='all') css='@page{size:A4 landscape;margin:6mm;}';
  else if(curPage==='tx-summary') css=`@page{size:${S().transactions.printPaper||'A4 portrait'};margin:10mm;}`;
  const st=$('#dynamic-print-style');if(st)st.textContent=css;
}

let posPrintBusy=false;
async function triggerPosPrint(cb){
  if(posPrintBusy)return;
  posPrintBusy=true;
  document.body.classList.add('printing-pos');
  syncPrintStyle(true);
  let didPrint=false;
  try{
    if(window.electronAPI&&typeof window.electronAPI.printSilent==='function'){
      const pos=S().pos||{},layout=pos.layout||{};
      const result=await window.electronAPI.printSilent({
        html:$('#pos-print-area').innerHTML,
        cssVars:{
          w:layout.widthMm||60,
          sn:layout.fontNamePx||15,
          sa:layout.fontAmountPx||46,
          sl:layout.fontTextPx||22,
          wl:layout.boldText?700:500,
          sd:layout.fontDatePx||12
        }
      });
      if(result&&result.ok===false){
        toast(`POS print failed: ${result.error||'No printer accepted the job'}`);
        return;
      }
    }else{
      await new Promise((resolve,reject)=>{
        const afterPrint=()=>resolve();
        window.addEventListener('afterprint',afterPrint,{once:true});
        try{
          window.print();
        }catch(err){
          window.removeEventListener('afterprint',afterPrint);
          reject(err);
        }
      });
    }
    didPrint=true;
  }catch(err){
    toast(`POS print failed: ${err&&err.message?err.message:'Unknown error'}`);
  }finally{
    document.body.classList.remove('printing-pos');
    syncPrintStyle(false);
    posPrintBusy=false;
  }
  if(didPrint&&cb)cb();
}

const VIEWS={
  'payroll-dash':()=>vPayrollDash(),'payroll-salary':()=>vPayrollSalary(),'payroll-bank':()=>vPayrollBank(),
  'payroll-bonus':()=>vPayrollBonus(),'payroll-leave':()=>vPayrollLeave(),'payroll-pf':()=>vPayrollPF(),
  'payroll-emp':()=>vPayrollEmp(),'sign-register':()=>vSignRegister(),'pos-slips':()=>vPosSlips(),
  'pos-milk':()=>vPosMilk(),'pos-summary':()=>vPosSummary(),'pos-passes':()=>vPosPasses(),
  'tx-dash':()=>vTxDash(),'tx-entry':()=>vTxEntry(),'tx-summary':()=>vTxSummary(),'settings':()=>vSettings()
};

function go(page){
  curPage=page;
  renderBookmarkBar();
  syncPrintStyle(false);
  const ws=$('#workspace');
  ws.innerHTML=(VIEWS[page]||VIEWS['payroll-dash'])();
  afterRender(page);
  saveDB();
}

/* ==========================================================================
   4. MODULE 1: DAIRY PAYROLL & PF LEDGER
   ========================================================================== */
const P=()=>DB.modules.payroll;
const SR=()=>DB.modules.signRegister;
const POS=()=>DB.modules.pos;
const TX=()=>DB.modules.transactions;
const S=()=>DB.settings;

const empById=id=>P().employees.find(e=>e.id==id);
const empName=e=>S().society.printNameLang==='en'?(e.nameEn||e.nameGu):(e.nameGu||e.nameEn);
const sortEmps=()=>P().employees.sort((a,b)=>(num(a.orderNo)-num(b.orderNo))||(a.id-b.id));


function renumberTxByDate(){
  const byDate={};
  const sorted=TX().records.slice().sort((a,b)=>String(a.date||'').localeCompare(String(b.date||''))||num(a.entryNo)-num(b.entryNo)||num(a.id)-num(b.id));
  sorted.forEach(r=>{
    const d=r.date||todayIso();
    byDate[d]=(byDate[d]||0)+1;
    r.entryNo=byDate[d];
  });
  TX().records=sorted;
}
function getNextDailyTxNo(dt){
  const d=dt||todayIso();
  const dayRecs=TX().records.filter(r=>r.date===d);
  return dayRecs.length+1;
}
renumberTxByDate();
function seedYearlySalarySnapshots(){
  const ys=P().yearlySnapshots.salaries||(P().yearlySnapshots.salaries={});
  P().employees.forEach(emp=>{
    const eid=String(emp.id),base=emp.salary||{};
    if(!ys['2026'])ys['2026']={};
    if(!ys['2026'][eid])ys['2026'][eid]={...base};
    (emp.leave&&Array.isArray(emp.leave.periods)?emp.leave.periods:[]).forEach(lp=>{
      const sy=String(lp.salYear||'');
      if(sy){
        if(!ys[sy])ys[sy]={};
        if(!ys[sy][eid]){
          ys[sy][eid]={basic:num(lp.basic),allowance:num(lp.allowance),bmc:num(base.bmc),loan:num(base.loan),tax:num(base.tax)};
        }
      }
    });
  });
  Object.keys(ys).filter(k=>/^\d{4}$/.test(k)).forEach(yr=>{
    for(let m=1;m<=12;m++){
      const mk=`${yr}-${String(m).padStart(2,'0')}`;
      if(!ys[mk])ys[mk]=clone(ys[yr]);
    }
  });
}
seedYearlySalarySnapshots();

let srSubTab='register',srOriginalFile=null;
