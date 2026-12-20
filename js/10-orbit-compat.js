/* =====================================================================
   ORBIT 741 COMPATIBILITY LAYER
   The layout & behaviour modules of NFPC ORBIT (build 741) are written against a few ORBIT globals.
   This file gives RAB the same names, so those modules run on RAB with little or no change:
     LS_BASE        browser-storage prefix          (RAB: APP.ls)
     currentUser    the signed-in user              (RAB: Auth.user)
     sectionToast   small message at the bottom     (RAB: toast)
     addActivity    Recent Activity log             (RAB: Activity.add)
     activeViewId   id of the page that is open     (RAB: Nav.cur.id)
   It also stamps data-view on every side-panel item (ORBIT's side-panel modules look for it).
   ===================================================================== */
const LS_BASE = APP.ls;
const RAB_BUILD = '20', RAB_SERIAL = '1.2.' + RAB_BUILD;   // shown in the side panel; version.json is compared with RAB_BUILD
Object.defineProperty(window, 'currentUser', {
  configurable: true,
  get() { const u = window.Auth && Auth.user; if (!u) return null; return { id: u._id || u.name, username: String(u.name || '').toLowerCase(), name: u.full || u.name, role: Auth.isAdmin() ? 'admin' : 'user' }; }
});
function sectionToast(msg, kind) { try { toast(String(msg), kind === 'info' ? '' : (kind || ''), kind === 'error' ? 6000 : 3200); } catch (e) {} }
function addActivity(kind, text) { try { Activity.add(kind === 'auth' ? '🔐' : 'ℹ', String(text)); } catch (e) {} }
function activeViewId() { return (Nav.cur && Nav.cur.id) || 'home'; }

/* side panel: ORBIT modules address the menu items by data-view */
(function () {
  const stamp = () => $$('#nav .nav-item[data-id]').forEach(n => { if (n.dataset.view !== n.dataset.id) n.dataset.view = n.dataset.id; });
  document.addEventListener('DOMContentLoaded', () => { const n = $('#nav'); if (n) new MutationObserver(stamp).observe(n, { childList: true, subtree: true }); stamp(); });
})();

/* side-panel footer: clock + version (as ORBIT) */
(function () {
  const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], p2 = n => String(n).padStart(2, '0');
  function put() {
    const f = $('.sidebar-footer'); if (!f || f.dataset.orb) return; f.dataset.orb = '1';
    f.innerHTML = '<div id="sbMode">Signed in</div><div id="sbClock" style="margin-top:2px"></div><div id="sbBuild" style="margin-top:2px;font-weight:700;opacity:.95"></div>';
    $('#sbBuild').textContent = 'RAB · version ' + RAB_SERIAL;
  }
  const tick = () => { const c = document.getElementById('sbClock'); if (c) { const d = new Date(); c.textContent = '🕒 ' + D[d.getDay()] + ' ' + d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear() + ' · ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); } };
  put(); setInterval(tick, 1000); tick();
})();

/* top bar on one line (ORBIT): long page titles shorten with "…" instead of pushing the buttons to a second row */
(function () { const s = document.createElement('style'); s.textContent = '@media (min-width:901px){.topbar{flex-wrap:nowrap!important}.topbar-left{flex:1 1 auto;min-width:0;overflow:hidden}.topbar-left>div:last-child{min-width:0}.topbar-title,.topbar-sub{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.topbar-actions{flex:none!important;flex-wrap:nowrap!important}}'; document.head.appendChild(s); })();
/* RAB keeps its menu groups inside #nav; for ORBIT's layouts the groups must sit directly in the side panel */
(function () { const s = document.createElement('style'); s.textContent = 'html body[data-nl] #nav{display:contents}'; document.head.appendChild(s); })();
(function () { const s = document.createElement('style'); s.textContent = 'html[data-accent=rab] body[data-nl="8"] .nav-group.nl-act>.nav-group-body,html[data-accent=rab] body[data-nl="7"] .nav-group.nl-act>.nav-group-body,html[data-accent=rab] body[data-nl="9"] .nav-group.nl-act>.nav-group-body{background:#232625!important}'; document.head.appendChild(s); })();

/* side panel: drag its right edge to make it wider or narrower (kept in this browser; double-click the edge = default width) */
(function () {
  const K = LS_BASE + '_sbw', MIN = 190, MAX = 480, root = document.documentElement;
  const st = document.createElement('style'); st.textContent = `
.sidebar{position:relative}
.sb-rsz{position:absolute;top:0;right:-4px;width:8px;height:100%;cursor:col-resize;z-index:60;touch-action:none}
.sb-rsz::after{content:"";position:absolute;top:0;bottom:0;left:3px;width:2px;background:transparent;transition:background .15s}
.sb-rsz:hover::after,body.sb-resizing .sb-rsz::after{background:var(--acc-3,#c9a227)}
body.sb-resizing,body.sb-resizing *{cursor:col-resize!important;user-select:none!important}body.sb-resizing .sidebar{transition:none!important}
body.sb-mini .sb-rsz,body[data-nl="7"] .sb-rsz,body[data-nl="9"] .sb-rsz{display:none}
@media (max-width:900px){.sb-rsz{display:none}}`;
  document.head.appendChild(st);
  const set = w => { if (w) root.style.setProperty('--sidebar-w', w + 'px'); else root.style.removeProperty('--sidebar-w'); };
  const saved = +localStorage.getItem(K); if (saved >= MIN && saved <= MAX) set(saved);
  function add() {
    const sb = document.querySelector('.sidebar'); if (!sb || sb.querySelector('.sb-rsz')) return;
    const h = document.createElement('div'); h.className = 'sb-rsz'; h.title = 'Drag to resize the side panel · double-click for the default width'; sb.appendChild(h);
    h.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.preventDefault(); h.setPointerCapture(e.pointerId); document.body.classList.add('sb-resizing'); const x0 = e.clientX, w0 = sb.getBoundingClientRect().width;
      const mv = ev => set(Math.round(Math.max(MIN, Math.min(MAX, w0 + ev.clientX - x0))));
      const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); document.body.classList.remove('sb-resizing'); try { localStorage.setItem(K, Math.round(sb.getBoundingClientRect().width)); } catch (x) { } };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); });
    h.addEventListener('dblclick', () => { set(0); try { localStorage.removeItem(K); } catch (x) { } });
  }
  add(); document.addEventListener('DOMContentLoaded', add);
})();

/* ---------- one gold line: the side-panel header and the top bar end at the same height ---------- */
(function () {
  const st = document.createElement('style');
  st.textContent = '.sidebar-header.bar-sync{box-sizing:border-box;display:flex;flex-direction:column;justify-content:center;padding-top:8px!important;padding-bottom:8px!important}'
    + '.topbar.bar-sync{box-sizing:border-box}';
  document.head.appendChild(st);
  let busy = false;
  function sync() {
    if (busy) return; const sh = document.querySelector('.sidebar-header'), tb = document.querySelector('.topbar'); if (!sh || !tb) return;
    busy = true;
    try {
      sh.classList.add('bar-sync'); tb.classList.add('bar-sync');
      sh.style.height = ''; tb.style.minHeight = '';
      const side = getComputedStyle(sh.closest('.sidebar') || sh).position === 'fixed' && innerWidth < 900;   /* phone drawer: leave it */
      if (!side && sh.offsetParent && tb.offsetParent) {
        const need = Math.max(tb.offsetHeight, sh.scrollHeight);
        sh.style.height = need + 'px'; tb.style.minHeight = need + 'px';
      }
    } finally { setTimeout(() => { busy = false; }, 0); }
  }
  window.syncBars = sync;
  addEventListener('resize', () => requestAnimationFrame(sync));
  addEventListener('load', () => { sync(); setTimeout(sync, 400); setTimeout(sync, 1500); });
  document.addEventListener('DOMContentLoaded', () => {
    sync();
    try { const ro = new ResizeObserver(() => requestAnimationFrame(sync)); ['.topbar-title', '.topbar', '.sidebar-brand'].forEach(s => { const e = document.querySelector(s); if (e) ro.observe(e); }); } catch (e) { }
  });
})();
