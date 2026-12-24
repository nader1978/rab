/* =====================================================================
   20 · ACCOUNTING — double-entry books built from RAB's own records
   Every invoice, purchase / expense and payment becomes journal lines automatically (always in step,
   nothing to post), plus manual journal entries for what RAB cannot see (capital, drawings, assets,
   depreciation, loans, opening balances). From these books:
     Trial Balance · Balance Sheet · Income Statement · Cash Flow Statement (indirect) ·
     Statement of Changes in Equity · General Ledger · Journal (day book) · Supplier aged payables
   Pages: Accounting → 📚 Chart of Accounts (with ⚙ Finance settings) and 📝 Journal Entries.
   The rules (how each RAB record is booked) are written at the top of every statement's notes.
   ===================================================================== */
(function () {
  'use strict';
  const FS = 'Finance_RAB', J = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const ok2 = v => Math.round((+v || 0) * 100) / 100;
  const fm = v => { v = ok2(v); return !v ? '–' : v < 0 ? '(' + money(-v) + ')' : money(v); };
  const dmin = '0000-01-01', prevDay = d => addDays(d, -1);
  const TYPES = { A: 'Asset', L: 'Liability', E: 'Equity', I: 'Income', X: 'Expense' }, TCODE = { Asset: 'A', Liability: 'L', Equity: 'E', Income: 'I', Expense: 'X' };

  /* ---------------- settings ---------------- */
  function fset() {
    const r = DB.peek('settings').find(x => x.SettingName === FS);
    return Object.assign({ fyStart: 1, vat: 'auto', vatRate: 5, walletCats: 'Government', assetCats: 'Furniture, Equipment, Computers, Vehicles, Fixed Assets', cashMethods: 'Cash', bankAcc: '' }, J(r && r.Notes, {}));
  }
  async function saveFset(o) { const ex = DB.peek('settings').find(r => r.SettingName === FS); await DB.save('settings', Object.assign({}, ex || { SettingName: FS }, { SettingValue: 'FY ' + o.fyStart, Notes: JSON.stringify(o) })); }
  const csv = s => String(s || '').split(/[,;\n]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
  function vatMode() { const f = fset(); if (f.vat !== 'auto') return f.vat; const r = DB.peek('settings').find(x => x.SettingName === 'EInv_RAB'); const e = J(r && r.Notes, {}); return (e.chargesVat || 'none') === 'incl' ? 'incl' : 'none'; }
  const fyStartOf = d => { const m = +fset().fyStart || 1, y = +d.slice(0, 4), mm = +d.slice(5, 7); return (mm >= m ? y : y - 1) + '-' + String(m).padStart(2, '0') + '-01'; };

  /* ---------------- chart of accounts ---------------- */
  function banks() { return DB.peek('bank').slice().sort((a, b) => num(a.Bnk_ID) - num(b.Bnk_ID)); }
  function expCats() {
    const f = fset(), skip = new Set(csv(f.walletCats).concat(csv(f.assetCats))), c = new Set();
    DB.peek('trans').filter(t => [2, 3].includes(num(t.Transection_Type))).forEach(t => { const L = linesOf('supLines', t.OUTSR_ID); if (L.length) L.forEach(l => c.add(String(l.Item_Ctgry || l.Item_Decs || '').trim() || 'General expenses')); else c.add(String(t.Service_Type || '').trim() || 'General expenses'); });
    return [...c].filter(x => !skip.has(x.toLowerCase()) && x !== 'General expenses').sort((a, b) => a.localeCompare(b));
  }
  let COA = null;
  function chart() {
    const A = [], add = (code, name, t, grp, x) => A.push(Object.assign({ code, name, t, grp }, x || {}));
    add('1000', 'Cash on hand', 'A', 'Cash and cash equivalents', { cash: 1 });
    const B = banks(); if (B.length) B.forEach((b, i) => add(String(1010 + i), 'Bank — ' + (b.Bank_Desc || 'Bank') + (b.Account_Number ? ' ' + String(b.Account_Number).slice(-4) : ''), 'A', 'Cash and cash equivalents', { cash: 1, bank: b }));
    else add('1010', 'Bank', 'A', 'Cash and cash equivalents', { cash: 1 });
    add('1100', 'Accounts receivable (customers)', 'A', 'Current assets'); add('1300', 'Government fee wallet (e-Dirham / prepaid fees)', 'A', 'Current assets');
    add('1400', 'Prepayments & deposits', 'A', 'Current assets'); add('1450', 'VAT recoverable', 'A', 'Current assets');
    add('1500', 'Property & equipment (cost)', 'A', 'Non-current assets', { nc: 1 }); add('1590', 'Accumulated depreciation', 'A', 'Non-current assets', { nc: 1, contra: 1 });
    add('2000', 'Accounts payable (suppliers)', 'L', 'Current liabilities'); add('2100', 'VAT payable', 'L', 'Current liabilities'); add('2200', 'Accrued expenses', 'L', 'Current liabilities');
    add('2300', 'Customer advances', 'L', 'Current liabilities'); add('2500', 'Loans', 'L', 'Non-current liabilities', { nc: 1 });
    add('3000', "Owner's capital", 'E', 'Equity', { eq: 'cap' }); add('3100', 'Retained earnings', 'E', 'Equity', { eq: 're' }); add('3200', "Owner's drawings", 'E', 'Equity', { eq: 'dr' });
    add('4000', 'Service charges', 'I', 'Revenue'); add('4100', 'Government fees recharged to customers', 'I', 'Revenue'); add('4900', 'Other income', 'I', 'Other income');
    add('5000', 'Government fees paid (cost of sales)', 'X', 'Cost of sales');
    expCats().forEach((c, i) => add(String(6100 + i * 10), c, 'X', 'Operating expenses', { cat: c.toLowerCase() }));
    add('6800', 'Depreciation', 'X', 'Operating expenses', { noncash: 1 }); add('6990', 'General expenses', 'X', 'Operating expenses', { cat: 'general expenses' });
    /* own accounts from the RAB_GL_Accounts list (a same code renames a built-in account) */
    DB.peek('glAcc').filter(r => r.Code && r.Active !== false).forEach(r => {
      const t = TCODE[r.AccType] || 'X', ex = A.find(a => a.code === String(r.Code).trim());
      const grp = r.AccGroup || ({ A: 'Current assets', L: 'Current liabilities', E: 'Equity', I: 'Revenue', X: 'Operating expenses' })[t];
      if (ex) Object.assign(ex, { name: r.AccName || ex.name, own: r }, r.Category ? { cat: String(r.Category).toLowerCase() } : {});
      else add(String(r.Code).trim(), r.AccName || r.Code, t, grp, { own: r, cat: r.Category ? String(r.Category).toLowerCase() : '', nc: /non-current/i.test(grp) ? 1 : 0, noncash: /depreciation|amortis/i.test(r.AccName || '') ? 1 : 0 });
    });
    return (COA = A.sort((a, b) => a.code.localeCompare(b.code)));
  }
  const acc = code => (COA || chart()).find(a => a.code === code) || { code, name: 'Unknown account ' + code, t: 'X', grp: 'Operating expenses' };

  /* ---------------- the books: every RAB record → journal lines ---------------- */
  let BOOK = null;
  function catAccount(cat) {
    const f = fset(), c = String(cat || '').trim().toLowerCase() || 'general expenses';
    const own = (COA || chart()).find(a => a.cat === c && a.own); if (own) return own.code;
    if (csv(f.walletCats).includes(c)) return '1300'; if (csv(f.assetCats).includes(c)) return '1500';
    const a = (COA || chart()).find(x => x.cat === c); return a ? a.code : '6990';
  }
  function cashAccount(method) {
    const f = fset(); if (csv(f.cashMethods).includes(String(method || '').trim().toLowerCase())) return '1000';
    const C = (COA || chart()).filter(a => a.cash && a.code !== '1000'); if (f.bankAcc && C.some(a => a.code === f.bankAcc)) return f.bankAcc;
    const d = C.find(a => a.bank && a.bank.DefaultBankAccount); return (d || C[0] || { code: '1010' }).code;
  }
  function build() {
    chart(); const L = [], vm = vatMode(), rate = num(fset().vatRate) || 5;
    const push = (date, ref, desc, code, dr, cr, x) => { dr = ok2(dr); cr = ok2(cr); if (!dr && !cr) return; if (dr < 0) { cr -= dr; dr = 0; } if (cr < 0) { dr -= cr; cr = 0; } L.push(Object.assign({ date: String(date || today()).slice(0, 10), ref, desc, acc: code, dr, cr }, x || {})); };
    DB.peek('trans').forEach(t => {
      const ty = num(t.Transection_Type) || ttCode(t.TransectionType); if (ty === 4) return;
      const d = t.Posting_Date || t.Transection_Date, ref = t.Transection_Nr || ('#' + t.OUTSR_ID), who = t.Company_Name || t.Contact_Name || '', amt = num(t.Transection_Amount), paid = num(t.Paid_Amount), pd = t.PaymentDate || d, x = { src: 'auto', tr: t.OUTSR_ID, party: who };
      if (ty === 1) {
        const fees = Math.min(amt, num(t.Transection_COGS)), ch = amt - fees, vat = vm === 'incl' ? ok2(ch * rate / (100 + rate)) : 0;
        push(d, ref, 'Service invoice — ' + who, '1100', amt, 0, x);
        push(d, ref, 'Service charges — ' + who, '4000', 0, ch - vat, x); if (fees) push(d, ref, 'Government fees recharged — ' + who, '4100', 0, fees, x); if (vat) push(d, ref, 'Output VAT ' + rate + '%', '2100', 0, vat, x);
        if (fees) { push(d, ref, 'Government fees for ' + who, '5000', fees, 0, x); push(d, ref, 'Government fees paid from the fee wallet', '1300', 0, fees, x); }
        if (paid) { const c = cashAccount(t.PaymentMethod); push(pd, t.PaymentVoucherNr || ref, 'Receipt from ' + who + (t.PaymentMethod ? ' · ' + t.PaymentMethod : ''), c, paid, 0, x); push(pd, t.PaymentVoucherNr || ref, 'Receipt from ' + who, '1100', 0, paid, x); }
      } else if (ty === 2 || ty === 3) {
        const lines = linesOf('supLines', t.OUTSR_ID), kind = ty === 2 ? 'Payment' : 'Purchase';
        if (lines.length) { let tot = 0; lines.forEach(l => { const a = num(l.Line_Amount); tot += a; push(d, ref, kind + ' — ' + (l.Item_Decs || l.Item_Ctgry || '') + ' · ' + who, catAccount(l.Item_Ctgry || l.Item_Decs), a, 0, x); }); if (Math.abs(tot - amt) > 0.009) push(d, ref, kind + ' — ' + who, catAccount(t.Service_Type), amt - tot, 0, x); }
        else push(d, ref, kind + ' — ' + (t.Service_Type || '') + ' · ' + who, catAccount(t.Service_Type), amt, 0, x);
        push(d, ref, kind + ' — ' + who, '2000', 0, amt, x);
        if (paid) { const c = cashAccount(t.PaymentMethod); push(pd, t.PaymentVoucherNr || ref, 'Paid to ' + who, '2000', paid, 0, x); push(pd, t.PaymentVoucherNr || ref, 'Paid to ' + who + (t.PaymentMethod ? ' · ' + t.PaymentMethod : ''), c, 0, paid, x); }
      }
    });
    DB.peek('glJrn').forEach(r => push(r.EntryDate, r.EntryNr, r.Memo || r.Ref || 'Journal entry', String(r.Account || '').trim(), num(r.Debit), num(r.Credit), { src: 'manual', jv: r.EntryNr }));
    L.sort((a, b) => a.date.localeCompare(b.date) || String(a.ref).localeCompare(String(b.ref)));
    return (BOOK = L);
  }
  async function load() { await Promise.all(['trans', 'supLines', 'svcLines', 'bank', 'settings', 'glAcc', 'glJrn'].map(k => DB.all(k).catch(() => { DB.cache[k] = DB.cache[k] || []; }))); COA = null; build(); }
  /* debit-positive balance of the accounts that pass f, for lines dated from..to (inclusive) */
  const bal = (f, from, to) => { let s = 0; for (const l of BOOK) if (l.date >= (from || dmin) && l.date <= to && f(l.acc)) s += l.dr - l.cr; return ok2(s); };
  const isPL = code => ['I', 'X'].includes(acc(code).t), isBS = code => !isPL(code);
  const one = code => c => c === code;
  /* P&L accounts start again every financial year; what they earned before goes into retained earnings */
  function balAt(code, to) { const a = acc(code); if (isPL(code)) return bal(one(code), fyStartOf(to), to); let b = bal(one(code), dmin, to); if (a.eq === 're') b += bal(isPL, dmin, prevDay(fyStartOf(to))); return ok2(b); }
  const profit = (from, to) => ok2(-bal(isPL, from, to));

  /* ---------------- statement layout ---------------- */
  const CSS = `<style>.fs{width:100%;border-collapse:collapse;font-size:12.5px}.fs td,.fs th{padding:5px 8px;border:0}.fs th{text-align:right;border-bottom:1.5px solid #0b4d27;color:#0b4d27;font-size:11.5px;text-transform:uppercase;letter-spacing:.03em}.fs th:first-child{text-align:left}
    .fs td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;width:130px}.fs td.c{color:#64748b;width:60px;font-size:11px}.fs tr.h td{font-weight:800;color:#0b4d27;padding-top:14px;font-size:13px;text-transform:uppercase;letter-spacing:.04em}
    .fs tr.g td{font-weight:700;padding-top:9px}.fs tr.l td:nth-child(2){padding-left:22px}.fs tr.l2 td:nth-child(2){padding-left:36px;color:#475569}.fs tr.st td{font-weight:700;border-top:1px solid #94a3b8}.fs tr.t td{font-weight:800;border-top:1.5px solid #0b4d27;border-bottom:3px double #0b4d27;background:#f3f8f4}
    .fs tr.ok td{color:#15803d;font-size:11.5px;font-weight:600}.fs tr.bad td{color:#dc2626;font-weight:700}.fs-note{margin-top:14px;padding:10px 12px;border-left:3px solid #c9a227;background:#fffbeb;font-size:11px;color:#475569;line-height:1.5}</style>`;
  /* rows: [kind, label, code, ...values] — kinds h (heading), g (group), l (line), l2, st (subtotal), t (total), ok / bad (check line) */
  function fsTable(heads, rows) {
    return CSS + `<table class="fs"><thead><tr><th>Account</th><th></th>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>` + rows.map(r => {
      const [k, label, code, ...v] = r; if (k === 'h' || k === 'g') return `<tr class="${k}"><td colspan="${2 + heads.length}">${esc(label)}</td></tr>`;
      return `<tr class="${k}"><td class="c">${esc(code || '')}</td><td>${esc(label)}</td>${v.map(x => `<td class="n">${typeof x === 'string' ? esc(x) : fm(x)}</td>`).join('')}</tr>`;
    }).join('') + '</tbody></table>';
  }
  const fsRows = r => r.map(x => [x[0], x[2], x[1]].concat(x.slice(3)));   /* [kind, code, label, ...] → table order */
  const note = t => `<div class="fs-note">${t}</div>`;
  const RULES = () => { const v = vatMode(); return `<b>How RAB books its records:</b> a service invoice debits receivables and credits service charges${v === 'incl' ? ' (less ' + (fset().vatRate || 5) + '% output VAT, included in the price)' : ''} and government fees recharged; its government fees are a cost of sales paid from the <i>government fee wallet</i> (topped up by purchases in the categories “${esc(fset().walletCats)}”). Purchases and direct payments debit the expense of their category (assets: “${esc(fset().assetCats)}”) and credit payables. Receipts and payments move cash (method “${esc(fset().cashMethods)}”) or the bank. Capital, drawings, loans, depreciation and opening balances come from 📝 Journal Entries.`; };
  const perMeta = (from, to) => [['Period', fdate(from) + ' → ' + fdate(to)], ['Basis', 'Accrual · AED']];
  const per = p => { const to = p.to || today(), from = p.from || fyStartOf(to); return [from, to]; };

  /* ---------------- reports ---------------- */
  function trialBalance(p) {
    const [from, to] = per(p), fy = fyStartOf(from), rows = []; let T = [0, 0, 0, 0, 0, 0];
    chart().forEach(a => {
      let op = isPL(a.code) ? bal(one(a.code), fy, prevDay(from)) : bal(one(a.code), dmin, prevDay(from)); if (a.eq === 're') op += bal(isPL, dmin, prevDay(fy));
      let dr = 0, cr = 0; for (const l of BOOK) if (l.acc === a.code && l.date >= from && l.date <= to) { dr += l.dr; cr += l.cr; }
      const cl = ok2(op + dr - cr); if (!ok2(op) && !ok2(dr) && !ok2(cr) && !p.zero) return;
      const r = [op > 0 ? op : 0, op < 0 ? -op : 0, dr, cr, cl > 0 ? cl : 0, cl < 0 ? -cl : 0]; T = T.map((x, i) => x + r[i]);
      rows.push(['l', a.code, a.name + '  · ' + TYPES[a.t], ...r]);
    });
    rows.push(['t', '', 'Total', ...T.map(ok2)]);
    const diff = ok2(T[4] - T[5]); rows.push([diff ? 'bad' : 'ok', '', diff ? '✘ Out of balance by ' + money(diff) : '✔ Debits equal credits', '', '', '', '', '', '']);
    printDoc('Trial Balance', fsTable(['Opening Dr', 'Opening Cr', 'Debit', 'Credit', 'Closing Dr', 'Closing Cr'], fsRows(rows)) + note(RULES() + ' Income and expense accounts open at the start of the financial year (' + fdate(fy) + '); earlier profit is in retained earnings.'),
      { landscape: true, meta: perMeta(from, to).concat([['Accounts', rows.length - 2]]) });
  }
  function balanceSheet(p) {
    const at = p.asOf || today(), cmp = prevDay(fyStartOf(at)), cols = [at, cmp], rows = [];
    const v = (f, d) => ok2(chart().filter(a => f(a)).reduce((s, a) => s + balAt(a.code, d), 0));
    const sect = (title, grpList, sign) => {
      const tot = [0, 0]; rows.push(['h', '', title]);
      const tc = ({ ASSETS: 'A', LIABILITIES: 'L' })[title];
      grpList.forEach(g => { const A = chart().filter(a => a.grp === g && a.t === tc);
        const vals = A.map(a => [a, cols.map(d => sign * balAt(a.code, d))]).filter(x => x[1].some(Boolean)); if (!vals.length) return;
        rows.push(['g', '', g]); const st = [0, 0]; vals.forEach(([a, x]) => { rows.push(['l', a.code, a.name, ...x]); st[0] += x[0]; st[1] += x[1]; });
        rows.push(['st', '', 'Total ' + g.toLowerCase(), ok2(st[0]), ok2(st[1])]); tot[0] += st[0]; tot[1] += st[1]; });
      return tot.map(ok2);
    };
    const TA = sect('ASSETS', ['Cash and cash equivalents', 'Current assets', 'Non-current assets'], 1); rows.push(['t', '', 'TOTAL ASSETS', ...TA]);
    const TL = sect('LIABILITIES', ['Current liabilities', 'Non-current liabilities'], -1); rows.push(['t', '', 'TOTAL LIABILITIES', ...TL]);
    rows.push(['h', '', 'EQUITY']); const E = [0, 0];
    const eqLine = (code, label, f) => { const x = cols.map(f); if (x.some(Boolean)) { rows.push(['l', code, label, ...x]); E[0] += x[0]; E[1] += x[1]; } };
    chart().filter(a => a.t === 'E' && a.eq !== 're').forEach(a => eqLine(a.code, a.name, d => -bal(one(a.code), dmin, d)));
    eqLine('3100', 'Retained earnings (prior years)', d => -(bal(one('3100'), dmin, d) + bal(isPL, dmin, prevDay(fyStartOf(d)))));
    eqLine('', 'Profit for the year to date', d => profit(fyStartOf(d), d));
    rows.push(['t', '', 'TOTAL EQUITY', ok2(E[0]), ok2(E[1])]); rows.push(['t', '', 'TOTAL LIABILITIES AND EQUITY', ok2(TL[0] + E[0]), ok2(TL[1] + E[1])]);
    const diff = ok2(TA[0] - TL[0] - E[0]); rows.push([diff ? 'bad' : 'ok', '', diff ? '✘ Assets differ from liabilities + equity by ' + money(diff) : '✔ Assets = liabilities + equity', '', '']);
    const wal = balAt('1300', at), walN = wal < -0.009 ? note('<b>⚠ The government fee wallet is negative (' + fm(wal) + ').</b> The fees on your invoices are more than the top-ups recorded. Record the e-Dirham / fee top-ups as purchases in a fee-wallet category (now “' + esc(fset().walletCats) + '”, see ⚙ Finance settings), or post a 📝 journal entry (debit 1300, credit the bank).') : '';
    printDoc('Balance Sheet', fsTable(['As at ' + fdate(at), 'As at ' + fdate(cmp)], fsRows(rows)) + walN + note(RULES()), { meta: [['As at', fdate(at)], ['Compared with', fdate(cmp) + ' (end of the previous financial year)'], ['Basis', 'Accrual · AED']] });
  }
  function incomeStatement(p) {
    const [from, to] = per(p), days = Math.round((new Date(to) - new Date(from)) / 864e5), cTo = prevDay(from), cFrom = addDays(cTo, -days), P = [[from, to], [cFrom, cTo]], rows = [];
    const grpRows = (g, sign) => { const A = chart().filter(a => a.grp === g), st = [0, 0]; A.forEach(a => { const x = P.map(([f, t]) => sign * bal(one(a.code), f, t)); if (x.some(Boolean)) { rows.push(['l', a.code, a.name, ...x]); st[0] += x[0]; st[1] += x[1]; } }); return st.map(ok2); };
    rows.push(['h', '', 'Revenue']); const R = grpRows('Revenue', -1); rows.push(['st', '', 'Total revenue', ...R]);
    rows.push(['h', '', 'Cost of sales']); const C = grpRows('Cost of sales', 1); rows.push(['st', '', 'Total cost of sales', ...C]);
    const G = [R[0] - C[0], R[1] - C[1]].map(ok2); rows.push(['t', '', 'GROSS PROFIT', ...G]);
    rows.push(['l2', '', 'Gross margin', ...G.map((g, i) => R[i] ? (g / R[i] * 100).toFixed(1) + '%' : '–')]);
    rows.push(['h', '', 'Operating expenses']); const X = grpRows('Operating expenses', 1); rows.push(['st', '', 'Total operating expenses', ...X]);
    const O = [G[0] - X[0], G[1] - X[1]].map(ok2); rows.push(['t', '', 'OPERATING PROFIT', ...O]);
    const hasOI = chart().some(a => a.grp === 'Other income' && P.some(([f, t]) => bal(one(a.code), f, t)));
    const OI = hasOI ? (rows.push(['h', '', 'Other income']), grpRows('Other income', -1)) : [0, 0]; if (hasOI) rows.push(['st', '', 'Total other income', ...OI]);
    const N = [O[0] + OI[0], O[1] + OI[1]].map(ok2); rows.push(['t', '', 'NET PROFIT FOR THE PERIOD', ...N]);
    rows.push(['l2', '', 'Net margin', ...N.map((n, i) => R[i] ? (n / R[i] * 100).toFixed(1) + '%' : '–')]);
    printDoc('Income Statement', fsTable([fdate(from) + ' – ' + fdate(to), fdate(cFrom) + ' – ' + fdate(cTo)], fsRows(rows)) + note(RULES() + ' The second column is the previous period of the same length.'),
      { meta: perMeta(from, to).concat([['Net profit', money(N[0])]]) });
  }
  function cashFlow(p) {
    const [from, to] = per(p), op = prevDay(from), rows = [], A = chart(), d = code => ok2(-(bal(one(code), from, to)));   /* cash effect of an account = − change of its debit balance */
    const np = profit(from, to); rows.push(['h', '', 'Cash flows from operating activities']); rows.push(['l', '', 'Net profit for the period', np]);
    let OP = np; const nc = A.filter(a => a.noncash); if (nc.length) { rows.push(['g', '', 'Adjustments for non-cash items']); nc.forEach(a => { const x = ok2(bal(one(a.code), from, to)); if (x) { rows.push(['l', a.code, 'Add back: ' + a.name.toLowerCase(), x]); OP += x; } }); }
    rows.push(['g', '', 'Changes in working capital']);
    A.filter(a => !a.cash && !isPL(a.code) && !a.nc && a.t !== 'E').forEach(a => { const x = d(a.code); if (x) { rows.push(['l', a.code, (a.t === 'A' ? (x < 0 ? 'Increase in ' : 'Decrease in ') : (x > 0 ? 'Increase in ' : 'Decrease in ')) + a.name.toLowerCase(), x]); OP += x; } });
    OP = ok2(OP); rows.push(['st', '', 'Net cash from operating activities', OP]);
    rows.push(['h', '', 'Cash flows from investing activities']); let IN = 0;
    A.filter(a => a.nc && a.t === 'A').forEach(a => { const x = a.contra ? ok2(-(bal(one(a.code), from, to)) - A.filter(z => z.noncash).reduce((s, z) => s + bal(one(z.code), from, to), 0)) : d(a.code); if (ok2(x)) { rows.push(['l', a.code, (x < 0 ? 'Purchase of ' : 'Sale of ') + a.name.toLowerCase(), ok2(x)]); IN += x; } });
    IN = ok2(IN); rows.push(['st', '', 'Net cash from investing activities', IN]);
    rows.push(['h', '', 'Cash flows from financing activities']); let FI = 0;
    A.filter(a => a.t === 'E' || (a.t === 'L' && a.nc)).forEach(a => { const x = d(a.code); if (x) { rows.push(['l', a.code, a.eq === 'dr' ? "Owner's drawings" : a.eq === 'cap' ? (x > 0 ? 'Capital introduced' : 'Capital withdrawn') : a.eq === 're' ? 'Retained earnings adjustments' : (x > 0 ? 'Proceeds from ' : 'Repayment of ') + a.name.toLowerCase(), x]); FI += x; } });
    FI = ok2(FI); rows.push(['st', '', 'Net cash from financing activities', FI]);
    const net = ok2(OP + IN + FI), o = bal(c => acc(c).cash, dmin, op), cl = bal(c => acc(c).cash, dmin, to);
    rows.push(['t', '', 'NET CHANGE IN CASH', net]); rows.push(['l', '', 'Cash and cash equivalents at ' + fdate(op), o]); rows.push(['t', '', 'CASH AND CASH EQUIVALENTS AT ' + fdate(to).toUpperCase(), ok2(o + net)]);
    A.filter(a => a.cash).forEach(a => { const x = bal(one(a.code), dmin, to); if (x) rows.push(['l2', a.code, a.name, x]); });
    const diff = ok2(o + net - cl); rows.push([diff ? 'bad' : 'ok', '', diff ? '✘ Differs from the cash and bank accounts by ' + money(diff) : '✔ Agrees with the cash and bank accounts', '']);
    printDoc('Cash Flow Statement', fsTable([fdate(from) + ' – ' + fdate(to)], fsRows(rows)) + note('Indirect method. ' + RULES()), { meta: perMeta(from, to).concat([['Net change in cash', money(net)]]) });
  }
  function equityStatement(p) {
    const [from, to] = per(p), op = prevDay(from), cols = ["Owner's capital", 'Retained earnings', 'Drawings', 'Total'], rows = [];
    const cap = (f, t) => -bal(one('3000'), f, t), dr = (f, t) => -bal(one('3200'), f, t), reM = (f, t) => -bal(one('3100'), f, t);
    const tot = r => ok2(r.reduce((a, b) => a + b, 0));
    const O = [cap(dmin, op), reM(dmin, op) + profit(dmin, op), dr(dmin, op)]; rows.push(['st', '', 'Balance at ' + fdate(op), ...O, tot(O)]);
    const pr = profit(from, to); rows.push(['l', '', 'Profit for the period', 0, pr, 0, pr]);
    let ci = 0, cw = 0; for (const l of BOOK) if (l.acc === '3000' && l.date >= from && l.date <= to) { ci += l.cr; cw += l.dr; }
    if (ci) rows.push(['l', '3000', 'Capital introduced', ok2(ci), 0, 0, ok2(ci)]); if (cw) rows.push(['l', '3000', 'Capital withdrawn', ok2(-cw), 0, 0, ok2(-cw)]);
    const D = dr(from, to); if (D) rows.push(['l', '3200', "Owner's drawings", 0, 0, D, D]);
    const RA = reM(from, to); if (RA) rows.push(['l', '3100', 'Other changes in retained earnings', 0, RA, 0, RA]);
    const C = [cap(dmin, to), reM(dmin, to) + profit(dmin, to), dr(dmin, to)]; rows.push(['t', '', 'Balance at ' + fdate(to), ...C, tot(C)]);
    const diff = ok2(tot(O) + pr + ci - cw + D + RA - tot(C)); rows.push([diff ? 'bad' : 'ok', '', diff ? '✘ Movements differ by ' + money(diff) : '✔ Opening + movements = closing', '', '', '', '']);
    printDoc('Statement of Changes in Equity', fsTable(cols, fsRows(rows)) + note('Retained earnings include every profit made since the books began. ' + RULES()), { landscape: true, meta: perMeta(from, to).concat([['Total equity', money(tot(C))]]) });
  }
  function generalLedger(p) {
    const [from, to] = [p.from || fyStartOf(p.to || today()), p.to || today()], pick = p.acc ? String(p.acc).split(' ')[0] : '';
    const list = pick === 'CASH' ? chart().filter(a => a.cash) : pick ? [acc(pick)] : chart();
    let html = CSS, n = 0;
    list.forEach(a => {
      let run = isPL(a.code) ? bal(one(a.code), fyStartOf(from), prevDay(from)) : bal(one(a.code), dmin, prevDay(from)); if (a.eq === 're') run += bal(isPL, dmin, prevDay(fyStartOf(from)));
      const L = BOOK.filter(l => l.acc === a.code && l.date >= from && l.date <= to); if (!L.length && !ok2(run)) return; n++;
      let D = 0, C = 0;
      html += `<h3 style="margin:16px 0 4px;color:#0b4d27;font-size:14px">${esc(a.code)} · ${esc(a.name)} <small style="color:#64748b;font-weight:400">${TYPES[a.t]} · ${esc(a.grp)}</small></h3><table class="fs"><thead><tr><th style="text-align:left">Date</th><th style="text-align:left">Reference</th><th style="text-align:left">Description</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead><tbody>
        <tr class="g"><td>${fdate(from)}</td><td></td><td>Opening balance</td><td class="n"></td><td class="n"></td><td class="n">${fm(run)}</td></tr>`
        + L.map(l => { run += l.dr - l.cr; D += l.dr; C += l.cr; return `<tr class="l"><td>${fdate(l.date)}</td><td>${esc(l.ref)}</td><td>${esc(l.desc)}${l.src === 'manual' ? ' <small style="color:#b45309">(journal)</small>' : ''}</td><td class="n">${fm(l.dr)}</td><td class="n">${fm(l.cr)}</td><td class="n">${fm(run)}</td></tr>`; }).join('')
        + `<tr class="t"><td colspan="3">Closing balance · ${L.length} entries</td><td class="n">${fm(D)}</td><td class="n">${fm(C)}</td><td class="n">${fm(run)}</td></tr></tbody></table>`;
    });
    printDoc('General Ledger', html + (n ? '' : '<p style="text-align:center;color:#888;padding:20px">No entries for these parameters</p>') + note('Balances: debit positive, credit in brackets. ' + RULES()), { landscape: true, meta: perMeta(from, to).concat([['Accounts', pick === 'CASH' ? 'Cash and bank' : pick ? pick + ' ' + acc(pick).name : 'All (' + n + ')']]) });
  }
  function dayBook(p) {
    const [from, to] = per(p), L = BOOK.filter(l => l.date >= from && l.date <= to && (!p.src || l.src === p.src)), g = groupBy(L, l => l.date + '|' + l.ref);
    let html = CSS + '<table class="fs"><thead><tr><th style="text-align:left">Date</th><th style="text-align:left">Reference</th><th style="text-align:left">Account</th><th style="text-align:left">Description</th><th>Debit</th><th>Credit</th></tr></thead><tbody>', D = 0, C = 0;
    [...g].forEach(([k, a]) => { a.forEach((l, i) => { D += l.dr; C += l.cr; html += `<tr class="l"${i === 0 ? ' style="border-top:1px solid #e2e8f0"' : ''}><td>${i ? '' : fdate(l.date)}</td><td>${i ? '' : esc(l.ref)}</td><td>${esc(l.acc + ' ' + acc(l.acc).name)}</td><td>${esc(l.desc)}</td><td class="n">${fm(l.dr)}</td><td class="n">${fm(l.cr)}</td></tr>`; }); });
    html += `<tr class="t"><td colspan="4">Total · ${g.size} entries · ${L.length} lines</td><td class="n">${fm(D)}</td><td class="n">${fm(C)}</td></tr></tbody></table>`;
    printDoc('Journal (Day Book)', html + note(RULES()), { landscape: true, meta: perMeta(from, to).concat([['Entries', g.size], ['Shown', p.src === 'manual' ? 'Manual journal entries only' : p.src === 'auto' ? 'Entries from RAB records only' : 'All entries']]) });
  }
  function agedPayables(p) {
    const at = p.asOf || today(), T = DB.peek('trans').filter(t => [2, 3].includes(num(t.Transection_Type)) && num(t.Bal_Trans_Amount) > 0.009 && String(t.Transection_Date || '') <= at);
    const age = t => Math.floor((new Date(at) - new Date(t.Transection_Date || at)) / 864e5), B = ['0–30', '31–60', '61–90', 'Over 90'], bk = a => a <= 30 ? 0 : a <= 60 ? 1 : a <= 90 ? 2 : 3;
    const rows = [...groupBy(T, t => t.Company_Name || '(no supplier)')].map(([co, a]) => { const v = [0, 0, 0, 0]; a.forEach(t => v[bk(age(t))] += num(t.Bal_Trans_Amount)); return { co, n: a.length, v, tot: v.reduce((x, y) => x + y, 0) }; }).sort((a, b) => b.tot - a.tot);
    const R = rows.map(r => ['l', '', r.co + '  · ' + r.n + ' doc.', ...r.v.map(ok2), ok2(r.tot)]), S = [0, 1, 2, 3].map(i => ok2(rows.reduce((s, r) => s + r.v[i], 0)));
    R.push(['t', '', 'Total', ...S, ok2(S.reduce((a, b) => a + b, 0))]);
    printDoc('Supplier Outstanding (aged payables)', fsTable(B.map(b => b + ' days').concat(['Total']), fsRows(R)) + note('Open balances of purchases and direct payments by the age of the document on ' + fdate(at) + '.'), { landscape: true, meta: [['As of', fdate(at)], ['Suppliers', rows.length], ['Total payable', money(S.reduce((a, b) => a + b, 0))]] });
  }

  /* ---------------- add the reports to the Report Center ---------------- */
  if (window.RC_R) {
    const wrap = fn => async p => { await load(); fn(p); };
    const accOpts = () => [{ v: 'CASH', sub: 'all cash and bank accounts' }].concat(chart().map(a => ({ v: a.code + ' ' + a.name, sub: TYPES[a.t] + ' · ' + a.grp + ' · ' + money(balAt(a.code, today())) })));
    const ACC = [
      { id: 'tb', cat: 'Accounting', ic: '⚖', t: 'Trial Balance', d: 'Every account with opening, period debits and credits, and closing balance — debits equal credits.', p: [{ k: 'per', t: 'period', def: 'year' }, { k: 'zero', l: 'Accounts without movements', t: 'select', opts: [['', 'Leave out'], ['1', 'Show']], def: '' }], run: wrap(trialBalance) },
      { id: 'bs', cat: 'Accounting', ic: '🏛', t: 'Balance Sheet', d: 'Assets, liabilities and equity as at a date, compared with the end of the previous financial year.', p: [{ k: 'asOf', l: 'As at', t: 'date', def: () => today() }], run: wrap(balanceSheet) },
      { id: 'is', cat: 'Accounting', ic: '📈', t: 'Income Statement', d: 'Revenue, cost of sales, gross profit, operating expenses and net profit, with the previous period.', p: [{ k: 'per', t: 'period', def: 'year' }], run: wrap(incomeStatement) },
      { id: 'cf', cat: 'Accounting', ic: '💧', t: 'Cash Flow Statement', d: 'Operating, investing and financing cash flows (indirect method), agreed to the cash and bank accounts.', p: [{ k: 'per', t: 'period', def: 'year' }], run: wrap(cashFlow) },
      { id: 'eq', cat: 'Accounting', ic: '🧮', t: 'Statement of Changes in Equity', d: "Owner's capital, retained earnings and drawings — opening, movements and closing.", p: [{ k: 'per', t: 'period', def: 'year' }], run: wrap(equityStatement) },
      { id: 'gl', cat: 'Accounting', ic: '📗', t: 'General Ledger', d: 'Entries of one account (or cash & bank, or all) with the running balance.', p: [{ k: 'acc', l: 'Account', hint: 'empty = all accounts', t: 'combo', opts: accOpts }, { k: 'per', t: 'period', def: 'month' }], run: wrap(generalLedger) },
      { id: 'jnl', cat: 'Accounting', ic: '📓', t: 'Journal (Day Book)', d: 'Every journal entry of the period — from RAB records and manual entries.', p: [{ k: 'per', t: 'period', def: 'month' }, { k: 'src', l: 'Entries', t: 'select', opts: [['', 'All entries'], ['auto', 'From RAB records'], ['manual', 'Manual journal entries']], def: '' }], run: wrap(dayBook) },
      { id: 'ap', cat: 'Customers & suppliers', ic: '⌛', t: 'Supplier Outstanding (aged payables)', d: 'What you still owe suppliers by age: 0-30, 31-60, 61-90 and over 90 days.', p: [{ k: 'asOf', l: 'As of', t: 'date', def: () => today() }], run: wrap(agedPayables) }];
    const at = RC_R.findIndex(r => r.cat !== 'Documents'); RC_R.splice(at < 0 ? RC_R.length : at, 0, ...ACC.filter(r => r.cat === 'Accounting'));
    const ai = RC_R.findIndex(r => r.id === 'aged'); RC_R.splice(ai < 0 ? RC_R.length : ai + 1, 0, ACC.find(r => r.id === 'ap'));
  }

  /* ---------------- pages: Chart of Accounts, Journal Entries ---------------- */
  const goReport = (id, par) => { try { const k = LS_BASE + '_rc'; const st = J(localStorage.getItem(k), {}); st.par = st.par || {}; if (par) st.par[id] = Object.assign(st.par[id] || {}, par); st.last = id; localStorage.setItem(k, JSON.stringify(st)); } catch (e) { } go('reports', id); };
  const isAdm = () => Auth.isAdmin() || (Auth.user && /account/i.test(Auth.user.level || ''));
  page('coa', 'Accounting', '📚', 'Chart of Accounts', 'Accounts, balances and how RAB records are booked — run the financial statements from here', async v => {
    await load(); const at = today();
    const groups = ['Cash and cash equivalents', 'Current assets', 'Non-current assets', 'Current liabilities', 'Non-current liabilities', 'Equity', 'Revenue', 'Cost of sales', 'Operating expenses', 'Other income'];
    const A = chart(), extra = uniq(A.map(a => a.grp)).filter(g => !groups.includes(g));
    const tb = A.map(a => balAt(a.code, at)), dr = ok2(tb.filter(x => x > 0).reduce((s, x) => s + x, 0)), cr = ok2(-tb.filter(x => x < 0).reduce((s, x) => s + x, 0));
    v.innerHTML = `<div class="kpis">${[['Total assets', A.filter(a => a.t === 'A').reduce((s, a) => s + balAt(a.code, at), 0)], ['Total liabilities', -A.filter(a => a.t === 'L').reduce((s, a) => s + balAt(a.code, at), 0)], ['Cash & bank', A.filter(a => a.cash).reduce((s, a) => s + balAt(a.code, at), 0)], ['Profit this financial year', profit(fyStartOf(at), at)]].map(([l, x]) => `<div class="kpi"><div class="kpi-label">${l}</div><div class="kpi-value">${money(ok2(x))}</div></div>`).join('')}</div>
      <div class="card"><div class="card-header"><div class="card-title">📚 Chart of accounts <span class="hint" style="font-weight:400">— balances on ${fdate(at)} · ${dr === cr ? '✔ debits = credits' : '✘ out of balance'}</span></div>
        <div class="btn-row"><button type="button" class="success small" data-a="new">＋ Account</button><button type="button" class="secondary small" data-a="set">⚙ Finance settings</button><button type="button" class="secondary small" data-a="jv">📝 Journal entries</button></div></div>
        <div class="acc-run">${[['tb', '⚖ Trial balance'], ['bs', '🏛 Balance sheet'], ['is', '📈 Income statement'], ['cf', '💧 Cash flow'], ['eq', '🧮 Changes in equity'], ['gl', '📗 General ledger'], ['jnl', '📓 Day book']].map(([id, l]) => `<button type="button" class="ghost small" data-r="${id}">${l}</button>`).join('')}</div>
        <div class="table-wrap"><table class="data-table acc-t"><thead><tr><th>Code</th><th>Account</th><th>Type</th><th style="text-align:right">Debit</th><th style="text-align:right">Credit</th><th></th></tr></thead><tbody>
        ${groups.concat(extra).map(g => { const L = A.filter(a => a.grp === g); if (!L.length) return ''; return `<tr class="acc-g"><td colspan="6">${esc(g)}</td></tr>` + L.map(a => { const b = balAt(a.code, at); return `<tr><td><b>${esc(a.code)}</b></td><td>${esc(a.name)}${a.own ? ' <span class="badge">own</span>' : ''}${a.cat && !a.own ? ' <span class="hint">· category</span>' : ''}${a.noncash ? ' <span class="hint">· non-cash</span>' : ''}</td><td>${TYPES[a.t]}</td><td style="text-align:right">${b > 0 ? money(b) : ''}</td><td style="text-align:right">${b < 0 ? money(-b) : ''}</td><td><button type="button" class="ghost small" data-gl="${esc(a.code)}">📗 Ledger</button>${a.own ? ` <button type="button" class="ghost small" data-ed="${esc(a.own._id)}">✏</button>` : ''}</td></tr>`; }).join(''); }).join('')}
        <tr class="acc-tot"><td></td><td>Total</td><td></td><td style="text-align:right">${money(dr)}</td><td style="text-align:right">${money(cr)}</td><td></td></tr></tbody></table></div>
        ${balAt('1300', at) < -0.009 ? `<div class="ib-warn" style="margin-top:10px">⚠ The government fee wallet (1300) is negative: the fees on invoices are more than the top-ups recorded. Record top-ups as purchases in a fee-wallet category (⚙ Finance settings) or post a journal entry.</div>` : ''}
        <div class="muted" style="margin-top:10px;line-height:1.5">${RULES()}</div></div>`;
    v.onclick = e => {
      const r = e.target.closest('[data-r]'); if (r) return goReport(r.dataset.r);
      const g = e.target.closest('[data-gl]'); if (g) return goReport('gl', { acc: g.dataset.gl + ' ' + acc(g.dataset.gl).name });
      const ed = e.target.closest('[data-ed]'); if (ed) return accDialog(DB.peek('glAcc').find(x => String(x._id) === ed.dataset.ed), () => route());
      const a = e.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'new') return accDialog(null, () => route()); if (a.dataset.a === 'set') return setDialog(() => route()); if (a.dataset.a === 'jv') return go('journal');
    };
  });
  function accDialog(r, after) {
    if (!isAdm()) return toast('Only an administrator or accountant can change the chart of accounts.', 'warn'); r = r || { Active: true, AccType: 'Expense' };
    const w = RMSG.win({ key: 'glacc', icon: '📚', title: r._id ? 'Account ' + r.Code : 'New account', sub: 'Chart of accounts', w: 620, h: 560,
      body: `<div class="sw-main sw-one"><div class="sw-row"><label>Code</label><input id="gaC" value="${esc(r.Code || '')}" placeholder="e.g. 6150 — a built-in code renames that account"></div>
        <div class="sw-row"><label>Name</label><input id="gaN" value="${esc(r.AccName || '')}" placeholder="e.g. Salaries"></div>
        <div class="sw-row"><label>Type</label><select id="gaT" data-nosearch>${Object.values(TYPES).map(t => `<option${t === r.AccType ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="sw-row"><label>Group</label><select id="gaG" data-nosearch>${['Cash and cash equivalents', 'Current assets', 'Non-current assets', 'Current liabilities', 'Non-current liabilities', 'Equity', 'Revenue', 'Cost of sales', 'Operating expenses', 'Other income'].map(g => `<option${g === r.AccGroup ? ' selected' : ''}>${g}</option>`).join('')}</select></div>
        <div class="sw-row"><label>Category</label><input id="gaK" value="${esc(r.Category || '')}" list="gaKl" placeholder="optional — purchases in this item category are booked here"><datalist id="gaKl">${uniq(DB.peek('supLines').map(l => l.Item_Ctgry).filter(Boolean)).map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
        <div class="sw-row"><label></label><label class="sw-chk"><input type="checkbox" id="gaA"${r.Active !== false ? ' checked' : ''}> active</label></div>
        <p class="muted">Cash and bank accounts come from 🏦 Banks. Use the group “Cash and cash equivalents” only for petty cash boxes you also record in journal entries.</p></div>`,
      foot: [...(r._id ? [{ label: '🗑 Delete', cls: 'ghost', onClick: async () => { if (await confirmBox('Delete account ' + r.Code + '?', 'Delete')) { await DB.remove('glAcc', r); w.close(); toast('Account deleted'); after(); } } }] : []), { label: 'Cancel', cls: 'ghost' },
        { label: '💾 Save', cls: 'success', onClick: async () => { const o = Object.assign({}, r, { Code: w.q('#gaC').value.trim(), AccName: w.q('#gaN').value.trim(), AccType: w.q('#gaT').value, AccGroup: w.q('#gaG').value, Category: w.q('#gaK').value.trim(), Active: w.q('#gaA').checked });
          if (!/^\d{3,6}$/.test(o.Code)) return w.status('<span class="sw-err">The code must be 3 to 6 digits.</span>'); if (!o.AccName) return w.status('<span class="sw-err">Enter the account name.</span>');
          if (DB.peek('glAcc').some(x => x.Code === o.Code && x._id !== o._id)) return w.status('<span class="sw-err">This code is already used.</span>');
          try { await DB.save('glAcc', o); w.close(); toast('✔ Account ' + o.Code + ' saved', 'success'); after(); } catch (e) { w.status('<span class="sw-err">✘ ' + esc(e.message) + '</span>'); } } }] });
  }
  function setDialog(after) {
    if (!isAdm()) return toast('Only an administrator or accountant can change the finance settings.', 'warn'); const f = fset(), C = chart().filter(a => a.cash && a.code !== '1000');
    const w = RMSG.win({ key: 'finset', icon: '⚙', title: 'Finance settings', sub: 'for all users · RAB_SystemSettings ' + FS, w: 680, h: 600,
      body: `<div class="sw-main sw-one">
        <div class="sw-row"><label>Financial year starts</label><select id="fsY" data-nosearch>${MON.map((m, i) => `<option value="${i + 1}"${+f.fyStart === i + 1 ? ' selected' : ''}>1 ${m}</option>`).join('')}</select></div>
        <div class="sw-row"><label>VAT on service charges</label><select id="fsV" data-nosearch>${[['auto', 'Follow E-Invoice settings (now: ' + (vatMode() === 'incl' ? 'included' : 'no VAT') + ')'], ['incl', 'VAT is included in the RAB price — split it out'], ['none', 'No VAT in the RAB amounts']].map(([k, l]) => `<option value="${k}"${f.vat === k ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="sw-row"><label>VAT rate %</label><input id="fsR" type="number" value="${esc(f.vatRate)}" style="max-width:100px"></div>
        <div class="sw-row"><label>Fee-wallet categories</label><input id="fsW" value="${esc(f.walletCats)}" placeholder="purchases that top up e-Dirham / government fee balances"></div>
        <div class="sw-row"><label>Asset categories</label><input id="fsA" value="${esc(f.assetCats)}" placeholder="purchases booked as property & equipment"></div>
        <div class="sw-row"><label>Cash methods</label><input id="fsC" value="${esc(f.cashMethods)}" placeholder="payment methods that move the cash box"></div>
        <div class="sw-row"><label>Other methods go to</label><select id="fsB" data-nosearch><option value="">Default bank account</option>${C.map(a => `<option value="${a.code}"${f.bankAcc === a.code ? ' selected' : ''}>${esc(a.code + ' ' + a.name)}</option>`).join('')}</select></div>
        <p class="muted">Separate categories with commas. The books are rebuilt from the RAB records every time, so a change here applies to all past periods at once.</p></div>`,
      foot: [{ label: 'Cancel', cls: 'ghost' }, { label: '💾 Save for all users', cls: 'success', onClick: async () => {
        const o = { fyStart: +w.q('#fsY').value, vat: w.q('#fsV').value, vatRate: num(w.q('#fsR').value) || 5, walletCats: w.q('#fsW').value, assetCats: w.q('#fsA').value, cashMethods: w.q('#fsC').value || 'Cash', bankAcc: w.q('#fsB').value };
        try { await saveFset(o); w.close(); toast('✔ Finance settings saved', 'success'); after(); } catch (e) { w.status('<span class="sw-err">✘ ' + esc(e.message) + '</span>'); } } }] });
  }

  page('journal', 'Accounting', '📝', 'Journal Entries', 'Capital, drawings, assets, depreciation, loans and opening balances — balanced debit / credit entries', async v => {
    await load(); const G = [...groupBy(DB.peek('glJrn').slice().sort((a, b) => String(b.EntryDate).localeCompare(String(a.EntryDate)) || String(b.EntryNr).localeCompare(String(a.EntryNr))), 'EntryNr')];
    v.innerHTML = `<div class="card"><div class="card-header"><div class="card-title">📝 Journal entries <span class="hint" style="font-weight:400">— for what RAB records cannot show by themselves</span></div>
      <div class="btn-row"><button type="button" class="success small" data-t="blank">＋ New entry</button><button type="button" class="secondary small" data-go="coa">📚 Chart of accounts</button><button type="button" class="secondary small" data-go="jnl">📓 Day book</button></div></div>
      <div class="acc-run"><span class="muted">Quick start:</span>${[['open', '🧾 Opening balances'], ['cap', '💰 Capital introduced'], ['draw', '👜 Owner drawings'], ['asset', '🖥 Asset bought'], ['dep', '📉 Depreciation'], ['loan', '🏦 Loan received'], ['wallet', '💳 Fee wallet top-up']].map(([k, l]) => `<button type="button" class="ghost small" data-t="${k}">${l}</button>`).join('')}</div>
      <div class="table-wrap"><table class="data-table"><thead><tr><th>Entry</th><th>Date</th><th>Description</th><th>Accounts</th><th class="num">Amount</th><th></th></tr></thead><tbody>
      ${G.map(([nr, a]) => `<tr><td><b>${esc(nr)}</b></td><td>${fdate(a[0].EntryDate)}</td><td>${esc(a[0].Memo || a[0].Ref || '')}</td><td class="hint">${esc(uniq(a.map(l => l.Account + ' ' + acc(String(l.Account)).name)).join(' · '))}</td><td class="num">${money(sum(a, 'Debit'))}</td><td><button type="button" class="ghost small" data-e="${esc(nr)}">✏ Open</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted" style="text-align:center;padding:24px">No journal entries yet — start with 🧾 Opening balances or 💰 Capital introduced.</td></tr>'}</tbody></table></div></div>`;
    v.onclick = e => { const t = e.target.closest('[data-t]'); if (t) return jvDialog(null, t.dataset.t); const o = e.target.closest('[data-e]'); if (o) return jvDialog(o.dataset.e); const g = e.target.closest('[data-go]'); if (g) return g.dataset.go === 'coa' ? go('coa') : goReport('jnl', { src: 'manual' }); };
  });
  const TPL = { blank: ['', []], open: ['Opening balances', [['1000', 'd'], ['1010', 'd'], ['1100', 'd'], ['2000', 'c'], ['3000', 'c']]], cap: ['Capital introduced by the owner', [['1010', 'd'], ['3000', 'c']]], draw: ["Owner's drawings", [['3200', 'd'], ['1000', 'c']]],
    asset: ['Equipment bought', [['1500', 'd'], ['1010', 'c']]], dep: ['Depreciation for the period', [['6800', 'd'], ['1590', 'c']]], loan: ['Loan received', [['1010', 'd'], ['2500', 'c']]], wallet: ['Government fee wallet top-up', [['1300', 'd'], ['1010', 'c']]] };
  function nextJV(date) { const p = 'JV-' + String(date || today()).slice(2, 7).replace('-', '') + '-'; const n = DB.peek('glJrn').map(r => String(r.EntryNr || '')).filter(s => s.startsWith(p)).map(s => num(s.slice(p.length))); return p + String(Math.max(0, ...n) + 1).padStart(3, '0'); }
  function jvDialog(nr, tpl) {
    if (!isAdm()) return toast('Only an administrator or accountant can make journal entries.', 'warn');
    const old = nr ? DB.peek('glJrn').filter(r => r.EntryNr === nr).sort((a, b) => num(a.LineNr) - num(b.LineNr)) : [];
    const T = TPL[tpl || 'blank'], lines = old.length ? old.map(r => ({ a: String(r.Account), d: num(r.Debit) || '', c: num(r.Credit) || '', m: r.Memo || '' })) : (T[1].length ? T[1] : [['', 'd'], ['', 'c']]).map(([a]) => ({ a, d: '', c: '', m: '' }));
    const date0 = old[0] ? old[0].EntryDate : today(), memo0 = old[0] ? (old[0].Ref || old[0].Memo || '') : T[0];
    const opts = chart().map(a => `<option value="${a.code}">${esc(a.code + ' · ' + a.name)}</option>`).join('');
    const w = RMSG.win({ key: 'jv', icon: '📝', title: nr ? 'Journal entry ' + nr : 'New journal entry', sub: 'debits must equal credits', w: 900, h: 620,
      body: `<div class="sw-main"><div class="sw-row"><label>Date</label><input type="date" id="jvD" value="${esc(date0)}" style="max-width:180px"><label style="width:auto;margin-inline-start:16px">Description</label><input id="jvM" value="${esc(memo0)}" placeholder="e.g. Capital introduced by the owner"></div>
        <table class="data-table jv-t"><thead><tr><th style="width:40%">Account</th><th>Line description</th><th class="num">Debit</th><th class="num">Credit</th><th></th></tr></thead><tbody id="jvL"></tbody>
        <tfoot><tr><td><button type="button" class="ghost small" data-j="add">＋ Line</button></td><td class="num" id="jvS"></td><td class="num" id="jvTD"></td><td class="num" id="jvTC"></td><td></td></tr></tfoot></table></div>`,
      foot: [...(nr ? [{ label: '🗑 Delete entry', cls: 'ghost', onClick: async () => { if (!(await confirmBox('Delete journal entry ' + nr + '?', 'Delete'))) return; const e = await DB.bulk(old.map(r => () => DB.remove('glJrn', r))); if (e.length) return w.status('<span class="sw-err">✘ ' + esc(e[0]) + '</span>'); w.close(); toast('Entry deleted'); route(); } }] : []),
        { label: 'Cancel', cls: 'ghost' }, { label: '💾 Save entry', cls: 'success', onClick: () => save() }] });
    const paint = () => { w.q('#jvL').innerHTML = lines.map((l, i) => `<tr data-i="${i}"><td><select data-f="a" data-nosearch><option value="">— account —</option>${opts}</select></td><td><input data-f="m" value="${esc(l.m)}" placeholder="optional"></td><td><input data-f="d" type="number" step="0.01" min="0" value="${l.d}" class="num"></td><td><input data-f="c" type="number" step="0.01" min="0" value="${l.c}" class="num"></td><td>${lines.length > 2 ? '<button type="button" class="ghost small" data-j="del">✕</button>' : ''}</td></tr>`).join('');
      w.qa('#jvL tr').forEach((tr, i) => tr.querySelector('[data-f=a]').value = lines[i].a); tot(); };
    const tot = () => { const D = ok2(lines.reduce((s, l) => s + num(l.d), 0)), C = ok2(lines.reduce((s, l) => s + num(l.c), 0)); w.q('#jvTD').textContent = money(D); w.q('#jvTC').textContent = money(C); w.q('#jvS').innerHTML = D === C && D ? '<span class="sw-ok">✔ balanced</span>' : '<span class="sw-err">difference ' + money(Math.abs(D - C)) + '</span>'; return [D, C]; };
    w.el.addEventListener('input', e => { const tr = e.target.closest('tr[data-i]'); if (!tr) return; const l = lines[+tr.dataset.i], f = e.target.dataset.f; l[f] = e.target.value; if (f === 'd' && num(l.d)) { l.c = ''; tr.querySelector('[data-f=c]').value = ''; } if (f === 'c' && num(l.c)) { l.d = ''; tr.querySelector('[data-f=d]').value = ''; } tot(); });
    w.el.addEventListener('change', e => { const tr = e.target.closest('tr[data-i]'); if (tr && e.target.dataset.f === 'a') lines[+tr.dataset.i].a = e.target.value; });
    w.el.addEventListener('click', e => { const j = e.target.closest('[data-j]'); if (!j) return; if (j.dataset.j === 'add') { const [D, C] = tot(); lines.push({ a: '', d: C > D ? ok2(C - D) : '', c: D > C ? ok2(D - C) : '', m: '' }); paint(); } else { lines.splice(+j.closest('tr').dataset.i, 1); paint(); } });
    paint();
    async function save() {
      const date = w.q('#jvD').value, memo = w.q('#jvM').value.trim(), L = lines.filter(l => l.a && (num(l.d) || num(l.c))), [D, C] = tot();
      if (!date) return w.status('<span class="sw-err">Enter the date.</span>'); if (L.length < 2) return w.status('<span class="sw-err">An entry needs at least two lines with an account and an amount.</span>');
      if (D !== C || !D) return w.status('<span class="sw-err">Debits (' + money(D) + ') must equal credits (' + money(C) + ').</span>');
      if (lines.some(l => !l.a && (num(l.d) || num(l.c)))) return w.status('<span class="sw-err">Choose the account of every line with an amount.</span>');
      const no = nr || nextJV(date); w.btns(false); w.status('⏳ Saving…');
      const jobs = old.map(r => () => DB.remove('glJrn', r)).concat(L.map((l, i) => () => DB.save('glJrn', { EntryNr: no, EntryDate: date, LineNr: i + 1, Account: l.a, Debit: ok2(num(l.d)), Credit: ok2(num(l.c)), Memo: l.m || memo, Ref: memo, CreatedBy: me() })));
      const e = await DB.bulk(jobs); if (e.length) { w.btns(true); return w.status('<span class="sw-err">✘ ' + esc(e[0]) + '</span>'); }
      w.close(); toast('✔ Journal entry ' + no + ' saved', 'success'); Activity.add('📝', 'Journal entry ' + no + ' · ' + money(D)); route();
    }
  }
  const st = document.createElement('style');
  st.textContent = `.acc-run{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0 12px}.acc-t tr.acc-g td{background:var(--bg-soft,#f1f5f9);font-weight:800;color:var(--rab-green,#0b4d27);text-transform:uppercase;font-size:11.5px;letter-spacing:.05em}
    .acc-t tr.acc-tot td{font-weight:800;border-top:2px solid var(--rab-green,#0b4d27)}.jv-t{margin-top:10px}.jv-t input,.jv-t select{width:100%;margin:0}.jv-t input.num{text-align:right}.jv-t tfoot td{font-weight:700;padding-top:8px}`;
  document.head.appendChild(st);
  /* the Accounting pages sit before Reports in the side panel */
  { const mv = PAGES.filter(p => p.sec === 'Accounting'); mv.forEach(p => PAGES.splice(PAGES.indexOf(p), 1)); const at = PAGES.findIndex(p => p.sec === 'Reports'); PAGES.splice(at < 0 ? PAGES.length : at, 0, ...mv); }
  window.RACC = { load, build: () => BOOK, chart, balAt, profit, fset };
})();
