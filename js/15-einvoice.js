/* =====================================================================
   🧾 E-INVOICING — UAE PINT AE (Peppol), ported from NFPC ORBIT ERP (erp/js/79g-mobile-einvoice.js)
   · rules, VAT maths, UBL 2.1 XML: js/14-einv-core.js (window.EINV) — the same file as ORBIT
   · data: the same SharePoint lists as ORBIT — EInv_Company, EInv_Customers, EInv_Products, EInv_Documents, EInv_Counters
   · ASP: test mode (mock ASP, no server) or ORBIT's ASP gateway (POST /v1/submit · GET /v1/status/{ref} · GET /v1/inbox)
   · numbering: one counter row per type and year, updated with an eTag so two users never get the same number
   RAB addition: a saved RAB service invoice becomes an e-invoice with one click (🧾 E-Invoice on the invoice page):
   government fees → VAT category chosen in settings (default O, not subject — disbursement), service charges → 5 % VAT
   (VAT included in the RAB price, or added on top — set in E-Invoice settings).
   ===================================================================== */
(function () {
  'use strict';
  const E = window.EINV; if (!E) return;
  const C = E.C, RS = 'EInv_RAB';
  const COL = { draft: '#64748b', submitted: '#2563eb', validated: '#b45309', delivered: '#0e7490', reported: '#15803d', rejected: '#dc2626' };
  const pill = s => `<span class="ei-pill" style="--c:${COL[s] || '#64748b'}">${esc(C.STATUS_LABEL[s] || s || 'Draft')}</span>`;
  const n2 = v => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const iso = () => new Date().toISOString(), J = (s, d) => { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } };
  const EMI = { dubai: 'DXB', 'abu dhabi': 'AUH', sharjah: 'SHJ', ajman: 'AJM', umq: 'UAQ', 'umm al quwain': 'UAQ', rak: 'RAK', 'ras al khaimah': 'RAK', fuj: 'FUJ', fujairah: 'FUJ' };

  const css = document.createElement('style'); css.textContent = `
.ei-pill{display:inline-block;padding:2px 10px;border-radius:999px;font-size:11.5px;font-weight:700;background:color-mix(in srgb,var(--c) 15%,transparent);color:var(--c);white-space:nowrap}
.ei-track{display:grid;grid-template-columns:repeat(5,1fr);margin:6px 0 14px}.ei-step{position:relative;padding-top:22px;font-size:11.5px;color:var(--gray-500);text-align:center}
.ei-step:before{content:'';position:absolute;top:8px;left:0;right:0;height:3px;background:var(--border)}.ei-step:after{content:'';position:absolute;top:2px;left:calc(50% - 7px);width:14px;height:14px;border-radius:50%;background:var(--card);border:2px solid var(--border)}
.ei-step.on{color:var(--text);font-weight:600}.ei-step.on:before{background:var(--acc-2,#0e7a3a)}.ei-step.on:after{background:var(--acc-2,#0e7a3a);border-color:var(--acc-2,#0e7a3a)}.ei-step.bad:after{background:#dc2626;border-color:#dc2626}
.ei-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:760px){.ei-grid{grid-template-columns:1fr}}
.ei-box{border:1px solid var(--border);border-radius:12px;padding:10px 12px;font-size:13px}.ei-box h4{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--gray-600)}
.ei-kv{display:flex;justify-content:space-between;gap:10px;padding:2px 0}.ei-kv span{color:var(--gray-600)}.ei-kv b{text-align:right;overflow-wrap:anywhere}
.ei-errs{background:#fef2f2;border:1px solid #fecaca;color:#7f1d1d;border-radius:10px;padding:10px 12px;font-size:12.5px;margin:10px 0}.ei-errs code{background:#fee2e2;border-radius:4px;padding:0 5px;margin-right:6px;font-size:11px}
body.dark .ei-errs{background:#450a0a;color:#fecaca;border-color:#7f1d1d}body.dark .ei-errs code{background:#7f1d1d}
.ei-warn{background:#fffbeb;border:1px solid #fde68a;color:#713f12;border-radius:10px;padding:9px 12px;font-size:12.5px;margin:8px 0}body.dark .ei-warn{background:#422006;color:#fef3c7}
.ei-hist{font-size:12px;max-height:160px;overflow:auto}.ei-hist div{padding:3px 0;border-bottom:1px dashed var(--border)}.ei-hist small{color:var(--gray-500);margin-right:6px}
.ei-tot{display:flex;gap:18px;justify-content:flex-end;flex-wrap:wrap;margin-top:8px;font-size:13px}.ei-tot b{font-size:15px}
.ei-mono{font-family:ui-monospace,Consolas,monospace}`;
  document.head.appendChild(css);

  /* ---------------- data ---------------- */
  const KEYS = ['einvCo', 'einvCust', 'einvProd', 'einvDoc', 'settings'];
  async function load(force) { if (force) KEYS.forEach(k => DB.cache && (delete DB.cache[k])); const errs = []; await Promise.all(KEYS.map(k => DB.all(k).catch(e => { errs.push(listName(k) + ': ' + e.message); if (DB.cache) DB.cache[k] = DB.cache[k] || []; }))); return errs; }
  const coRec = () => DB.peek('einvCo')[0] || null;
  const lc = r => { const o = {}; for (const k in r) o[k.toLowerCase()] = r[k]; o.title = r.Name || ''; o.id = r._id; return o; };
  const sellerOf = () => { const r = coRec(); return r ? E.partyFromRow(lc(r)) : null; };
  const custRec = id => DB.peek('einvCust').find(c => String(c._id) === String(id)) || null;
  const docObj = r => Object.assign(E.docFromRow(lc(r)), { id: r._id, _rec: r, rab_id: num(r.RabTransId), rab_nr: r.RabTransNr || '' });
  const docs = () => DB.peek('einvDoc').map(docObj).sort((a, b) => String(b.issue_date).localeCompare(String(a.issue_date)) || String(b.number).localeCompare(String(a.number)));
  const rabSet = () => { const r = DB.peek('settings').find(x => x.SettingName === RS); return Object.assign({ chargesVat: 'incl', feesCat: 'O', sacCharges: '', sacFees: '', dueDays: 30 }, J(r && r.Notes, {})); };
  async function saveRabSet(o) { const rows = DB.peek('settings'), ex = rows.find(r => r.SettingName === RS); await DB.save('settings', Object.assign({}, ex || { SettingName: RS }, { SettingValue: 'see Notes', Notes: JSON.stringify(o) })); }
  const mode = () => { const r = coRec() || {}; return (r.AspMode === 'gateway' && r.GatewayUrl) ? 'gateway' : 'mock'; };
  function hist(doc, text) { const h = (doc.history || []).concat([{ at: iso(), by: me(), text }]); doc.history = h; return JSON.stringify(h.slice(-60)); }
  async function upd(doc, f) { const r = Object.assign({}, doc._rec, f); const saved = await DB.save('einvDoc', r); doc._rec = saved || r; return doc._rec; }

  async function gw(method, path, body) {
    const url = String((coRec() || {}).GatewayUrl || '').replace(/\/+$/, ''); if (!url) throw new Error('Enter the ASP gateway address in E-Invoice settings.');
    const tok = cfg().mode === 'sp' ? await MS.getToken(false) : '';
    const r = await fetch(url + path, { method, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    let j = null; try { j = await r.json(); } catch (e) { } if (!r.ok) throw new Error((j && j.error) || ('Gateway HTTP ' + r.status)); return j;
  }
  /* next number for a type and year — eTag-checked, so two users never get the same number (as ORBIT) */
  async function nextNumber(type, prefix) {
    const year = new Date().getFullYear(), key = type + '-' + year, fmt = n => prefix + '-' + year + '-' + String(n).padStart(5, '0');
    if (cfg().mode !== 'sp') { await DB.all('einvCnt'); const r = DB.peek('einvCnt').find(x => x.Name === key); const n = r ? num(r.NextNo) || 1 : 1; await DB.save('einvCnt', Object.assign({}, r || { Name: key }, { NextNo: n + 1 })); return fmt(n); }
    const sid = await SP.site(), lid = await SP.listId('einvCnt'), G = `/sites/${sid}/lists/${lid}/items`;
    for (let i = 0; i < 6; i++) {
      const R = ((await gfetch(G + '?$expand=fields&$top=999')).value || []).filter(x => (x.fields || {}).Title === key).sort((a, b) => a.id - b.id);
      if (!R.length) { await gfetch(G, { method: 'POST', body: JSON.stringify({ fields: { Title: key, NextNo: 1 } }) }); continue; }
      const it = R[0], n = num(it.fields.NextNo) || 1;
      try { await gfetch(G + '/' + it.id + '/fields', { method: 'PATCH', headers: { 'If-Match': it['@odata.etag'] || '*' }, body: JSON.stringify({ NextNo: n + 1 }) }); R.slice(1).forEach(d => gfetch(G + '/' + d.id, { method: 'DELETE' }).catch(() => { })); return fmt(n); }
      catch (e) { if (e.status !== 412 && e.status !== 409) throw e; await new Promise(r => setTimeout(r, 200 + Math.random() * 400)); }
    }
    throw new Error('Could not get an invoice number — try again.');
  }
  /* seller/buyer are live while the document is a draft, frozen once it is sent (as ORBIT) */
  function model(doc) {
    const frozen = !['draft', 'rejected'].includes(doc.status) && doc.seller, cu = custRec(doc.customer_id);
    return Object.assign({}, doc, { seller: frozen ? doc.seller : sellerOf(), buyer: frozen ? doc.buyer : (cu ? E.partyFromRow(lc(cu)) : doc.buyer), number: doc.number || 'PENDING', uuid: doc.uuid || E.uuid() });
  }
  const xmlOf = doc => doc.xml || E.buildXml(model(doc));

  async function refreshStatus(doc, quiet) {
    if (!doc.asp_ref || ['reported', 'rejected', 'draft'].includes(doc.status) || doc.direction === 'in') return false;
    let s; const local = String(doc.asp_ref).startsWith('TEST-');
    try { s = local ? E.mockStatus(doc.submitted_at, doc.notes) : await gw('GET', '/v1/status/' + encodeURIComponent(doc.asp_ref) + '?poll=1'); } catch (e) { if (!quiet) toast(e.message, 'warn'); return false; }
    if (local && s.status !== 'rejected' && (E.STEP[s.status] || 0) > (E.STEP[doc.status] || 0) + 1) { const nx = C.STATUS.find(k => E.STEP[k] === (E.STEP[doc.status] || 0) + 1); s = { status: nx, message: { validated: 'PINT AE validation passed', delivered: 'Delivered to the buyer ASP over Peppol (AS4)' }[nx] || '' }; }
    if (!s || !s.status || s.status === doc.status || (E.STEP[s.status] || 0) < (E.STEP[doc.status] || 0)) return false;
    const f = { Status: s.status, History: hist(doc, (C.STATUS_LABEL[s.status] || s.status) + (s.message ? ' — ' + s.message : '')) };
    if (s.status === 'rejected') f.Errors = JSON.stringify([{ rule: 'ASP', message: s.message || 'Rejected by the ASP' }]);
    await upd(doc, f); doc.status = s.status; return true;
  }
  async function submit(doc) {
    const co = coRec(); if (!co) throw new Error('Fill in the company profile first (E-Invoice settings).');
    const m = model(doc), chk = E.validate(m); if (!chk.ok) return { errors: chk.errors };
    if (doc.doc_type === 'credit_note') { const orig = docs().find(x => x.direction === 'out' && x.doc_type === 'invoice' && x.number === doc.preceding_number); if (orig && E.totals(doc.lines).total > orig.total + 0.001) return { errors: [{ rule: 'CN', message: 'Credit note total is higher than the original invoice (' + n2(orig.total) + ')' }] }; }
    m.number = doc.number || await nextNumber(doc.doc_type, doc.doc_type === 'credit_note' ? (co.CreditPrefix || 'CN') : (co.InvoicePrefix || 'INV'));
    m.uuid = doc.uuid || E.uuid();
    const xml = E.buildXml(m), at = iso();
    await upd(doc, { DocNumber: m.number, DocUUID: m.uuid, Seller: JSON.stringify(m.seller), Buyer: JSON.stringify(m.buyer), CustomerName: m.buyer.name, Xml: xml.length <= E.XML_MAX ? xml : '', Status: 'submitted', SubmittedAt: at, SubmittedBy: me(), Errors: '', History: hist(doc, m.number + ' sent to the ASP (' + (mode() === 'gateway' ? 'gateway' : 'test mode') + ')') });
    let ref; try { ref = mode() === 'gateway' ? (await gw('POST', '/v1/submit', { xml, number: m.number, uuid: m.uuid })).aspRef : 'TEST-' + m.uuid.slice(0, 8).toUpperCase(); }
    catch (e) { await upd(doc, { Status: 'rejected', Errors: JSON.stringify([{ rule: 'ASP', message: e.message }]), History: hist(doc, 'Not accepted: ' + e.message) }); throw e; }
    await upd(doc, { AspRef: ref }); Activity.add('🧾', 'E-invoice ' + m.number + ' sent to the ASP');
    return { number: m.number, ref };
  }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/xml' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }

  /* ---------------- RAB invoice → e-invoice ---------------- */
  async function ensureBuyer(name) {
    const ex = DB.peek('einvCust').find(c => norm(c.Name) === norm(name)); if (ex) return { rec: ex, created: false };
    const c = DB.peek('cust').find(x => norm(x.CustomerName) === norm(name)) || {};
    const rec = await DB.save('einvCust', { Name: name, TRN: c.TRN || '', AddressLine: String(c.Address || '').split('\n')[0], City: c.City || '', Emirate: EMI[norm(c.City)] || '', Country: 'AE', Email: c.PrimaryContactEmailAddress || '', LegalIdType: 'TL' });
    return { rec: rec || DB.peek('einvCust').find(x => norm(x.Name) === norm(name)), created: true };
  }
  function linesFromRab(h) {
    const set = rabSet(), P = new Map(DB.peek('einvProd').map(p => [norm(p.Name), p])), out = [];
    linesOf('svcLines', h.OUTSR_ID).forEach(l => {
      const q = num(l.Trnsction_Qty) || 1, t = String(l.Type_Of_Transection || 'Service').trim(), p = P.get(norm(t)) || {}, fee = num(l.Goverment_Fee), ch = num(l.Trnsction_Charges);
      if (fee) out.push({ description: t + ' — government fee', kind: 'S', class_code: set.sacFees || '', unit_code: 'C62', quantity: q, unit_price: fee, discount: 0, vat_category: set.feesCat || 'O', exemption_reason: '' });
      if (ch) { const cat = set.chargesVat === 'none' ? 'O' : (p.VatCategory || 'S'), rate = (C.VAT[cat] && C.VAT[cat].rate) || 0;
        out.push({ description: t + ' — service charge', kind: p.Kind || 'S', class_code: p.ClassCode || set.sacCharges || '', unit_code: p.UnitCode || 'C62', quantity: q, unit_price: set.chargesVat === 'incl' && rate ? E.r2(ch / (1 + rate / 100)) : ch, discount: 0, vat_category: cat, exemption_reason: p.ExemptionReason || '' }); }
    });
    return out;
  }
  async function fromRab(h, existing) {
    const set = rabSet(), { rec: cu, created } = await ensureBuyer(h.Company_Name || 'Customer');
    const c = DB.peek('cust').find(x => norm(x.CustomerName) === norm(h.Company_Name)) || {}, days = parseInt(String(c.Payment_Terms_Code || '').replace(/\D/g, ''), 10);
    const issue = String(h.Transection_Date || today()).slice(0, 10), due = addDays(issue, isNaN(days) ? num(set.dueDays) : days);
    const doc = { direction: 'out', doc_type: 'invoice', number: '', uuid: '', issue_date: issue, due_date: due, currency: h.Transection_Currency || 'AED', customer_id: cu && cu._id, customer_name: h.Company_Name,
      transaction_flags: '00000000', notes: 'RAB invoice ' + (h.Transection_Nr || ''), status: 'draft', lines: linesFromRab(h), history: existing ? existing.history : [] };
    const f = Object.assign(E.docToFields(doc), { RabTransId: num(h.OUTSR_ID), RabTransNr: h.Transection_Nr || '', History: hist(doc, (existing ? 'Rebuilt' : 'Created') + ' from RAB invoice ' + (h.Transection_Nr || '')) });
    const saved = await DB.save('einvDoc', Object.assign({}, existing ? existing._rec : {}, f));
    return { doc: docObj(saved || f), buyerCreated: created };
  }
  function addDays(d, n) { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + (num(n) || 0)); return x.toISOString().slice(0, 10); }

  /* ---------------- document window ---------------- */
  const STEPS = ['draft', 'submitted', 'validated', 'delivered', 'reported'];
  async function openDoc(id, note) {
    let doc = docs().find(d => String(d.id) === String(id)); if (!doc) return toast('E-invoice not found.', 'warn');
    const draft = ['draft', 'rejected'].includes(doc.status), m = model(doc), chk = doc.direction === 'out' ? E.validate(m) : { ok: true, errors: [], warnings: [] }, t = E.totals(doc.lines);
    const rab = doc.rab_id ? DB.peek('trans').find(x => num(x.OUTSR_ID) === doc.rab_id) : null, rabAmt = rab ? num(rab.Transection_Amount) : null;
    const kv = (a, b) => b ? `<div class="ei-kv"><span>${esc(a)}</span><b>${esc(b)}</b></div>` : '';
    const party = (p, who) => !p ? `<div class="muted">Not set</div>` : kv('Name', p.name) + kv('TRN', p.trn) + (who === 'buyer' ? kv('Peppol ID', p.endpoint_id) : kv('TIN', p.tin)) + kv('Legal ID', p.legal_id && (p.legal_id_type + ' ' + p.legal_id)) + kv('Address', [p.address_line, p.city, C.EMIRATES[p.emirate] || p.emirate].filter(Boolean).join(', ')) + (who === 'seller' ? kv('IBAN', p.iban) : '');
    const step = E.STEP[doc.status] || 0, track = doc.direction === 'in' ? '' : `<div class="ei-track">${STEPS.map((s, i) => `<div class="ei-step ${doc.status === 'rejected' && i === 1 ? 'bad' : i <= step && doc.status !== 'rejected' ? 'on' : i === 0 ? 'on' : ''}">${esc(C.STATUS_LABEL[s])}</div>`).join('')}</div>`;
    const errs = (doc.errors && doc.errors.length ? doc.errors : []).concat(draft ? chk.errors : []);
    const body = Modal.open(`🧾 ${doc.doc_type === 'credit_note' ? 'Credit note' : 'Tax invoice'} ${doc.number || '(draft)'}`, `
      ${note ? `<div class="ei-warn">${note}</div>` : ''}
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:4px">${pill(doc.status)}<span class="muted">${doc.direction === 'in' ? 'Received' : 'Issued'} ${fdate(doc.issue_date)}${doc.due_date ? ' · due ' + fdate(doc.due_date) : ''} · ${esc(doc.currency)}</span>${doc.rab_nr ? `<span class="muted">· RAB <a href="#trans/${doc.rab_id}" data-close>${esc(doc.rab_nr)}</a></span>` : ''}${doc.asp_ref ? `<span class="muted ei-mono">· ASP ${esc(doc.asp_ref)}</span>` : ''}</div>
      ${track}
      ${errs.length ? `<div class="ei-errs"><b>${draft ? 'Fix these before sending' : 'Rejected'}</b>${errs.map(e => `<div><code>${esc(e.rule)}</code>${esc(e.message)}</div>`).join('')}</div>` : ''}
      ${(chk.warnings || []).map(w => `<div class="ei-warn">${esc(w.rule)} · ${esc(w.message)}</div>`).join('')}
      ${rab && draft && Math.abs(rabAmt - t.total) > 0.05 ? `<div class="ei-warn">The RAB invoice total is <b>${n2(rabAmt)}</b>; this e-invoice total is <b>${n2(t.total)}</b> (VAT ${n2(t.vat_total)}). ${rabSet().chargesVat === 'add' ? 'VAT is added on top of the service charges (E-Invoice settings).' : 'The difference is rounding of the VAT included in the charges.'}</div>` : ''}
      <div class="ei-grid"><div class="ei-box"><h4>Seller ${draft && doc.direction === 'out' ? '<a href="#einvset" data-close style="float:right;text-transform:none">edit</a>' : ''}</h4>${party(m.seller, 'seller')}</div>
        <div class="ei-box"><h4>Buyer ${draft && doc.direction === 'out' && doc.customer_id ? `<a href="#" data-buyer style="float:right;text-transform:none">edit</a>` : ''}</h4>${party(m.buyer, 'buyer')}</div></div>
      <div class="tbl-wrap" style="margin-top:12px"><table class="dt"><thead><tr><th>#</th><th>Description</th><th>SAC / HS</th><th class="num">Qty</th><th class="num">Unit price</th><th>VAT</th><th class="num">Net</th><th class="num">VAT amt</th></tr></thead><tbody>
        ${t.lines.map((l, i) => `<tr><td>${i + 1}</td><td>${esc(l.description)}</td><td class="ei-mono">${esc(l.class_code || '—')}</td><td class="num">${l.quantity}</td><td class="num">${n2(l.unit_price)}</td><td>${esc(l.vat_category)} ${l.vat_rate ? l.vat_rate + '%' : ''}</td><td class="num">${n2(l.net_amount)}</td><td class="num">${n2(l.vat_amount)}</td></tr>`).join('')}</tbody></table></div>
      <div class="ei-tot"><span>Net <b>${n2(t.subtotal)}</b></span><span>VAT <b>${n2(t.vat_total)}</b></span><span>Total <b>${esc(doc.currency)} ${n2(t.total)}</b></span></div>
      ${doc.preceding_number ? `<div class="muted" style="margin-top:6px">Original invoice: <b class="ei-mono">${esc(doc.preceding_number)}</b>${doc.credit_reason ? ' · reason ' + esc(doc.credit_reason) : ''}</div>` : ''}
      <h4 style="margin:14px 0 4px;font-size:12px;text-transform:uppercase;color:var(--gray-600)">History</h4><div class="ei-hist">${(doc.history || []).slice().reverse().map(h => `<div><small>${fdt(h.at)} · ${esc(h.by || '')}</small>${esc(h.text)}</div>`).join('') || '<span class="muted">—</span>'}</div>`, [
      ...(draft && doc.direction === 'out' ? [{ label: '🗑 Delete draft', cls: 'ghost', onClick: async () => { if (!(await confirmBox('Delete this e-invoice draft? The RAB invoice is not changed.', 'Delete', true))) return openDoc(id); await DB.remove('einvDoc', doc._rec); toast('Draft deleted', 'success'); Modal.close(); Bus.emit && Bus.emit('einv'); } }] : []),
      ...(draft && rab ? [{ label: '↻ Rebuild from RAB', cls: 'ghost', onClick: async () => { const r = await fromRab(rab, doc); openDoc(r.doc.id, '↻ Lines rebuilt from RAB invoice ' + esc(rab.Transection_Nr) + '.'); } }] : []),
      { label: '⬇ XML', cls: 'ghost', onClick: () => download((doc.number || 'draft') + '.xml', xmlOf(doc)) },
      ...(!draft && doc.direction === 'out' ? [{ label: '🔄 Status', cls: 'secondary', onClick: async () => { const ch = await refreshStatus(doc); openDoc(id, ch ? '' : 'No change from the ASP yet.'); } }] : []),
      ...(doc.direction === 'out' && doc.doc_type === 'invoice' && ['delivered', 'reported'].includes(doc.status) ? [{ label: '↩ Credit note', cls: 'secondary', onClick: () => creditNote(doc) }] : []),
      { label: 'Close', cls: 'ghost' },
      ...(draft && doc.direction === 'out' ? [{ label: '📤 Send to ASP', cls: 'success', onClick: async () => {
        try { const r = await submit(doc); if (r.errors) { doc.errors = r.errors; return openDoc(id); } toast('📤 ' + r.number + ' sent to the ASP' + (mode() === 'mock' ? ' (test mode)' : ''), 'success'); openDoc(id); if (mode() === 'mock') poll(id); }
        catch (e) { toast(e.message, 'error'); await load(); openDoc(id); } } }] : [])], 'wide');
    $$('[data-close]', body).forEach(a => a.addEventListener('click', () => Modal.close()));
    const b = $('[data-buyer]', body); if (b) b.onclick = e => { e.preventDefault(); editParty('einvCust', custRec(doc.customer_id), () => openDoc(id)); };
  }
  function poll(id) { let n = 0; const t = setInterval(async () => { const d = docs().find(x => String(x.id) === String(id)); if (!d || ++n > 8 || ['reported', 'rejected'].includes(d.status)) return clearInterval(t); if (await refreshStatus(d, true) && $('#modalBg.open') && ($('#modalTitle').textContent || '').includes(d.number)) openDoc(id); }, 2500); }
  async function creditNote(orig) {
    const reason = prompt('Credit note reason code (e.g. VD = volume discount, or as your ASP lists):', ''); if (reason === null) return;
    const doc = { direction: 'out', doc_type: 'credit_note', number: '', uuid: '', issue_date: today(), due_date: '', currency: orig.currency, customer_id: orig.customer_id, customer_name: orig.customer_name, transaction_flags: orig.transaction_flags || '00000000', preceding_number: orig.number, credit_reason: reason.trim(), notes: 'Credit note for ' + orig.number, status: 'draft', lines: orig.lines.map(l => Object.assign({}, l)), history: [] };
    const f = Object.assign(E.docToFields(doc), { RabTransId: orig.rab_id || null, RabTransNr: orig.rab_nr || '', History: hist(doc, 'Credit note drafted for ' + orig.number) });
    const saved = await DB.save('einvDoc', f); openDoc((saved || {})._id, 'Credit note draft — all lines copied from ' + esc(orig.number) + '. Remove or reduce lines you are not crediting in the XML before sending, or send as is for a full credit.');
  }

  /* ---------------- party form (seller profile / buyer) ---------------- */
  function editParty(k, rec, after) {
    const L = LISTS[k], r = Object.assign({ Country: 'AE', LegalIdType: 'TL' }, rec || {});
    const F2 = (n, extra = '') => { const d = L.fields.find(f => f.n === n); return `<div class="form-group"><label>${esc(d.l)}</label><input data-ep="${n}" value="${esc(r[n] ?? '')}" ${extra}></div>`; };
    const emi = `<div class="form-group"><label>Emirate</label><select data-ep="Emirate"><option value=""></option>${Object.entries(C.EMIRATES).map(([c, n]) => `<option value="${c}"${r.Emirate === c ? ' selected' : ''}>${c} · ${esc(n)}</option>`).join('')}</select></div>`;
    const lt = `<div class="form-group"><label>Legal ID type</label><select data-ep="LegalIdType">${Object.entries(C.LEGAL_ID_TYPES).map(([c, n]) => `<option value="${c}"${r.LegalIdType === c ? ' selected' : ''}>${c} · ${esc(n)}</option>`).join('')}</select></div>`;
    const seller = k === 'einvCo';
    const body = Modal.open(seller ? 'Company profile (seller)' : 'E-invoice buyer — ' + (r.Name || 'new'), `<div class="grid three">${F2('Name')}${F2('NameAr', 'dir="rtl"')}${F2('TRN', 'inputmode="numeric" maxlength="15" placeholder="1xxxxxxxxxxxx03"')}
      ${seller ? F2('TIN', 'inputmode="numeric" maxlength="10" placeholder="1xxxxxxxxx"') : F2('EndpointId', 'placeholder="buyer TIN, or 9900000098 if the buyer is not in scope"')}${lt}${F2('LegalId')}${F2('AuthorityName', 'placeholder="e.g. DED Dubai"')}${F2('AddressLine')}${F2('City')}${emi}${F2('Country')}${F2('Email')}
      ${seller ? F2('Phone') + F2('IBAN') + F2('InvoicePrefix', 'placeholder="INV"') + F2('CreditPrefix', 'placeholder="CN"') : ''}</div>
      ${seller ? '' : '<div class="muted">The Peppol ID is the buyer\'s 10-digit TIN (the first 10 digits of their TRN), or 9900000098 for a buyer not in e-invoicing scope (e.g. a person).</div>'}`, [
      { label: 'Cancel', cls: 'ghost', onClick: () => { Modal.close(); after && after(); } },
      { label: '💾 Save', cls: 'success', onClick: async () => { const o = Object.assign({}, rec || {}); $$('[data-ep]', body).forEach(i => o[i.dataset.ep] = i.value.trim()); if (!o.Name) return toast('Enter the registered name.', 'warn');
        if (o.TRN && !E.TRN_RE.test(o.TRN)) return toast('TRN must be 15 digits, start with 1 and end with 03.', 'warn');
        if (!seller && !o.EndpointId && E.TRN_RE.test(o.TRN || '')) o.EndpointId = o.TRN.slice(0, 10);
        try { await DB.save(k, o); toast('Saved ✔', 'success'); Modal.close(); after && after(); } catch (e) { toast(e.message, 'error'); } } }], 'wide');
  }

  /* ---------------- pages ---------------- */
  const SEC = 'E-Invoicing';
  const notReady = (v, errs) => { v.insertAdjacentHTML('afterbegin', `<div class="status-msg warn" style="margin-bottom:12px">⚠ The e-invoice lists are not ready: ${esc(errs.join(' · '))}. ${Auth.isAdmin() ? 'Open <a href="#settings">Settings → SharePoint lists</a> and build the <b>EInv_*</b> lists.' : 'Ask the administrator to build them.'}</div>`); };

  page('einv', SEC, '🧾', 'E-Invoices', 'UAE tax invoices & credit notes (PINT AE) — drafts, sent to the ASP, reported to the FTA', async (v, param) => {
    const errs = await load(true); await DB.all('trans').catch(() => { });
    v.innerHTML = `<div class="card"><div class="toolbar"><input type="search" placeholder="Search number, customer, RAB nr…" data-q><select data-st><option value="">Status: all</option>${C.STATUS.map(s => `<option value="${s}">${esc(C.STATUS_LABEL[s])}</option>`).join('')}</select>
      <span class="spacer" style="flex:1"></span><span class="muted" data-n></span><span class="ei-pill" style="--c:${mode() === 'gateway' ? '#15803d' : '#b45309'}">${mode() === 'gateway' ? 'ASP gateway' : 'Test mode (mock ASP)'}</span>
      <button class="secondary small" data-ref>🔄 Refresh statuses</button><button class="small" data-from>＋ From RAB invoice…</button></div><div data-g></div></div>`;
    if (errs.length) notReady(v, errs);
    let grid; const rows = () => { const q = norm($('[data-q]', v).value), st = $('[data-st]', v).value; return docs().filter(d => d.direction === 'out' && (!st || d.status === st) && (!q || norm([d.number, d.customer_name, d.rab_nr, d.asp_ref].join(' ')).includes(q))); };
    const draw = () => { const r = rows(); $('[data-n]', v).textContent = r.length + ' documents'; const cols = [{ f: 'number', l: 'Number', get: d => d.number || '(draft)' }, { f: 'issue_date', l: 'Date', t: 'd' }, { l: 'Type', get: d => d.doc_type === 'credit_note' ? 'Credit note' : 'Invoice' }, { f: 'customer_name', l: 'Customer' }, { f: 'subtotal', l: 'Net', t: 'c', sum: 1 }, { f: 'vat_total', l: 'VAT', t: 'c', sum: 1 }, { f: 'total', l: 'Total', t: 'c', sum: 1 }, { l: 'Status', html: d => pill(d.status) }, { f: 'rab_nr', l: 'RAB invoice' }];
      if (!grid) grid = makeGrid($('[data-g]', v), { cols, rows: r, onRow: d => openDoc(d.id), sortBy: 'issue_date', desc: true }); else grid.redraw(r); };
    $('[data-q]', v).oninput = draw; $('[data-st]', v).onchange = draw;
    $('[data-ref]', v).onclick = async () => { let n = 0; for (const d of docs().filter(d => d.direction === 'out' && d.asp_ref && !['reported', 'rejected'].includes(d.status))) if (await refreshStatus(d, true)) n++; toast(n ? n + ' status update(s)' : 'No changes', n ? 'success' : ''); draw(); };
    $('[data-from]', v).onclick = () => { const used = new Set(docs().map(d => d.rab_id)); const inv = DB.peek('trans').filter(t => num(t.Transection_Type) === 1 && !used.has(num(t.OUTSR_ID))).sort((a, b) => String(b.Transection_Date).localeCompare(String(a.Transection_Date))).slice(0, 300);
      const b = Modal.open('Make an e-invoice from a RAB invoice', `<div class="muted" style="margin-bottom:8px">Service invoices without an e-invoice yet (newest first).</div><input type="search" data-fq placeholder="Search…" style="margin-bottom:8px"><div class="tbl-wrap" style="max-height:55vh"><table class="dt"><thead><tr><th>Date</th><th>RAB nr</th><th>Client</th><th class="num">Amount</th></tr></thead><tbody>${inv.map(t => `<tr data-t="${t.OUTSR_ID}" style="cursor:pointer"><td>${fdate(t.Transection_Date)}</td><td>${esc(t.Transection_Nr)}</td><td>${esc(t.Company_Name)}</td><td class="num">${n2(t.Transection_Amount)}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">All service invoices already have an e-invoice.</td></tr>'}</tbody></table></div>`, [{ label: 'Close', cls: 'ghost' }], 'wide');
      $('[data-fq]', b).oninput = e => { const q = norm(e.target.value); $$('tr[data-t]', b).forEach(r => r.style.display = norm(r.textContent).includes(q) ? '' : 'none'); };
      $$('tr[data-t]', b).forEach(r => r.onclick = () => startFromRab(num(r.dataset.t), draw)); };
    draw(); if (param) openDoc(param);
    const tm = setInterval(async () => { if (!v.isConnected || Nav.cur.id !== 'einv') return clearInterval(tm); let ch = false; for (const d of docs().filter(d => String(d.asp_ref).startsWith('TEST-') && !['reported', 'rejected'].includes(d.status))) ch = (await refreshStatus(d, true)) || ch; if (ch) draw(); }, 4000);
  }, 'E-invoicing (UAE PINT AE) — from NFPC ORBIT');

  async function startFromRab(id, after) {
    await load(); const h = DB.peek('trans').find(t => num(t.OUTSR_ID) === num(id)); if (!h) return toast('RAB invoice not found.', 'warn');
    if (num(h.Transection_Type) !== 1) return toast('Only service invoices become e-invoices.', 'warn');
    const ex = docs().find(d => d.rab_id === num(id) && d.doc_type === 'invoice'); if (ex) return openDoc(ex.id);
    if (!coRec()) { toast('Fill in the company profile (seller) first — E-Invoice settings.', 'warn'); return go('einvset'); }
    try { const r = await fromRab(h); after && after(); openDoc(r.doc.id, r.buyerCreated ? `🧾 Draft created from RAB invoice <b>${esc(h.Transection_Nr)}</b>. The buyer <b>${esc(h.Company_Name)}</b> was added from the customer card — complete the TRN, emirate, legal ID and Peppol ID with <b>edit</b> under Buyer.` : `🧾 Draft created from RAB invoice <b>${esc(h.Transection_Nr)}</b>.`); }
    catch (e) { toast(e.message, 'error'); }
  }

  page('einvin', SEC, '📥', 'Received E-Invoices', 'Invoices your suppliers sent you over Peppol (input VAT)', async v => {
    const errs = await load(true);
    v.innerHTML = `<div class="card"><div class="toolbar"><input type="search" placeholder="Search…" data-q><span class="spacer" style="flex:1"></span>${mode() === 'gateway' ? '<button class="secondary small" data-fetch>⇣ Fetch from the ASP</button>' : ''}<label class="ghost small" style="cursor:pointer;border:1px solid var(--border);border-radius:8px;padding:6px 10px">⬆ Import XML<input type="file" accept=".xml" multiple hidden data-imp></label></div><div data-g></div></div>`;
    if (errs.length) notReady(v, errs);
    let grid; const draw = () => { const q = norm($('[data-q]', v).value), r = docs().filter(d => d.direction === 'in' && (!q || norm([d.number, d.customer_name].join(' ')).includes(q)));
      const cols = [{ f: 'number', l: 'Number' }, { f: 'issue_date', l: 'Date', t: 'd' }, { f: 'customer_name', l: 'Supplier' }, { f: 'subtotal', l: 'Net', t: 'c', sum: 1 }, { f: 'vat_total', l: 'Input VAT', t: 'c', sum: 1 }, { f: 'total', l: 'Total', t: 'c', sum: 1 }, { l: 'Type', get: d => d.doc_type === 'credit_note' ? 'Credit note' : 'Invoice' }];
      if (!grid) grid = makeGrid($('[data-g]', v), { cols, rows: r, onRow: d => openDoc(d.id), sortBy: 'issue_date', desc: true }); else grid.redraw(r); };
    $('[data-q]', v).oninput = draw;
    $('[data-imp]', v).onchange = async e => { let n = 0; for (const f of e.target.files) { try { await importReceived(await f.text(), ''); n++; } catch (x) { toast(f.name + ': ' + x.message, 'error'); } } if (n) toast('📥 ' + n + ' invoice(s) imported', 'success'); e.target.value = ''; draw(); };
    const fb = $('[data-fetch]', v); if (fb) fb.onclick = async () => { try { const items = await gw('GET', '/v1/inbox'); let n = 0; for (const it of items || []) { await importReceived(it.xml, it.asp_ref); await gw('POST', '/v1/inbox/' + it.id + '/ack'); n++; } toast(n ? '📥 ' + n + ' invoice(s) received' : 'No new invoices', n ? 'success' : ''); draw(); } catch (e) { toast(e.message, 'error'); } };
    draw();
  }, 'E-invoicing — received invoices');

  /* parse a received PINT AE / UBL invoice (as ORBIT) */
  const NS = { cbc: 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2', cac: 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2' };
  function parseUbl(xml) {
    const dom = new DOMParser().parseFromString(xml, 'application/xml'); if (dom.getElementsByTagName('parsererror').length) throw new Error('The file is not valid XML');
    const root = dom.documentElement, kids = (el, ns, n) => [...el.childNodes].filter(c => c.nodeType === 1 && c.namespaceURI === NS[ns] && c.localName === n);
    const one = (el, path) => { let cur = [el]; for (const p of path.split('/')) { const [ns, n] = p.split(':'); cur = cur.flatMap(c => kids(c, ns, n)); if (!cur.length) return ''; } return cur[0].textContent.trim(); };
    const pty = tag => { const p = kids(root, 'cac', tag)[0], pp = p && kids(p, 'cac', 'Party')[0]; if (!pp) return {}; return { name: one(pp, 'cac:PartyLegalEntity/cbc:RegistrationName'), trn: one(pp, 'cac:PartyTaxScheme/cbc:CompanyID'), tin: one(pp, 'cbc:EndpointID'), endpoint_id: one(pp, 'cbc:EndpointID'), city: one(pp, 'cac:PostalAddress/cbc:CityName'), emirate: one(pp, 'cac:PostalAddress/cbc:CountrySubentity'), address_line: one(pp, 'cac:PostalAddress/cbc:StreetName'), country: one(pp, 'cac:PostalAddress/cac:Country/cbc:IdentificationCode') || 'AE' }; };
    const cn = root.localName === 'CreditNote', LN = cn ? 'CreditNoteLine' : 'InvoiceLine', QN = cn ? 'CreditedQuantity' : 'InvoicedQuantity';
    const lines = kids(root, 'cac', LN).map(l => { const it = kids(l, 'cac', 'Item')[0], ctc = it && kids(it, 'cac', 'ClassifiedTaxCategory')[0];
      return { description: it ? (one(it, 'cbc:Description') || one(it, 'cbc:Name')) : '', quantity: num(one(l, 'cbc:' + QN)), unit_price: num(one(l, 'cac:Price/cbc:PriceAmount')), vat_category: ctc ? one(ctc, 'cbc:ID') : 'S', class_code: it ? one(it, 'cac:CommodityClassification/cbc:ItemClassificationCode') : '', kind: 'G' }; });
    const t = E.totals(lines);
    return { doc_type: cn ? 'credit_note' : 'invoice', number: one(root, 'cbc:ID'), uuid: one(root, 'cbc:UUID'), issue_date: one(root, 'cbc:IssueDate'), due_date: one(root, 'cbc:DueDate'), currency: one(root, 'cbc:DocumentCurrencyCode') || 'AED', seller: pty('AccountingSupplierParty'), buyer: pty('AccountingCustomerParty'), lines, subtotal: t.subtotal, vat_total: t.vat_total, total: t.total };
  }
  async function importReceived(xml, ref) {
    const p = parseUbl(xml); if (docs().some(d => d.direction === 'in' && d.uuid && d.uuid === p.uuid)) throw new Error('already imported');
    return DB.save('einvDoc', { Direction: 'in', DocType: p.doc_type, DocNumber: p.number, DocUUID: p.uuid, IssueDate: p.issue_date, DueDate: p.due_date, Currency: p.currency, CustomerName: p.seller.name, Seller: JSON.stringify(p.seller), Buyer: JSON.stringify(p.buyer), LinesJson: JSON.stringify(p.lines), Subtotal: p.subtotal, VatTotal: p.vat_total, Total: p.total, Status: 'delivered', AspRef: ref || '', Xml: xml.length <= E.XML_MAX ? xml : '', History: JSON.stringify([{ at: iso(), by: me(), text: ref ? 'Received from the supplier through the ASP' : 'Imported from an XML file' }]) });
  }

  page('einvcust', SEC, '🏢', 'E-Invoice Customers', 'Buyers with their TRN, emirate, legal ID and Peppol ID', async v => {
    const errs = await load(true);
    v.innerHTML = `<div class="card"><div class="toolbar"><input type="search" placeholder="Search…" data-q><span class="spacer" style="flex:1"></span><span class="muted" data-n></span><button class="secondary small" data-sync title="Add every RAB customer that has invoices but no e-invoice buyer yet">⟲ Add from RAB customers</button><button class="small" data-new>＋ New buyer</button></div><div data-g></div></div>`;
    if (errs.length) notReady(v, errs);
    let grid; const draw = () => { const q = norm($('[data-q]', v).value), r = DB.peek('einvCust').filter(c => !q || norm([c.Name, c.TRN, c.City].join(' ')).includes(q)); $('[data-n]', v).textContent = r.length + ' buyers';
      const ok = c => { const P = E.partyFromRow(lc(c)), e = []; const chk = E.validate({ seller: { name: 'x', address_line: 'x', city: 'x', emirate: 'DXB', tin: '1000000000', trn: '100000000000003', legal_id: 'x', iban: 'x' }, buyer: P, number: 'x', uuid: 'x', issue_date: '2026-01-01', due_date: '2026-01-01', lines: [{ description: 'x', quantity: 1, unit_price: 1, vat_category: 'S', kind: 'S', class_code: '0000' }] }); return chk.errors.filter(x => /^buyer/.test(x.field || '')).map(x => x.message); };
      const cols = [{ f: 'Name', l: 'Name' }, { f: 'TRN', l: 'TRN' }, { f: 'EndpointId', l: 'Peppol ID' }, { f: 'City', l: 'City' }, { f: 'Emirate', l: 'Emirate' }, { l: 'Ready', html: c => { const m = ok(c); return m.length ? `<span class="badge warn" title="${esc(m.join('\n'))}">${m.length} to complete</span>` : '<span class="badge ok">Ready</span>'; } }];
      if (!grid) grid = makeGrid($('[data-g]', v), { cols, rows: r, onRow: c => editParty('einvCust', c, () => { draw(); }), sortBy: 'Name', desc: false }); else grid.redraw(r); };
    $('[data-q]', v).oninput = draw; $('[data-new]', v).onclick = () => editParty('einvCust', null, draw);
    $('[data-sync]', v).onclick = async () => { await DB.all('trans'); const names = uniq(DB.peek('trans').filter(t => num(t.Transection_Type) === 1).map(t => t.Company_Name).filter(Boolean)); let n = 0; for (const nm of names) { if ((await ensureBuyer(nm)).created) n++; } toast(n ? n + ' buyer(s) added — complete their TRN, emirate and legal ID' : 'All RAB customers are already buyers', n ? 'success' : ''); draw(); };
    draw();
  }, 'E-invoicing — buyers');

  page('einvvat', SEC, '📊', 'VAT Summary', 'Output VAT on sent e-invoices vs input VAT on received e-invoices, by month', async v => {
    const errs = await load(true); const M = new Map(), add = (k, f, x) => { const o = M.get(k) || { m: k, outNet: 0, outVat: 0, inNet: 0, inVat: 0, n: 0 }; o[f + 'Net'] += x.net; o[f + 'Vat'] += x.vat; o.n++; M.set(k, o); };
    docs().filter(d => d.direction === 'in' || ['submitted', 'validated', 'delivered', 'reported'].includes(d.status)).forEach(d => { const s = d.doc_type === 'credit_note' ? -1 : 1; add(String(d.issue_date).slice(0, 7), d.direction === 'in' ? 'in' : 'out', { net: s * d.subtotal, vat: s * d.vat_total }); });
    const rows = [...M.values()].sort((a, b) => b.m.localeCompare(a.m)).map(o => Object.assign(o, { due: E.r2(o.outVat - o.inVat) }));
    v.innerHTML = `<div class="card"><div class="card-desc">Sent e-invoices (not drafts or rejected) minus received e-invoices; credit notes count negative. A guide for your VAT return — your accountant files the return in EmaraTax.</div><div data-g></div></div>`;
    if (errs.length) notReady(v, errs);
    makeGrid($('[data-g]', v), { cols: [{ f: 'm', l: 'Month' }, { f: 'outNet', l: 'Sales (net)', t: 'c', sum: 1 }, { f: 'outVat', l: 'Output VAT', t: 'c', sum: 1 }, { f: 'inNet', l: 'Purchases (net)', t: 'c', sum: 1 }, { f: 'inVat', l: 'Input VAT', t: 'c', sum: 1 }, { f: 'due', l: 'VAT due', t: 'c', sum: 1 }, { f: 'n', l: 'Documents', t: 'n' }], rows, sortBy: 'm', desc: true });
  }, 'E-invoicing — VAT summary');

  page('einvset', SEC, '⚙️', 'E-Invoice Settings', 'Company profile (seller), ASP connection, numbering, how RAB invoices become e-invoices', async v => {
    const errs = await load(true); const co = coRec() || {}, s = rabSet(), adm = Auth.isAdmin();
    const sel = (id, opts, val) => `<select id="${id}" data-nosearch>${opts.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    const P = coRec() ? E.partyFromRow(lc(co)) : null;
    v.innerHTML = `
    <div class="card"><div class="card-header"><div class="card-title">🏢 Company profile (seller)</div><div class="btn-row"><button class="small" id="esCo" ${adm ? '' : 'disabled'}>✎ ${coRec() ? 'Edit' : 'Fill in'}</button></div></div>
      ${P ? `<div class="grid three"><div><div class="muted">Registered name</div><b>${esc(P.name)}</b> ${P.name_ar ? '<span dir="rtl">· ' + esc(P.name_ar) + '</span>' : ''}</div><div><div class="muted">TRN · TIN</div><b class="ei-mono">${esc(P.trn || '—')} · ${esc(P.tin || '—')}</b></div><div><div class="muted">Legal ID</div><b>${esc((P.legal_id_type || '') + ' ' + (P.legal_id || '—'))}</b></div><div><div class="muted">Address</div><b>${esc([P.address_line, P.city, P.emirate].filter(Boolean).join(', ') || '—')}</b></div><div><div class="muted">IBAN</div><b class="ei-mono">${esc(P.iban || '—')}</b></div><div><div class="muted">Numbering</div><b class="ei-mono">${esc(co.InvoicePrefix || 'INV')}-${new Date().getFullYear()}-00001 · ${esc(co.CreditPrefix || 'CN')}-…</b></div></div>` : '<div class="muted">Not filled in yet — e-invoices cannot be sent until the seller (your company) is complete.</div>'}</div>
    <div class="card"><div class="card-header"><div class="card-title">📡 Accredited Service Provider (ASP)</div></div>
      <div class="grid three"><div class="form-group"><label>Mode</label>${sel('esMode', [['mock', 'Test mode — mock ASP, nothing leaves RAB'], ['gateway', 'Live — through the ORBIT ASP gateway']], co.AspMode === 'gateway' ? 'gateway' : 'mock')}</div>
        <div class="form-group" style="grid-column:span 2"><label>ASP gateway address <span class="hint">(the same gateway as ORBIT ERP; it signs in with the user's Microsoft account)</span></label><input id="esGw" value="${esc(co.GatewayUrl || '')}" placeholder="https://…/einvoice"></div></div>
      <div class="muted">Test mode walks each invoice through Sent → Validated → Delivered → Reported in a few seconds, to try everything safely. Put <code>FORCE_REJECT</code> in a document's notes to see a rejection.</div></div>
    <div class="card"><div class="card-header"><div class="card-title">🔁 RAB invoice → e-invoice</div></div>
      <div class="grid three"><div class="form-group"><label>Service charges</label>${sel('esCh', [['incl', '5% VAT is included in the RAB price'], ['add', '5% VAT is added on top of the RAB price'], ['none', 'Not VAT registered — no VAT (category O)']], s.chargesVat)}</div>
        <div class="form-group"><label>Government fees (paid for the customer)</label>${sel('esFee', Object.entries(C.VAT).map(([k, x]) => [k, k + ' · ' + x.label]), s.feesCat)}</div>
        <div class="form-group"><label>Due date when the customer has no payment terms</label><input id="esDue" type="number" min="0" value="${esc(s.dueDays)}"> <span class="hint">days after the invoice date</span></div>
        <div class="form-group"><label>SAC code for service charges <span class="hint">(default; per service below)</span></label><input id="esSac" class="ei-mono" value="${esc(s.sacCharges)}" placeholder="digits"></div>
        <div class="form-group"><label>SAC code for government fees</label><input id="esSacF" class="ei-mono" value="${esc(s.sacFees)}" placeholder="digits"></div></div>
      <div class="muted">Government fees normally pass through as disbursements (O · not subject to VAT); confirm the VAT treatment and the SAC codes with your tax adviser or ASP. Every service line becomes one or two e-invoice lines: the government fee and the service charge.</div>
      <div class="btn-row" style="margin-top:10px"><button class="success" id="esSave" ${adm ? '' : 'disabled'}>💾 Save</button><button class="ghost" id="esProd">📋 SAC code / VAT per service…</button></div></div>`;
    if (errs.length) notReady(v, errs);
    $('#esCo', v).onclick = () => editParty('einvCo', coRec(), () => route());
    $('#esSave', v).onclick = async () => { try { await saveRabSet({ chargesVat: $('#esCh', v).value, feesCat: $('#esFee', v).value, sacCharges: $('#esSac', v).value.trim(), sacFees: $('#esSacF', v).value.trim(), dueDays: num($('#esDue', v).value) });
      const r = coRec(); if (r) await DB.save('einvCo', Object.assign({}, r, { AspMode: $('#esMode', v).value, GatewayUrl: $('#esGw', v).value.trim() })); else if ($('#esMode', v).value === 'gateway') toast('Fill in the company profile too.', 'warn');
      toast('Saved ✔', 'success'); route(); } catch (e) { toast(e.message, 'error'); } };
    $('#esProd', v).onclick = async () => { await DB.all('svcLines'); const P2 = new Map(DB.peek('einvProd').map(p => [norm(p.Name), p])); const types = uniq(DB.peek('svcLines').map(l => String(l.Type_Of_Transection || '').trim()).filter(Boolean)).sort();
      const b = Modal.open('SAC code & VAT category per service', `<div class="muted" style="margin-bottom:8px">Blank = the defaults above. Saved in EInv_Products (shared with ORBIT).</div><div class="tbl-wrap" style="max-height:60vh"><table class="dt"><thead><tr><th>Service (Type of transaction)</th><th>SAC code</th><th>VAT category of the charge</th></tr></thead><tbody>${types.map((t, i) => { const p = P2.get(norm(t)) || {}; return `<tr data-i="${i}"><td>${esc(t)}</td><td><input class="ei-mono" data-sac value="${esc(p.ClassCode || '')}" style="width:120px"></td><td><select data-cat><option value="">default</option>${Object.entries(C.VAT).map(([k, x]) => `<option value="${k}"${p.VatCategory === k ? ' selected' : ''}>${k} · ${esc(x.label)}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table></div>`, [{ label: 'Cancel', cls: 'ghost' }, { label: '💾 Save', cls: 'success', onClick: async () => {
        let n = 0; for (const tr of $$('tr[data-i]', b)) { const t = types[+tr.dataset.i], p = P2.get(norm(t)), sac = $('[data-sac]', tr).value.trim(), cat = $('[data-cat]', tr).value; if ((p ? p.ClassCode || '' : '') === sac && (p ? p.VatCategory || '' : '') === cat) continue; await DB.save('einvProd', Object.assign({}, p || { Name: t, Kind: 'S', UnitCode: 'C62' }, { ClassCode: sac, VatCategory: cat })); n++; }
        toast(n + ' service(s) saved', 'success'); Modal.close(); } }], 'wide'); };
  }, 'E-invoicing — settings');

  /* E-Invoicing group sits before Administration in the side panel */
  { const mine = PAGES.filter(p => p.sec === SEC); mine.forEach(p => PAGES.splice(PAGES.indexOf(p), 1)); let at = PAGES.findIndex(p => p.sec === 'Administration'); if (at < 0) at = PAGES.length; PAGES.splice(at, 0, ...mine); }
  ROLE_PAGES.Admin === '*' || (ROLE_PAGES.Admin += ',einv,einvin,einvcust,einvvat,einvset');

  /* 🧾 E-Invoice button on a saved RAB service invoice */
  new MutationObserver(() => {
    if (!Nav.cur || Nav.cur.id !== 'trans') return; const v = $('#view-trans'), bar = v && $('.btn-row', v), post = bar && $('#tPost', bar);
    if (!post || $('#tEinv', bar) || !Auth.can('einv')) return; const id = Nav.cur.param; if (!id || String(id).startsWith('new')) return;
    const h = DB.peek('trans').find(t => String(t.OUTSR_ID) === String(id)); if (!h || num(h.Transection_Type) !== 1) return;
    const ex = (DB.peek('einvDoc') || []).map(docObj).find(d => d.rab_id === num(id) && d.doc_type === 'invoice');
    const b = document.createElement('button'); b.id = 'tEinv'; b.className = 'secondary small keep'; b.title = 'UAE e-invoice (PINT AE) for this invoice';
    b.innerHTML = ex ? `🧾 E-Invoice <span class="ei-pill" style="--c:${COL[ex.status]};padding:0 7px;font-size:10.5px">${esc(C.STATUS_LABEL[ex.status])}</span>` : '🧾 E-Invoice';
    b.onclick = () => { if (v.dataset.dirty) return toast('Save the invoice first.', 'warn'); startFromRab(id); };
    post.insertAdjacentElement('afterend', b);
  }).observe(document.body, { childList: true, subtree: true });
  if (window.PAGEHELP) Object.assign(PAGEHELP.G, {
    einv: { what: 'UAE e-invoices (PINT AE): drafts made from RAB invoices, sent to the ASP, delivered over Peppol and reported to the FTA.', steps: ['On a saved service invoice press 🧾 E-Invoice (or ＋ From RAB invoice here).', 'Complete anything listed under “Fix these before sending” — usually the buyer\'s TRN, emirate, legal ID and the SAC codes.', 'Press 📤 Send to ASP. The status moves Sent → Validated → Delivered → Reported.', 'For a correction after delivery, open it and press ↩ Credit note.'], reads: ['EInv_Documents', 'EInv_Customers', 'EInv_Company', 'OutSources_Manpower_tbl', 'OutsourceDeliveredInvoices_tbl'], writes: ['EInv_Documents', 'EInv_Counters', 'EInv_Customers'], affects: ['VAT Summary; the 🧾 E-Invoice status on the RAB invoice.'], tips: ['Start in Test mode (E-Invoice Settings) — nothing leaves RAB until you switch to the live ASP gateway.'] },
    einvset: { what: 'Your company as the seller, the ASP connection and how RAB invoices become e-invoices.', steps: ['Fill in the company profile: name, TRN, TIN, trade licence, address, emirate, IBAN.', 'Choose how VAT applies to service charges and government fees.', 'Enter the SAC codes (default and per service).', 'Keep Test mode until your ASP gives you the live gateway.'], writes: ['EInv_Company', 'EInv_Products', 'RAB_SystemSettings'] },
    einvcust: { what: 'Buyers as the e-invoice needs them (TRN, emirate, legal ID, Peppol ID).', steps: ['⟲ Add from RAB customers creates a buyer for every invoiced client.', 'Open each one marked “to complete” and fill in the missing details.'], writes: ['EInv_Customers'] },
    einvin: { what: 'Supplier e-invoices received over Peppol.', steps: ['Live gateway: ⇣ Fetch from the ASP. Otherwise ⬆ Import XML.'], writes: ['EInv_Documents'] },
    einvvat: { what: 'Output VAT minus input VAT per month from the e-invoices.', reads: ['EInv_Documents'] }
  });
  window.RABEINV = { load, docs, openDoc, startFromRab, fromRab, submit, refreshStatus, parseUbl };
})();
