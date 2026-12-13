/* =====================================================================
   🔐 SECURE CONNECTION FILE (.orbitcfg) — same as NFPC ORBIT (js/90-secure-connection.js)
   The Tenant ID, Client ID and SharePoint site are not typed by users. The administrator makes an encrypted
   file with ORBIT's connection maker (orbit_connection_maker.html: AES-256-GCM, key from the password with
   PBKDF2-SHA256, 250 000 rounds) and gives users the file + its password. On first start RAB shows
   "Connect to your workspace"; the file is opened in this browser (nothing is uploaded), the values are
   saved in RAB's own connection slot, and the sign-in screen opens.
   Accepted: files made for app "ORBIT" (the maker's default) or "RAB".
   ===================================================================== */
(function () {
  'use strict';
  const PEPPER = 'ORBIT|connection|v1|nfpc', MAGIC = 'ORBITCFG1', ITER = 250000, SKIP = 'rab_cfg_skip';
  const Q = s => document.querySelector(s), b64d = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, SITE = /^https:\/\/[a-z0-9-]+\.sharepoint\.(com|us|cn|de)\/(sites|teams)\/[^\s?#]+$/i;
  let fails = 0, lockUntil = 0;

  async function decrypt(text, pass) {
    const t = String(text || '').trim(); if (t.slice(0, MAGIC.length) !== MAGIC) throw new Error('This is not a connection file (.orbitcfg).');
    let o; try { o = JSON.parse(atob(t.slice(MAGIC.length).trim())); } catch (e) { throw new Error('The file is damaged.'); }
    if (!window.crypto || !crypto.subtle) throw new Error('This browser cannot open encrypted files here — open RAB from its https:// address.');
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass + PEPPER), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64d(o.s), iterations: o.n || ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let plain; try { plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(o.i) }, key, b64d(o.c)); } catch (e) { throw new Error('Wrong password, or the file was changed.'); }
    return JSON.parse(new TextDecoder().decode(plain));
  }
  function apply(c) {
    if (!c || !/^(ORBIT|RAB)$/i.test(String(c.app || ''))) throw new Error('The file is not a connection file for RAB / ORBIT.');
    const ten = String(c.tenantId || '').trim(), cli = String(c.clientId || '').trim(), site = String(c.siteUrl || '').trim().replace(/\/+$/, '');
    if (!GUID.test(ten)) throw new Error('The Tenant ID in the file is not valid.'); if (!GUID.test(cli)) throw new Error('The Client ID in the file is not valid.'); if (!SITE.test(site)) throw new Error('The SharePoint site address in the file is not valid.');
    saveCfg({ tenantId: ten, clientId: cli, siteUrl: site, mode: 'sp' });
    const gl = scGet(SC_KEY.global); scSet(SC_KEY.global, { ...gl, siteUrl: site, accessToken: '', updatedAt: Date.now(), updatedBy: 'connection file' });
    try { sessionStorage.removeItem(SKIP); } catch (e) { }
    return site;
  }
  async function importFile(file, pass, say) {
    if (Date.now() < lockUntil) throw new Error('Too many wrong attempts — wait ' + Math.ceil((lockUntil - Date.now()) / 1000) + ' s.');
    if (!file) throw new Error('Choose the connection file first.'); if (!pass) throw new Error('Enter the file password.');
    try { say('Checking the file…'); const site = apply(await decrypt(await file.text(), pass)); fails = 0; return site; }
    catch (e) { if (/password/i.test(e.message) && ++fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; } throw e; }
  }
  /* the connection RAB 1.2.0–1.2.7 kept in the slot shared with NFPC (offered once, admin's choice) */
  const old = () => { const m = scGet(SC_LS_OLD + '_ms_cfg'), g = scGet(SC_LS_OLD + '_global'); return m.tenantId && m.clientId ? { tenantId: m.tenantId, clientId: m.clientId, siteUrl: g.siteUrl || m.siteUrl || '' } : null; };

  const CSS = `#cfgGate{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 90% at 50% 35%,#14402a 0%,#0d1f15 55%,#090e0b 100%);font-family:'Segoe UI',system-ui,Arial,sans-serif}
#cfgGate .cg{background:#fff;color:#1f2321;border-radius:18px;padding:28px 30px;width:min(460px,92vw);box-shadow:0 24px 70px rgba(0,0,0,.5);display:flex;flex-direction:column;gap:12px;border-top:5px solid #c9a227}
#cfgGate .cgl{display:flex;align-items:center;gap:12px}#cfgGate .cgl img{width:46px;height:46px;object-fit:contain}#cfgGate h2{margin:0;font-size:20px;color:#0b4d27}
#cfgGate p{margin:0;font-size:13px;color:#475569;line-height:1.5}#cfgGate input[type=password]{padding:11px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px}#cfgGate input[type=password]:focus{outline:2px solid #0e7a3a;border-color:#0e7a3a}
#cfgGate .cgf{border:2px dashed #94a3b8;border-radius:12px;padding:18px;text-align:center;cursor:pointer;font-size:13px;color:#334155}#cfgGate .cgf:hover{border-color:#0e7a3a}#cfgGate .cgf.on{border-color:#0e7a3a;background:#ecf7f0;color:#0b4d27;font-weight:600}
#cfgGate button{padding:12px;border:0;border-radius:10px;background:linear-gradient(120deg,#0b4d27,#0e7a3a);color:#fff;font-weight:700;font-size:14px;cursor:pointer}#cfgGate button:disabled{opacity:.6}
#cfgGate button.alt{background:#eef2ef;color:#1f2321;font-weight:600}#cfgGate a{text-align:center;font-size:12.5px;color:#0b4d27}
#cfgGate .cgs{font-size:12.5px;min-height:18px}#cfgGate .cgs.error{color:#b91c1c}#cfgGate .cgs.ok{color:#15803d}#cfgGate .cgo{font-size:12px;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:9px 11px;color:#713f12}`;
  function gate(onDone, closable) {
    if (Q('#cfgGate')) return; if (!Q('#cfgCss')) { const s = document.createElement('style'); s.id = 'cfgCss'; s.textContent = CSS; document.head.appendChild(s); }
    const o = old(), logo = (window.LOGO_FILES && LOGO_FILES.icon) || 'img/rab-icon.png';
    const g = document.createElement('div'); g.id = 'cfgGate';
    g.innerHTML = `<div class="cg"><div class="cgl"><img src="${logo}" alt=""><h2>🔐 Connect to your workspace</h2></div>
      <p>Select the encrypted connection file <b>(.orbitcfg)</b> your administrator gave you and enter its password. The file is opened in this browser only. The sign-in screen opens after the connection details are loaded.</p>
      <label class="cgf" id="cgDrop"><input type="file" id="cgFile" accept=".orbitcfg,.txt" hidden><span id="cgName">Click to choose the file, or drop it here</span></label>
      <input type="password" id="cgPass" placeholder="File password" autocomplete="off"><button id="cgGo" type="button">Import &amp; continue</button>
      ${o ? `<div class="cgo">This browser has a connection saved on this web address by NFPC ORBIT or an earlier RAB version — site <b>${esc(o.siteUrl || '—')}</b>. Only if this is RAB's site: <a href="#" id="cgOld">use it for RAB</a></div>` : ''}
      ${closable ? '<button id="cgX" type="button" class="alt">Cancel</button>' : '<a href="#" id="cgMan">Administrator: enter the connection manually in Settings · or try RAB with demo data</a>'}
      <div class="cgs" id="cgSt"></div></div>`;
    document.body.appendChild(g);
    const st = (m, k) => { const e = Q('#cgSt'); e.className = 'cgs ' + (k || ''); e.textContent = m; }, fi = Q('#cgFile'); let file = null;
    const pick = f => { file = f; Q('#cgName').textContent = f ? '📄 ' + f.name : 'Click to choose the file, or drop it here'; Q('#cgDrop').classList.toggle('on', !!f); if (f) Q('#cgPass').focus(); };
    fi.addEventListener('change', () => pick(fi.files[0]));
    const dr = Q('#cgDrop'); dr.addEventListener('dragover', e => e.preventDefault()); dr.addEventListener('drop', e => { e.preventDefault(); pick(e.dataTransfer.files[0]); });
    const done = msg => { st(msg, 'ok'); try { Activity.add('🔐', msg); } catch (e) { } setTimeout(() => { if (onDone) { g.remove(); onDone(); } else location.reload(); }, 700); };
    const go = async () => { const b = Q('#cgGo'); b.disabled = true; try { const site = await importFile(file, Q('#cgPass').value, m => st(m)); Q('#cgPass').value = ''; done('✅ Connection loaded — ' + site); } catch (e) { st('✘ ' + e.message, 'error'); } finally { b.disabled = false; } };
    Q('#cgGo').addEventListener('click', go); Q('#cgPass').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const ol = Q('#cgOld'); if (ol) ol.addEventListener('click', e => { e.preventDefault(); try { apply({ app: 'RAB', ...o }); done('✅ Connection of the earlier RAB version is now RAB\'s own.'); } catch (x) { st('✘ ' + x.message, 'error'); } });
    const mn = Q('#cgMan'); if (mn) mn.addEventListener('click', e => { e.preventDefault(); try { sessionStorage.setItem(SKIP, '1'); } catch (x) { } g.remove(); const u = Q('#loginUser'); if (u) u.focus(); });
    const x = Q('#cgX'); if (x) x.addEventListener('click', () => g.remove());
    setTimeout(() => { const p = Q('#cgPass'); if (p && file) p.focus(); }, 50);
  }
  const configured = () => { const c = cfg(); return !!(c.tenantId && c.clientId && c.siteUrl); };
  function boot() {
    try { if (!configured() && !(window.Auth && Auth.user) && !sessionStorage.getItem(SKIP)) gate(); } catch (e) { console.warn(e); }
  }
  /* Settings → 🔐 Import connection file (admin) */
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('#sCfgImp'); if (!b) return; e.preventDefault(); if (!Auth.isAdmin()) return toast('Only an administrator can change the connection.', 'warn'); gate(() => { toast('✅ Connection imported from the encrypted file — reloading…', 'success'); setTimeout(() => location.reload(), 900); }, true); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 60)); else setTimeout(boot, 60);
  window.rabConnGate = gate;
})();
