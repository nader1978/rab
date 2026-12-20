/* =====================================================================
   18 · E-MAIL & WHATSAPP — same settings and sending as NFPC ORBIT (878)
   E-MAIL (Settings → 📧 E-mail & 🟢 WhatsApp, admin, saved for all users in RAB_SystemSettings "Mail_RAB")
     · Sending method: Microsoft 365 (Graph sendMail from the user's own mailbox, copy in Sent Items)
                       · Power Automate flow (HTTP POST URL — the flow sends the mail)
                       · Mail app only (files downloaded + the mail app opens)
     · Default Cc, signature, test e-mail
     · every e-mail window also offers 📨 Outlook draft (.eml) with the files attached, and ✉ Open in mail app
   WHATSAPP (each user registers his own number once — kept on this device, one per RAB user)
     · WhatsApp Business Cloud API (Meta): Phone number ID + access token (+ approved template for the 24-hour rule)
     · or an own HTTPS gateway / relay: RAB POSTs JSON {from, to, message, fileName, mimeType, fileBase64}
     · 🚀 Send now pushes the PDF from the user's number to every recipient; 💬 Open chat = wa.me + the file downloaded
     · default country code (971) turns 050… into 97150…; numbers typed once are remembered on this device
   ===================================================================== */
const RMSG = (() => {
  'use strict';
  const RS = 'Mail_RAB';
  const J = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const jget = (k, d) => J(localStorage.getItem(k), d), jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/, list = s => String(s || '').split(/[;,\s]+/).map(x => x.trim()).filter(Boolean);
  const live = () => cfg().mode === 'sp';
  const b64 = blob => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result).split(',')[1] || ''); f.onerror = () => no(f.error); f.readAsDataURL(blob); });
  const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  /* the e-mail / WhatsApp window must sit above the document viewer (#rvOv) */
  const front = () => { const bg = document.getElementById('modalBg'), rv = document.getElementById('rvOv'); if (!bg) return; let z = 0; if (rv) z = parseInt(getComputedStyle(rv).zIndex, 10) || 0; bg.style.zIndex = z ? String(z + 10) : ''; };

  /* ================================================================ E-MAIL */
  const mailCfg = () => { const r = DB.peek('settings').find(x => x.SettingName === RS); return Object.assign({ method: 'graph', flowUrl: '', cc: '', sig: '' }, J(r && r.Notes, {})); };
  async function saveMailCfg(o) { const ex = DB.peek('settings').find(r => r.SettingName === RS); await DB.save('settings', Object.assign({}, ex || { SettingName: RS }, { SettingValue: o.method, Notes: JSON.stringify(o) })); }
  const myMail = () => { try { const a = MS.account || (MS.app && MS.app.getAllAccounts()[0]); return (a && a.username) || ''; } catch (e) { return ''; } };
  const methodName = m => m === 'flow' ? 'Power Automate flow' : m === 'mailapp' ? 'Mail app only' : 'Microsoft 365';
  /* what "📤 Send" really does on this browser right now */
  const canSend = () => { const c = mailCfg(); return c.method === 'flow' ? /^https:\/\//i.test(c.flowUrl) : c.method === 'graph' ? live() : false; };
  const sendLabel = () => { const c = mailCfg(); return c.method === 'flow' ? '📤 Send (Power Automate)' : '📤 Send (Microsoft 365)'; };

  async function mailToken() {
    const app = await MS.init(); let acct = MS.account || app.getAllAccounts()[0], r; const sc = ['https://graph.microsoft.com/Mail.Send'];
    if (!acct) { r = await app.loginPopup({ scopes: sc }); acct = r.account; }
    try { r = await app.acquireTokenSilent({ scopes: sc, account: acct }); } catch (e) { r = await app.acquireTokenPopup({ scopes: sc, account: acct }); }
    return r.accessToken;
  }
  const textHtml = t => '<div style="font-family:Segoe UI,Calibri,Arial,sans-serif;font-size:14px;line-height:1.5;color:#0f172a">' + esc(t).replace(/\n/g, '<br>') + '</div>';
  /* m: { to, cc, subject, text, files:[{name,type,blob}] } → a short "how it was sent" text */
  async function mailSend(m) {
    const c = mailCfg(), to = list(m.to), cc = list(m.cc), bad = to.concat(cc).filter(x => !EMAIL.test(x));
    if (!to.length) throw new Error('Enter at least one e-mail address in To.'); if (bad.length) throw new Error('Not a valid e-mail address: ' + bad.join(', '));
    const files = await Promise.all((m.files || []).map(async f => ({ name: f.name, type: f.type || 'application/octet-stream', data: await b64(f.blob) })));
    const html = textHtml(m.text || ''), tot = files.reduce((s, f) => s + f.data.length, 0);
    if (c.method === 'graph') {
      if (!live()) throw new Error('RAB is not connected to Microsoft 365 (demo data) — use 📨 Outlook draft or ✉ Open in mail app.');
      if (tot > 3.3e6) throw new Error('The attachments are larger than about 3 MB (the limit of Microsoft 365 sending) — untick Excel, or use 📨 Outlook draft.');
      const tok = await mailToken(), rc = a => a.map(x => ({ emailAddress: { address: x } }));
      const body = { message: { subject: m.subject, body: { contentType: 'HTML', content: html }, toRecipients: rc(to), ccRecipients: rc(cc), attachments: files.map(f => ({ '@odata.type': '#microsoft.graph.fileAttachment', name: f.name, contentType: f.type, contentBytes: f.data })) }, saveToSentItems: true };
      const r = await fetch('https://graph.microsoft.com/v1.0/me/sendMail', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.status !== 202) { let j = {}; try { j = await r.json(); } catch (e) { } throw new Error('Microsoft 365: ' + ((j.error && j.error.message) || 'HTTP ' + r.status) + (r.status === 403 ? ' — the Rab app registration needs the Microsoft Graph delegated permission Mail.Send (with admin consent).' : '')); }
      return 'sent from ' + (myMail() || 'your Microsoft 365 mailbox') + ' (a copy is in Sent Items)';
    }
    if (c.method === 'flow') {
      if (!/^https:\/\//i.test(c.flowUrl)) throw new Error('The Power Automate URL is not set (Settings → 📧 E-mail & 🟢 WhatsApp).');
      const payload = JSON.stringify({ to: to.join(';'), cc: cc.join(';'), subject: m.subject, bodyHtml: html, sender: myMail() || me(), attachments: files.map(f => ({ name: f.name, contentType: f.type, contentBase64: f.data })) });
      try { const r = await fetch(c.flowUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload }); if (!r.ok) throw new Error('The flow answered HTTP ' + r.status + '. Check the flow run history.'); return 'handed to the Power Automate flow (it sends the mail)'; }
      catch (e) { if (!(e instanceof TypeError)) throw e; await fetch(c.flowUrl, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain' }, body: payload }); return 'posted to the Power Automate flow (check the flow run history to confirm)'; }
    }
    throw new Error('Direct sending is switched off (Mail app only) — use 📨 Outlook draft or ✉ Open in mail app.');
  }
  /* Outlook draft: an .eml file with the message and the attachments — double-click opens it in Outlook ready to Send */
  async function emlDraft(m) {
    const B = 'RAB_' + Date.now().toString(36), enc = s => '=?UTF-8?B?' + btoa(unescape(encodeURIComponent(s))) + '?=', wrap = s => s.replace(/.{1,76}/g, '$&\r\n');
    const html = textHtml(m.text || ''), files = await Promise.all((m.files || []).map(async f => ({ name: f.name, type: f.type || 'application/octet-stream', data: await b64(f.blob) })));
    let e = 'To: ' + list(m.to).join(', ') + '\r\n' + (list(m.cc).length ? 'Cc: ' + list(m.cc).join(', ') + '\r\n' : '') + 'Subject: ' + enc(m.subject || '') + '\r\nX-Unsent: 1\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary="' + B + '"\r\n\r\n';
    e += '--' + B + '\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n' + wrap(btoa(unescape(encodeURIComponent('<html><body>' + html + '</body></html>')))) + '\r\n';
    files.forEach(f => { e += '--' + B + '\r\nContent-Type: ' + f.type + '; name="' + f.name + '"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename="' + f.name + '"\r\n\r\n' + wrap(f.data) + '\r\n'; });
    e += '--' + B + '--\r\n'; const name = String(m.subject || 'RAB e-mail').replace(/[^\w\- ]+/g, '_').slice(0, 80) + '.eml'; dl(new Blob([e], { type: 'message/rfc822' }), name); return name;
  }
  /* ================================================================ SENDING WINDOW
     a floating window with the same header as the other RAB windows: drag by the header, resize from every edge and corner,
     – minimise (to a tab at the bottom), ▢ maximise / restore (or double-click the header), ✕ close; the size and place are remembered */
  let Z = 2147482000;
  const WK = k => LS_BASE + '_sw_' + k;
  function dockBar() { let d = document.getElementById('swDock'); if (!d) { d = document.createElement('div'); d.id = 'swDock'; document.body.appendChild(d); } return d; }
  function win(o) {   /* o: { key, icon, title, sub, body, foot, w, h } → { el, q, qa, close, status, btns } */
    const old = document.getElementById('sw_' + o.key); if (old && old._close) old._close();
    const el = document.createElement('div'); el.className = 'sw'; el.id = 'sw_' + o.key; el.setAttribute('role', 'dialog');
    el.innerHTML = `<div class="sw-h"><span class="sw-ic">${o.icon || ''}</span><div class="sw-t"><b>${esc(o.title)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</div>
      <button type="button" class="sw-c" data-sw="min" title="Minimise">–</button><button type="button" class="sw-c" data-sw="max" title="Maximise / restore">▢</button><button type="button" class="sw-c sw-x" data-sw="x" title="Close (Esc)">✕</button></div>
      <div class="sw-b">${o.body}</div><div class="sw-f"><div class="sw-st" data-st></div><div class="sw-bt">${(o.foot || []).map((f, i) => `<button type="button" class="${f.cls || ''}" data-fb="${i}">${esc(f.label)}</button>`).join('')}</div></div>
      ${['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => `<i class="sw-r sw-r-${d}" data-rz="${d}"></i>`).join('')}`;
    document.body.appendChild(el);
    const mob = innerWidth < 720, saved = jget(WK(o.key), null), W = Math.min(innerWidth - 24, (saved && saved.w) || o.w || 880), H = Math.min(innerHeight - 24, (saved && saved.h) || o.h || 620);
    const g = { x: saved ? Math.min(Math.max(0, saved.x), innerWidth - 120) : Math.round((innerWidth - W) / 2), y: saved ? Math.min(Math.max(0, saved.y), innerHeight - 60) : Math.max(12, Math.round((innerHeight - H) / 2)), w: W, h: H };
    const put = () => { Object.assign(el.style, { left: g.x + 'px', top: g.y + 'px', width: g.w + 'px', height: g.h + 'px' }); };
    const keep = () => { if (!el.classList.contains('max')) jset(WK(o.key), g); };
    const front = () => { el.style.zIndex = String(++Z); }; front(); put(); if (mob) el.classList.add('max');
    el.addEventListener('pointerdown', front, true);
    /* drag by the header */
    const head = el.querySelector('.sw-h');
    head.addEventListener('pointerdown', e => { if (e.target.closest('button') || el.classList.contains('max')) return; e.preventDefault(); const sx = e.clientX - g.x, sy = e.clientY - g.y; head.setPointerCapture(e.pointerId); el.classList.add('drag');
      const mv = ev => { g.x = Math.min(Math.max(-g.w + 140, ev.clientX - sx), innerWidth - 140); g.y = Math.min(Math.max(0, ev.clientY - sy), innerHeight - 48); put(); };
      const up = () => { head.removeEventListener('pointermove', mv); head.removeEventListener('pointerup', up); el.classList.remove('drag'); keep(); }; head.addEventListener('pointermove', mv); head.addEventListener('pointerup', up); });
    head.addEventListener('dblclick', e => { if (!e.target.closest('button')) toggleMax(); });
    /* resize from the edges and corners */
    el.querySelectorAll('[data-rz]').forEach(hd => hd.addEventListener('pointerdown', e => { if (el.classList.contains('max')) return; e.preventDefault(); e.stopPropagation(); hd.setPointerCapture(e.pointerId); const d = hd.dataset.rz, s0 = Object.assign({}, g), X = e.clientX, Y = e.clientY, MW = 420, MH = 300; el.classList.add('drag');
      const mv = ev => { const dx = ev.clientX - X, dy = ev.clientY - Y; if (d.includes('e')) g.w = Math.max(MW, Math.min(innerWidth - s0.x, s0.w + dx)); if (d.includes('s')) g.h = Math.max(MH, Math.min(innerHeight - s0.y, s0.h + dy));
        if (d.includes('w')) { const w = Math.max(MW, s0.w - dx); g.x = s0.x + s0.w - w; g.w = w; } if (d.includes('n')) { const h = Math.max(MH, s0.h - dy); g.y = Math.max(0, s0.y + s0.h - h); g.h = s0.y + s0.h - g.y; } put(); };
      const up = () => { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); el.classList.remove('drag'); keep(); }; hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up); }));
    function toggleMax() { el.classList.toggle('max'); el.querySelector('[data-sw=max]').textContent = el.classList.contains('max') ? '❐' : '▢'; }
    let tab = null;
    function minimise(on) {
      if (on) { el.style.display = 'none'; tab = document.createElement('button'); tab.type = 'button'; tab.className = 'sw-tab'; tab.innerHTML = (o.icon || '') + ' ' + esc(o.title); tab.title = 'Restore'; tab.onclick = () => minimise(false); dockBar().appendChild(tab); }
      else { el.style.display = ''; if (tab) tab.remove(); tab = null; front(); }
    }
    const escK = e => { if (e.key === 'Escape' && el.style.zIndex === String(Z) && el.style.display !== 'none' && !document.querySelector('#modalBg.open')) close(); };
    document.addEventListener('keydown', escK);
    function close() { document.removeEventListener('keydown', escK); if (tab) tab.remove(); el.remove(); }
    el._close = close;
    el.addEventListener('click', e => { const c = e.target.closest('[data-sw]'); if (c) { const a = c.dataset.sw; if (a === 'x') close(); else if (a === 'max') toggleMax(); else minimise(true); return; }
      const f = e.target.closest('[data-fb]'); if (f && !f.disabled) { const fb = o.foot[+f.dataset.fb]; if (fb.onClick) fb.onClick(); else close(); } });
    const q = s => el.querySelector(s), qa = s => [...el.querySelectorAll(s)];
    return { el, q, qa, close, status: t => { const x = q('[data-st]'); if (x) x.innerHTML = t || ''; }, btns: on => qa('.sw-bt button').forEach(x => x.disabled = !on) };
  }
  const fileIc = n => /\.pdf$/i.test(n) ? '📄' : /\.xlsx?$/i.test(n) ? '📊' : /\.(png|jpe?g)$/i.test(n) ? '🖼' : '📎';

  /* ---------- address book for the To / Cc chips: e-mails already known in RAB ---------- */
  function book() {
    const map = new Map(), add = (addr, name) => { addr = String(addr || '').trim().toLowerCase(); if (!EMAIL.test(addr)) return; if (!map.has(addr) || (!map.get(addr) && name)) map.set(addr, String(name || '').trim()); };
    const scan = (k, nameOf) => { try { DB.peek(k).forEach(r => Object.keys(r).forEach(f => { if (/mail/i.test(f) && !/Shared|Nrof|Screenshot|Send/i.test(f)) String(r[f] || '').split(/[;,\s]+/).forEach(x => add(x, nameOf(r))); })); } catch (e) { } };
    scan('cust', r => r.CustomerName || r.Company_Name || r.ContactName || (LISTS.cust && LISTS.cust.title ? LISTS.cust.title(r) : ''));
    scan('trans', r => r.Contact_Name || r.Company_Name); scan('inq', r => r.InquiryContactName || r.InquiryCompanyName);
    scan('emp', r => (LISTS.emp && LISTS.emp.title ? LISTS.emp.title(r) : '')); scan('users', r => r.UserName || r.name || '');
    try { const c = company(); Object.keys(c).filter(k => /^SharedEmails/i.test(k)).forEach(k => String(c[k] || '').split(/[;,\s]+/).forEach(x => add(x, k.replace(/^SharedEmails/, 'Shared ').replace(/([a-z])([A-Z])/g, '$1 $2')))); } catch (e) { }
    return [...map.entries()].map(([addr, name]) => ({ addr, name }));
  }
  const AVC = ['#0b4d27', '#1d4ed8', '#7c3aed', '#b45309', '#0e7490', '#be185d', '#15803d', '#4338ca'];
  const avc = t => AVC[[...String(t)].reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length];
  const kb = n => !n ? '0 KB' : n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const fIc = n => /\.pdf$/i.test(n) ? '📕' : /\.xlsx?$|\.csv$/i.test(n) ? '📗' : /\.(png|jpe?g|gif|webp)$/i.test(n) ? '🖼' : /\.docx?$/i.test(n) ? '📘' : /\.zip$/i.test(n) ? '🗜' : '📄';

  /* the e-mail window. o: { title, to, cc, subject, body, attach:[{k,label,on,make:async()=>({name,type,blob})}], pick, onSent(to) } */
  function mailDialog(o) {
    const c = mailCfg(), sig = c.sig ? '\n\n' + c.sig : '', ok = canSend(), MAX = 3 * 1024 * 1024;
    const ccInit = o.cc != null ? o.cc : list([c.cc, myMail()].filter(Boolean).join(';')).filter((x, i, a) => a.indexOf(x) === i).join('; ');
    const me_ = me(), from = ok ? (c.method === 'flow' ? 'the company Power Automate flow' : (myMail() || 'your Microsoft 365 account')) : 'your mail app / Outlook';
    const sub = ok ? (c.method === 'flow' ? 'Sent by the company Power Automate flow' : 'Sent from your own Microsoft 365 mailbox') : c.method === 'mailapp' ? 'Direct sending is off — Outlook draft or your mail app' : 'Not connected to Microsoft 365 (demo data) — Outlook draft or your mail app';
    const pill = ok ? (c.method === 'flow' ? '⚡ sent by Power Automate' : '📤 saved in your Outlook Sent Items') : '📨 opens in Outlook / your mail app';
    const AB = book();
    const w = win({ key: 'mail', icon: '✉', title: o.title && o.title !== 'New e-mail' ? 'E-mail — ' + o.title : 'New e-mail', sub, w: 760, h: 760,
      body: `<div class="em">
        <div class="em-from"><span class="em-av" style="background:${avc(me_)}">${esc((me_ || '?')[0].toUpperCase())}</span><div class="em-fx"><small>From</small><b data-notr>${esc(me_)}</b> <span class="em-addr" data-notr>&lt;${esc(from)}&gt;</span></div><span class="em-pill">${pill}</span></div>
        <div class="em-row" data-row="to"><label>To</label><div class="em-chips" data-box="to"><input type="text" class="em-in" data-in="to" list="emBook" placeholder="Name or e-mail — press Enter" autocomplete="off"></div><button type="button" class="em-cc" data-a="cc">+ Cc</button></div>
        <div class="em-row" data-row="cc" hidden><label>Cc</label><div class="em-chips" data-box="cc"><input type="text" class="em-in" data-in="cc" list="emBook" placeholder="Name or e-mail" autocomplete="off"></div></div>
        <datalist id="emBook">${AB.map(x => `<option value="${esc(x.addr)}">${esc(x.name)}</option>`).join('')}</datalist>
        <input type="text" class="em-subj" id="rmSu" value="${esc(o.subject || '')}" placeholder="Subject">
        <textarea class="em-body" id="rmBo" placeholder="Write your message…">${esc((o.body || '') + sig)}</textarea>
        <label class="em-drop" id="emDrop"><span class="em-clip">📎</span><span class="em-dx"><span><b>Attach files</b> — drop them here or <u>browse</u></span><span class="em-bar"><i id="emBarI"></i></span><small id="emSize">0 KB of 3 MB</small></span><input type="file" id="rmPick" multiple hidden></label>
        <div class="em-files" id="emFiles"></div></div>`,
      foot: [{ label: '✉ Send', cls: 'success', onClick: () => run(ok ? 'send' : 'app') }, { label: 'Cancel', cls: 'ghost' }, { label: '📨 Outlook draft', cls: 'secondary', onClick: () => run('eml') }, ...(ok ? [{ label: '✉ Mail app', cls: 'secondary', onClick: () => run('app') }] : [])] });
    w.el.classList.add('sw-em');
    const st = w.status; w.q('.sw-st').insertAdjacentHTML('afterend', '<span class="em-kh">Ctrl + Enter to send</span>');
    const G = (o.attach || []).map(a => ({ a, on: !!a.on, name: (o.title || 'document') + '.' + (a.k === 'xl' ? 'xlsx' : 'pdf') })), P = [];
    const total = () => P.reduce((t, f) => t + f.size, 0);
    /* ---- recipient chips ---- */
    const R = { to: [], cc: [] };
    const resolve = t => { t = String(t || '').trim().replace(/^["'<]+|[">']+$/g, ''); if (!t) return null; const m = /<([^>]+)>/.exec(t); if (m) t = m[1];
      if (EMAIL.test(t)) { const hit = AB.find(x => x.addr === t.toLowerCase()); return { addr: t.toLowerCase(), name: hit ? hit.name : '', ok: true }; }
      const L = lc => String(lc || '').toLowerCase(), hit = AB.find(x => L(x.name) === L(t)) || AB.filter(x => L(x.name).includes(L(t)));
      if (Array.isArray(hit)) return hit.length === 1 ? { addr: hit[0].addr, name: hit[0].name, ok: true } : { addr: t, name: '', ok: false };
      return hit ? { addr: hit.addr, name: hit.name, ok: true } : { addr: t, name: '', ok: false }; };
    const paintChips = k => { const box = w.q(`[data-box="${k}"]`), inp = box.querySelector('.em-in'); box.querySelectorAll('.em-chip').forEach(x => x.remove());
      R[k].forEach((r, i) => inp.insertAdjacentHTML('beforebegin', `<span class="em-chip${r.ok ? '' : ' bad'}" title="${esc(r.name ? r.name + ' <' + r.addr + '>' : r.addr)}" data-notr><span class="em-ca" style="background:${r.ok ? avc(r.addr) : '#dc2626'}">${esc((r.name || r.addr)[0].toUpperCase())}</span>${esc(r.ok ? r.addr : r.addr)}<button type="button" data-x="${k}:${i}" title="Remove">×</button></span>`)); check(); };
    const addTxt = (k, txt) => { String(txt || '').split(/[;,\n]+/).map(x => x.trim()).filter(Boolean).forEach(t => { const r = resolve(t); if (r && !R[k].some(x => x.addr === r.addr)) R[k].push(r); }); paintChips(k); };
    ['to', 'cc'].forEach(k => { const inp = w.q(`[data-in="${k}"]`);
      inp.addEventListener('keydown', e => { if (['Enter', 'Tab', ',', ';'].includes(e.key) && inp.value.trim()) { e.preventDefault(); addTxt(k, inp.value); inp.value = ''; } else if (e.key === 'Backspace' && !inp.value && R[k].length) { R[k].pop(); paintChips(k); } });
      inp.addEventListener('blur', () => { if (inp.value.trim()) { addTxt(k, inp.value); inp.value = ''; } });
      inp.addEventListener('input', () => { if (/[;,]$/.test(inp.value)) { addTxt(k, inp.value); inp.value = ''; } else if (AB.some(x => x.addr === inp.value.trim().toLowerCase())) { addTxt(k, inp.value); inp.value = ''; } });
      inp.addEventListener('paste', e => { const t = (e.clipboardData || window.clipboardData).getData('text'); if (/[;,\n]/.test(t)) { e.preventDefault(); addTxt(k, t); } });
      w.q(`[data-box="${k}"]`).addEventListener('click', e => { if (e.target === e.currentTarget) inp.focus(); }); });
    addTxt('to', o.to || ''); addTxt('cc', ccInit); if (R.cc.length) w.q('[data-row="cc"]').hidden = false, w.q('[data-a="cc"]').hidden = true;
    w.el.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) { const [k, i] = x.dataset.x.split(':'); R[k].splice(+i, 1); paintChips(k); return; }
      if (e.target.closest('[data-a="cc"]')) { w.q('[data-row="cc"]').hidden = false; w.q('[data-a="cc"]').hidden = true; w.q('[data-in="cc"]').focus(); }
      const f = e.target.closest('[data-f]'); if (f) { const [t, i] = f.dataset.f.split(':'); if (t === 'g') { G[+i].on = !G[+i].on; } else P.splice(+i, 1); files(); } });
    /* ---- attachments: the document (PDF / Excel, made when sending) + files picked or dropped ---- */
    function files() {
      w.q('#emFiles').innerHTML = G.map((g, i) => `<span class="em-file${g.on ? '' : ' off'}" title="${g.on ? 'Click × to leave it out' : 'Click to attach'}"><span>${fIc(g.name)}</span><b data-notr>${esc(g.name)}</b><small>${g.on ? 'made when sending' : 'not attached'}</small><button type="button" data-f="g:${i}">${g.on ? '×' : '＋'}</button></span>`).join('')
        + P.map((f, i) => `<span class="em-file"><span>${fIc(f.name)}</span><b data-notr>${esc(f.name)}</b><small>${kb(f.size)}</small><button type="button" data-f="p:${i}" title="Remove">×</button></span>`).join('');
      const t = total(), pc = Math.min(100, t / MAX * 100); w.q('#emBarI').style.width = pc + '%'; w.q('#emBarI').style.background = t > MAX ? '#dc2626' : '#16a34a';
      w.q('#emSize').textContent = kb(t) + ' of 3 MB' + (G.some(g => g.on) ? ' + the document' : ''); check();
    }
    const addFiles = list_ => { [...list_].forEach(f => { if (!P.some(x => x.name === f.name && x.size === f.size)) P.push(f); }); files(); };
    w.q('#rmPick').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
    const dz = w.q('#emDrop'); ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('hot'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('hot'); }));
    dz.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
    w.el.querySelector('.sw-b').addEventListener('dragover', e => e.preventDefault()); w.el.querySelector('.sw-b').addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
    function check() { const bad = R.to.concat(R.cc).filter(r => !r.ok); if (bad.length) st('<span class="sw-err">No e-mail address found for: ' + esc(bad.map(r => r.addr).join(', ')) + ' — remove the red chip(s).</span>'); else if (total() > MAX && ok && c.method === 'graph') st('<span class="sw-err">The files are over 3 MB — remove some, or use 📨 Outlook draft.</span>'); else st(''); return !bad.length; }
    files();
    w.el.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(ok ? 'send' : 'app'); } });
    setTimeout(() => { const t = R.to.length ? w.q('#rmBo') : w.q('[data-in="to"]'); if (t) t.focus(); }, 60);
    let busy = false;
    async function run(kind) {
      if (busy) return; ['to', 'cc'].forEach(k => { const i = w.q(`[data-in="${k}"]`); if (i.value.trim()) { addTxt(k, i.value); i.value = ''; } });
      if (!check()) return;
      const m = { to: R.to.map(r => r.addr).join('; '), cc: R.cc.map(r => r.addr).join('; '), subject: w.q('#rmSu').value.trim(), text: w.q('#rmBo').value };
      if (kind === 'send' && !R.to.length) { w.q('[data-in="to"]').focus(); return st('<span class="sw-err">Enter at least one recipient.</span>'); }
      if (kind === 'send' && !m.subject && !m.text.trim()) return st('<span class="sw-err">Write a subject or a message.</span>');
      busy = true; w.btns(false); st('⏳ Preparing…');
      try {
        m.files = []; for (const g of G) if (g.on) m.files.push(await g.a.make()); P.forEach(f => m.files.push({ name: f.name, type: f.type || 'application/octet-stream', blob: f }));
        if (kind === 'eml') { const n = await emlDraft(m); w.close(); toast('📨 ' + n + ' downloaded — double-click it to open in Outlook, check and Send.', 'success', 8000); Activity.add('📧', 'Outlook draft: ' + m.subject); }
        else if (kind === 'app') { m.files.forEach(f => dl(f.blob, f.name)); w.close(); location.href = `mailto:${encodeURIComponent(m.to)}?cc=${encodeURIComponent(m.cc)}&subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.text + (m.files.length ? '\n\n[Attach: ' + m.files.map(f => f.name).join(', ') + ']' : ''))}`; }
        else { st('⏳ Sending…'); const r = await mailSend(m); st('<span class="sw-ok">✔ Sent to ' + esc(m.to) + '</span>'); setTimeout(() => w.close(), 900); toast('📧 ' + (m.subject || 'E-mail') + ': ' + r, 'success', 7000); Activity.add('📧', 'E-mailed ' + (m.subject || '') + ' to ' + m.to); }
        if (o.onSent && kind !== 'app') try { o.onSent(m.to); } catch (e) { }
      } catch (e) { st('<span class="sw-err">✘ ' + esc(e.message) + '</span>'); w.btns(true); } finally { busy = false; }
    }
    return w;
  }

  /* ================================================================ WHATSAPP */
  const userKey = () => String((Auth.user && (Auth.user.name || Auth.user._id)) || 'user').toLowerCase().replace(/[^a-z0-9@._-]/g, '_');
  const RK = () => LS_BASE + '_wa_reg_' + userKey(), BK = LS_BASE + '_wa_book', CK = LS_BASE + '_wa_cc';
  const getReg = () => jget(RK(), null);
  /* what RAB sent by WhatsApp (shown in 📤 Sent box) — kept on this device per user */
  const OUTK = () => LS_BASE + '_wa_out_' + userKey();
  function logOut(o) { const a = jget(OUTK(), []); a.push({ to: String(o.to || '').replace(/\D/g, ''), name: o.name || '', body: o.body || '', file: o.file || '', how: o.how || '', t: o.t || Date.now(), ok: o.ok !== false, err: o.err || '' }); jset(OUTK(), a.slice(-400)); }
  const outLog = () => jget(OUTK(), []);
  const regOk = r => !!(r && r.num && ((r.mode === 'gateway' && /^https:\/\//i.test(r.url || '')) || (r.mode !== 'gateway' && r.pid && r.token)));
  const ccDef = () => { try { return String(localStorage.getItem(CK) || '971').replace(/\D/g, '') || '971'; } catch (e) { return '971'; } };
  /* → digits with the country code, or '' when it does not look like a mobile number (0501234567 / 501234567 → 971501234567) */
  function normPhone(raw) {
    let d = String(raw || '').trim(); if (!d) return ''; const intl = /^(\+|00)/.test(d); d = d.replace(/\D/g, '');
    if (intl) d = d.replace(/^00/, ''); else if (d.startsWith('0')) d = ccDef() + d.replace(/^0+/, ''); else if (d.length <= 9) d = ccDef() + d;
    return d.length >= 8 && d.length <= 15 ? d : '';
  }
  const bookKey = s => String(s || '').trim().toLowerCase();
  const errOf = j => { const e = j && j.error; return e ? ((e.error_user_msg || e.message || 'error') + (e.code ? ' (#' + e.code + ')' : '')) : ''; };
  async function jfetch(url, opt) {
    let r, j = null, t = ''; try { r = await fetch(url, opt); } catch (e) { throw new Error('Could not reach ' + (url.split('/')[2] || 'the server') + ' — ' + (e.message || 'network / CORS') + '.'); }
    try { t = await r.text(); j = t ? JSON.parse(t) : {}; } catch (e) { j = { raw: t }; }
    if (!r.ok) { const m = errOf(j) || (j && (j.message || j.error)) || ('HTTP ' + r.status); const er = new Error(typeof m === 'string' ? m : JSON.stringify(m)); er.code = j && j.error && j.error.code; throw er; } return j;
  }
  const meta = reg => ({ base: 'https://graph.facebook.com/' + (reg.ver || 'v21.0') + '/' + encodeURIComponent(reg.pid), H: { Authorization: 'Bearer ' + reg.token } });
  async function sendTpl(reg, to, title) {
    const { base, H } = meta(reg), tp = { name: reg.tpl, language: { code: reg.tplLang || 'en' } };
    if (reg.tplVar) tp.components = [{ type: 'body', parameters: [{ type: 'text', text: String(title || 'Document').slice(0, 60) }] }];
    const j = await jfetch(base + '/messages', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'template', template: tp }) });
    return { id: j.messages && j.messages[0] && j.messages[0].id, how: 'template' };
  }
  /* one message: f = { name, blob, file, type } or null for text only */
  async function sendOne(reg, to, f, text, title) {
    if (reg.mode === 'gateway') {
      const h = { 'Content-Type': 'application/json' }; if (reg.token) h.Authorization = 'Bearer ' + reg.token; if (f && !f.b64) f.b64 = await b64(f.blob);
      const j = await jfetch(reg.url, { method: 'POST', headers: h, body: JSON.stringify(Object.assign({ from: reg.num, to, message: text }, f ? { fileName: f.name, mimeType: f.type, fileBase64: f.b64 } : {})) }); return { id: j && (j.id || j.messageId), how: f ? 'file' : 'text' };
    }
    const { base, H } = meta(reg);
    try {
      let body;
      if (f) {
        if (!f.mediaId || f.mediaFor !== reg.pid) { const fd = new FormData(); fd.append('messaging_product', 'whatsapp'); fd.append('type', f.type); fd.append('file', f.file, f.name); const u = await jfetch(base + '/media', { method: 'POST', headers: H, body: fd }); if (!u.id) throw new Error('The file upload gave no media id.'); f.mediaId = u.id; f.mediaFor = reg.pid; }
        const img = /^image\//.test(f.type); body = { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: img ? 'image' : 'document', [img ? 'image' : 'document']: img ? { id: f.mediaId, caption: String(text || '').slice(0, 1000) } : { id: f.mediaId, filename: f.name, caption: String(text || '').slice(0, 1000) } };
      } else body = { messaging_product: 'whatsapp', recipient_type: 'individual', to, type: 'text', text: { body: String(text || '').slice(0, 4000), preview_url: false } };
      const j = await jfetch(base + '/messages', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, H), body: JSON.stringify(body) });
      return { id: j.messages && j.messages[0] && j.messages[0].id, how: f ? 'file' : 'text' };
    } catch (e) {
      /* outside the 24-hour window WhatsApp only accepts an approved template */
      if ((e.code === 131047 || e.code === 131026 || /re-?engage|24 ?hour|template/i.test(e.message)) && reg.tpl) return sendTpl(reg, to, title);
      throw e;
    }
  }

  /* ⚙ My WhatsApp number */
  function regDialog(after) {
    const r = getReg() || { mode: 'cloud', ver: 'v21.0', tplLang: 'en' };
    const w = win({ key: 'wareg', icon: '⚙', title: 'My WhatsApp number', sub: 'kept on this device for ' + me(), w: 680, h: 640,
      body: `<div class="sw-main sw-one"><div class="sw-note">Register the WhatsApp number documents are sent <b>from</b>. WhatsApp allows automatic sending only through its <b>Business platform</b>, so the number must be connected there once.</div>
        <div class="sw-row"><label>My WhatsApp number</label><input type="tel" id="wrNum" value="${esc(r.num || '')}" placeholder="+971 50 123 4567"></div>
        <div class="sw-row"><label>Connection</label><select id="wrMode" data-nosearch><option value="cloud"${r.mode !== 'gateway' ? ' selected' : ''}>WhatsApp Business Cloud API (Meta)</option><option value="gateway"${r.mode === 'gateway' ? ' selected' : ''}>My own gateway / relay URL (HTTPS)</option></select></div>
        <div id="wrCloud"><div class="sw-row"><label>Phone number ID</label><input type="text" id="wrPid" value="${esc(r.pid || '')}" placeholder="Meta for Developers → WhatsApp → API Setup"></div>
          <div class="sw-row"><label>Access token</label><input type="password" id="wrTok" value="${esc(r.mode !== 'gateway' ? r.token || '' : '')}" autocomplete="off" placeholder="permanent System User token (whatsapp_business_messaging)"></div>
          <div class="sw-row"><label>Template</label><div style="display:flex;gap:6px;flex:1"><input type="text" id="wrTpl" value="${esc(r.tpl || '')}" placeholder="optional — e.g. document_notice (24-hour rule)" style="flex:1"><input type="text" id="wrLang" value="${esc(r.tplLang || 'en')}" style="width:70px" title="template language code"></div></div>
          <div class="sw-row"><label></label><label class="sw-chk"><input type="checkbox" id="wrVar"${r.tplVar ? ' checked' : ''}> the template has one variable {{1}} (the document title)</label></div></div>
        <div id="wrGw" style="display:none"><div class="sw-row"><label>Gateway URL</label><input type="text" id="wrUrl" value="${esc(r.url || '')}" placeholder="https://…"></div><div class="sw-row"><label>Token</label><input type="password" id="wrGt" value="${esc(r.mode === 'gateway' ? r.token || '' : '')}" autocomplete="off" placeholder="optional, sent as Bearer"></div>
          <p class="muted">RAB POSTs JSON <code>{from, to, message, fileName, mimeType, fileBase64}</code> to this URL.</p></div>
        <p class="muted" style="line-height:1.5">The token is stored in this browser only, so use a token that can send messages and nothing else. A number already used in the normal WhatsApp app has to be moved to the Business platform first.</p></div>`,
      foot: [{ label: '🗑 Remove', cls: 'ghost', onClick: () => { try { localStorage.removeItem(RK()); } catch (x) { } toast('WhatsApp number removed from this device'); done(); } },
        { label: 'Cancel', cls: 'ghost' }, { label: '📨 Save + send a test to my number', cls: 'secondary', onClick: () => save(true) }, { label: '✔ Save', cls: 'success', onClick: () => save(false) }] });
    const q = w.q, vis = () => { const g = q('#wrMode').value === 'gateway'; q('#wrCloud').style.display = g ? 'none' : ''; q('#wrGw').style.display = g ? '' : 'none'; }; vis(); q('#wrMode').onchange = vis;
    const read = () => q('#wrMode').value === 'gateway' ? { mode: 'gateway', num: q('#wrNum').value.trim(), url: q('#wrUrl').value.trim(), token: q('#wrGt').value.trim() }
      : { mode: 'cloud', num: q('#wrNum').value.trim(), pid: q('#wrPid').value.replace(/\D/g, ''), token: q('#wrTok').value.trim(), ver: 'v21.0', tpl: q('#wrTpl').value.trim(), tplLang: q('#wrLang').value.trim() || 'en', tplVar: q('#wrVar').checked };
    const bad = r => !normPhone(r.num) ? 'Enter your WhatsApp number with the country code.' : !regOk(r) ? (r.mode === 'gateway' ? 'The gateway URL must start with https://' : 'Enter the Phone number ID and the access token.') : '';
    function done() { w.close(); if (typeof after === 'function') after(); }
    async function save(test) {
      const r = read(), er = bad(r); if (er) return w.status('<span class="sw-err">' + esc(er) + '</span>');
      r.num = '+' + normPhone(r.num); jset(RK(), r); if (!test) { toast('✔ WhatsApp number saved on this device', 'success'); return done(); }
      w.btns(false); w.status('⏳ Sending a test message…');
      try { await sendOne(r, normPhone(r.num), null, (company().CompanyFullName || 'RAB') + ' — test: your WhatsApp number is registered in RAB ✔', 'RAB test'); w.status('<span class="sw-ok">✔ Test sent to ' + esc(r.num) + ' — check your WhatsApp. Saved.</span>'); setTimeout(done, 1600); }
      catch (x) { w.status('<span class="sw-err">✘ ' + esc(x.message) + '</span> — saved anyway; correct and test again.'); w.btns(true); }
    }
  }
  const fromHtml = () => { const r = getReg(); return regOk(r) ? `📱 Sending from <b>+${esc(normPhone(r.num))}</b> <span class="muted">(${r.mode === 'gateway' ? 'gateway' : 'WhatsApp Business Cloud API'})</span> · <a href="#" data-w="reg">change</a>`
    : `<span class="sw-warn">⚠ Your WhatsApp number is not registered yet — 🚀 Send now needs it.</span> <button type="button" class="success small" data-w="reg">⚙ Register my number</button>`; };

  /* the WhatsApp window. o: { title, name, phone, text, make: async()=>({name,type,blob}) | null } */
  function waDialog(o) {
    const book = jget(BK, {}), rec = [{ name: o.name || '', phone: o.phone || book[bookKey(o.name)] || '', on: true }];
    const prev = jget(LS_BASE + '_wa_last', []); let fileP = null, f = null;
    const w = win({ key: 'wa', icon: '🟢', title: 'WhatsApp', sub: o.title || '', w: 940, h: 620,
      body: `<div class="sw-grid"><div class="sw-main">
          <div id="waFrom" class="wa-from">${fromHtml()}</div>
          <div class="sw-sec"><label>Recipients <small>— 050… becomes +${esc(ccDef())} 50…</small></label><table class="wa-rec"><tbody id="waRec"></tbody></table>
            <div class="wa-add"><button type="button" class="ghost small" data-w="add">＋ Add a number</button>${prev.length ? '<span class="muted">recent:</span>' + prev.slice(0, 5).map(p => `<button type="button" class="wa-chip" data-w="pick" data-p="${esc(p.phone)}" data-n="${esc(p.name)}">${esc(p.name || '+' + p.phone)}</button>`).join('') : ''}</div></div>
          <div class="sw-msg"><label>Message${o.make ? ' <small>— sent with the PDF</small>' : ''}</label><textarea id="waMsg">${esc(o.text || '')}</textarea></div></div>
        <aside class="sw-side">${o.make ? `<div class="sw-card"><h5>📎 Attachment</h5><div class="sw-file on"><span class="sw-fi">📄</span><span><b>PDF</b><small>${esc(o.title || '')}.pdf</small></span></div></div>` : ''}
          <div class="sw-card"><h5>📤 Two ways to send</h5><p><b>🚀 Send now</b> — ${o.make ? 'the PDF goes' : 'the message goes'} from your registered number to every ticked recipient.</p><p><b>💬 Open chat</b> — WhatsApp opens with the message ready${o.make ? '; the PDF is downloaded to attach with 📎' : ''}.</p></div></aside></div>`,
      foot: [{ label: 'Close', cls: 'ghost' }, { label: '💬 Open chat', cls: 'secondary', onClick: () => openChat() }, { label: '🚀 Send now', cls: 'success', onClick: () => sendAll() }] });
    const st = w.status, b = w.el;
    const paint = () => { w.q('#waRec').innerHTML = rec.map((r, i) => { const n = normPhone(r.phone), bad = r.phone && !n; return `<tr data-i="${i}"><td style="width:26px"><input type="checkbox" data-w="on"${r.on ? ' checked' : ''}></td><td><input type="text" data-w="nm" value="${esc(r.name)}" placeholder="Name"></td><td><input type="tel" data-w="ph" value="${esc(r.phone)}" placeholder="050 123 4567" class="${bad ? 'bad' : ''}"></td><td class="wa-res">${r.res || (n ? '+' + n : bad ? '<span class="sw-err">not a mobile number</span>' : '')}</td><td style="width:30px">${rec.length > 1 ? '<button type="button" class="ghost small" data-w="del" title="Remove">✕</button>' : ''}</td></tr>`; }).join(''); };
    paint();
    b.addEventListener('input', e => { const t = e.target, tr = t.closest('tr[data-i]'); if (!tr) return; const r = rec[+tr.dataset.i]; if (t.dataset.w === 'ph') { r.phone = t.value; const n = normPhone(r.phone); t.classList.toggle('bad', !!(r.phone && !n)); tr.children[3].innerHTML = n ? '+' + n : r.phone ? '<span class="sw-err">not a mobile number</span>' : ''; } if (t.dataset.w === 'nm') r.name = t.value; });
    b.addEventListener('click', e => {
      const t = e.target.closest('[data-w]'); if (!t) return; const a = t.dataset.w, tr = t.closest('tr[data-i]');
      if (a === 'reg') { e.preventDefault(); return regDialog(() => { const x = w.q('#waFrom'); if (x) x.innerHTML = fromHtml(); }); }
      if (a === 'add') { rec.push({ name: '', phone: '', on: true }); paint(); const x = w.qa('#waRec input[data-w=ph]').pop(); if (x) x.focus(); return; }
      if (a === 'pick') { rec.push({ name: t.dataset.n, phone: t.dataset.p, on: true }); return paint(); }
      if (a === 'del' && tr) { rec.splice(+tr.dataset.i, 1); return paint(); }
      if (a === 'on' && tr) rec[+tr.dataset.i].on = t.checked;
    });
    async function prepare() { if (!o.make) return null; if (f) return f; if (!fileP) { st('⏳ Preparing the PDF…'); fileP = o.make(); } const x = await fileP; f = Object.assign({}, x, { file: new File([x.blob], x.name, { type: x.type }) }); return f; }
    const remember = (r, n) => { const bk = jget(BK, {}); if (r.name) bk[bookKey(r.name)] = r.phone; jset(BK, bk); const L = jget(LS_BASE + '_wa_last', []).filter(x => x.phone !== n); L.unshift({ name: r.name, phone: n }); jset(LS_BASE + '_wa_last', L.slice(0, 8)); };
    let sending = false;
    async function sendAll() {
      if (sending) return; const reg = getReg(); if (!regOk(reg)) return regDialog(() => { const x = w.q('#waFrom'); if (x) x.innerHTML = fromHtml(); });
      const todo = rec.map(r => ({ r, n: normPhone(r.phone) })).filter(x => x.r.on && x.n && x.r.res !== '✔ sent'); if (!todo.length) return st('<span class="sw-warn">⚠ Tick at least one recipient with a valid mobile number.</span>');
      sending = true; w.btns(false); let ok = 0, bad = 0;
      try {
        const file = await prepare(), text = w.q('#waMsg').value;
        for (const x of todo) {
          st('🚀 Sending to <b>' + esc(x.r.name || '+' + x.n) + '</b> (' + (ok + bad + 1) + ' of ' + todo.length + ')…');
          try { const res = await sendOne(reg, x.n, file, text, o.title); x.r.res = res.how === 'template' ? '✔ notice template only' : '✔ sent'; ok++; remember(x.r, x.n); logOut({ to: x.n, name: x.r.name, body: text, file: file && file.name, how: res.how }); Activity.add('🟢', (o.title || 'Message') + ' → WhatsApp ' + (x.r.name || '+' + x.n)); }
          catch (e) { x.r.res = '<span class="sw-err">✘ ' + esc(e.message) + '</span>'; bad++; logOut({ to: x.n, name: x.r.name, body: text, file: file && file.name, ok: false, err: e.message }); }
          paint(); await sleep(400);
        }
        st((ok ? '<span class="sw-ok">✔ ' + ok + ' accepted by WhatsApp</span>' : '') + (ok && bad ? ' · ' : '') + (bad ? '<span class="sw-err">✘ ' + bad + ' failed — fix and press Send now again (only unsent ones are repeated).</span>' : '') + (ok && !bad ? ' — from +' + esc(normPhone(reg.num)) + '.' : ''));
        if (ok && !bad) setTimeout(() => w.close(), 1800);
      } catch (e) { st('<span class="sw-err">✘ ' + esc(e.message) + '</span>'); }
      finally { sending = false; w.btns(true); }
    }
    async function openChat() {
      const r = rec.find(x => x.on && normPhone(x.phone)) || rec.find(x => normPhone(x.phone)); const n = r ? normPhone(r.phone) : '';
      const text = w.q('#waMsg').value;
      try {
        const file = await prepare();
        if (file && navigator.canShare && navigator.canShare({ files: [file.file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { try { await navigator.share({ files: [file.file], text }); if (r) remember(r, n); return; } catch (e) { if (e.name === 'AbortError') return; } }
        if (file) dl(file.blob, file.name);
        window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(text), '_blank', 'noopener'); if (r && n) remember(r, n);
        st('💬 WhatsApp opened' + (n ? ' for +' + n : '') + '.' + (file ? ' <b>' + esc(file.name) + '</b> was downloaded — in the chat click <b>📎 Attach → Document</b> and Send.' : ''));
        Activity.add('🟢', (o.title || 'Message') + ' → WhatsApp chat' + (n ? ' +' + n : ''));
      } catch (e) { st('<span class="sw-err">✘ ' + esc(e.message) + '</span>'); }
    }
    return w;
  }

  /* ================================================================ SETTINGS CARD */
  function settingsCard(v) {
    if (!v || v.querySelector('#msgSetCard')) return; const c = mailCfg(), adm = Auth.isAdmin(), r = getReg();
    const card = document.createElement('div'); card.className = 'card'; card.id = 'msgSetCard';
    card.innerHTML = `<div class="card-header"><div class="card-title">📧 E-mail &amp; 🟢 WhatsApp <span class="hint" style="font-weight:400">— how RAB sends invoices, vouchers, statements and reports</span></div></div>
      <div class="msg-cols"><div><h4>📧 E-mail ${adm ? '<span class="badge role-admin">ADMIN · ALL USERS</span>' : ''}</h4>
        ${adm ? `<div class="form-group"><label>Sending method</label><select id="msMethod" data-nosearch><option value="graph"${c.method === 'graph' ? ' selected' : ''}>Microsoft 365 — from each user's own mailbox (Graph sendMail)</option><option value="flow"${c.method === 'flow' ? ' selected' : ''}>Power Automate flow (HTTP POST URL)</option><option value="mailapp"${c.method === 'mailapp' ? ' selected' : ''}>Mail app / Outlook draft only (no direct sending)</option></select></div>
          <div class="form-group" id="msFlowRow"><label>Power Automate HTTP POST URL <span class="hint">trigger “When an HTTP request is received”</span></label><input type="text" id="msFlow" value="${esc(c.flowUrl)}" placeholder="https://prod-00.uaenorth.logic.azure.com/workflows/…/invoke?…"></div>
          <div class="form-group"><label>Default Cc <span class="hint">added to every e-mail (with the sender's own address)</span></label><input type="text" id="msCc" value="${esc(c.cc)}" placeholder="accounts@company.ae"></div>
          <div class="form-group"><label>Signature <span class="hint">added under every message</span></label><textarea id="msSig" rows="3" placeholder="Kind regards,&#10;RAB Administration Business&#10;+971 …">${esc(c.sig)}</textarea></div>
          <div class="btn-row"><button type="button" class="success" id="msSave">💾 Save for all users</button><button type="button" class="secondary" id="msTest">🧪 Send a test e-mail</button></div>
          <div class="muted" style="margin-top:8px;line-height:1.5">Microsoft 365 needs the delegated permission <b>Mail.Send</b> (with admin consent) in the Rab app registration. The flow receives JSON <code>{to, cc, subject, bodyHtml, sender, attachments:[{name, contentType, contentBase64}]}</code>.</div>`
        : `<div class="card-desc">Method: <b>${esc(methodName(c.method))}</b>${c.cc ? ' · default Cc ' + esc(c.cc) : ''} — set by an administrator.</div><div class="btn-row"><button type="button" class="secondary" id="msTest">🧪 Send me a test e-mail</button></div>`}
        <div id="msMsg" class="status-msg" style="margin-top:8px"></div></div>
      <div><h4>🟢 WhatsApp <span class="badge">YOUR OWN NUMBER</span></h4>
        <div class="card-desc" id="wsState">${regOk(r) ? `✔ Registered: <b>+${esc(normPhone(r.num))}</b> (${r.mode === 'gateway' ? 'own gateway' : 'WhatsApp Business Cloud API'})` : '✖ No WhatsApp number registered on this device — documents can still go through 💬 Open chat.'}</div>
        <div class="btn-row"><button type="button" class="success" id="wsReg">⚙ ${regOk(r) ? 'Change' : 'Register'} my WhatsApp number</button></div>
        <div class="form-group" style="max-width:260px;margin-top:10px"><label>Default country code <span class="hint">for numbers typed as 050…</span></label><input type="text" id="wsCc" value="${esc(ccDef())}" inputmode="numeric"></div>
        <div class="btn-row"><button type="button" class="ghost small" id="wsBook">🗑 Forget the numbers saved on this device (${Object.keys(jget(BK, {})).length})</button></div>
        <div class="muted" style="margin-top:8px;line-height:1.5">Each user registers the number documents are sent <b>from</b> (kept on this device only). Without it, 💬 Open chat still opens WhatsApp with the message and downloads the PDF to attach.</div></div></div>`;
    const anchor = v.querySelector('#aiSetCard') || v.querySelector('#orbLookCard'); if (anchor) anchor.insertAdjacentElement('beforebegin', card); else v.appendChild(card);
    const q = s => card.querySelector(s), msg = (t, k) => { const e = q('#msMsg'); e.className = 'status-msg ' + (k || 'info'); e.innerHTML = t; };
    const read = () => ({ method: q('#msMethod').value, flowUrl: q('#msFlow').value.trim(), cc: q('#msCc').value.trim(), sig: q('#msSig').value.replace(/\s+$/, '') });
    if (adm) {
      const vis = () => { q('#msFlowRow').style.display = q('#msMethod').value === 'flow' ? '' : 'none'; }; vis(); q('#msMethod').onchange = vis;
      q('#msSave').onclick = async () => { const o = read(); if (o.method === 'flow' && !/^https:\/\//i.test(o.flowUrl)) return msg('⚠ Paste the flow’s HTTP POST URL (https://…).', 'warn'); const bad = list(o.cc).filter(x => !EMAIL.test(x)); if (bad.length) return msg('⚠ Not a valid e-mail address: ' + esc(bad.join(', ')), 'warn');
        try { await saveMailCfg(o); msg('✔ Saved for all users (RAB_SystemSettings · ' + RS + ').', 'success'); } catch (e) { msg('✘ ' + esc(e.message), 'error'); } };
    }
    q('#msTest').onclick = async () => {
      const to = prompt('Send the test e-mail to:', myMail() || ''); if (!to) return; msg('⏳ Sending…');
      try { if (adm) await saveMailCfg(read()); msg('✔ Test e-mail ' + esc(await mailSend({ to, cc: '', subject: (company().CompanyFullName || 'RAB') + ' — test e-mail', text: 'This is a test e-mail from the RAB Sales & Expenses System.' + (mailCfg().sig ? '\n\n' + mailCfg().sig : ''), files: [] })) + '.', 'success'); }
      catch (e) { msg('✘ ' + esc(e.message), 'error'); }
    };
    q('#wsReg').onclick = () => regDialog(() => { const x = card; x.remove(); settingsCard(v); });
    q('#wsCc').onchange = () => { const d = q('#wsCc').value.replace(/\D/g, ''); try { localStorage.setItem(CK, d || '971'); } catch (e) { } q('#wsCc').value = d || '971'; toast('Default country code: +' + (d || '971')); };
    q('#wsBook').onclick = async () => { if (!(await confirmBox('Forget the WhatsApp numbers saved on this device?', 'Forget'))) return; try { localStorage.removeItem(BK); localStorage.removeItem(LS_BASE + '_wa_last'); } catch (e) { } card.remove(); settingsCard(v); };
  }
  { const r0 = route; route = async function () { await r0.apply(this, arguments); try { if (Nav.cur && Nav.cur.id === 'settings') settingsCard($('#view-settings')); } catch (e) { console.warn(e); } }; }

  /* styles */
  const st = document.createElement('style');
  st.textContent = `
    .sw{position:fixed;display:flex;flex-direction:column;background:var(--card,#fff);color:var(--text,#0f172a);border-radius:16px;overflow:hidden;box-shadow:0 30px 80px -20px rgba(15,23,42,.55),0 0 0 1px rgba(15,23,42,.08);min-width:300px;min-height:220px;animation:swIn .16s ease-out}
    @keyframes swIn{from{opacity:0;transform:translateY(8px) scale(.985)}to{opacity:1;transform:none}}
    .sw.drag{user-select:none}.sw.drag *{pointer-events:none}.sw.drag .sw-h,.sw.drag .sw-r{pointer-events:auto}
    .sw.max{left:12px!important;top:12px!important;width:calc(100vw - 24px)!important;height:calc(100vh - 24px)!important}
    .sw-h{display:flex;align-items:center;gap:10px;padding:12px 14px 12px 18px;background:var(--acc-grad,linear-gradient(120deg,#0b4d27,#14713a));color:#fff;border-bottom:2px solid var(--rab-gold,#c9a227);cursor:move;user-select:none;flex:none}
    .sw.max .sw-h{cursor:default}
    .sw-ic{font-size:20px;line-height:1}.sw-t{flex:1;min-width:0;display:flex;flex-direction:column}.sw-t b{font-size:15.5px;font-weight:700}.sw-t small{font-size:12px;opacity:.85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .sw-c{width:30px;height:30px;border-radius:8px;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.14);color:#fff;font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0}
    .sw-c:hover{background:rgba(255,255,255,.3)}.sw-x{background:#dc2626;border-color:rgba(255,255,255,.85)}.sw-x:hover{background:#b91c1c}
    .sw-b{flex:1;min-height:0;overflow:auto;padding:16px 18px;background:var(--bg-soft,#f6f8f7)}
    .sw-f{flex:none;display:flex;align-items:center;gap:12px;padding:12px 18px;border-top:1px solid var(--border,#e2e8f0);background:var(--card,#fff);flex-wrap:wrap}
    .sw-st{flex:1;min-width:180px;font-size:12.5px;color:var(--muted,#64748b)}.sw-bt{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
    .sw-grid{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:16px;height:100%;min-height:100%}
    .sw-main{display:flex;flex-direction:column;gap:10px;min-height:0;background:var(--card,#fff);border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:14px 16px}
    .sw-one{min-height:auto}
    .sw-row{display:flex;align-items:center;gap:10px}.sw-row>label:first-child{width:92px;flex:none;font-weight:600;font-size:12.5px;color:var(--muted,#475569)}
    .sw-row input,.sw-row select{flex:1;min-width:0}
    .sw textarea,.sw input[type=text],.sw input[type=tel],.sw input:not([type]){unicode-bidi:plaintext}
    .sw input[type=tel]{padding:8px 12px;border:1px solid var(--border,#d6dde5);border-radius:8px;background:var(--card,#fff);color:inherit;font:inherit}
    .sw-msg{flex:1;display:flex;flex-direction:column;gap:6px;min-height:150px}.sw-msg label,.sw-sec>label{font-weight:600;font-size:12.5px;color:var(--muted,#475569)}.sw-msg small,.sw-sec small{font-weight:400}
    .sw-msg textarea{flex:1;min-height:120px;resize:none;line-height:1.5}
    .sw-side{display:flex;flex-direction:column;gap:12px}
    .sw-card{background:var(--card,#fff);border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:12px 14px;font-size:12.5px;line-height:1.5}
    .sw-card h5{margin:0 0 8px;font-size:12.5px;text-transform:uppercase;letter-spacing:.5px;color:var(--rab-green,#0b4d27)}.sw-card p{margin:6px 0 0;color:var(--muted,#64748b)}
    .sw-kv{display:flex;justify-content:space-between;gap:8px;padding:3px 0;border-bottom:1px dashed var(--border,#e2e8f0)}.sw-kv span{color:var(--muted,#64748b)}.sw-kv b{text-align:end;word-break:break-all}
    .sw-file{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--border,#e2e8f0);border-radius:10px;margin-bottom:6px;cursor:pointer;font-weight:400}
    .sw-file:has(input:checked),.sw-file.on{border-color:#16a34a;background:rgba(22,163,74,.07)}
    .sw-pick{border-style:dashed}.sw-fi{font-size:22px}.sw-file b{display:block;font-size:13px}.sw-file small{display:block;color:var(--muted,#64748b);font-size:11px;word-break:break-all}
    .sw-note{padding:10px 12px;border-radius:10px;background:rgba(201,162,39,.1);border:1px solid rgba(201,162,39,.45);font-size:12.5px;line-height:1.5}
    .sw-chk{display:flex;gap:6px;align-items:center;font-weight:400!important;width:auto!important;font-size:12.5px}
    .sw-r{position:absolute;z-index:2}.sw-r-n,.sw-r-s{left:10px;right:10px;height:7px;cursor:ns-resize}.sw-r-n{top:-3px}.sw-r-s{bottom:-3px}
    .sw-r-e,.sw-r-w{top:10px;bottom:10px;width:7px;cursor:ew-resize}.sw-r-e{right:-3px}.sw-r-w{left:-3px}
    .sw-r-ne,.sw-r-nw,.sw-r-se,.sw-r-sw{width:16px;height:16px}.sw-r-ne{top:-3px;right:-3px;cursor:nesw-resize}.sw-r-sw{bottom:-3px;left:-3px;cursor:nesw-resize}.sw-r-nw{top:-3px;left:-3px;cursor:nwse-resize}
    .sw-r-se{bottom:-2px;right:-2px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,var(--rab-gold,#c9a227) 50%,var(--rab-gold,#c9a227) 60%,transparent 60%,transparent 70%,var(--rab-gold,#c9a227) 70%,var(--rab-gold,#c9a227) 80%,transparent 80%)}
    .sw.max .sw-r{display:none}
    .sw-em .sw-b{background:var(--card,#fff);padding:14px 18px}
    .em{display:flex;flex-direction:column;gap:10px;min-height:100%}
    .em-from{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:12px;background:rgba(11,77,39,.06);border:1px solid rgba(11,77,39,.18)}
    .em-av,.em-ca{display:inline-flex;align-items:center;justify-content:center;color:#fff;font-weight:800;border-radius:50%;flex:none}.em-av{width:36px;height:36px;font-size:15px}
    .em-fx{flex:1;min-width:0;line-height:1.3}.em-fx small{display:block;color:var(--muted,#64748b);font-size:11px}.em-addr{color:var(--muted,#64748b);font-size:12.5px}
    .em-pill{font-size:11.5px;background:var(--card,#fff);border:1px solid rgba(11,77,39,.2);border-radius:999px;padding:4px 10px;white-space:nowrap;color:var(--rab-green,#0b4d27)}
    .em-row{display:flex;align-items:flex-start;gap:10px;border-bottom:1px solid var(--border,#e2e8f0);padding:4px 0 8px}.em-row[hidden]{display:none}.em-row>label{width:34px;flex:none;font-weight:700;font-size:13px;padding-top:7px;color:var(--muted,#475569)}
    .em-chips{flex:1;display:flex;flex-wrap:wrap;gap:6px;align-items:center;min-height:34px;cursor:text}
    .em-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 6px 3px 3px;border-radius:999px;background:rgba(29,78,216,.08);border:1px solid rgba(29,78,216,.25);font-size:12.5px;font-weight:600;color:var(--text,#1e293b);max-width:100%}
    .em-chip.bad{background:rgba(220,38,38,.07);border-color:rgba(220,38,38,.45);color:#b91c1c}.em-ca{width:20px;height:20px;font-size:10.5px}
    .em-chip button{border:0;background:transparent;color:inherit;opacity:.6;cursor:pointer;font-size:14px;line-height:1;padding:0 2px}.em-chip button:hover{opacity:1}
    .em-in{flex:1;min-width:160px;border:0!important;outline:0;background:transparent!important;box-shadow:none!important;padding:6px 2px!important;font:inherit;color:inherit;margin:0}
    .em-in::-webkit-calendar-picker-indicator{display:none!important}.em-cc{border:0;background:transparent;color:#4338ca;font-weight:700;cursor:pointer;padding:7px 4px;font-size:12.5px}.em-cc[hidden]{display:none}
    .em-subj{border:0!important;border-bottom:1px solid var(--border,#e2e8f0)!important;border-radius:0!important;box-shadow:none!important;font-size:17px!important;font-weight:700;padding:8px 2px!important;background:transparent!important;color:inherit;outline:0}
    .em-body{flex:1;min-height:170px;resize:none;border:1px solid var(--border,#e2e8f0);border-radius:12px;padding:12px 14px;font:inherit;line-height:1.55;background:var(--card,#fff);color:inherit}
    .em-drop{display:flex;align-items:center;gap:12px;padding:10px 16px;border:2px dashed var(--border,#cbd5e1);border-radius:12px;cursor:pointer;font-weight:400;transition:.15s}.em-drop:hover,.em-drop.hot{border-color:#16a34a;background:rgba(22,163,74,.06)}
    .em-clip{font-size:22px}.em-dx{display:flex;flex-direction:column;gap:3px;font-size:13px}.em-dx u{cursor:pointer}.em-bar{display:block;width:120px;height:5px;border-radius:9px;background:var(--border,#e2e8f0);overflow:hidden}.em-bar i{display:block;height:100%;width:0;background:#16a34a;transition:width .2s}.em-dx small{color:var(--muted,#64748b);font-size:11px}
    .em-files{display:flex;flex-wrap:wrap;gap:8px}.em-files:empty{display:none}
    .em-file{display:inline-flex;align-items:center;gap:7px;padding:6px 8px 6px 10px;border-radius:10px;border:1px solid var(--border,#e2e8f0);background:var(--bg-soft,#f8fafc);font-size:12.5px;max-width:100%}
    .em-file b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:240px}.em-file small{color:var(--muted,#64748b);font-size:11px;white-space:nowrap}
    .em-file button{border:0;background:transparent;cursor:pointer;opacity:.6;font-size:14px;color:inherit;padding:0 3px}.em-file button:hover{opacity:1}.em-file.off{border-style:dashed;opacity:.65}
    .em-kh{font-size:11.5px;color:var(--muted,#64748b);white-space:nowrap}
    .sw-em .sw-bt{justify-content:flex-start;order:0}.sw-em .sw-st{order:1;flex:1}.sw-em .em-kh{order:2}
    .sw-ok{color:#16a34a;font-weight:600}.sw-err{color:#dc2626}.sw-warn{color:#b45309}
    #swDock{position:fixed;bottom:12px;right:12px;z-index:2147483000;display:flex;gap:8px;flex-wrap:wrap-reverse;justify-content:flex-end}
    .sw-tab{border:0;border-radius:999px;padding:9px 16px;background:var(--acc-grad,#0b4d27);color:#fff;font-weight:700;box-shadow:0 10px 24px -8px rgba(0,0,0,.5);border-bottom:2px solid var(--rab-gold,#c9a227);cursor:pointer}
    .wa-from{padding:9px 12px;border-radius:10px;background:rgba(37,211,102,.09);border:1px solid rgba(37,211,102,.35);font-size:13px}
    .wa-rec{width:100%;border-collapse:collapse;margin:6px 0}.wa-rec td{padding:3px 4px;vertical-align:middle}.wa-rec input[type=text],.wa-rec input[type=tel]{width:100%;padding:7px 10px;border:1px solid var(--border,#d6dde5);border-radius:8px;background:var(--card,#fff);color:inherit}
    .wa-rec input.bad{border-color:#dc2626}.wa-res{font-size:12px;color:var(--muted,#64748b);white-space:nowrap}
    .wa-add{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.wa-chip{border:1px solid var(--border,#d6dde5);background:var(--card,#fff);border-radius:999px;padding:3px 10px;font-size:12px;cursor:pointer;color:inherit}.wa-chip:hover{border-color:#16a34a}
    .msg-cols{display:grid;grid-template-columns:1fr 1fr;gap:22px}.msg-cols h4{margin:4px 0 10px;font-size:14px}
    @media(max-width:900px){.msg-cols{grid-template-columns:1fr}}
    @media(max-width:760px){.sw-grid{grid-template-columns:1fr}.sw-row{flex-direction:column;align-items:stretch}.sw-row>label:first-child{width:auto}}
`;
  st.setAttribute('data-rtl-done', '1');   /* the window keeps its physical edges in Arabic / Urdu too */
  document.head.appendChild(st);

  if (window.PAGEHELP && PAGEHELP.G && PAGEHELP.G.settings) { try { (PAGEHELP.G.settings.steps = PAGEHELP.G.settings.steps || []).push('📧 E-mail & 🟢 WhatsApp: the admin chooses how e-mails are sent; each user registers his own WhatsApp number.'); } catch (e) { } }

  return { mailCfg, mailSend, mailDialog, emlDraft, waDialog, regDialog, normPhone, settingsCard, win, getReg, regOk, sendOne, logOut, outLog, mailToken, myMail, userKey };
})();
window.RMSG = RMSG;
