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
  /* the e-mail window. o: { title, to, cc, subject, body, attach:[{k,label,on,make:async()=>({name,type,blob})}], onSent(to) } */
  function mailDialog(o) {
    const c = mailCfg(), sig = c.sig ? '\n\n' + c.sig : '', ok = canSend();
    const cc = o.cc != null ? o.cc : list([c.cc, myMail()].filter(Boolean).join(';')).filter((x, i, a) => a.indexOf(x) === i).join('; ');
    const how = ok ? (c.method === 'flow' ? 'Sent by the company Power Automate flow.' : 'Sent from your own Microsoft 365 mailbox (a copy is saved in your Sent Items). The first time, Microsoft asks you to allow RAB to send mail.')
      : c.method === 'mailapp' ? 'Direct sending is off: use 📨 Outlook draft (opens in Outlook with the files attached) or ✉ Open in mail app.' : 'Not connected to Microsoft 365 (demo data): use 📨 Outlook draft or ✉ Open in mail app.';
    const att = (o.attach || []).map(a => `<label style="display:flex;gap:6px;align-items:center;font-weight:500"><input type="checkbox" data-att="${a.k}"${a.on ? ' checked' : ''}> ${esc(a.label)}</label>`).join('');
    const b = Modal.open('📧 E-mail — ' + (o.title || ''), `<div class="grid two"><div class="form-group span2"><label>To <span class="hint">several: separate with ; or ,</span></label><input id="rmTo" value="${esc(o.to || '')}" placeholder="customer@example.com"></div>
      <div class="form-group span2"><label>Cc</label><input id="rmCc" value="${esc(cc)}"></div><div class="form-group span2"><label>Subject</label><input id="rmSu" value="${esc(o.subject || '')}"></div>
      <div class="form-group span2"><label>Message</label><textarea id="rmBo" rows="9">${esc((o.body || '') + sig)}</textarea></div>
      ${att ? `<div class="form-group span2" style="display:flex;gap:18px;flex-wrap:wrap">${att}</div>` : ''}</div>
      <div class="muted">${esc(how)}</div><div id="rmSt" class="muted" style="margin-top:6px;min-height:16px"></div>`, [
      { label: 'Cancel', cls: 'ghost' },
      { label: '📨 Outlook draft (.eml)', cls: 'secondary', onClick: () => run('eml') },
      { label: '✉ Open in mail app', cls: ok ? 'secondary' : 'success', onClick: () => run('app') },
      ...(ok ? [{ label: sendLabel(), cls: 'success', onClick: () => run('send') }] : [])], 'wide'); front(); setTimeout(front, 300);
    const val = id => $('#' + id, b).value.trim(), st = t => { const e = $('#rmSt', b); if (e) e.innerHTML = t; };
    async function files() { const out = []; for (const a of (o.attach || [])) { const cb = b.querySelector(`[data-att="${a.k}"]`); if (cb && cb.checked) out.push(await a.make()); } return out; }
    let busy = false;
    async function run(kind) {
      if (busy) return; const m = { to: val('rmTo'), cc: val('rmCc'), subject: val('rmSu'), text: $('#rmBo', b).value };
      if (kind === 'send' && !list(m.to).length) return st('<span style="color:#b45309">⚠ Enter at least one e-mail address in To.</span>');
      busy = true; const btns = [...document.querySelectorAll('#modalFoot button')]; btns.forEach(x => x.disabled = true); st('⏳ Preparing…');
      try {
        m.files = await files();
        if (kind === 'eml') { const n = await emlDraft(m); Modal.close(); toast('📨 ' + n + ' downloaded — double-click it to open in Outlook, check and Send.', 'success', 8000); Activity.add('📧', 'Outlook draft: ' + m.subject); }
        else if (kind === 'app') { m.files.forEach(f => dl(f.blob, f.name)); Modal.close(); location.href = `mailto:${encodeURIComponent(m.to)}?cc=${encodeURIComponent(m.cc)}&subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.text + (m.files.length ? '\n\n[Attach: ' + m.files.map(f => f.name).join(', ') + ']' : ''))}`; }
        else { st('⏳ Sending…'); const r = await mailSend(m); Modal.close(); toast('📧 ' + m.subject + ': ' + r, 'success', 7000); Activity.add('📧', 'E-mailed ' + m.subject + ' to ' + m.to); }
        if (o.onSent && kind !== 'app') try { o.onSent(m.to); } catch (e) { }
      } catch (e) { st('<span style="color:#dc2626">✘ ' + esc(e.message) + '</span>'); btns.forEach(x => x.disabled = false); } finally { busy = false; }
    }
  }

  /* ================================================================ WHATSAPP */
  const userKey = () => String((Auth.user && (Auth.user.name || Auth.user._id)) || 'user').toLowerCase().replace(/[^a-z0-9@._-]/g, '_');
  const RK = () => LS_BASE + '_wa_reg_' + userKey(), BK = LS_BASE + '_wa_book', CK = LS_BASE + '_wa_cc';
  const getReg = () => jget(RK(), null);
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
    const old = $('#waReg'); if (old) old.remove(); const r = getReg() || { mode: 'cloud', ver: 'v21.0', tplLang: 'en' };
    const m = document.createElement('div'); m.id = 'waReg'; m.className = 'wa-ov';
    m.innerHTML = `<div class="wa-c" style="width:min(640px,100%)"><div class="wa-h"><b>⚙ My WhatsApp number</b><button type="button" class="ghost small" data-r="x">✖ Close</button></div>
      <div class="muted" style="line-height:1.5">Register the WhatsApp number documents are sent <b>from</b>. It is kept on this device for <b>${esc(me())}</b> only. WhatsApp allows automatic sending only through its <b>Business platform</b>, so the number must be connected there once (see the note at the bottom).</div>
      <label>My WhatsApp number (with country code)</label><input type="tel" id="wrNum" value="${esc(r.num || '')}" placeholder="+971 50 123 4567">
      <label>Connection</label><select id="wrMode" data-nosearch><option value="cloud"${r.mode !== 'gateway' ? ' selected' : ''}>WhatsApp Business Cloud API (Meta)</option><option value="gateway"${r.mode === 'gateway' ? ' selected' : ''}>My own gateway / relay URL (HTTPS)</option></select>
      <div id="wrCloud"><label>Phone number ID <span class="hint">— Meta for Developers → WhatsApp → API Setup</span></label><input type="text" id="wrPid" value="${esc(r.pid || '')}" placeholder="e.g. 109876543210987">
        <label>Access token <span class="hint">— permanent token of a System User with whatsapp_business_messaging</span></label><input type="password" id="wrTok" value="${esc(r.mode !== 'gateway' ? r.token || '' : '')}" autocomplete="off">
        <label>Approved template name <span class="hint">— optional: used when the customer has not written to you in the last 24 h</span></label><div style="display:flex;gap:6px"><input type="text" id="wrTpl" value="${esc(r.tpl || '')}" placeholder="e.g. document_notice" style="flex:1"><input type="text" id="wrLang" value="${esc(r.tplLang || 'en')}" style="width:70px" title="template language code"></div>
        <label style="font-weight:400;display:flex;gap:6px;align-items:center"><input type="checkbox" id="wrVar"${r.tplVar ? ' checked' : ''}> the template has one variable {{1}} (filled with the document title)</label></div>
      <div id="wrGw" style="display:none"><label>Gateway URL</label><input type="text" id="wrUrl" value="${esc(r.url || '')}" placeholder="https://…"><label>Token (optional, sent as Bearer)</label><input type="password" id="wrGt" value="${esc(r.mode === 'gateway' ? r.token || '' : '')}" autocomplete="off">
        <div class="muted">RAB POSTs JSON <code>{from, to, message, fileName, mimeType, fileBase64}</code> to this URL.</div></div>
      <div id="wrSt" style="margin:10px 0;min-height:18px;font-size:12.5px"></div>
      <div class="btn-row"><button type="button" class="success" data-r="save">✔ Save</button><button type="button" class="secondary" data-r="test">📨 Save + send a test to my number</button><button type="button" class="ghost small" data-r="clear">🗑 Remove</button></div>
      <div class="muted" style="margin-top:10px;line-height:1.5">The token is stored in this browser only, so use a token that can send messages and nothing else. Meta sends from the number registered in the WhatsApp Business account — a number already used in the normal WhatsApp app has to be moved to the Business platform first.</div></div>`;
    document.body.appendChild(m); const q = s => m.querySelector(s), vis = () => { const g = q('#wrMode').value === 'gateway'; q('#wrCloud').style.display = g ? 'none' : ''; q('#wrGw').style.display = g ? '' : 'none'; }; vis(); q('#wrMode').onchange = vis;
    const read = () => q('#wrMode').value === 'gateway' ? { mode: 'gateway', num: q('#wrNum').value.trim(), url: q('#wrUrl').value.trim(), token: q('#wrGt').value.trim() }
      : { mode: 'cloud', num: q('#wrNum').value.trim(), pid: q('#wrPid').value.replace(/\D/g, ''), token: q('#wrTok').value.trim(), ver: 'v21.0', tpl: q('#wrTpl').value.trim(), tplLang: q('#wrLang').value.trim() || 'en', tplVar: q('#wrVar').checked };
    const bad = r => !normPhone(r.num) ? 'Enter your WhatsApp number with the country code.' : !regOk(r) ? (r.mode === 'gateway' ? 'The gateway URL must start with https://' : 'Enter the Phone number ID and the access token.') : '';
    const done = () => { m.remove(); if (typeof after === 'function') after(); };
    m.addEventListener('click', async e => {
      if (e.target === m) return m.remove(); const b = e.target.closest('[data-r]'); if (!b) return; const a = b.dataset.r; if (a === 'x') return m.remove();
      if (a === 'clear') { try { localStorage.removeItem(RK()); } catch (x) { } toast('WhatsApp number removed from this device'); return done(); }
      const r = read(), er = bad(r); if (er) { q('#wrSt').innerHTML = '<span style="color:#dc2626">' + esc(er) + '</span>'; return; }
      r.num = '+' + normPhone(r.num); jset(RK(), r); if (a === 'save') { toast('✔ WhatsApp number saved on this device', 'success'); return done(); }
      q('#wrSt').textContent = '⏳ Sending a test message…';
      try { await sendOne(r, normPhone(r.num), null, (company().CompanyFullName || 'RAB') + ' — test: your WhatsApp number is registered in RAB ✔', 'RAB test'); q('#wrSt').innerHTML = '<span style="color:#16a34a">✔ Test sent to ' + esc(r.num) + ' — check your WhatsApp. Saved.</span>'; setTimeout(done, 1600); }
      catch (x) { q('#wrSt').innerHTML = '<span style="color:#dc2626">✘ ' + esc(x.message) + '</span><div class="muted">Saved anyway — correct the values and test again.</div>'; }
    });
  }
  const fromHtml = () => { const r = getReg(); return regOk(r) ? `📱 Sending from <b>+${esc(normPhone(r.num))}</b> <span class="muted">(${r.mode === 'gateway' ? 'gateway' : 'WhatsApp Business Cloud API'})</span> · <a href="#" data-w="reg">change</a>`
    : `<span style="color:#b45309">⚠ Your WhatsApp number is not registered yet — 🚀 Send now needs it.</span> <button type="button" class="success small" data-w="reg">⚙ Register my number</button>`; };

  /* the WhatsApp window. o: { title, name, phone, text, make: async()=>({name,type,blob}) | null } */
  function waDialog(o) {
    const book = jget(BK, {}), rec = [{ name: o.name || '', phone: o.phone || book[bookKey(o.name)] || '', on: true }];
    const prev = jget(LS_BASE + '_wa_last', []); let fileP = null, f = null;
    const b = Modal.open('🟢 WhatsApp — ' + (o.title || ''), `<div id="waFrom" class="wa-from">${fromHtml()}</div>
      <div class="form-group"><label>Recipients <span class="hint">mobile numbers — 050… becomes +${esc(ccDef())} 50…</span></label><table class="wa-rec"><tbody id="waRec"></tbody></table>
        <button type="button" class="ghost small" data-w="add">＋ Add a number</button>${prev.length ? ' <span class="muted">recent:</span> ' + prev.slice(0, 5).map(p => `<button type="button" class="ghost small" data-w="pick" data-p="${esc(p.phone)}" data-n="${esc(p.name)}">${esc(p.name || '+' + p.phone)}</button>`).join(' ') : ''}</div>
      <div class="form-group"><label>Message${o.make ? ' <span class="hint">— sent with the PDF</span>' : ''}</label><textarea id="waMsg" rows="6">${esc(o.text || '')}</textarea></div>
      <div id="waSt" class="muted" style="min-height:18px"></div>
      <div class="muted" style="margin-top:6px">🚀 <b>Send now</b> sends ${o.make ? 'the PDF' : 'the message'} from your registered number to every ticked recipient. 💬 <b>Open chat</b> opens WhatsApp with the message ready${o.make ? ' and downloads the PDF to attach with 📎' : ''}.</div>`, [
      { label: 'Close', cls: 'ghost' }, { label: '💬 Open chat', cls: 'secondary', onClick: () => openChat() }, { label: '🚀 Send now', cls: 'success', onClick: () => sendAll() }], 'wide'); front(); setTimeout(front, 300);
    const st = t => { const e = $('#waSt', b); if (e) e.innerHTML = t; };
    const paint = () => { $('#waRec', b).innerHTML = rec.map((r, i) => { const n = normPhone(r.phone), bad = r.phone && !n; return `<tr data-i="${i}"><td style="width:26px"><input type="checkbox" data-w="on"${r.on ? ' checked' : ''}></td><td><input type="text" data-w="nm" value="${esc(r.name)}" placeholder="Name"></td><td><input type="tel" data-w="ph" value="${esc(r.phone)}" placeholder="050 123 4567" style="${bad ? 'border-color:#dc2626' : ''}"></td><td class="muted" style="white-space:nowrap">${r.res || (n ? '+' + n : bad ? '<span style="color:#dc2626">not a mobile number</span>' : '')}</td><td style="width:30px">${rec.length > 1 ? '<button type="button" class="ghost small" data-w="del">✕</button>' : ''}</td></tr>`; }).join(''); };
    paint();
    b.addEventListener('input', e => { const t = e.target, tr = t.closest('tr[data-i]'); if (!tr) return; const r = rec[+tr.dataset.i]; if (t.dataset.w === 'ph') { r.phone = t.value; const c = tr.children[3]; const n = normPhone(r.phone); c.innerHTML = n ? '+' + n : r.phone ? '<span style="color:#dc2626">not a mobile number</span>' : ''; } if (t.dataset.w === 'nm') r.name = t.value; });
    b.addEventListener('click', e => {
      const t = e.target.closest('[data-w]'); if (!t) return; const w = t.dataset.w, tr = t.closest('tr[data-i]');
      if (w === 'reg') { e.preventDefault(); return regDialog(() => { const x = $('#waFrom', b); if (x) x.innerHTML = fromHtml(); }); }
      if (w === 'add') { rec.push({ name: '', phone: '', on: true }); return paint(); }
      if (w === 'pick') { rec.push({ name: t.dataset.n, phone: t.dataset.p, on: true }); return paint(); }
      if (w === 'del' && tr) { rec.splice(+tr.dataset.i, 1); return paint(); }
      if (w === 'on' && tr) rec[+tr.dataset.i].on = t.checked;
    });
    async function prepare() { if (!o.make) return null; if (f) return f; if (!fileP) { st('⏳ Preparing the PDF…'); fileP = o.make(); } const x = await fileP; f = Object.assign({}, x, { file: new File([x.blob], x.name, { type: x.type }) }); return f; }
    const remember = (r, n) => { const bk = jget(BK, {}); if (r.name) bk[bookKey(r.name)] = r.phone; jset(BK, bk); const L = jget(LS_BASE + '_wa_last', []).filter(x => x.phone !== n); L.unshift({ name: r.name, phone: n }); jset(LS_BASE + '_wa_last', L.slice(0, 8)); };
    let sending = false;
    async function sendAll() {
      if (sending) return; const reg = getReg(); if (!regOk(reg)) return regDialog(() => { const x = $('#waFrom', b); if (x) x.innerHTML = fromHtml(); });
      const todo = rec.map(r => ({ r, n: normPhone(r.phone) })).filter(x => x.r.on && x.n && x.r.res !== '✔ sent'); if (!todo.length) return st('<span style="color:#b45309">⚠ Tick at least one recipient with a valid mobile number.</span>');
      sending = true; const btns = [...document.querySelectorAll('#modalFoot button')]; btns.forEach(x => x.disabled = true); let ok = 0, bad = 0;
      try {
        const file = await prepare(), text = $('#waMsg', b).value;
        for (const x of todo) {
          st('🚀 Sending to <b>' + esc(x.r.name || '+' + x.n) + '</b> (' + (ok + bad + 1) + ' of ' + todo.length + ')…');
          try { const res = await sendOne(reg, x.n, file, text, o.title); x.r.res = res.how === 'template' ? '✔ notice template only' : '✔ sent'; ok++; remember(x.r, x.n); Activity.add('🟢', (o.title || 'Message') + ' → WhatsApp ' + (x.r.name || '+' + x.n)); }
          catch (e) { x.r.res = '<span style="color:#dc2626">✘ ' + esc(e.message) + '</span>'; bad++; }
          paint(); await sleep(400);
        }
        st((ok ? '<span style="color:#16a34a">✔ ' + ok + ' accepted by WhatsApp</span>' : '') + (ok && bad ? ' · ' : '') + (bad ? '<span style="color:#dc2626">✘ ' + bad + ' failed — fix and press Send now again (only unsent ones are repeated).</span>' : '') + (ok && !bad ? ' — from +' + esc(normPhone(reg.num)) + '.' : ''));
        if (ok && !bad) setTimeout(() => { if ($('#waRec')) Modal.close(); }, 1800);
      } catch (e) { st('<span style="color:#dc2626">✘ ' + esc(e.message) + '</span>'); }
      finally { sending = false; btns.forEach(x => x.disabled = false); }
    }
    async function openChat() {
      const r = rec.find(x => x.on && normPhone(x.phone)) || rec.find(x => normPhone(x.phone)); const n = r ? normPhone(r.phone) : '';
      const text = $('#waMsg', b).value;
      try {
        const file = await prepare();
        if (file && navigator.canShare && navigator.canShare({ files: [file.file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { try { await navigator.share({ files: [file.file], text }); if (r) remember(r, n); return; } catch (e) { if (e.name === 'AbortError') return; } }
        if (file) dl(file.blob, file.name);
        window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(text), '_blank', 'noopener'); if (r && n) remember(r, n);
        st('💬 WhatsApp opened' + (n ? ' for +' + n : '') + '.' + (file ? ' <b>' + esc(file.name) + '</b> was downloaded — in the chat click <b>📎 Attach → Document</b> and Send.' : ''));
        Activity.add('🟢', (o.title || 'Message') + ' → WhatsApp chat' + (n ? ' +' + n : ''));
      } catch (e) { st('<span style="color:#dc2626">✘ ' + esc(e.message) + '</span>'); }
    }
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
  st.textContent = `.wa-ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:2147483640;display:flex;align-items:center;justify-content:center;padding:16px}
    .wa-c{background:var(--card,#fff);color:var(--text,#0f172a);border-radius:14px;padding:16px 18px;max-height:92vh;overflow:auto;box-shadow:0 24px 60px -20px rgba(0,0,0,.5);border-top:4px solid #c9a227}
    .wa-c label{display:block;font-weight:600;font-size:12.5px;margin:10px 0 4px}.wa-c input,.wa-c select{width:100%}
    .wa-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:15px}
    .wa-from{padding:9px 12px;border-radius:10px;background:rgba(37,211,102,.09);border:1px solid rgba(37,211,102,.35);margin-bottom:10px;font-size:13px}
    .wa-rec{width:100%;border-collapse:collapse;margin-bottom:6px}.wa-rec td{padding:3px 4px;vertical-align:middle}.wa-rec input[type=text],.wa-rec input[type=tel]{width:100%;padding:7px 10px;border:1px solid var(--border,#d6dde5);border-radius:8px;background:var(--card,#fff);color:inherit}
    .msg-cols{display:grid;grid-template-columns:1fr 1fr;gap:22px}.msg-cols h4{margin:4px 0 10px;font-size:14px}
    @media(max-width:900px){.msg-cols{grid-template-columns:1fr}}`;
  document.head.appendChild(st);

  if (window.PAGEHELP && PAGEHELP.G && PAGEHELP.G.settings) { try { (PAGEHELP.G.settings.steps = PAGEHELP.G.settings.steps || []).push('📧 E-mail & 🟢 WhatsApp: the admin chooses how e-mails are sent; each user registers his own WhatsApp number.'); } catch (e) { } }

  return { mailCfg, mailSend, mailDialog, emlDraft, waDialog, regDialog, normPhone, settingsCard };
})();
window.RMSG = RMSG;
