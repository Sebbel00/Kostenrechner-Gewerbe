// UI-Helfer: Formatierung, Icons, Modals, Formulare
import { num } from './calc.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fEur = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const fNum = (d) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: d, minimumFractionDigits: d });
export const eur = (n) => fEur.format(num(n));
export const g = (n) => fNum(0).format(num(n)) + ' g';
export const kg = (gramm) => fNum(2).format(num(gramm) / 1000) + ' kg';
export const dec = (n, d = 2) => fNum(d).format(num(n));
export const pct = (n) => fNum(0).format(num(n)) + ' %';
export const dateDE = (iso) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
export const today = () => new Date().toISOString().slice(0, 10);

const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  spool: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
  pin: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M8 18h2M12 18h4"/>',
  book: '<path d="M4 4h11a3 3 0 0 1 3 3v13H7a3 3 0 0 1-3-3z"/><path d="M4 17a3 3 0 0 1 3-3h11"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  scale: '<path d="M12 3v18M5 21h14M6 7h12M6 7l-3 7a3 3 0 0 0 6 0zM18 7l-3 7a3 3 0 0 0 6 0z"/>',
  minus: '<path d="M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  printer: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  down: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>',
  up: '<path d="M12 20V8M6 14l6-6 6 6M4 4h16"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.5 12h12l2-8H6"/>',
  alert: '<path d="M12 3 2 21h20z"/><path d="M12 10v5M12 18v0"/>',
  sort: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
};
export const icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

/* ---------- Toast ---------- */
export function toast(msg, type = 'ok') {
  const t = document.createElement('div');
  t.className = 'toast ' + type; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
}

/* ---------- Modal ---------- */
export function openModal(html, { wide = false, onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog">${html}</div>`;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
  const onKey = (e) => e.key === 'Escape' && close();
  wrap.addEventListener('mousedown', (e) => e.target === wrap && close());
  document.addEventListener('keydown', onKey);
  document.body.appendChild(wrap);
  $$('[data-close]', wrap).forEach((b) => b.addEventListener('click', close));
  const first = $('input:not([type=hidden]):not([type=file]),select,textarea', wrap);
  first && setTimeout(() => first.focus(), 30);
  return { el: wrap, close };
}

export async function confirmDialog(text, okLabel = 'Löschen') {
  return new Promise((res) => {
    const m = openModal(`<div class="modal-body"><p>${esc(text)}</p></div>
      <div class="modal-foot"><button class="btn ghost" data-close>Abbrechen</button><button class="btn danger" data-ok>${esc(okLabel)}</button></div>`,
    { onClose: () => res(false) });
    $('[data-ok]', m.el).onclick = () => { res(true); m.el.remove(); };
  });
}

/* ---------- Formulare ----------
 field: { key, label, type: text|num|date|color|textarea|select|checkbox|image, options:[{value,label}], list:[..], suffix, half, help, placeholder } */
function fieldHtml(f, v) {
  const id = 'f_' + f.key;
  let val = v ?? f.default ?? '';
  if (f.type === 'num' && typeof val === 'number') val = String(val).replace('.', ',');
  const list = f.list ? `list="${id}_l"` : '';
  const dl = f.list ? `<datalist id="${id}_l">${f.list.map((o) => `<option value="${esc(o)}">`).join('')}</datalist>` : '';
  let input;
  switch (f.type) {
    case 'textarea': input = `<textarea id="${id}" name="${f.key}" rows="${f.rows || 3}" placeholder="${esc(f.placeholder || '')}">${esc(val)}</textarea>`; break;
    case 'select': {
      const opt = (o) => `<option value="${esc(o.value)}" ${String(o.value) === String(val) ? 'selected' : ''}>${esc(o.label)}</option>`;
      const groups = []; (f.options || []).forEach((o) => { const gname = o.group || ''; let gr = groups.find((x) => x.n === gname); if (!gr) groups.push((gr = { n: gname, o: [] })); gr.o.push(o); });
      input = `<select id="${id}" name="${f.key}">${groups.map((gr) => (gr.n ? `<optgroup label="${esc(gr.n)}">${gr.o.map(opt).join('')}</optgroup>` : gr.o.map(opt).join(''))).join('')}</select>`; break;
    }
    case 'checkbox': return `<label class="check ${f.half ? 'half' : ''}"><input type="checkbox" name="${f.key}" ${val ? 'checked' : ''}> <span>${esc(f.label)}</span>${f.help ? `<small>${esc(f.help)}</small>` : ''}</label>`;
    case 'image': input = `<div class="img-field">
        <div class="img-prev">${val ? `<img src="${esc(val)}" alt="">` : '<span>kein Bild</span>'}</div>
        <div class="img-ctrl"><input type="hidden" name="${f.key}" value="${esc(val)}">
        <label class="btn ghost sm">Bild wählen<input type="file" accept="image/*" hidden data-imgfile></label>
        <input type="text" placeholder="…oder Bild-URL einfügen" data-imgurl value="${val && !String(val).startsWith('data:') ? esc(val) : ''}">
        <button type="button" class="btn ghost sm" data-imgclear>Entfernen</button></div></div>`; break;
    case 'color': input = `<div class="color-field"><input type="color" id="${id}" name="${f.key}" value="${esc(val || '#888888')}"><span>${esc(val || '')}</span></div>`; break;
    default: {
      const t = f.type === 'num' ? 'text" inputmode="decimal' : f.type || 'text';
      input = `<div class="inp ${f.suffix ? 'has-suf' : ''}"><input id="${id}" name="${f.key}" type="${t}" value="${esc(val)}" ${list} placeholder="${esc(f.placeholder || '')}" autocomplete="off">${f.suffix ? `<span class="suf">${esc(f.suffix)}</span>` : ''}</div>${dl}`;
    }
  }
  return `<label class="field ${f.half ? 'half' : ''} ${f.third ? 'third' : ''}"><span>${esc(f.label)}</span>${input}${f.help ? `<small>${esc(f.help)}</small>` : ''}</label>`;
}

export function formHtml(fields, values = {}) {
  return `<div class="form-grid">${fields.map((f) => (f.section ? `<h4 class="form-sec">${esc(f.section)}</h4>` : fieldHtml(f, values[f.key]))).join('')}</div>`;
}

export function readForm(root, fields) {
  const out = {};
  fields.forEach((f) => {
    if (!f.key) return;
    const el = root.querySelector(`[name="${f.key}"]`);
    if (!el) return;
    if (f.type === 'checkbox') out[f.key] = el.checked;
    else if (f.type === 'num') out[f.key] = el.value.trim() === '' ? '' : num(el.value);
    else out[f.key] = el.value.trim();
  });
  return out;
}

export function bindFormExtras(root) {
  $$('.img-field', root).forEach((box) => {
    const hidden = $('input[type=hidden]', box), prev = $('.img-prev', box);
    const set = (v) => { hidden.value = v; prev.innerHTML = v ? `<img src="${esc(v)}" alt="">` : '<span>kein Bild</span>'; hidden.dispatchEvent(new Event('input', { bubbles: true })); };
    $('[data-imgfile]', box).addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      set(await resizeImage(file, 480));
      $('[data-imgurl]', box).value = '';
    });
    $('[data-imgurl]', box).addEventListener('input', (e) => set(e.target.value.trim()));
    $('[data-imgclear]', box).addEventListener('click', () => { set(''); $('[data-imgurl]', box).value = ''; });
  });
  $$('.color-field input', root).forEach((c) => c.addEventListener('input', () => (c.nextElementSibling.textContent = c.value)));
}

/** Bild verkleinern → JPEG-DataURL (~20–40 KB), passt direkt in Firestore, kein Storage nötig */
export function resizeImage(file, max = 480) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.8)); URL.revokeObjectURL(img.src);
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(file);
  });
}

export function formModal({ title, fields, values = {}, submitLabel = 'Speichern', onSubmit, onDelete, extraButtons = '', wide = false, intro = '' }) {
  const m = openModal(`
    <form class="modal-form" novalidate>
      <div class="modal-head"><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-close>${icon('x')}</button></div>
      <div class="modal-body">${intro}${formHtml(fields, values)}</div>
      <div class="modal-foot">
        ${onDelete ? `<button type="button" class="btn ghost danger-text" data-del>${icon('trash')} Löschen</button>` : ''}
        ${extraButtons}<span class="grow"></span>
        <button type="button" class="btn ghost" data-close>Abbrechen</button>
        <button type="submit" class="btn primary">${esc(submitLabel)}</button>
      </div>
    </form>`, { wide });
  const form = $('form', m.el);
  bindFormExtras(form);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { const r = await onSubmit(readForm(form, fields), form); if (r !== false) m.close(); }
    catch (err) { console.error(err); toast('Fehler: ' + err.message, 'err'); }
  });
  if (onDelete) $('[data-del]', form).onclick = async () => { if (await confirmDialog('Wirklich löschen?')) { await onDelete(); m.close(); } };
  return { ...m, form };
}

/* ---------- CSV ---------- */
export function parseCSV(text) {
  const firstLine = text.split(/\r?\n/)[0] || '';
  const sep = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (!head) return [];
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

export function toCSV(rows, cols) {
  const e = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [cols.map((c) => e(c.label)).join(';'), ...rows.map((r) => cols.map((c) => e(c.get(r))).join(';'))].join('\r\n');
}

export function download(name, content, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
