// ==UserScript==
// @name         Moodle – Download all files (ZIP)
// @name:it      Moodle – Scarica tutti i file (ZIP)
// @namespace    https://github.com/Melleroni/moodle-download-all
// @version      2.0
// @author       Melleroni
// @license      MIT
// @homepageURL  https://github.com/Melleroni/moodle-download-all
// @updateURL    https://raw.githubusercontent.com/Melleroni/moodle-download-all/main/moodle-download-all.user.js
// @downloadURL  https://raw.githubusercontent.com/Melleroni/moodle-download-all/main/moodle-download-all.user.js
// @description  Adds a "Download all files" button to Moodle course pages and saves every resource (folders included) into a single ZIP file.
// @description:it Aggiunge il pulsante "Scarica tutti i file" alle pagine dei corsi Moodle e salva tutte le risorse (anche le Cartelle) in un unico file ZIP.
// @match        *://*/*
// @grant        none
// @inject-into  auto
// @run-at       document-end
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  // ───────── Settings ─────────
  const DELAY_MS = 400;          // pause between requests (300–500 ms recommended)
  const INCLUDE_FOLDERS = true;  // true = also include files inside Moodle "Folders"
  const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|odt|ods|odp|rtf|txt|csv|zip|rar|7z|tar|gz|png|jpe?g|gif|svg|mp3|m4a|wav|mp4|mov|ipynb|py|java|c|cpp|h|m|r|tex|bib)$/i;
  // ────────────────────────────────

  // Run only on Moodle course pages
  if (!/\/course\/(view|section)\.php/.test(location.pathname)) return;
  if (document.getElementById('mbd-btn')) return;
  console.log('[Moodle DL] Script loaded on', location.href);

  // ---------- Language (Italian if the browser is Italian, otherwise English) ----------
  const IT = (navigator.language || '').toLowerCase().startsWith('it');
  const T = IT ? {
    label: '⬇︎ Scarica tutti i file (ZIP)', none: 'Nessun file trovato',
    confirm: (n) => `Trovati ${n} elementi (file e cartelle). Creare lo ZIP?`,
    progress: (i, n, f) => `Scarico ${i}/${n}… (${f} file)`, empty: 'Nessun file scaricabile',
    zipping: 'Creo lo ZIP…', done: (f, e) => `✓ ZIP pronto: ${f} file` + (e ? ` (${e} errori)` : ''),
    error: 'Errore – vedi la console', folder: 'Cartella', course: 'Corso Moodle',
  } : {
    label: '⬇︎ Download all files (ZIP)', none: 'No files found',
    confirm: (n) => `Found ${n} items (files and folders). Create the ZIP?`,
    progress: (i, n, f) => `Downloading ${i}/${n}… (${f} files)`, empty: 'Nothing to download',
    zipping: 'Building ZIP…', done: (f, e) => `✓ ZIP ready: ${f} files` + (e ? ` (${e} errors)` : ''),
    error: 'Error – see the console', folder: 'Folder', course: 'Moodle course',
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const LABEL = T.label;

  // ---------- 1. Button (fixed top-right, always visible) ----------
  const btn = document.createElement('button');
  btn.id = 'mbd-btn';
  btn.type = 'button';
  btn.textContent = LABEL;
  Object.assign(btn.style, {
    position: 'fixed',
    top: '72px',
    right: '20px',
    zIndex: '2147483647',
    background: '#e8590c',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 18px',
    fontSize: '15px',
    fontWeight: '700',
    cursor: 'pointer',
    boxShadow: '0 2px 10px rgba(0,0,0,.3)',
  });
  document.body.appendChild(btn);
  const setStatus = (t) => { btn.textContent = t; };

  // ---------- 2. Scan the page ----------
  const cleanName = (s) => (s || '').replace(/[\/\\:*?"<>|\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 120);

  function activityName(a) {
    const inst = a.querySelector('.instancename');
    const txt = inst ? inst.childNodes[0]?.textContent : a.textContent;
    return cleanName(txt);
  }

  function collectItems() {
    const root = document.querySelector('#region-main') || document.body;
    const items = new Map();
    root.querySelectorAll('a[href]').forEach((a) => {
      let u;
      try { u = new URL(a.href, location.href); } catch (e) { return; }
      if (u.origin !== location.origin) return;
      const id = u.searchParams.get('id');
      const base = u.origin + u.pathname;
      if (u.pathname.endsWith('/mod/resource/view.php') && id) {
        items.set(base + '?id=' + id, { type: 'resource', url: base + '?id=' + id });
      } else if (INCLUDE_FOLDERS && u.pathname.endsWith('/mod/folder/view.php') && id) {
        if (!items.has(base + '?id=' + id))
          items.set(base + '?id=' + id, { type: 'folder', url: base + '?id=' + id, name: activityName(a) });
      } else if (u.pathname.includes('/pluginfile.php/') || FILE_EXT.test(u.pathname)) {
        items.set(u.href, { type: 'file', url: u.href });
      }
    });
    return [...items.values()];
  }

  function extractFileLinks(html, baseUrl) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const scope = doc.querySelector('#region-main') || doc;
    const out = new Set();
    scope.querySelectorAll('a[href*="/pluginfile.php/"], object[data*="/pluginfile.php/"], iframe[src*="/pluginfile.php/"]')
      .forEach((el) => {
        const raw = el.getAttribute('href') || el.getAttribute('data') || el.getAttribute('src');
        try { out.add(new URL(raw, baseUrl).href); } catch (e) { /* ignore */ }
      });
    return [...out];
  }

  // ---------- 3. Fetch files into memory ----------
  function fileNameFrom(res, url) {
    const cd = res.headers.get('content-disposition') || '';
    let m = cd.match(/filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i);
    if (m) { try { return cleanName(decodeURIComponent(m[1].replace(/"/g, ''))); } catch (e) { /* fall through */ } }
    m = cd.match(/filename\s*=\s*"?([^";]+)"?/i);
    if (m) return cleanName(m[1]);
    const last = new URL(url).pathname.split('/').pop() || 'file';
    try { return cleanName(decodeURIComponent(last)); } catch (e) { return cleanName(last); }
  }

  function withForceDownload(url) {
    const u = new URL(url);
    if (u.pathname.includes('/pluginfile.php/')) u.searchParams.set('forcedownload', '1');
    return u.href;
  }

  async function fetchFile(url) {
    const res = await fetch(withForceDownload(url), { credentials: 'include' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return { name: fileNameFrom(res, res.url), data: new Uint8Array(await res.arrayBuffer()) };
  }

  // ---------- 4. Build the ZIP (no external libraries, stored/uncompressed) ----------
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function makeZip(entries) {
    const enc = new TextEncoder();
    const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const parts = [], central = [];
    let offset = 0;
    for (const e of entries) {
      const name = enc.encode(e.name);
      const crc = crc32(e.data), size = e.data.length;
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, size, true); lh.setUint32(22, size, true); lh.setUint16(26, name.length, true);
      parts.push(lh.buffer, name, e.data);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true); ch.setUint16(12, time, true); ch.setUint16(14, date, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
      central.push(ch.buffer, name);
      offset += 30 + name.length + size;
    }
    const cdSize = central.reduce((s, p) => s + p.byteLength, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }

  function courseName() {
    const h = document.querySelector('.page-header-headings h1, #page-header h1, h1');
    return cleanName(h ? h.textContent : document.title) || T.course;
  }

  // ---------- 5. Main flow ----------
  let running = false;
  btn.addEventListener('click', async () => {
    if (running) return;
    running = true;
    btn.disabled = true;

    try {
      const items = collectItems();
      if (!items.length) { setStatus(T.none); return; }
      if (!confirm(T.confirm(items.length))) { setStatus(LABEL); return; }

      const course = courseName();
      const entries = [];
      const seenUrls = new Set();
      const usedNames = new Set();
      const errors = [];

      const addEntry = (dir, file) => {
        let path = (dir ? dir + '/' : '') + file.name;
        if (usedNames.has(path)) {
          const dot = file.name.lastIndexOf('.');
          const stem = dot > 0 ? file.name.slice(0, dot) : file.name;
          const ext = dot > 0 ? file.name.slice(dot) : '';
          let n = 2;
          while (usedNames.has((dir ? dir + '/' : '') + `${stem} (${n})${ext}`)) n++;
          path = (dir ? dir + '/' : '') + `${stem} (${n})${ext}`;
        }
        usedNames.add(path);
        entries.push({ name: course + '/' + path, data: file.data });
      };

      const grab = async (url, dir) => {
        const key = url.split('?')[0];
        if (seenUrls.has(key)) return;
        seenUrls.add(key);
        try { addEntry(dir, await fetchFile(url)); }
        catch (e) { errors.push(url); console.warn('[Moodle DL] Failed:', url, e); }
        await sleep(DELAY_MS);
      };

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        setStatus(T.progress(i + 1, items.length, entries.length));
        try {
          if (it.type === 'resource') {
            const res = await fetch(it.url + '&redirect=1', { credentials: 'include' });
            if (res.url.includes('/pluginfile.php/')) {
              const key = res.url.split('?')[0];
              if (!seenUrls.has(key)) {
                seenUrls.add(key);
                addEntry('', { name: fileNameFrom(res, res.url), data: new Uint8Array(await res.arrayBuffer()) });
              }
              await sleep(DELAY_MS);
            } else {
              const links = extractFileLinks(await res.text(), res.url);
              await sleep(DELAY_MS);
              if (links[0]) await grab(links[0], '');
            }
          } else if (it.type === 'folder') {
            const res = await fetch(it.url, { credentials: 'include' });
            const links = extractFileLinks(await res.text(), res.url);
            await sleep(DELAY_MS);
            for (const l of links) await grab(l, it.name || T.folder);
          } else {
            await grab(it.url, '');
          }
        } catch (e) {
          errors.push(it.url);
          console.warn('[Moodle DL] Failed:', it.url, e);
        }
      }

      if (!entries.length) { setStatus(T.empty); return; }

      setStatus(T.zipping);
      const blob = makeZip(entries);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = course + '.zip';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000);

      setStatus(T.done(entries.length, errors.length));
    } catch (e) {
      console.error('[Moodle DL]', e);
      setStatus(T.error);
    } finally {
      running = false;
      btn.disabled = false;
      setTimeout(() => setStatus(LABEL), 10000);
    }
  });
})();
