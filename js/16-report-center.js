/* =====================================================================
   📑 REPORT CENTER + REPORT VIEWER
   RV (viewer): every document printDoc() makes opens here instead of a pop-up — on the Reports page inside the
   page, everywhere else (Invoice / Voucher / SOA buttons, AI reports …) full screen. Toolbar on every document:
     🖨 Print · ⬇ PDF · ⬇ Excel · 📧 E-mail (Outlook / Microsoft 365, PDF + Excel attached) · 🟢 WhatsApp · 📤 Share · ⧉ Copy
   · PDF is made in the browser (html2pdf, loaded on first use), A4, page numbers in the footer
   · Excel is read from the document itself: title, header details and every table (numbers stay numbers)
   · E-mail is sent from the user's own mailbox through Microsoft Graph (permission Mail.Send, asked the first time);
     without Microsoft 365 (demo) the files are downloaded and the user's mail app opens
   Report Center (page 'reports'): catalog on the left (search, ★ favourites, recent), parameters with quick periods,
   ▶ Run → the report opens in the viewer under the parameters. Parameters are remembered per report.
   ===================================================================== */
const RV = (() => {
  const H2P = 'https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.2/dist/html2pdf.bundle.min.js';
  const css = document.createElement('style'); css.textContent = `
.rv-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.rv-bar button{white-space:nowrap}.rv-bar .sep{width:1px;height:24px;background:var(--border);margin:0 4px}
.rv-bar .rv-z{width:auto;padding:4px 8px;font-size:12.5px;height:32px}
.rv-stage{background:repeating-linear-gradient(45deg,var(--gray-100,#f1f5f9),var(--gray-100,#f1f5f9) 10px,var(--gray-50,#f8fafc) 10px,var(--gray-50,#f8fafc) 20px);border:1px solid var(--border);border-radius:12px;padding:18px;overflow:auto;display:flex;justify-content:center}
body.dark .rv-stage{background:#0b1220}
.rv-paper{background:#fff;box-shadow:0 10px 30px rgba(15,23,42,.22),0 0 0 1px rgba(15,23,42,.06);border-radius:3px;width:100%;max-width:900px;transform-origin:top center}
.rv-paper.land{max-width:1250px}.rv-paper iframe{display:block;width:100%;border:0;height:600px;background:#fff}
#rvOv{position:fixed;inset:0;z-index:850;background:rgba(15,23,42,.55);display:flex;flex-direction:column;animation:fadeIn .15s}
#rvOv .rv-h{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 16px;background:linear-gradient(120deg,var(--acc-1,#1f2321),var(--acc-2,#0e7a3a));color:#fff;border-bottom:3px solid #c9a227}
#rvOv .rv-h b{font-size:16px}#rvOv .rv-h small{opacity:.8;display:block;font-size:12px}#rvOv .rv-h .sp{flex:1}
#rvOv .rv-h .rv-bar button:not(.success){background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.35)}#rvOv .rv-h .rv-bar button:not(.success):hover{background:rgba(255,255,255,.26)}
#rvOv .rv-h .rv-x{background:#dc2626!important;border-color:rgba(255,255,255,.85)!important}
#rvOv .rv-stage{flex:1;border-radius:0;border:0}
.rv-busy{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.7);font-weight:600;color:#0b4d27;z-index:3;border-radius:12px}body.dark .rv-busy{background:rgba(15,23,42,.7);color:#e6c65a}`;
  document.head.appendChild(css);
  const fname = sp => String(sp.title + (sp.o && sp.o.no ? ' ' + sp.o.no : '') + ' ' + today()).replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const bar = (big) => `<div class="rv-bar"><button type="button" class="${big ? 'success' : 'success small'}" data-a="print" title="Print (Ctrl+P)">🖨 Print</button><button type="button" class="secondary${big ? '' : ' small'}" data-a="pdf" title="Download as PDF">⬇ PDF</button><button type="button" class="secondary${big ? '' : ' small'}" data-a="xlsx" title="Download as Excel">⬇ Excel</button><span class="sep"></span><button type="button" class="secondary${big ? '' : ' small'}" data-a="mail" title="E-mail with the PDF (and Excel) attached">📧 E-mail</button><button type="button" class="secondary${big ? '' : ' small'}" data-a="wa" title="Send on WhatsApp">🟢 WhatsApp</button><button type="button" class="secondary${big ? '' : ' small'}" data-a="share" title="Share the PDF (Teams, Outlook, WhatsApp… on this device)">📤 Share</button><button type="button" class="ghost${big ? '' : ' small'}" data-a="copy" title="Copy the tables — paste into Excel or an e-mail">⧉ Copy</button><span class="sep"></span><select class="rv-z" data-z title="Zoom"><option value="fit">Fit</option><option value="0.75">75%</option><option value="1">100%</option><option value="1.25">125%</option></select></div>`;

  function mount(host, spec, opt = {}) {
    const o = spec.o || {}, land = !!o.landscape;
    host.innerHTML = (opt.noBar ? '' : bar(false)) + `<div class="rv-stage" style="position:relative;margin-top:${opt.noBar ? 0 : 10}px"><div class="rv-paper${land ? ' land' : ''}"><iframe title="${esc(spec.title)}"></iframe></div></div>`;
    const fr = host.querySelector('iframe'), paper = host.querySelector('.rv-paper'), stage = host.querySelector('.rv-stage');
    fr.srcdoc = docHtml(spec.title, spec.inner, Object.assign({}, o, { embed: true }));
    const ctl = { spec, frame: fr, host, stage, ready: new Promise(r => fr.addEventListener('load', r, { once: true })) };
    const fit = () => { const d = fr.contentDocument; if (!d || !d.body) return; d.body.style.paddingBottom = '70px'; fr.style.height = Math.max(500, d.documentElement.scrollHeight + 4) + 'px'; };
    ctl.ready.then(() => { const d = fr.contentDocument; [...d.images].forEach(i => i.addEventListener('load', fit)); fit(); setTimeout(fit, 400); const st = d.createElement('style'); st.textContent = 'body.pdf .ft,body.pdf .wm,body.pdf .bar{display:none!important}body.pdf{padding:0 4px!important;font-size:11px!important}body.pdf .fspace{height:0!important}body.pdf .mbox{display:block!important;min-width:250px}body.pdf .mbox span{display:inline-block;width:42%;vertical-align:top}body.pdf .mbox b{display:inline-block;width:56%;vertical-align:top}body.pdf th{padding:6px 5px!important;font-size:9px!important}body.pdf td{padding:5px 5px!important}body.pdf td.n{white-space:nowrap}body.pdf table{table-layout:auto}body.pdf .co{font-size:17px!important}'; d.head.appendChild(st); });
    const zs = host.querySelector('[data-z]'); if (zs) zs.onchange = () => { const z = zs.value; paper.style.transform = z === 'fit' ? '' : `scale(${z})`; paper.style.marginBottom = z === 'fit' ? '' : `${(parseFloat(z) - 1) * fr.offsetHeight}px`; };
    host.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && host.contains(b)) act(ctl, b.dataset.a, b); });
    return ctl;
  }
  function open(spec) {
    let ov = document.querySelector('#rvOv'); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'rvOv'; ov.dataset.nohc = '1';
    ov.innerHTML = `<div class="rv-h"><div><b>${esc(spec.title)}${spec.o && spec.o.no ? ' · ' + esc(spec.o.no) : ''}</b><small>Print, save as PDF or Excel, e-mail or share this document</small></div><span class="sp"></span>${bar(false)}<button type="button" class="small rv-x" data-x title="Close (Esc)">✕ Close</button></div><div data-host style="flex:1;display:flex;flex-direction:column;min-height:0"></div>`;
    document.body.appendChild(ov);
    const host = ov.querySelector('[data-host]'), ctl = mount(host, spec, { noBar: true }); ctl.stage.style.margin = '0';
    ov.querySelector('.rv-h').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) act(ctl, b.dataset.a, b); if (e.target.closest('[data-x]')) close(); });
    const zs = ov.querySelector('[data-z]'); zs.onchange = () => { const p = ov.querySelector('.rv-paper'), z = zs.value; p.style.transform = z === 'fit' ? '' : `scale(${z})`; p.style.marginBottom = z === 'fit' ? '' : `${(parseFloat(z) - 1) * ctl.frame.offsetHeight}px`; };
    const esc_ = e => { if (e.key === 'Escape' && !document.querySelector('#modalBg.open')) close(); else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); act(ctl, 'print'); } };
    function close() { ov.remove(); document.removeEventListener('keydown', esc_); }
    document.addEventListener('keydown', esc_); return ctl;
  }
  /* ---------- actions ---------- */
  async function busy(ctl, text, fn) { const b = document.createElement('div'); b.className = 'rv-busy'; b.textContent = text; ctl.stage.appendChild(b); try { return await fn(); } finally { b.remove(); } }
  async function waitImgs(ctl) { await ctl.ready; const d = ctl.frame.contentDocument, t0 = Date.now(); while ([...d.images].some(i => !i.complete) && Date.now() - t0 < 4000) await new Promise(r => setTimeout(r, 120)); }
  async function print(ctl) { await waitImgs(ctl); const w = ctl.frame.contentWindow; w.focus(); w.print(); Activity.add('🖨', 'Printed ' + ctl.spec.title + (ctl.spec.o.no ? ' ' + ctl.spec.o.no : '')); }
  async function pdfBlob(ctl) {
    await waitImgs(ctl); const w = ctl.frame.contentWindow, d = w.document;
    if (!w.html2pdf) await new Promise((res, rej) => { const s = d.createElement('script'); s.src = H2P; s.onload = res; s.onerror = () => rej(new Error('The PDF tool could not be loaded — check the internet connection, or use 🖨 Print → Save as PDF.')); d.head.appendChild(s); });
    const c = company(), o = ctl.spec.o || {}, foot = (c.CompanyFullName || '') + '  ·  ' + ctl.spec.title + (o.no ? ' ' + o.no : '') + '  ·  printed ' + fdt(nowIso()) + ' by ' + me();
    d.body.classList.add('pdf');
    try {
      /* the options are made inside the document's frame: html2pdf checks arrays with instanceof, which fails across frames */
      const opt = w.JSON.parse(JSON.stringify({ margin: [8, 8, 13, 8], image: { type: 'jpeg', quality: 0.93 }, html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false }, jsPDF: { unit: 'mm', format: 'a4', orientation: o.landscape ? 'landscape' : 'portrait' }, pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.box', '.tot', '.sig', '.words', '.mbox'] } }));
      return await w.html2pdf().set(opt)
        .from(d.querySelector('table.page') || d.body).toPdf().get('pdf').then(pdf => { const n = pdf.internal.getNumberOfPages(), W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight(); for (let i = 1; i <= n; i++) { pdf.setPage(i); pdf.setDrawColor(201, 162, 39); pdf.setLineWidth(0.6); pdf.line(8, H - 10, W - 8, H - 10); pdf.setFontSize(7.5); pdf.setTextColor(90); pdf.text(foot.replace(/[^\x20-\x7E]/g, ''), 8, H - 6); pdf.text('Page ' + i + ' of ' + n, W - 8, H - 6, { align: 'right' }); } }).outputPdf('blob');
    } finally { d.body.classList.remove('pdf'); }
  }
  function workbook(ctl) {
    if (!window.XLSX) throw new Error('The Excel tool is not loaded (offline?).');
    const sp = ctl.spec, o = sp.o || {}, d = ctl.frame.contentDocument, aoa = [[sp.title + (o.no ? ' ' + o.no : '')], [company().CompanyFullName || '']];
    (o.meta || []).forEach(m => { if (m[1] !== undefined && m[1] !== null && m[1] !== '') aoa.push([m[0], m[1]]); });
    d.querySelectorAll('.box > div').forEach(x => { const b = x.querySelector('b'); if (b) aoa.push([b.textContent.trim(), x.textContent.slice(b.textContent.length).trim()]); });
    const numv = (td, t) => { if (!td.classList.contains('n') || !t) return t; const v = parseFloat(t.replace(/[^\d.\-]/g, '')); return isNaN(v) ? t : (/\(|−/.test(t) && v > 0 ? -v : v); };
    let widths = [];
    d.querySelectorAll('table:not(.page)').forEach(tb => { aoa.push([]); tb.querySelectorAll('tr').forEach(tr => { const row = []; tr.querySelectorAll('th,td').forEach(td => { const t = td.textContent.replace(/\s+/g, ' ').trim(); row.push(numv(td, t)); for (let k = 1; k < (td.colSpan || 1); k++) row.push(''); }); row.forEach((v, i) => widths[i] = Math.max(widths[i] || 8, Math.min(48, String(v).length + 2))); aoa.push(row); }); });
    d.querySelectorAll('.tot > div').forEach(x => { const s = x.querySelectorAll('span,b'); if (s.length >= 2) aoa.push([s[0].textContent.trim(), numv({ classList: { contains: () => true } }, s[s.length - 1].textContent.trim())]); });
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = widths.map(w => ({ wch: w })); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, String(sp.title).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31) || 'Report'); return wb;
  }
  const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); };
  const xlsxBlob = ctl => new Blob([XLSX.write(workbook(ctl), { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const b64 = blob => new Promise(r => { const f = new FileReader(); f.onload = () => r(String(f.result).split(',')[1]); f.readAsDataURL(blob); });
  function tablesText(ctl) { const d = ctl.frame.contentDocument; return [ctl.spec.title + (ctl.spec.o.no ? ' ' + ctl.spec.o.no : ''), ...[...d.querySelectorAll('table:not(.page)')].map(t => [...t.querySelectorAll('tr')].map(tr => [...tr.querySelectorAll('th,td')].map(c => c.textContent.replace(/\s+/g, ' ').trim()).join('\t')).join('\n'))].join('\n\n'); }

  async function act(ctl, a, btn) {
    const sp = ctl.spec, name = fname(sp);
    try {
      if (a === 'print') return print(ctl);
      if (a === 'pdf') { const b = await busy(ctl, '⏳ Making the PDF…', () => pdfBlob(ctl)); dl(b, name + '.pdf'); Activity.add('⬇', 'PDF ' + name); return; }
      if (a === 'xlsx') { await ctl.ready; dl(xlsxBlob(ctl), name + '.xlsx'); Activity.add('⬇', 'Excel ' + name); return; }
      if (a === 'copy') { await ctl.ready; await navigator.clipboard.writeText(tablesText(ctl)); return toast('Copied — paste into Excel, Outlook or Teams ✔', 'success'); }
      if (a === 'mail') return mailDialog(ctl, name);
      if (a === 'wa' && window.RMSG) { const o = sp.o || {}; return RMSG.waDialog({ title: name, name: o.mailName || '', phone: o.phone || '', text: shareText(sp), make: async () => ({ name: name + '.pdf', type: 'application/pdf', blob: await busy(ctl, '⏳ Making the PDF…', () => pdfBlob(ctl)) }) }); }
      if (a === 'share' || a === 'wa') {
        const b = await busy(ctl, '⏳ Making the PDF…', () => pdfBlob(ctl)), file = new File([b], name + '.pdf', { type: 'application/pdf' }), text = shareText(sp);
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: name, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        dl(b, name + '.pdf');
        if (a === 'wa') { const ph = String(sp.o.phone || '').replace(/\D/g, '').replace(/^0+/, '').replace(/^(5\d{8})$/, '971$1'); window.open('https://wa.me/' + ph + '?text=' + encodeURIComponent(text + '\n\n(The PDF was downloaded — attach it in WhatsApp.)'), '_blank'); toast('WhatsApp opened — attach the downloaded PDF ' + name + '.pdf', '', 7000); }
        else { try { await navigator.clipboard.writeText(text); } catch (e) { } toast('This browser cannot share files — the PDF was downloaded and a short message copied. Attach it in Teams, Outlook or WhatsApp.', '', 8000); }
        return;
      }
    } catch (e) { toast(e.message, 'error'); }
  }
  const shareText = sp => { const c = company(), m = (sp.o.meta || []).filter(x => x[1] !== '' && x[1] != null).map(x => x[0] + ': ' + x[1]).join('\n'); return `${sp.title}${sp.o.no ? ' ' + sp.o.no : ''} — ${c.CompanyFullName || ''}\n${m}`; };

  /* ---------- e-mail ---------- */
  async function mailToken() {
    const app = await MS.init(), acct = MS.account || app.getAllAccounts()[0], sc = ['https://graph.microsoft.com/Mail.Send']; let r;
    try { r = await app.acquireTokenSilent({ scopes: sc, account: acct }); } catch (e) { r = await app.acquireTokenPopup({ scopes: sc, account: acct }); }
    return r.accessToken;
  }
  function mailDialog(ctl, name) {
    if (window.RMSG) {   /* the shared e-mail window (js/18-messaging.js): Microsoft 365 / Power Automate / Outlook draft / mail app */
      const sp = ctl.spec, c = company(), o = sp.o || {}, sig = RMSG.mailCfg().sig;
      const body = `Dear ${o.mailName || 'Sir / Madam'},\n\nPlease find attached the ${sp.title.toLowerCase()}${o.no ? ' ' + o.no : ''}.\n\n${(o.meta || []).filter(x => x[1] !== '' && x[1] != null).map(x => x[0] + ': ' + x[1]).join('\n')}` + (sig ? '' : `\n\nKind regards,\n${me()}\n${c.CompanyFullName || ''}${c.TelephoneNumber ? '\n' + c.TelephoneNumber : ''}`);
      return RMSG.mailDialog({ title: name, to: o.mailTo || '', subject: `${sp.title}${o.no ? ' ' + o.no : ''} — ${c.CompanyFullName || ''}`, body,
        attach: [{ k: 'pdf', label: 'Attach PDF', on: true, make: async () => ({ name: name + '.pdf', type: 'application/pdf', blob: await busy(ctl, '⏳ Making the PDF…', () => pdfBlob(ctl)) }) },
          { k: 'xl', label: 'Attach Excel', on: false, make: async () => { await ctl.ready; return { name: name + '.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', blob: xlsxBlob(ctl) }; } }] });
    }
    const sp = ctl.spec, c = company(), o = sp.o || {}, live = cfg().mode === 'sp';
    const subj = `${sp.title}${o.no ? ' ' + o.no : ''} — ${c.CompanyFullName || ''}`;
    const body = `Dear ${o.mailName || 'Sir / Madam'},\n\nPlease find attached the ${sp.title.toLowerCase()}${o.no ? ' ' + o.no : ''}.\n\n${(o.meta || []).filter(x => x[1] !== '' && x[1] != null).map(x => x[0] + ': ' + x[1]).join('\n')}\n\nKind regards,\n${me()}\n${c.CompanyFullName || ''}${c.TelephoneNumber ? '\n' + c.TelephoneNumber : ''}`;
    const b = Modal.open('📧 E-mail — ' + esc(name), `<div class="grid two"><div class="form-group span2"><label>To <span class="hint">several: separate with ; or ,</span></label><input id="rmTo" value="${esc(o.mailTo || '')}" placeholder="customer@example.com"></div>
      <div class="form-group span2"><label>Cc</label><input id="rmCc" value="${esc((c.SharedEmailsB || '').split(/[;,]/)[0] || '')}"></div><div class="form-group span2"><label>Subject</label><input id="rmSu" value="${esc(subj)}"></div>
      <div class="form-group span2"><label>Message</label><textarea id="rmBo" rows="9">${esc(body)}</textarea></div>
      <div class="form-group span2" style="display:flex;gap:18px;flex-wrap:wrap"><label style="display:flex;gap:6px;align-items:center;font-weight:500"><input type="checkbox" id="rmPdf" checked> Attach PDF</label><label style="display:flex;gap:6px;align-items:center;font-weight:500"><input type="checkbox" id="rmXl"> Attach Excel</label></div></div>
      <div class="muted">${live ? 'Sent from your own Microsoft 365 mailbox (it is saved in your Sent Items). The first time, Microsoft asks you to allow RAB to send mail.' : 'Demo / not connected to Microsoft 365: the files are downloaded and your mail app opens — attach them there.'}</div>`, [
      { label: 'Cancel', cls: 'ghost' },
      ...(live ? [{ label: '✉ Open in mail app', cls: 'secondary', onClick: () => viaMailto() }] : []),
      { label: live ? '📤 Send' : '✉ Open in mail app', cls: 'success', onClick: () => live ? send() : viaMailto() }], 'wide');
    const val = id => $('#' + id, b).value.trim(), list = s => s.split(/[;,]/).map(x => x.trim()).filter(Boolean);
    async function files() { const f = []; if ($('#rmPdf', b).checked) { const p = await busy(ctl, '⏳ Making the PDF…', () => pdfBlob(ctl)); f.push({ name: name + '.pdf', type: 'application/pdf', blob: p }); } if ($('#rmXl', b).checked) f.push({ name: name + '.xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', blob: xlsxBlob(ctl) }); return f; }
    async function viaMailto() { const to = val('rmTo'), su = val('rmSu'), bo = val('rmBo'); const f = await files(); f.forEach(x => dl(x.blob, x.name)); Modal.close(); location.href = `mailto:${encodeURIComponent(to)}?cc=${encodeURIComponent(val('rmCc'))}&subject=${encodeURIComponent(su)}&body=${encodeURIComponent(bo + (f.length ? '\n\n[Attach: ' + f.map(x => x.name).join(', ') + ']' : ''))}`; }
    async function send() {
      const to = list(val('rmTo')), cc = list(val('rmCc')), bad = to.concat(cc).filter(a => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a));
      if (!to.length) return toast('Enter at least one e-mail address in To.', 'warn'); if (bad.length) return toast('Not a valid e-mail address: ' + bad.join(', '), 'warn');
      const btn = [...document.querySelectorAll('#modalFoot button')].pop(); if (btn) { btn.disabled = true; btn.textContent = '⏳ Sending…'; }
      try {
        const f = await files(), att = await Promise.all(f.map(async x => ({ '@odata.type': '#microsoft.graph.fileAttachment', name: x.name, contentType: x.type, contentBytes: await b64(x.blob) })));
        if (att.reduce((s, x) => s + x.contentBytes.length, 0) > 3.6e6) throw new Error('The attachments are larger than 3 MB — untick Excel, or use “Open in mail app”.');
        const tok = await mailToken(), msg = { message: { subject: val('rmSu'), body: { contentType: 'Text', content: val('rmBo') }, toRecipients: to.map(a => ({ emailAddress: { address: a } })), ccRecipients: cc.map(a => ({ emailAddress: { address: a } })), attachments: att }, saveToSentItems: true };
        const r = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(msg) });
        if (r.status !== 202) { let j = {}; try { j = await r.json(); } catch (e) { } throw new Error(((j.error && j.error.message) || 'HTTP ' + r.status) + (r.status === 403 ? ' — the Rab app registration needs the Microsoft Graph delegated permission Mail.Send (with admin consent).' : '')); }
        Modal.close(); toast('📧 Sent to ' + to.join(', '), 'success'); Activity.add('📧', 'E-mailed ' + name + ' to ' + to.join(', '));
      } catch (e) { toast(e.message, 'error', 12000); if (btn) { btn.disabled = false; btn.textContent = '📤 Send'; } }
    }
  }
  return { open, mount, act, pdfBlob, workbook };
})();
window.RV = RV;

/* ---------------------------------------------------------------- REPORT CENTER (Reports page) */
(function () {
  const ST = () => LS_BASE + '_rc';
  const stGet = () => { try { return JSON.parse(localStorage.getItem(ST()) || '{}') || {}; } catch (e) { return {}; } }, stSet = o => { try { localStorage.setItem(ST(), JSON.stringify(o)); } catch (e) { } };
  /* periods */
  const Y = () => today().slice(0, 4), mStart = d => d.slice(0, 8) + '01', mEnd = d => { const x = new Date(d.slice(0, 7) + '-01T12:00:00'); x.setMonth(x.getMonth() + 1); x.setDate(0); return x.toISOString().slice(0, 10); };
  const qStart = d => { const m = +d.slice(5, 7), q = Math.floor((m - 1) / 3) * 3 + 1; return d.slice(0, 5) + String(q).padStart(2, '0') + '-01'; };
  const PER = { today: ['Today', () => [today(), today()]], month: ['This month', () => [mStart(today()), today()]], last: ['Last month', () => { const d = addDays(mStart(today()), -1); return [mStart(d), mEnd(d)]; }],
    quarter: ['This quarter', () => [qStart(today()), today()]], year: ['This year', () => [Y() + '-01-01', today()]], lastyear: ['Last year', () => [(+Y() - 1) + '-01-01', (+Y() - 1) + '-12-31']], d30: ['Last 30 days', () => [addDays(today(), -30), today()]], all: ['All dates', () => ['', today()]] };
  const status = t => num(t.Transection_Amount) > 0 && num(t.Bal_Trans_Amount) <= 0.001 ? 'Paid' : num(t.Paid_Amount) > 0 ? 'Partly paid' : 'Unpaid';
  const cos = () => uniq(DB.peek('trans').map(t => t.Company_Name).filter(Boolean)).sort().map(v => ({ v, sub: money(sum(DB.peek('trans').filter(t => t.Company_Name === v), 'Bal_Trans_Amount')) + ' open' }));
  const mailOf = co => { const c = DB.peek('cust').find(x => norm(x.CustomerName) === norm(co)); const t = DB.peek('trans').filter(x => x.Company_Name === co && x.Client_Email).pop(); return (c && c.PrimaryContactEmailAddress) || (t && t.Client_Email) || ''; };
  const phoneOf = co => { const t = DB.peek('trans').filter(x => x.Company_Name === co && x.Driver_Contact_Nr).pop(); const c = DB.peek('cust').find(x => norm(x.CustomerName) === norm(co)); return (t && t.Driver_Contact_Nr) || (c && (c.MobilePhone || c.BusinessPhone)) || ''; };
  const table = (rows, cols) => `<table><thead><tr>${cols.map(c => `<th class="${c.n ? 'n' : ''}">${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${cols.map(c => { const v = c.get ? c.get(r) : r[c.f]; return `<td class="${c.n ? 'n' : ''}${c.n && num(v) < 0 ? ' neg' : ''}">${c.m ? money(v) : c.d ? fdate(v) : c.i ? intf(v) : esc(v ?? '')}</td>`; }).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length}" style="text-align:center;color:#888;padding:18px">No records for these parameters</td></tr>`}</tbody>${rows.length ? `<tfoot><tr>${cols.map((c, i) => `<td class="${c.n ? 'n' : ''}">${c.s ? (c.m ? money(sum(rows, r => c.get ? c.get(r) : r[c.f])) : intf(sum(rows, r => c.get ? c.get(r) : r[c.f]))) : i === 0 ? 'Total · ' + rows.length : ''}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
  const perMeta = p => [['Period', (p.from ? fdate(p.from) : 'Start') + ' → ' + fdate(p.to || today())]];
  const sales = p => DB.peek('trans').filter(t => num(t.Transection_Type) === 1 && inPeriod(t, p.from, p.to));

  const R = [
    { id: 'inv', cat: 'Documents', ic: '🧾', t: 'Invoice / Quotation', d: 'Tax invoice or quotation of one transaction — lines, payment, bank details.', acc: 'Rab_Invoice',
      p: [{ k: 'tr', l: 'Invoice or quotation', t: 'combo', req: 1, ph: 'Type the number, client or amount…', opts: () => DB.peek('trans').filter(t => isSalesType(t.TransectionType)).sort((a, b) => num(b.OUTSR_ID) - num(a.OUTSR_ID)).slice(0, 2000).map(t => ({ v: t.Transection_Nr, sub: `${t.Company_Name || ''} · ${fdate(t.Transection_Date)} · ${money(t.Transection_Amount)} · ${status(t)}` })) }],
      run: p => { const t = DB.peek('trans').find(t => t.Transection_Nr === p.tr); if (!t) throw new Error('Pick an invoice or quotation from the list.'); printInvoice(t); } },
    { id: 'pv', cat: 'Documents', ic: '💵', t: 'Payment / Receipt Voucher', d: 'Voucher of one payment number with every transaction paid by it.', acc: 'Payment Voucher MSF',
      p: [{ k: 'pv', l: 'Voucher number', t: 'combo', req: 1, opts: () => { const g = groupBy(DB.peek('trans').filter(t => t.PaymentVoucherNr), 'PaymentVoucherNr'); return [...g].reverse().map(([v, a]) => ({ v, sub: `${a[0].Company_Name || ''} · ${fdate(a[0].PaymentDate || a[0].Transection_Date)} · ${money(sum(a, 'Paid_Amount'))}` })); } }],
      run: p => { const l = DB.peek('trans').filter(t => t.PaymentVoucherNr === p.pv); if (!l.length) throw new Error('No transactions with that voucher number.'); printVoucher(l, num(l[0].Transection_Type) === 1); } },
    { id: 'soa', cat: 'Customers & suppliers', ic: '📄', t: 'Statement of Account', d: 'Opening balance, every invoice and payment, and the running balance.', acc: 'Customer_SOA',
      p: [{ k: 'co', l: 'Customer / supplier', t: 'combo', req: 1, opts: cos }, { k: 'per', t: 'period', def: 'all' }], run: p => printSOA(p.co, p.from, p.to) },
    { id: 'aged', cat: 'Customers & suppliers', ic: '⏳', t: 'Customer Outstanding (aged)', d: 'Unpaid invoices by age: 0-30, 31-60, 61-90 and over 90 days.', acc: 'CustomerOSBAgedReport',
      p: [{ k: 'asOf', l: 'As of', t: 'date', def: () => today() }, { k: 'co', l: 'Only this customer', hint: 'empty = all customers', t: 'combo', opts: cos }], run: p => printAged(p.asOf || today(), p.co) },
    { id: 'led', cat: 'Customers & suppliers', ic: '📒', t: 'Ledger by contact', d: 'Petty-cash style ledger of one contact or company, or of everyone.', acc: 'Petty Cash Summary Report',
      p: [{ k: 'ct', l: 'Contact / company', hint: 'empty = all', t: 'combo', opts: () => uniq(DB.peek('trans').map(t => t.Contact_Name).concat(DB.peek('trans').map(t => t.Company_Name)).filter(Boolean)).sort().map(v => ({ v })) }, { k: 'per', t: 'period', def: 'd30' }], run: p => printLedgerByContact(p.ct, p.from, p.to) },
    { id: 'pl', cat: 'Financial', ic: '📊', t: 'Profit & Loss Statement', d: 'Sales, government fees, expenses and profit by type of transaction.', acc: 'Profit_Loss_Statment',
      p: [{ k: 'per', t: 'period', def: 'year' }, { k: 'src', l: 'Source', t: 'select', opts: [['posted', 'Posted ledger'], ['live', 'Live transactions (not yet posted too)']], def: 'posted' }], run: async p => { await DB.all('ledger').catch(() => { }); printPL(p.from, p.to, p.src); } },
    { id: 'bycust', cat: 'Sales analysis', ic: '👥', t: 'Sales by customer', d: 'Invoices, amount, received, open balance and profit per customer.', p: [{ k: 'per', t: 'period', def: 'year' }],
      run: p => { const rows = [...groupBy(sales(p), 'Company_Name')].map(([co, a]) => ({ co, n: a.length, amt: sum(a, 'Transection_Amount'), paid: sum(a, 'Paid_Amount'), bal: sum(a, 'Bal_Trans_Amount'), pr: sum(a, 'Transection_Profit') })).sort((a, b) => b.amt - a.amt);
        printDoc('Sales by Customer', table(rows, [{ f: 'co', l: 'Customer' }, { f: 'n', l: 'Invoices', n: 1, i: 1, s: 1 }, { f: 'amt', l: 'Sales', n: 1, m: 1, s: 1 }, { f: 'paid', l: 'Received', n: 1, m: 1, s: 1 }, { f: 'bal', l: 'Open balance', n: 1, m: 1, s: 1 }, { f: 'pr', l: 'Profit', n: 1, m: 1, s: 1 }, { l: 'Margin %', n: 1, get: r => r.amt ? (r.pr / r.amt * 100).toFixed(1) + '%' : '' }]), { meta: perMeta(p).concat([['Customers', rows.length], ['Sales', money(sum(rows, 'amt'))]]) }); } },
    { id: 'bysvc', cat: 'Sales analysis', ic: '🧩', t: 'Sales by service', d: 'Quantity, government fees, service charges and amount per type of transaction.', p: [{ k: 'per', t: 'period', def: 'year' }],
      run: p => { const ids = new Set(sales(p).map(t => num(t.OUTSR_ID))), L = DB.peek('svcLines').filter(l => ids.has(num(l.Dlvery_Rcrd_Link)));
        const rows = [...groupBy(L, l => String(l.Type_Of_Transection || '(no type)').trim())].map(([s, a]) => ({ s, q: sum(a, 'Trnsction_Qty'), fee: sum(a, l => num(l.Goverment_Fee) * (num(l.Trnsction_Qty) || 1)), ch: sum(a, l => num(l.Trnsction_Charges) * (num(l.Trnsction_Qty) || 1)), amt: sum(a, 'Transection_Amount') })).sort((a, b) => b.amt - a.amt);
        printDoc('Sales by Service', table(rows, [{ f: 's', l: 'Type of transaction' }, { f: 'q', l: 'Qty', n: 1, i: 1, s: 1 }, { f: 'fee', l: 'Govt. fees', n: 1, m: 1, s: 1 }, { f: 'ch', l: 'Service charges', n: 1, m: 1, s: 1 }, { f: 'amt', l: 'Amount', n: 1, m: 1, s: 1 }]), { meta: perMeta(p).concat([['Services', rows.length], ['Charges', money(sum(rows, 'ch'))]]) }); } },
    { id: 'bysup', cat: 'Purchases & expenses', ic: '🏭', t: 'Purchases & expenses by supplier', d: 'Purchases and direct payments per supplier / payee — paid and still open.',
      p: [{ k: 'per', t: 'period', def: 'year' }, { k: 'ty', l: 'Type', t: 'select', opts: [['', 'Purchases + direct payments'], ['3', 'Purchases (Expenses) only'], ['2', 'Direct payments only']], def: '' }],
      run: p => { const T = DB.peek('trans').filter(t => (p.ty ? num(t.Transection_Type) === +p.ty : [2, 3].includes(num(t.Transection_Type))) && inPeriod(t, p.from, p.to));
        const rows = [...groupBy(T, 'Company_Name')].map(([co, a]) => ({ co, n: a.length, amt: sum(a, 'Transection_Amount'), paid: sum(a, 'Paid_Amount'), bal: sum(a, 'Bal_Trans_Amount') })).sort((a, b) => b.amt - a.amt);
        printDoc('Purchases & Expenses by Supplier', table(rows, [{ f: 'co', l: 'Supplier / payee' }, { f: 'n', l: 'Documents', n: 1, i: 1, s: 1 }, { f: 'amt', l: 'Amount', n: 1, m: 1, s: 1 }, { f: 'paid', l: 'Paid', n: 1, m: 1, s: 1 }, { f: 'bal', l: 'Still to pay', n: 1, m: 1, s: 1 }]), { meta: perMeta(p).concat([['Suppliers', rows.length], ['Total', money(sum(rows, 'amt'))]]) }); } },
    { id: 'reg', cat: 'Registers', ic: '📋', t: 'Transactions register', d: 'Every transaction of the period with amount, paid, balance and status.',
      p: [{ k: 'per', t: 'period', def: 'month' }, { k: 'ty', l: 'Type', t: 'select', opts: [['', 'All types'], ['1', 'Service invoices'], ['3', 'Purchases (Expenses)'], ['2', 'Direct payments'], ['4', 'Quotations']], def: '' }, { k: 'st', l: 'Payment status', t: 'select', opts: [['', 'All'], ['Unpaid', 'Unpaid'], ['Partly paid', 'Partly paid'], ['Paid', 'Paid']], def: '' }, { k: 'co', l: 'Client / supplier', hint: 'empty = all', t: 'combo', opts: cos }],
      run: p => { const rows = DB.peek('trans').filter(t => inPeriod(t, p.from, p.to) && (!p.ty || num(t.Transection_Type) === +p.ty) && (!p.st || status(t) === p.st) && (!p.co || t.Company_Name === p.co)).sort((a, b) => String(a.Transection_Date).localeCompare(String(b.Transection_Date)));
        printDoc('Transactions Register', table(rows, [{ f: 'Transection_Date', l: 'Date', d: 1 }, { f: 'Transection_Nr', l: 'Number' }, { f: 'TransectionType', l: 'Type' }, { f: 'Company_Name', l: 'Client / supplier' }, { f: 'Service_Type', l: 'Service' }, { f: 'Transection_Amount', l: 'Amount', n: 1, m: 1, s: 1 }, { f: 'Paid_Amount', l: 'Paid', n: 1, m: 1, s: 1 }, { f: 'Bal_Trans_Amount', l: 'Balance', n: 1, m: 1, s: 1 }, { l: 'Status', get: status }]),
          { landscape: true, meta: perMeta(p).concat([['Records', rows.length], ['Filter', [p.ty ? ({ 1: 'Invoices', 2: 'Payments', 3: 'Purchases', 4: 'Quotations' })[p.ty] : '', p.st, p.co].filter(Boolean).join(' · ') || 'none']]) }); } },
    { id: 'custlist', cat: 'Lists', ic: '📇', t: 'Customer list', d: 'Customer cards with payment terms, contact and TRN.', p: [],
      run: () => { const rows = DB.peek('cust').slice().sort((a, b) => String(a.CustomerName).localeCompare(String(b.CustomerName))); printDoc('Customer List', table(rows, [{ f: 'CustomerName', l: 'Customer' }, { f: 'Payment_Terms_Code', l: 'Terms' }, { f: 'City', l: 'City' }, { f: 'BusinessPhone', l: 'Phone' }, { f: 'PrimaryContactEmailAddress', l: 'E-mail' }, { f: 'TRN', l: 'TRN' }]), { landscape: true, meta: [['Date', fdate(today())], ['Customers', rows.length]] }); } },
    { id: 'price', cat: 'Lists', ic: '🏷', t: 'Services price list', d: 'Default government fee, service charge and price per service.', p: [],
      run: () => { const rows = DB.peek('prod').slice().sort((a, b) => String(a.ProductName).localeCompare(String(b.ProductName))); printDoc('Services Price List', table(rows, [{ f: 'ProductCode', l: 'Code' }, { f: 'ProductName', l: 'Service' }, { f: 'Service_Type', l: 'Type' }, { f: 'Delivery_Location', l: 'Govt. location' }, { f: 'Goverment_Fee', l: 'Govt. fee', n: 1, m: 1 }, { f: 'Trnsction_Charges', l: 'Charges', n: 1, m: 1 }, { f: 'UnitPrice', l: 'Price', n: 1, m: 1 }]), { landscape: true, meta: [['Date', fdate(today())], ['Services', rows.length]] }); } }
  ];
  window.RC_R = R;   /* other modules add their reports here (js/20-accounting.js) */
  const byId = id => R.find(r => r.id === id);

  const css = document.createElement('style'); css.textContent = `
.rc{display:grid;grid-template-columns:300px minmax(0,1fr);gap:16px;align-items:start}@media(max-width:1000px){.rc{grid-template-columns:1fr}}
.rc-cat{position:sticky;top:0;max-height:calc(100vh - 140px);overflow:auto;padding:12px!important}
.rc-cat input[type=search]{margin-bottom:8px}.rc-g{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--gray-500);margin:12px 6px 4px}
.rc-it{display:flex;gap:10px;align-items:flex-start;width:100%;text-align:left;border:0;background:transparent;color:inherit;padding:8px 10px;border-radius:10px;cursor:pointer;border-left:3px solid transparent}
.rc-it>span:nth-child(2){flex:1;min-width:0}.rc-it small{white-space:normal;overflow-wrap:anywhere}.rc-it:hover{background:var(--gray-100,#f1f5f9)}.rc-it.on{background:var(--brand-light,#e7f3ec);border-left-color:#c9a227}.rc-it .i{font-size:18px;line-height:1.2}.rc-it b{display:block;font-size:13px}.rc-it small{display:block;color:var(--gray-500);font-size:11.5px;line-height:1.35;margin-top:1px}
.rc-it .f{margin-left:auto;color:#c9a227;font-size:13px}
.rc-head{display:flex;gap:12px;align-items:flex-start}.rc-head .i{font-size:30px}.rc-head h2{margin:0;font-size:19px}.rc-head p{margin:3px 0 0;color:var(--gray-600);font-size:13px}.rc-head .sp{flex:1}
.rc-star{border:1px solid var(--border);background:var(--card);border-radius:8px;padding:4px 10px;cursor:pointer;color:var(--gray-600)}.rc-star.on{color:#b7791f;border-color:#c9a227;background:#fffbeb}
.rc-form{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px 16px;margin-top:14px}.rc-form .wide{grid-column:1/-1}
.rc-per{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}.rc-per button{border:1px solid var(--border);background:var(--card);color:inherit;border-radius:999px;padding:4px 11px;font-size:12px;cursor:pointer}.rc-per button.on{background:var(--acc-2,#0e7a3a);color:#fff;border-color:var(--acc-2,#0e7a3a)}
.rc-dates{display:flex;gap:10px;align-items:center}.rc-dates input{max-width:180px}
.rc-run{display:flex;gap:8px;align-items:center;margin-top:16px;padding-top:12px;border-top:1px dashed var(--border)}.rc-run .sp{flex:1}
.rc-empty{text-align:center;padding:50px 20px;color:var(--gray-500)}.rc-empty div{font-size:44px;margin-bottom:6px}`;
  document.head.appendChild(css);

  page('reports', 'Reports', '🖨', 'Reports', 'Choose a report, set the parameters and run it — print, PDF, Excel, e-mail or share', async (v, param) => {
    await loadCore();
    const st = stGet(); st.fav = st.fav || []; st.recent = st.recent || []; st.par = st.par || {};
    let cur = byId(param) || byId(st.last) || R[0], ctl = null;
    v.innerHTML = `<div class="rc"><aside class="card rc-cat"><input type="search" placeholder="🔎 Find a report…" data-q><div data-list></div></aside><section><div class="card" data-par></div><div class="card" data-out></div></section></div>`;
    const list = () => {
      const q = norm($('[data-q]', v).value), hit = r => !q || norm(r.t + ' ' + r.d + ' ' + r.cat + ' ' + (r.acc || '')).includes(q), item = r => `<button type="button" class="rc-it${r === cur ? ' on' : ''}" data-id="${r.id}"><span class="i">${r.ic}</span><span><b>${esc(r.t)}</b><small>${esc(r.d)}</small></span>${st.fav.includes(r.id) ? '<span class="f">★</span>' : ''}</button>`;
      let h = ''; if (!q) { const fav = st.fav.map(byId).filter(Boolean), rec = st.recent.map(byId).filter(r => r && !st.fav.includes(r.id)).slice(0, 3); if (fav.length) h += '<div class="rc-g">★ Favourites</div>' + fav.map(item).join(''); if (rec.length) h += '<div class="rc-g">🕘 Recent</div>' + rec.map(item).join(''); }
      R.map(r => r.cat).filter((x, i, a) => a.indexOf(x) === i).forEach(c => { const a = R.filter(r => r.cat === c && hit(r)); if (a.length) h += `<div class="rc-g">${esc(c)}</div>` + a.map(item).join(''); });
      $('[data-list]', v).innerHTML = h || '<div class="muted" style="padding:10px">No report matches.</div>';
    };
    $('[data-q]', v).oninput = list;
    $('[data-list]', v).onclick = e => { const b = e.target.closest('[data-id]'); if (b) { cur = byId(b.dataset.id); st.last = cur.id; stSet(st); draw(); } };
    const empty = () => { $('[data-out]', v).innerHTML = `<div class="rc-empty"><div>${cur.ic}</div><b>${esc(cur.t)}</b><p>Set the parameters above and press <b>▶ Run report</b>.<br>The report opens here with Print · PDF · Excel · E-mail · WhatsApp · Share.</p></div>`; };
    function draw() {
      list(); const saved = st.par[cur.id] || {}, P = $('[data-par]', v);
      const fld = f => {
        const val = saved[f.k] !== undefined ? saved[f.k] : (typeof f.def === 'function' ? f.def() : (f.def ?? ''));
        if (f.t === 'period') { const pk = saved.per || f.def || 'month', [a, b] = pk === 'custom' ? [saved.from || '', saved.to || today()] : PER[pk][1]();
          return `<div class="form-group wide"><label>Period</label><div class="rc-per">${Object.entries(PER).map(([k, [l]]) => `<button type="button" data-per="${k}" class="${k === pk ? 'on' : ''}">${l}</button>`).join('')}<button type="button" data-per="custom" class="${pk === 'custom' ? 'on' : ''}">Custom</button></div><div class="rc-dates"><input type="date" data-k="from" value="${esc(a)}"> <span>→</span> <input type="date" data-k="to" value="${esc(b)}"></div></div>`; }
        if (f.t === 'select') return `<div class="form-group"><label>${esc(f.l)}</label><select data-k="${f.k}" data-nosearch>${f.opts.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
        if (f.t === 'date') return `<div class="form-group"><label>${esc(f.l)}</label><input type="date" data-k="${f.k}" value="${esc(val)}"></div>`;
        return `<div class="form-group${f.t === 'combo' ? ' wide' : ''}"><label>${esc(f.l)}${f.req ? ' <span class="req">*</span>' : ''}${f.hint ? ` <span class="hint">${esc(f.hint)}</span>` : ''}</label><input data-k="${f.k}" value="${esc(val)}" placeholder="${esc(f.ph || (f.t === 'combo' ? 'Click to choose, or type to search…' : ''))}"></div>`;
      };
      P.innerHTML = `<div class="rc-head"><span class="i">${cur.ic}</span><div><h2>${esc(cur.t)}</h2><p>${esc(cur.d)}</p></div><span class="sp"></span>${cur.acc ? `<span class="badge" title="The Access report it replaces">${esc(cur.acc)}</span>` : ''}<button type="button" class="rc-star${st.fav.includes(cur.id) ? ' on' : ''}" data-fav title="Favourite">${st.fav.includes(cur.id) ? '★' : '☆'}</button></div>
        <div class="rc-form">${cur.p.map(fld).join('') || '<div class="muted wide">This report has no parameters.</div>'}</div>
        <div class="rc-run"><button type="button" class="success" data-run>▶ Run report</button><button type="button" class="ghost small" data-reset>↺ Default parameters</button><span class="sp"></span><span class="muted" style="font-size:12px">Enter = run · the parameters are remembered</span></div>`;
      cur.p.filter(f => f.t === 'combo').forEach(f => { const inp = $(`[data-k="${f.k}"]`, P); let cache = null; Combo.attach(inp, () => cache || (cache = f.opts())); });
      $$('[data-per]', P).forEach(b => b.onclick = () => { $$('[data-per]', P).forEach(x => x.classList.toggle('on', x === b)); if (b.dataset.per !== 'custom') { const [a, c] = PER[b.dataset.per][1](); $('[data-k=from]', P).value = a; $('[data-k=to]', P).value = c; } else $('[data-k=from]', P).focus(); });
      $$('.rc-dates input', P).forEach(i => i.addEventListener('change', () => $$('[data-per]', P).forEach(x => x.classList.toggle('on', x.dataset.per === 'custom'))));
      $('[data-fav]', P).onclick = () => { st.fav = st.fav.includes(cur.id) ? st.fav.filter(x => x !== cur.id) : st.fav.concat(cur.id); stSet(st); draw(); };
      $('[data-reset]', P).onclick = () => { delete st.par[cur.id]; stSet(st); draw(); };
      $('[data-run]', P).onclick = run; P.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !document.querySelector('#cmbBox .co.act')) { e.preventDefault(); run(); } };
      ctl = null; empty();
    }
    async function run() {
      const P = $('[data-par]', v), p = {}; $$('[data-k]', P).forEach(i => p[i.dataset.k] = i.value.trim()); const on = $('[data-per].on', P); if (on) p.per = on.dataset.per;
      const miss = cur.p.filter(f => f.req && !p[f.k]); if (miss.length) { toast('Enter: ' + miss.map(f => f.l).join(', '), 'warn'); const i = $(`[data-k="${miss[0].k}"]`, P); i && i.focus(); return; }
      if (p.from && p.to && p.from > p.to) return toast('“From” is after “To”.', 'warn');
      st.par[cur.id] = p; st.recent = [cur.id].concat(st.recent.filter(x => x !== cur.id)).slice(0, 6); st.last = cur.id; stSet(st);
      const btn = $('[data-run]', P); btn.disabled = true; btn.textContent = '⏳ Running…';
      DOC_CAP = []; try { await cur.run(p); } catch (e) { DOC_CAP = null; btn.disabled = false; btn.textContent = '▶ Run report'; return toast(e.message, 'warn'); }
      const spec = DOC_CAP[0]; DOC_CAP = null; btn.disabled = false; btn.textContent = '▶ Run report'; if (!spec) return;
      if (p.co && !spec.o.mailTo) { spec.o.mailTo = mailOf(p.co); spec.o.mailName = p.co; spec.o.phone = phoneOf(p.co); }
      ctl = RV.mount($('[data-out]', v), spec); list();
      Activity.add('📑', 'Report: ' + cur.t + (p.co ? ' · ' + p.co : '') + (p.from || p.to ? ' · ' + (p.from || '…') + ' → ' + (p.to || '') : ''));
      setTimeout(() => { const o = $('[data-out]', v); o && o.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 150);
    }
    draw();
  }, 'sfrmMainMenu_Reports + all reports — Report Center');
  /* keep Reports where it was in the side panel (before HR / Administration) */
  { const me_ = PAGES.find(x => x.id === 'reports'); PAGES.splice(PAGES.indexOf(me_), 1); let at = PAGES.findIndex(x => ['HR', 'Administration', 'E-Invoicing'].includes(x.sec)); if (at < 0) at = PAGES.length; PAGES.splice(at, 0, me_); }
  if (window.PAGEHELP) PAGEHELP.G.reports = { what: 'Report Center: every RAB report in one place — choose, set the parameters, run, then print, save or send.', steps: ['Pick a report on the left (search, ★ favourites and recent reports at the top).', 'Fill in the parameters — click a field for the list, or type to search; use the period buttons (This month, Last month, This year…).', 'Press ▶ Run report (or Enter). The report appears below.', 'Use 🖨 Print · ⬇ PDF · ⬇ Excel · 📧 E-mail · 🟢 WhatsApp · 📤 Share · ⧉ Copy.'], reads: ['OutSources_Manpower_tbl', 'OutsourceDeliveredInvoices_tbl', 'Supplier_Items_tbl', 'Transections_Table_records', 'RAB_Customers', 'RAB_Products', 'CompanyInfoNN'], affects: ['Read only — reports never change data.'], tips: ['E-mail sends from your own Microsoft 365 mailbox with the PDF (and Excel) attached; the first time Microsoft asks to allow it.', 'Invoice, Voucher and SOA buttons on other pages open the same viewer with all these options.'] };
  window.REPORTS = R;
})();
