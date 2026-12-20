/* =====================================================================
   PRINT REPORTS (Rab_Invoice, Payment Voucher MSF, Customer_SOA, CustomerOSBAgedReport,
   Profit_Loss_Statment, Petty Cash Summary Report, overview reports)
   ===================================================================== */
function amountInWords(n) {
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const w = x => x < 20 ? a[x] : x < 100 ? b[Math.floor(x / 10)] + (x % 10 ? '-' + a[x % 10] : '') : x < 1000 ? a[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' and ' + w(x % 100) : '') : x < 1e6 ? w(Math.floor(x / 1000)) + ' Thousand' + (x % 1000 ? ' ' + w(x % 1000) : '') : w(Math.floor(x / 1e6)) + ' Million' + (x % 1e6 ? ' ' + w(x % 1e6) : '');
  const v = Math.abs(r2(n)), i = Math.floor(v), f = Math.round((v - i) * 100);
  return (i ? w(i) : 'Zero') + ' Dirhams' + (f ? ' and ' + w(f) + ' Fils' : '') + ' Only';
}
/* RAB document guidelines — every printed document uses the logo and the logo colours:
   charcoal #212123 (text, footer) · RAB green #0e7a3a (headings, table headers) · gold #c9a227 (rules, highlights) */
const DOC = { green: '#0e7a3a', greenD: '#0b4d27', soft: '#eef7f1', line: '#d3e6da', gold: '#c9a227', goldL: '#f6efd6', char: '#212123' };
const absUrl = u => !u ? '' : /^(data:|https?:)/.test(u) ? u : new URL(u, location.href).href;
/* logo pictures are embedded into each document (print windows cannot load picture files reliably) */
const DOC_IMG = {};
async function docImg(u) { if (!u || u.startsWith('data:')) return u || ''; if (DOC_IMG[u]) return DOC_IMG[u]; try { const r = await fetch(absUrl(u)); const bl = await r.blob(); DOC_IMG[u] = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(bl); }); } catch (e) { DOC_IMG[u] = absUrl(u); } return DOC_IMG[u]; }
function preloadDocImages() { [BRAND_ORIG.full, BRAND_ORIG.img, brandGet().img].forEach(u => u && docImg(u)); }
const docSrc = u => !u ? '' : u.startsWith('data:') ? u : (DOC_IMG[u] || absUrl(u));
/* printDoc: every report and document in RAB comes here. It no longer opens a pop-up: the document opens in the
   Report Viewer (js/16-report-center.js) with Print · PDF · Excel · E-mail · WhatsApp · Share. docHtml builds the page. */
let DOC_CAP = null;   // when set (Report Center), documents are collected here instead of opening the viewer
function printDoc(title, inner, o = {}) { const spec = { title, inner, o }; if (DOC_CAP) { DOC_CAP.push(spec); return spec; } if (window.RV) RV.open(spec); else { const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to print.', 'warn'); w.document.write(docHtml(title, inner, o)); w.document.close(); } return spec; }
function docHtml(title, inner, o = {}) {
  const c = company(), b = brandGet();
  const logo = docSrc(b.img || BRAND_ORIG.full || ''), mark = docSrc(BRAND_ORIG.img || ''), wmark = docSrc(BRAND_ORIG.full || b.img || '');
  const meta = (o.meta || []).filter(m => m[1] !== undefined && m[1] !== null && m[1] !== '');
  const contact = [c.TelephoneNumber && '☎ ' + c.TelephoneNumber, c.Email && '✉ ' + c.Email, c.Website && '🌐 ' + c.Website].filter(Boolean).map(esc).join('&nbsp;&nbsp;·&nbsp;&nbsp;');
  const D = DOC;
  return (`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}${o.no ? ' ' + esc(o.no) : ''}</title><style>
    @page{size:A4 ${o.landscape ? 'landscape' : 'portrait'};margin:12mm 12mm 22mm}
    *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    body{font-family:'Segoe UI',Arial,sans-serif;color:${D.char};margin:0;padding:26px 32px 90px;font-size:12.5px;background:#fff}
    .wm{position:fixed;left:50%;top:54%;transform:translate(-50%,-50%) rotate(-8deg);height:${o.landscape ? '62vh' : '52vh'};max-height:560px;width:auto;opacity:.07;pointer-events:none;z-index:0}
    .doc{position:relative;z-index:1}
    .hd{display:flex;justify-content:space-between;align-items:center;gap:20px;padding-bottom:14px}
    .brand{display:flex;align-items:center;gap:16px}.brand img{height:82px;width:auto}
    .co{font-size:19px;font-weight:800;color:${D.char};letter-spacing:.2px}.co2{font-size:15px;color:${D.greenD};direction:rtl;font-weight:600;margin-top:1px}
    .meta{color:#555;font-size:11px;line-height:1.55;margin-top:3px}
    .ttl{text-align:right}.ttl h1{font-size:22px;margin:0;color:${D.green};text-transform:uppercase;letter-spacing:2px;font-weight:800}
    .ttl .sub{color:#666;margin-top:3px}
    .mbox{display:inline-grid;grid-template-columns:auto auto;gap:3px 14px;margin-top:8px;padding:8px 12px;border:1px solid ${D.line};border-top:3px solid ${D.gold};border-radius:6px;background:${D.soft};text-align:left;font-size:11.5px}
    .mbox span{color:#666}.mbox b{color:${D.char}}
    .rule{height:5px;background:linear-gradient(90deg,${D.char} 0 22%,${D.greenD} 22% 60%,${D.green} 60% 88%,${D.gold} 88%);border-radius:3px;margin-bottom:18px}
    table{width:100%;border-collapse:collapse;margin-top:10px}
    thead{display:table-header-group} tfoot{display:table-row-group} tr{page-break-inside:avoid}
    table.page{margin:0}table.page>thead>tr>td,table.page>tbody>tr>td,table.page>tfoot>tr>td{padding:0;border:0;background:none!important}table.page>tfoot{display:table-footer-group}.fspace{height:0}
    th{background:${D.green};color:#fff;padding:8px 9px;text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.5px;border-bottom:2px solid ${D.gold}}
    td{padding:7px 9px;border-bottom:1px solid ${D.line};vertical-align:top} tbody tr:nth-child(even) td{background:#f7fbf8}
    td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
    tfoot td{font-weight:700;background:${D.soft};border-top:2px solid ${D.green};color:${D.char}}
    .box{display:grid;grid-template-columns:1fr 1fr;gap:6px 30px;margin:4px 0 12px;padding:10px 14px;border:1px solid ${D.line};border-left:4px solid ${D.green};border-radius:6px}
    .box div{border-bottom:1px dotted #c9d6cd;padding:3px 0}.box b{display:inline-block;min-width:130px;color:${D.greenD};font-weight:600}
    .tot{margin-left:auto;width:330px;margin-top:14px;border:1px solid ${D.line};border-radius:6px;overflow:hidden}
    .tot div{display:flex;justify-content:space-between;padding:6px 10px;border-bottom:1px solid ${D.line}}
    .tot .g{background:${D.char};color:#fff;font-weight:700;font-size:14.5px;border-bottom:0;border-top:3px solid ${D.gold}}.tot .g span:last-child{color:${D.gold}}
    .words{margin-top:12px;padding:9px 12px;background:${D.goldL};border-left:4px solid ${D.gold};font-style:italic;border-radius:0 6px 6px 0}
    .sig{display:flex;justify-content:space-between;margin-top:64px;gap:30px}.sig div{flex:1;border-top:1.5px solid ${D.char};padding-top:6px;text-align:center;color:#555;font-size:11.5px}
    .neg{color:#a80000}.grp td{background:${D.soft}!important;font-weight:700;color:${D.greenD};border-top:1px solid ${D.green}}
    .stamp{position:absolute;right:30px;top:150px;transform:rotate(-12deg);border:3px solid currentColor;border-radius:8px;padding:4px 16px;font-size:22px;font-weight:900;letter-spacing:3px;opacity:.55}
    .stamp.paid{color:${D.green}}.stamp.unpaid{color:#b42318}.stamp.due{color:#b7791f}.stamp.quote{color:${D.gold}}
    .ft{position:fixed;left:0;right:0;bottom:0;background:${D.char};color:#e9e9e9;border-top:3px solid ${D.gold};padding:8px 32px;font-size:10.5px;display:flex;justify-content:space-between;gap:16px;align-items:center}
    .ft img{height:24px;background:#fff;border-radius:4px;padding:2px}.ft .l{display:flex;align-items:center;gap:10px}.ft b{color:${D.gold}}
    .bar{position:fixed;bottom:56px;right:14px;z-index:5}.bar button{padding:9px 16px;background:${D.green};color:#fff;border:none;border-bottom:3px solid ${D.gold};border-radius:6px;cursor:pointer;font-weight:700}
    p{margin:8px 0}
    @media print{.bar{display:none}body{padding:0}.ft{padding:5px 12mm;font-size:9.5px}.fspace{height:16mm}}</style></head><body>
    ${wmark ? `<img class="wm" src="${wmark}" alt="">` : ''}
    ${o.embed ? '' : '<div class="bar"><button onclick="print()">🖨 Print / Save PDF</button></div>'}
    <table class="page"><tbody><tr><td><div class="doc">
    ${o.stamp ? `<div class="stamp ${o.stamp.cls}">${esc(o.stamp.t)}</div>` : ''}
    <div class="hd"><div class="brand">${logo ? `<img src="${logo}" alt="logo">` : ''}<div><div class="co">${esc(c.CompanyFullName || 'Company name')}</div>${c.ArabicName ? `<div class="co2">${esc(c.ArabicName)}</div>` : ''}<div class="meta">${esc([c.Address, c.City, c.Country].filter(Boolean).join(', '))}${c.POBox ? ' · P.O. Box ' + esc(c.POBox) : ''}${c.BusinessType ? '<br>' + esc(c.BusinessType) : ''}</div></div></div>
    <div class="ttl"><h1>${esc(title)}</h1>${o.sub ? `<div class="sub">${o.sub}</div>` : ''}${meta.length ? `<div class="mbox">${meta.map(m => `<span>${esc(m[0])}</span><b>${esc(m[1])}</b>`).join('')}</div>` : ''}</div></div>
    <div class="rule"></div>${inner}</div></td></tr></tbody><tfoot><tr><td><div class="fspace"></div></td></tr></tfoot></table>
    <div class="ft"><div class="l">${mark ? `<img src="${mark}" alt="">` : ''}<span><b>${esc(c.CompanyFullName || '')}</b>${contact ? '&nbsp;&nbsp;·&nbsp;&nbsp;' + contact : ''}</span></div><span>${o.foot || 'Computer generated document · E.O.E.'} · Printed ${fdt(nowIso())} by ${esc(me())}</span></div></body></html>`);
}
const stampFor = h => ttCode(h.TransectionType) === 4 ? { t: 'QUOTATION', cls: 'quote' } : num(h.Transection_Amount) > 0 && num(h.Bal_Trans_Amount) <= 0 ? { t: 'PAID', cls: 'paid' } : num(h.Paid_Amount) > 0 ? { t: 'PARTLY PAID', cls: 'due' } : { t: 'UNPAID', cls: 'unpaid' };
function printInvoice(h) {
  const L = linesOf('svcLines', h.OUTSR_ID), S = linesOf('supLines', h.OUTSR_ID), cur = h.Transection_Currency || 'AED', bank = DB.peek('bank').find(b => b.DefaultBankAccount), cust = DB.peek('cust').find(x => norm(x.CustomerName) === norm(h.Company_Name)) || {};
  const rows = L.length ? L.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.Type_Of_Transection || '')}${l.Remarks ? `<br><span style="color:#666">${esc(l.Remarks)}</span>` : ''}</td><td>${esc(l.Delivery_Location || '')}</td><td class="n">${intf(l.Trnsction_Qty)}</td><td class="n">${money(l.Goverment_Fee)}</td><td class="n">${money(l.Trnsction_Charges)}</td><td class="n">${money(l.Transection_Amount)}</td></tr>`).join('')
    : S.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.Item_Decs || '')}</td><td>${esc(l.Item_Ctgry || '')}</td><td class="n">${intf(l.Qty)}</td><td class="n">${money(l.Unit_Price)}</td><td class="n"></td><td class="n">${money(l.Line_Amount)}</td></tr>`).join('');
  printDoc(h.TransectionType === 'Quotation' ? 'Quotation' : 'Tax Invoice', `
    <div class="box"><div><b>Bill to</b>${esc(h.Company_Name || '')}</div><div><b>Contact name</b>${esc(h.Contact_Name || '')}</div><div><b>Contact nr</b>${esc(h.Driver_Contact_Nr || '')}</div><div><b>E-mail</b>${esc(h.Client_Email || '')}</div>${cust.TRN ? `<div><b>Customer TRN</b>${esc(cust.TRN)}</div>` : ''}<div><b>Service</b>${esc(h.Service_Type || '')}</div>${h.Beneficiary_Name ? `<div><b>Beneficiary</b>${esc(h.Beneficiary_Name)}</div>` : ''}</div>
    <table><thead><tr><th>No.</th><th>Type of transaction</th><th>Govt. location</th><th class="n">Qty</th><th class="n">Govt. fee</th><th class="n">Charges</th><th class="n">Amount ${cur}</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="tot"><div><span>Invoice amount</span><b>${money(h.Transection_Amount)}</b></div><div><span>Paid amount</span><b>${money(h.Paid_Amount)}</b></div><div class="g"><span>Balance due</span><span>${cur} ${money(h.Bal_Trans_Amount)}</span></div></div>
    <div class="words">${amountInWords(h.Transection_Amount)}</div>${h.Remarks ? `<p><b>Remarks:</b> ${esc(h.Remarks).replace(/\n/g, '<br>')}</p>` : ''}
    ${bank ? `<div class="box" style="margin-top:16px;grid-template-columns:1fr 1fr 1fr"><div><b style="min-width:0">Bank</b><br>${esc(bank.Bank_Desc)}</div><div><b style="min-width:0">Account</b><br>${esc(bank.Account_Name || '')} ${esc(bank.Account_Number || '')}</div><div><b style="min-width:0">IBAN / SWIFT</b><br>${esc(bank.IBAN || '')} · ${esc(bank.SWIFT_Number || '')}</div></div>` : ''}
    <div class="sig"><div>Prepared by: ${esc(h.CreatedBy || me())}</div><div>Customer signature</div><div>Authorized signature &amp; stamp</div></div>`, { no: h.Transection_Nr, stamp: stampFor(h), mailTo: h.Client_Email || cust.PrimaryContactEmailAddress || '', mailName: h.Contact_Name || h.Company_Name, phone: h.Driver_Contact_Nr || '', meta: [[h.TransectionType === 'Quotation' ? 'Quotation No.' : 'Invoice No.', h.Transection_Nr], ['Date', fdate(h.Transection_Date)], ['Currency', cur], ['Status', h.PaymentStatus || '']] });
}
function printVoucher(list, receipt) {
  const h0 = list[0] || {}, tot = sum(list, r => r.Paid_Amount);
  printDoc(receipt ? 'Receipt Voucher' : 'Payment Voucher', `
    <div class="box"><div><b>${receipt ? 'Received from' : 'Pay to'}</b>${esc(h0.Company_Name || '')}</div><div><b>Contact Number</b>${esc(h0.Driver_Contact_Nr || '')}</div><div><b>Payment method</b>${esc(h0.PaymentMethod || '')}</div><div><b>Bank / A/C</b>${esc(h0.Beneficiary_Bank_Details || '')} ${esc(h0.Bank_Trns_No ? '· Ref ' + h0.Bank_Trns_No : '')}</div></div>
    <table><thead><tr><th>Sr. No</th><th>Transaction date</th><th>Transaction number</th><th>Description</th><th class="n">Bill amount</th><th class="n">Amount paid</th><th class="n">Balance</th></tr></thead><tbody>${list.map((h, i) => `<tr><td>${i + 1}</td><td>${fdate(h.Transection_Date)}</td><td>${esc(h.Transection_Nr)}</td><td>${esc(h.Service_Type || h.TransectionType || '')}${h.Remarks ? ' — ' + esc(String(h.Remarks).split('\n').pop()) : ''}</td><td class="n">${money(h.Transection_Amount)}</td><td class="n">${money(h.Paid_Amount)}</td><td class="n">${money(h.Bal_Trans_Amount)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="5">Total</td><td class="n">${money(tot)}</td><td class="n">${money(sum(list, 'Bal_Trans_Amount'))}</td></tr></tfoot></table>
    <div class="words">${amountInWords(tot)}</div><div class="sig"><div>Prepared by: ${esc(me())}</div><div>Authorized by</div><div>Received by</div></div>`, { no: h0.PaymentVoucherNr, mailTo: h0.Client_Email || '', mailName: h0.Contact_Name || h0.Company_Name, phone: h0.Driver_Contact_Nr || '', meta: [['Voucher No.', h0.PaymentVoucherNr || '—'], ['Date', fdate(h0.PaymentDate || today())], ['Amount', (h0.Amount_Paid_Currency || h0.Transection_Currency || 'AED') + ' ' + money(tot)]] });
}
function printSOA(co, from, to) {
  if (!co) return toast('No company selected.', 'warn');
  const all = DB.peek('trans').filter(t => t.Company_Name === co && num(t.Transection_Type) !== 4).sort((a, b) => String(a.Transection_Date).localeCompare(String(b.Transection_Date)));
  const before = from ? all.filter(t => String(t.Transection_Date) < from) : [], rows = all.filter(t => inPeriod(t, from, to));
  const ob = { amt: sum(before, 'Transection_Amount'), paid: sum(before, 'Paid_Amount') }; let run = ob.amt - ob.paid;
  printDoc('Statement of Account', `<div class="box"><div><b>Customer / Supplier</b>${esc(co)}</div><div><b>Contact</b>${esc((all[all.length - 1] || {}).Contact_Name || '')}</div><div><b>Period</b>${from ? fdate(from) : fdate((all[0] || {}).Transection_Date)} → ${fdate(to || today())}</div><div><b>Open balance</b>${money(sum(all, 'Bal_Trans_Amount'))}</div></div>
    <table><thead><tr><th>Date</th><th>Rcrd ID</th><th>Trans. Nr</th><th>Type</th><th>P.V. Nr</th><th class="n">Invoices (Dr)</th><th class="n">Paid (Cr)</th><th class="n">Running balance</th></tr></thead><tbody>
    ${from ? `<tr class="grp"><td colspan="5">Opening balance</td><td class="n">${money(ob.amt)}</td><td class="n">${money(ob.paid)}</td><td class="n">${money(run)}</td></tr>` : ''}
    ${rows.map(t => { run += num(t.Transection_Amount) - num(t.Paid_Amount); return `<tr><td>${fdate(t.Transection_Date)}</td><td>${t.OUTSR_ID}</td><td>${esc(t.Transection_Nr)}</td><td>${esc(t.Service_Type || t.TransectionType || '')}</td><td>${esc(t.PaymentVoucherNr || '')}</td><td class="n">${money(t.Transection_Amount)}</td><td class="n">${money(t.Paid_Amount)}</td><td class="n ${run < 0 ? 'neg' : ''}">${money(run)}</td></tr>`; }).join('')}</tbody>
    <tfoot><tr><td colspan="5">Total</td><td class="n">${money(sum(rows, 'Transection_Amount') + ob.amt)}</td><td class="n">${money(sum(rows, 'Paid_Amount') + ob.paid)}</td><td class="n">${money(run)}</td></tr></tfoot></table>`, { mailTo: (all.filter(t => t.Client_Email).pop() || {}).Client_Email || (DB.peek('cust').find(x => norm(x.CustomerName) === norm(co)) || {}).PrimaryContactEmailAddress || '', mailName: co, phone: (all.filter(t => t.Driver_Contact_Nr).pop() || {}).Driver_Contact_Nr || '', meta: [['Account', co], ['Period', (from ? fdate(from) : fdate((all[0] || {}).Transection_Date)) + ' → ' + fdate(to || today())], ['Closing balance', money(run)]] });
}
function agedRows(asOf) {
  const terms = new Map(DB.peek('cust').map(c => [norm(c.CustomerName), c.Payment_Terms_Code]));
  return DB.peek('trans').filter(t => num(t.Transection_Type) === 1 && num(t.Bal_Trans_Amount) > 0.001 && String(t.Transection_Date) <= asOf).map(t => { const d = daysBetween(t.Transection_Date, asOf), tc = terms.get(norm(t.Company_Name)) || 'CASH', ptc = ({ CASH: 0, '30 DAYS': 30, '45 DAYS': 45, '60 DAYS': 60, '90 DAYS': 90 })[tc] ?? 0, a = num(t.Bal_Trans_Amount); return { ...t, days: d, terms: tc, overdue: d > ptc, b0: d <= 30 ? a : 0, b30: d > 30 && d <= 60 ? a : 0, b60: d > 60 && d <= 90 ? a : 0, b90: d > 90 ? a : 0 }; });
}
function printAged(asOf, onlyCo) {
  let rows = agedRows(asOf); if (onlyCo) rows = rows.filter(r => r.Company_Name === onlyCo);
  const g = [...groupBy(rows, 'Company_Name')].sort((a, b) => sum(b[1], 'Bal_Trans_Amount') - sum(a[1], 'Bal_Trans_Amount'));
  const B = ['b0', 'b30', 'b60', 'b90'];
  printDoc('Customer Outstanding Statement', `<table><thead><tr><th>Date</th><th>Document No</th><th>Contact</th><th class="n">Days</th><th class="n">0-30 Days</th><th class="n">31-60 Days</th><th class="n">61-90 Days</th><th class="n">Over 90 Days</th><th class="n">Balance</th></tr></thead><tbody>
    ${g.map(([co, a]) => `<tr class="grp"><td colspan="3">${esc(co)} <span style="font-weight:400;color:#666">· terms ${esc(a[0].terms)}</span></td><td></td>${B.map(b => `<td class="n">${money(sum(a, b))}</td>`).join('')}<td class="n">${money(sum(a, 'Bal_Trans_Amount'))}</td></tr>` + a.sort((x, y) => x.days - y.days).map(r => `<tr><td>${fdate(r.Transection_Date)}</td><td>${esc(r.Transection_Nr)}</td><td>${esc(r.Contact_Name || '')}</td><td class="n ${r.overdue ? 'neg' : ''}">${r.days}</td>${B.map(b => `<td class="n">${r[b] ? money(r[b]) : ''}</td>`).join('')}<td class="n">${money(r.Bal_Trans_Amount)}</td></tr>`).join('')).join('')}</tbody>
    <tfoot><tr><td colspan="4">Total (${g.length} customers)</td>${B.map(b => `<td class="n">${money(sum(rows, b))}</td>`).join('')}<td class="n">${money(sum(rows, 'Bal_Trans_Amount'))}</td></tr></tfoot></table>`, { landscape: true, meta: [['As of', fdate(asOf)], ['Customers', g.length], ['Outstanding', money(sum(rows, 'Bal_Trans_Amount'))]] });
}
function printPL(from, to, src) {
  const { rows, tot } = plStatement(from, to, src); const g = [...groupBy(rows, r => r.grp || '(other)')];
  printDoc('Profit & Loss Statement', `<table><thead><tr><th>Type of transaction</th><th class="n">Count</th><th class="n">Sales (+)</th><th class="n">COGS (−)</th><th class="n">Expenses (−)</th><th class="n">Profit (+/−)</th></tr></thead><tbody>
    ${g.map(([grp, a]) => `<tr class="grp"><td>${esc(grp)}</td><td class="n">${intf(sum(a, 'qty'))}</td><td class="n">${money(sum(a, 'sales'))}</td><td class="n">${money(sum(a, 'fee'))}</td><td class="n">${money(sum(a, 'exp'))}</td><td class="n">${money(sum(a, 'profit'))}</td></tr>` + a.map(r => `<tr><td style="padding-left:20px">${esc(r.type)}</td><td class="n">${intf(r.qty)}</td><td class="n">${money(r.sales)}</td><td class="n">${money(r.fee)}</td><td class="n">${money(r.exp)}</td><td class="n ${r.profit < 0 ? 'neg' : ''}">${money(r.profit)}</td></tr>`).join('')).join('')}</tbody>
    <tfoot><tr><td>Total</td><td class="n">${intf(sum(rows, 'qty'))}</td><td class="n">${money(tot.sales)}</td><td class="n">${money(tot.fee)}</td><td class="n">${money(tot.exp)}</td><td class="n ${tot.profit < 0 ? 'neg' : ''}">${money(tot.profit)}</td></tr></tfoot></table>`, { meta: [['Period', fdate(from) + ' → ' + fdate(to)], ['Source', src === 'live' ? 'Live transactions' : 'Posted ledger'], ['Net profit', money(tot.profit)]] });
}
function printLedgerByContact(contact, from, to) {
  const rows = DB.peek('trans').filter(t => (!contact || t.Contact_Name === contact || t.Company_Name === contact) && inPeriod(t, from, to)).sort((a, b) => String(a.Transection_Date).localeCompare(String(b.Transection_Date)));
  printDoc('Customer Ledger Report', `<table><thead><tr><th>Date</th><th>Rcrd ID</th><th>Trans. Nr</th><th>Service provider</th><th>Receiver / contact</th><th>Type</th><th class="n">Bill amnt</th><th class="n">Paid amnt</th><th class="n">Balance</th></tr></thead><tbody>${rows.map(t => `<tr><td>${fdate(t.Transection_Date)}</td><td>${t.OUTSR_ID}</td><td>${esc(t.Transection_Nr)}</td><td>${esc(t.Company_Name || '')}</td><td>${esc(t.Contact_Name || '')}</td><td>${esc(t.Service_Type || t.TransectionType || '')}</td><td class="n">${money(t.Transection_Amount)}</td><td class="n">${money(t.Paid_Amount)}</td><td class="n">${money(t.Bal_Trans_Amount)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="6">Total</td><td class="n">${money(sum(rows, 'Transection_Amount'))}</td><td class="n">${money(sum(rows, 'Paid_Amount'))}</td><td class="n">${money(sum(rows, 'Bal_Trans_Amount'))}</td></tr></tfoot></table>`, { landscape: true, meta: [['Contact', contact || 'All'], ['Period', fdate(from) + ' → ' + fdate(to)]] });
}
function printTable(title, rows, cols) {
  printDoc(title, `<table><thead><tr>${cols.map(c => `<th class="${['c', 'n'].includes(c.t) ? 'n' : ''}">${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => `<td class="${['c', 'n'].includes(c.t) ? 'n' : ''}">${fmtCell(c, r)}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr>${cols.map((c, i) => `<td class="n">${c.sum ? (c.t === 'c' ? money(sum(rows, r => typeof c.get === 'function' ? c.get(r) : r[c.f])) : intf(sum(rows, c.f))) : i === 0 ? rows.length + ' rows' : ''}</td>`).join('')}</tr></tfoot></table>`, { landscape: cols.length > 6, meta: [['Date', fdate(today())], ['Rows', rows.length]] });
}

/* the Reports page (Report Center) is in js/16-report-center.js */
