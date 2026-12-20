/* =====================================================================
   ✦ RAB AI — ask in Arabic or English, get reports and analysis
   Same AI as ORBIT (Google Gemini, key set once by an administrator).
   How it stays accurate: the AI never does the arithmetic.
     1. PLAN    — the question + the list of data fields go to Gemini; it answers with a query plan (JSON):
                  which data, which filters, grouped by what, which totals.
     2. COMPUTE — RAB runs that plan on its own data in this browser (exact numbers, only data the user may see).
     3. WRITE   — the question + the computed results go to Gemini; it writes the answer / report
                  in the language of the question. Tables and charts are drawn by RAB from the computed results.
   Nothing is sent until the user presses Send. Results: ⬇ Excel · 🖨 Print / PDF · ⧉ Copy.
   ===================================================================== */
(function () {
  'use strict';
  const AIK = () => LS_BASE + '_ai', AI_ITEM = 'AI_Config';
  const isAr = s => /[؀-ۿ]/.test(String(s || ''));
  /* ---------------- configuration ---------------- */
  let central = {};
  const local = () => { try { return JSON.parse(localStorage.getItem(AIK()) || '{}') || {}; } catch (e) { return {}; } };
  function aiCfg() { const l = local(), c = l.key ? l : central; return { key: c.key || '', model: c.model || 'gemini-2.5-flash', scope: l.key ? 'browser' : (central.key ? 'all' : ''), by: c.by || '', at: c.at || '' }; }
  async function pullCentral() { try { const r = (await DB.all('settings')).find(x => x.SettingName === AI_ITEM); central = r ? (JSON.parse(r.SettingValue || '{}') || {}) : {}; } catch (e) { } foot(); }
  async function saveCfg(o, scope) {
    const val = { key: o.key, model: o.model, by: me(), at: new Date().toISOString() };
    if (scope === 'browser') { localStorage.setItem(AIK(), JSON.stringify(val)); }
    else { localStorage.removeItem(AIK()); const rows = await DB.all('settings'), ex = rows.find(r => r.SettingName === AI_ITEM);
      await DB.save('settings', Object.assign({}, ex || { SettingName: AI_ITEM, Notes: 'Google Gemini key + model for RAB AI (Settings → RAB AI)' }, { SettingValue: JSON.stringify(val) })); central = val; }
    foot(); Activity.add('✦', 'RAB AI settings saved (' + (scope === 'browser' ? 'this browser' : 'all users') + ', model ' + o.model + ')');
  }
  function foot() { const f = $('.sidebar-footer'); if (!f) return; let a = $('#sbAi'); if (!a) { a = document.createElement('div'); a.id = 'sbAi'; a.style.marginTop = '2px'; f.insertBefore(a, f.firstChild); } const c = aiCfg(); a.textContent = c.key ? '✦ AI · Google Gemini (' + c.model + ')' : '✦ AI · not switched on'; a.style.opacity = c.key ? '1' : '.7'; }

  async function gemini(prompt, json) {
    const c = aiCfg(); if (!c.key) throw new Error('NOKEY');
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(c.model) + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: Object.assign({ temperature: json ? 0 : 0.3 }, json ? { responseMimeType: 'application/json' } : {}) }) });
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) throw new Error(((j && j.error && j.error.message) || 'HTTP ' + r.status).slice(0, 300));
    const out = ((j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(x => x.text || '').join('').trim();
    if (!out) throw new Error('The AI returned no answer.'); return out;
  }

  /* ---------------- datasets (friendly field names; only what the user may open) ---------------- */
  const TYPE = { 1: 'Service Invoice', 2: 'Payment', 3: 'Expenses', 4: 'Quotation' };
  const d10 = v => v ? String(v).slice(0, 10) : '', daysTo = d => d ? Math.round((new Date(d10(d) + 'T00:00:00') - new Date(today() + 'T00:00:00')) / 864e5) : null;
  const DS = {
    transactions: { can: () => ['sales', 'trans', 'dash', 'payment', 'pnl'].some(p => Auth.can(p)), about: 'One row per invoice / purchase / payment / quotation. type: "Service Invoice" = sales to clients, "Expenses" = purchases from suppliers, "Payment" = direct payments (rent, utilities…), "Quotation" = offer only (not money).',
      rows: () => DB.peek('trans').map(t => { const c = num(t.Transection_Type); return { id: t.OUTSR_ID, number: t.Transection_Nr, date: d10(t.Transection_Date), month: ym(t.Transection_Date), year: String(t.Transection_Date || '').slice(0, 4), type: t.TransectionType || TYPE[c] || '', client: t.Company_Name || '', contact: t.Contact_Name || '', service: t.Service_Type || '', region: t.Region || '', currency: t.Transection_Currency || 'AED', amount: num(t.Transection_Amount), qty: num(t.Transection_Qty), govFees: num(t.Transection_COGS), profit: num(t.Transection_Profit), paid: num(t.Paid_Amount), balance: num(t.Bal_Trans_Amount), paymentStatus: t.PaymentStatus || '', paymentMethod: t.PaymentMethod || '', paymentDate: d10(t.PaymentDate), postedToPL: t.Posted_Timestamp ? 'yes' : 'no', reminderDate: d10(t.Reminder_Date), ageDays: t.Transection_Date ? -daysTo(t.Transection_Date) : null, createdBy: t.CreatedBy || '' }; }) },
    serviceLines: { can: () => ['trans', 'services', 'sales'].some(p => Auth.can(p)), about: 'Lines of service invoices (what was sold on each invoice).',
      rows: () => { const H = new Map(DB.peek('trans').map(t => [num(t.OUTSR_ID), t])); return DB.peek('svcLines').map(l => { const h = H.get(num(l.Dlvery_Rcrd_Link)) || {}; return { invoiceNumber: h.Transection_Nr || '', client: h.Company_Name || '', date: d10(l.Transection_Date || h.Transection_Date), month: ym(l.Transection_Date || h.Transection_Date), item: l.Type_Of_Transection || '', location: l.Delivery_Location || '', qty: num(l.Trnsction_Qty), govFee: num(l.Goverment_Fee), charges: num(l.Trnsction_Charges), subTotal: num(l.Sub_Total), amount: num(l.Transection_Amount), cost: num(l.Transection_Type_Cost) }; }); } },
    purchaseLines: { can: () => ['trans', 'suppliers', 'sales'].some(p => Auth.can(p)), about: 'Lines of purchases / expenses (what was bought from each supplier).',
      rows: () => { const H = new Map(DB.peek('trans').map(t => [num(t.OUTSR_ID), t])); return DB.peek('supLines').map(l => { const h = H.get(num(l.Header_Link)) || {}; return { purchaseNumber: h.Transection_Nr || '', supplier: h.Company_Name || '', date: d10(l.Trans_Date || h.Transection_Date), month: ym(l.Trans_Date || h.Transection_Date), category: l.Item_Ctgry || '', description: l.Item_Decs || '', qty: num(l.Qty), unitPrice: num(l.Unit_Price), amount: num(l.Line_Amount), paid: num(l.Paid_Amount) }; }); } },
    inquiries: { can: () => ['inq', 'inqlist', 'alarms'].some(p => Auth.can(p)), about: 'Customer inquiries registered in the office.',
      rows: () => DB.peek('inq').map(i => ({ id: i.InquiryID, date: d10(i.InquiryDate), month: ym(i.InquiryDate), type: i.InquiryType || '', status: i.InquiryStatus || '', currentAction: i.Cuurent_Action || '', invoicingStatus: i.InvoicingStatus || '', company: i.InquiryCompanyName || '', contact: i.InquiryContactName || '', source: i.InquiryIncomingSource || '', registeredBy: i.InquiryRegisteredBy || '', receivedBy: i.InquiryReceivedBy || '', amount: num(i.InquiryAmount), vat: num(i.InquiryVAT), amountWithVat: num(i.InquiryAmountVAT), items: num(i.InquiryNrofItems), ageDays: i.InquiryDate ? -daysTo(i.InquiryDate) : null })) },
    employees: { can: () => Auth.can('emp'), about: 'Staff and their document expiry dates (no ID numbers are given to the AI).',
      rows: () => { const DOCS = [['VisaExpiryDate', 'Visa'], ['PassPortExpiryDate', 'Passport'], ['EIDExpiryDate', 'Emirates ID'], ['LaborCardExpiryDate', 'Labour card'], ['HealthCardExpiryDate', 'Health card'], ['DLExpiryDate', 'Driving licence']];
        return DB.peek('emp').map(e => { const nx = DOCS.filter(([f]) => e[f]).map(([f, n]) => ({ n, d: d10(e[f]) })).sort((a, b) => a.d < b.d ? -1 : 1)[0];
          return { name: [e.FirstName, e.LastName].filter(Boolean).join(' ') || e.User_Name || '', department: e.Department || '', designation: e.Designation || '', status: e.EmploymentStatus || '', nationality: e.Nationality || '', joinDate: d10(e.DateofJoin), visaExpiry: d10(e.VisaExpiryDate), passportExpiry: d10(e.PassPortExpiryDate), emiratesIdExpiry: d10(e.EIDExpiryDate), labourCardExpiry: d10(e.LaborCardExpiryDate), healthCardExpiry: d10(e.HealthCardExpiryDate), drivingLicenceExpiry: d10(e.DLExpiryDate), nextExpiryDocument: nx ? nx.n : '', nextExpiryDate: nx ? nx.d : '', daysToNextExpiry: nx ? daysTo(nx.d) : null }; }); } },
    customers: { can: () => Auth.can('cust') || Auth.can('customers'), about: 'Customer master cards.',
      rows: () => DB.peek('cust').map(c => ({ name: c.CustomerName || '', paymentTerms: c.Payment_Terms_Code || '', city: c.City || '', phone: c.BusinessPhone || '', email: c.PrimaryContactEmailAddress || '', trn: c.TRN || '' })) },
    services: { can: () => Auth.can('prod') || Auth.can('trans'), about: 'Services price list (default government fee and service charge).',
      rows: () => DB.peek('prod').map(p => ({ code: p.ProductCode || '', name: p.ProductName || '', serviceType: p.Service_Type || '', location: p.Delivery_Location || '', govFee: num(p.Goverment_Fee), charges: num(p.Trnsction_Charges), price: num(p.UnitPrice) })) }
  };
  const allowed = () => Object.keys(DS).filter(k => { try { return DS[k].can(); } catch (e) { return false; } });
  function schemaText(cache) {
    return allowed().map(k => { const rows = cache[k], f = rows[0] ? Object.keys(rows[0]) : [];
      const lines = f.map(n => { const vals = rows.map(r => r[n]).filter(v => v !== '' && v !== null && v !== undefined), isN = vals.length && vals.every(v => typeof v === 'number');
        if (isN) return '  - ' + n + ' (number)'; if (/date$|^date$/i.test(n)) { const s = vals.slice().sort(); return '  - ' + n + ' (date YYYY-MM-DD' + (s.length ? ', ' + s[0] + ' … ' + s[s.length - 1] : '') + ')'; }
        if (n === 'month') return '  - month (YYYY-MM)';
        const u = [...new Set(vals.map(String))]; return '  - ' + n + ' (text' + (u.length && u.length <= 40 ? '; values: ' + u.slice(0, 40).map(x => JSON.stringify(x.slice(0, 50))).join(', ') : '; ' + u.length + ' different values') + ')'; });
      return '### ' + k + ' — ' + rows.length + ' rows. ' + DS[k].about + '\n' + lines.join('\n'); }).join('\n\n');
  }

  /* ---------------- the query engine (runs the AI's plan on RAB's data) ---------------- */
  const norm = v => String(v == null ? '' : v).toLowerCase().trim();
  function match(r, f) {
    const v = r[f.field], x = f.value, op = String(f.op || '=').toLowerCase();
    const cmp = (a, b) => (typeof a === 'number' || (typeof b === 'number' && a !== '' && a !== null)) ? num(a) - num(b) : String(a ?? '').localeCompare(String(b ?? ''));
    switch (op) {
      case '=': case '==': case 'eq': return norm(v) === norm(x); case '!=': case 'ne': return norm(v) !== norm(x);
      case '>': return cmp(v, x) > 0; case '>=': return cmp(v, x) >= 0; case '<': return cmp(v, x) < 0; case '<=': return cmp(v, x) <= 0;
      case 'contains': return norm(v).includes(norm(x)); case 'notcontains': return !norm(v).includes(norm(x)); case 'startswith': return norm(v).startsWith(norm(x));
      case 'in': return (Array.isArray(x) ? x : [x]).map(norm).includes(norm(v)); case 'notin': return !(Array.isArray(x) ? x : [x]).map(norm).includes(norm(v));
      case 'between': return Array.isArray(x) && cmp(v, x[0]) >= 0 && cmp(v, x[1]) <= 0;
      case 'isempty': return v === '' || v === null || v === undefined; case 'notempty': return !(v === '' || v === null || v === undefined);
      default: return true;
    }
  }
  function agg(rows, m) {
    const fn = String(m.fn || 'sum').toLowerCase(), vals = rows.map(r => r[m.field]);
    if (fn === 'count') return m.field ? vals.filter(v => v !== '' && v !== null && v !== undefined).length : rows.length;
    if (fn === 'countdistinct') return new Set(vals.filter(v => v !== '' && v != null).map(String)).size;
    const n = vals.filter(v => v !== '' && v !== null && v !== undefined).map(num);
    if (fn === 'sum') return r2(n.reduce((a, b) => a + b, 0)); if (fn === 'avg') return n.length ? r2(n.reduce((a, b) => a + b, 0) / n.length) : 0;
    if (fn === 'min') return n.length ? Math.min(...n) : null; if (fn === 'max') return n.length ? Math.max(...n) : null; return null;
  }
  function run(q, cache) {
    if (!allowed().includes(q.dataset)) throw new Error('No access to data set "' + q.dataset + '"');
    let rows = cache[q.dataset].filter(r => (q.filters || []).every(f => match(r, f)));
    const gb = (q.groupBy || []).filter(Boolean), ms = (q.metrics || []).filter(m => m && (m.fn || m.field)); let out, cols;
    if (gb.length || ms.length) {
      const g = new Map(); rows.forEach(r => { const k = gb.map(f => r[f] ?? '').join('\u0001'); if (!g.has(k)) g.set(k, []); g.get(k).push(r); }); if (!gb.length && !g.size) g.set('', []);
      const mn = m => m.as || (m.fn + (m.field ? ' ' + m.field : ''));
      out = [...g.entries()].map(([k, rs]) => { const o = {}; const ks = k.split('\u0001'); gb.forEach((f, i) => o[f] = ks[i]); (ms.length ? ms : [{ fn: 'count', as: 'count' }]).forEach(m => o[mn(m)] = agg(rs, m)); return o; });
      cols = [...gb, ...(ms.length ? ms : [{ fn: 'count', as: 'count' }]).map(mn)];
      if (q.calc) (Array.isArray(q.calc) ? q.calc : [q.calc]).forEach(c => { if (!c || !c.as) return; out.forEach(o => { const a = num(o[c.a]), b = num(o[c.b]); o[c.as] = r2(c.op === '-' ? a - b : c.op === '+' ? a + b : c.op === '*' ? a * b : c.op === '%' ? (b ? a / b * 100 : 0) : (b ? a / b : 0)); }); cols.push(c.as); });
    } else { cols = (q.select && q.select.length ? q.select : Object.keys(rows[0] || {}).slice(0, 10)).filter(c => rows.length === 0 || c in rows[0]); out = rows.map(r => Object.fromEntries(cols.map(c => [c, r[c]]))); }
    const s = q.sort; if (s && s.by) out.sort((a, b) => { const x = a[s.by], y = b[s.by], d = (typeof x === 'number' && typeof y === 'number') ? x - y : String(x ?? '').localeCompare(String(y ?? '')); return s.desc ? -d : d; });
    else if (gb.length && /month|date|year/.test(gb[0])) out.sort((a, b) => String(a[gb[0]]).localeCompare(String(b[gb[0]])));
    const total = out.length; if (q.limit) out = out.slice(0, Math.max(1, Math.min(500, +q.limit)));
    return { id: q.id, title: q.title || '', dataset: q.dataset, cols, rows: out, total, matched: rows.length, chart: q.chart || null, filters: q.filters || [] };
  }

  /* ---------------- prompts ---------------- */
  const RULES = `Business rules (RAB, a UAE government-services / typing & business-services office; money in AED):
- Sales = transactions with type "Service Invoice". Purchases = type "Expenses". Direct payments = type "Payment". Quotations are offers, never count them as money.
- Revenue/sales amount = sum(amount) of Service Invoice. Government fees (cost of sales) = sum(govFees) of Service Invoice. Gross profit = sum(profit) of Service Invoice.
- Receivable (customers owe us) = sum(balance) of Service Invoice. Payable (we owe) = sum(balance) of Expenses + Payment.
- Cash received = sum(paid) of Service Invoice. Cash paid = sum(paid) of Expenses + Payment. Net result = gross profit − Expenses amount − Payment amount.
- "This month" = month = current YYYY-MM; "this year" = year = current YYYY; "last month" = previous YYYY-MM.`;
  function planPrompt(q, schema, hist) {
    return `You are "RAB AI", the analyst inside the RAB Sales & Expenses System. Today is ${today()} (current month ${today().slice(0, 7)}). The user is on page "${($('#pgTitle') || {}).textContent || ''}".
${RULES}

DATA SETS the user may use (field: type; values):
${schema}

${hist ? 'EARLIER IN THIS CONVERSATION:\n' + hist + '\n\n' : ''}QUESTION (may be Arabic or English): ${q}

Return ONLY JSON:
{"language":"ar"|"en","kind":"answer"|"report"|"analysis"|"chat","queries":[{"id":"q1","title":"short title in the question's language","dataset":"transactions","filters":[{"field":"type","op":"=","value":"Service Invoice"}],"groupBy":["month"],"metrics":[{"fn":"sum","field":"amount","as":"Sales"}],"calc":[{"as":"Margin %","a":"Profit","op":"%","b":"Sales"}],"sort":{"by":"Sales","desc":true},"limit":20,"select":["date","number","client","amount"],"chart":{"type":"bar"|"line"|"none","x":"month","series":["Sales"]}}]}
Rules: ops = "=","!=",">",">=","<","<=","contains","in","notin","between","isempty","notempty". fn = sum,count,avg,min,max,countDistinct. Use groupBy+metrics for totals; use select (no metrics) to list records (always set a limit ≤ 50 and a sort). calc combines two metric columns of the same query (+ - * / %). Use only the fields listed. Use the exact text values listed (e.g. the English type names) even when the question is Arabic. Up to 6 queries; for a "report" or "analysis" include the key totals, a monthly trend and the top items/clients. A chart only for 3+ groups. If the question needs no data (greeting, how-to), return "queries":[].`;
  }
  function answerPrompt(q, plan, res, hist) {
    const ar = plan.language === 'ar' || isAr(q);
    const data = res.map(r => '#' + r.id + ' ' + r.title + ' (' + r.dataset + '; ' + r.matched + ' records matched' + (r.total > r.rows.length ? '; showing ' + r.rows.length + ' of ' + r.total + ' rows' : '') + '; filters: ' + JSON.stringify(r.filters) + ')\n' + r.cols.join(' | ') + '\n' + r.rows.slice(0, 80).map(o => r.cols.map(c => o[c] ?? '').join(' | ')).join('\n')).join('\n\n');
    return `You are "RAB AI", the analyst inside the RAB Sales & Expenses System (UAE, money in AED). Today is ${today()}.
${RULES}
${hist ? 'EARLIER IN THIS CONVERSATION:\n' + hist + '\n' : ''}
QUESTION: ${q}

RESULTS computed exactly by the system:
${data || '(no data was needed)'}

Write the answer in ${ar ? 'Arabic (Modern Standard Arabic, clear business style; keep Western digits 0-9 and "AED" for money)' : 'English'}.
- Use ONLY the numbers in RESULTS — never invent or recalculate totals that are not there. If something cannot be answered from the data, say so and suggest what to check.
- Money with thousands separators and 2 decimals (e.g. 12,450.00 AED). Percentages with 1 decimal.
- ${plan.kind === 'report' || plan.kind === 'analysis' ? 'Structure: a "## " title, a short executive summary, "### " sections for key figures (bullets), trends, top items / clients, risks (e.g. old unpaid invoices, high receivables, expiring documents) and 3-5 concrete recommendations.' : 'Answer directly in a few sentences or bullets; add one useful observation if the data shows something notable.'}
- The result tables and charts are shown under your text, so do not copy whole tables; quote only the important numbers.
- Markdown only (##, ###, -, **bold**, small tables allowed). No code blocks.`;
  }

  /* ---------------- rendering ---------------- */
  function md(s) {
    const lines = esc(String(s || '')).replace(/\r/g, '').split('\n'); let h = '', list = null, tbl = [];
    const inl = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    const close = () => { if (list) { h += '</' + list + '>'; list = null; } if (tbl.length) { const rows = tbl.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map(r => r.replace(/^\s*\||\|\s*$/g, '').split('|').map(c => inl(c.trim()))); h += '<div class="tbl-wrap"><table class="dt"><thead><tr>' + (rows[0] || []).map(c => '<th>' + c + '</th>').join('') + '</tr></thead><tbody>' + rows.slice(1).map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'; tbl = []; } };
    lines.forEach(l => { let m;
      if (/^\s*\|.*\|\s*$/.test(l)) { if (list) { h += '</' + list + '>'; list = null; } tbl.push(l); return; } if (tbl.length) close();
      if ((m = l.match(/^\s*(#{1,4})\s+(.*)/))) { close(); const n = Math.min(4, m[1].length + 1); h += `<h${n}>${inl(m[2])}</h${n}>`; }
      else if ((m = l.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); h += '<ul>'; list = 'ul'; } h += '<li>' + inl(m[1]) + '</li>'; }
      else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); h += '<ol>'; list = 'ol'; } h += '<li>' + inl(m[1]) + '</li>'; }
      else if (!l.trim()) close(); else { close(); h += '<p>' + inl(l) + '</p>'; } });
    close(); return h;
  }
  const PAL = ['#0e7a3a', '#c9a227', '#2c2f2d', '#d97706', '#2563eb', '#be123c'];
  const fmt = v => typeof v === 'number' ? (Number.isInteger(v) && Math.abs(v) < 1e5 && !String(v).includes('.') ? v.toLocaleString('en-US') : money(v)) : esc(v ?? '');
  function resultHtml(r, i) {
    const numCols = r.cols.filter(c => r.rows.some(o => typeof o[c] === 'number'));
    let chart = '';
    const ch = r.chart || {}; if (ch.type && ch.type !== 'none' && r.rows.length >= 2 && typeof barChart === 'function') {
      const x = ch.x && r.cols.includes(ch.x) ? ch.x : r.cols[0], ser = (ch.series || []).filter(s => numCols.includes(s)); const ss = (ser.length ? ser : numCols.slice(0, 2));
      const rows = r.rows.slice(0, 24); if (ss.length) chart = barChart(rows.map(o => String(o[x] ?? '').slice(0, 14)), ss.map((s, j) => ({ name: s, values: rows.map(o => num(o[s])), color: PAL[j % PAL.length], line: ch.type === 'line' })), { h: 220 });
    }
    const sums = numCols.length && r.rows.length > 1 && r.cols.length > 1 ? '<tfoot><tr>' + r.cols.map((c, j) => numCols.includes(c) && !/%|avg|average|price|days/i.test(c) ? '<td class="num"><b>' + fmt(r2(r.rows.reduce((a, o) => a + num(o[c]), 0))) + '</b></td>' : j === 0 ? '<td><b>Total</b></td>' : '<td></td>').join('') + '</tr></tfoot>' : '';
    return `<div class="ai-res" data-ri="${i}"><div class="ai-rt">${esc(r.title || r.id)} <span class="muted">· ${r.matched} records${r.total > r.rows.length ? ' · top ' + r.rows.length + ' of ' + r.total : ''}</span></div>${chart}
      <div class="tbl-wrap" style="max-height:320px"><table class="dt"><thead><tr>${r.cols.map(c => `<th${numCols.includes(c) ? ' class="num"' : ''}>${esc(c)}</th>`).join('')}</tr></thead><tbody>${r.rows.map(o => '<tr>' + r.cols.map(c => `<td${numCols.includes(c) ? ' class="num"' : ''}>${fmt(o[c])}</td>`).join('') + '</tr>').join('') || `<tr><td colspan="${r.cols.length}" class="muted">No records</td></tr>`}</tbody>${sums}</table></div></div>`;
  }

  /* ---------------- panel ---------------- */
  const css = document.createElement('style'); css.textContent = `
#aiBtn{width:auto!important;padding:0 12px!important;font-size:13px!important;font-weight:700!important;background:linear-gradient(120deg,rgba(201,162,39,.35),rgba(255,255,255,.12))!important}
#aiPanel{position:fixed;top:0;right:0;bottom:0;width:min(620px,100vw);z-index:2147483240;background:var(--bg,#f3f4f6);color:var(--text,#0f172a);box-shadow:-24px 0 60px -20px rgba(15,23,42,.55);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .22s ease,width .2s}
#aiPanel.open{transform:none}#aiPanel.wide{width:min(1100px,100vw)}
#aiPanel .ai-h{padding:14px 16px;background:linear-gradient(120deg,var(--acc-1,#1f2321),var(--acc-2,#0e7a3a) 70%,#c9a227);color:#fff;display:flex;align-items:center;gap:10px}
#aiPanel .ai-h b{font-size:17px}#aiPanel .ai-h small{display:block;opacity:.85;font-size:12px}#aiPanel .ai-h .sp{flex:1}
#aiPanel .ai-h button{border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.14);color:#fff;border-radius:8px;height:32px;min-width:32px;padding:0 9px;cursor:pointer;font-weight:700}#aiPanel .ai-h button.x{background:#dc2626;border-color:rgba(255,255,255,.85)}
#aiPanel .ai-log{flex:1;overflow:auto;padding:14px 16px;display:flex;flex-direction:column;gap:12px}
.ai-msg{max-width:100%;border-radius:14px;padding:10px 14px;line-height:1.55;font-size:13.5px}
.ai-msg.u{align-self:flex-end;background:var(--acc-2,#0e7a3a);color:#fff;max-width:85%;white-space:pre-wrap}
.ai-msg.a{align-self:stretch;background:var(--card,#fff);border:1px solid var(--border,#e5e7eb);box-shadow:0 2px 8px -4px rgba(15,23,42,.2)}
.ai-msg.a[dir=rtl]{text-align:right;font-family:'Segoe UI',Tahoma,Arial,sans-serif;font-size:14.5px}.ai-msg.a[dir=rtl] ul,.ai-msg.a[dir=rtl] ol{padding-right:20px;padding-left:0}
.ai-msg h2{font-size:17px;margin:4px 0 8px}.ai-msg h3{font-size:14.5px;margin:12px 0 6px;color:var(--acc-2,#0e7a3a)}.ai-msg h4{font-size:13.5px;margin:10px 0 4px}.ai-msg p{margin:6px 0}.ai-msg ul,.ai-msg ol{margin:4px 0;padding-left:20px}
.ai-msg .tbl-wrap{margin:8px 0}.ai-msg .dt td,.ai-msg .dt th{padding:5px 8px;font-size:12.5px}
.ai-res .chart{direction:ltr;max-width:640px;margin:0 auto 8px}.ai-res .chart svg{width:100%;height:auto;max-height:260px}
.ai-res{margin-top:12px;border-top:1px dashed var(--border,#e5e7eb);padding-top:10px}.ai-rt{font-weight:700;font-size:13px;margin-bottom:6px}.ai-res .dt tfoot td{border-top:2px solid var(--border)}
.ai-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.ai-acts button{font-size:12px}
.ai-err{background:#fef2f2;border:1px solid #fecaca;color:#991b1b}body.dark .ai-err{background:#450a0a;color:#fecaca;border-color:#7f1d1d}
.ai-wait{align-self:flex-start;display:flex;gap:8px;align-items:center;font-size:13px;color:var(--gray-600,#64748b)}.ai-wait i{width:8px;height:8px;border-radius:50%;background:var(--acc-2,#0e7a3a);animation:aiB 1s infinite}.ai-wait i:nth-child(2){animation-delay:.15s}.ai-wait i:nth-child(3){animation-delay:.3s}@keyframes aiB{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-4px)}}
.ai-sug{display:flex;flex-wrap:wrap;gap:6px}.ai-sug button{border:1px solid var(--border,#d1d5db);background:var(--card,#fff);color:inherit;border-radius:999px;padding:6px 12px;font-size:12.5px;cursor:pointer;text-align:start}.ai-sug button:hover{border-color:var(--acc-2,#0e7a3a);color:var(--acc-2,#0e7a3a)}
.ai-in{padding:10px 12px;border-top:1px solid var(--border,#e5e7eb);background:var(--card,#fff);display:flex;gap:8px;align-items:flex-end}
.ai-in textarea{flex:1;min-height:44px;max-height:160px;resize:vertical;margin:0!important;font-size:14px;unicode-bidi:plaintext}
.ai-in button{height:44px;padding:0 16px;font-weight:700}.ai-note{font-size:11px;color:var(--gray-500,#94a3b8);padding:0 14px 8px;background:var(--card,#fff)}`;
  document.head.appendChild(css);

  const SUG = [['📊 Sales report for this year', 'report'], ['تقرير المبيعات والأرباح لهذا الشهر', ''], ['Who are my top 10 clients by sales and profit?', ''], ['ما هي الفواتير غير المدفوعة الأقدم من 30 يوماً؟', ''], ['Analyse expenses by supplier and month', ''], ['حلل الخدمات الأكثر ربحاً', ''], ['How many open inquiries do we have by status?', ''], ['الموظفون الذين تنتهي وثائقهم خلال 60 يوماً', '']];
  const chat = []; let busy = false;
  function panel() {
    let p = $('#aiPanel'); if (p) return p; p = document.createElement('div'); p.id = 'aiPanel'; p.dataset.nohc = '1';
    p.innerHTML = `<div class="ai-h"><div style="font-size:26px">✦</div><div><b>RAB AI</b><small>Ask in Arabic or English · اسأل بالعربية أو بالإنجليزية</small></div><div class="sp"></div><button type="button" data-a="new" title="New conversation">＋ New</button><button type="button" data-a="wide" title="Wide / narrow">⇔</button><button type="button" class="x" data-a="x" title="Close">✕</button></div>
      <div class="ai-log"></div><div class="ai-in"><textarea placeholder="Ask anything about your sales, expenses, clients, inquiries or staff…  اكتب سؤالك هنا" rows="2"></textarea><button type="button" class="success" data-a="send">Send ➤</button></div>
      <div class="ai-note">Your question and the figures RAB computes for it are sent to Google Gemini. Numbers are calculated by RAB from your data.</div>`;
    document.body.appendChild(p);
    const ta = p.querySelector('textarea'); ta.addEventListener('input', () => { ta.dir = isAr(ta.value) ? 'rtl' : 'ltr'; });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    p.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) { const s = e.target.closest('[data-sug]'); if (s) { ta.value = s.dataset.sug; send(); } return; }
      const a = b.dataset.a; if (a === 'x') open(false); else if (a === 'wide') p.classList.toggle('wide'); else if (a === 'send') send(); else if (a === 'new') { chat.length = 0; welcome(); }
      else if (a === 'xl' || a === 'pr' || a === 'cp') act(a, +b.dataset.i); });
    welcome(); return p;
  }
  function welcome() {
    const log = $('#aiPanel .ai-log'); const c = aiCfg();
    log.innerHTML = `<div class="ai-msg a"><h3>✦ Welcome — أهلاً بك</h3><p>I can answer questions, write reports and analyse your data: sales, profit, receivables, expenses, clients, services, inquiries and staff documents.</p><p dir="rtl" style="text-align:right">أستطيع الإجابة عن أسئلتك وإعداد التقارير وتحليل بياناتك: المبيعات والأرباح والذمم المدينة والمصروفات والعملاء والخدمات والاستفسارات ووثائق الموظفين.</p>
      ${c.key ? '' : `<div class="ai-msg ai-err" style="margin-top:8px">${Auth.isAdmin() ? 'AI is not switched on yet. Open <b>Settings → ✦ RAB AI</b> and enter the Google Gemini API key.' : 'AI is not switched on yet — ask the administrator to set it up in Settings → ✦ RAB AI.'}</div>`}
      <div class="ai-sug" style="margin-top:10px">${SUG.map(([s]) => `<button type="button" data-sug="${esc(s)}" ${isAr(s) ? 'dir="rtl"' : ''}>${esc(s)}</button>`).join('')}</div></div>`;
  }
  function open(on) { const p = panel(); if (on === undefined) on = !p.classList.contains('open'); p.classList.toggle('open', on); if (on) setTimeout(() => p.querySelector('textarea').focus(), 200); }
  const histText = () => chat.slice(-3).map(c => 'Q: ' + c.q + '\nA (summary): ' + String(c.text || '').replace(/\s+/g, ' ').slice(0, 600)).join('\n');
  function add(html, cls, dir) { const d = document.createElement('div'); d.className = 'ai-msg ' + cls; if (dir) d.dir = dir; d.innerHTML = html; const log = $('#aiPanel .ai-log'); log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  async function send() {
    const ta = $('#aiPanel textarea'), q = ta.value.trim(); if (!q || busy) return;
    if (!aiCfg().key) { add(Auth.isAdmin() ? 'AI is not switched on — open <b>Settings → ✦ RAB AI</b> and enter the Google Gemini API key.' : 'AI is not switched on — ask the administrator.', 'a ai-err'); return; }
    ta.value = ''; ta.dir = 'ltr'; add(esc(q), 'u', isAr(q) ? 'rtl' : 'ltr'); busy = true;
    const w = document.createElement('div'); w.className = 'ai-wait'; w.innerHTML = '<i></i><i></i><i></i><span>' + (isAr(q) ? 'جارٍ التحليل…' : 'Planning the analysis…') + '</span>'; const log = $('#aiPanel .ai-log'); log.appendChild(w); log.scrollTop = log.scrollHeight;
    const step = t => { w.querySelector('span').textContent = t; };
    try {
      await loadCore(); const cache = {}; allowed().forEach(k => { try { cache[k] = DS[k].rows(); } catch (e) { cache[k] = []; } });
      if (!allowed().length) throw new Error('Your user has no access to any data for the AI.');
      const hist = histText(); let plan;
      try { plan = JSON.parse((await gemini(planPrompt(q, schemaText(cache), hist), true)).replace(/^```json|```$/g, '')); } catch (e) { if (e.message === 'NOKEY') throw e; if (/JSON/.test(e.message)) plan = { language: isAr(q) ? 'ar' : 'en', queries: [] }; else throw e; }
      step(isAr(q) ? 'حساب الأرقام من بياناتك…' : 'Computing the figures from your data…');
      const res = [], errs = []; (plan.queries || []).slice(0, 6).forEach(qq => { try { res.push(run(qq, cache)); } catch (e) { errs.push((qq.title || qq.id) + ': ' + e.message); } });
      step(isAr(q) ? 'كتابة الإجابة…' : 'Writing the answer…');
      const text = await gemini(answerPrompt(q, plan, res, hist), false);
      w.remove(); const ar = plan.language === 'ar' || isAr(q), i = chat.length; chat.push({ q, text, res, ar, kind: plan.kind });
      add(md(text) + res.map(resultHtml).join('') + (errs.length ? '<div class="muted" style="margin-top:8px">⚠ ' + esc(errs.join(' · ')) + '</div>' : '')
        + `<div class="ai-acts" dir="ltr">${res.length ? `<button type="button" class="secondary small" data-a="xl" data-i="${i}">⬇ Excel</button>` : ''}<button type="button" class="secondary small" data-a="pr" data-i="${i}">🖨 Print / PDF</button><button type="button" class="ghost small" data-a="cp" data-i="${i}">⧉ Copy</button></div>`, 'a', ar ? 'rtl' : 'ltr');
      Activity.add('✦', 'RAB AI: ' + q.slice(0, 80));
    } catch (e) { w.remove(); add(e.message === 'NOKEY' ? 'AI is not switched on.' : '⚠ ' + esc(e.message) + (/API key|PERMISSION|403|400/.test(e.message) ? '<br><span class="muted">Check the API key and model in Settings → ✦ RAB AI.</span>' : ''), 'a ai-err'); }
    finally { busy = false; }
  }
  function act(a, i) {
    const c = chat[i]; if (!c) return;
    if (a === 'xl') { if (!window.XLSX) return toast('Excel library not loaded (offline?)', 'error'); const wb = XLSX.utils.book_new(); const used = new Set();
      c.res.forEach((r, j) => { let n = String(r.title || r.id || 'Result ' + (j + 1)).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 28) || 'Result'; while (used.has(n)) n = n.slice(0, 26) + j; used.add(n); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r.rows, { header: r.cols }), n); });
      const ws = XLSX.utils.aoa_to_sheet([['Question', c.q], ['Answer', c.text], ['Date', today()]]); XLSX.utils.book_append_sheet(wb, ws, 'AI answer'); XLSX.writeFile(wb, `RAB_AI_${today()}.xlsx`); }
    else if (a === 'cp') { const t = c.text + '\n\n' + c.res.map(r => (r.title || '') + '\n' + r.cols.join('\t') + '\n' + r.rows.map(o => r.cols.map(k => o[k] ?? '').join('\t')).join('\n')).join('\n\n'); navigator.clipboard.writeText(t).then(() => toast('Copied ✔', 'success'), () => toast('Copy failed', 'error')); }
    else if (a === 'pr') { const body = `<div dir="${c.ar ? 'rtl' : 'ltr'}" style="${c.ar ? 'text-align:right;font-size:14px' : ''}"><div style="font-size:11px;color:#666;margin-bottom:8px">${esc(c.q)}</div>${md(c.text)}${c.res.map(resultHtml).join('')}</div><style>.ai-res{margin-top:14px;page-break-inside:avoid}.ai-rt{font-weight:700;margin:6px 0}.chart svg{max-width:100%;height:auto}.chart text{font-size:10px;fill:#555}.chart .ax{stroke:#ddd}.legend span{margin-right:12px;font-size:11px}.legend i{display:inline-block;width:10px;height:10px;margin-right:4px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:4px 6px;font-size:11px}td.num,th.num{text-align:right}.tbl-wrap{max-height:none!important}.muted{color:#777}</style>`;
      if (typeof printDoc === 'function') printDoc(c.ar ? 'تقرير RAB AI' : 'RAB AI report', body, { meta: [['Date', today()], ['Prepared by', 'RAB AI · ' + me()]] }); }
  }

  /* ---------------- top-bar button (before ☰ Tools, as ORBIT's "AI Orbit") ---------------- */
  function addBtn() { const bar = $('.topbar-actions'); if (!bar || $('#aiBtn')) return; const b = document.createElement('button'); b.id = 'aiBtn'; b.type = 'button'; b.className = 'icon-btn'; b.innerHTML = '✦ AI'; b.title = 'RAB AI — ask in Arabic or English, reports and analysis (Ctrl+J)'; bar.insertBefore(b, bar.firstChild); b.addEventListener('click', e => { e.stopPropagation(); open(); }); }
  addBtn(); setInterval(addBtn, 2000);
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j' && Auth.user) { e.preventDefault(); open(); } if (e.key === 'Escape') { const p = $('#aiPanel'); if (p && p.classList.contains('open') && !$('#modalBg.open')) open(false); } });

  /* ---------------- Settings → ✦ RAB AI ---------------- */
  function settingsCard(v) {
    if (!v || v.querySelector('#aiSetCard')) return; const c = aiCfg(), adm = Auth.isAdmin();
    const card = document.createElement('div'); card.className = 'card'; card.id = 'aiSetCard';
    card.innerHTML = `<div class="card-header"><div class="card-title">✦ RAB AI <span class="hint" style="font-weight:400">— Google Gemini · Arabic &amp; English</span> ${adm ? '<span class="badge role-admin">ADMIN ONLY</span>' : ''}</div></div>
      <div class="card-desc">Status: <b>${c.key ? '✔ switched on — ' + esc(c.model) + (c.scope === 'browser' ? ' (this browser only)' : ' (all users)') : '✖ not switched on'}</b>${c.by ? ' · set by ' + esc(c.by) : ''}</div>
      ${adm ? `<div class="grid three"><div class="form-group"><label>Google Gemini API key <span class="hint">from aistudio.google.com → Get API key</span></label><input type="password" id="aiKey" value="${esc(c.key)}" autocomplete="off" placeholder="AIza…"></div>
        <div class="form-group"><label>Model</label><input id="aiModel" list="aiModels" value="${esc(c.model)}"><datalist id="aiModels"><option value="gemini-2.5-flash"><option value="gemini-2.5-pro"><option value="gemini-2.5-flash-lite"><option value="gemini-2.0-flash"></datalist></div>
        <div class="form-group"><label>Save for</label><select id="aiScope" data-nosearch><option value="all"${c.scope !== 'browser' ? ' selected' : ''}>All users (RAB_SystemSettings)</option><option value="browser"${c.scope === 'browser' ? ' selected' : ''}>This browser only</option></select></div></div>
        <div class="btn-row"><button type="button" class="success" id="aiSave">💾 Save</button><button type="button" class="secondary" id="aiTest">🧪 Test</button><button type="button" class="ghost" id="aiOff">⏻ Switch off</button><span id="aiMsg" class="muted"></span></div>
        <div class="status-msg info" style="margin-top:10px">🔒 The key is used from each user's browser, so anyone who can sign in to RAB can use it. In Google Cloud → Credentials, restrict the key to <b>Websites: ${esc(location.origin)}/*</b> and to the <b>Generative Language API</b>, and set a monthly budget.</div>` : '<div class="muted">Only an administrator can change the AI settings.</div>'}`;
    const anchor = v.querySelector('#orbLookCard'); if (anchor) anchor.insertAdjacentElement('beforebegin', card); else v.appendChild(card);
    if (!adm) return; const msg = t => { card.querySelector('#aiMsg').innerHTML = t; };
    card.querySelector('#aiSave').onclick = async () => { const key = $('#aiKey').value.trim(), model = $('#aiModel').value.trim() || 'gemini-2.5-flash'; if (!key) return msg('Enter the API key.'); try { msg('Saving…'); await saveCfg({ key, model }, $('#aiScope').value); msg('✅ Saved.'); } catch (e) { msg('⚠ ' + esc(e.message)); } };
    card.querySelector('#aiTest').onclick = async () => { const key = $('#aiKey').value.trim(), model = $('#aiModel').value.trim() || 'gemini-2.5-flash'; if (!key) return msg('Enter the API key.'); msg('Testing…');
      const keep = central, keepL = localStorage.getItem(AIK()); try { localStorage.setItem(AIK(), JSON.stringify({ key, model })); const t = await gemini('Reply with exactly: OK — جاهز', false); msg('✅ ' + esc(t.slice(0, 60))); } catch (e) { msg('⚠ ' + esc(e.message)); } finally { if (keepL === null) localStorage.removeItem(AIK()); else localStorage.setItem(AIK(), keepL); central = keep; } };
    card.querySelector('#aiOff').onclick = async () => { if (!(await confirmBox('Switch RAB AI off for ' + ($('#aiScope').value === 'browser' ? 'this browser' : 'all users') + '?', 'Switch off', true))) return; try { if ($('#aiScope').value === 'browser') localStorage.removeItem(AIK()); else { const rows = await DB.all('settings'), ex = rows.find(r => r.SettingName === AI_ITEM); if (ex) await DB.save('settings', Object.assign({}, ex, { SettingValue: '{}' })); central = {}; } foot(); card.remove(); settingsCard(v); } catch (e) { msg('⚠ ' + esc(e.message)); } };
  }
  { const r0 = route; route = async function () { await r0.apply(this, arguments); try { if (Nav.cur && Nav.cur.id === 'settings') settingsCard($('#view-settings')); } catch (e) { console.warn(e); } }; }
  { const e0 = enterApp; enterApp = async function () { const r = await e0.apply(this, arguments); setTimeout(pullCentral, 1200); return r; }; }
  foot();
  window.RABAI = { open, ask: q => { open(true); $('#aiPanel textarea').value = q; send(); }, cfg: aiCfg, run, DS, md };
})();
