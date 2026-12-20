/* =====================================================================
   19 · INBOX & SENT BOX — like NFPC ORBIT (📥 Inbox / 📤 Sent box)
   · WhatsApp: Meta posts every incoming message to a Power Automate flow which saves it in the SharePoint
     list WA_Inbox (⚙ Actions → 📘 Receiving setup; the list can be built in Settings → SharePoint lists).
     Replies go out from the user's registered WhatsApp number (js/18-messaging.js).
   · E-mail: Microsoft Graph — the user's own mailbox or a company shared mailbox (Company Info → Shared e-mails);
     Microsoft asks once for Mail.Read (Mail.Read.Shared for shared mailboxes). Replies / new e-mails use Mail.Send.
   · Period filter (today / 7 days / 30 days), search, unread count on the side panel, mark all read,
     double-click a message to open it in its own window (movable, resizable, – ▢ ✕).
   ===================================================================== */
(function () {
  'use strict';
  const J = (s, d) => { try { return JSON.parse(s) || d; } catch (e) { return d; } };
  const jget = (k, d) => J(localStorage.getItem(k), d), jset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const digits = v => String(v || '').replace(/\D/g, ''), lc = v => String(v == null ? '' : v).trim().toLowerCase();
  const live = () => cfg().mode === 'sp';
  const uk = () => RMSG.userKey();
  const SEENK = () => LS_BASE + '_inb_seen_' + uk(), MK = () => LS_BASE + '_inb_mail_' + uk(), PK = LS_BASE + '_inb_pref';
  const seen = () => new Set(jget(SEENK(), [])), markSeen = ids => { const s = seen(); ids.forEach(i => s.add(String(i))); jset(SEENK(), [...s].slice(-5000)); };
  const fmtT = d => { if (!d || isNaN(d)) return ''; const n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + (d.getFullYear() !== n.getFullYear() ? ' ' + d.getFullYear() : '') + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };
  const typeLbl = t => ({ text: '', image: '📷 Image', document: '📎 Document', audio: '🎤 Voice message', video: '🎬 Video', sticker: 'Sticker', location: '📍 Location', contacts: '👤 Contact', button: 'Button reply', interactive: 'Reply' }[t] || '');
  const pref = Object.assign({ days: 30, mbx: 'me' }, jget(PK, {}));
  const savePref = () => jset(PK, { days: pref.days, mbx: pref.mbx });
  const ST = { in: { tab: 'all', q: '', sel: null }, sent: { tab: 'all', q: '', sel: null } };
  const D = { wa: [], waErr: '', mail: {}, sent: {}, mailErr: '', loading: false, t: 0, body: {} };   /* mail / sent keyed by mailbox */

  /* ---------------- mailboxes ---------------- */
  function mailboxes() {
    const c = company(), out = [];
    Object.keys(c).filter(k => /^SharedEmails/i.test(k)).forEach(k => String(c[k] || '').split(/[;,\s]+/).forEach(a => { a = a.trim(); if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a) && !out.includes(lc(a))) out.push(lc(a)); }));
    return out;
  }
  const base = () => pref.mbx === 'me' ? 'https://graph.microsoft.com/v1.0/me' : 'https://graph.microsoft.com/v1.0/users/' + encodeURIComponent(pref.mbx);
  async function tok(send) {
    const app = await MS.init(); let acct = MS.account || app.getAllAccounts()[0];
    const sc = send ? ['https://graph.microsoft.com/Mail.Send' + (pref.mbx === 'me' ? '' : '.Shared')] : ['https://graph.microsoft.com/Mail.Read' + (pref.mbx === 'me' ? '' : '.Shared')];
    if (!acct) { const r = await app.loginPopup({ scopes: sc }); acct = r.account; }
    try { return (await app.acquireTokenSilent({ scopes: sc, account: acct })).accessToken; } catch (e) { return (await app.acquireTokenPopup({ scopes: sc, account: acct })).accessToken; }
  }
  async function gget(url, t, extra) {
    const r = await fetch(url, { headers: Object.assign({ Authorization: 'Bearer ' + t }, extra || {}) });
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) { } throw new Error('Microsoft 365 said HTTP ' + r.status + (m ? ': ' + m : '') + (r.status === 403 ? ' — the Rab app registration needs Mail.Read' + (pref.mbx === 'me' ? '' : '.Shared and access to this shared mailbox') + '.' : '')); }
    return r.json();
  }
  const since = () => new Date(Date.now() - pref.days * 864e5).toISOString().replace(/\.\d+Z$/, 'Z');
  async function loadMail(folder) {
    const sent = folder === 'sentitems', dt = sent ? 'sentDateTime' : 'receivedDateTime';
    const t = await tok(false), j = await gget(`${base()}/mailFolders/${folder}/messages?$top=100&$orderby=${dt} desc&$filter=${dt} ge ${since()}&$select=id,subject,from,toRecipients,${dt},bodyPreview,isRead,webLink,hasAttachments`, t);
    const rows = (j.value || []).map(m => { const fa = m.from && m.from.emailAddress || {}; const to = (m.toRecipients || []).map(x => x.emailAddress && (x.emailAddress.name || x.emailAddress.address)).filter(Boolean).join(', ');
      return { id: m.id, subject: m.subject || '(no subject)', from: fa.name || fa.address || '', addr: fa.address || '', to, t: new Date(m[dt]), prev: m.bodyPreview || '', read: !!m.isRead, link: m.webLink || '', att: !!m.hasAttachments, sent }; });
    (sent ? D.sent : D.mail)[pref.mbx] = rows; jset(MK(), 1); D.mailErr = '';
  }
  async function mailBody(m) {
    const key = pref.mbx + '|' + m.id; if (D.body[key]) return D.body[key];
    const t = await tok(false), j = await gget(`${base()}/messages/${encodeURIComponent(m.id)}?$select=body,toRecipients,ccRecipients`, t, { Prefer: 'outlook.body-content-type="html"' });
    const names = a => (a || []).map(x => x.emailAddress && (x.emailAddress.name ? x.emailAddress.name + ' <' + x.emailAddress.address + '>' : x.emailAddress.address)).filter(Boolean).join(', ');
    return (D.body[key] = { html: (j.body && j.body.content) || '', isHtml: !j.body || j.body.contentType !== 'text', to: names(j.toRecipients), cc: names(j.ccRecipients) });
  }

  /* ---------------- WhatsApp (SharePoint list WA_Inbox) ---------------- */
  let known = null;
  /* demo data only: a few sample WhatsApp messages so the Inbox can be tried before SharePoint is connected */
  async function demoSeed() {
    if (live() || localStorage.getItem(LS_BASE + '_demo_wa_seeded')) return; localStorage.setItem(LS_BASE + '_demo_wa_seeded', '1');
    const rows = await DB.all('waIn'); if (rows.length) return; const ago = m => new Date(Date.now() - m * 60000).toISOString();
    for (const r of [
      { MsgId: 'demo1', WA_From: '971501234567', WA_Name: 'Ahmed Saleh', WA_Body: 'Good morning, is my visa renewal ready?', WA_Type: 'text', WA_Time: ago(35) },
      { MsgId: 'demo2', WA_From: '971501234567', WA_Name: 'Ahmed Saleh', WA_Body: 'I can pass by the office at 4 pm.', WA_Type: 'text', WA_Time: ago(33) },
      { MsgId: 'demo3', WA_From: '971559876543', WA_Name: 'Ms. Lina', WA_Body: 'Please send me the invoice for the legal translation.', WA_Type: 'text', WA_Time: ago(180) },
      { MsgId: 'demo4', WA_From: '971522223344', WA_Name: '', WA_Body: 'Passport copy', WA_Type: 'image', WA_MediaId: 'x', WA_Time: ago(60 * 26) }]) await DB.save('waIn', r);
  }
  async function loadWA(force) {
    await demoSeed();
    const rows = await DB.all('waIn', force);
    D.wa = rows.map(r => { const t = new Date(r.WA_Time || r.Created || 0); return { id: String(r.MsgId || r._id), from: digits(r.WA_From), name: String(r.WA_Name || '').trim(), to: digits(r.WA_To), body: String(r.WA_Body || ''), type: lc(r.WA_Type) || 'text', media: String(r.WA_MediaId || ''), t: isNaN(t) ? new Date(0) : t, dir: 'in' }; });
    const fresh = known ? D.wa.filter(m => !known.has(m.id) && mine(m)) : []; known = new Set(D.wa.map(m => m.id)); D.waErr = '';
    if (fresh.length) { const m = fresh[fresh.length - 1]; toast('💬 New WhatsApp from ' + (m.name || '+' + m.from) + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ' more)' : ''), 'info', 6000); }
  }
  const myNum = () => { const r = RMSG.getReg(); return r && r.num ? digits(r.num) : ''; };
  let allNums = false;
  const mine = m => { const n = myNum(); return allNums || !n || !m.to || m.to === n; };
  const inPeriod = d => +d >= Date.now() - pref.days * 864e5;
  function convs() {
    const map = new Map(), sn = seen();
    D.wa.filter(m => mine(m)).forEach(m => { let c = map.get(m.from); if (!c) { c = { id: m.from, name: '', msgs: [], unread: 0 }; map.set(m.from, c); } if (m.name) c.name = m.name; c.msgs.push(m); if (!sn.has(m.id)) c.unread++; });
    RMSG.outLog().forEach(o => { const c = map.get(o.to); if (c) c.msgs.push({ id: 'o' + o.t, body: o.body, file: o.file, type: 'text', t: new Date(o.t), dir: 'out', ok: o.ok, err: o.err }); });
    map.forEach(c => { c.msgs.sort((a, b) => a.t - b.t); c.last = c.msgs[c.msgs.length - 1]; c.t = c.last ? c.last.t : new Date(0); c.title = c.name || '+' + c.id; });
    return [...map.values()].filter(c => inPeriod(c.t)).sort((a, b) => b.t - a.t);
  }
  const winOpen = to => { let last = 0; D.wa.forEach(m => { if (m.from === to && +m.t > last) last = +m.t; }); return last ? Date.now() - last < 864e5 : false; };
  const nameOf = n => { const m = D.wa.find(x => x.from === n && x.name); return m ? m.name : ''; };

  /* ---------------- load ---------------- */
  const mailWanted = mode => live() && (jget(MK(), 0) || (mode === 'in' ? D.mail[pref.mbx] : D.sent[pref.mbx]));
  async function refresh(mode, opts) {
    opts = opts || {}; if (D.loading) return; D.loading = true; paint(mode);
    try { await loadWA(true); } catch (e) { D.waErr = e.message || String(e); }
    if (opts.mail || mailWanted(mode)) { try { await loadMail(mode === 'sent' ? 'sentitems' : 'inbox'); } catch (e) { D.mailErr = e.message || String(e); } }
    D.loading = false; D.t = Date.now(); badge(); paint(mode);
  }
  function unread() { const sn = seen(); return convs().reduce((a, c) => a + c.unread, 0) + (D.mail[pref.mbx] || []).filter(m => !m.read && !sn.has('m' + m.id) && inPeriod(m.t)).length; }
  function badge() {
    const n = unread(); document.querySelectorAll('.nav-item[data-view="inbox"]').forEach(it => { let b = it.querySelector('.ib-navb'); if (!b) { b = document.createElement('span'); b.className = 'ib-navb'; b.setAttribute('data-notr', ''); it.appendChild(b); } b.textContent = n > 99 ? '99+' : n; b.style.display = n ? '' : 'none'; });
  }

  /* ---------------- list ---------------- */
  function items(mode) {
    const S = ST[mode], sn = seen(), q = lc(S.q); let L = [];
    if (mode === 'sent') {
      if (S.tab !== 'mail') L = L.concat(RMSG.outLog().filter(o => inPeriod(new Date(o.t))).map(o => ({ k: 'wo', id: String(o.t), title: 'To: ' + (o.name || nameOf(o.to) || '+' + o.to), sub: (o.ok === false ? '✘ not sent — ' : '') + (o.file ? '📎 ' + o.file + ' · ' : '') + (o.body || ''), t: new Date(o.t), unread: 0, ic: '💬', bad: o.ok === false })));
      if (S.tab !== 'wa') L = L.concat((D.sent[pref.mbx] || []).map(m => ({ k: 'ms', id: m.id, title: 'To: ' + (m.to || '—'), sub: m.subject + ' — ' + m.prev, t: m.t, unread: 0, ic: '✉', att: m.att })));
    } else {
      if (S.tab !== 'mail') L = L.concat(convs().map(c => ({ k: 'wa', id: c.id, title: c.title, sub: c.last ? (c.last.dir === 'out' ? 'You: ' : '') + (c.last.body || typeLbl(c.last.type) || '…') : '', t: c.t, unread: c.unread, ic: '💬' })));
      if (S.tab !== 'wa') L = L.concat((D.mail[pref.mbx] || []).filter(m => inPeriod(m.t)).map(m => ({ k: 'mail', id: m.id, title: m.from || m.addr, sub: m.subject + ' — ' + m.prev, t: m.t, unread: !m.read && !sn.has('m' + m.id) ? 1 : 0, ic: '✉', att: m.att })));
    }
    if (q) L = L.filter(x => lc(x.title + ' ' + x.sub).includes(q));
    return L.sort((a, b) => b.t - a.t);
  }
  function listHtml(mode) {
    const S = ST[mode], L = items(mode);
    if (!L.length) return `<div class="ib-empty">${D.loading ? '⏳ Loading…' : mode === 'sent' ? '📤 Nothing sent in this period.' : '📭 No messages in this period.'}</div>`;
    return L.map(x => `<div class="ib-it${x.unread ? ' un' : ''}${x.bad ? ' bad' : ''}${S.sel && S.sel.k === x.k && S.sel.id === x.id ? ' on' : ''}" data-k="${x.k}" data-id="${esc(x.id)}" title="Double-click to open in a window">
      <div class="ib-ic ${x.ic === '💬' ? 'wa' : 'ml'}">${x.ic}</div><div class="ib-tx"><div class="ib-t1"><b data-notr>${esc(x.title)}</b><span>${esc(fmtT(x.t))}</span></div><div class="ib-t2" data-notr>${x.att ? '📎 ' : ''}${esc(String(x.sub).slice(0, 140))}</div></div>${x.unread ? `<i class="ib-n">${x.unread}</i>` : ''}</div>`).join('');
  }

  /* ---------------- reading pane ---------------- */
  const empty = () => '<div class="ib-empty ib-pick"><div style="font-size:40px">📨</div>Select a message on the left.<br><small>Double-click opens it in its own window.</small></div>';
  function waPane(c) {
    const r = RMSG.getReg(), ok = RMSG.regOk(r), w = winOpen(c.id);
    markSeen(c.msgs.filter(m => m.dir === 'in').map(m => m.id));
    return `<div class="ib-ph"><div class="ib-av wa">${esc((c.title.replace(/^\+/, '')[0] || '?').toUpperCase())}</div><div class="ib-phx"><b data-notr>${esc(c.title)}</b><div class="ib-s"><bdi dir="ltr">+${esc(c.id)}</bdi> · WhatsApp${w ? ' · <span class="ib-g1">reply window open</span>' : ' · <span class="ib-w1">24 h window closed — only a template can be sent</span>'}</div></div></div>
      <div class="ib-ms">${c.msgs.map(m => `<div class="ib-m ${m.dir}"><div class="ib-b" data-notr>${typeLbl(m.type) ? `<div class="ib-ty">${typeLbl(m.type)}${m.media ? ' · file not stored' : ''}</div>` : ''}${m.file ? `<div class="ib-ty">📎 ${esc(m.file)}</div>` : ''}${esc(m.body).replace(/\n/g, '<br>')}${m.dir === 'out' && m.ok === false ? `<div class="ib-er">✘ ${esc(m.err || 'not sent')}</div>` : ''}<span>${esc(fmtT(m.t))}${m.dir === 'out' && m.ok !== false ? ' ✔' : ''}</span></div></div>`).join('')}</div>
      <div class="ib-rp">${ok ? `<textarea data-r="tx" rows="2" placeholder="Reply from +${esc(digits(r.num))}…  (Ctrl+Enter = send)"></textarea><button type="button" class="success" data-r="wsend">➤ Send</button>` : `<div class="ib-s">To reply, register your WhatsApp number. <button type="button" class="success small" data-r="reg">⚙ My WhatsApp number</button></div>`}</div><div class="ib-s ib-st" data-r="st"></div>`;
  }
  function woPane(id) {
    const o = RMSG.outLog().find(x => String(x.t) === id); if (!o) return empty(); const nm = o.name || nameOf(o.to) || '';
    return `<div class="ib-ph"><div class="ib-av wa">${esc((nm || o.to)[0] || '?').toUpperCase()}</div><div class="ib-phx"><b data-notr>To: ${esc(nm || '+' + o.to)}</b><div class="ib-s"><bdi dir="ltr">+${esc(o.to)}</bdi> · WhatsApp · ${esc(new Date(o.t).toLocaleString('en-GB'))}</div></div></div>
      <div class="ib-ms"><div class="ib-m out"><div class="ib-b" data-notr>${o.file ? `<div class="ib-ty">📎 ${esc(o.file)}</div>` : ''}${esc(o.body).replace(/\n/g, '<br>')}${o.ok === false ? `<div class="ib-er">✘ ${esc(o.err || 'not sent')}</div>` : `<div class="ib-s">✔ accepted by WhatsApp${o.how === 'template' ? ' (notice template)' : ''}</div>`}<span>${esc(fmtT(new Date(o.t)))}</span></div></div></div>
      <div class="ib-rp"><button type="button" class="secondary" data-r="wnew" data-to="${esc(o.to)}" data-nm="${esc(nm)}">💬 Write again</button></div><div class="ib-s ib-st" data-r="st"></div>`;
  }
  async function mailPane(m) {
    let b; try { b = await mailBody(m); } catch (e) { return `<div class="ib-ph"><div class="ib-phx"><b>${esc(m.subject)}</b></div></div><div class="ib-er" style="padding:14px">✘ ${esc(e.message)}</div>`; }
    if (!m.sent) markSeen(['m' + m.id]);
    const doc = b.isHtml ? b.html : '<pre style="white-space:pre-wrap;font:13px Segoe UI,Arial">' + esc(b.html) + '</pre>';
    return `<div class="ib-ph"><div class="ib-av ml">${esc(((m.sent ? m.to : m.from) || '?')[0].toUpperCase())}</div><div class="ib-phx"><b data-notr>${esc(m.subject)}</b><div class="ib-s" data-notr>${m.sent ? '' : 'From <b>' + esc(m.from) + '</b> &lt;' + esc(m.addr) + '&gt; · '}${esc(m.t.toLocaleString('en-GB'))}<br>To ${esc(b.to)}${b.cc ? ' · Cc ' + esc(b.cc) : ''}</div></div>
        <div class="ib-pa">${m.link ? `<a class="btn-lk" href="${esc(m.link)}" target="_blank" rel="noopener">Outlook ↗</a>` : ''}<button type="button" class="ghost small" data-r="fwd">↪ Forward</button></div></div>
      <iframe class="ib-fr" sandbox="allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer" srcdoc="${esc('<base target="_blank"><style>body{font:13px Segoe UI,Arial,sans-serif;margin:14px;word-wrap:break-word;color:#0f172a}img{max-width:100%;height:auto}</style>' + doc)}"></iframe>
      ${m.sent ? '' : `<div class="ib-rp"><textarea data-r="tx" rows="3" placeholder="Reply to ${esc(m.from)}…  (Ctrl+Enter = send)"></textarea><button type="button" class="success" data-r="msend">↩ Reply</button></div><div class="ib-s ib-st" data-r="st"></div>`}`;
  }
  async function paneHtml(sel) {
    if (!sel) return empty();
    if (sel.k === 'wa') { const c = convs().find(x => x.id === sel.id); return c ? waPane(c) : empty(); }
    if (sel.k === 'wo') return woPane(sel.id);
    const m = (sel.k === 'ms' ? D.sent[pref.mbx] : D.mail[pref.mbx] || []).find(x => x.id === sel.id); return m ? mailPane(m) : empty();
  }
  /* reply / forward inside a pane (the page or a pop-out window) */
  function bindPane(root, sel, mode, after) {
    const q = s => root.querySelector(`[data-r="${s}"]`), st = (t, bad) => { const e = q('st'); if (e) e.innerHTML = t ? `<span class="${bad ? 'sw-err' : 'sw-ok'}">${t}</span>` : ''; };
    const ms = root.querySelector('.ib-ms'); if (ms) ms.scrollTop = ms.scrollHeight;
    const tx = q('tx'); if (tx) tx.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); const b = q('wsend') || q('msend'); if (b) b.click(); } });
    const on = (k, fn) => { const b = q(k); if (b) b.onclick = fn; };
    on('reg', () => RMSG.regDialog(after));
    on('wnew', () => { const b = q('wnew'); RMSG.waDialog({ title: 'Message', name: b.dataset.nm, phone: '+' + b.dataset.to, text: '', make: null }); });
    on('wsend', async () => {
      const t = tx && tx.value.trim(); if (!t) return; const r = RMSG.getReg(); st('⏳ Sending…'); q('wsend').disabled = true;
      try { const res = await RMSG.sendOne(r, sel.id, null, t, 'Reply'); RMSG.logOut({ to: sel.id, name: nameOf(sel.id), body: t, how: res.how }); tx.value = ''; Activity.add('🟢', 'WhatsApp reply → +' + sel.id); if (after) await after(); st('✔ Accepted by WhatsApp — sent from +' + digits(r.num)); }
      catch (e) { RMSG.logOut({ to: sel.id, name: nameOf(sel.id), body: t, ok: false, err: e.message }); st('✘ ' + esc(e.message) + (winOpen(sel.id) ? '' : ' — the 24 h window is closed: ask them to write first, or set an approved template in ⚙ My WhatsApp number.'), true); }
      finally { const b = q('wsend'); if (b) b.disabled = false; }
    });
    on('msend', async () => {
      const t = tx && tx.value.trim(); if (!t) return; st('⏳ Sending…'); q('msend').disabled = true;
      try { const k = await tok(true), r = await fetch(`${base()}/messages/${encodeURIComponent(sel.id)}/reply`, { method: 'POST', headers: { Authorization: 'Bearer ' + k, 'Content-Type': 'application/json' }, body: JSON.stringify({ comment: t }) });
        if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) { } throw new Error('HTTP ' + r.status + (m ? ': ' + m : '') + (r.status === 403 ? ' — Mail.Send is missing.' : '')); }
        tx.value = ''; st('✔ Reply sent — it is in your Sent Items.'); Activity.add('📧', 'Reply e-mailed'); D.sent[pref.mbx] = null; }
      catch (e) { st('✘ ' + esc(e.message), true); } finally { const b = q('msend'); if (b) b.disabled = false; }
    });
    on('fwd', async () => { const m = (sel.k === 'ms' ? D.sent[pref.mbx] : D.mail[pref.mbx] || []).find(x => x.id === sel.id); if (!m) return;
      let txt = m.prev; try { const b = await mailBody(m); const d = document.createElement('div'); d.innerHTML = b.html; txt = (d.innerText || d.textContent || m.prev).trim(); } catch (e) { }
      RMSG.mailDialog({ title: 'Forward', to: '', subject: 'FW: ' + m.subject, body: `\n\n---------- Forwarded message ----------\nFrom: ${m.from} <${m.addr}>\nDate: ${m.t.toLocaleString('en-GB')}\nSubject: ${m.subject}\n\n${txt}`, pick: true }); });
  }

  /* ---------------- page ---------------- */
  function shell(v, mode) {
    const isIn = mode === 'in', mbs = mailboxes();
    if (pref.mbx !== 'me' && !mbs.includes(pref.mbx)) pref.mbx = 'me';
    v.innerHTML = `<div class="ib-hero"><div class="ib-hic">${isIn ? '📥' : '📤'}</div><div class="ib-htx"><b>${isIn ? 'Inbox' : 'Sent box'}</b><small>Messages · ${isIn ? 'Inbox' : 'Sent box'}</small></div><div class="ib-upd"><small>Updated</small><b id="ibUpd">—</b></div></div>
      <div class="card ib-card"><div class="ib-top"><div class="ib-ttl">${isIn ? '📥 Inbox' : '📤 Sent box'} <span>— ${isIn ? 'incoming WhatsApp messages and your e-mails' : 'what you sent by WhatsApp and e-mail'} · double-click a message to open it in a window</span></div>
        <div class="ib-actw"><button type="button" class="primary small" data-a="act">⚙ Actions ▾</button><div class="ib-menu" id="ibMenu" hidden>
          <button type="button" data-a="loadmail">✉ Load my e-mails</button><button type="button" data-a="reg">⚙ My WhatsApp number</button><button type="button" data-a="setup">📘 Receiving setup (WhatsApp)</button>
          <button type="button" data-a="lists">🛠 SharePoint lists (WA_Inbox)</button><button type="button" data-a="other">${isIn ? '📤 Open Sent box' : '📥 Open Inbox'}</button></div></div></div>
        <div class="ib-bar"><button type="button" class="success small" data-a="new">✉ New e-mail</button><button type="button" class="secondary small" data-a="newwa">💬 New WhatsApp</button>
          <span class="ib-tabs">${[['all', isIn ? '📥 All' : '📤 All'], ['wa', '💬 WhatsApp'], ['mail', '✉ E-mail']].map(([k, l]) => `<button type="button" data-tab="${k}">${l}</button>`).join('')}</span>
          <input type="search" id="ibQ" placeholder="Search…">${isIn ? `<button type="button" class="secondary small" data-a="markall">✔ Mark all read</button><label class="ib-chk" title="Show messages sent to every company WhatsApp number, not only yours"><input type="checkbox" id="ibAll"> all numbers</label>` : ''}
          <span class="ib-sp"></span>
          <select id="ibDays" data-nosearch title="Period"><option value="1">Today</option><option value="7">Last 7 days</option><option value="30">Last 30 days (max)</option></select>
          <select id="ibMbx" data-nosearch title="Mailbox"><option value="me">My mailbox</option>${mbs.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join('')}</select>
          <button type="button" class="secondary small" data-a="refresh">🔄 Refresh</button></div>
        <div id="ibWarn"></div>
        <div class="ib-g"><div class="ib-l" id="ibL"></div><div class="ib-r" id="ibR"></div></div></div>`;
    v.querySelector('#ibDays').value = String(pref.days); v.querySelector('#ibMbx').value = pref.mbx;
  }
  let curMode = null, _pn = 0;
  async function paint(mode) {
    const v = $('#view-' + (mode === 'sent' ? 'sentbox' : 'inbox')); if (!v || !v.querySelector('#ibL')) return; const S = ST[mode], ps = ++_pn;
    v.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === S.tab));
    const warn = [], mailOk = mode === 'sent' ? D.sent[pref.mbx] : D.mail[pref.mbx];
    if (S.tab !== 'mail' && D.waErr) warn.push(['w', 'WhatsApp: ' + esc(D.waErr) + ' — open ⚙ Actions → 📘 Receiving setup if the WA_Inbox list does not exist yet.']);
    if (S.tab !== 'wa' && D.mailErr) warn.push(['w', 'E-mail: ' + esc(D.mailErr)]);
    if (S.tab !== 'wa' && !mailOk && !D.mailErr) warn.push(['h', live() ? `✉ Press <button type="button" class="success small" data-a="loadmail">✉ Load my e-mails</button> — Microsoft asks once for permission to read ${pref.mbx === 'me' ? 'your mailbox' : 'the shared mailbox ' + esc(pref.mbx)}.` : '✉ E-mails appear here when RAB is connected to Microsoft 365 (now: demo data).']);
    if (mode === 'in' && S.tab !== 'mail' && !RMSG.regOk(RMSG.getReg())) warn.push(['h', '💬 Register your WhatsApp number to reply from RAB: <button type="button" class="secondary small" data-a="reg">⚙ My WhatsApp number</button>']);
    v.querySelector('#ibWarn').innerHTML = warn.map(w => `<div class="ib-${w[0] === 'w' ? 'warn' : 'hint'}">${w[1]}</div>`).join('');
    v.querySelector('#ibL').innerHTML = listHtml(mode);
    const upd = v.querySelector('#ibUpd'); if (upd) upd.textContent = D.t ? new Date(D.t).toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
    await paintPane(mode, ps);
  }
  /* only the reading pane (a click keeps the list as it is, so a double-click still finds its message) */
  async function paintPane(mode, ps) {
    const v = $('#view-' + (mode === 'sent' ? 'sentbox' : 'inbox')); if (!v || !v.querySelector('#ibR')) return; const S = ST[mode]; ps = ps || ++_pn;
    v.querySelectorAll('.ib-it').forEach(it => it.classList.toggle('on', !!(S.sel && it.dataset.k === S.sel.k && it.dataset.id === S.sel.id)));
    const R = v.querySelector('#ibR'), keep = R.querySelector('[data-r="tx"]'), txt = keep ? keep.value : '';
    const html = await paneHtml(S.sel); if (ps !== _pn) return;
    R.innerHTML = html; const t2 = R.querySelector('[data-r="tx"]'); if (t2 && txt) t2.value = txt;
    if (S.sel) { bindPane(R, S.sel, mode, () => paint(mode)); const it = [...v.querySelectorAll('.ib-it')].find(x => x.dataset.k === S.sel.k && x.dataset.id === S.sel.id); if (it) { it.classList.remove('un'); const n = it.querySelector('.ib-n'); if (n) n.remove(); } }
    badge();
  }
  async function popOut(sel, mode) {
    const titleOf = () => { const it = items(mode).find(x => x.k === sel.k && x.id === sel.id); return it ? it.title : 'Message'; };
    const w = RMSG.win({ key: 'ibmsg_' + sel.k + '_' + String(sel.id).slice(-12), icon: sel.k === 'wa' || sel.k === 'wo' ? '💬' : '✉', title: titleOf(), sub: sel.k === 'wa' || sel.k === 'wo' ? 'WhatsApp' : 'E-mail', w: 820, h: 640,
      body: '<div class="ib-pop"><div class="ib-empty">⏳ Loading…</div></div>', foot: [{ label: 'Close', cls: 'ghost' }] });
    const box = w.q('.ib-pop'), fill = async () => { box.innerHTML = await paneHtml(sel); bindPane(box, sel, mode, async () => { await fill(); paint(mode); }); };
    await fill(); paint(mode);
  }
  function menu(v, on) { const m = v.querySelector('#ibMenu'); if (m) m.hidden = on === undefined ? !m.hidden : !on; }
  function wire(v, mode) {
    const S = ST[mode];
    v.addEventListener('click', async e => {
      if (!e.target.closest('.ib-actw')) menu(v, false);
      const it = e.target.closest('.ib-it'); if (it) { const same = S.sel && S.sel.k === it.dataset.k && S.sel.id === it.dataset.id; S.sel = { k: it.dataset.k, id: it.dataset.id }; return same ? null : paintPane(mode); }
      const t = e.target.closest('[data-tab]'); if (t) { S.tab = t.dataset.tab; S.sel = null; return t.dataset.tab !== 'wa' && mailWanted(mode) && !(mode === 'sent' ? D.sent : D.mail)[pref.mbx] ? refresh(mode) : paint(mode); }
      const a = e.target.closest('[data-a]'); if (!a) return; const k = a.dataset.a;
      if (k === 'act') return menu(v);
      if (k === 'new') return RMSG.mailDialog({ title: 'New e-mail', to: '', subject: '', body: '', pick: true });
      if (k === 'newwa') return RMSG.waDialog({ title: 'New message', name: '', phone: '', text: '', make: null });
      if (k === 'refresh') return refresh(mode);
      if (k === 'loadmail') { if (!live()) return toast('E-mails need RAB connected to Microsoft 365 (now: demo data).', 'warn'); return refresh(mode, { mail: true }); }
      if (k === 'reg') return RMSG.regDialog(() => paint(mode));
      if (k === 'setup') return setup();
      if (k === 'lists') return go('settings');
      if (k === 'other') return go(mode === 'sent' ? 'inbox' : 'sentbox');
      if (k === 'markall') { markSeen(convs().flatMap(c => c.msgs.filter(m => m.dir === 'in').map(m => m.id)).concat((D.mail[pref.mbx] || []).map(m => 'm' + m.id))); badge(); toast('✔ All marked as read'); return paint(mode); }
    });
    v.addEventListener('dblclick', e => { const it = e.target.closest('.ib-it'); if (it) { e.preventDefault(); popOut({ k: it.dataset.k, id: it.dataset.id }, mode); } else if (e.target.closest('#ibL') && S.sel) popOut(S.sel, mode); });
    v.querySelector('#ibQ').addEventListener('input', e => { S.q = e.target.value; v.querySelector('#ibL').innerHTML = listHtml(mode); });
    v.querySelector('#ibDays').onchange = e => { pref.days = +e.target.value; savePref(); Object.keys(D.mail).forEach(k => delete D.mail[k]); Object.keys(D.sent).forEach(k => delete D.sent[k]); refresh(mode); };
    v.querySelector('#ibMbx').onchange = e => { pref.mbx = e.target.value; savePref(); S.sel = null; D.mailErr = ''; refresh(mode); };
    const all = v.querySelector('#ibAll'); if (all) { all.checked = allNums; all.onchange = () => { allNums = all.checked; paint(mode); }; }
  }
  function render(mode) {
    return async v => { css(); curMode = mode; shell(v, mode); wire(v, mode); if (!D.t || Date.now() - D.t > 30000) await refresh(mode); else paint(mode); };
  }

  /* ---------------- 📘 receiving setup ---------------- */
  function setup() {
    const code = s => `<code>${s}</code>`;
    RMSG.win({ key: 'ibsetup', icon: '📘', title: 'Receiving WhatsApp messages in RAB', sub: 'one-time setup (admin)', w: 860, h: 700, foot: [{ label: '🛠 Build the WA_Inbox list', cls: 'secondary', onClick: () => go('settings') }, { label: 'Close', cls: 'ghost' }],
      body: `<div class="sw-main sw-one ib-guide"><p>WhatsApp sends every incoming message to a web address (webhook). RAB has no server, so a <b>Power Automate flow</b> receives it and saves it in a <b>SharePoint list</b> that the Inbox reads.</p>
        <h4>1 · SharePoint list ${code('WA_Inbox')}</h4><p>Settings → SharePoint lists → <b>Inbox · incoming WhatsApp messages</b> → 🛠 Build — or create it by hand: keep <b>Title</b> and add ${['WA_From', 'WA_Name', 'WA_To', 'WA_Body', 'WA_Type', 'WA_MediaId', 'WA_Time'].map(code).join(' ')} (single line of text; WA_Body = multiple lines).</p>
        <h4>2 · Power Automate flow</h4><p>Create → Instant cloud flow → trigger <b>When an HTTP request is received</b> (Who can trigger: <i>Anyone</i>; leave Method empty). Then:</p>
        <ol><li><b>Condition</b>: ${code("triggerOutputs()?['queries']?['hub.mode']")} is equal to ${code('subscribe')}.</li>
          <li><b>Yes</b> → <b>Response</b>: Status 200, Body ${code("@{triggerOutputs()?['queries']?['hub.challenge']}")} (Meta verifies the address with it).</li>
          <li><b>No</b> → a <b>Response</b> (Status 200, empty body), then <b>Apply to each</b> on ${code("@coalesce(triggerBody()?['entry']?[0]?['changes']?[0]?['value']?['messages'], json('[]'))")} → <b>Create item</b> in WA_Inbox:
            <ul><li>Title: ${code("@{items('Apply_to_each')?['id']}")}</li><li>WA_From: ${code("@{items('Apply_to_each')?['from']}")} · WA_Type: ${code("@{items('Apply_to_each')?['type']}")}</li>
            <li>WA_Name: ${code("@{triggerBody()?['entry']?[0]?['changes']?[0]?['value']?['contacts']?[0]?['profile']?['name']}")}</li>
            <li>WA_To: ${code("@{triggerBody()?['entry']?[0]?['changes']?[0]?['value']?['metadata']?['display_phone_number']}")}</li>
            <li>WA_Body: ${code("@{coalesce(items('Apply_to_each')?['text']?['body'], items('Apply_to_each')?['image']?['caption'], items('Apply_to_each')?['document']?['caption'], '')}")}</li>
            <li>WA_MediaId: ${code("@{coalesce(items('Apply_to_each')?['image']?['id'], items('Apply_to_each')?['document']?['id'], items('Apply_to_each')?['audio']?['id'], items('Apply_to_each')?['video']?['id'], '')}")}</li>
            <li>WA_Time: ${code("@{addSeconds('1970-01-01T00:00:00Z', int(items('Apply_to_each')?['timestamp']))}")}</li></ul></li></ol>
        <p>Save the flow and copy its <b>HTTP POST URL</b>.</p>
        <h4>3 · Meta</h4><p>developers.facebook.com → your app → WhatsApp → <b>Configuration</b> → Webhook: <i>Callback URL</i> = the flow URL, <i>Verify token</i> = any word → <b>Verify and save</b>; under <i>Webhook fields</i> subscribe to <b>messages</b>.</p>
        <h4>4 · Test</h4><p>Send “hi” from your phone to the company WhatsApp number — it appears in the Inbox within a minute (the page refreshes by itself every minute).</p>
        <p class="muted">Only text, captions and the type of a file are stored: pictures, documents and voice notes show as “📷 Image”, “📎 Document”… without the file. E-mails need no setup — press ✉ Load my e-mails (the Rab app registration needs Mail.Read, Mail.Send, and for shared mailboxes Mail.Read.Shared / Mail.Send.Shared).</p></div>` });
  }

  /* ---------------- styles ---------------- */
  function css() {
    if ($('#ibCss')) return; const s = document.createElement('style'); s.id = 'ibCss';
    s.textContent = `
    .ib-hero{display:flex;align-items:center;gap:16px;padding:18px 22px;border-radius:16px;background:var(--acc-grad,linear-gradient(120deg,#0b4d27,#14713a));color:#fff;margin-bottom:16px;position:relative;overflow:hidden;border-bottom:3px solid var(--rab-gold,#c9a227);box-shadow:0 12px 30px -16px rgba(0,0,0,.45)}
    .ib-hero:after{content:'';position:absolute;right:-60px;top:-80px;width:280px;height:280px;border-radius:50%;background:rgba(255,255,255,.07)}
    .ib-hic{width:52px;height:52px;border-radius:14px;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;font-size:26px;flex:none}
    .ib-htx{flex:1;display:flex;flex-direction:column}.ib-htx b{font-size:20px}.ib-htx small{opacity:.85}.ib-upd{text-align:end;position:relative;z-index:1}.ib-upd small{display:block;opacity:.8;font-size:11.5px}.ib-upd b{font-size:14px}
    .ib-card{padding:14px 16px}.ib-top{display:flex;align-items:center;gap:10px;margin-bottom:10px}.ib-ttl{flex:1;font-weight:700}.ib-ttl span{font-weight:400;font-size:12px;color:var(--muted,#64748b)}
    .ib-actw{position:relative}.ib-menu{position:absolute;right:0;top:110%;z-index:60;background:var(--card,#fff);border:1px solid var(--border,#e2e8f0);border-radius:12px;box-shadow:0 18px 40px -16px rgba(0,0,0,.4);padding:6px;min-width:240px;display:flex;flex-direction:column}
    .ib-menu[hidden]{display:none}.ib-menu button{background:transparent;border:0;text-align:start;padding:8px 10px;border-radius:8px;cursor:pointer;color:inherit;font-size:13px}.ib-menu button:hover{background:rgba(201,162,39,.14)}
    .ib-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}.ib-sp{flex:1}
    .ib-tabs{display:inline-flex;gap:4px;background:var(--bg-soft,#f1f5f9);border:1px solid var(--border,#e2e8f0);border-radius:999px;padding:3px}
    .ib-tabs button{border:0;background:transparent;border-radius:999px;padding:5px 14px;font-weight:600;cursor:pointer;color:inherit}.ib-tabs button.on{background:var(--rab-green,#0b4d27);color:#fff;box-shadow:0 2px 6px -2px rgba(0,0,0,.4)}
    #ibQ{min-width:140px;max-width:220px;flex:1;margin:0}.ib-chk{display:flex;gap:5px;align-items:center;font-size:12.5px;color:var(--muted,#64748b);white-space:nowrap}
    #ibDays,#ibMbx{margin:0;width:auto;min-width:130px}
    .ib-warn,.ib-hint{border-radius:10px;padding:7px 12px;margin:6px 0;font-size:12.5px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}.ib-warn{background:#fef3c7;border:1px solid #f59e0b;color:#78350f}.ib-hint{background:#e8f5ec;border:1px solid #86c79a;color:#0b4d27}
    .ib-g{display:grid;grid-template-columns:minmax(280px,380px) 1fr;gap:12px;height:calc(100vh - 330px);min-height:420px}
    .ib-l,.ib-r{border:1px solid var(--border,#e2e8f0);border-radius:12px;overflow:auto;background:var(--card,#fff)}.ib-r{display:flex;flex-direction:column}
    .ib-it{display:flex;gap:10px;padding:10px 12px;border-bottom:1px solid var(--border,#eef2f6);cursor:pointer;align-items:flex-start;position:relative}
    .ib-it:hover{background:rgba(11,77,39,.05)}.ib-it.on{background:rgba(11,77,39,.11)}.ib-it.on:before{content:'';position:absolute;inset-inline-start:0;top:0;bottom:0;width:3px;background:var(--rab-gold,#c9a227)}
    .ib-it.un .ib-t1 b{font-weight:800}.ib-it.bad .ib-t2{color:#dc2626}
    .ib-ic{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;font-size:15px}.ib-ic.wa{background:rgba(37,211,102,.14)}.ib-ic.ml{background:rgba(29,78,216,.1)}
    .ib-tx{flex:1;min-width:0}.ib-t1{display:flex;gap:8px;justify-content:space-between}.ib-t1 b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.ib-t1 span{font-size:11px;color:var(--muted,#64748b);white-space:nowrap}
    .ib-t2{font-size:12px;color:var(--muted,#64748b);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:2px}
    .ib-n{background:#16a34a;color:#fff;border-radius:999px;font-size:11px;font-style:normal;min-width:18px;text-align:center;padding:1px 6px;font-weight:700;align-self:center}
    .ib-empty{padding:28px;color:var(--muted,#64748b);text-align:center}.ib-pick{margin:auto}
    .ib-ph{padding:12px 14px;border-bottom:1px solid var(--border,#e2e8f0);display:flex;gap:12px;align-items:flex-start}.ib-phx{flex:1;min-width:0}.ib-phx b{font-size:15px}
    .ib-av{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;flex:none}.ib-av.wa{background:#16a34a}.ib-av.ml{background:#1d4ed8}
    .ib-pa{display:flex;gap:6px;align-items:center}.btn-lk{font-size:12px;white-space:nowrap;padding:4px 8px;border:1px solid var(--border,#e2e8f0);border-radius:8px;text-decoration:none}
    .ib-s{font-size:11.5px;color:var(--muted,#64748b)}.ib-g1{color:#16a34a}.ib-w1{color:#b45309}.ib-st{padding:0 12px 8px}
    .ib-ms{flex:1;overflow:auto;padding:14px;background:rgba(201,162,39,.05) radial-gradient(rgba(11,77,39,.06) 1px,transparent 1px) 0 0/18px 18px}
    .ib-m{display:flex;margin:6px 0}.ib-m.out{justify-content:flex-end}.ib-b{max-width:78%;padding:8px 11px;border-radius:12px;background:#fff;color:#0f172a;box-shadow:0 1px 2px rgba(0,0,0,.12);font-size:13px;word-wrap:break-word}
    .ib-m.in .ib-b{border-top-left-radius:3px}.ib-m.out .ib-b{background:#dcf8c6;border-top-right-radius:3px}.ib-b span{display:block;font-size:10.5px;color:#64748b;text-align:end;margin-top:3px}
    .ib-ty{font-size:11px;font-weight:700;color:#0b4d27}.ib-er{color:#dc2626;font-size:11.5px}
    .ib-rp{display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--border,#e2e8f0);align-items:flex-end;background:var(--card,#fff)}.ib-rp textarea{flex:1;margin:0;resize:vertical;min-height:44px}
    .ib-fr{flex:1;border:0;width:100%;background:#fff;min-height:240px}
    .ib-navb{margin-inline-start:auto;background:#16a34a;color:#fff;border-radius:999px;font-size:10.5px;font-weight:800;padding:1px 7px;line-height:16px}
    .ib-pop{display:flex;flex-direction:column;height:100%;min-height:100%;background:var(--card,#fff);border:1px solid var(--border,#e2e8f0);border-radius:12px;overflow:hidden}
    .ib-guide h4{margin:12px 0 4px;color:var(--rab-green,#0b4d27)}.ib-guide p,.ib-guide li{font-size:13px;line-height:1.55}.ib-guide code{background:rgba(100,116,139,.13);padding:1px 5px;border-radius:5px;word-break:break-all;font-size:12px}
    @media(max-width:860px){.ib-g{grid-template-columns:1fr;height:auto}.ib-l{max-height:36vh}.ib-r{min-height:52vh}.ib-sp{display:none}}`;
    document.head.appendChild(s);
  }

  /* ---------------- pages, demo data, auto refresh ---------------- */
  const at = PAGES.findIndex(p => p.sec === 'Reports'), pos = at < 0 ? PAGES.length : at;
  PAGES.splice(pos, 0,
    { id: 'inbox', sec: 'Messages', icon: '📥', label: 'Inbox', sub: 'Incoming WhatsApp messages and your e-mails — read and reply', render: render('in') },
    { id: 'sentbox', sec: 'Messages', icon: '📤', label: 'Sent box', sub: 'What you sent by WhatsApp and e-mail', render: render('sent') });
  /* refresh by itself every minute while the Inbox / Sent box is open, and the side-panel count every 5 minutes */
  setInterval(() => { const id = Nav.cur && Nav.cur.id; if ((id === 'inbox' || id === 'sentbox') && !document.hidden && !D.loading && !document.querySelector('.ib-rp textarea:focus')) refresh(id === 'inbox' ? 'in' : 'sent'); }, 60000);
  setInterval(() => { if (Auth.user && !document.hidden && !(Nav.cur && /inbox|sentbox/.test(Nav.cur.id))) loadWA(true).then(badge).catch(() => { }); }, 300000);
  let first = true;
  { const r0 = route; route = async function () { const out = await r0.apply(this, arguments); try { if (first && Auth.user) { first = false; loadWA().then(badge).catch(() => { }); } else badge(); } catch (e) { } return out; }; }
  window.RINBOX = { refresh, badge, setup };
})();
