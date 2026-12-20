/* =====================================================================
   17 · LANGUAGES — English, العربية, اردو, हिन्दी, മലയാളം, Filipino
   - 🌐 menu on the top bar and on the sign-in screen. The choice is kept
     per browser (localStorage 'rabsys_lang'); switching reloads the page.
   - The dictionary of the chosen language is js/lang/<code>.js
     (loaded by index.html before this file; English needs none).
   - Arabic and Urdu run right-to-left: <html dir="rtl">, mirrored
     stylesheet css/app.rtl.css, and styles added later by scripts are
     mirrored here.
   - User data is never changed: input values, saved drop-down values,
     AI answers, report/document pages (iframes) and anything marked
     data-notr stay as they are. Printed documents stay in English.
   ===================================================================== */
(function () {
  'use strict';
  var KEY = 'rabsys_lang';   /* per browser */
  var LANGS = [
    { c: 'en', n: 'English' },
    { c: 'ar', n: 'العربية', rtl: 1 },
    { c: 'ur', n: 'اردو', rtl: 1 },
    { c: 'hi', n: 'हिन्दी' },
    { c: 'ml', n: 'മലയാളം' },
    { c: 'tl', n: 'Filipino' }
  ];
  function getLang() { var l = 'en'; try { l = localStorage.getItem(KEY) || 'en'; } catch (e) {} return LANGS.some(function (x) { return x.c === l; }) ? l : 'en'; }
  var LANG = getLang(), CUR = LANGS.filter(function (x) { return x.c === LANG; })[0];
  var D = (LANG !== 'en' && window.RAB_DICT) || null;
  var ON = !!D, RTL = !!CUR.rtl;
  window.RAB_LANG = ON ? LANG : 'en';
  window.RAB_LANGS = LANGS;
  window.setRabLang = function (l) { try { localStorage.setItem(KEY, l); } catch (e) {} location.reload(); };

  /* ---------- the 🌐 language menu (top bar + sign-in screen) ---------- */
  function menu(anchor, up) {
    var old = document.getElementById('langMenu'); if (old) { old.remove(); return; }
    var m = document.createElement('div'); m.id = 'langMenu'; m.setAttribute('data-notr', '');
    m.innerHTML = LANGS.map(function (x) { return '<button type="button" data-l="' + x.c + '"' + (x.c === window.RAB_LANG ? ' class="on"' : '') + ' dir="' + (x.rtl ? 'rtl' : 'ltr') + '">' + x.n + '</button>'; }).join('');
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect(), w = m.offsetWidth, x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
    m.style.left = x + 'px'; m.style.top = (r.bottom + 6) + 'px';
    m.onclick = function (ev) { var b = ev.target.closest('[data-l]'); if (b) window.setRabLang(b.getAttribute('data-l')); };
    setTimeout(function () { document.addEventListener('click', function off(ev) { if (!m.contains(ev.target) && ev.target !== anchor) { m.remove(); document.removeEventListener('click', off, true); } }, true); }, 0);
  }
  function addButtons() {
    var short = { en: 'EN', ar: 'ع', ur: 'اُ', hi: 'हि', ml: 'മ', tl: 'FIL' }[window.RAB_LANG] || 'EN';
    if (!document.getElementById('langBtn')) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'icon-btn lang-btn'; b.id = 'langBtn'; b.title = 'Language · اللغة'; b.setAttribute('data-notr', '');
      b.textContent = '🌐 ' + short;
      b.onclick = function () { menu(b); };
      var t = document.getElementById('themeBtn');
      if (t && t.parentNode) t.parentNode.insertBefore(b, t);
    }
    if (!document.getElementById('langBtnLogin')) {
      var card = document.querySelector('#loginScreen .login-card');
      if (card) {
        var c = document.createElement('button');
        c.type = 'button'; c.id = 'langBtnLogin'; c.className = 'lang-login'; c.setAttribute('data-notr', '');
        c.textContent = '🌐 ' + CUR.n; c.title = 'Language · اللغة';
        c.onclick = function () { menu(c); };
        card.appendChild(c);
      }
    }
  }
  var css = '.lang-btn{font-weight:800;min-width:36px;white-space:nowrap}'
    + '.login-card{position:relative}'
    + '.lang-login{position:absolute;top:12px;inset-inline-end:12px;border:1px solid rgba(201,162,39,.6);background:transparent;color:inherit;border-radius:14px;padding:3px 12px;font-size:12.5px;cursor:pointer;font-weight:700}'
    + '.lang-login:hover{background:rgba(201,162,39,.15)}'
    + '#langMenu{position:fixed;z-index:2147483600;background:var(--card,#fff);color:var(--text,#0f172a);border:1px solid rgba(201,162,39,.7);border-radius:12px;box-shadow:0 16px 40px -12px rgba(0,0,0,.45);padding:6px;display:flex;flex-direction:column;min-width:170px}'
    + '#langMenu button{background:transparent;border:0;color:inherit;text-align:start;padding:8px 12px;border-radius:8px;font-size:14px;cursor:pointer;font-family:"Segoe UI","Nirmala UI","Noto Sans",Tahoma,Arial,sans-serif}'
    + '#langMenu button:hover{background:rgba(201,162,39,.15)}#langMenu button.on{background:#0f3a22;color:#fff;font-weight:700}';
  var st0 = document.createElement('style'); st0.setAttribute('data-rtl-done', '1'); st0.textContent = css; document.head.appendChild(st0);

  if (!ON) { document.addEventListener('DOMContentLoaded', addButtons); if (document.readyState !== 'loading') addButtons(); return; }

  var root = document.documentElement;
  root.setAttribute('lang', LANG); if (RTL) root.setAttribute('dir', 'rtl');
  var fonts = { hi: '"Nirmala UI","Noto Sans Devanagari",', ml: '"Nirmala UI","Noto Sans Malayalam",', ur: '"Segoe UI","Noto Naskh Arabic",', ar: '"Segoe UI","Noto Kufi Arabic","Noto Sans Arabic",' }[LANG];
  if (fonts) { var stf = document.createElement('style'); stf.setAttribute('data-rtl-done', '1'); stf.textContent = 'html[lang=' + LANG + '] body{font-family:' + fonts + '"Segoe UI",Tahoma,Arial,sans-serif}html[lang=' + LANG + '] input,html[lang=' + LANG + '] textarea,html[lang=' + LANG + '] select,html[lang=' + LANG + '] button{font-family:inherit}'; document.head.appendChild(stf); }

  /* ---------- right-to-left (Arabic, Urdu) ---------- */
  if (RTL) {
  var st1 = document.createElement('style'); st1.setAttribute('data-rtl-done', '1');
  st1.textContent = ''
    /* numbers, codes, e-mails and links read left-to-right inside the Arabic page */
    + 'html[dir=rtl] input[type=number],html[dir=rtl] input[type=email],html[dir=rtl] input[type=url],html[dir=rtl] input[type=tel],html[dir=rtl] input[type=date],html[dir=rtl] input[type=datetime-local]{direction:ltr;text-align:right}'
    + 'html[dir=rtl] td.num,html[dir=rtl] .num{direction:ltr;unicode-bidi:plaintext}'
    + 'html[dir=rtl] .ai-msg,html[dir=rtl] [data-notr]{unicode-bidi:plaintext}'
    + 'html[dir=rtl] .kpi::before{left:auto;right:0}'
    + 'html[dir=rtl] .sidebar .nav-item.active{box-shadow:inset -3px 0 0 var(--rab-gold,#c9a227)!important}'
    + 'html[dir=rtl] #phPanel .ph-x{z-index:3}'
    + 'html[dir=rtl] .sb-rsz{left:-3px!important;right:auto!important;cursor:ew-resize}';
  document.head.appendChild(st1);
  }

  /* ---------- mirror styles that scripts add later ---------- */
  function flipCss(s) {
    return s.replace(/\{([^{}]*)\}/g, function (m, body) {
      var b = body.replace(/\b(left|right)\b/g, function (w) { return w === 'left' ? 'right' : 'left'; })
        .replace(/\b(ltr|rtl)\b/g, function (w) { return w === 'ltr' ? 'rtl' : 'ltr'; })
        /* padding / margin with four values: top right bottom left → swap right and left */
        .replace(/\b(padding|margin)\s*:\s*([^;{}!]+?)(\s*!important)?\s*(?=[;}]|$)/g, function (m, prop, val, imp) {
          var a = val.trim().split(/\s+/); if (a.length !== 4) return m;
          return prop + ':' + [a[0], a[3], a[2], a[1]].join(' ') + (imp || ''); })
        /* slide-in panels: translateX(105%) hides a panel off the right edge — mirrored it must go off the left edge */
        .replace(/translateX\(\s*(-?)([^)]+)\)/g, function (m, neg, val) { return /^0(px|%)?\s*$/.test(val) ? m : 'translateX(' + (neg ? '' : '-') + val + ')'; });
      return '{' + b + '}';
    });
  }
  function fixStyle(el) {
    if (!RTL || !el || el.tagName !== 'STYLE' || el.hasAttribute('data-rtl-done')) return;
    el.setAttribute('data-rtl-done', '1');
    var t = el.textContent; if (!/left|right/.test(t)) return;
    el.textContent = flipCss(t);
  }

  /* ---------- dictionary ---------- */
  var LOW = {}; Object.keys(D).forEach(function (k) { LOW[k.toLowerCase()] = D[k]; });
  var ARROW = { '←': '→', '→': '←', '◀': '▶', '▶': '◀', '‹': '›', '›': '‹', '«': '»', '»': '«', '⇐': '⇒', '⇒': '⇐' };
  function flipArrows(s) { if (!RTL) return s; return s.replace(/[←→◀▶‹›«»⇐⇒]/g, function (c) { return ARROW[c]; }); }
  var HAS_LETTER = /[A-Za-z]/;
  /* lead = emoji / symbols / spaces, core = the words, tail = ' *' ':' '…' etc. */
  var RX = /^([^A-Za-z(]*?)([A-Za-z(][\s\S]*?)([\s*:：…\.!?]*)$/;
  function tr1(s) {
    if (!s || !HAS_LETTER.test(s)) {
      if (s && /^\s*[←→◀▶‹›«»]\s*$/.test(s)) return flipArrows(s);
      return null;
    }
    var hit = D[s.trim()];
    if (hit) { var m0 = /^(\s*)[\s\S]*?(\s*)$/.exec(s); return m0[1] + hit + m0[2]; }
    var m = RX.exec(s); if (!m) return null;
    var core = m[2], tail = m[3], out = D[core] || LOW[core.toLowerCase()];
    if (!out && tail && D[core + tail.trim()]) { out = D[core + tail.trim()]; tail = /\s$/.test(tail) ? ' ' : ''; }
    if (!out) {
      /* "Label (something)" — translate the label part only */
      var p = /^(.+?)(\s*\([^()]*\))$/.exec(core);
      if (p && D[p[1]]) out = D[p[1]] + p[2];
    }
    if (!out) return null;
    return flipArrows(m[1]) + out + tail;
  }
  /* texts with a number or name inside */
  /* texts with a number or name inside — wording from the language file (RAB_PATT), {1} {2} = the values */
  var PT = window.RAB_PATT || {};
  function fill(t, m) { return t.replace(/\{(\d)\}/g, function (x, i) { return m[+i]; }); }
  var PAT = [
    [/^Good morning, (.+)$/, 'morning'], [/^Good (?:afternoon|evening), (.+)$/, 'evening'],
    [/^RAB · version (.+)$/, 'version'], [/^([\d,]+) (?:records?|rec\.)$/, 'records'],
    [/^([\d,]+) invoices?$/, 'invoices'], [/^([\d,]+) documents?$/, 'documents'], [/^([\d,]+) buyers?$/, 'buyers'],
    [/^open ([\d,.\-]+)$/, 'open'], [/^([\d.]+)% margin$/, 'margin'], [/^oldest (\d+) d$/, 'oldest'],
    [/^New :- (\d+)$/, 'newN'], [/^Open :- (\d+)$/, 'openN'], [/^Processing :- (\d+)$/, 'procN'],
    [/^Record (\d+) of (\d+)$/, 'recOf'], [/^created (.+)$/, 'created'], [/^Posted (.+) by (.+)$/, 'postedBy']
  ].filter(function (p) { return PT[p[1]]; }).map(function (p) { var t = PT[p[1]]; return [p[0], function (m) { return fill(t, m); }]; });

  function tr(s) {
    var r = tr1(s); if (r != null) return r;
    if (!s || !HAS_LETTER.test(s) || s.length > 300) return null;
    var lead = /^\s*/.exec(s)[0], trail = /\s*$/.exec(s)[0], t = s.trim();
    for (var i = 0; i < PAT.length; i++) { var pm = PAT[i][0].exec(t); if (pm) return lead + PAT[i][1](pm) + trail; }
    /* "Label · value", "Label: value", "A | B" — translate the pieces that are known */
    var parts = t.split(/( · | — | \| |: )/); if (parts.length < 3) return null;
    var hit = 0;
    for (var j = 0; j < parts.length; j += 2) {
      var q = parts[j], x = tr1(q);
      if (x == null) for (var k = 0; k < PAT.length; k++) { var qm = PAT[k][0].exec(q.trim()); if (qm) { x = PAT[k][1](qm); break; } }
      if (x != null) { parts[j] = x; hit++; }
    }
    return hit ? lead + parts.join('') + trail : null;
  }
  window.rabT = function (s) { return tr(s) || s; };

  var SKIP_TAG = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, IFRAME: 1, CODE: 1, PRE: 1, NOSCRIPT: 1, SVG: 1, svg: 1 };
  var SKIP_SEL = '[data-notr],.ai-msg,.ai-ans,[contenteditable=""],[contenteditable=true],.CodeMirror';
  function skipEl(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentNode) {
      if (SKIP_TAG[e.tagName]) return true;
      if (e.__notr) return true;
    }
    return !!(el.closest && el.closest(SKIP_SEL));
  }
  function doText(n) {
    var v = n.nodeValue; if (!v || v.length > 400) return;
    var p = n.parentNode; if (!p || skipEl(p)) return;
    var t = tr(v); if (t == null || t === v) return;
    /* a drop-down option without value= uses its text as the value: keep the English value for saving */
    if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.value);
    n.nodeValue = t;
  }
  var ATTRS = ['placeholder', 'title', 'aria-label', 'data-tip'];
  function doAttrs(el) {
    if (el.closest && el.closest(SKIP_SEL)) return;
    for (var i = 0; i < ATTRS.length; i++) {
      var a = el.getAttribute(ATTRS[i]); if (!a) continue;
      var t = tr(a); if (t != null && t !== a) el.setAttribute(ATTRS[i], t);
    }
    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) {
      var tv = tr(el.value); if (tv != null && tv !== el.value) el.value = tv;
    }
  }
  function walk(rootEl) {
    if (!rootEl) return;
    if (rootEl.nodeType === 3) { doText(rootEl); return; }
    if (rootEl.nodeType !== 1) return;
    if (rootEl.tagName === 'STYLE') { fixStyle(rootEl); return; }
    if (SKIP_TAG[rootEl.tagName]) return;
    doAttrs(rootEl);
    var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) doText(n);
      else if (n.tagName === 'STYLE') fixStyle(n);
      else doAttrs(n);
    }
  }
  var busy = false;
  var mo = new MutationObserver(function (ms) {
    if (busy) return; busy = true;
    try {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]); }
        else if (m.type === 'characterData') doText(m.target);
        else if (m.type === 'attributes') doAttrs(m.target);
      }
    } finally { mo.takeRecords(); busy = false; }
  });
  [].forEach.call(document.querySelectorAll('style'), fixStyle);
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  /* page title in the browser tab */
  var tt = tr(document.title); if (tt) document.title = tt;

  function start() { addButtons(); walk(document.body); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.addEventListener('load', function () { walk(document.body); });
})();
