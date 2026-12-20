/* =====================================================================
   ORBIT 741 LAYOUT & BEHAVIOUR — ported to RAB
   Every block below is an ORBIT module (file name in its heading) adapted to RAB's page.
     · ☰ Tools menu on the top bar (85-topbar-menu)          · ❓ Help — a guide for every page (81-page-help)
     · 🎨 Look menu: page brightness, side-panel look, item style, colour theme (80 / 105 / 32)
     · Side-panel looks & layouts 0–12 (105-nav-looks)        · Column tools on every list (61-col-tools)
     · Searchable drop-downs (65-select-search)               · ▾ Hide / ▸ Show on every section (34 / 98g)
     · Pop-up window buttons ⎯ ▢ ✕, drag to move (89-win-ctl) · ☰ Actions ▾ on crowded toolbars (87-actions-group)
     · Readable buttons on hover (98h) · pop-ups in front (74) · chart motion (70)
     · Security: sign-in lockout, idle sign-out (102)         · Sign-in background (103) · new-version check (60)
   ===================================================================== */


/* ---------- 85-topbar-menu ---------- */

/* ============================================================
   ☰ TOP BAR TOOLS — every top-bar button (Mobile, location, Arrange, Re-login, token, Refresh, Help, 🎨, 🌙, 🕘 …)
   is gathered under ONE "Tools" button; it drops down a panel with all of them. Buttons other scripts add later go
   into the panel automatically. The Tools button shows the token status dot and the activity count.
   ============================================================ */
(function () {
  'use strict';
  const css = document.createElement('style'); css.id = 'tbmCss';
  css.textContent = `
#tbmBtn{display:inline-flex!important;align-items:center;gap:8px;width:auto!important;padding:0 14px!important;font-size:13px!important;font-weight:700!important;position:relative}
#tbmBtn .tbm-dot{width:9px;height:9px;border-radius:50%;background:#94a3b8;box-shadow:0 0 0 2px rgba(255,255,255,.35)}#tbmBtn .tbm-dot.ok{background:#22c55e}#tbmBtn .tbm-dot.throttled{background:#f59e0b}#tbmBtn .tbm-dot.bad{background:#ef4444}
#tbmBtn .tbm-n{background:#dc2626;color:#fff;font-size:10px;font-weight:800;border-radius:999px;padding:1px 6px;line-height:15px}#tbmBtn .tbm-n:empty{display:none}
#tbmBtn .tbm-car{transition:transform .18s;display:inline-block;font-size:11px}#tbmBtn[aria-expanded="true"] .tbm-car{transform:rotate(180deg)}
nav#tbmPanel{position:fixed;z-index:99990;display:none;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-start;align-content:flex-start;padding:12px 14px 14px;border-radius:14px;width:min(560px,calc(100vw - 16px));box-sizing:border-box;box-shadow:0 22px 50px -18px rgba(2,6,23,.75),0 0 0 1px rgba(255,255,255,.12);animation:tbmIn .14s ease-out}
nav#tbmPanel.on{display:flex}@keyframes tbmIn{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}
nav#tbmPanel>*{flex:0 0 auto;white-space:nowrap}nav#tbmPanel>input[type=file],nav#tbmPanel>[hidden]{display:none!important}
nav#tbmPanel .token-pill:not(.ok):not(.throttled){background:rgba(148,163,184,.2)!important;color:inherit!important}nav#tbmPanel .token-pill:not(.ok):not(.throttled) *{color:inherit!important}
nav#tbmPanel .tbm-h{flex:1 0 100%;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;opacity:.7;margin:-2px 2px 2px}`;
  document.head.appendChild(css);

  let bar, btn, panel, lastBg = '';
  const KEEP = ['refreshBtn', 'phBtn', 'dsBtn', 'langBtn', 'themeBtn', 'activityToggle'];   /* Help · 🎨 · 🌙 · 🕘 stay on the top bar, next to Tools */
  const PRE = ['aiBtn', 'searchPill'];   /* shown on the bar just BEFORE Tools (Team Tasks alert) */
  const skip = n => n === btn || n === panel || n.nodeType !== 1 || KEEP.includes(n.id) || PRE.includes(n.id);
  const ORDER = ['msReloginBtn', 'connPill', 'sxAll'];
  function keepOut() { if (!bar || !btn) return; { let pr = btn; PRE.slice().reverse().forEach(id => { const n = document.querySelector('#' + id); if (!n || !(n instanceof Element)) return; if (n.parentElement !== bar || n.nextElementSibling !== pr) bar.insertBefore(n, pr); pr = n; }); } let ref = btn; KEEP.forEach(id => { const n = document.querySelector('#' + id); if (!n || !(n instanceof Element)) return; if (n.parentElement !== bar || n.previousElementSibling !== ref) bar.insertBefore(n, ref.nextSibling); ref = n; }); if (panel.parentElement === bar && bar.lastElementChild !== panel) bar.appendChild(panel); }
  function sweep() { if (!bar || !panel) return; keepOut(); let moved = false; [...bar.children].forEach(n => { if (!skip(n)) { panel.appendChild(n); moved = true; } });
    if (moved) { const rank = n => { const i = ORDER.indexOf(n.id); return i < 0 ? 50 : i; }; [...panel.children].filter(n => !n.classList.contains('tbm-h')).sort((a, b) => rank(a) - rank(b)).forEach(n => panel.appendChild(n)); } mirror(); }
  function mirror() { if (!btn) return; const tp = document.querySelector('#connPill'), d = btn.querySelector('.tbm-dot'), at = document.querySelector('#activityToggle'), n = btn.querySelector('.tbm-n');
    if (tp && d) { d.className = 'tbm-dot ' + (tp.classList.contains('ok') ? 'ok' : tp.classList.contains('throttled') ? 'throttled' : /no token|expired/i.test(tp.textContent) ? 'bad' : ''); d.title = tp.textContent.trim(); }
    if (n) n.textContent = ''; }
  function place() { if (!panel || !panel.classList.contains('on')) return; const r = btn.getBoundingClientRect(), tb = bar.closest('.topbar') || bar;
    const cs = getComputedStyle(tb), bg = cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage + ',' + cs.backgroundColor : cs.backgroundColor;
    if (bg !== lastBg) { panel.style.background = cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage : ''; const m = cs.backgroundColor.match(/rgba?\(([^)]+)\)/), pr = m ? m[1].split(',').map(Number) : [15, 35, 71, 1], al = pr.length > 3 ? pr[3] : 1, tc = (cs.color.match(/\d+/g) || [255]).slice(0, 3).map(Number), lightTxt = tc.reduce((a, b) => a + b, 0) > 380; panel.style.backgroundColor = al >= .95 ? cs.backgroundColor : lightTxt ? '#0f2347' : '#ffffff'; if (al < .95 && !lightTxt) panel.style.background = '#ffffff'; panel.style.color = cs.color; lastBg = bg; }
    panel.style.top = (r.bottom + 8) + 'px'; const w = panel.offsetWidth; panel.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; }
  function toggle(on) { if (!panel) return; on = on == null ? !panel.classList.contains('on') : on; sweep(); panel.classList.toggle('on', on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { lastBg = ''; place(); } }
  function init() { bar = document.querySelector('.topbar .topbar-actions') || document.querySelector('.topbar-actions'); if (!bar || bar.dataset.tbm) return; bar.dataset.tbm = '1';
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'tbmBtn'; btn.className = 'icon-btn'; btn.title = 'Tools — Microsoft sign-in, SharePoint connection, sections'; btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="tbm-dot"></span>☰ Tools<span class="tbm-n"></span><span class="tbm-car">▾</span>';
    panel = document.createElement('nav'); panel.id = 'tbmPanel'; panel.dataset.nohc = '1'; panel.innerHTML = '<div class="tbm-h">Tools</div>';
    bar.appendChild(btn); bar.appendChild(panel); sweep();
    btn.addEventListener('click', e => { e.stopPropagation(); toggle(); });
    document.addEventListener('click', e => { if (!panel.classList.contains('on')) return; if (e.target.closest('#tbmPanel,#tbmBtn')) return; toggle(false); }, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('on')) toggle(false); });
    window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
    new MutationObserver(() => sweep()).observe(bar, { childList: true });
    const tp = document.querySelector('#connPill'), at = document.querySelector('#activityToggle'), mo = new MutationObserver(mirror);
    if (tp) mo.observe(tp, { attributes: true, childList: true, subtree: true, characterData: true }); if (at) mo.observe(at, { attributes: true });
    setInterval(mirror, 4000); }
  const boot = () => { init(); sweep(); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot(); setTimeout(boot, 1200); setTimeout(sweep, 3000);
  window.TBM = { open: () => toggle(true), close: () => toggle(false), sweep };
})();



/* ---------- 102-security — sign-in lockout, idle sign-out, link/window safety ---------- */
(function () {
  'use strict';
  const LK = LS_BASE + '_authlock', MAX = 5, BASE_MS = 60e3, IDLE_MS = 60 * 60e3, WARN_MS = 2 * 60e3;
  /* 1. sign-in lockout: 5 wrong passwords → locked, doubling each time (1, 2, 4 … max 30 min); the counter lives in this browser */
  const rd = () => { try { return JSON.parse(localStorage.getItem(LK) || '{}') || {}; } catch (e) { return {}; } }, wr = o => { try { localStorage.setItem(LK, JSON.stringify(o)); } catch (e) { } };
  const left = () => Math.max(0, (rd().until || 0) - Date.now());
  const say = t => { const err = $('#loginError'); if (err) { err.textContent = t; err.classList.add('visible'); } };
  const orig = doLogin;
  doLogin = async function (e) {   // replaces the sign-in handler before the page binds it
    if (e) e.preventDefault();
    const l = left(); if (l > 0) return say('🔒 Too many wrong attempts. Try again in ' + Math.ceil(l / 1000) + ' seconds.');
    await orig.call(this, null);
    if (Auth.user) { try { localStorage.removeItem(LK); } catch (x) { } return; }
    const msg = ($('#loginError') || {}).textContent || '';
    if (/password|not found|unknown|invalid|incorrect|wrong|inactive|no user/i.test(msg) && !/SharePoint|Microsoft|network|reach|local file/i.test(msg)) {
      const o = rd(); o.n = (o.n || 0) + 1; o.last = Date.now();
      if (o.n >= MAX) { o.until = Date.now() + Math.min(30 * 60e3, BASE_MS * Math.pow(2, Math.min(5, o.n - MAX))); say('🔒 Too many wrong attempts. Sign-in is locked for ' + Math.ceil((o.until - Date.now()) / 60e3) + ' minute(s).'); addActivity('auth', 'Sign-in locked after ' + o.n + ' wrong attempts (' + (($('#loginUser') || {}).value || '') + ')'); }
      else if (MAX - o.n <= 2) say(msg + ' — ' + (MAX - o.n) + ' attempt(s) left before sign-in is locked.');
      wr(o);
    }
  };
  /* 2. idle sign-out after 60 minutes without any activity (warning 2 minutes before) */
  let last = Date.now(), warned = null;
  const bump = () => { last = Date.now(); if (warned) { warned.remove(); warned = null; } };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, bump, { passive: true, capture: true }));
  setInterval(() => {
    if (!Auth.user) { last = Date.now(); return; }
    const idle = Date.now() - last;
    if (idle >= IDLE_MS) { addActivity('auth', 'Signed out (idle for 60 minutes)'); try { Modal.close(); } catch (e) { } const b = $('#logoutBtn'); if (b) b.click(); else location.reload(); }
    else if (idle >= IDLE_MS - WARN_MS && !warned) { warned = document.createElement('div'); warned.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#7c2d12;color:#fff;padding:12px 18px;border-radius:12px;z-index:100000;box-shadow:0 10px 30px rgba(0,0,0,.4);font:600 14px system-ui'; warned.textContent = '⏱ You will be signed out in 2 minutes because of inactivity — move the mouse or press a key to stay.'; document.body.appendChild(warned); }
  }, 15000);
  /* 3. every new window opened to an address is isolated from this page */
  const wo = window.open; window.open = function (u, t, f) { const named = t && t !== '_blank'; if (u && /^https?:/i.test(String(u)) && !named && !/noopener/.test(f || '')) return wo.call(window, u, '_blank', (f ? f + ',' : '') + 'noopener,noreferrer'); return wo.apply(window, arguments); };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[target=_blank]'); if (a) a.rel = ((a.rel || '') + ' noopener noreferrer').trim(); }, true);
})();


/* ---------- 89-win-ctl — every pop-up window gets ⎯ ▢ ✕ and can be moved by its title bar ---------- */
(function () {
  const st = document.createElement('style'); st.textContent = `
#modal .modal-head{cursor:move;user-select:none;gap:6px}#modal .modal-head #modalTitle{flex:1;min-width:0}
.mdl-ctl{width:30px;height:30px;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.14);color:inherit;cursor:pointer;font-size:14px;font-weight:800;line-height:1;display:inline-flex;align-items:center;justify-content:center;padding:0;flex:none}
.mdl-ctl:hover{background:rgba(255,255,255,.28)}#modal .modal-head .x-btn{background:#dc2626!important;color:#fff!important;border-color:rgba(255,255,255,.8)!important}
#modal.mdl-max{width:calc(100vw - 24px)!important;max-width:none!important;height:calc(100vh - 24px)!important;max-height:none!important;transform:none!important;display:flex;flex-direction:column}#modal.mdl-max .modal-body{flex:1;max-height:none!important}
#modalBg.mdl-min{display:none!important}
#mdlDock{position:fixed;left:16px;bottom:16px;z-index:100040;display:none;align-items:center;gap:8px;padding:8px 10px 8px 14px;border-radius:12px;background:var(--acc-1,#1f2937);color:#fff;box-shadow:0 12px 30px rgba(0,0,0,.35);font:600 13px system-ui;cursor:pointer;max-width:min(420px,90vw)}
#mdlDock.on{display:flex}#mdlDock span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#mdlDock button{border:0;border-radius:7px;padding:3px 8px;cursor:pointer;font-weight:800}`;
  document.head.appendChild(st);
  let dx = 0, dy = 0;
  const box = () => $('#modal'), place = () => { const m = box(); if (m && !m.classList.contains('mdl-max')) m.style.transform = dx || dy ? `translate(${dx}px,${dy}px)` : ''; };
  function dock(on) { let d = $('#mdlDock'); if (!d) { d = document.createElement('div'); d.id = 'mdlDock'; d.title = 'Open the window again'; d.innerHTML = '<span>▣</span><span data-t></span><button type="button" data-o>▢ Open</button>'; d.onclick = () => dock(false); document.body.appendChild(d); }
    $('#modalBg').classList.toggle('mdl-min', on); d.classList.toggle('on', on); if (on) d.querySelector('[data-t]').textContent = $('#modalTitle').textContent; }
  function controls() {
    const h = $('#modal .modal-head'); if (!h || h.querySelector('.mdl-ctl')) return; const x = $('#modalX');
    const mk = (t, title, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'mdl-ctl'; b.textContent = t; b.title = title; b.onclick = e => { e.stopPropagation(); fn(b); }; h.insertBefore(b, x); return b; };
    mk('⎯', 'Minimise — keep it open at the bottom-left and work on the page', () => dock(true));
    mk('▢', 'Full size / normal size', b => { const m = box(), on = !m.classList.contains('mdl-max'); m.classList.toggle('mdl-max', on); b.textContent = on ? '❐' : '▢'; if (!on) place(); });
    x.title = 'Close'; h.addEventListener('dblclick', e => { if (!e.target.closest('button')) h.querySelector('.mdl-ctl:nth-of-type(2)').click(); });
    h.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button') || box().classList.contains('mdl-max')) return; const sx = e.clientX - dx, sy = e.clientY - dy; h.setPointerCapture(e.pointerId);
      const mv = ev => { dx = Math.max(-innerWidth / 2 + 80, Math.min(innerWidth / 2 - 80, ev.clientX - sx)); dy = Math.max(-innerHeight / 2 + 40, Math.min(innerHeight - 120, ev.clientY - sy)); place(); };
      const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); }; h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up);
    });
  }
  const o = Modal.open.bind(Modal), c = Modal.close.bind(Modal);
  Modal.open = function () { controls(); dx = dy = 0; const m = box(); m.style.transform = ''; const r = o.apply(Modal, arguments); m.classList.remove('mdl-max'); const b = $('#modal .mdl-ctl:nth-of-type(2)'); if (b) b.textContent = '▢'; dock(false); return r; };
  Modal.close = function () { dock(false); return c.apply(Modal, arguments); };
})();

/* ---------- 87-actions-group — a crowded toolbar keeps its main buttons; the rest go behind ☰ Actions ▾ ---------- */
(function () {
  const MAX = 6, BAR = '.view.active .toolbar, .view.active .card-header .btn-row, .view.active .btn-row';
  const KEEPK = ['success', 'primary', 'danger', 'ag-btn', 'cc-btn', 'sx-btn', 'keep'];   /* 'keep' = always on the toolbar */
  const KEEPTXT = /^\W*(new|add|save|post|refresh|reload|back|apply|ok|clear|search)\b/i;
  const NAV = /^[\s◀▶⏮⏭‹›«»←→◂▸]+$/, NAVID = /(Prev|Next|First|Last)$/;   /* record arrows always stay on the toolbar */
  const plain = b => b.tagName === 'BUTTON' && !KEEPK.some(k => b.classList.contains(k)) && !KEEPTXT.test((b.textContent || '').trim()) && !NAV.test(b.textContent || '') && !NAVID.test(b.id || '') && b.style.display !== 'none' && !b.closest('.ag-hid');
  const st = document.createElement('style'); st.textContent = `.ag-btn{margin-left:auto;white-space:nowrap}
#agMenu{position:fixed;z-index:100050;min-width:240px;max-width:min(360px,92vw);max-height:70vh;overflow:auto;background:var(--card,#fff);color:var(--text,#111827);border:1px solid var(--border,#cbd5e1);border-radius:12px;box-shadow:0 16px 40px rgba(15,23,42,.28);padding:6px}
#agMenu .ag-h{font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;opacity:.65;padding:6px 10px 4px}
#agMenu button{display:block;width:100%;text-align:left;border:0;background:transparent;color:inherit;padding:8px 10px;border-radius:8px;font-size:13px;cursor:pointer}#agMenu button:hover{background:var(--gray-100,#f1f5f9)}#agMenu button:disabled{opacity:.45;cursor:default}`;
  document.head.appendChild(st);
  function fold(c) {
    if (c._ag || c.closest('#modal,#agMenu,.ag-hid')) return; const had = c.querySelector(':scope > .ag-btn'), btns = [...c.children].filter(plain);
    if (!had && ([...c.children].filter(k => k.tagName === 'BUTTON').length <= MAX || btns.length < 2)) return; if (had && !btns.length) return;
    c._ag = 1; let ab = c.querySelector(':scope > .ag-btn'), hid = c.querySelector(':scope > .ag-hid');
    if (!ab) { ab = document.createElement('button'); ab.type = 'button'; ab.className = 'secondary small ag-btn'; ab.textContent = '☰ Actions ▾'; ab.title = 'More actions of this page'; hid = document.createElement('div'); hid.className = 'ag-hid'; hid.style.display = 'none'; c.appendChild(ab); c.appendChild(hid);
      ab.onclick = e => { e.stopPropagation(); menu(ab, hid); }; }
    btns.forEach(b => hid.appendChild(b)); c._ag = 0;
  }
  function menu(ab, hid) {
    let m = $('#agMenu'); if (m) { m.remove(); if (m._for === ab) return; }
    m = document.createElement('div'); m.id = 'agMenu'; m._for = ab; m.innerHTML = '<div class="ag-h">Actions</div>';
    [...hid.children].forEach(b => { const i = document.createElement('button'); i.type = 'button'; const tx = b.textContent.trim(); i.textContent = tx.replace(/[^\p{L}\p{N}]/gu, '').length < 2 ? (tx + ' ' + (b.title || b.getAttribute('aria-label') || '')).trim() : tx; i.title = b.title || ''; i.disabled = b.disabled; i.onclick = () => { m.remove(); b.click(); }; m.appendChild(i); });
    document.body.appendChild(m); const r = ab.getBoundingClientRect(); m.style.top = Math.min(r.bottom + 6, innerHeight - m.offsetHeight - 8) + 'px'; m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px';
    setTimeout(() => document.addEventListener('click', function f(e) { if (e.target.closest('#agMenu')) return; document.removeEventListener('click', f, true); m.remove(); }, true), 0);
  }
  let t = 0; new MutationObserver(() => { if (t) return; t = setTimeout(() => { t = 0; $$(BAR).forEach(c => { try { fold(c); } catch (e) { } }); }, 200); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { const m = $('#agMenu'); if (m) m.remove(); } });
})();

/* ---------- 70-chart-motion — every chart grows in when it is drawn ---------- */
(function () {
  const st = document.createElement('style'); st.textContent = `
@media (prefers-reduced-motion:no-preference){
.view.active svg[role=img] rect:not([fill=none]):not([width="100%"]){transform-box:fill-box;transform-origin:50% 100%;animation:cmUp .9s cubic-bezier(.2,.7,.2,1) both}
.view.active svg[role=img] path,.view.active svg[role=img] polyline{stroke-dasharray:2400;stroke-dashoffset:0;animation:cmLine 1.4s ease-out both}
.view.active svg[role=img] circle{animation:cmPop .5s .7s ease-out both;transform-box:fill-box;transform-origin:center}
.view.active svg[role=img] rect:nth-of-type(3n+1){animation-delay:.04s}.view.active svg[role=img] rect:nth-of-type(3n+2){animation-delay:.1s}.view.active svg[role=img] rect:nth-of-type(3n){animation-delay:.16s}}
@keyframes cmUp{from{transform:scaleY(0);opacity:.3}to{transform:none;opacity:1}}@keyframes cmLine{from{stroke-dashoffset:2400}to{stroke-dashoffset:0}}@keyframes cmPop{from{transform:scale(0)}to{transform:none}}`;
  document.head.appendChild(st);
})();


/* ---------- 17 · Arrange blocks (ORBIT) + resize every block in BOTH directions (RAB) ----------
   · re-order the sections of any page: ☰ Tools → ↕ Arrange, then drag ⠿ or use ▲ ▼ (as ORBIT)
   · the layout is LOCKED; ☰ Tools → 🔓 Change layout / resize unlocks it, then drag a section's right edge ↔, bottom edge ↕ or corner ↘.
     A narrower section lets the next one sit beside it; widths snap to ¼ ⅓ ½ ⅔ ¾ and full width.
   · double-click an edge = original size of that section; ↺ Reset this page (Arrange bar) = original order and sizes
   · everything is remembered per page in this browser; on a phone the sections stay full width */
(function () {
  const SEL = '.card', SK = '#modal,#aiPanel,#phPanel,#cfgGate,#dsMenu,#agMenu', OK = LS_BASE + '_ord_', SZK = LS_BASE + '_size_', GAP = 16, SNAP = [25, 100 / 3, 50, 200 / 3, 75, 100];
  const ls = { g: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, s: (k, v) => { try { v ? localStorage.setItem(k, JSON.stringify(v)) : localStorage.removeItem(k); } catch (e) { } } };
  const tx = el => ((el.querySelector('.card-title,h3,h2,b') || el).textContent || '').trim().replace(/[\d,.()%]+/g, '').replace(/\s+/g, ' ').slice(0, 32) || 'block';
  const bk1 = el => el.id || tx(el), bkey = (el, seen) => { const k = bk1(el), n = seen[k] = (seen[k] || 0) + 1; return n > 1 ? k + '#' + n : k; };
  const top = c => c.matches(SEL) && !c.closest(SK) && !(c.parentElement && c.parentElement.closest(SEL));
  const blocks = p => [...p.children].filter(top);
  const keys = p => { const seen = {}; return blocks(p).map(c => bkey(c, seen)); };
  const groups = view => { const ps = new Set(); view.querySelectorAll(SEL).forEach(c => { if (top(c)) ps.add(c.parentElement); }); return [...ps].map(p => ({ p, key: view.id + '/' + (p === view ? 'root' : (p.id || (String(p.className).split(' ')[0] || p.tagName))) })); };
  const orig = {};
  function reorder(p, order) { const bl = blocks(p), seen = {}, ks = bl.map(c => bkey(c, seen)), idx = k => { const i = order.indexOf(k); return i < 0 ? 1e6 + ks.indexOf(k) : i; }, sorted = bl.map((c, i) => [c, idx(ks[i])]).sort((a, b) => a[1] - b[1]).map(x => x[0]); if (sorted.every((c, i) => c === bl[i])) return; const ph = bl.map(c => { const m = document.createComment(''); p.insertBefore(m, c); return m; }); bl.forEach(c => c.remove()); sorted.forEach((c, i) => { p.insertBefore(c, ph[i]); ph[i].remove(); }); }

  /* ---- sizes ---- */
  const sizes = view => ls.g(SZK + view.id) || {};
  const wCss = pct => `calc(${pct}% - ${(GAP * (100 - pct) / 100).toFixed(2)}px)`;
  /* a section inside a grid (e.g. the dashboard charts) is resized by whole columns; elsewhere by width % */
  const isGrid = p => /grid/.test(getComputedStyle(p).display), gcols = p => getComputedStyle(p).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
  function applySize(b, s) {
    const g = isGrid(b.parentElement), w = !g && s && s.w && s.w < 99.5 ? s.w : 0, sp = g && s && s.span ? Math.min(s.span, gcols(b.parentElement)) : 0, h = s && s.h ? s.h : 0;
    b.classList.toggle('arr-w', !!w); b.style.width = w ? wCss(w) : ''; b.style.gridColumn = sp ? 'span ' + sp : ''; b.classList.toggle('arr-h', !!h); b.style.height = h ? h + 'px' : '';
  }
  function sizeAll(view) {
    const S = sizes(view); groups(view).forEach(({ p, key }) => { const seen = {}; let any = false; blocks(p).forEach(b => { const s = S[key + '|' + bkey(b, seen)]; applySize(b, s); if (b.classList.contains('arr-w')) any = true; handles(b); }); p.classList.toggle('arr-flex', any && !isGrid(p)); });
  }
  function handles(b) { if (b.querySelector(':scope>.rz-se')) return; ['e', 's', 'se'].forEach(d => { const h = document.createElement('div'); h.className = 'rz rz-' + d; h.title = { e: 'Drag to make this section wider / narrower', s: 'Drag to make this section taller / shorter', se: 'Drag to resize this section' }[d] + ' · double-click = original size'; b.appendChild(h); }); }
  function keyOf(b) { const v = b.closest('.view'), p = b.parentElement, g = groups(v).find(x => x.p === p), seen = {}; let k = ''; blocks(p).forEach(c => { const kk = bkey(c, seen); if (c === b) k = kk; }); return { v, p, k: g.key + '|' + k }; }
  function saveSize(b, s) { const { v, p, k } = keyOf(b), S = sizes(v); if (s && (s.w || s.h || s.span)) S[k] = s; else delete S[k]; ls.s(SZK + v.id, Object.keys(S).length ? S : null); applySize(b, s); if (!p.classList.contains('arr-flex') && isGrid(p)) return; p.classList.toggle('arr-flex', blocks(p).some(c => c.classList.contains('arr-w'))); }
  let rz = null;
  document.addEventListener('pointerdown', e => {
    const h = e.target.closest && e.target.closest('.rz'); if (!h || e.button !== 0 || !on) return; e.preventDefault(); e.stopPropagation();
    const b = h.parentElement, p = b.parentElement, r = b.getBoundingClientRect(), cw = p.getBoundingClientRect().width - parseFloat(getComputedStyle(p).paddingLeft || 0) - parseFloat(getComputedStyle(p).paddingRight || 0);
    const dir = h.className.replace(/.*rz-/, ''), g = !p.classList.contains('arr-flex') && isGrid(p), gs = getComputedStyle(p), gap = parseFloat(gs.columnGap) || 0, cols = g ? gcols(p) : 1;
    rz = { b, p, dir, g, cols, gap, colW: (cw - gap * (cols - 1)) / cols, x: e.clientX, y: e.clientY, w: r.width, h: r.height, cw, s: Object.assign({}, (sizes(b.closest('.view'))[keyOf(b).k]) || {}) };
    h.setPointerCapture(e.pointerId); document.body.classList.add('rz-on', 'rz-' + dir); b.classList.add('rz-act');
    if (dir !== 's' && !rz.g) p.classList.add('arr-flex');
  }, true);
  document.addEventListener('pointermove', e => {
    if (!rz) return; if (!e.buttons) return endRz(); const { b, dir } = rz;
    if (dir !== 's' && rz.g) { const sp = Math.max(1, Math.min(rz.cols, Math.round((rz.w + e.clientX - rz.x + rz.gap) / (rz.colW + rz.gap)))); rz.s.span = sp; delete rz.s.w; b.style.gridColumn = 'span ' + sp; rz.tip = sp + ' of ' + rz.cols + ' columns'; }
    else if (dir !== 's') { let w = Math.max(240, Math.min(rz.cw, rz.w + e.clientX - rz.x)), pct = w / rz.cw * 100; const sn = SNAP.find(x => Math.abs(x - pct) < 2.5); if (sn) pct = sn; rz.s.w = Math.round(pct * 10) / 10; b.classList.toggle('arr-w', pct < 99.5); b.style.width = pct < 99.5 ? wCss(pct) : ''; rz.tip = Math.round(pct) + '%'; }
    if (dir !== 'e') { const hh = Math.max(90, Math.round(rz.h + e.clientY - rz.y)); rz.s.h = hh; b.classList.add('arr-h'); b.style.height = hh + 'px'; rz.tip = (dir === 'se' ? rz.tip + ' × ' : '') + hh + 'px'; }
    tip(e, rz.tip);
  }, true);
  const endRz = () => { if (!rz) return; const { b, s } = rz; if (s.w >= 99.5) delete s.w; saveSize(b, s); document.body.classList.remove('rz-on', 'rz-e', 'rz-s', 'rz-se'); b.classList.remove('rz-act'); rz = null; tip(); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => document.addEventListener(ev, endRz, true));
  document.addEventListener('dblclick', e => { const h = e.target.closest && e.target.closest('.rz'); if (!h || !on) return; const b = h.parentElement, d = h.className.replace(/.*rz-/, ''), S = Object.assign({}, sizes(b.closest('.view'))[keyOf(b).k] || {}); if (d !== 's') { delete S.w; delete S.span; } if (d !== 'e') delete S.h; saveSize(b, S); });
  function tip(e, t) { let el = document.querySelector('#rzTip'); if (!e) { if (el) el.remove(); return; } if (!el) { el = document.createElement('div'); el.id = 'rzTip'; document.body.appendChild(el); } el.textContent = t || ''; el.style.left = (e.clientX + 14) + 'px'; el.style.top = (e.clientY + 14) + 'px'; }

  /* ---- arrange mode (ORBIT) ---- */
  function applyAll() { const v = document.querySelector('.view.active'); if (!v) return; groups(v).forEach(({ p, key }) => { if (blocks(p).length < 2) return; if (!orig[key]) orig[key] = keys(p); const sv = ls.g(OK + key); if (sv) reorder(p, sv); }); sizeAll(v); if (on) refresh(); }
  let on = false, drag = null; const layer = document.createElement('div'); layer.id = 'arrLayer'; document.body.appendChild(layer);
  const css = document.createElement('style'); css.textContent = `
#arrLayer{position:fixed;inset:0;pointer-events:none;z-index:60}.arr-p{position:fixed;pointer-events:auto;display:flex;gap:2px;background:linear-gradient(120deg,var(--acc-1,#1f2321),var(--acc-2,#0e7a3a));color:#fff;border-radius:999px;padding:2px 4px;font-size:12px;box-shadow:0 2px 8px rgba(0,0,0,.3);transform:translateX(-50%);user-select:none;border:1px solid rgba(201,162,39,.7)}
.arr-p span{padding:2px 8px;cursor:pointer;border-radius:999px}.arr-p span:hover{background:rgba(255,255,255,.25)}.arr-p [data-drag]{cursor:grab}
body.arr-on .view.active [data-arr]{outline:2px dashed #c9a227;outline-offset:3px}body.arr-on [data-arr].arr-drag{opacity:.45}
#arrBar{display:none;margin:0;padding:9px 24px;background:var(--brand-light,#e7f3ec);border-bottom:1px solid var(--border);align-items:center;gap:10px;flex-wrap:wrap;font-size:13px}body.arr-on #arrBar{display:flex}#arrBar .sp{margin-left:auto;display:flex;gap:6px}
.arr-flex,.view.active.arr-flex{display:flex!important;flex-wrap:wrap;column-gap:${GAP}px;align-items:flex-start}.arr-flex>*{flex:0 0 100%;min-width:0;max-width:100%}.arr-flex>.arr-w{flex:0 0 auto}
.view .card{position:relative}.arr-h{overflow:auto}.cc-collapsed.arr-h{height:auto!important;overflow:visible}
.rz{position:absolute;z-index:4;display:none}body.arr-on .view.active .card>.rz{display:block}
.rz-e{top:12px;bottom:14px;right:-5px;width:10px;cursor:ew-resize}.rz-e::after{content:"";position:absolute;top:50%;left:3px;width:4px;height:38px;margin-top:-19px;border-radius:3px;background:#c9a227}
.rz-s{left:14px;right:14px;bottom:-5px;height:10px;cursor:ns-resize}.rz-s::after{content:"";position:absolute;left:50%;top:3px;height:4px;width:38px;margin-left:-19px;border-radius:3px;background:#c9a227}
.rz-se{right:-3px;bottom:-3px;width:18px;height:18px;cursor:nwse-resize}.rz-se::after{content:"";position:absolute;right:5px;bottom:5px;width:9px;height:9px;border-right:2.5px solid #c9a227;border-bottom:2.5px solid #c9a227;border-radius:0 0 3px 0}
.rz-act{outline:2px solid #c9a227;outline-offset:2px}body.rz-on,body.rz-on *{user-select:none!important}body.rz-e *{cursor:ew-resize!important}body.rz-s *{cursor:ns-resize!important}body.rz-se *{cursor:nwse-resize!important}
#arrBtn.arr-btn-on{background:#c9a227!important;color:#1f2321!important;font-weight:700}#rzTip{position:fixed;z-index:100080;background:#1f2321;color:#e6c65a;font:600 12px system-ui;padding:3px 8px;border-radius:6px;pointer-events:none}
body.arr-on .cc-collapsed>.rz{display:block!important}
@media (max-width:900px){.arr-flex>.arr-w{width:100%!important;flex-basis:100%!important}.view .card{grid-column:auto!important}.arr-h{height:auto!important}.rz{display:none!important}}
@media print{.rz,#arrBar,#arrLayer{display:none!important}.arr-h{height:auto!important;overflow:visible!important}}`;
  document.head.appendChild(css);
  const content = document.querySelector('#content'), bar = document.createElement('div'); bar.id = 'arrBar';
  bar.innerHTML = '<b>🔓 Layout unlocked</b><span>drag ⠿ (or ▲ ▼) to move a section · drag a gold edge or corner to resize it, wider/narrower ↔ or taller/shorter ↕ · double-click a grip = original size — saved in this browser</span><span class="sp"><button type="button" class="ghost small" data-r>↺ Reset this page</button><button type="button" class="small" data-d>🔒 Lock layout</button></span>';
  if (content) content.parentElement.insertBefore(bar, content);
  const actv = () => document.querySelector('.view.active');
  function refresh() { if (drag) { place(); return; } layer.innerHTML = ''; document.querySelectorAll('[data-arr]').forEach(e => e.removeAttribute('data-arr')); if (!on) return; const v = actv(); if (!v) return; groups(v).forEach(({ p, key }) => { const bl = blocks(p); if (bl.length < 2) return; bl.forEach(b => { b.setAttribute('data-arr', '1'); const r = b.getBoundingClientRect(); if (r.width < 40 || r.height < 20) return; const pl = document.createElement('div'); pl.className = 'arr-p'; pl.innerHTML = '<span data-up title="Move up">▲</span><span data-drag draggable="true" title="Drag to a new position">⠿ Drag</span><span data-dn title="Move down">▼</span><span data-fw title="Full width, original height">⤢</span>'; pl._b = b; pl._k = key; pl._p = p; layer.appendChild(pl); }); }); place(); }
  function place() { layer.querySelectorAll('.arr-p').forEach(pl => { const r = pl._b.getBoundingClientRect(); pl.style.display = r.bottom < 80 || r.top > innerHeight - 24 ? 'none' : ''; pl.style.left = (r.left + r.width / 2) + 'px'; pl.style.top = Math.max(r.top + 6, 76) + 'px'; }); }
  const save = (p, key) => { ls.s(OK + key, keys(p)); };
  layer.addEventListener('click', e => { const pl = e.target.closest('.arr-p'); if (!pl) return; if (e.target.closest('[data-fw]')) { saveSize(pl._b, null); refresh(); return; } const up = e.target.closest('[data-up]'), dn = e.target.closest('[data-dn]'); if (!up && !dn) return; const b = pl._b, bl = blocks(pl._p), i = bl.indexOf(b); if (up && i > 0) pl._p.insertBefore(b, bl[i - 1]); else if (dn && i < bl.length - 1) pl._p.insertBefore(bl[i + 1], b); else return; save(pl._p, pl._k); sizeAll(actv()); refresh(); try { b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (_) { } });
  layer.addEventListener('dragstart', e => { const pl = e.target.closest('.arr-p'); if (!pl || !e.target.closest('[data-drag]')) { e.preventDefault(); return; } drag = pl; pl._b.classList.add('arr-drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', 'block'); } catch (_) { } });
  document.addEventListener('dragover', e => { if (!drag) return; let t = e.target; while (t && t !== document.body && !(t.getAttribute && t.getAttribute('data-arr') && t.parentElement === drag._p)) t = t.parentElement; if (!t || t === document.body || t === drag._b) return; e.preventDefault(); const r = t.getBoundingClientRect(), d = drag._b.getBoundingClientRect(), row = Math.abs(r.top - d.top) < 8, before = row ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2; if (before) { if (t.previousElementSibling !== drag._b) drag._p.insertBefore(drag._b, t); } else if (t.nextElementSibling !== drag._b) drag._p.insertBefore(drag._b, t.nextSibling); });
  document.addEventListener('drop', e => { if (drag) e.preventDefault(); });
  document.addEventListener('dragend', () => { if (!drag) return; drag._b.classList.remove('arr-drag'); save(drag._p, drag._k); drag = null; sizeAll(actv()); refresh(); });
  const setOn = v => { on = v; document.body.classList.toggle('arr-on', on); const bt = document.querySelector('#arrBtn'); if (bt) { bt.textContent = on ? '🔒 Lock layout' : '🔓 Change layout / resize'; bt.classList.toggle('arr-btn-on', on); } refresh(); };
  bar.addEventListener('click', e => { if (e.target.closest('[data-d]')) setOn(false); else if (e.target.closest('[data-r]')) { const v = actv(); if (!v) return; groups(v).forEach(({ p, key }) => { if (orig[key]) reorder(p, orig[key]); ls.s(OK + key, null); }); ls.s(SZK + v.id, null); sizeAll(v); refresh(); sectionToast('↺ Original order and sizes restored for this page.', 'success'); } });
  const acts = document.querySelector('.topbar-actions'); if (acts) { const bt = document.createElement('button'); bt.type = 'button'; bt.id = 'arrBtn'; bt.className = 'icon-btn'; bt.style.cssText = 'width:auto;padding:0 10px;font-size:13px;'; bt.title = 'The layout is locked. Click to move and resize the sections of this page; click again (or Esc) to lock it.'; bt.textContent = '🔓 Change layout / resize'; bt.addEventListener('click', () => setOn(!on)); acts.appendChild(bt); }
  window.addEventListener('scroll', () => { if (on) place(); }, true); window.addEventListener('resize', () => { if (on) place(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && on && !drag) setOn(false); });
  let t = null; if (content) new MutationObserver(ms => { if (rz || drag) return; if (ms.every(m => [...m.addedNodes].every(n => n.nodeType === 1 && n.classList.contains('rz')))) return; clearTimeout(t); t = setTimeout(applyAll, 250); }).observe(content, { childList: true, subtree: true });
  setTimeout(applyAll, 400);
  window.arrApply = applyAll;
})();


/* ---------- 105-nav-looks (RAB colours) ---------- */

/* ORBIT side-panel looks & layouts (build 629).
   0 = current panel · 1-6 = colour/style designs · 7-12 = different layouts.
   The administrator chooses the default for everyone (kept in SharePoint, item "SidePanelLook") or for his own view only. */
(function () {
  'use strict';
  var LB = (typeof LS_BASE !== 'undefined' ? LS_BASE : 'sp_dashboard_secure_v12'), KC = LB + '_navlook_all', KM = LB + '_navlook_me', KP = LB + '_navpins', KR = LB + '_navrecent', ITEM = 'SidePanelLook';
  var LOOKS = [
    { id: '0', n: 'Current panel', d: 'The side panel as it is today.', g: 'Current' },
    { id: '1', n: '1 · Clean light', d: 'White panel, dark text, green selected page.', g: 'Design' },
    { id: '2', n: '2 · Deep green', d: 'Dark green panel, rounded selected page.', g: 'Design' },
    { id: '3', n: '3 · Soft glass', d: 'Translucent frosted panel with thin borders.', g: 'Design' },
    { id: '4', n: '4 · Midnight gradient', d: 'Navy to indigo gradient, green marker on the selected page.', g: 'Design' },
    { id: '5', n: '5 · Pills & cards', d: 'Light panel, every group is a white rounded card.', g: 'Design' },
    { id: '6', n: '6 · High contrast', d: 'Charcoal-black panel, white selected page, capital group names.', g: 'Design' },
    { id: '7', n: '7 · Top bar + drop-down', d: 'Groups across the top, pages in a drop-down menu. Full width for the page.', g: 'Layout' },
    { id: '8', n: '8 · Two-level panel', d: 'Groups in a narrow column, the pages of the open group in a second column.', g: 'Layout' },
    { id: '9', n: '9 · Bottom dock', d: 'A floating dock of groups at the bottom; pages open above it. Good on tablets.', g: 'Layout' },
    { id: '10', n: '10 · Search, pinned & recent', d: 'Search box, your pinned pages and recently used pages. All pages one click away.', g: 'Layout' },
    { id: '11', n: '11 · Tile menu drawer', d: 'A ☰ button opens a drawer of coloured group tiles.', g: 'Layout' },
    { id: '12', n: '12 · Accordion + page outline', d: 'One group open at a time, and a right-hand outline to jump inside the page.', g: 'Layout' }
  ];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var rd = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, wr = function (k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
  var jr = function (k, d) { try { return JSON.parse(rd(k)) || d; } catch (e) { return d; } };
  var ok = function (id) { return LOOKS.some(function (l) { return l.id === id; }); };
  var cur = '0', prevActive = '';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function effective() { var m = rd(KM), c = rd(KC); return ok(m) ? m : ok(c) ? c : '0'; }

  /* ---------------- CSS ---------------- */
  var css = '';
  function D(n, rules) { css += rules.replace(/@/g, 'html body[data-nl="' + n + '"] '); }
  /* designs 1-6 (colours only; they work on phones too) */
  D(1, '@.sidebar{background:#fff!important;color:#1f2321;border-right:1px solid #dfe9e3;--sidebar-hover:#eef6f1}@.sidebar-header{background:#0e7a3a!important}@.sidebar-header .sidebar-brand,@.sidebar-header .sidebar-tagline{color:#fff!important}@.user-name{color:#1f2321!important}@.sidebar-footer,@.user-role{color:#5f6b64!important}@.user-card,@.sidebar-footer{border-color:#e6efe9!important}@.nav-item{color:#2c332f!important}@.nav-item:hover{background:#eef6f1!important;color:#0e7a3a!important}@.nav-item.active{background:#e3f1e8!important;color:#0e7a3a!important;box-shadow:inset 3px 0 0 #0e7a3a!important;font-weight:600}@.nav-section-label,@.nav-group-head,@.nav-group-head .gname{color:#0e7a3a!important}@.nav-group-head .gcount{background:#e3f1e8!important;color:#0e7a3a!important}@.nav-item .badge{background:#c9a227!important;color:#fff!important}@.logout-btn{color:#0e7a3a!important}');
  D(2, '@.sidebar{background:#14231a!important;color:#eef6f1}@.nav-item{color:#dbe9e0!important;border-radius:0 20px 20px 0!important;margin-right:10px}@.nav-item:hover{background:rgba(255,255,255,.1)!important}@.nav-item.active{background:#0e7a3a!important;color:#fff!important;box-shadow:none!important}@.nav-section-label,@.nav-group-head{color:#e6c65a!important;font-size:13px!important}@.sidebar-header,@.user-card,@.sidebar-footer{border-color:rgba(255,255,255,.1)!important}');
  D(3, '@.sidebar{background:rgba(20,32,25,.72)!important;backdrop-filter:blur(14px) saturate(1.2);-webkit-backdrop-filter:blur(14px) saturate(1.2);border-right:1px solid rgba(255,255,255,.18)}@.nav-item{border:1px solid transparent;border-radius:10px!important;color:#efe6f7!important}@.nav-item:hover{background:rgba(255,255,255,.12)!important;border-color:rgba(255,255,255,.18)}@.nav-item.active{background:rgba(255,255,255,.2)!important;border-color:rgba(255,255,255,.35)!important;color:#fff!important;box-shadow:0 4px 14px rgba(0,0,0,.25)!important}@.nav-group-head{border-bottom:1px solid rgba(255,255,255,.12);border-radius:0!important}');
  D(4, '@.sidebar{background:linear-gradient(190deg,#0f172a 0%,#1e1b4b 100%)!important}@.nav-item{border-radius:8px!important}@.nav-item.active{background:rgba(255,255,255,.08)!important;box-shadow:inset 4px 0 0 #c9a227!important;color:#fff!important}@.nav-group-head{color:#a5b4fc!important}@.nav-group-head .gcount{background:rgba(165,180,252,.2)!important}@.nav-item .badge{background:#c9a227!important;color:#1f2321!important}');
  D(5, '@.sidebar{background:#f1f5f2!important;color:#1f2321;--sidebar-hover:#e4eee8}@.sidebar-header{background:#0e7a3a!important}@.sidebar-header .sidebar-brand,@.sidebar-header .sidebar-tagline{color:#fff!important}@.user-name{color:#1f2321!important}@.sidebar-footer,@.user-role{color:#5f6b64!important}@.user-card,@.sidebar-footer{border-color:#e4d9ee!important}@.nav-group{background:#fff;border-radius:14px;margin:0 0 10px;padding:4px 4px 6px;box-shadow:0 1px 3px rgba(60,20,90,.08)}@.nav-item{color:#2c332f!important;border-radius:999px!important}@.nav-item:hover{background:#eef6f1!important}@.nav-item.active{background:#0e7a3a!important;color:#fff!important}@.nav-section-label,@.nav-group-head,@.nav-group-head .gname{color:#0e7a3a!important}@.nav-group-head .gcount{background:#e3f1e8!important;color:#0e7a3a!important}@.logout-btn{color:#0e7a3a!important}@.nav-tools button{color:#5f6b64!important;border-color:#dccfe9!important}');
  D(6, '@.sidebar{background:#000!important;color:#fff;border-right:2px solid #fff}@.nav-item{color:#fff!important;border-radius:0!important;border-left:3px solid transparent}@.nav-item:hover{background:#222!important}@.nav-item.active{background:#fff!important;color:#000!important;font-weight:700;box-shadow:none!important}@.nav-section-label,@.nav-group-head{color:#fff!important;text-transform:uppercase;letter-spacing:1.5px;border-bottom:1px solid #fff;border-radius:0!important;font-size:12px!important}@.nav-group-head .gcount{background:#fff!important;color:#000!important}@.nav-item .badge{background:#fff!important;color:#000!important}@.sidebar-header,@.user-card,@.sidebar-footer{border-color:#444!important}');
  /* layouts 7-12 (desktop only) */
  var M = '@media (min-width:821px){';
  function L(n, rules) { M += rules.replace(/@/g, 'html body[data-nl="' + n + '"] '); }
  L(7, '@.app-shell.visible{flex-direction:column}@.sidebar{width:100%!important;height:auto!important;flex-direction:row;align-items:center;gap:6px;padding:0 12px;position:relative;z-index:60}@.sidebar-header{border:0;padding:6px 8px;flex:none}@.sidebar-tagline,@.sb-toggle,@.nav-tools,@.sidebar-footer,@.user-info,@#myEmailBtn{display:none!important}@.sidebar-brand{margin:0;padding-right:0!important}@.sidebar-brand .logo{height:38px!important;max-width:120px!important}@.user-card{order:3;border:0;padding:4px 0;margin-left:auto;flex:none}@.sidebar-nav{order:2;display:flex;flex-direction:row;gap:2px;padding:0;overflow-x:auto;flex:1;min-width:0;align-items:center}@.nav-group{flex:none}@.nav-group-head{padding:9px 12px;margin:0;white-space:nowrap;font-size:13px!important;text-transform:none;letter-spacing:0}@.nav-group-head .caret,@.nav-group-head .gcount{display:none}@.nav-group.nl-act>.nav-group-head{background:rgba(255,255,255,.2)}@.nav-group-body{display:none!important}@.nav-group.nl-act>.nav-group-body{display:block!important;position:fixed;min-width:300px;max-width:560px;max-height:72vh;overflow:auto;background:var(--sidebar-bg);border-radius:0 0 12px 12px;padding:8px;box-shadow:0 10px 28px rgba(0,0,0,.35);z-index:1000;column-count:2;column-gap:10px}@.nav-item{break-inside:avoid}@.main{flex:1;min-height:0}');
  L(8, '@.sidebar{width:336px!important;position:relative}@.sidebar>*{width:96px;box-sizing:border-box}@.sidebar-brand span,@.sidebar-tagline,@.user-info,@#myEmailBtn,@.sidebar-footer,@.nav-tools,@.sb-toggle{display:none!important}@.sidebar-header{padding:12px 6px;text-align:center}@.sidebar-brand{justify-content:center;padding-right:0!important}@.user-card{padding:8px 4px;justify-content:center}@.sidebar-nav{padding:6px 4px}@.nav-group-head{padding:9px 2px;margin:0 0 2px;font-size:12px!important;text-align:center;justify-content:center;text-transform:none;letter-spacing:0}@.nav-group-head .gname{font-size:12px!important;overflow-wrap:anywhere;hyphens:auto;line-height:1.2}@.nav-group-head .caret,@.nav-group-head .gcount{display:none}@.nav-group.nl-act>.nav-group-head{background:var(--brand);color:#fff!important}@.nav-group-body{display:none!important}@.nav-group.nl-act>.nav-group-body{display:block!important;position:fixed;left:96px;top:0;bottom:0;width:240px;overflow:auto;padding:14px 8px;background:color-mix(in srgb,var(--sidebar-bg) 86%,#fff);border-right:1px solid rgba(255,255,255,.12);z-index:5}@.nav-group.nl-act>.nav-group-body::before{content:attr(data-g);display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;opacity:.6;padding:0 8px 8px}');
  L(9, '@.sidebar{position:fixed!important;left:0;right:0;bottom:10px;margin:0 auto;width:max-content!important;max-width:94vw;height:auto!important;flex-direction:row;align-items:center;gap:4px;padding:6px 12px;border-radius:22px;z-index:900;box-shadow:0 10px 30px rgba(0,0,0,.4)}@.sidebar-header{padding:0 6px;border:0}@.sidebar-brand span,@.sidebar-tagline,@.sb-toggle,@.user-info,@#myEmailBtn,@.sidebar-footer,@.nav-tools{display:none!important}@.sidebar-brand{margin:0;padding-right:0!important}@.user-card{border:0;padding:0 4px}@.sidebar-nav{display:flex;flex-direction:row;padding:0;overflow-x:auto;flex:none;max-width:72vw;gap:2px}@.nav-group{flex:none}@.nav-group-head{padding:9px 12px;margin:0;white-space:nowrap;font-size:13px!important;text-transform:none;letter-spacing:0;border-radius:14px}@.nav-group-head .caret,@.nav-group-head .gcount{display:none}@.nav-group.nl-act>.nav-group-head{background:var(--brand);color:#fff!important}@.nav-group-body{display:none!important}@.nav-group.nl-act>.nav-group-body{display:block!important;position:fixed;min-width:280px;max-width:520px;max-height:62vh;overflow:auto;background:var(--sidebar-bg);border-radius:14px;padding:8px;box-shadow:0 10px 28px rgba(0,0,0,.4);z-index:1000}@.main{padding-bottom:84px;box-sizing:border-box}');
  L(10, '@.nl-quick{padding:2px 4px 8px}@.nl-quick input{width:100%;box-sizing:border-box;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.2);color:inherit;border-radius:8px;padding:8px 10px;font-size:13px}@.nl-quick .nl-h{font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.55;padding:10px 6px 4px}@.nl-quick .nl-e{display:flex;align-items:center;gap:6px}@.nl-quick .nl-e .nav-item{flex:1;min-width:0;margin:0}@.nl-quick .nl-s{cursor:pointer;opacity:.7;padding:0 6px;font-size:15px}@.nl-quick .nl-s:hover{opacity:1}@.nl-quick .nl-m{opacity:.55;font-size:12px;padding:4px 8px}@.nl-all-btn{margin:8px 4px 0;width:calc(100% - 8px);background:transparent;border:1px solid rgba(255,255,255,.22);color:inherit;border-radius:8px;padding:7px;cursor:pointer;font-size:12px}'+'body[data-nl="10"]:not(.nl-all) .nav-group{display:none}');
  L(11, '@.sidebar{position:fixed!important;left:0;top:0;bottom:0;height:100vh!important;width:min(92vw,440px)!important;transform:translateX(-105%);transition:transform .22s ease;z-index:100002;overflow-y:auto}body[data-nl="11"].nl-open .sidebar{transform:none;box-shadow:0 0 40px rgba(0,0,0,.5)}body[data-nl="11"].nl-open .m-backdrop{display:block;position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:100001}@.m-menu-btn{display:inline-flex!important;align-items:center;justify-content:center;width:40px;height:40px;margin-right:10px;border:1px solid var(--border);border-radius:10px;background:var(--card);color:inherit;font-size:20px;flex-shrink:0;padding:0;cursor:pointer}@.sb-toggle{display:none!important}@.sidebar-nav{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-content:start;padding:12px;overflow:visible}@.nav-tools{grid-column:1/-1}@.nav-group{border-radius:14px;background:rgba(255,255,255,.09);min-width:0;border-left:5px solid var(--nl-c,#0e7a3a)}@.nav-group:nth-of-type(6n+1){--nl-c:#a855f7}@.nav-group:nth-of-type(6n+2){--nl-c:#c9a227}@.nav-group:nth-of-type(6n+3){--nl-c:#3b82f6}@.nav-group:nth-of-type(6n+4){--nl-c:#f59e0b}@.nav-group:nth-of-type(6n+5){--nl-c:#ec4899}@.nav-group:nth-of-type(6n){--nl-c:#14b8a6}@.nav-group-head{padding:16px 12px;font-size:14px!important;text-transform:none;letter-spacing:0}@.nav-group-head .caret{display:none}@.nav-group-body{display:none!important}@.nav-group.nl-act{grid-column:1/-1}@.nav-group.nl-act>.nav-group-body{display:block!important;padding:2px 6px 8px}');
  L(12, '@.nl-ol{position:fixed;right:10px;top:84px;width:172px;max-height:70vh;overflow:auto;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:10px;font-size:12px;z-index:40;box-shadow:0 4px 14px rgba(0,0,0,.08)}@.nl-ol b{display:block;font-size:10px;letter-spacing:.12em;text-transform:uppercase;opacity:.55;margin-bottom:6px}@.nl-ol a{display:block;padding:5px 6px;border-radius:6px;color:inherit;cursor:pointer;text-decoration:none}@.nl-ol a:hover{background:var(--brand-light,#eef6f1)}@.nav-group-head{border-bottom:1px solid rgba(255,255,255,.1)}body[data-nl="12"].nl-ol-on .main{padding-right:196px;box-sizing:border-box}');
  M += '}';
  /* outline panel is only drawn by layout 12, but its markup class must stay hidden elsewhere */
  css += '.nl-ol{display:none}body[data-nl="12"] .nl-ol{display:block}@media (max-width:820px){.nl-ol{display:none!important}}' + M;
  var st = document.createElement('style'); st.id = 'nlCss'; st.textContent = css; document.head.appendChild(st);

  /* ---------------- behaviour ---------------- */
  var nav = function () { return $('.sidebar-nav'); };
  var groups = function () { return $$('.sidebar-nav .nav-group'); };
  var activeItem = function () { return $('.sidebar .nav-item.active[data-view]:not(#navHomeHidden)'); };
  function closeAll() { groups().forEach(function (g) { g.classList.remove('nl-act'); }); }
  function place(g, L) {
    var h = g.querySelector('.nav-group-head'), b = g.querySelector('.nav-group-body'); if (!h || !b) return; var r = h.getBoundingClientRect();
    if (L === 7) { b.style.top = r.bottom + 'px'; b.style.left = Math.max(6, Math.min(r.left, innerWidth - 580)) + 'px'; b.style.bottom = ''; }
    else if (L === 9) { b.style.bottom = (innerHeight - r.top + 12) + 'px'; b.style.top = ''; b.style.left = Math.max(6, Math.min(r.left + r.width / 2 - 150, innerWidth - 540)) + 'px'; }
  }
  function openGroup(g, L) {
    var was = g.classList.contains('nl-act');
    if (L === 7 || L === 9) { closeAll(); if (!was) { g.classList.add('nl-act'); place(g, L); } }
    else if (L === 8) { closeAll(); g.classList.add('nl-act'); }
    else if (L === 11) { var on = !was; closeAll(); if (on) g.classList.add('nl-act'); }
    else if (L === 12) { var shut = !g.classList.contains('collapsed'); groups().forEach(function (x) { x.classList.add('collapsed'); var hh = x.querySelector('.nav-group-head'); if (hh) hh.setAttribute('aria-expanded', 'false'); }); if (!shut) { g.classList.remove('collapsed'); g.querySelector('.nav-group-head').setAttribute('aria-expanded', 'true'); } }
  }
  function groupOfActive() { var a = activeItem(); return a ? a.closest('.nav-group') : null; }
  function bodies() { groups().forEach(function (g) { var b = g.querySelector('.nav-group-body'); if (b) b.dataset.g = g.dataset.g || ''; }); }
  function label(el) { var sp = $$('span', el).filter(function (s) { return !s.classList.contains('icon') && !s.classList.contains('badge'); })[0]; return sp ? sp.textContent.trim() : el.textContent.trim(); }
  function icon(el) { var i = el.querySelector('.icon'); return i ? i.textContent : '•'; }
  function pages() { return $$('.sidebar-nav .nav-item[data-view]').filter(function (el) { return !el.closest('.nl-quick') && el.style.display !== 'none' && !el.hidden && el.dataset.view !== 'home'; }); }
  function byView(v) { return $$('.sidebar-nav .nav-item[data-view]').filter(function (el) { return !el.closest('.nl-quick') && el.dataset.view === v; })[0]; }
  /* --- layout 10: search / pinned / recent --- */
  function quickRow(v, pin) { var el = byView(v); if (!el) return ''; return '<div class="nl-e"><div class="nav-item" data-nlv="' + esc(v) + '"><span class="icon">' + esc(icon(el)) + '</span><span>' + esc(label(el)) + '</span></div><span class="nl-s" data-nls="' + esc(v) + '" title="' + (pin ? 'Unpin' : 'Pin') + '">' + (pin ? '★' : '☆') + '</span></div>'; }
  function drawQuick() {
    var q = $('.nl-quick'); if (!q) return; var box = q.querySelector('.nl-body'), term = (q.querySelector('input').value || '').trim().toLowerCase(), pins = jr(KP, []), rec = jr(KR, []), h = '';
    if (term) { var hit = pages().filter(function (el) { return (label(el) + ' ' + (el.dataset.view || '')).toLowerCase().indexOf(term) >= 0; }).slice(0, 25); h = hit.length ? hit.map(function (el) { return quickRow(el.dataset.view, pins.indexOf(el.dataset.view) >= 0); }).join('') : '<div class="nl-m">No page matches.</div>'; }
    else { h = '<div class="nl-h">Pinned</div>' + (pins.filter(byView).length ? pins.filter(byView).map(function (v) { return quickRow(v, true); }).join('') : '<div class="nl-m">Press ☆ next to a page to pin it here.</div>') + '<div class="nl-h">Recent</div>' + (rec.filter(byView).length ? rec.filter(byView).slice(0, 6).map(function (v) { return quickRow(v, pins.indexOf(v) >= 0); }).join('') : '<div class="nl-m">Pages you open appear here.</div>'); }
    box.innerHTML = h; var a = activeItem(); if (a) { var e = box.querySelector('[data-nlv="' + a.dataset.view + '"]'); if (e) e.classList.add('active'); }
    var bt = q.querySelector('.nl-all-btn'); bt.textContent = document.body.classList.contains('nl-all') ? '▾ Hide all pages' : '▸ All pages';
  }
  function buildQuick() {
    var n = nav(); if (!n) return; var q = $('.nl-quick'); if (q) { drawQuick(); return; }
    q = document.createElement('div'); q.className = 'nl-quick'; q.innerHTML = '<input type="search" placeholder="🔍 Search any page…" autocomplete="off"><div class="nl-body"></div><button type="button" class="nl-all-btn"></button>'; n.insertBefore(q, n.firstChild); drawQuick();
  }
  function track(v) { if (!v || v === 'home') return; var r = jr(KR, []).filter(function (x) { return x !== v; }); r.unshift(v); wr(KR, JSON.stringify(r.slice(0, 12))); }
  /* --- layout 12: outline --- */
  var olSig = '';
  function outline() {
    if (cur !== '12') { var o0 = $('.nl-ol'); if (o0) o0.remove(); document.body.classList.remove('nl-ol-on'); return; }
    var v = $('.view.active'), hs = v ? $$('.card-title, h2, h3', v).filter(function (x) { return x.offsetParent && x.textContent.trim().length > 1 && x.textContent.trim().length < 70; }).slice(0, 14) : [], sig = (v ? v.id : '') + '|' + hs.map(function (x) { return x.textContent.trim(); }).join('|');
    var o = $('.nl-ol'); if (hs.length < 2) { if (o) o.remove(); document.body.classList.remove('nl-ol-on'); olSig = ''; return; }
    if (o && sig === olSig) return; olSig = sig; if (!o) { o = document.createElement('div'); o.className = 'nl-ol'; document.body.appendChild(o); }
    o.innerHTML = '<b>On this page</b>'; hs.forEach(function (x) { var a = document.createElement('a'); a.textContent = x.textContent.trim().replace(/\s+/g, ' '); a.onclick = function () { x.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; o.appendChild(a); }); document.body.classList.add('nl-ol-on');
  }
  /* --- setup for the current layout --- */
  function setup() {
    var L = +cur || 0; document.body.classList.remove('nl-open'); bodies();
    if (L >= 7) document.body.classList.remove('sb-mini');
    if (L !== 10) { var q = $('.nl-quick'); if (q) q.remove(); document.body.classList.remove('nl-all'); }
    if (L === 8) { var g = groupOfActive() || groups()[0]; closeAll(); if (g) g.classList.add('nl-act'); }
    else if (L === 7 || L === 9 || L === 11) closeAll();
    else if (L === 12) { var a = groupOfActive() || groups()[0]; groups().forEach(function (x) { x.classList.toggle('collapsed', x !== a); }); }
    else if (L === 10) buildQuick();
    if (L !== 8 && L !== 7 && L !== 9 && L !== 11) closeAll();
    outline();
  }
  function apply(id) { if (!ok(id)) id = '0'; cur = id; document.body.setAttribute('data-nl', id); setup(); }
  function refresh() { apply(effective()); }

  /* events (capture so the old accordion handler does not also run) */
  function groupClick(e) { var L = +cur; if (L < 7 || L === 10) return; var h = e.target.closest && e.target.closest('.sidebar .nav-group-head'); if (!h) return; e.stopPropagation(); e.preventDefault(); openGroup(h.parentElement, L); }
  document.addEventListener('click', function (e) {
    var L = +cur, t = e.target; if (!(L >= 7)) { var it0 = t.closest && t.closest('.sidebar .nav-item[data-view]'); if (it0) track(it0.dataset.view); return; }
    if (L === 10) {
      var q = t.closest && t.closest('.nl-quick');
      if (q) { e.stopPropagation(); var s = t.closest('[data-nls]'); if (s) { var v = s.dataset.nls, p = jr(KP, []), i = p.indexOf(v); if (i >= 0) p.splice(i, 1); else p.unshift(v); wr(KP, JSON.stringify(p)); drawQuick(); return; }
        var n = t.closest('[data-nlv]'); if (n) { var el = byView(n.dataset.nlv); if (el) el.click(); setTimeout(drawQuick, 120); return; }
        if (t.closest('.nl-all-btn')) { document.body.classList.toggle('nl-all'); drawQuick(); } return; }
      var it = t.closest && t.closest('.sidebar .nav-item[data-view]'); if (it) { track(it.dataset.view); setTimeout(drawQuick, 120); } return;
    }
    var itm = t.closest && t.closest('.sidebar .nav-item[data-view]'); if (itm) { track(itm.dataset.view); if (L === 7 || L === 9) setTimeout(closeAll, 30); if (L === 11) setTimeout(function () { document.body.classList.remove('nl-open'); }, 60); if (L === 12 || L === 8) setTimeout(outline, 400); }
    if (L === 11 && t.closest && t.closest('#menuBtn')) { e.stopPropagation(); document.body.classList.toggle('nl-open'); return; }
    if (L === 11 && t.closest && t.closest('#mBackdrop')) { e.stopPropagation(); document.body.classList.remove('nl-open'); return; }
    if ((L === 7 || L === 9) && !(t.closest && t.closest('.sidebar .nav-group'))) closeAll();
    groupClick(e);
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeAll(); document.body.classList.remove('nl-open'); } else if ((e.key === 'Enter' || e.key === ' ') && +cur >= 7 && +cur !== 10) groupClick(e); }, true);
  document.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('.nl-quick')) drawQuick(); });
  window.addEventListener('resize', function () { if (+cur === 7 || +cur === 9) closeAll(); });
  /* the side panel is rebuilt by the system when access or the layout changes → set our layout up again */
  var obsT = null, obs = new MutationObserver(function (ml) { if (ml.every(function (m) { return m.target.closest && m.target.closest('.nl-quick,.nl-ol'); })) return; clearTimeout(obsT); obsT = setTimeout(function () { if (+cur >= 7 && !groups().length) return; var a = activeItem(), av = a ? a.dataset.view : ''; var rebuilt = groups().some(function (g) { var b = g.querySelector('.nav-group-body'); return b && !b.dataset.g; }); if (rebuilt) setup(); else if (av !== prevActive) { prevActive = av; if (+cur === 8) { var g = groupOfActive(); if (g) { closeAll(); g.classList.add('nl-act'); } } outline(); if (+cur === 10) drawQuick(); } }, 120); });
  function watch() { var n = nav(); if (!n) { setTimeout(watch, 400); return; } obs.observe(n, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] }); }
  setInterval(function () { if (+cur === 12) outline(); }, 2000);

  /* ---------------- SharePoint (default for everyone) ---------------- */
  function pull(items) {
    var it = (items || []).filter(function (x) { return String((x.fields || {}).Title || '').trim() === ITEM; })[0]; if (!it) return; var id = ''; try { id = JSON.parse(String((it.fields || {}).Config_Value || '')).id; } catch (e) { id = String((it.fields || {}).Config_Value || '').trim(); }
    if (ok(id) && id !== rd(KC)) { wr(KC, id); if (effective() !== cur) refresh(); }
  }
  async function push(id) { await nlPush(id); }   /* RAB: kept in RAB_SystemSettings */

  /* ---------------- Admin Console tab ---------------- */
  var sel = null, scope = 'all', msg = '';
  function thumb(id) {
    var p = '#0e7a3a', W = 120, H = 72, o = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="display:block;border-radius:8px;background:#eceaf1"><rect x="52" y="8" width="60" height="14" rx="3" fill="#cfe3d6"/><rect x="52" y="28" width="18" height="14" rx="3" fill="#fff"/><rect x="74" y="28" width="18" height="14" rx="3" fill="#fff"/><rect x="96" y="28" width="16" height="14" rx="3" fill="#fff"/><rect x="52" y="46" width="60" height="18" rx="3" fill="#fff"/>';
    function rail(bg, fg, act, r) { var s = '<rect x="0" y="0" width="46" height="72" fill="' + bg + '"/>'; for (var i = 0; i < 6; i++) s += '<rect x="' + (r ? 0 : 5) + '" y="' + (10 + i * 10) + '" width="' + (r ? 40 : 34) + '" height="7" rx="' + (r ? 0 : 3) + '" fill="' + (i === 1 ? act : fg) + '" opacity="' + (i === 1 ? 1 : .55) + '"/>'; return s; }
    var n = +id;
    if (n === 0) o = o.replace('x="52"', 'x="52"') + rail('#1f2937', '#d1d5db', p);
    else if (n === 1) o += rail('#fff', '#9aa39e', '#e3f1e8') + '<rect x="45" y="0" width="1" height="72" fill="#dfe9e3"/>';
    else if (n === 2) o += rail('#14231a', '#dbe9e0', p, 1);
    else if (n === 3) o += rail('#2c3a31', '#fff', '#4e8a63');
    else if (n === 4) o += '<defs><linearGradient id="g4" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f172a"/><stop offset="1" stop-color="#1e1b4b"/></linearGradient></defs><rect width="46" height="72" fill="url(#g4)"/><rect x="5" y="20" width="36" height="7" rx="3" fill="#fff" opacity=".15"/><rect x="5" y="20" width="2" height="7" fill="#c9a227"/>';
    else if (n === 5) o += '<rect width="46" height="72" fill="#f1f5f2"/><rect x="4" y="6" width="38" height="30" rx="7" fill="#fff"/><rect x="4" y="40" width="38" height="26" rx="7" fill="#fff"/><rect x="8" y="14" width="30" height="7" rx="4" fill="' + p + '"/>';
    else if (n === 6) o += rail('#000', '#fff', '#fff');
    else if (n === 7) o = '<svg viewBox="0 0 120 72" width="100%" style="display:block;border-radius:8px;background:#eceaf1"><rect width="120" height="12" fill="#14231a"/><rect x="26" y="3" width="14" height="6" rx="2" fill="#fff" opacity=".7"/><rect x="44" y="3" width="14" height="6" rx="2" fill="#fff" opacity=".4"/><rect x="62" y="3" width="14" height="6" rx="2" fill="#fff" opacity=".4"/><rect x="24" y="12" width="46" height="26" rx="3" fill="#fff" stroke="#ddd"/><rect x="8" y="42" width="104" height="22" rx="3" fill="#fff"/>';
    else if (n === 8) o += '<rect width="22" height="72" fill="#14231a"/><rect x="22" y="0" width="28" height="72" fill="#fff"/><rect x="3" y="12" width="16" height="7" rx="3" fill="' + p + '"/><rect x="26" y="14" width="20" height="5" rx="2" fill="#e3f1e8"/><rect x="26" y="24" width="20" height="5" rx="2" fill="#eee"/>';
    else if (n === 9) o += '<rect x="30" y="58" width="60" height="11" rx="5" fill="#14231a"/><rect x="36" y="61" width="8" height="5" rx="2" fill="' + p + '"/><rect x="48" y="61" width="8" height="5" rx="2" fill="#9aa39e"/><rect x="60" y="61" width="8" height="5" rx="2" fill="#9aa39e"/>';
    else if (n === 10) o += '<rect width="46" height="72" fill="#141716"/><rect x="4" y="6" width="38" height="8" rx="3" fill="#fff" opacity=".2"/><rect x="4" y="22" width="30" height="5" rx="2" fill="#c9a227"/><rect x="4" y="31" width="30" height="5" rx="2" fill="#c9a227"/><rect x="4" y="46" width="30" height="5" rx="2" fill="#fff" opacity=".35"/><rect x="4" y="55" width="30" height="5" rx="2" fill="#fff" opacity=".35"/>';
    else if (n === 11) o += '<rect width="120" height="72" fill="#1b211d"/><rect x="4" y="4" width="64" height="64" rx="7" fill="#fff"/><rect x="8" y="10" width="26" height="20" rx="5" fill="#e9f4ee"/><rect x="38" y="10" width="26" height="20" rx="5" fill="#eef6e5"/><rect x="8" y="34" width="26" height="20" rx="5" fill="#eaf0fb"/><rect x="38" y="34" width="26" height="20" rx="5" fill="#fbf0e6"/>';
    else if (n === 12) o += '<rect width="36" height="72" fill="#fff"/><rect x="4" y="8" width="28" height="6" rx="2" fill="' + p + '" opacity=".5"/><rect x="8" y="18" width="24" height="5" rx="2" fill="#e3f1e8"/><rect x="4" y="30" width="28" height="6" rx="2" fill="#bbb"/><rect x="4" y="40" width="28" height="6" rx="2" fill="#bbb"/><rect x="96" y="6" width="22" height="30" rx="4" fill="#fff" stroke="#ddd"/>';
    return o + '</svg>';
  }
  function html() {
    var all = rd(KC) || '0', me = rd(KM), eff = effective(); if (!sel) sel = eff; var get = function (id) { return LOOKS.filter(function (l) { return l.id === id; })[0]; };
    var card = function (l) { return '<div data-nlk="' + l.id + '" style="cursor:pointer;border:2px solid ' + (l.id === sel ? 'var(--primary,#0e7a3a)' : 'var(--border)') + ';border-radius:12px;padding:8px;background:var(--card)">' + thumb(l.id) + '<div style="display:flex;justify-content:space-between;gap:6px;margin-top:6px;font-size:13px"><b>' + esc(l.n) + '</b><span style="font-size:11px;text-align:right;color:#15803d;font-weight:600">' + (l.id === all ? '✔ everyone' : '') + (l.id === me ? ' ✔ me' : '') + '</span></div><div class="text-sm" style="opacity:.75">' + esc(l.d) + '</div></div>'; };
    return '<div class="text-sm" style="margin-bottom:8px">Choose how the side panel looks and where its pages are. Everyone now sees: <b>' + esc(get(all).n) + '</b>' + (me ? ' · your own view: <b>' + esc(get(me).n) + '</b>' : '') + '. Selected: <b>' + esc(get(sel).n) + '</b>' + (sel !== eff ? ' <span style="color:#b45309">(not saved)</span>' : '') + '.<br>Layouts 7–12 are for computers; on phones the usual slide-in menu is always used.</div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin:6px 0 10px"><label><input type="radio" name="nlScope" value="all"' + (scope === 'all' ? ' checked' : '') + '> <b>For all users</b> (saved in RAB_SystemSettings)</label><label><input type="radio" name="nlScope" value="me"' + (scope === 'me' ? ' checked' : '') + '> <b>For my view only</b> (this browser)</label></div>' +
      '<div class="btn-row" style="gap:8px;margin-bottom:8px"><button type="button" class="primary" data-nla="save">💾 Save</button><button type="button" class="secondary" data-nla="try">👁 Try it now</button><button type="button" class="secondary" data-nla="stop">↩ Stop trying</button><button type="button" class="ghost" data-nla="reset-me">Use the default for everyone in my view</button></div>' +
      '<div id="nlMsg" class="text-sm" style="min-height:18px;margin-bottom:8px">' + esc(msg) + '</div>' +
      ['Current', 'Design', 'Layout'].map(function (g) { return '<div style="font-weight:700;margin:12px 0 6px">' + (g === 'Current' ? 'Current' : g === 'Design' ? 'Designs (colours and style)' : 'Layouts (where the pages are)') + '</div><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px">' + LOOKS.filter(function (l) { return l.g === g; }).map(card).join('') + '</div>'; }).join('');
  }
  function say(t) { msg = t; var m = $('#nlMsg'); if (m) m.textContent = t; }
  function after() {
    var host = $('#adHost'); if (!host || host.dataset.nlh) return; host.dataset.nlh = '1';
    host.addEventListener('change', function (e) { if (e.target.name === 'nlScope') scope = e.target.value; });
    host.addEventListener('click', async function (e) {
      var c = e.target.closest('[data-nlk]'); if (c) { sel = c.dataset.nlk; redraw(); return; } var b = e.target.closest('[data-nla]'); if (!b) return; var a = b.dataset.nla;
      if (a === 'try') { apply(sel); say('Trying “' + LOOKS.filter(function (l) { return l.id === sel; })[0].n + '” — not saved. Press Save to keep it, or Stop trying.'); }
      else if (a === 'stop') { refresh(); say('Back to the saved look.'); }
      else if (a === 'reset-me') { wr(KM, null); refresh(); sel = effective(); redraw(); say('Your view now follows the default for everyone.'); }
      else if (a === 'save') {
        if (scope === 'me') { wr(KM, sel); refresh(); redraw(); say('✅ Saved for your view only. Other users are not affected.'); try { addActivity('auth', 'Side panel look (my view) set to ' + sel); } catch (x) {} }
        else { say('⏳ Saving…'); try { await push(sel); wr(KM, null); refresh(); redraw(); say('✅ Saved for all users — each user gets it within 5 minutes or at the next sign-in.'); try { addActivity('auth', 'Side panel look (all users) set to ' + sel); } catch (x) {} } catch (x) { refresh(); say('⚠ Saved on this computer only — SharePoint: ' + x.message); } }
      }
    });
  }
  function redraw() { var host = $('#adHost'); if (host && typeof window.ADM !== 'undefined') { var k = host.scrollTop; host.innerHTML = html(); host.scrollTop = k; } }

  window.NLOOK = { html: html, after: after, pull: pull, apply: apply, refresh: refresh, effective: effective, LOOKS: LOOKS, setup: setup };
  apply(effective()); watch();
})();



/* ---- 🌗 Page brightness — background + form / data sections: Bright · Soft · Dim · Dark · Darker ---- */
(function () { const KEY = () => LS_BASE + '_ptone_' + (((typeof currentUser !== 'undefined' && currentUser && (currentUser.id || currentUser.username)) || 'u'));
  const PT = [['bright', 'Bright', 'white sections on light gray (as today)', ['#f3f2f1', '#ffffff']], ['soft', 'Soft', 'off-white sections, softer background', ['#e6eaf0', '#f6f8fb']], ['dim', 'Dim', 'gray-blue background, muted sections', ['#c4ccd8', '#e2e7ee']], ['dark', 'Dark', 'slate night mode', ['#0f172a', '#1e293b']], ['darker', 'Darker', 'deep black-blue, low glare', ['#05080f', '#0d1424']]];
  const st = document.createElement('style'); st.id = 'ptoneCss';
  st.textContent = `
body.pt-soft:not(.dark){--bg:#e6eaf0;--card:#f6f8fb;--gray-50:#eef1f5;--gray-100:#e8ecf2;--gray-200:#dfe4eb;--border:#d6dce5;--brand-light:#e3ecf9;--topbar-bg:#f6f8fb}
body.pt-soft:not(.dark) input:not([type=checkbox]):not([type=radio]):not([type=range]),body.pt-soft:not(.dark) select,body.pt-soft:not(.dark) textarea,body.pt-soft:not(.dark) .combo-input{background-color:#fdfdfe}
body.pt-dim:not(.dark){--bg:#c4ccd8;--card:#e2e7ee;--gray-50:#d9dfe8;--gray-100:#d2d9e3;--gray-200:#c8d0dc;--gray-300:#aab4c3;--border:#bcc5d2;--brand-light:#d3def0;--topbar-bg:#e2e7ee}
body.pt-dim:not(.dark) input:not([type=checkbox]):not([type=radio]):not([type=range]),body.pt-dim:not(.dark) select,body.pt-dim:not(.dark) textarea,body.pt-dim:not(.dark) .combo-input{background-color:#f1f4f8;border-color:#b3bdcb}
body.pt-dim:not(.dark) table th,body.pt-soft:not(.dark) table th{background-color:var(--gray-100)}
body.pt-dim:not(.dark) .card,body.pt-dim:not(.dark) .sdb-p,body.pt-dim:not(.dark) .sdb-k,body.pt-dim:not(.dark) .dst-win{box-shadow:0 2px 10px -6px rgba(15,23,42,.35)}
body.dark.pt-darker{--bg:#05080f;--card:#0d1424;--gray-50:#0a101d;--gray-100:#111a2c;--gray-200:#1a2438;--gray-300:#2b3850;--border:#1c273b;--topbar-bg:#0d1424;--brand-light:#13243f}
body.dark.pt-darker input:not([type=checkbox]):not([type=radio]):not([type=range]),body.dark.pt-darker select,body.dark.pt-darker textarea,body.dark.pt-darker .combo-input{background:#070b14!important;border-color:#26324a}
body.pt-soft:not(.dark) .dst-bg,body.pt-dim:not(.dark) .dst-bg{background:linear-gradient(180deg,rgba(var(--dvt),.12),rgba(var(--dvt),.04) 320px)}
body.dark .sdb-k,body.dark .sdb-p,body.dark .sdb-go button:not(.main){background:var(--card)!important}
#dsMenu .pt-sw{width:46px;height:28px;border-radius:8px;flex:none;padding:5px 6px;box-sizing:border-box;border:1px solid rgba(100,116,139,.35)}#dsMenu .pt-sw i{display:block;height:100%;border-radius:4px}`;
  (document.head || document.documentElement).appendChild(st);
  const get = () => { try { return localStorage.getItem(KEY()) || ''; } catch (e) { return ''; } };
  let busy = false;
  function apply(t) { const b = document.body; if (!b || !t) return; busy = true; try { b.classList.remove('pt-soft', 'pt-dim', 'pt-darker'); const dk = t === 'dark' || t === 'darker';
      if (dk !== b.classList.contains('dark')) { if (typeof applyTheme === 'function') applyTheme(dk ? 'dark' : 'light'); else b.classList.toggle('dark', dk); }
      if (t === 'soft' || t === 'dim') b.classList.add('pt-' + t); if (t === 'darker') b.classList.add('pt-darker'); } finally { setTimeout(() => { busy = false; }, 0); } }
  function set(t) { try { localStorage.setItem(KEY(), t); } catch (e) {} apply(t); try { sectionToast('🌗 Page brightness: ' + (PT.find(x => x[0] === t) || PT[0])[1], 'success'); } catch (e) {} }
  const cur = () => get() || (document.body.classList.contains('dark') ? 'dark' : 'bright');
  const menuHtml = () => { const c = cur(); return '<div style="font-size:12px;font-weight:700;color:var(--gray-600,#64748b);padding:10px 10px 6px;border-top:1px solid var(--border);margin-top:6px">🌗 Page brightness — background & data sections</div>' + PT.map(([k, t, d, c2]) => `<button type="button" data-pt="${k}" class="${k === c ? 'on' : ''}"><span class="pt-sw" style="background:${c2[0]}"><i style="background:${c2[1]}"></i></span><span>${t}${k === c ? ' ✓' : ''}<small>${d}</small></span></button>`).join(''); };
  /* the 🌙 / ☀ button still works: switching it changes the brightness choice to match */
  new MutationObserver(() => { if (busy) return; const t = get(), dk = document.body.classList.contains('dark'); if (dk && (document.body.classList.contains('pt-soft') || document.body.classList.contains('pt-dim'))) document.body.classList.remove('pt-soft', 'pt-dim'); if (!t) return; if (dk && (t === 'bright' || t === 'soft' || t === 'dim')) { try { localStorage.setItem(KEY(), 'dark'); } catch (e) {} document.body.classList.remove('pt-soft', 'pt-dim'); } else if (!dk && (t === 'dark' || t === 'darker')) { try { localStorage.setItem(KEY(), 'bright'); } catch (e) {} document.body.classList.remove('pt-darker'); } }).observe(document.body || document.documentElement, { attributes: true, attributeFilter: ['class'] });
  const boot = () => apply(get()); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 50)); else setTimeout(boot, 50);
  let lastU = ''; setInterval(() => { const u = KEY(); if (u !== lastU) { lastU = u; boot(); } }, 1500);
  window.PTONE = { set, apply, get: cur, menuHtml, PT };
})();

/* ---------- side-panel text & item style (ORBIT Settings → System name & logo → side panel) ---------- */
const SBST_KEY = () => LS_BASE + '_sbstyle';
function sbStyleGet() { try { return JSON.parse(localStorage.getItem(SBST_KEY()) || '{}') || {}; } catch (e) { return {}; } }
function sbApply(o) {
  o = o || {}; let st = document.querySelector('#sbFontCss'); if (!st) { st = document.createElement('style'); st.id = 'sbFontCss'; document.head.appendChild(st); }
  const fam = v => v ? "font-family:'" + String(v).replace(/['\\<>]/g, '') + "',Segoe UI,Arial,sans-serif!important;" : '', n = parseInt(o.size, 10), set = n >= 9 && n <= 24, z = set ? n : 0, hn = parseInt(o.hsize, 10), h = hn >= 10 && hn <= 28 ? hn : 0, f = fam(o.font), hf = fam(o.hfont);
  st.textContent = (f ? '.sidebar,.sidebar *{' + f + '}' : '') + (hf ? '.sidebar .nav-group-head,.sidebar .nav-group-head *{' + hf + '}' : '')
    + (z ? '.sidebar .nav-item,.sidebar .nav-item>span:not(.icon):not(.badge){font-size:' + z + 'px!important}.sidebar .nav-item .badge{font-size:' + Math.max(9, z - 3) + 'px!important}.sidebar .nav-item .icon{font-size:' + (z + 3) + 'px!important}.sidebar .user-name{font-size:' + z + 'px!important}.sidebar .user-role,.sidebar-tagline{font-size:' + Math.max(9, z - 3) + 'px!important}' : '')
    + (h ? '.sidebar .nav-group-head,.sidebar .nav-group-head .gname{font-size:' + h + 'px!important;font-weight:700}.sidebar .nav-group-head .gcount,.sidebar .nav-group-head .caret{font-size:' + Math.max(11, h - 3) + 'px!important}' : '');
  const L = 'rgba(201,162,39,.55)', AC = 'var(--acc-3,#c9a227)', G = String(o.gstyle || '').toUpperCase(), P = 'body:not(.sb-mini) .sidebar .nav-group-body', I = P + ' .nav-item', css = {
    A: P + '{margin-left:22px;border-left:2px solid ' + L + '}' + I + '{position:relative;margin-left:16px!important}' + I + '::before{content:"";position:absolute;left:-16px;top:50%;width:14px;border-top:2px solid ' + L + '}',
    B: P + '{margin-left:22px;border-left:4px solid ' + AC + ';border-radius:3px}' + I + '{margin-left:10px!important}',
    C: P + '{margin:2px 6px 8px 22px;padding:4px;background:rgba(255,255,255,.05);border:1px solid rgba(201,162,39,.3);border-radius:10px}' + I + '{margin-left:0!important}',
    D: P + '{margin-left:22px;border-left:2px dotted ' + L + '}' + I + '{position:relative;margin-left:18px!important}' + I + '::before{content:"";position:absolute;left:-23px;top:50%;margin-top:-5px;width:10px;height:10px;border-radius:50%;box-sizing:border-box;background:#1c1f1e;border:2px solid ' + AC + '}' + I + '.active::before{background:' + AC + '}',
    E: P + '{position:relative;margin-left:22px}' + P + '::before{content:"";position:absolute;left:0;top:0;bottom:20px;border-left:2px solid ' + L + '}' + I + '{position:relative;margin-left:16px!important}' + I + '::before{content:"";position:absolute;left:-16px;top:50%;width:14px;height:0;border-top:2px solid ' + L + '}'
  };
  st.textContent += css[G] || '';
}
function sbStyleSet(p) { const o = Object.assign(sbStyleGet(), p); try { localStorage.setItem(SBST_KEY(), JSON.stringify(o)); } catch (e) {} sbApply(o); }
sbApply(sbStyleGet());
const SB_GSTYLES = [['', 'Default — no connector line'], ['A', 'A · Tree line with ticks'], ['B', 'B · Indent + thick accent bar'], ['C', 'C · Nested panel'], ['D', 'D · Dotted line with nodes'], ['E', 'E · Elbow connectors']];
const SB_FONTS = ['', 'Segoe UI', 'Arial', 'Calibri', 'Tahoma', 'Verdana', 'Trebuchet MS', 'Georgia', 'system-ui'];

/* ---------- side-panel look "for all users": kept in RAB_SystemSettings (SettingName = SidePanelLook) ---------- */
const NL_ITEM = 'SidePanelLook', NL_KC = () => LS_BASE + '_navlook_all';
async function nlPush(id) {
  try { localStorage.setItem(NL_KC(), id); } catch (e) {}
  const rows = await DB.all('settings'), ex = rows.find(r => r.SettingName === NL_ITEM), val = JSON.stringify({ id, by: me(), at: new Date().toISOString() });
  await DB.save('settings', Object.assign({}, ex || { SettingName: NL_ITEM, Notes: 'Side panel look for all users (Settings → Side panel look)' }, { SettingValue: val }));
}
async function nlPull() {
  try { const r = (await DB.all('settings')).find(x => x.SettingName === NL_ITEM); if (!r) return; let id = ''; try { id = JSON.parse(r.SettingValue || '').id; } catch (e) { id = String(r.SettingValue || '').trim(); }
    if (window.NLOOK && NLOOK.LOOKS.some(l => l.id === id) && id !== localStorage.getItem(NL_KC())) { localStorage.setItem(NL_KC(), id); NLOOK.refresh(); } } catch (e) {}
}

/* ---------- 🎨 Look menu on the top bar: colour theme · page brightness · side-panel look · item style ---------- */
(function () {
  const st = document.createElement('style'); st.textContent = `
#dsMenu{position:fixed;z-index:100045;width:min(380px,94vw);max-height:calc(100vh - 80px);overflow:auto;overscroll-behavior:contain;background:var(--card,#fff);color:var(--text,#111827);border:1px solid var(--border,#cbd5e1);border-radius:14px;box-shadow:0 18px 44px rgba(15,23,42,.3);padding:6px 6px 10px}
#dsMenu .ds-h{font-size:12px;font-weight:700;color:var(--gray-600,#64748b);padding:10px 10px 6px;border-top:1px solid var(--border);margin-top:6px}#dsMenu .ds-h:first-child{border-top:0;margin-top:0}
#dsMenu button[data-pt],#dsMenu button[data-nl],#dsMenu button[data-gs],#dsMenu button[data-ac]{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;background:transparent;color:inherit;padding:7px 10px;border-radius:9px;cursor:pointer;font-size:13px}
#dsMenu button:hover{background:var(--gray-100,#f1f5f9)}#dsMenu button.on{background:var(--brand-light,#e7f3ec);font-weight:700}
#dsMenu small{display:block;font-size:11.5px;opacity:.7;font-weight:400}#dsMenu .ds-sw{width:46px;height:22px;border-radius:7px;flex:none}
#dsMenu .pt-sw{width:46px;height:28px;border-radius:8px;flex:none;padding:5px 6px;box-sizing:border-box;border:1px solid rgba(100,116,139,.35)}#dsMenu .pt-sw i{display:block;height:100%;border-radius:4px}
#dsMenu .ds-grid{display:grid;grid-template-columns:1fr 1fr;gap:2px}`;
  document.head.appendChild(st);
  function html() {
    const ac = accentGet(), me = (() => { try { return localStorage.getItem(LS_BASE + '_navlook_me') || ''; } catch (e) { return ''; } })(), eff = window.NLOOK ? NLOOK.effective() : '0', gs = sbStyleGet().gstyle || '';
    return '<div class="ds-h">🎨 Colour theme</div>' + ACCENTS.map(([k, t, g]) => `<button type="button" data-ac="${k}" class="${k === ac ? 'on' : ''}"><span class="ds-sw" style="background:${g}"></span><span>${esc(t)}${k === ac ? ' ✓' : ''}</span></button>`).join('')
      + (window.PTONE ? PTONE.menuHtml().replace(/<div style="[^"]*">/, '<div class="ds-h">') : '')
      + '<div class="ds-h">🧭 Side panel look <span style="font-weight:400">— my view' + (Auth.isAdmin() ? ' · for everyone: Settings' : '') + '</span></div><div class="ds-grid">' + (window.NLOOK ? NLOOK.LOOKS.filter(l => window.innerWidth > 900 || +l.id < 7).map(l => `<button type="button" data-nl="${l.id}" class="${l.id === eff ? 'on' : ''}" title="${esc(l.d)}"><span>${esc(l.n)}${l.id === eff ? ' ✓' : ''}</span></button>`).join('') : '') + '</div>'
      + (me ? '<button type="button" data-nl="-" style="font-size:12px;opacity:.8">↺ Follow the look set for everyone</button>' : '')
      + '<div class="ds-h">🌿 Side panel items style</div>' + SB_GSTYLES.map(([k, t]) => `<button type="button" data-gs="${k}" class="${k === gs ? 'on' : ''}"><span>${esc(t)}${k === gs ? ' ✓' : ''}</span></button>`).join('');
  }
  function open(btn) {
    let m = $('#dsMenu'); if (m) { m.remove(); return; } m = document.createElement('div'); m.id = 'dsMenu'; m.dataset.nohc = '1'; m.innerHTML = html(); document.body.appendChild(m);
    const r = btn.getBoundingClientRect(); m.style.top = (r.bottom + 8) + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.right - m.offsetWidth)) + 'px';
    m.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
      if (b.dataset.ac) { try { localStorage.setItem(ACCENT_KEY, b.dataset.ac); } catch (x) {} accentApply(b.dataset.ac); }
      else if (b.dataset.pt && window.PTONE) PTONE.set(b.dataset.pt);
      else if (b.dataset.nl) { if (b.dataset.nl === '-') localStorage.removeItem(LS_BASE + '_navlook_me'); else localStorage.setItem(LS_BASE + '_navlook_me', b.dataset.nl); if (window.NLOOK) NLOOK.refresh(); }
      else if (b.dataset.gs !== undefined) sbStyleSet({ gstyle: b.dataset.gs });
      const k = m.scrollTop; m.innerHTML = html(); m.scrollTop = k; });
    setTimeout(() => document.addEventListener('click', function f(e) { if (e.target.closest('#dsMenu,#dsBtn')) return; document.removeEventListener('click', f, true); const x = $('#dsMenu'); if (x) x.remove(); }, true), 0);
  }
  function add() { const t = $('#themeBtn'); if (!t || $('#dsBtn')) return; const b = document.createElement('button'); b.id = 'dsBtn'; b.type = 'button'; b.className = 'icon-btn'; b.textContent = '🎨'; b.title = 'Look — colour theme, page brightness, side panel look'; t.insertAdjacentElement('beforebegin', b); b.addEventListener('click', e => { e.stopPropagation(); open(b); }); }
  add(); document.addEventListener('keydown', e => { if (e.key === 'Escape') { const x = $('#dsMenu'); if (x) x.remove(); } });
})();

/* ---------- Settings page: side panel look for everyone (admin) + side panel text & items ---------- */
window.ADM = window.ADM || {};
function orbSettingsCards(v) {
  if (!v || v.querySelector('#orbLookCard')) return;
  const s = sbStyleGet(), sel = (id, opts, val) => `<select id="${id}" data-nosearch>${opts.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o || 'Default']; return `<option value="${esc(k)}"${String(k) === String(val || '') ? ' selected' : ''}>${esc(t)}</option>`; }).join('')}</select>`;
  const card = document.createElement('div'); card.id = 'orbLookCard';
  card.innerHTML = `<div class="card"><div class="card-header"><div class="card-title">🌿 Side panel text &amp; items <span class="hint" style="font-weight:400">— this browser</span></div></div>
    <div class="grid three"><div class="form-group"><label>Menu items font</label>${sel('sbFont', SB_FONTS, s.font)}</div><div class="form-group"><label>Menu items size</label>${sel('sbSize', ['', '11', '12', '13', '14', '15', '16', '17', '18'], s.size)}</div><div class="form-group"><label>Group items style</label>${sel('sbGStyle', SB_GSTYLES, s.gstyle)}</div>
    <div class="form-group"><label>Group header font</label>${sel('sbHFont', SB_FONTS, s.hfont)}</div><div class="form-group"><label>Group header size</label>${sel('sbHSize', ['', '12', '13', '14', '15', '16', '17', '18', '20', '22', '24'], s.hsize)}</div><div class="form-group"><label>&nbsp;</label><button type="button" class="ghost small" id="sbReset">↺ Back to default</button></div></div>
    <div class="muted">The side panel changes immediately. Page brightness, colour theme and the side panel look for your own view are also in the 🎨 button on the top bar.</div></div>`
    + (Auth.isAdmin() ? `<div class="card"><div class="card-header"><div class="card-title">🧭 Side panel look <span class="badge role-admin">ADMIN ONLY</span></div></div><div id="adHost"></div></div>` : '');
  const anchor = [...v.querySelectorAll(':scope .card')].find(c => /Personal Settings/i.test(c.textContent.slice(0, 120)));
  if (anchor) anchor.insertAdjacentElement('afterend', card); else v.appendChild(card);
  ['#sbFont', '#sbSize', '#sbHFont', '#sbHSize', '#sbGStyle'].forEach(id => card.querySelector(id).addEventListener('change', () => sbStyleSet({ font: $('#sbFont').value, size: $('#sbSize').value, hfont: $('#sbHFont').value, hsize: $('#sbHSize').value, gstyle: $('#sbGStyle').value })));
  card.querySelector('#sbReset').onclick = () => { try { localStorage.removeItem(SBST_KEY()); } catch (e) {} sbApply({}); card.remove(); orbSettingsCards(v); };
  const h = card.querySelector('#adHost'); if (h && window.NLOOK) { h.innerHTML = NLOOK.html(); NLOOK.after(); }
}
{ const r0 = route; route = async function () { await r0.apply(this, arguments); try { if (Nav.cur && Nav.cur.id === 'settings') orbSettingsCards($('#view-settings')); } catch (e) { console.warn(e); } }; }
{ const e0 = enterApp; enterApp = async function () { const r = await e0.apply(this, arguments); setTimeout(nlPull, 1500); try { sbApply(sbStyleGet()); if (window.NLOOK) NLOOK.refresh(); } catch (e) {} return r; }; }
setInterval(() => { if (Auth.user) nlPull(); }, 5 * 60 * 1000);


/* ---------- 33 · show / hide columns (▦ Columns) ---------- */
const plEsc = s => esc(s);
/* ============================================================
   SHOW / HIDE COLUMNS — every table in the system (▦ Columns button above the table, remembered in this browser)
   ============================================================ */
const HC_KEY = LS_BASE + '_hc', hc = { map: {} };
try { hc.map = JSON.parse(localStorage.getItem(HC_KEY) || '{}') || {}; } catch (e) {}
const hcSave = () => { try { localStorage.setItem(HC_KEY, JSON.stringify(hc.map)); } catch (e) {} };
function hcLabels(t) { const hr = t.tHead && t.tHead.rows[0]; if (!hr) return null; const cs = [...hr.cells]; if (cs.length < 2 || cs.some(c => c.colSpan > 1)) return null; return cs.map(c => String(c.dataset.hl || c.textContent).replace(/\s+/g, ' ').trim()); }
const hcKey = (t, L) => t.dataset.hc || (((t.closest('.view') || {}).id || '') + '|' + (t.id || '') + '|' + L.join('~').slice(0, 160));
function hcApply(t) {
  const L = hcLabels(t); if (!L) return; const H = new Set(hc.map[hcKey(t, L)] || []); if (!H.size && !t._hcOn) return; t._hcOn = H.size > 0; const n = L.length, hr = t.tHead.rows[0];
  [...t.rows].forEach(r => { if (r.cells.length !== n) return; for (let i = 0; i < n; i++) { const c = r.cells[i], h = L[i] !== '' && H.has(L[i]), want = h ? 'none' : ''; if (c.style.display !== want) c.style.display = want; if (r === hr) { if (h) { c.dataset.noexport = '1'; c.dataset.hcnx = '1'; } else if (c.dataset.hcnx) { delete c.dataset.noexport; delete c.dataset.hcnx; } } } });
}
const hcAll = () => document.querySelectorAll('table').forEach(t => { if (!t.closest('#tblExpandOverlay')) hcApply(t); });
function hcRefreshBtns() { document.querySelectorAll('.hc-btn').forEach(b => { const t = b._t && b._t.isConnected ? b._t : (b._host && b._host.querySelector('table')), L = t && hcLabels(t), k = L ? (hc.map[hcKey(t, L)] || []).length : 0; const tx = '▦ Columns' + (k ? ' (' + k + ' hidden)' : ''); if (b.textContent !== tx) b.textContent = tx; if (b.classList.contains('on') !== (k > 0)) b.classList.toggle('on', k > 0); }); }
function hcMenu(btn, o) {
  document.querySelectorAll('.hc-pop').forEach(p => p.remove()); const t = o ? o.t : (btn._t && btn._t.isConnected ? btn._t : (btn._host && btn._host.querySelector('table'))); if (!t) return; const L = hcLabels(t); if (!L) { sectionToast('This table has no column headings to hide.', 'warn'); return; } const key = o ? o.key : hcKey(t, L), names = [...new Set(L.filter(x => x))];
  const pop = document.createElement('div'); pop.className = 'hc-pop'; const r = btn.getBoundingClientRect(); pop.style.cssText = 'position:fixed;z-index:100010;background:var(--card);color:inherit;border:1px solid var(--border);border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.25);padding:10px;width:250px;max-height:70vh;display:flex;flex-direction:column;gap:6px;left:' + Math.max(8, Math.min(innerWidth - 262, r.left)) + 'px;top:' + Math.min(innerHeight - 120, r.bottom + 4) + 'px';
  const cur = () => new Set(hc.map[key] || []), draw = () => { const H = cur(); pop.querySelector('[data-l]').innerHTML = names.map(n => `<label style="display:flex;gap:8px;padding:3px 2px;cursor:pointer"><input type="checkbox" data-n="${plEsc(n)}" ${H.has(n) ? '' : 'checked'} style="width:auto;margin:0"> <span>${plEsc(n)}</span></label>`).join(''); };
  pop.innerHTML = '<b>▦ Show / hide columns</b><div style="display:flex;gap:6px"><button type="button" class="ghost small" data-v="all">Show all</button><button type="button" class="ghost small" data-v="none">Hide all</button></div><div data-l style="overflow:auto;max-height:50vh"></div><span class="text-sm">Remembered in this browser for this table.</span>'; document.body.appendChild(pop); draw();
  const commit = H => { if (H.size) hc.map[key] = [...H]; else delete hc.map[key]; hcSave(); hcAll(); hcRefreshBtns(); if (o && o.after) o.after(); };
  pop.addEventListener('change', e => { const c = e.target.closest('input[data-n]'); if (!c) return; const H = cur(); c.checked ? H.delete(c.dataset.n) : H.add(c.dataset.n); if (H.size >= names.length) { H.delete(c.dataset.n); c.checked = true; sectionToast('Keep at least one column visible.', 'warn'); } commit(H); });
  pop.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('[data-v]'); if (!b) return; commit(b.dataset.v === 'all' ? new Set() : new Set(names.slice(1))); draw(); });
  setTimeout(() => { const off = ev => { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('mousedown', off, true); } }; document.addEventListener('mousedown', off, true); }, 0);
}
function hcScan() {
  document.querySelectorAll('.hc-btn').forEach(b => { if (b._host && !b._host.isConnected) { const bar = b.parentElement; b.remove(); if (bar && bar.classList.contains('hc-bar') && !bar.children.length) bar.remove(); } });
  document.querySelectorAll('table').forEach(t => {
    if (t.closest('#tblExpandOverlay,[data-nohc]')) return; const L = hcLabels(t); if (!L || !L.some(x => x)) return; const host = t.closest('.table-wrap') || t.parentElement; if (!host || !host.parentElement) return;
    if (host._hcBtn && host._hcBtn.isConnected) { host._hcBtn._t = t; return; }
    const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary small hc-btn'; b.title = 'Show / hide, re-arrange and resize the columns of this table'; b._host = host; b._t = t; host._hcBtn = b; b.addEventListener('click', e => { e.stopPropagation(); hcMenu(b); });
    const eb = host._teBtn && host._teBtn.isConnected ? host._teBtn : null; if (eb) eb.after(b); else { const bar = document.createElement('div'); bar.className = 'btn-row tbl-expand-bar hc-bar'; bar.style.margin = '2px 0 6px'; bar.appendChild(b); host.parentElement.insertBefore(bar, host); }
  }); hcAll(); hcRefreshBtns();
}
(function () { let tm = null, t2 = null; const ob = new MutationObserver(() => { if (!tm) tm = setTimeout(() => { tm = null; hcScan(); }, 450); if (!t2) t2 = setTimeout(() => { t2 = null; hcAll(); }, 30); }); ob.observe(document.body, { childList: true, subtree: true }); setTimeout(hcScan, 1200); })();

/* ---------- 61-col-tools ---------- */

/* ============================================================
   COLUMN TOOLS — every list in the system: show / hide, re-arrange (drag the heading) and resize (drag the heading's right edge).
   Right-click a heading or use "▦ Columns" for the menu. Remembered in this browser per table (same key as Show / hide columns).
   ============================================================ */
(function () {
  const CT_KEY = LS_BASE + '_ct', SKIP = '#tblExpandOverlay,[data-nohc],[data-noct],.hc-pop,.ct-pop';
  let ct = {}; try { ct = JSON.parse(localStorage.getItem(CT_KEY) || '{}') || {}; } catch (e) {}
  const save = () => { try { localStorage.setItem(CT_KEY, JSON.stringify(ct)); } catch (e) {} };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const toast = (m, t) => { try { sectionToast(m, t); } catch (e) {} };
  const lab = c => String(c.dataset.hl || c.textContent).replace(/\s+/g, ' ').trim();
  const st = document.createElement('style');
  st.textContent = '.ct-rz{position:absolute;top:0;right:-3px;width:7px;height:100%;cursor:col-resize;z-index:3;user-select:none}.ct-rz:hover,.ct-rz.on{background:rgba(59,130,246,.55)}'
    + 'table.ct-fixed{table-layout:fixed}table.ct-fixed.rn-on tr::before{width:42px;min-width:42px!important;max-width:42px}table.ct-fixed tbody td{overflow:hidden;text-overflow:ellipsis}table.ct-fixed th{white-space:normal!important;overflow-wrap:anywhere}'
    + 'table.ct-fixed td input,table.ct-fixed td select,table.ct-fixed td textarea,table.ct-fixed td .combo,table.ct-fixed td .mcombo{max-width:100%;min-width:0!important;box-sizing:border-box}'
    + 'body.ct-drag,body.ct-drag *{cursor:grabbing!important;user-select:none!important}body.ct-rsz,body.ct-rsz *{cursor:col-resize!important;user-select:none!important}'
    + '.ct-ind{position:fixed;width:3px;background:#2563eb;z-index:100020;pointer-events:none;border-radius:2px;box-shadow:0 0 0 2px rgba(37,99,235,.25)}'
    + '.ct-ghost{position:fixed;z-index:100021;pointer-events:none;background:var(--brand,#1e3a8a);color:#fff;font-size:12px;font-weight:600;padding:5px 10px;border-radius:8px;box-shadow:0 8px 22px rgba(0,0,0,.3);opacity:.92}'
    + 'th.ct-src{opacity:.45}.ct-pop .ct-it{display:flex;align-items:center;gap:6px;padding:3px 2px;border-radius:6px}.ct-pop .ct-it.ov{background:rgba(37,99,235,.12)}.ct-pop .ct-it .h{cursor:grab;color:var(--gray-500,#94a3b8);padding:0 2px}'
    + '.ct-pop .ct-it span.n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ct-pop .ct-it button{padding:0 6px!important;min-width:0;height:22px;line-height:20px;font-size:12px}.ct-pop .ct-it input[type=number]{width:58px!important;margin:0!important;padding:2px 4px!important;font-size:12px!important;height:24px}'
    + '.ct-pop .ct-it.dis .h,.ct-pop .ct-it.dis [data-mv]{visibility:hidden}';
  document.head.appendChild(st);

  /* ---------- table model ---------- */
  function head(t) { const hr = t.tHead && t.tHead.rows[0]; if (!hr) return null; const cs = [...hr.cells]; if (cs.length < 2 || cs.some(c => c.colSpan > 1)) return null; return hr; }
  const stamped = hr => hr.hasAttribute('data-cor');
  function origL(hr) { const cs = [...hr.cells], L = []; cs.forEach((c, j) => { L[stamped(hr) ? +c.dataset.co : j] = lab(c); }); return L; }
  function keyOf(t, hr) {
    if (!stamped(hr) && t.dataset.hcauto) { delete t.dataset.hc; delete t.dataset.hcauto; }
    if (t.dataset.hc) return t.dataset.hc;
    return ((t.closest('.view') || {}).id || '') + '|' + (t.id || '') + '|' + origL(hr).join('~').slice(0, 160);
  }
  const noReorder = t => !!(t.querySelector(':scope > colgroup') || t.id === 'roSmPlanTbl' || t.closest('#swStaff'));
  const movable = (L, i) => !!L[i] && L.indexOf(L[i]) === L.lastIndexOf(L[i]);
  function perm(L, P) {   // display position j shows original column res[j]
    const n = L.length, res = [...Array(n).keys()]; if (!P || !P.o || !P.o.length) return res;
    const slots = res.filter(i => movable(L, i)); let list = [...new Set(P.o.map(l => L.indexOf(l)).filter(i => i >= 0 && movable(L, i)))];
    slots.forEach(m => { if (!list.includes(m)) list.splice(Math.min(slots.indexOf(m), list.length), 0, m); });
    slots.forEach((s, k) => { res[s] = list[k]; }); return res;
  }
  const colId = (L, i) => movable(L, i) ? L[i] : '#' + i;

  function moveRow(r, res, sig) {
    const by = {}; for (const c of r.cells) by[c.dataset.co] = c; if (res.some(i => !by[i])) return;
    const a = document.activeElement, own = a && r.contains(a); let s0 = null, s1 = null; if (own) { try { s0 = a.selectionStart; s1 = a.selectionEnd; } catch (e) {} }
    res.forEach((i, j) => { if (r.cells[j] !== by[i]) r.insertBefore(by[i], r.cells[j] || null); });
    r.dataset.cor = sig;
    if (own && a.isConnected && document.activeElement !== a) { try { a.focus({ preventScroll: true }); if (s0 != null) a.setSelectionRange(s0, s1); } catch (e) {} }
  }

  function process(t) {
    if (!t || !t.isConnected || t.closest(SKIP)) return; const hr = head(t); if (!hr) return;
    const n = hr.cells.length, key = keyOf(t, hr), P = ct[key], L = origL(hr), res = noReorder(t) ? [...Array(n).keys()] : perm(L, P), ident = res.every((v, i) => v === i);
    // ---- order
    if (!ident || stamped(hr)) {
      const id0 = [...Array(n).keys()].join(','), sig = res.join(','), hrSeq = stamped(hr) ? [...hr.cells].map(c => c.dataset.co) : null;
      if (!stamped(hr)) { [...hr.cells].forEach((c, j) => { c.dataset.co = j; }); hr.dataset.cor = id0; if (!t.dataset.hc) { t.dataset.hc = key; t.dataset.hcauto = '1'; } }
      for (const r of t.rows) {
        if (r.cells.length !== n) continue; let bad = false; for (const c of r.cells) if (c.colSpan > 1) { bad = true; break; } if (bad) continue;
        if (!r.hasAttribute('data-cor')) {
          if (r.parentNode === t.tHead && r !== hr && hrSeq) { [...r.cells].forEach((c, j) => { c.dataset.co = hrSeq[j]; }); r.dataset.cor = hrSeq.join(','); }   // a row built from the current headings (filters)
          else { [...r.cells].forEach((c, j) => { c.dataset.co = j; }); r.dataset.cor = id0; }
        }
        if (r.dataset.cor !== sig) moveRow(r, res, sig);
      }
    }
    // ---- handles on the headings
    for (const c of hr.cells) {
      if (!c.querySelector(':scope > .ct-rz')) { if (getComputedStyle(c).position === 'static') c.style.position = 'relative'; const h = document.createElement('span'); h.className = 'ct-rz'; h.title = 'Drag to resize · double-click to reset the widths'; c.appendChild(h); }
    }
    // ---- widths
    const W = P && P.w && Object.keys(P.w).length ? P.w : null;
    if (W && !t.querySelector(':scope > colgroup')) {
      let sum = 0; const b0 = t.tBodies[0] && [...t.tBodies[0].rows].find(r => r.cells.length === hr.cells.length); [...hr.cells].forEach((c, j) => { const oi = stamped(hr) ? +c.dataset.co : j; let w = Math.max(30, Math.round(W[colId(L, oi)] || 120));
        /* a column of buttons only (⧉ copy, ✕ delete…) is never narrower than its buttons, so they cannot be cut off */
        const bc = b0 && b0.cells[j]; if (bc && !bc.querySelector('input,select,textarea')) { const bs = [...bc.querySelectorAll('button')]; if (bs.length) { const need = bs.reduce((a, b) => a + b.offsetWidth + 6, 0) + 14; if (need > w) w = need; } } const px = w + 'px'; if (c.style.width !== px) { c.style.width = px; c.style.minWidth = px; c.style.maxWidth = px; } if (c.style.display !== 'none') sum += w; });
      if (t.classList.contains('rn-on')) sum += 42; t.classList.add('ct-fixed'); t.style.width = sum + 'px'; t.style.minWidth = '0'; t.style.maxWidth = 'none';
    } else if (t.classList.contains('ct-fixed')) {
      t.classList.remove('ct-fixed'); ['width', 'minWidth', 'maxWidth'].forEach(p => { t.style[p] = ''; }); [...hr.cells].forEach(c => { c.style.width = c.style.minWidth = c.style.maxWidth = ''; });
    }
  }
  const all = () => document.querySelectorAll('table').forEach(process);
  window.ctProcess = process; window.ctAll = all;
  function refresh(t) { process(t); try { hcAll(); hcRefreshBtns(); } catch (e) {} ctBtns(); }

  /* ---------- watch the page ---------- */
  new MutationObserver(recs => {
    const S = new Set();
    for (const r of recs) {
      const tg = r.target.nodeType === 1 ? r.target : r.target.parentElement; if (tg) { const t = tg.closest('table'); if (t) S.add(t); }
      for (const a of r.addedNodes) if (a.nodeType === 1) { if (a.tagName === 'TABLE') S.add(a); else if (a.firstElementChild) a.querySelectorAll('table').forEach(x => S.add(x)); }
    }
    S.forEach(t => { try { process(t); } catch (e) {} }); if (S.size) { clearTimeout(window._ctEt); window._ctEt = setTimeout(ensureAll, 60); }
  }).observe(document.body, { childList: true, subtree: true });
  setTimeout(all, 1300);

  /* ---------- resize by dragging the heading edge ---------- */
  function freeze(t, hr, key) {
    const P = ct[key] = ct[key] || {}; if (P.w && Object.keys(P.w).length) return P; const L = origL(hr); P.w = {};
    [...hr.cells].forEach((c, j) => { const oi = stamped(hr) ? +c.dataset.co : j; P.w[colId(L, oi)] = Math.max(30, Math.round(c.getBoundingClientRect().width) || 120); }); return P;
  }
  document.addEventListener('mousedown', e => {
    const h = e.target.closest && e.target.closest('.ct-rz'); if (!h || e.button) return; const th = h.parentElement, t = th.closest('table'), hr = t && head(t); if (!hr || th.parentElement !== hr) return;
    e.preventDefault(); e.stopPropagation(); const key = keyOf(t, hr), P = freeze(t, hr, key); process(t);
    const L = origL(hr), oi = stamped(hr) ? +th.dataset.co : th.cellIndex, id = colId(L, oi), x0 = e.clientX, w0 = P.w[id] || th.getBoundingClientRect().width;
    h.classList.add('on'); document.body.classList.add('ct-rsz');
    const mv = ev => { P.w[id] = Math.max(30, Math.round(w0 + ev.clientX - x0)); process(t); }, up = () => { document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true); h.classList.remove('on'); document.body.classList.remove('ct-rsz'); save(); swallow(); };
    document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true);
  }, true);
  document.addEventListener('dblclick', e => { const h = e.target.closest && e.target.closest('.ct-rz'); if (!h) return; e.preventDefault(); e.stopPropagation(); const t = h.closest('table'), hr = head(t); if (!hr) return; const P = ct[keyOf(t, hr)]; if (P) { delete P.w; save(); } refresh(t); toast('Column widths reset for this list.', 'success'); }, true);
  const swallow = () => { const k = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', k, true); setTimeout(() => document.removeEventListener('click', k, true), 0); };

  /* ---------- re-arrange by dragging a heading ---------- */
  document.addEventListener('mousedown', e => {
    if (e.button) return; const th = e.target.closest && e.target.closest('th'); if (!th || e.target.closest('.ct-rz,input,select,textarea,button,a,label,.combo,.mcombo,[contenteditable]')) return;
    const t = th.closest('table'), hr = t && head(t); if (!hr || th.parentElement !== hr || t.closest(SKIP) || noReorder(t)) return;
    const L0 = [...hr.cells].map(lab); if (!movable(L0, th.cellIndex)) return;
    const x0 = e.clientX, y0 = e.clientY; let on = false, ind = null, gh = null, drop = null;
    const targets = () => [...hr.cells].filter((c, j) => c.style.display !== 'none' && movable(L0, j));
    const mv = ev => {
      if (!on) { if (Math.abs(ev.clientX - x0) < 8 && Math.abs(ev.clientY - y0) < 8) return; on = true; document.body.classList.add('ct-drag'); th.classList.add('ct-src');
        ind = document.createElement('div'); ind.className = 'ct-ind'; gh = document.createElement('div'); gh.className = 'ct-ghost'; gh.textContent = '⇄ ' + L0[th.cellIndex]; document.body.append(ind, gh); }
      ev.preventDefault(); gh.style.left = (ev.clientX + 12) + 'px'; gh.style.top = (ev.clientY + 10) + 'px';
      const T = targets(), tb = t.getBoundingClientRect(); let best = null;
      T.forEach(c => { const b = c.getBoundingClientRect(); [[b.left, c, 'b'], [b.right, c, 'a']].forEach(([x, c2, w]) => { const d = Math.abs(ev.clientX - x); if (!best || d < best.d) best = { d, x, c: c2, w }; }); });
      drop = best; if (best) { const hb = hr.getBoundingClientRect(); ind.style.left = (best.x - 1) + 'px'; ind.style.top = Math.max(0, hb.top) + 'px'; ind.style.height = Math.max(24, Math.min(innerHeight, tb.bottom) - Math.max(0, hb.top)) + 'px'; }
    };
    const up = () => {
      document.removeEventListener('mousemove', mv, true); document.removeEventListener('mouseup', up, true); if (!on) return;
      document.body.classList.remove('ct-drag'); th.classList.remove('ct-src'); ind && ind.remove(); gh && gh.remove(); swallow();
      if (!drop || drop.c === th) return; const cur = [...hr.cells].map(lab).filter((l, j, A) => movable(A, j)), me = L0[th.cellIndex];
      const tgt = lab(drop.c); const list = cur.filter(l => l !== me); let at = list.indexOf(tgt); if (at < 0) return; if (drop.w === 'a') at++; list.splice(at, 0, me);
      const key = keyOf(t, hr); ct[key] = ct[key] || {}; ct[key].o = list; save(); refresh(t);
    };
    document.addEventListener('mousemove', mv, true); document.addEventListener('mouseup', up, true);
  });

  /* ---------- menu: show / hide · order · width ---------- */
  function menu(btn, t, o) {
    document.querySelectorAll('.hc-pop,.ct-pop').forEach(p => p.remove());
    if (!t || !t.isConnected) { toast('Nothing to arrange here yet.', 'warn'); return; }
    const hr = head(t); if (!hr) { toast('This list has no column headings to arrange.', 'warn'); return; }
    const key = (o && o.key) || keyOf(t, hr), inOv = !!t.closest('#tblExpandOverlay');
    const pop = document.createElement('div'); pop.className = 'hc-pop ct-pop'; const r = btn ? btn.getBoundingClientRect() : { left: innerWidth / 2 - 150, bottom: 120 };
    pop.style.cssText = 'position:fixed;z-index:100010;background:var(--card,#fff);color:inherit;border:1px solid var(--border);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.25);padding:10px;width:310px;max-height:76vh;display:flex;flex-direction:column;gap:7px;left:' + Math.max(8, Math.min(innerWidth - 322, r.left)) + 'px;top:' + Math.max(8, Math.min(innerHeight - 220, r.bottom + 4)) + 'px';
    pop.innerHTML = '<b>▦ Columns — show, order &amp; width</b><div style="display:flex;gap:5px;flex-wrap:wrap"><button type="button" class="ghost small" data-v="all">Show all</button><button type="button" class="ghost small" data-v="none">Hide all</button><button type="button" class="ghost small" data-v="ord">↺ Order</button><button type="button" class="ghost small" data-v="wid">↺ Widths</button></div>'
      + '<div data-l style="overflow:auto;max-height:52vh;display:flex;flex-direction:column;gap:1px"></div><span class="text-sm" style="color:var(--gray-600)">Tick to show · drag ⠿ or ↑ ↓ to re-arrange · px = width (blank = auto). On the list itself: drag a heading to move it, drag its right edge to resize, right-click a heading for this menu. Remembered in this browser.</span>';
    document.body.appendChild(pop);
    const names = () => { const L = [...hr.cells].map(lab); return [...new Set(L.filter(x => x))].map(n => ({ n, mv: !inOv && !noReorder(t) && movable(L, L.indexOf(n)) })); };
    const hid = () => new Set(hc.map[key] || []), P = () => (ct[key] = ct[key] || {});
    const draw = () => {
      const H = hid(), W = (ct[key] && ct[key].w) || {}, N = names();
      pop.querySelector('[data-l]').innerHTML = N.map((x, i) => `<div class="ct-it${x.mv ? '' : ' dis'}" draggable="${x.mv}" data-i="${i}"><span class="h">⠿</span><input type="checkbox" data-n="${esc(x.n)}" ${H.has(x.n) ? '' : 'checked'} style="width:auto;margin:0"><span class="n" title="${esc(x.n)}">${esc(x.n)}</span>`
        + `<input type="number" min="30" step="10" placeholder="px" data-w="${esc(x.n)}" value="${W[x.n] ? Math.round(W[x.n]) : ''}" ${inOv ? 'disabled' : ''}><button type="button" class="ghost small" data-mv="-1" title="Move left">↑</button><button type="button" class="ghost small" data-mv="1" title="Move right">↓</button></div>`).join('');
    };
    const after = () => { refresh(t); if (inOv) { const src = [...document.querySelectorAll('table')].find(x => !x.closest('#tblExpandOverlay') && x.dataset.hc === key); if (src) process(src); } if (o && o.after) o.after(); };
    const setHide = H => { if (H.size) hc.map[key] = [...H]; else delete hc.map[key]; hcSave(); after(); };
    const setOrder = list => { P().o = list; save(); after(); draw(); };
    pop.addEventListener('change', e => {
      const c = e.target.closest('input[data-n]'); if (c) { const H = hid(), N = names(); c.checked ? H.delete(c.dataset.n) : H.add(c.dataset.n); if (H.size >= N.length) { H.delete(c.dataset.n); c.checked = true; toast('Keep at least one column visible.', 'warn'); } setHide(H); return; }
      const w = e.target.closest('input[data-w]'); if (w) { const v = Math.round(+w.value); if (w.value !== '' && v >= 30) { freeze(t, hr, key); P().w[w.dataset.w] = v; } else if (ct[key] && ct[key].w) delete ct[key].w[w.dataset.w]; save(); after(); }
    });
    pop.addEventListener('click', e => {
      e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; const N = names();
      if (b.dataset.v === 'all') { setHide(new Set()); draw(); }
      else if (b.dataset.v === 'none') { setHide(new Set(N.slice(1).map(x => x.n))); draw(); }
      else if (b.dataset.v === 'ord') { if (ct[key]) delete ct[key].o; save(); after(); draw(); }
      else if (b.dataset.v === 'wid') { if (ct[key]) delete ct[key].w; save(); after(); draw(); }
      else if (b.dataset.mv) { const it = b.closest('.ct-it'), i = +it.dataset.i, M = N.filter(x => x.mv).map(x => x.n), me = N[i].n, k = M.indexOf(me), j = k + (+b.dataset.mv); if (k < 0 || j < 0 || j >= M.length) return; M.splice(k, 1); M.splice(j, 0, me); setOrder(M); }
    });
    let dragI = null; const L = pop.querySelector('[data-l]');
    L.addEventListener('dragstart', e => { const it = e.target.closest('.ct-it'); if (!it || it.classList.contains('dis')) { e.preventDefault(); return; } dragI = +it.dataset.i; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragI)); } catch (x) {} });
    L.addEventListener('dragover', e => { const it = e.target.closest('.ct-it'); if (dragI == null || !it || it.classList.contains('dis')) return; e.preventDefault(); L.querySelectorAll('.ov').forEach(x => x.classList.remove('ov')); it.classList.add('ov'); });
    L.addEventListener('drop', e => { e.preventDefault(); const it = e.target.closest('.ct-it'); L.querySelectorAll('.ov').forEach(x => x.classList.remove('ov')); if (dragI == null || !it) return; const N = names(), M = N.filter(x => x.mv).map(x => x.n), me = N[dragI].n, tg = N[+it.dataset.i].n; dragI = null; if (me === tg) return; M.splice(M.indexOf(me), 1); M.splice(M.indexOf(tg), 0, me); setOrder(M); });
    L.addEventListener('dragend', () => { dragI = null; L.querySelectorAll('.ov').forEach(x => x.classList.remove('ov')); });
    draw();
    setTimeout(() => { const off = ev => { if (!pop.contains(ev.target)) { pop.remove(); document.removeEventListener('mousedown', off, true); } }; document.addEventListener('mousedown', off, true); }, 0);
  }
  window.ctMenu = menu;
  // the existing "▦ Columns" buttons (every list + the expanded window) now open the full menu
  try { hcMenu = function (btn, o) { const t = o ? o.t : (btn._t && btn._t.isConnected ? btn._t : (btn._host && btn._host.querySelector('table'))); menu(btn, t, o); }; } catch (e) {}
  // right-click a heading
  document.addEventListener('contextmenu', e => { const th = e.target.closest && e.target.closest('th'); if (!th || e.target.closest('input,select,textarea')) return; const t = th.closest('table'), hr = t && head(t); if (!hr || th.parentElement !== hr || t.closest('[data-nohc],[data-noct]')) return; e.preventDefault(); menu({ getBoundingClientRect: () => ({ left: e.clientX, bottom: e.clientY }) }, t, t.closest('#tblExpandOverlay') ? { key: t.dataset.hc } : null); });
  // fixed "▦ Columns" buttons placed in a screen: <button class="ct-open" data-ct-for="#hostSelector">
  function ctBtns() {
    document.querySelectorAll('.ct-own').forEach(b => { const t = b._t && b._t.isConnected ? b._t : (b._host && b._host.querySelector('table')), hr = t && head(t); if (!hr) return; const k = keyOf(t, hr), nh = (hc.map[k] || []).length, P = ct[k], tx = '▦ Columns' + (nh ? ' (' + nh + ' hidden)' : '') + (P && ((P.o && P.o.length) || (P.w && Object.keys(P.w).length)) ? ' ✎' : ''); if (b.textContent !== tx) b.textContent = tx; }); document.querySelectorAll('.ct-open[data-ct-for]').forEach(b => { const h = document.querySelector(b.dataset.ctFor), t = h && h.querySelector('table'), hr = t && head(t); if (!hr) { b.disabled = !t; return; } b.disabled = false; const k = keyOf(t, hr), nh = (hc.map[k] || []).length, P = ct[k]; b.textContent = '▦ Columns' + (nh ? ' (' + nh + ' hidden)' : '') + (P && ((P.o && P.o.length) || (P.w && Object.keys(P.w).length)) ? ' ✎' : ''); }); }
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.ct-open[data-ct-for]'); if (!b) return; e.stopPropagation(); const h = document.querySelector(b.dataset.ctFor); menu(b, h && h.querySelector('table')); });
  /* every list gets a visible "▦ Columns" button: lists whose own button sits in a hidden header (or that never got one) get a small bar above them */
  const covered = t => [...document.querySelectorAll('.ct-open[data-ct-for]')].some(b => { const h = document.querySelector(b.dataset.ctFor); return h && h.contains(t); });
  function ensure(t) {
    if (!t || !t.isConnected || t.closest(SKIP) || t.closest('#tblExpandOverlay,[data-nohc]')) return; const hr = head(t); if (!hr || ![...hr.cells].some(c => lab(c))) return;
    const host = t.closest('.table-wrap') || t.parentElement; if (!host || !host.parentElement) return; const own = host._ctBtn && host._ctBtn.isConnected ? host._ctBtn : null;
    if (own) { own._t = t; return; } if (!t.offsetParent) return;
    const hb = host._hcBtn; if ((hb && hb.isConnected && hb.offsetParent) || covered(t)) return;
    const bar = document.createElement('div'); bar.className = 'ct-bar'; bar.style.cssText = 'display:flex;justify-content:flex-end;margin:2px 0 5px';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost small ct-own'; b.textContent = '▦ Columns'; b.title = 'Show / hide, re-arrange and resize the columns of this list'; b._t = t; b._host = host; host._ctBtn = b; bar.appendChild(b);
    host.parentElement.insertBefore(bar, host);
  }
  function ensureAll() {
    document.querySelectorAll('.ct-own').forEach(b => { const h = b._host; if (!h || !h.isConnected || (h._hcBtn && h._hcBtn.isConnected && h._hcBtn.offsetParent)) { if (h) h._ctBtn = null; b.parentElement && b.parentElement.classList.contains('ct-bar') ? b.parentElement.remove() : b.remove(); } });
    document.querySelectorAll('table').forEach(t => { try { ensure(t); } catch (e) {} }); ctBtns();
  }
  window.ctEnsure = ensure;
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.ct-own'); if (!b) return; e.stopPropagation(); menu(b, b._t && b._t.isConnected ? b._t : (b._host && b._host.querySelector('table'))); });
  setInterval(ensureAll, 1200); setTimeout(ensureAll, 1500);
  document.addEventListener('click', () => setTimeout(ensureAll, 250));
  /* report data (print / Excel / e-mail) from a table as it is shown: visible columns, current order, body + footer rows */
  window.tblReport = function (t, title, note, sheet) {
    if (!t || !t.tHead) return { title, sheet: sheet || title, note, headers: [], rows: [], totals: null };
    const vis = c => c.style.display !== 'none', txt = c => String(c.innerText || c.textContent || '').replace(/\s+/g, ' ').trim(), hr = t.tHead.rows[0], idx = [...hr.cells].map((c, i) => vis(c) && lab(c) ? i : -1).filter(i => i >= 0);
    const val = v => { const n = v.replace(/,/g, ''); return v !== '' && /^-?\d+(\.\d+)?%?$/.test(n) && !/%$/.test(n) && !/^0\d/.test(n) ? +n : v; };
    const rowOf = r => { if (r.cells.length === 1 && r.cells[0].colSpan > 1) return [txt(r.cells[0])]; if (r.cells.length !== hr.cells.length) { const out = []; let k = 0; [...r.cells].forEach(c => { for (let j = 0; j < (c.colSpan || 1); j++) { if (idx.includes(k)) out.push(j ? '' : val(txt(c))); k++; } }); return out; } return idx.map(i => val(txt(r.cells[i]))); };
    const rows = [...t.tBodies].flatMap(b => [...b.rows]).filter(r => r.style.display !== 'none').map(rowOf).filter(r => r.some(v => v !== '')), foot = t.tFoot ? [...t.tFoot.rows].map(rowOf) : [];
    return { title, sheet: (sheet || title).replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31), note: note || ('Printed ' + new Date().toLocaleString()), headers: idx.map(i => lab(hr.cells[i])), rows: rows.concat(foot.slice(0, -1)), totals: foot.length ? foot[foot.length - 1] : null };
  };
  /* ---------- shared layout for the report pages (filters with labels · period group · tabs bar with Print / Excel / Email / Columns / Expand) ---------- */
  const rpCss = document.createElement('style'); rpCss.textContent = '.rp-f{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin:8px 0 6px}.rp-fi{display:flex;flex-direction:column;gap:3px}.rp-fi>span{font-size:11px;font-weight:600;color:var(--gray-600)}.rp-fi select,.rp-fi input{width:auto;min-width:120px;margin:0}'
    + '.rp-ck{display:flex;gap:6px;align-items:center;font-size:13px;padding-bottom:9px;white-space:nowrap}.rp-ck input{width:auto;margin:0}.rp-sp{flex:1}'
    + '.rp-grp{display:inline-flex;border:1px solid var(--brand,#1e3a8a);border-radius:8px;overflow:hidden;margin-bottom:2px}.rp-grp button{border:0!important;border-radius:0!important;border-left:1px solid var(--border)!important;margin:0!important}.rp-grp button:first-child{border-left:0!important}'
    + '.rp-tabbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0 8px}.rp-tabbar .pl-tabs{margin:0!important}.rp-sep{width:1px;height:22px;background:var(--border);margin:0 2px}';
  document.head.appendChild(rpCss);
  window.rpUI = {
    fi: (label, html) => `<label class="rp-fi"><span>${label}</span>${html}</label>`,
    grp: btns => `<div class="rp-grp">${btns}</div>`,
    tabbar: (tabsHtml, attr, host, extra) => `<div class="rp-tabbar"><div class="pl-tabs">${tabsHtml}</div><span class="rp-sp"></span>${extra || ''}<button class="secondary small" type="button" ${attr}="print" title="Print the table shown">🖨 Print</button><button class="secondary small" type="button" ${attr}="excel" title="Excel file of the table shown">📊 Excel</button><button class="secondary small" type="button" ${attr}="mail" title="E-mail the table shown">✉ Email</button><span class="rp-sep"></span><button class="secondary small ct-open" type="button" data-ct-for="${host}" title="Show / hide, re-arrange and resize the columns">▦ Columns</button><button class="secondary small" type="button" ${attr}="expand" title="Open the table in the expanded window">⤢ Expand</button></div>`
  };
})();



/* ---------- 65-select-search ---------- */

/* ============================================================
   SEARCHABLE DROP-DOWNS — every <select> in the system (mouse click / Alt+↓ / F4) opens a list with a search box.
   The <select> itself stays: picking sets its value and fires the usual input + change events, so every screen keeps working.
   Small lists (fewer than 6 choices), multi-selects and <select data-nosearch> keep the normal drop-down.
   ============================================================ */
(function () {
  const MIN = 6, esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const css = document.createElement('style'); css.textContent = `
#ssPanel{position:fixed;z-index:2147483100;background:var(--card,#fff);color:var(--text,#1f2937);border:1px solid var(--border,#cbd5e1);border-radius:10px;box-shadow:0 14px 36px rgba(0,0,0,.25);display:flex;flex-direction:column;overflow:hidden;font-size:13px}
#ssPanel .ss-q{display:flex;align-items:center;gap:6px;padding:7px 8px;border-bottom:1px solid var(--border,#e2e8f0);background:var(--gray-50,#f8fafc)}
#ssPanel .ss-q input{flex:1;margin:0!important;padding:6px 8px!important;font-size:13px!important;border:1px solid var(--border,#cbd5e1);border-radius:7px;min-width:0;width:auto!important;background:var(--card,#fff);color:inherit}
#ssPanel .ss-n{font-size:11px;color:var(--gray-600,#64748b);white-space:nowrap}
#ssPanel .ss-l{overflow:auto;padding:4px}
#ssPanel .ss-o{padding:6px 9px;border-radius:6px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ssPanel .ss-o.on{background:var(--brand,#1e3a8a);color:#fff}#ssPanel .ss-o.cur:not(.on){background:var(--brand-light,#dbeafe);font-weight:600}
#ssPanel .ss-o.dis{opacity:.45;cursor:default}#ssPanel .ss-g{padding:6px 9px 2px;font-size:11px;font-weight:700;color:var(--gray-600,#64748b);text-transform:uppercase;letter-spacing:.04em}
#ssPanel .ss-o mark{background:#fde68a;color:inherit;border-radius:2px;padding:0}#ssPanel .ss-e{padding:12px;color:var(--gray-600,#64748b);text-align:center}
select.ss-on{cursor:pointer}`;
  document.head.appendChild(css);
  let P = null, cur = null, items = [], hi = -1;
  const ok = s => s && s.tagName === 'SELECT' && !s.multiple && !s.disabled && !s.dataset.nosearch && !s.closest('[data-nosearch]') && s.options.length >= MIN;
  function close(focus) { if (!P) return; P.remove(); P = null; document.removeEventListener('mousedown', out, true); window.removeEventListener('resize', onWin, true); if (window.visualViewport) visualViewport.removeEventListener('resize', onWin); document.removeEventListener('scroll', onScroll, true); if (focus && cur && cur.isConnected) try { cur.focus({ preventScroll: true }); } catch (e) {} cur = null; }
  const out = e => { if (P && !P.contains(e.target) && e.target !== cur) close(false); };
  /* phones: the keyboard opening resizes and scrolls the page — keep the list open and move it with its drop-down; close only when the width changes (rotation) or the drop-down leaves the screen */
  let W0 = 0, T0 = 0;
  function place() { if (!P || !cur) return; const r = cur.getBoundingClientRect(), vh = (window.visualViewport && visualViewport.height) || innerHeight, W = Math.min(Math.max(r.width, 240), Math.max(240, innerWidth - 16)), below = vh - r.bottom - 10, above = r.top - 10, H = Math.min(360, Math.max(below, above));
    P.style.width = W + 'px'; P.style.left = Math.max(8, Math.min(r.left, innerWidth - W - 8)) + 'px'; P.querySelector('.ss-l').style.maxHeight = (Math.max(140, H) - 46) + 'px';
    if (below >= 220 || below >= above) { P.style.top = (r.bottom + 2) + 'px'; P.style.bottom = ''; } else { P.style.top = ''; P.style.bottom = (innerHeight - r.top + 2) + 'px'; } }
  const onWin = () => { if (!P) return; if (Math.abs(innerWidth - W0) > 40) close(false); else place(); },
    onScroll = e => { if (!P || P.contains(e.target)) return; const r = cur && cur.getBoundingClientRect(); if (!r || ((r.bottom < 0 || r.top > innerHeight) && Date.now() - T0 > 1500)) close(false); else place(); };
  function pick(i) { const it = items[i]; if (!it || it.dis || !cur) return; const s = cur; close(true); if (s.selectedIndex !== it.idx) { s.selectedIndex = it.idx; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); } }
  function draw(q) {
    const L = P.querySelector('.ss-l'), words = String(q || '').toLowerCase().split(/\s+/).filter(Boolean), mk = t => { const lo = t.toLowerCase(), on = new Array(t.length).fill(false); words.forEach(w => { let k = lo.indexOf(w); while (k >= 0) { for (let j = k; j < k + w.length; j++) on[j] = true; k = lo.indexOf(w, k + 1); } }); let h = '', inM = false; for (let j = 0; j < t.length; j++) { if (on[j] !== inM) { h += on[j] ? '<mark>' : '</mark>'; inM = on[j]; } h += esc(t[j]); } return h + (inM ? '</mark>' : ''); };
    const vis = items.filter(it => !words.length || words.every(w => it.t.toLowerCase().includes(w) || String(it.v).toLowerCase().includes(w) || String(it.g || '').toLowerCase().includes(w)));
    let html = '', g = null; vis.forEach(it => { if (it.g !== g) { g = it.g; if (g) html += `<div class="ss-g">${esc(g)}</div>`; } html += `<div class="ss-o${it.dis ? ' dis' : ''}${it.idx === cur.selectedIndex ? ' cur' : ''}" data-i="${items.indexOf(it)}" title="${esc(it.t)}">${mk(it.t) || '&nbsp;'}</div>`; });
    L.innerHTML = html || '<div class="ss-e">No match</div>'; P.querySelector('.ss-n').textContent = words.length ? vis.length + ' / ' + items.length : items.length + ' items';
    hi = -1; const first = vis.find(it => !it.dis && (words.length || it.idx === cur.selectedIndex)) || vis.find(it => !it.dis); if (first) setHi(items.indexOf(first), true);
  }
  function setHi(i, scroll) { if (!P) return; P.querySelectorAll('.ss-o.on').forEach(x => x.classList.remove('on')); const el = P.querySelector(`.ss-o[data-i="${i}"]`); if (!el) return; hi = i; el.classList.add('on'); if (scroll) el.scrollIntoView({ block: 'nearest' }); }
  function move(d) { const els = [...P.querySelectorAll('.ss-o:not(.dis)')]; if (!els.length) return; let k = els.findIndex(x => +x.dataset.i === hi); k = k < 0 ? 0 : Math.max(0, Math.min(els.length - 1, k + d)); setHi(+els[k].dataset.i, true); }
  const touchy = () => { try { return matchMedia('(pointer:coarse)').matches; } catch (e) { return false; } };
  function open(s) {
    close(false); cur = s; items = [...s.options].map((o, idx) => ({ idx, v: o.value, t: (o.label || o.textContent || '').replace(/\s+/g, ' ').trim(), dis: o.disabled || o.hidden, g: o.parentElement && o.parentElement.tagName === 'OPTGROUP' ? o.parentElement.label : '' })).filter(it => !(it.dis && it.t === ''));
    P = document.createElement('div'); P.id = 'ssPanel'; P.dataset.nohc = '1';
    P.innerHTML = `<div class="ss-q"><span>🔍</span><input type="text" placeholder="Search…" autocomplete="off" spellcheck="false"><span class="ss-n"></span></div><div class="ss-l"></div>`;
    document.body.appendChild(P); W0 = innerWidth; T0 = Date.now(); place();
    const q = P.querySelector('input'); draw(''); if (!touchy()) q.focus();   /* on a phone the keyboard opens only when the user taps 🔍 Search */
    q.addEventListener('input', () => draw(q.value));
    q.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); } else if (e.key === 'PageDown') { e.preventDefault(); move(8); } else if (e.key === 'PageUp') { e.preventDefault(); move(-8); }
      else if (e.key === 'Enter') { e.preventDefault(); if (hi >= 0) pick(hi); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); } else if (e.key === 'Tab') { close(false); } });
    P.addEventListener('mousedown', e => { if (e.target !== q) e.preventDefault(); });
    P.addEventListener('click', e => { const o = e.target.closest('.ss-o'); if (o) pick(+o.dataset.i); });
    P.addEventListener('mousemove', e => { const o = e.target.closest('.ss-o:not(.dis)'); if (o && +o.dataset.i !== hi) setHi(+o.dataset.i, false); });
    setTimeout(() => { document.addEventListener('mousedown', out, true); window.addEventListener('resize', onWin, true); document.addEventListener('scroll', onScroll, true); if (window.visualViewport) visualViewport.addEventListener('resize', onWin); }, 0);
  }
  /* mouse: open our list instead of the native one (touch screens keep the phone's own picker) */
  document.addEventListener('mousedown', e => { if (e.button !== 0) return; const s = e.target.closest && e.target.closest('select'); if (!ok(s)) return; e.preventDefault(); if (P && cur === s) { close(true); return; } try { s.focus({ preventScroll: true }); } catch (x) {} open(s); }, true);
  /* keyboard: Alt+↓ / F4 / Enter / Space on a focused drop-down opens the search list; typing letters still jumps as usual */
  document.addEventListener('keydown', e => { const s = e.target; if (!ok(s) || P) return; if ((e.altKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) || e.key === 'F4' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(s); } }, true);
  /* mark them (cursor) */
  const mark = () => document.querySelectorAll('select:not(.ss-on)').forEach(s => { if (ok(s)) { s.classList.add('ss-on'); if (!s.title) s.title = 'Click to choose — you can search in the list'; } });
  setInterval(mark, 2000); setTimeout(mark, 1200);
  window.ssOpen = open;
})();



/* ---- collapse / expand every list card ---- */
(function () {
  const key = c => { const v = c.closest('.view'), h = c.querySelector(':scope > .card-header .card-title'); return LS_BASE + '_cc_' + (v ? v.id : '') + '_' + (h ? h.textContent.trim().slice(0, 40) : (c.id || '')); };
  const get = (k, c) => { try { const v = localStorage.getItem(k); return v == null ? !!(c && c.dataset.ccDefault === 'collapsed') : v === '1'; } catch (e) { return false; } }, put = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) {} };
  function scan() { document.querySelectorAll('.view.active .card, .view.active .ro-card').forEach(c => {
    if (c.closest('[id$="Modal"],#tblExpandOverlay,.fd-modal')) return; const h = c.querySelector(':scope > .card-header'); if (!h || h.querySelector('.cc-btn') || c.children.length < 2) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cc-btn'; const k = key(c), set = on => { c.classList.toggle('cc-collapsed', on); b.textContent = on ? '▸ Show' : '▾ Hide'; b.title = on ? 'Show this section' : 'Hide this section (only the title stays)'; }; set(get(k, c));
    b.addEventListener('click', e => { e.stopPropagation(); const on = !c.classList.contains('cc-collapsed'); set(on); put(k, on); }); const row = h.querySelector(':scope > .btn-row'); if (row) row.insertBefore(b, row.firstChild); else h.appendChild(b); }); }
  let t = null; new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 250); }).observe(document.body, { childList: true, subtree: true }); document.addEventListener('click', () => setTimeout(scan, 300)); setTimeout(scan, 800);
})();
(function(){const s=document.createElement("style");s.textContent=".cc-collapsed>:not(.card-header){display:none!important}.cc-btn{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:7px;border:1px solid var(--border,#cbd5e1);background:var(--card,#fff);color:var(--gray-700,#334155);cursor:pointer;line-height:1.3;margin-left:6px}.cc-btn:hover{background:var(--gray-100,#f1f5f9)}";document.head.appendChild(s);})();

/* ---------- 98g-section-toggle ---------- */

/* ============================================================
   ▾ Hide / ▸ Show for every section of every page
   • cards (.card) already have their own ▾ Hide button (js/34) — this file adds the same for the other section blocks
     (the sub-sections of the Warehouse / RMPM / Master-data screens … any block with a heading) and a page-level
     "☰ Sections" button in the top bar: Hide all sections / Show all sections of the page you are on.
   • remembered per user, per page and per section title.
   ============================================================ */
(function () {
  const Q = s => document.querySelector(s), QA = (s, r) => [...(r || document).querySelectorAll(s)];
  const SEL = '.wm-sec,.rp-sec,.wd-sec,.md-sec,.g5-sec,.dv-sec,.pg-sec,section.sx';
  const base = () => (typeof LS_BASE !== 'undefined' ? LS_BASE : 'orbit') + '_sx_';
  const get = k => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } }, put = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { } };
  const css = document.createElement('style'); css.textContent = `
.sx-collapsed>:not(.sx-hd){display:none!important}.sx-hd{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sx-btn{margin-left:auto;font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:7px;border:1px solid var(--border,#cbd5e1);background:var(--card,#fff);color:var(--gray-700,#334155);cursor:pointer;line-height:1.3}
.sx-btn:hover{background:var(--gray-100,#f1f5f9)}
#sxAll{width:auto;padding:0 10px;font-size:13px}
#sxMenu{position:fixed;z-index:2147483000;background:var(--card,#fff);color:var(--text,#111827);border:1px solid var(--border,#cbd5e1);border-radius:10px;box-shadow:0 12px 30px rgba(15,23,42,.25);padding:6px;min-width:210px}
#sxMenu button{display:block;width:100%;text-align:left;border:0;background:transparent;padding:8px 10px;border-radius:7px;font-size:13px;cursor:pointer;color:inherit}#sxMenu button:hover{background:var(--gray-100,#f1f5f9)}`;
  document.head.appendChild(css);
  const view = () => Q('.view.active');
  const headOf = s => { const h = [...s.children].find(c => /^(H[1-6])$/.test(c.tagName) || /(^|\s)(card-title|sec-title|sec-h|sx-h)(\s|$)/.test(c.className)); return h || null; };
  const keyOf = (s, h) => { const v = s.closest('.view'); return base() + (v ? v.id : '') + '_' + h.textContent.replace(/\s+/g, ' ').trim().slice(0, 40); };
  function scan() {
    const v = view(); if (!v) return;
    QA(SEL, v).forEach(s => { if (s.dataset.sx || s.closest('[id$="Modal"],#tblExpandOverlay,.fd-modal,.md-ov')) return; const h = headOf(s); if (!h || s.children.length < 2) return; s.dataset.sx = '1';
      h.classList.add('sx-hd'); const k = keyOf(s, h), b = document.createElement('button'); b.type = 'button'; b.className = 'sx-btn';
      const set = on => { s.classList.toggle('sx-collapsed', on); b.textContent = on ? '▸ Show' : '▾ Hide'; b.title = on ? 'Show this section' : 'Hide this section (only the title stays)'; }; set(get(k));
      b.addEventListener('click', e => { e.stopPropagation(); const on = !s.classList.contains('sx-collapsed'); set(on); put(k, on); }); b._set = set; b._k = k; h.appendChild(b); });
    if (!Q('#sxAll')) { const a = Q('.topbar-actions'); if (a) { const b = document.createElement('button'); b.id = 'sxAll'; b.type = 'button'; b.className = 'icon-btn'; b.textContent = '☰ Sections'; b.title = 'Hide or show all the sections of this page'; b.addEventListener('click', menu); a.insertBefore(b, a.firstChild); } }
  }
  function all(hide) { const v = view(); if (!v) return;
    QA('.cc-btn', v).forEach(b => { const c = b.closest('.card,.ro-card'); if (c && c.classList.contains('cc-collapsed') !== hide) b.click(); });
    QA('.sx-btn', v).forEach(b => { const s = b.closest('[data-sx]'); if (s && s.classList.contains('sx-collapsed') !== hide) b.click(); }); }
  function menu(e) { e.stopPropagation(); const o = Q('#sxMenu'); if (o) return o.remove(); const m = document.createElement('div'); m.id = 'sxMenu'; const r = e.currentTarget.getBoundingClientRect(); m.style.top = r.bottom + 6 + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px';
    m.innerHTML = '<button data-h="1">▸ Hide all sections of this page</button><button data-h="0">▾ Show all sections of this page</button>'; document.body.appendChild(m);
    m.addEventListener('click', ev => { const b = ev.target.closest('button[data-h]'); if (!b) return; all(b.dataset.h === '1'); m.remove(); });
    setTimeout(() => document.addEventListener('click', function f() { document.removeEventListener('click', f); m.remove(); }), 0); }
  let t = null; new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 300); }).observe(document.body, { childList: true, subtree: true }); document.addEventListener('click', () => setTimeout(scan, 350)); setTimeout(scan, 1000);
  window.SXT = { scan, all };
})();



/* ---------- 98h-hover-contrast ---------- */

/* ============================================================
   Readable buttons on hover — when a button turns dark under the cursor (the global hover colour) and its text stays dark
   (e.g. "Choose fields…", the buttons of the Data Download pop-up) the text is switched to white while the cursor is on it.
   ============================================================ */
(function () {
  const css = document.createElement('style');
  css.textContent = '.md-b:hover:not(:disabled):not(.md-ok):not(.md-no){color:#fff}';
  document.head.appendChild(css);
  const rgb = s => { const m = /rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/.exec(s || ''); return m ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] } : null; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  let cur = null, tm = null;
  function fix(b) { if (!b || !b.matches(':hover') || b.disabled) return; const cs = getComputedStyle(b), bg = rgb(cs.backgroundColor), fg = rgb(cs.color); if (!bg || !fg || bg.a < .6) return;
    if (lum(bg) < .22 && lum(fg) < .35) { b.dataset.hcw = b.style.getPropertyValue('color') + '|' + b.style.getPropertyPriority('color'); b.style.setProperty('color', '#fff', 'important'); } }
  function undo(b) { if (b && b.dataset.hcw != null) { const [v, p] = b.dataset.hcw.split('|'); if (v) b.style.setProperty('color', v, p); else b.style.removeProperty('color'); delete b.dataset.hcw; } }
  document.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('button,[role="button"],.btn'); if (b === cur) return; undo(cur); cur = b; clearTimeout(tm); if (b) { tm = setTimeout(() => fix(b), 30); setTimeout(() => fix(b), 260); } }, true);
  document.addEventListener('mouseleave', () => { undo(cur); cur = null; }, true);
  document.addEventListener('mouseout', e => { if (cur && !(e.relatedTarget && cur.contains(e.relatedTarget))) { undo(cur); cur = null; } }, true);
})();



/* ---------- 74-popup-front ---------- */

/* ============================================================
   POP-UPS IN FRONT — a pop-up that opens while another one is already on screen is lifted just above it
   (e.g. "Print setup" opened from the trip window). Confirmation / progress windows (opAsk / opBack) and the
   search lists stay above everything; only full-screen overlays (fixed, ≥ 60 % of the window) are handled.
   ============================================================ */
(function () {
  const CAP = 2147480000, SKIP = '#opBack,#opAsk,#sectionToast,#wxGo,#tw,#ssPanel,#cbPanel,#mob,.tt';
  const isOv = el => { if (!(el instanceof HTMLElement) || el.matches(SKIP) || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(el.tagName)) return false; const cs = getComputedStyle(el); if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width >= innerWidth * 0.6 && r.height >= innerHeight * 0.6; };
  const zOf = el => { const v = parseInt(getComputedStyle(el).zIndex, 10); return isFinite(v) ? v : 0; };
  let vis = new Set();
  function scan() { const now = [...document.body.children].filter(isOv), fresh = now.filter(el => !vis.has(el));
    if (fresh.length && now.length > fresh.length) { const others = now.filter(el => !fresh.includes(el)), top = Math.max(0, ...others.map(zOf).filter(v => v < CAP));
      fresh.forEach(el => { if (zOf(el) <= top && top + 1 < CAP) el.style.zIndex = String(top + 1); }); }
    vis = new Set(now); }
  let t = 0; const run = () => { cancelAnimationFrame(t); t = requestAnimationFrame(scan); };
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  window.popupFront = scan;
})();



/* ---------- 103-login-bg (RAB colours) ---------- */

/* ORBIT login background — RAB green aurora with a gold wave line. Pauses when hidden, static when "reduce motion" is on. */
(function () {
  'use strict';
  const scr = document.getElementById('loginScreen'); if (!scr || scr.querySelector('canvas.lbg')) return;
  const cv = document.createElement('canvas'); cv.id = 'loginAurora'; cv.className = 'lbg'; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;display:block';
  const st = document.createElement('style'); st.textContent = 'html[data-login=white] #loginAurora{display:none!important}html:not([data-login=white]) #loginScreen{position:relative;overflow:hidden;background:#141716!important;background-image:none!important}html:not([data-login=white]) #loginScreen .login-card{position:relative;z-index:1;background:rgba(255,255,255,.94);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-color:rgba(255,255,255,.35);box-shadow:0 24px 70px rgba(5,15,10,.55)}html:not([data-login=white]) body.dark #loginScreen .login-card{background:rgba(24,28,26,.92)}html:not([data-login=white]) #loginScreen .lbg-foot{position:absolute;left:0;right:0;bottom:10px;text-align:center;font:11px system-ui,sans-serif;color:rgba(255,255,255,.55);z-index:1;letter-spacing:.4px}';
  document.head.appendChild(st); scr.insertBefore(cv, scr.firstChild);
  const x = cv.getContext('2d'), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0; const SC = 0.5;   /* half resolution — the glows are soft, this keeps it light on phones */
  const size = () => { W = cv.width = Math.max(2, Math.round(scr.clientWidth * SC)); H = cv.height = Math.max(2, Math.round(scr.clientHeight * SC)); };
  size(); addEventListener('resize', size);
  const BL = [['14,122,58', .0004, 0, .6], ['11,77,39', .0005, 2, .7], ['201,162,39', .00035, 4, .42], ['52,184,99', .0003, 6, .4], ['230,198,90', .00045, 8, .24]];
  const dots = Array.from({ length: 36 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + .4, s: Math.random() * 6e-5 + 1e-5, p: Math.random() * 6 }));
  function draw(t) {
    x.fillStyle = '#141716'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
    const m = Math.max(W, H);
    BL.forEach(([c, f, o, al]) => { const px = W / 2 + Math.sin(t * f + o) * W * .4, py = H / 2 + Math.cos(t * f * 1.3 + o) * H * .32, r = m * (.5 + .1 * Math.sin(t * f * 2 + o)), g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(' + c + ',' + al + ')'); g.addColorStop(1, 'rgba(' + c + ',0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); });
    x.globalCompositeOperation = 'source-over';
    dots.forEach(d => { d.x = (d.x + d.s * 16) % 1; x.fillStyle = 'rgba(255,255,255,' + (.18 + .22 * Math.sin(t / 900 + d.p)) + ')'; x.fillRect(d.x * W, d.y * H, d.r, d.r); });
    [[.8, .5, 'rgba(201,162,39,.75)', 1.6, 1300], [.86, .35, 'rgba(230,198,90,.22)', 1.2, 1800]].forEach(([yy, am, col, lw, sp]) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (let i = 0; i <= W; i += 4) { const y = H * yy + Math.sin(i * .012 / SC * .5 + t / sp) * H * .03 * am * 2; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); });
  }
  const live = () => scr.offsetParent !== null && !document.hidden;
  function loop(t) { if (live()) { if (cv.width !== Math.round(scr.clientWidth * SC) && scr.clientWidth) size(); draw(t); } requestAnimationFrame(loop); }
  if (RM) { draw(4000); document.addEventListener('visibilitychange', () => draw(4000)); } else requestAnimationFrame(loop);
})();



/* ---------- 81-page-help — ❓ Help: a guide for every RAB page (what it is for · steps · data flow · tips) ---------- */
(function () {
  'use strict';
  const T = 'OutSources_Manpower_tbl', SL = 'OutsourceDeliveredInvoices_tbl', PL = 'Supplier_Items_tbl', LG = 'Transections_Table_records';
  const G = {
    home: { what: 'Your starting point: every group and page you may open, your most-used pages and this month\'s key figures.', steps: ['Click a page chip inside a group card to open it.', 'Type in “Search any page…” to jump to a page by name (Ctrl+K searches everything).', 'Use 🎨 on the top bar to change the colour theme, page brightness and side panel look.'], reads: [T, 'Your visit history (this browser)'], affects: ['Nothing is saved from this page.'] },
    dash: { what: 'Main board: sales, profit & loss, receivables, payables and the alerts that need action.', steps: ['Pick the period (month, year, 90 days, all).', 'Read the KPI tiles and charts.', 'Click an alert (reminders, invoices older than 30 days, unposted, expiring documents) to open the records behind it.'], reads: [T, LG, 'RAB_Employees'], affects: ['Read only.'], tips: ['Post transactions on the Profit & Loss page so the P&L chart is complete.'] },
    trans: { what: 'One record per service invoice, purchase / expense, payment or quotation — with its lines, payment and P&L posting.', steps: ['Choose the transaction type, date, client / supplier and service type.', 'Add the lines — prices fill in from the Services Price List.', 'Enter what was paid; the balance and status update by themselves.', 'Save, then print the invoice / voucher from the toolbar.'], reads: [T, SL, PL, 'RAB_Customers', 'RAB_Products', 'Bank Table'], writes: [T, SL, PL], affects: ['Transactions List, Payment Window, overviews, reports and the dashboard.'], tips: ['Use ⧉ Duplicate on a saved record to make a similar one quickly.'] },
    sales: { what: 'Search every invoice, purchase and payment.', steps: ['Set the date range, type and status filters, or type in Search.', 'Click a row to open it.', 'Use ⬇ Excel to export, or Send SOA for a statement of account.'], reads: [T], affects: ['Read only — changes are made in the record you open.'], tips: ['Right-click a column heading (or ▦ Columns) to hide, move or resize columns.'] },
    payment: { what: 'Receive or pay several open transactions in one go.', steps: ['Choose the client or supplier.', 'Tick the open items to settle and check the amounts.', 'Enter the payment date, method and bank.', 'Save — every ticked transaction is updated.'], reads: [T, 'Bank Table'], writes: [T], affects: ['Balances on the Transactions List, overviews, aged receivables.'] },
    pnl: { what: 'Post transactions to the P&L ledger and view the profit & loss statement.', steps: ['Choose the period.', 'Press Post to move unposted transactions into the ledger.', 'Read or print the statement.'], reads: [T, SL, PL, LG], writes: [LG, T + ' (posted stamp)'], affects: ['Dashboard P&L chart and the P&L report.'] },
    customers: { what: 'Sales per customer — amount, paid, balance and profit.', steps: ['Set the period.', 'Click a customer to see the transactions behind the numbers.'], reads: [T], affects: ['Read only.'] },
    suppliers: { what: 'Purchases per supplier.', steps: ['Set the period.', 'Click a supplier to see the purchases.'], reads: [T, PL], affects: ['Read only.'] },
    expenses: { what: 'Direct payments per payee.', steps: ['Set the period.', 'Click a payee to see the payments.'], reads: [T], affects: ['Read only.'] },
    services: { what: 'What you sell — quantity, government fees, charges and cost per service.', steps: ['Set the period.', 'Compare services by amount and profit.'], reads: [T, SL], affects: ['Read only.'] },
    reports: { what: 'Printable invoices, vouchers, statements of account, aged receivables, P&L and ledger.', steps: ['Choose the report.', 'Set the filters (client, period, transaction).', 'Print or save as PDF from the print window.'], reads: [T, SL, PL, LG, 'CompanyInfoNN'], affects: ['Read only.'], tips: ['Company name, logo and number prefixes come from Company Info.'] },
    inq: { what: 'Register a customer inquiry with its beneficiaries, required documents and requested services.', steps: ['Enter the customer and inquiry type.', 'Add the beneficiaries and the requested items.', 'Set the status and next action; save.', 'When work is done, create the invoice from the inquiry.'], reads: ['OfficeIncomingVMInquiry', 'Inquiry_Beneficiary_tbl', 'CoffeeInqryData'], writes: ['OfficeIncomingVMInquiry', 'Inquiry_Beneficiary_tbl', 'CoffeeInqryData'], affects: ['Inquiry List, Inquiry Alarms and the side-panel alarm badge.'] },
    inqlist: { what: 'All incoming inquiries with filters.', steps: ['Filter by status, type or date.', 'Click a row to open the inquiry.'], reads: ['OfficeIncomingVMInquiry'], affects: ['Read only.'] },
    alarms: { what: 'Open inquiries by status — New / Open / Processing.', steps: ['Work through each group.', 'Open an inquiry to update its status.'], reads: ['OfficeIncomingVMInquiry'], affects: ['Read only.'] },
    emp: { what: 'Staff records, document expiry, passport custody and vacations.', steps: ['Search or add an employee.', 'Fill the document numbers and expiry dates.', 'Save — expiring documents appear on the dashboard.'], reads: ['RAB_Employees'], writes: ['RAB_Employees'], affects: ['Dashboard expiry alerts; the same list holds the login users.'] },
    users: { what: 'Who can sign in, their access level and login history.', steps: ['Add or edit a user, set the access level and pages.', 'Reset a password when needed.', 'Block a user to stop sign-in.'], reads: ['RAB_Employees'], writes: ['RAB_Employees'], affects: ['Sign-in and the pages each user sees.'] },
    company: { what: 'Company details, document number prefixes and shared mailboxes.', steps: ['Edit the details and prefixes.', 'Keep one record Active.', 'Save.'], reads: ['CompanyInfoNN'], writes: ['CompanyInfoNN'], affects: ['Report headers, transaction numbers, the side-panel company name.'] },
    bank: { what: 'Bank and cash accounts used on payments.', steps: ['Add or edit accounts.', 'Save.'], reads: ['Bank Table'], writes: ['Bank Table'], affects: ['Payment fields on transactions and the Payment Window.'] },
    cust: { what: 'Customer cards: contact and payment terms.', steps: ['Search or add a customer.', 'Set the payment terms (days).', 'Save.'], reads: ['RAB_Customers'], writes: ['RAB_Customers'], affects: ['Client lists on transactions; due dates in the aged receivables report.'] },
    prod: { what: 'Default government fees and service charges per service.', steps: ['Add or edit services and prices.', 'Or use ✨ Learn from invoices to create rows from past invoices.'], reads: ['RAB_Products', SL], writes: ['RAB_Products'], affects: ['Invoice lines fill in automatically.'] },
    settings: { what: 'Connection to SharePoint, list building, data import and personal settings.', steps: ['Admin: enter Tenant ID, Client ID and Site URL, then Sign in.', 'Build the lists: 🛠 Build per list, Build selected, Create / repair all — or download the List spec / PowerShell script and build them yourself.', 'Press 🔍 Check lists until every list shows “ready”.', 'Import your Access tables from Excel.'], reads: ['All lists (check)'], writes: ['Creates lists and columns; imported rows'], affects: ['Every page.'], tips: ['Building by hand: type the internal column name first, rename the display name afterwards.'] },
    help: { what: 'Which Access form became which page.', steps: ['Find the Access form name to see the page that replaces it.'], affects: ['Read only.'] }
  };
  /* live: every list a page reads / writes while you use it */
  const LK = () => LS_BASE + '_pagehelp_lists', seen = (() => { try { return JSON.parse(localStorage.getItem(LK()) || '{}') || {}; } catch (e) { return {}; } })();
  let saveT = 0; const note = (k, how) => { try { const n = listName(k), v = activeViewId(), o = seen[v] || (seen[v] = { r: {}, w: {} }); o[how][n] = Date.now(); clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(LK(), JSON.stringify(seen)); } catch (e) {} }, 800); } catch (e) {} };
  ['all'].forEach(f => { const o = DB[f].bind(DB); DB[f] = function (k) { note(k, 'r'); return o.apply(DB, arguments); }; });
  ['save', 'remove'].forEach(f => { const o = DB[f]; DB[f] = function (k) { note(k, 'w'); return o.apply(DB, arguments); }; });
  const css = document.createElement('style'); css.textContent = `
#phBtn{width:auto!important;padding:0 10px!important;font-size:13px!important}#phBtn.pulse{animation:phP 1.2s ease-in-out 3}@keyframes phP{0%,100%{box-shadow:0 0 0 0 rgba(250,204,21,0)}50%{box-shadow:0 0 0 7px rgba(250,204,21,.55)}}
#phPanel{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);z-index:2147483250;background:var(--card,#fff);color:var(--text,#0f172a);box-shadow:-20px 0 50px -20px rgba(15,23,42,.5);display:flex;flex-direction:column;transform:translateX(105%);transition:transform .22s ease}#phPanel.open{transform:none}
#phPanel .ph-h{padding:18px 64px 14px 20px;position:relative;background:linear-gradient(120deg,var(--acc-1,#1f2321),var(--acc-2,#0e7a3a));color:#fff}#phPanel .ph-h small{opacity:.85;font-size:12px;display:block;margin-bottom:3px}#phPanel .ph-h b{font-size:18px}#phPanel .ph-h p{margin:6px 0 0;font-size:13px;opacity:.95;line-height:1.45}
#phPanel .ph-x{position:absolute;top:14px;right:16px;background:#dc2626;border:2px solid rgba(255,255,255,.85);color:#fff;border-radius:8px;width:34px;height:34px;cursor:pointer;font-size:16px;font-weight:800;display:flex;align-items:center;justify-content:center;padding:0}
#phPanel .ph-b{flex:1;overflow:auto;padding:6px 20px 20px}#phPanel h4{margin:16px 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--gray-600,#64748b)}
#phPanel ol{margin:0;padding-left:0;list-style:none;counter-reset:s}#phPanel ol li{counter-increment:s;position:relative;padding:6px 0 6px 34px;font-size:13.5px;line-height:1.45}#phPanel ol li:before{content:counter(s);position:absolute;left:0;top:5px;width:24px;height:24px;border-radius:50%;background:var(--brand-light,#e7f3ec);color:var(--acc-2,#0e7a3a);font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center}
#phPanel ul{margin:0;padding-left:18px;font-size:13.5px;line-height:1.55}#phPanel .ph-chips{display:flex;flex-wrap:wrap;gap:6px}#phPanel .ph-c{font-size:12px;border-radius:999px;padding:3px 10px;border:1px solid var(--border);background:var(--gray-50,#f8fafc);font-family:ui-monospace,Consolas,monospace}
#phPanel .ph-c.r{border-color:#93c5fd;background:#eff6ff;color:#1e40af}#phPanel .ph-c.w{border-color:#fcd34d;background:#fffbeb;color:#92400e}body.dark #phPanel .ph-c.r{background:#1e3a8a;color:#dbeafe}body.dark #phPanel .ph-c.w{background:#78350f;color:#fef3c7}
#phPanel .ph-flow{display:grid;grid-template-columns:1fr 26px 1fr;gap:6px;align-items:start;font-size:12.5px}#phPanel .ph-flow>div{border:1px solid var(--border);border-radius:12px;padding:8px 10px;min-height:44px;overflow-wrap:anywhere}#phPanel .ph-flow .ar{border:0;text-align:center;font-size:20px;padding-top:10px;color:var(--gray-500)}
#phPanel .ph-tip{background:#fefce8;border:1px solid #fde68a;color:#713f12;border-radius:12px;padding:10px 12px;font-size:13px;margin-top:6px}body.dark #phPanel .ph-tip{background:#422006;color:#fef3c7;border-color:#854d0e}
#phPanel .ph-f{padding:10px 20px;border-top:1px solid var(--border);font-size:12px;color:var(--gray-600,#64748b);display:flex;justify-content:space-between;gap:8px}`;
  document.head.appendChild(css);
  const e = s => esc(s);
  function render() {
    const v = activeViewId(), g = G[v] || {}, title = ($('#pgTitle') || {}).textContent || v, sub = ($('#pgSub') || {}).textContent || '', s = seen[v] || { r: {}, w: {} };
    const lr = Object.keys(s.r || {}), lw = Object.keys(s.w || {}), reads = g.reads || [], writes = g.writes || [];
    const chips = (L, c) => L.length ? `<div class="ph-chips">${L.map(x => `<span class="ph-c ${c}">${e(x)}</span>`).join('')}</div>` : '';
    const steps = g.steps || ['Set the filters / inputs of the page.', 'Press 🔄 Refresh (top bar) to re-read the SharePoint data.'];
    return `<div class="ph-h"><button type="button" class="ph-x" data-ph="x" title="Close">✕</button><small>❓ How this page works</small><b>${e(title)}</b><p>${e(g.what || sub || 'Guide for this page.')}</p></div>
      <div class="ph-b"><h4>🧭 How to use</h4><ol>${steps.map(x => `<li>${e(x)}</li>`).join('')}</ol>
      <h4>🔄 Data flow</h4><div class="ph-flow"><div><b style="font-size:11.5px;color:var(--gray-600)">COMES FROM</b><br>${reads.length ? reads.map(e).join('<br>') : '—'}</div><div class="ar">➜</div><div><b style="font-size:11.5px;color:var(--gray-600)">CHANGES / SAVES TO</b><br>${writes.length ? writes.map(e).join('<br>') : '<span style="color:var(--gray-500)">nothing — read only</span>'}</div></div>
      ${(lr.length || lw.length) ? `<h4>📡 Seen on this page <span style="text-transform:none;letter-spacing:0;font-weight:400">(live, this browser)</span></h4>${lr.length ? `<div style="font-size:12px;margin:2px 0 4px">Read:</div>${chips(lr, 'r')}` : ''}${lw.length ? `<div style="font-size:12px;margin:8px 0 4px">Written:</div>${chips(lw, 'w')}` : ''}` : ''}
      ${g.affects ? `<h4>🎯 Where it shows / what it affects</h4><ul>${g.affects.map(x => `<li>${e(x)}</li>`).join('')}</ul>` : ''}
      ${g.tips ? `<h4>💡 Tips</h4>${g.tips.map(x => `<div class="ph-tip">${e(x)}</div>`).join('')}` : ''}
      <h4>🛟 Common</h4><ul><li>🔄 <b>Refresh</b> re-reads this page from SharePoint.</li><li>▾ <b>Hide</b> on a section keeps only its title; ☰ Tools → ☰ Sections hides or shows them all.</li><li>Right-click a list heading (or ▦ Columns) to hide, move or resize columns.</li><li>☰ Tools → 🔓 Change layout / resize unlocks the page: move sections with ⠿, resize them with the gold edges ↔ ↕ and corner ↘; 🔒 Lock layout when done.</li><li>Drop-downs with many choices have a search box.</li></ul></div>
      <div class="ph-f"><span>Page id: <code>${e(v)}</code></span><span>Esc to close</span></div>`;
  }
  function panel() { let p = $('#phPanel'); if (!p) { p = document.createElement('div'); p.id = 'phPanel'; p.dataset.nohc = '1'; document.body.appendChild(p); p.addEventListener('click', ev => { if (ev.target.closest('[data-ph="x"]')) close(); }); } return p; }
  function open() { const p = panel(); p.innerHTML = render(); requestAnimationFrame(() => p.classList.add('open')); markSeen(); const b = $('#phBtn'); if (b) b.classList.remove('pulse'); }
  function close() { const p = $('#phPanel'); if (p) p.classList.remove('open'); }
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') close(); });
  const SK = () => LS_BASE + '_pagehelp_seen_' + ((currentUser && currentUser.username) || 'all');
  const seenPages = () => { try { return JSON.parse(localStorage.getItem(SK()) || '[]'); } catch (x) { return []; } };
  function markSeen() { const a = seenPages(), v = activeViewId(); if (!a.includes(v)) { a.push(v); try { localStorage.setItem(SK(), JSON.stringify(a)); } catch (x) {} } }
  function addBtn() { const t = $('#themeBtn'); if (!t || $('#phBtn')) return; const b = document.createElement('button'); b.id = 'phBtn'; b.className = 'icon-btn'; b.type = 'button'; b.textContent = '❓ Help'; b.title = 'How this page works — steps, where the data comes from and what it changes'; ($('#dsBtn') || t).insertAdjacentElement('beforebegin', b); b.addEventListener('click', ev => { ev.stopPropagation(); const p = $('#phPanel'); if (p && p.classList.contains('open')) close(); else open(); }); }
  addBtn(); let lastV = ''; setInterval(() => { addBtn(); if (!Auth.user) return; const v = activeViewId(); if (v !== lastV) { lastV = v; const p = $('#phPanel'); if (p && p.classList.contains('open')) p.innerHTML = render(); const b = $('#phBtn'); if (b && !seenPages().includes(v)) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); } } }, 700);
  window.PAGEHELP = { open, close, G, seen };
})();

/* ---------- 60-update-check — when version.json on the site has a newer build, offer a one-click update ---------- */
(function () {
  if (location.protocol === 'file:') return; let shown = false;
  async function go(b, d) { d.querySelector('span').textContent = 'Updating to build ' + b + '…';
    const urls = [location.href.split('#')[0].split('?')[0], ...[...document.scripts].map(s => s.src).filter(Boolean), ...[...document.querySelectorAll('link[rel=stylesheet]')].map(l => l.href)].filter(u => u.startsWith(location.origin));
    await Promise.all(urls.map(u => fetch(u, { cache: 'reload' }).catch(() => null))); const u = new URL(location.href); u.searchParams.set('r', b + '-' + Date.now()); location.replace(u.toString()); }
  async function chk() {
    try { const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const j = await r.json(), b = String(j.build || ''); if (!b || b === RAB_BUILD || shown || sessionStorage.getItem('rabUpdLater') === b) return; shown = true;
      const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:100060;background:#0b4d27;color:#fff;border-radius:12px;padding:10px 16px;box-shadow:0 10px 30px rgba(0,0,0,.35);font-size:14px;display:flex;gap:12px;align-items:center;max-width:min(860px,94vw)';
      d.innerHTML = '🔄 <span>A new version of RAB is available (build ' + esc(b) + ', you are on ' + RAB_BUILD + ').</span><button type="button" style="border:0;border-radius:8px;padding:6px 12px;font-weight:700;cursor:pointer">Update now</button><button type="button" data-l style="border:0;background:transparent;color:#fff;cursor:pointer;text-decoration:underline">Later</button>';
      d.querySelector('button').onclick = () => go(b, d); d.querySelector('[data-l]').onclick = () => { sessionStorage.setItem('rabUpdLater', b); d.remove(); }; document.body.appendChild(d); } catch (e) {}
  }
  setTimeout(chk, 2000); setInterval(chk, 5 * 60 * 1000);
})();
