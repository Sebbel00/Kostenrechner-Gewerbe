import { state, initStore } from './db.js';
import * as C from './calc.js';
import { SEED_MATERIALIEN, SEED_STANDORTE } from './seed.js';
import { $, $$, esc, eur, g, kg, dec, pct, dateDE, today, icon, toast, openModal, confirmDialog, formModal, formHtml, readForm, bindFormExtras, parseCSV, toCSV, download } from './ui.js';

let store;
const UIKEY = 'ft3-ui';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(UIKEY)) || {}; } catch { saved = {}; }
const ui = {
  fil: { q: '', material: '', standort: '', marke: '', farbe: '', spule: '', leer: false, sort: 'rest', ...(saved.fil || {}) },
  kasse: { jahr: String(new Date().getFullYear()), q: '', typ: '', sort: 'asc', ...(saved.kasse || {}) },
  mat: { filter: 'alle', sort: 'name', dir: 1, ...(saved.mat || {}) },
  alleMats: false,
  r: null,
};
const saveUI = () => { try { localStorage.setItem(UIKEY, JSON.stringify({ fil: { ...ui.fil, q: '' }, kasse: { ...ui.kasse, q: '' }, mat: ui.mat })); } catch {} };

/* ================= Helfer ================= */
const S = () => state.settings;
const matById = (id) => state.materialien.find((m) => m.id === id);
const locById = (id) => state.standorte.find((l) => l.id === id);
const filById = (id) => state.filamente.find((f) => f.id === id);
const fLabel = (f) => [f.marke, f.farbe].filter(Boolean).join(', ') || 'Ohne Namen';
const matPrice = (m) => C.materialPricePerKg(m, state.filamente);
const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
const marken = () => uniq(state.filamente.map((f) => f.marke).concat(['Bambu Lab', 'eSun', 'Overture', 'Sunlu', 'Elegoo', 'Polymaker']));
const farben = () => uniq(state.filamente.map((f) => f.farbe));
const isActive = (f) => C.num(f.gewicht) > 0 && locById(f.standortId)?.typ !== 'einkauf';
const restPct = (f) => Math.max(0, Math.min(100, (C.num(f.gewicht) / (C.num(f.netto, 1000) || 1000)) * 100));
const ownedMatIds = () => new Set(state.filamente.filter(isActive).map((f) => f.materialId));
/** Favoriten + Materialien, von denen eine Spule im Bestand ist */
const relevantMats = (alsoId = '') => { const o = ownedMatIds(); return state.materialien.filter((m) => m.favorit || o.has(m.id) || m.id === alsoId); };
const matGroup = (m, owned) => (m.favorit ? '★ Favoriten' : owned.has(m.id) ? 'Im Bestand' : 'Weitere Materialien');
const GROUP_ORDER = ['★ Favoriten', 'Im Bestand', 'Weitere Materialien'];
const matOptions = (empty = '– Material wählen –') => {
  const owned = ownedMatIds();
  const list = state.materialien.map((m) => ({ value: m.id, label: m.name, group: matGroup(m, owned) }))
    .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) || a.label.localeCompare(b.label, 'de'));
  return [{ value: '', label: empty }, ...list];
};
const locOptions = (empty = '– kein Standort –') => [{ value: '', label: empty }, ...state.standorte.map((l) => ({ value: l.id, label: l.name }))];
const spulenOptions = () => [{ value: '', label: '–' }, ...(S().spulenarten || []).map((s) => ({ value: s.name, label: `${s.name} (${s.tara} g leer)` }))];
const swatch = (f, big = false) => {
  const img = f.bild || matById(f.materialId)?.bild;
  if (big && f.bild) return `<img src="${esc(f.bild)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`;
  return `<span class="swatch ${big ? 'big' : ''}" style="--c:${esc(f.farbcode || '#666')}">${big && img ? `<img src="${esc(img)}" alt="">` : ''}</span>`;
};

/* ================= Navigation ================= */
const ROUTES = {
  uebersicht: { s: 'Start', t: 'Übersicht', i: 'home', r: viewDashboard },
  filamente: { s: 'Spulen', t: 'Filamente', i: 'spool', r: viewFilamente },
  standorte: { s: 'Orte', t: 'Standorte', i: 'pin', r: viewStandorte },
  rechner: { s: 'Rechner', t: 'Kostenrechner', i: 'calc', r: viewRechner },
  kasse: { s: 'Kasse', t: 'Kassenbuch', i: 'book', r: viewKasse },
  materialien: { s: 'Material', t: 'Materialien', i: 'flask', r: viewMaterialien },
  einstellungen: { s: 'Setup', t: 'Einstellungen', i: 'cog', r: viewEinstellungen },
};
const route = () => (location.hash.replace('#/', '') || 'uebersicht').split('?')[0];
const go = (r) => (location.hash = '#/' + r);

function renderShell() {
  $('#app').innerHTML = `
    <aside class="side">
      <div class="brand"><img src="assets/logo-icon.png" alt="3D-Print Sebbel"><div><b>Filament</b><small>3D-Print Sebbel</small></div></div>
      <nav>${Object.entries(ROUTES).map(([k, v]) => `<a href="#/${k}" data-nav="${k}">${icon(v.i)}<span class="nl">${v.t}</span><span class="ns">${v.s}</span></a>`).join('')}</nav>
      <div class="side-foot" id="side-foot"></div>
    </aside>
    <main><div id="view"></div></main>`;
}

let raf = 0;
function render() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const r = ROUTES[route()] ? route() : 'uebersicht';
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === r));
    const foot = $('#side-foot');
    if (foot) foot.innerHTML = state.mode === 'demo'
      ? `<span class="badge warn" title="Daten liegen nur in diesem Browser">Demo-Modus</span>`
      : `<div class="acct"><span class="muted small" title="${esc(state.user?.email)}">${icon('user')} ${esc(state.user?.email || '')}</span><button class="btn ghost sm block" data-act="logout">${icon('logout')} Abmelden</button></div>`;
    const old = $('#view');
    const v = old.cloneNode(false); // frisches Element → keine doppelten Listener
    old.replaceWith(v);
    const scroll = window.scrollY;
    ROUTES[r].r(v);
    if (v.dataset.r === r) window.scrollTo(0, scroll);
    v.dataset.r = r;
  });
}

const header = (title, actions = '') => `<header class="vhead"><h1>${title}</h1><div class="vact">${actions}</div></header>`;
const kpi = (label, value, sub = '') => `<div class="kpi"><span>${label}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const empty = (text, btn = '') => `<div class="empty"><p>${text}</p>${btn}</div>`;

/* ================= Übersicht ================= */
function viewDashboard(v) {
  const act = state.filamente.filter(isActive);
  const gesamtG = act.reduce((s, f) => s + C.num(f.gewicht), 0);
  const wert = act.reduce((s, f) => s + (C.spoolPricePerKg(f) || matPrice(matById(f.materialId)).value) * C.num(f.gewicht) / 1000, 0);
  const jahr = String(new Date().getFullYear());
  const kj = state.kasse.filter((k) => (k.datum || '').startsWith(jahr));
  const ein = kj.filter((k) => k.typ !== 'aus').reduce((s, k) => s + C.num(k.betrag), 0);
  const aus = kj.filter((k) => k.typ === 'aus').reduce((s, k) => s + C.num(k.betrag), 0);
  const low = act.filter((f) => C.num(f.gewicht) < C.num(S().lowStock, 250)).sort((a, b) => a.gewicht - b.gewicht);
  const einkauf = state.filamente.filter((f) => locById(f.standortId)?.typ === 'einkauf');

  const perMat = state.materialien.map((m) => {
    const fs = act.filter((f) => f.materialId === m.id);
    return { m, n: fs.length, gr: fs.reduce((s, f) => s + C.num(f.gewicht), 0), p: matPrice(m) };
  }).filter((x) => x.n > 0).sort((a, b) => b.gr - a.gr);

  v.innerHTML = header('Übersicht', `<button class="btn primary" data-act="fil-add">${icon('plus')} Filament</button><button class="btn" onclick="location.hash='#/rechner'">${icon('calc')} Neue Kalkulation</button>`) + `
    ${state.mode === 'demo' ? `<div class="note">${icon('alert')} <div><b>Demo-Modus:</b> Die Daten liegen nur in diesem Browser. Sobald du in <code>js/firebase-config.js</code> deine Firebase-Daten einträgst, wird alles in deiner Datenbank gespeichert und geräteübergreifend synchronisiert.</div></div>` : ''}
    ${!state.materialien.length ? `<div class="note">${icon('alert')} <div>Noch keine Materialien angelegt. <button class="btn sm primary" data-act="seed">Startdaten laden</button> (Materialtabelle + deine Standorte aus der alten App)</div></div>` : ''}
    <div class="kpis">
      ${kpi('Spulen im Bestand', act.length, `${state.filamente.length - act.length} leer / im Warenkorb`)}
      ${kpi('Gesamtgewicht', kg(gesamtG))}
      ${kpi('Lagerwert', eur(wert), 'Restmenge × Einkaufspreis')}
      ${kpi('Saldo ' + jahr, eur(ein - aus), `${eur(ein)} ein · ${eur(aus)} aus`)}
    </div>
    <div class="grid2">
      <section class="card"><h3>Bestand nach Material</h3>
        ${perMat.length ? `<table class="tbl"><thead><tr><th>Material</th><th class="r">Spulen</th><th class="r">Gewicht</th><th class="r">Ø €/kg</th></tr></thead><tbody>
          ${perMat.map((x) => `<tr class="click" data-go-mat="${x.m.id}"><td>${esc(x.m.name)}</td><td class="r">${x.n}</td><td class="r">${kg(x.gr)}</td><td class="r">${x.p.value ? eur(x.p.value) : '–'}${x.p.source === 'manuell' ? ' <span class="badge">manuell</span>' : ''}</td></tr>`).join('')}
        </tbody></table>` : '<p class="muted">Noch keine Filamente erfasst.</p>'}
      </section>
      <section class="card"><h3>Fast leer <small class="muted">(&lt; ${g(S().lowStock)})</small></h3>
        ${low.length ? `<ul class="mini">${low.map((f) => `<li data-act="fil-edit" data-id="${f.id}">${swatch(f)}<span>${esc(fLabel(f))} <small class="muted">${esc(matById(f.materialId)?.name || '')}</small></span><b>${g(f.gewicht)}</b></li>`).join('')}</ul>` : '<p class="muted">Alles gut gefüllt.</p>'}
        <h3 style="margin-top:1.2rem">${icon('cart')} Einkaufsliste</h3>
        ${einkauf.length ? `<ul class="mini">${einkauf.map((f) => `<li data-act="fil-edit" data-id="${f.id}">${swatch(f)}<span>${esc(fLabel(f))} <small class="muted">${esc(matById(f.materialId)?.name || '')}</small></span><b>${f.preis ? eur(f.preis) : ''}</b></li>`).join('')}</ul>` : '<p class="muted">Leer. Lege Spulen beim Standort „Warenkorb" (Typ Einkaufsliste) an.</p>'}
      </section>
    </div>
    <section class="card"><h3>Letzte Kalkulationen</h3>
      ${state.kalkulationen.length ? `<table class="tbl"><tbody>${[...state.kalkulationen].sort((a, b) => (b.erstellt || 0) - (a.erstellt || 0)).slice(0, 6).map((k) => `<tr class="click" data-act="calc-load" data-id="${k.id}"><td>${esc(k.name)}</td><td class="muted">${esc(k.kunde || '')}</td><td class="r">${eur(calcCost(k))} Kosten</td><td class="r"><b>${k.vk ? eur(k.vk) : '–'}</b></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Noch keine gespeichert.</p>'}
    </section>`;
}

/* ================= Filamente ================= */
const filamentFields = () => [
  { key: 'marke', label: 'Marke', list: marken(), half: true },
  { key: 'farbe', label: 'Farbe', list: farben(), half: true },
  { key: 'materialId', label: 'Material', type: 'select', options: matOptions(), half: true },
  { key: 'farbcode', label: 'Farbton (für Vorschau)', type: 'color', half: true },
  { key: 'standortId', label: 'Standort', type: 'select', options: locOptions(), half: true },
  { key: 'spulenart', label: 'Spulenart', type: 'select', options: spulenOptions(), half: true },
  { key: 'gewicht', label: 'Restgewicht', type: 'num', suffix: 'g', third: true, help: 'nur Filament, ohne Spule' },
  { key: 'netto', label: 'Füllgewicht neu', type: 'num', suffix: 'g', third: true, default: 1000 },
  { key: 'preis', label: 'Kaufpreis', type: 'num', suffix: '€', third: true, help: 'pro Spule, inkl. Versandanteil' },
  { key: 'kaufdatum', label: 'Kaufdatum', type: 'date', half: true },
  { key: 'shop', label: 'Shop / Link', half: true, placeholder: 'z. B. Bambu Store' },
  { key: 'bild', label: 'Bild', type: 'image' },
  { key: 'notiz', label: 'Notiz', type: 'textarea', rows: 2, placeholder: 'Druckeinstellungen, Trocknung …' },
];

function filamentModal(f = null, preset = {}) {
  const isNew = !f;
  const values = f ? { ...f } : { netto: 1000, gewicht: 1000, kaufdatum: today(), farbcode: '#888888', ...preset };
  formModal({
    title: isNew ? 'Filament hinzufügen' : fLabel(f), fields: filamentFields(), values, wide: true,
    extraButtons: !isNew ? `<button type="button" class="btn ghost" data-dup>${icon('copy')} Nachkauf anlegen</button>` : '',
    onSubmit: async (d) => {
      if (d.gewicht === '') d.gewicht = C.num(d.netto, 1000);
      if (isNew) await store.add('filamente', d); else await store.update('filamente', f.id, d);
      toast(isNew ? 'Filament angelegt' : 'Gespeichert');
    },
    onDelete: isNew ? null : () => store.remove('filamente', f.id),
  });
  if (!isNew) $('[data-dup]').onclick = () => {
    $('.modal-wrap').remove();
    const { id, erstellt, ...rest } = f;
    filamentModal(null, { ...rest, gewicht: rest.netto || 1000, kaufdatum: today() });
  };
}

function weighModal(f) {
  const tara = (S().spulenarten || []).find((s) => s.name === f.spulenart)?.tara ?? '';
  const m = openModal(`
    <form class="modal-form"><div class="modal-head"><h3>${icon('scale')} ${esc(fLabel(f))}</h3><button type="button" class="icon-btn" data-close>${icon('x')}</button></div>
    <div class="modal-body">
      <div class="seg"><button type="button" class="on" data-mode="waage">Wiegen</button><button type="button" data-mode="verbrauch">Verbrauch abziehen</button><button type="button" data-mode="setzen">Rest direkt setzen</button></div>
      <div class="form-grid">
        <label class="field half"><span data-lbl>Gewicht auf der Waage (mit Spule)</span><div class="inp has-suf"><input name="wert" inputmode="decimal" autocomplete="off"><span class="suf">g</span></div></label>
        <label class="field half" data-tara><span>Leergewicht Spule</span><div class="inp has-suf"><input name="tara" inputmode="decimal" value="${esc(tara)}"><span class="suf">g</span></div><small>${esc(f.spulenart || 'Spulenart nicht gesetzt')}</small></label>
      </div>
      <p class="calc-line">Aktuell: <b>${g(f.gewicht)}</b> → neu: <b data-neu>–</b></p>
    </div>
    <div class="modal-foot"><span class="grow"></span><button type="button" class="btn ghost" data-close>Abbrechen</button><button class="btn primary">Übernehmen</button></div></form>`);
  const form = $('form', m.el); let mode = 'waage';
  const labels = { waage: 'Gewicht auf der Waage (mit Spule)', verbrauch: 'Verbrauchte Menge', setzen: 'Neues Restgewicht' };
  const calcNeu = () => {
    const w = C.num(form.wert.value, NaN);
    if (isNaN(w)) return null;
    if (mode === 'waage') return Math.max(0, Math.round(w - C.num(form.tara.value)));
    if (mode === 'verbrauch') return Math.max(0, Math.round(C.num(f.gewicht) - w));
    return Math.max(0, Math.round(w));
  };
  const upd = () => { const n = calcNeu(); $('[data-neu]', form).textContent = n === null ? '–' : g(n); };
  $$('[data-mode]', form).forEach((b) => (b.onclick = () => {
    mode = b.dataset.mode; $$('[data-mode]', form).forEach((x) => x.classList.toggle('on', x === b));
    $('[data-lbl]', form).textContent = labels[mode]; $('[data-tara]', form).style.display = mode === 'waage' ? '' : 'none'; upd(); form.wert.focus();
  }));
  form.addEventListener('input', upd);
  form.onsubmit = async (e) => {
    e.preventDefault(); const n = calcNeu(); if (n === null) return;
    await store.update('filamente', f.id, { gewicht: n }); toast(`${fLabel(f)}: ${g(n)}`); m.close();
  };
}

function viewFilamente(v) {
  const F = ui.fil;
  const mats = relevantMats(F.material);
  const opt = (val, label, cur) => `<option value="${esc(val)}" ${cur === val ? 'selected' : ''}>${esc(label)}</option>`;
  const SORTS = [['rest', 'Restmenge ↑ (wenig zuerst)'], ['restd', 'Restmenge ↓ (viel zuerst)'], ['name', 'Marke & Farbe A–Z'], ['farbe', 'Farbe A–Z'], ['material', 'Material'], ['standort', 'Standort'], ['preis', 'Preis/kg ↑'], ['preisd', 'Preis/kg ↓'], ['neu', 'Zuletzt angelegt']];
  const active = ['material', 'standort', 'marke', 'farbe', 'spule'].filter((k) => F[k]).length + (F.leer ? 1 : 0);
  v.innerHTML = header('Filamente', `<button class="btn primary" data-act="fil-add">${icon('plus')} Filament</button>`) + `
    <div class="toolbar">
      <div class="search">${icon('search')}<input id="fq" placeholder="Suchen (Marke, Farbe, Material, Standort …)" value="${esc(F.q)}"></div>
      <label class="sortsel">${icon('sort')}<select id="fo">${SORTS.map(([k, l]) => opt(k, l, F.sort)).join('')}</select></label>
    </div>
    <div class="toolbar filters">
      <select data-f="material"><option value="">Material: alle</option>${mats.map((m) => opt(m.id, (m.favorit ? '★ ' : '') + m.name, F.material)).join('')}</select>
      <select data-f="standort"><option value="">Standort: alle</option>${state.standorte.map((l) => opt(l.id, l.name, F.standort)).join('')}</select>
      <select data-f="marke"><option value="">Marke: alle</option>${uniq(state.filamente.map((f) => f.marke)).map((b) => opt(b, b, F.marke)).join('')}</select>
      <select data-f="farbe"><option value="">Farbe: alle</option>${farben().map((b) => opt(b, b, F.farbe)).join('')}</select>
      <select data-f="spule"><option value="">Spulenart: alle</option>${uniq(state.filamente.map((f) => f.spulenart)).map((b) => opt(b, b, F.spule)).join('')}</select>
      <label class="check inline"><input type="checkbox" id="fl" ${F.leer ? 'checked' : ''}> leere zeigen</label>
      ${active ? `<button class="btn ghost sm" id="freset">${icon('x')} Filter zurücksetzen (${active})</button>` : ''}
    </div>
    <div id="fstat" class="fstat"></div>
    <div id="fgrid" class="fgrid"></div>`;
  const grid = $('#fgrid', v), stat = $('#fstat', v);
  const ppk = (f) => C.spoolPricePerKg(f) ?? 0;
  const paint = () => {
    const q = F.q.toLowerCase();
    const list = state.filamente.filter((f) => {
      if (!F.leer && C.num(f.gewicht) <= 0) return false;
      if (F.material && f.materialId !== F.material) return false;
      if (F.standort && f.standortId !== F.standort) return false;
      if (F.marke && f.marke !== F.marke) return false;
      if (F.farbe && f.farbe !== F.farbe) return false;
      if (F.spule && f.spulenart !== F.spule) return false;
      if (q && ![f.marke, f.farbe, matById(f.materialId)?.name, locById(f.standortId)?.name, f.spulenart, f.notiz].join(' ').toLowerCase().includes(q)) return false;
      return true;
    });
    const cmp = (a, b) => String(a || '').localeCompare(String(b || ''), 'de');
    const sorter = {
      rest: (a, b) => a.gewicht - b.gewicht, restd: (a, b) => b.gewicht - a.gewicht,
      name: (a, b) => cmp(fLabel(a), fLabel(b)), farbe: (a, b) => cmp(a.farbe, b.farbe) || a.gewicht - b.gewicht,
      material: (a, b) => cmp(matById(a.materialId)?.name, matById(b.materialId)?.name) || cmp(a.farbe, b.farbe),
      standort: (a, b) => cmp(locById(a.standortId)?.name, locById(b.standortId)?.name) || cmp(a.farbe, b.farbe),
      preis: (a, b) => ppk(a) - ppk(b), preisd: (a, b) => ppk(b) - ppk(a),
      neu: (a, b) => (b.erstellt || 0) - (a.erstellt || 0),
    };
    list.sort(sorter[F.sort] || sorter.rest);
    const sum = list.reduce((s, f) => s + C.num(f.gewicht), 0);
    const mp = F.material ? matPrice(matById(F.material)) : null;
    stat.innerHTML = `<span><b>${list.length}</b> Spulen</span><span><b>${kg(sum)}</b> gesamt</span>${mp && mp.value ? `<span>Ø <b>${eur(mp.value)}</b>/kg</span>` : ''}`;
    grid.innerHTML = list.length ? list.map((f) => {
      const m = matById(f.materialId), l = locById(f.standortId), p = restPct(f);
      const lowC = C.num(f.gewicht) < C.num(S().lowStock) ? 'low' : '';
      return `<article class="fcard ${C.num(f.gewicht) <= 0 ? 'empty-spool' : ''}" data-act="fil-edit" data-id="${f.id}">
        <div class="fimg" style="--c:${esc(f.farbcode || '#555')}">${f.bild ? `<img src="${esc(f.bild)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>
        <div class="fbody">
          <h4>${esc(fLabel(f))}</h4>
          <div class="fmeta">${m ? `<span class="badge">${esc(m.name)}</span>` : ''}${l ? `<span class="badge ${l.typ === 'einkauf' ? 'warn' : 'loc'}">${esc(l.name)}</span>` : ''}</div>
          <div class="bar ${lowC}"><i style="width:${p}%"></i></div>
          <div class="frow"><b>${g(f.gewicht)}</b><span class="muted">${C.spoolPricePerKg(f) ? eur(C.spoolPricePerKg(f)) + '/kg' : ''}</span></div>
        </div>
        <div class="fquick"><button class="icon-btn" title="Wiegen / Verbrauch" data-act="fil-weigh" data-id="${f.id}">${icon('scale')}</button></div>
      </article>`;
    }).join('') : empty(state.filamente.length ? 'Keine Treffer für diese Filter.' : 'Noch keine Filamente. Leg die erste Spule an oder spiel unter Einstellungen ein Backup ein.', `<button class="btn primary" data-act="fil-add">${icon('plus')} Filament</button>`);
  };
  paint();
  $('#fq', v).oninput = (e) => { F.q = e.target.value; paint(); };
  $('#fo', v).onchange = (e) => { F.sort = e.target.value; saveUI(); paint(); };
  $$('[data-f]', v).forEach((sel) => (sel.onchange = () => { F[sel.dataset.f] = sel.value; saveUI(); render(); }));
  $('#fl', v).onchange = (e) => { F.leer = e.target.checked; saveUI(); render(); };
  const rs = $('#freset', v); if (rs) rs.onclick = () => { Object.assign(F, { material: '', standort: '', marke: '', farbe: '', spule: '', leer: false }); saveUI(); render(); };
}

/* ================= Standorte ================= */
const TYPEN = { lager: 'Lager', drucker: 'Drucker', einkauf: 'Einkaufsliste' };
function standortModal(l = null) {
  formModal({
    title: l ? l.name : 'Standort hinzufügen', values: l || { typ: 'lager' },
    fields: [
      { key: 'name', label: 'Name', half: true },
      { key: 'typ', label: 'Typ', type: 'select', half: true, options: Object.entries(TYPEN).map(([value, label]) => ({ value, label })) },
      { key: 'beschreibung', label: 'Beschreibung', placeholder: 'z. B. Keller bei mir daheim' },
      { key: 'leistung', label: 'Ø Leistungsaufnahme (nur Drucker)', type: 'num', suffix: 'W', half: true, help: 'leer = Standardwert aus Einstellungen' },
      { key: 'bild', label: 'Bild', type: 'image' },
    ],
    onSubmit: async (d) => { if (!d.name) { toast('Name fehlt', 'err'); return false; } l ? await store.update('standorte', l.id, d) : await store.add('standorte', d); },
    onDelete: l ? async () => {
      if (state.filamente.some((f) => f.standortId === l.id)) toast('Hinweis: Spulen an diesem Standort haben jetzt keinen Standort mehr.', 'warn');
      await store.remove('standorte', l.id);
    } : null,
  });
}
function viewStandorte(v) {
  v.innerHTML = header('Standorte', `<button class="btn primary" data-act="loc-add">${icon('plus')} Standort</button>`) +
    (state.standorte.length ? `<div class="lgrid">${state.standorte.map((l) => {
      const fs = state.filamente.filter((f) => f.standortId === l.id && C.num(f.gewicht) > 0);
      return `<article class="lcard" data-go-loc="${l.id}">
        <div class="limg">${l.bild ? `<img src="${esc(l.bild)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : icon(l.typ === 'drucker' ? 'printer' : l.typ === 'einkauf' ? 'cart' : 'pin', 'xl')}</div>
        <div class="lbody"><h4>${esc(l.name)} <span class="badge ${l.typ === 'einkauf' ? 'warn' : ''}">${TYPEN[l.typ] || ''}</span></h4>
        <p class="muted">${esc(l.beschreibung || '')}</p>
        <div class="frow"><span><b>${fs.length}</b> Spulen · ${kg(fs.reduce((s, f) => s + C.num(f.gewicht), 0))}</span>
        <button class="icon-btn" data-act="loc-edit" data-id="${l.id}" title="Bearbeiten">${icon('cog')}</button></div></div>
      </article>`;
    }).join('')}</div>` : empty('Noch keine Standorte.', `<button class="btn primary" data-act="seed">Startdaten laden</button>`));
}

/* ================= Kostenrechner ================= */
const newDraft = () => ({ id: null, name: '', kunde: '', positionen: [{ quelle: '', gramm: '' }], druckerId: '', stunden: '', minuten: '', arbeit: '', zusatz: '', versand: '', vk: '', ziel: S().standardGewinn, notiz: '', bild: '' });

function resolveQuelle(q) {
  if (!q) return { preis: 0, label: '–' };
  const [t, id] = q.split(':');
  if (t === 'm') { const m = matById(id); return { preis: matPrice(m).value, label: m?.name || '?', materialId: id }; }
  const f = filById(id); if (!f) return { preis: 0, label: '?' };
  const p = C.spoolPricePerKg(f) ?? matPrice(matById(f.materialId)).value;
  return { preis: p, label: `${fLabel(f)} (${matById(f.materialId)?.name || ''})`, filamentId: id, materialId: f.materialId };
}

const calcCost = (k) => (k.ergebnis && k.ergebnis.gesamt ? k.ergebnis.gesamt : computeDraft({ ...newDraft(), ...k, positionen: k.positionen || [] }).res.gesamt);

function computeDraft(r) {
  const pos = r.positionen.map((p) => ({ ...p, ...resolveQuelle(p.quelle) }));
  const drucker = locById(r.druckerId);
  const stunden = C.num(r.stunden) + C.num(r.minuten) / 60;
  const res = C.calculate({ positionen: pos.map((p) => ({ gramm: p.gramm, preisProKg: p.preis })), stunden, minuten: r.arbeit, zusatz: r.zusatz, versand: r.versand, leistung: drucker?.leistung }, S());
  return { pos, res, stunden, leistung: C.num(drucker?.leistung) || C.num(S().standardLeistung) };
}

function quelleSelect(val, i) {
  const fil = state.filamente.filter((f) => C.num(f.gewicht) > 0 && locById(f.standortId)?.typ !== 'einkauf');
  return `<select data-pos="${i}" data-pk="quelle"><option value="">– Material wählen –</option>
    <optgroup label="${ui.alleMats ? 'Alle Materialien' : 'Favoriten & im Bestand'} (Ø-Preis)">${(ui.alleMats ? state.materialien : relevantMats(val.startsWith('m:') ? val.slice(2) : '')).map((m) => { const p = matPrice(m).value; return `<option value="m:${m.id}" ${val === 'm:' + m.id ? 'selected' : ''}>${m.favorit ? '★ ' : ''}${esc(m.name)}${p ? ' · ' + eur(p) + '/kg' : ' · kein Preis'}</option>`; }).join('')}</optgroup>
    <optgroup label="Bestimmte Spule (wird abbuchbar)">${fil.map((f) => `<option value="f:${f.id}" ${val === 'f:' + f.id ? 'selected' : ''}>${esc(fLabel(f))} · ${esc(matById(f.materialId)?.name || '')} · ${g(f.gewicht)}</option>`).join('')}</optgroup></select>`;
}

function viewRechner(v) {
  if (!ui.r) ui.r = newDraft();
  const r = ui.r;
  const drucker = state.standorte.filter((l) => l.typ === 'drucker');
  const inp = (k, label, suf, ph = '') => `<label class="field"><span>${label}</span><div class="inp has-suf"><input data-r="${k}" inputmode="decimal" value="${esc(r[k])}" placeholder="${ph}" autocomplete="off"><span class="suf">${suf}</span></div></label>`;
  v.innerHTML = header('Kostenrechner' + (r.id ? ` <small class="muted">· bearbeitet: ${esc(r.name)}</small>` : ''), `
      <button class="btn" data-act="calc-new">${icon('plus')} Neu</button>
      <button class="btn" data-act="calc-save">${icon('save')} ${r.id ? 'Aktualisieren' : 'Speichern'}</button>
      <button class="btn primary" data-act="calc-customer">${icon('user')} Kundenansicht</button>`) + `
    <div class="calc-layout">
      <section class="card">
        <div class="form-grid">
          <label class="field half"><span>Bezeichnung Modell</span><input data-r="name" value="${esc(r.name)}" placeholder="z. B. Cornelius"></label>
          <label class="field half"><span>Kunde (optional)</span><input data-r="kunde" value="${esc(r.kunde)}"></label>
        </div>
        <h4 class="form-sec">Material</h4>
        <div class="pos-list">${r.positionen.map((p, i) => `<div class="pos">${quelleSelect(p.quelle, i)}<div class="inp has-suf"><input data-pos="${i}" data-pk="gramm" inputmode="decimal" value="${esc(p.gramm)}" placeholder="0"><span class="suf">g</span></div>${r.positionen.length > 1 ? `<button class="icon-btn" data-act="pos-del" data-i="${i}" title="Entfernen">${icon('x')}</button>` : '<span></span>'}</div>`).join('')}</div>
        <div class="row-between"><button class="btn ghost sm" data-act="pos-add">${icon('plus')} weiteres Material (Mehrfarbe/AMS)</button>
        <label class="check inline"><input type="checkbox" data-act="alle-mats" ${ui.alleMats ? 'checked' : ''}> alle Materialien zeigen</label></div>
        <h4 class="form-sec">Druck & Arbeit</h4>
        <div class="form-grid">
          <label class="field"><span>Drucker</span><select data-r="druckerId"><option value="">Standard (${dec(S().standardLeistung, 0)} W)</option>${drucker.map((d) => `<option value="${d.id}" ${r.druckerId === d.id ? 'selected' : ''}>${esc(d.name)}${d.leistung ? ` (${d.leistung} W)` : ''}</option>`).join('')}</select></label>
          <div class="field third">${inp('stunden', 'Druckzeit', 'h')}</div>
          <div class="field third">${inp('minuten', '&nbsp;', 'min')}</div>
          <div class="field third">${inp('arbeit', 'Arbeitszeit', 'min', 'Nacharbeit, Verpacken')}</div>
          <div class="field half">${inp('zusatz', 'Zusatzmaterial', '€', 'Magnete, Schrauben …')}</div>
          <div class="field half">${inp('versand', 'Versandkosten', '€')}</div>
        </div>
        <label class="field"><span>Notiz</span><textarea data-r="notiz" rows="2">${esc(r.notiz)}</textarea></label>
        <div id="r-bild">${formHtml([{ key: 'bild', label: 'Bild des Modells (erscheint in der Kundenansicht)', type: 'image' }], r)}</div>
      </section>
      <div class="calc-side">
        <section class="card sticky"><h3>Kosten</h3><div id="r-costs"></div>
          <h3 style="margin-top:1.4rem">Gewinn</h3>
          <div class="form-grid">
            <div class="field half">${inp('vk', 'Überlegter Verkaufspreis', '€')}</div>
            <div class="field half">${inp('ziel', 'Gewollter Gewinn', '%')}</div>
          </div>
          <div id="r-profit"></div>
          <div class="btn-row">
            <button class="btn ghost sm" data-act="calc-book" title="Verbrauch von den gewählten Spulen abziehen">${icon('minus')} Material abbuchen</button>
            <button class="btn ghost sm" data-act="calc-kasse">${icon('book')} Ins Kassenbuch</button>
          </div>
        </section>
      </div>
    </div>
    <section class="card"><div class="card-head"><h3>Gespeicherte Kalkulationen</h3><div class="search sm">${icon('search')}<input id="kq" placeholder="Suchen"></div></div><div id="klist"></div></section>`;

  const paint = () => {
    const { pos, res, stunden, leistung } = computeDraft(r);
    const s = S();
    const line = (l, val, det) => `<div class="cline"><span>${l}${det ? `<small>${det}</small>` : ''}</span><b>${eur(val)}</b></div>`;
    $('#r-costs', v).innerHTML =
      line('Material', res.material, pos.filter((p) => C.num(p.gramm)).map((p) => `${g(p.gramm)} × ${eur(p.preis)}/kg`).join(' + ') + (C.num(s.ausschuss) ? ` + ${s.ausschuss} % Ausschuss` : '') + (s.materialAufrunden ? ' · aufgerundet' : '')) +
      line('Strom', res.strom, `${dec(stunden, 2)} h × ${dec(leistung, 0)} W × ${eur(s.strompreis)}/kWh`) +
      (C.num(s.verschleiss) ? line('Verschleiß', res.verschleiss, `${dec(stunden, 2)} h × ${eur(s.verschleiss)}/h`) : '') +
      line('Arbeit', res.arbeit, `${dec(r.arbeit || 0, 0)} min × ${eur(s.stundenlohn)}/h`) +
      line('Zusatz & Versand', res.zusatz) +
      `<div class="cline total"><span>Gesamtkosten</span><b>${eur(res.gesamt)}</b></div>`;
    const pf = C.profitFor(res.gesamt, r.vk, s.mwst);
    const pr = C.priceFor(res.gesamt, r.ziel, s.mwst, s.preisRundung);
    $('#r-profit', v).innerHTML = `<div class="pgrid">
      <div><span>Gewinn</span><b class="${pf.gewinn < 0 ? 't-neg' : 't-pos'}">${r.vk !== '' ? eur(pf.gewinn) : '–'}</b></div>
      <div><span>Gewinn in %</span><b class="${pf.gewinn < 0 ? 't-neg' : 't-pos'}">${r.vk !== '' ? pct(pf.prozent) : '–'}</b></div>
      <div><span>Gewinn in € (Ziel)</span><b>${eur(pr.gewinn)}</b></div>
      <div><span>nötiger Verkaufspreis${C.num(s.mwst) ? ' (brutto)' : ''}</span><b>${eur(pr.brutto)}</b>${s.preisRundung !== 'none' ? `<small>gerundet: ${eur(pr.gerundet)}</small>` : ''}</div>
    </div>
    <button class="btn ghost sm" data-act="calc-take" data-p="${pr.gerundet}">Preis ${eur(pr.gerundet)} übernehmen</button>`;
  };
  paint();
  bindFormExtras($('#r-bild', v));
  $('#r-bild [name=bild]', v).dataset.r = 'bild';

  v.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.r) { r[t.dataset.r] = t.value; paint(); }
    else if (t.dataset.pos !== undefined) { r.positionen[+t.dataset.pos][t.dataset.pk] = t.value; paint(); }
  });
  v.addEventListener('change', (e) => {
    const t = e.target;
    if (t.tagName === 'SELECT' && t.dataset.r) { r[t.dataset.r] = t.value; paint(); }
    if (t.tagName === 'SELECT' && t.dataset.pos !== undefined) { r.positionen[+t.dataset.pos].quelle = t.value; paint(); }
  });

  const klist = $('#klist', v);
  const paintList = (q = '') => {
    const list = [...state.kalkulationen].filter((k) => !q || [k.name, k.kunde].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a, b) => (b.erstellt || 0) - (a.erstellt || 0));
    klist.innerHTML = list.length ? `<table class="tbl"><thead><tr><th>Modell</th><th>Kunde</th><th>Datum</th><th class="r">Kosten</th><th class="r">Preis</th><th></th></tr></thead><tbody>${list.map((k) => `
      <tr class="click ${k.id === r.id ? 'sel' : ''}" data-act="calc-load" data-id="${k.id}"><td><span class="cname">${k.bild ? `<img class="thumb" src="${esc(k.bild)}" alt="" onerror="this.remove()">` : ''}${esc(k.name)}</span></td><td>${esc(k.kunde || '')}</td><td>${k.erstellt ? new Date(k.erstellt).toLocaleDateString('de-DE') : ''}</td><td class="r">${eur(calcCost(k))}</td><td class="r"><b>${k.vk ? eur(k.vk) : '–'}</b></td>
      <td class="r"><button class="icon-btn" data-act="calc-del" data-id="${k.id}" title="Löschen">${icon('trash')}</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">Noch nichts gespeichert.</p>';
  };
  paintList();
  $('#kq', v).oninput = (e) => paintList(e.target.value);
}

function customerView() {
  const r = ui.r, { pos, res, stunden } = computeDraft(r), s = S();
  const preis = C.num(r.vk) || C.priceFor(res.gesamt, r.ziel, s.mwst, s.preisRundung).gerundet;
  const mats = uniq(pos.filter((p) => C.num(p.gramm)).map((p) => matById(p.materialId)?.name)).join(', ');
  const gramm = pos.reduce((a, p) => a + C.num(p.gramm), 0);
  const h = Math.floor(stunden), mi = Math.round((stunden - h) * 60);
  const m = openModal(`
    <div class="modal-head no-print"><h3>Kundenansicht</h3><button class="icon-btn" data-close>${icon('x')}</button></div>
    <div class="modal-body print-area">
      <div class="quote">
        <div class="q-head"><img src="assets/logo.png" alt="${esc(s.firma)}"><div class="q-meta"><b>Angebot</b><small>${new Date().toLocaleDateString('de-DE')}</small></div></div>
        ${r.bild ? `<img class="q-img" src="${esc(r.bild)}" alt="">` : ''}
        <h2>${esc(r.name || 'Ihr 3D-Druck')}</h2>${r.kunde ? `<p class="muted">für ${esc(r.kunde)}</p>` : ''}
        <div class="q-grid">
          <div><span>Material</span><b>${esc(mats || '–')}</b></div>
          <div><span>Materialverbrauch</span><b>${g(gramm)}</b></div>
          <div><span>Druckzeit</span><b>${h} h ${mi ? mi + ' min' : ''}</b></div>
          <div><span>Versand</span><b>${C.num(r.versand) ? eur(r.versand) : 'Abholung / inklusive'}</b></div>
        </div>
        <div class="q-price"><span>Gesamtpreis</span><b>${eur(preis)}</b></div>
        ${s.firmaZusatz ? `<p class="q-foot">${esc(s.firmaZusatz)}</p>` : ''}
      </div>
    </div>
    <div class="modal-foot no-print"><span class="grow"></span><button class="btn ghost" data-close>Schließen</button><button class="btn primary" data-print>${icon('printer')} Drucken / PDF</button></div>`);
  $('[data-print]', m.el).onclick = () => window.print();
}

async function saveCalc() {
  const r = ui.r; if (!r.name) { toast('Bitte eine Bezeichnung eingeben', 'err'); $('[data-r=name]')?.focus(); return; }
  const { res } = computeDraft(r);
  const { id, ...data } = r;
  const doc = { ...data, positionen: r.positionen.map((p) => ({ quelle: p.quelle, gramm: p.gramm })), ergebnis: res, vk: C.num(r.vk) || '' };
  if (id) await store.update('kalkulationen', id, doc); else r.id = await store.add('kalkulationen', doc);
  toast('Kalkulation gespeichert');
}

async function bookMaterial() {
  const fpos = ui.r.positionen.filter((p) => p.quelle.startsWith('f:') && C.num(p.gramm) > 0);
  if (!fpos.length) { toast('Wähle oben eine bestimmte Spule statt nur des Materials, dann kann abgebucht werden.', 'warn'); return; }
  const text = fpos.map((p) => { const f = filById(p.quelle.slice(2)); return `${fLabel(f)}: ${g(f.gewicht)} → ${g(Math.max(0, f.gewicht - C.num(p.gramm)))}`; }).join('\n');
  if (!(await confirmDialog('Verbrauch abbuchen?\n' + text, 'Abbuchen'))) return;
  for (const p of fpos) { const f = filById(p.quelle.slice(2)); await store.update('filamente', f.id, { gewicht: Math.max(0, Math.round(C.num(f.gewicht) - C.num(p.gramm))) }); }
  toast('Material abgebucht');
}

/* ================= Kassenbuch ================= */
function kasseModal(k = null, preset = {}) {
  const nextNr = Math.max(0, ...state.kasse.map((x) => C.num(x.nr))) + 1;
  formModal({
    title: k ? `Beleg ${k.nr}` : 'Buchung hinzufügen', values: k || { nr: nextNr, datum: today(), typ: 'ein', zahlung: 'Bar', ...preset },
    fields: [
      { key: 'nr', label: 'Belegnummer', type: 'num', third: true },
      { key: 'datum', label: 'Datum', type: 'date', third: true },
      { key: 'typ', label: 'Art', type: 'select', third: true, options: [{ value: 'ein', label: 'Einnahme' }, { value: 'aus', label: 'Ausgabe' }] },
      { key: 'text', label: 'Belegtext', placeholder: 'z. B. Dienstleistung Druck PLA: Kundenobjekt …' },
      { key: 'betrag', label: 'Betrag', type: 'num', suffix: '€', third: true },
      { key: 'kategorie', label: 'Kategorie', third: true, list: uniq(['Verkauf', 'Dienstleistung', 'Seminar', 'Filament', 'Zubehör', 'Werkzeug', 'Versand', 'Sonstiges', ...state.kasse.map((x) => x.kategorie)]) },
      { key: 'zahlung', label: 'Zahlungsart', third: true, list: ['Bar', 'Überweisung', 'PayPal'] },
    ],
    onSubmit: async (d) => { if (!d.betrag) { toast('Betrag fehlt', 'err'); return false; } k ? await store.update('kasse', k.id, d) : await store.add('kasse', d); },
    onDelete: k ? () => store.remove('kasse', k.id) : null,
  });
}
function viewKasse(v) {
  const K = ui.kasse;
  const jahre = uniq([String(new Date().getFullYear()), ...state.kasse.map((k) => (k.datum || '').slice(0, 4))]).reverse();
  v.innerHTML = header('Kassenbuch', `<button class="btn" data-act="kasse-csv">${icon('down')} CSV</button><button class="btn primary" data-act="kasse-add">${icon('plus')} Buchung</button>`) + `
    <div class="toolbar"><select id="kj"><option value="">Alle Jahre</option>${jahre.map((j) => `<option ${K.jahr === j ? 'selected' : ''}>${j}</option>`).join('')}</select>
    <select id="kt2"><option value="">Einnahmen & Ausgaben</option><option value="ein" ${K.typ === 'ein' ? 'selected' : ''}>nur Einnahmen</option><option value="aus" ${K.typ === 'aus' ? 'selected' : ''}>nur Ausgaben</option></select>
    <select id="ks"><option value="asc" ${K.sort === 'asc' ? 'selected' : ''}>Älteste zuerst</option><option value="desc" ${K.sort === 'desc' ? 'selected' : ''}>Neueste zuerst</option><option value="betrag" ${K.sort === 'betrag' ? 'selected' : ''}>Betrag ↓</option></select>
    <div class="search">${icon('search')}<input id="kq2" placeholder="Suchen" value="${esc(K.q)}"></div></div>
    <div id="kk" class="kpis"></div><section class="card flush"><div id="kt"></div></section>`;
  const paint = () => {
    const list = state.kasse.filter((k) => (!K.jahr || (k.datum || '').startsWith(K.jahr)) && (!K.typ || (K.typ === 'aus' ? k.typ === 'aus' : k.typ !== 'aus')) && (!K.q || [k.text, k.kategorie, k.nr].join(' ').toLowerCase().includes(K.q.toLowerCase())))
      .sort((a, b) => (a.datum || '').localeCompare(b.datum || '') || C.num(a.nr) - C.num(b.nr));
    // Saldo immer chronologisch berechnen, danach für die Anzeige sortieren
    let run = 0; const saldoOf = new Map(list.map((k) => [k.id, (run += (k.typ === 'aus' ? -1 : 1) * C.num(k.betrag))]));
    if (K.sort === 'desc') list.reverse(); else if (K.sort === 'betrag') list.sort((a, b) => C.num(b.betrag) - C.num(a.betrag));
    const ein = list.filter((k) => k.typ !== 'aus').reduce((s, k) => s + C.num(k.betrag), 0);
    const aus = list.filter((k) => k.typ === 'aus').reduce((s, k) => s + C.num(k.betrag), 0);
    $('#kk', v).innerHTML = kpi('Einnahmen', eur(ein)) + kpi('Ausgaben', eur(aus)) + kpi('Saldo', eur(ein - aus));
    $('#kt', v).innerHTML = list.length ? `<table class="tbl"><thead><tr><th>Nr.</th><th>Datum</th><th>Belegtext</th><th>Kategorie</th><th class="r">Einnahme</th><th class="r">Ausgabe</th><th class="r">Saldo</th></tr></thead><tbody>${list.map((k) => {
      return `<tr class="click" data-act="kasse-edit" data-id="${k.id}"><td>${esc(k.nr)}</td><td>${dateDE(k.datum)}</td><td>${esc(k.text)}</td><td class="muted">${esc(k.kategorie || '')}</td><td class="r t-pos">${k.typ !== 'aus' ? eur(k.betrag) : ''}</td><td class="r t-neg">${k.typ === 'aus' ? eur(k.betrag) : ''}</td><td class="r">${eur(saldoOf.get(k.id))}</td></tr>`;
    }).join('')}</tbody></table>` : empty('Keine Buchungen in diesem Zeitraum.');
    ui.kasseList = list;
  };
  paint();
  $('#kj', v).onchange = (e) => { K.jahr = e.target.value; saveUI(); paint(); };
  $('#kt2', v).onchange = (e) => { K.typ = e.target.value; saveUI(); paint(); };
  $('#ks', v).onchange = (e) => { K.sort = e.target.value; saveUI(); paint(); };
  $('#kq2', v).oninput = (e) => { K.q = e.target.value; paint(); };
}

/* ================= Materialien ================= */
function materialModal(m = null) {
  formModal({
    title: m ? m.name : 'Material hinzufügen', values: m || {}, wide: true,
    fields: [
      { key: 'name', label: 'Bezeichnung', half: true, placeholder: 'z. B. PLA Matte' },
      { key: 'favorit', label: '★ Favorit – wird bei der Materialauswahl immer angezeigt', type: 'checkbox' },
      { key: 'preisOverride', label: 'Preis pro kg manuell', type: 'num', suffix: '€/kg', half: true, help: 'leer = Durchschnitt aus deinem Bestand wird verwendet' },
      { key: 'preisRef', label: 'Referenzpreis (Shop)', type: 'num', suffix: '€', third: true },
      { key: 'hdt', label: 'Wärmeformbeständigkeit', type: 'num', suffix: '°C', third: true },
      { key: 'zug', label: 'Zugfestigkeit', type: 'num', suffix: 'MPa', third: true },
      { key: 'biege', label: 'Biegefestigkeit', type: 'num', suffix: 'MPa', third: true },
      { key: 'schlag', label: 'Schlagfestigkeit', type: 'num', suffix: 'kJ/m²', third: true },
      { key: 'duese', label: 'Düse / Bett', third: true, placeholder: 'z. B. 220 °C / 60 °C' },
      { key: 'notiz', label: 'Notiz', type: 'textarea', rows: 2 },
    ],
    onSubmit: async (d) => { if (!d.name) { toast('Name fehlt', 'err'); return false; } m ? await store.update('materialien', m.id, d) : await store.add('materialien', d); },
    onDelete: m ? () => store.remove('materialien', m.id) : null,
  });
}
function viewMaterialien(v) {
  const L = S().legende || [], M = ui.mat, owned = ownedMatIds();
  const cnt = (m) => state.filamente.filter((f) => f.materialId === m.id && isActive(f)).length;
  const val = { name: (m) => m.name.toLowerCase(), preis: (m) => matPrice(m).value, spulen: cnt, ref: (m) => C.num(m.preisRef), hdt: (m) => C.num(m.hdt), zug: (m) => C.num(m.zug), biege: (m) => C.num(m.biege), schlag: (m) => C.num(m.schlag) };
  let list = state.materialien.filter((m) => M.filter === 'alle' || (M.filter === 'fav' ? m.favorit : M.filter === 'bestand' ? owned.has(m.id) : m.favorit || owned.has(m.id)));
  const f = val[M.sort] || val.name;
  list.sort((a, b) => { const x = f(a), y = f(b); return (typeof x === 'string' ? x.localeCompare(y, 'de') : x - y) * M.dir; });
  const th = (k, label, r = true) => `<th class="${r ? 'r' : ''} sortable ${M.sort === k ? 'on' : ''}" data-msort="${k}">${label}${M.sort === k ? (M.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  const u = (x, s) => (x !== '' && x !== undefined && x !== null ? dec(x, x % 1 ? 1 : 0) + ' ' + s : '');
  v.innerHTML = header('Materialien', `<button class="btn primary" data-act="mat-add">${icon('plus')} Material</button>`) + `
    <div class="toolbar"><div class="seg">${[['alle', 'Alle'], ['relevant', 'Favoriten & Bestand'], ['fav', '★ Favoriten'], ['bestand', 'Im Bestand']].map(([k, l]) => `<button class="${M.filter === k ? 'on' : ''}" data-mfilter="${k}">${l}</button>`).join('')}</div>
    <span class="muted small">Stern anklicken = Favorit. In Auswahllisten erscheinen nur Favoriten und Materialien, die du gerade besitzt.</span></div>
    <section class="card flush">${state.materialien.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th style="width:42px"></th>${th('name', 'Material', false)}${th('preis', 'Ø €/kg')}${th('spulen', 'Spulen')}${th('ref', 'Ref.-Preis')}${th('hdt', 'HDT')}${th('zug', 'Zug')}${th('biege', 'Biege')}${th('schlag', 'Schlag')}</tr></thead><tbody>
      ${list.map((m) => { const p = matPrice(m); const n = cnt(m);
        return `<tr class="click" data-act="mat-edit" data-id="${m.id}"><td><button class="star ${m.favorit ? 'on' : ''}" data-act="mat-fav" data-id="${m.id}" title="${m.favorit ? 'Favorit entfernen' : 'Als Favorit markieren'}">${m.favorit ? '★' : '☆'}</button></td><td><b>${esc(m.name)}</b></td><td class="r">${p.value ? eur(p.value) : '–'} ${p.source === 'manuell' ? '<span class="badge">manuell</span>' : ''}</td><td class="r">${n || ''}</td><td class="r">${m.preisRef ? eur(m.preisRef) : ''}</td><td class="r">${u(m.hdt, '°C')}</td><td class="r">${u(m.zug, 'MPa')}</td><td class="r">${u(m.biege, 'MPa')}</td><td class="r">${u(m.schlag, 'kJ/m²')}</td></tr>`; }).join('') || `<tr><td colspan="9" class="muted">Keine Materialien in dieser Ansicht.</td></tr>`}
    </tbody></table></div>` : empty('Noch keine Materialien.', `<button class="btn primary" data-act="seed">Startdaten laden</button>`)}</section>
    <section class="card"><div class="card-head"><h3>Legende</h3><button class="btn ghost sm" data-act="legend-edit">Bearbeiten</button></div>
      <dl class="legend">${L.map((l) => `<dt>${esc(l.k)}</dt><dd>${esc(l.d)}</dd>`).join('')}</dl></section>`;
  $$('[data-mfilter]', v).forEach((b) => (b.onclick = () => { M.filter = b.dataset.mfilter; saveUI(); render(); }));
  $$('[data-msort]', v).forEach((h) => (h.onclick = () => { const k = h.dataset.msort; M.dir = M.sort === k ? -M.dir : 1; M.sort = k; saveUI(); render(); }));
}

/* ================= Einstellungen ================= */
const KALK_FIELDS = [
  { section: 'Lohn & Strom' },
  { key: 'stundenlohn', label: 'Stundenlohn (dein Gehalt)', type: 'num', suffix: '€/h', third: true },
  { key: 'strompreis', label: 'Strompreis', type: 'num', suffix: '€/kWh', third: true },
  { key: 'standardLeistung', label: 'Ø Leistung Drucker (Standard)', type: 'num', suffix: 'W', third: true, help: 'pro Drucker unter Standorte überschreibbar' },
  { section: 'Aufschläge' },
  { key: 'verschleiss', label: 'Verschleiß / Abschreibung', type: 'num', suffix: '€/h', third: true, help: 'pro Druckstunde (0 = aus)' },
  { key: 'ausschuss', label: 'Ausschuss-Zuschlag Material', type: 'num', suffix: '%', third: true, help: 'Fehldrucke, Purge, Stützen' },
  { key: 'materialAufrunden', label: 'Materialkosten auf volle Euro aufrunden', type: 'checkbox', third: true },
  { section: 'Preis' },
  { key: 'standardGewinn', label: 'Standard-Gewinnziel', type: 'num', suffix: '%', third: true },
  { key: 'mwst', label: 'Umsatzsteuer', type: 'num', suffix: '%', third: true, help: '0 bei Kleinunternehmerregelung' },
  { key: 'preisRundung', label: 'Verkaufspreis runden', type: 'select', third: true, options: [{ value: 'none', label: 'nicht runden' }, { value: '90', label: 'auf ,90 (z. B. 21,90 €)' }, { value: '50', label: 'auf 0,50 €' }, { value: '1', label: 'auf volle Euro' }] },
  { section: 'Sonstiges' },
  { key: 'lowStock', label: '„Fast leer" ab', type: 'num', suffix: 'g', third: true },
  { key: 'firma', label: 'Name in der Kundenansicht', third: true },
  { key: 'firmaZusatz', label: 'Fußzeile Kundenansicht', third: true },
];

function viewEinstellungen(v) {
  const s = S();
  v.innerHTML = header('Einstellungen') + `
    <section class="card"><div class="card-head"><h3>Kalkulationsvariablen</h3><button class="btn primary" id="save-kalk">${icon('save')} Speichern</button></div>
      <form id="kalk-form"></form></section>
    <section class="card"><div class="card-head"><h3>Materialkosten</h3><span class="muted small">Ø aus deinem Bestand – trag einen Wert ein, um ihn fest zu überschreiben</span></div>
      ${state.materialien.length ? `<p class="muted small">Gezeigt werden Favoriten und Materialien im Bestand. Alle siehst du unter <a href="#/materialien">Materialien</a>.</p><table class="tbl"><thead><tr><th>Material</th><th class="r">Spulen mit Preis</th><th class="r">Ø Bestand</th><th class="r" style="width:180px">Manuell €/kg</th><th class="r">Wird verwendet</th></tr></thead><tbody>
      ${relevantMats().map((m) => { const p = matPrice(m); return `<tr><td>${m.favorit ? '★ ' : ''}${esc(m.name)}</td><td class="r">${p.count || '–'}</td><td class="r">${p.avg ? eur(p.avg) : '–'}</td>
        <td class="r"><div class="inp has-suf sm"><input data-override="${m.id}" inputmode="decimal" value="${m.preisOverride ? dec(m.preisOverride) : ''}" placeholder="auto"><span class="suf">€</span></div></td>
        <td class="r"><b>${p.value ? eur(p.value) : '–'}</b></td></tr>`; }).join('')}</tbody></table>` : '<p class="muted">Noch keine Materialien.</p>'}
    </section>
    <section class="card"><div class="card-head"><h3>Spulenarten <small class="muted">(Leergewicht fürs Wiegen)</small></h3><button class="btn ghost sm" id="sp-add">${icon('plus')} Spulenart</button></div>
      <div id="sp-list" class="sp-list">${(s.spulenarten || []).map((sp, i) => `<div class="sp-row"><input data-sp="${i}" data-k="name" value="${esc(sp.name)}"><div class="inp has-suf"><input data-sp="${i}" data-k="tara" inputmode="decimal" value="${esc(sp.tara)}"><span class="suf">g</span></div><button class="icon-btn" data-sp-del="${i}">${icon('trash')}</button></div>`).join('')}</div>
      <button class="btn sm" id="sp-save">Spulenarten speichern</button></section>
    <section class="card"><h3>Daten</h3>
      <div class="btn-row">
        <button class="btn" data-act="backup">${icon('down')} Backup herunterladen (JSON)</button>
        <label class="btn">${icon('up')} Backup einspielen<input type="file" accept=".json" hidden id="imp-json"></label>
        <label class="btn">${icon('up')} Filamente aus CSV importieren<input type="file" accept=".csv,.txt" hidden id="imp-csv"></label>
        <button class="btn" data-act="seed">Startdaten laden</button>
      </div>
      <p class="muted small">CSV-Import erkennt Spalten wie <i>Marke, Farbe, Material, Standort, Gewicht/Rest, Preis, Spulenart, Netto</i> – Komma oder Semikolon. Unbekannte Materialien und Standorte werden automatisch angelegt. So kannst du deine Glide-Tabelle exportieren und hier einlesen.</p>
    </section>
    <section class="card"><h3>Konto</h3>
      ${state.mode === 'demo' ? '<p>Demo-Modus – kein Konto. Trage deine Firebase-Konfiguration ein (siehe README).</p>' : `<p>Angemeldet als <b>${esc(state.user?.email)}</b></p><button class="btn" data-act="logout">${icon('logout')} Abmelden</button>`}
    </section>`;

  const kf = $('#kalk-form', v);
  kf.innerHTML = formHtml(KALK_FIELDS, s);
  $('#save-kalk', v).onclick = async () => { await store.saveSettings(readForm(kf, KALK_FIELDS)); toast('Einstellungen gespeichert'); };

  $$('[data-override]', v).forEach((i) => (i.onchange = async () => {
    await store.update('materialien', i.dataset.override, { preisOverride: i.value.trim() === '' ? '' : C.num(i.value) }); toast('Materialpreis gespeichert');
  }));

  const readSp = () => $$('.sp-row', v).map((row) => ({ name: $('[data-k=name]', row).value.trim(), tara: C.num($('[data-k=tara]', row).value) })).filter((x) => x.name);
  $('#sp-add', v).onclick = () => { $('#sp-list', v).insertAdjacentHTML('beforeend', `<div class="sp-row"><input data-k="name" placeholder="Name"><div class="inp has-suf"><input data-k="tara" inputmode="decimal" placeholder="0"><span class="suf">g</span></div><span></span></div>`); };
  $$('[data-sp-del]', v).forEach((b) => (b.onclick = () => b.closest('.sp-row').remove()));
  $('#sp-save', v).onclick = async () => { await store.saveSettings({ spulenarten: readSp() }); toast('Spulenarten gespeichert'); };

  $('#imp-json', v).onchange = (e) => importJSON(e.target.files[0]);
  $('#imp-csv', v).onchange = (e) => importCSV(e.target.files[0]);
}

/* ================= Import / Export ================= */
async function seed() {
  const have = new Set(state.materialien.map((m) => m.name.toLowerCase()));
  const haveL = new Set(state.standorte.map((l) => l.name.toLowerCase()));
  let n = 0;
  for (const m of SEED_MATERIALIEN) if (!have.has(m.name.toLowerCase())) { await store.add('materialien', m); n++; }
  for (const l of SEED_STANDORTE) if (!haveL.has(l.name.toLowerCase())) { await store.add('standorte', l); n++; }
  toast(n ? `${n} Einträge angelegt` : 'Alles schon vorhanden');
}

function backup() {
  const data = { version: 3, exportiert: new Date().toISOString(), settings: state.settings };
  ['filamente', 'standorte', 'materialien', 'kasse', 'kalkulationen'].forEach((c) => (data[c] = state[c]));
  download(`filament-backup-${today()}.json`, JSON.stringify(data, null, 2), 'application/json');
}

async function importJSON(file) {
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!(await confirmDialog('Backup einspielen? Materialien und Standorte mit gleichem Namen werden zusammengeführt, gleiche Einträge überschrieben – nichts wird doppelt angelegt.', 'Einspielen'))) return;
    const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, '');
    const map = {};
    let n = 0;
    for (const c of ['materialien', 'standorte']) for (const item of data[c] || []) {
      const { id, ...rest } = item;
      const hit = state[c].find((x) => norm(x.name) === norm(item.name));
      const target = hit ? hit.id : id;
      map[id] = target;
      await store.update(c, target, rest); n++;
    }
    const re = (v) => map[v] ?? v;
    for (const item of data.filamente || []) { const { id, ...rest } = item; rest.materialId = re(rest.materialId); rest.standortId = re(rest.standortId); await store.update('filamente', id, rest); n++; }
    for (const item of data.kasse || []) { const { id, ...rest } = item; await store.update('kasse', id, rest); n++; }
    for (const item of data.kalkulationen || []) {
      const { id, ...rest } = item;
      rest.druckerId = re(rest.druckerId);
      rest.positionen = (rest.positionen || []).map((p) => ({ ...p, quelle: p.quelle ? p.quelle.slice(0, 2) + re(p.quelle.slice(2)) : '' }));
      await store.update('kalkulationen', id, rest); n++;
    }
    if (data.settings) await store.saveSettings(data.settings);
    toast(`${n} Einträge importiert`);
  } catch (e) { console.error(e); toast('Import fehlgeschlagen: ' + e.message, 'err'); }
}

async function importCSV(file) {
  if (!file) return;
  const rows = parseCSV(await file.text());
  if (!rows.length) { toast('Keine Zeilen gefunden', 'err'); return; }
  const keys = Object.keys(rows[0]);
  const pick = (...names) => keys.find((k) => names.some((n) => k.toLowerCase().includes(n)));
  const col = { marke: pick('marke', 'brand', 'hersteller'), farbe: pick('farbe', 'color', 'colour'), material: pick('material', 'typ'), standort: pick('standort', 'ort', 'location', 'lager'),
    gewicht: pick('rest', 'gewicht', 'weight', 'menge'), preis: pick('preis', 'price', 'kosten'), spule: pick('spule', 'spool'), netto: pick('netto', 'füll', 'voll', 'net') };
  if (!(await confirmDialog(`${rows.length} Zeilen gefunden. Zuordnung: ${Object.entries(col).map(([k, v]) => `${k} ← ${v || '–'}`).join(', ')}. Importieren?`, 'Importieren'))) return;
  const ensure = async (colName, name, extra = {}) => {
    if (!name) return '';
    const hit = state[colName].find((x) => x.name.toLowerCase() === name.toLowerCase()) || ensure.cache[colName + name.toLowerCase()];
    if (hit) return hit.id || hit;
    const id = await store.add(colName, { name, ...extra }); ensure.cache[colName + name.toLowerCase()] = id; return id;
  };
  ensure.cache = {};
  let n = 0;
  for (const r of rows) {
    const v = (k) => (col[k] ? r[col[k]] : '');
    await store.add('filamente', {
      marke: v('marke'), farbe: v('farbe'), materialId: await ensure('materialien', v('material')), standortId: await ensure('standorte', v('standort'), { typ: 'lager' }),
      gewicht: C.num(v('gewicht'), 0), netto: C.num(v('netto'), 1000), preis: v('preis') ? C.num(v('preis')) : '', spulenart: v('spule'), farbcode: '#888888',
    }); n++;
  }
  toast(`${n} Filamente importiert`);
}

/* ================= Globale Klicks ================= */
document.addEventListener('click', async (e) => {
  const goMat = e.target.closest('[data-go-mat]'); if (goMat) { ui.fil = { ...ui.fil, material: goMat.dataset.goMat, standort: '' }; go('filamente'); return; }
  const goLoc = e.target.closest('[data-go-loc]');
  const a = e.target.closest('[data-act]');
  if (goLoc && !a) { ui.fil = { ...ui.fil, standort: goLoc.dataset.goLoc, material: '' }; go('filamente'); return; }
  if (!a) return;
  const id = a.dataset.id;
  switch (a.dataset.act) {
    case 'fil-add': filamentModal(null, ui.fil.standort ? { standortId: ui.fil.standort } : ui.fil.material ? { materialId: ui.fil.material } : {}); break;
    case 'fil-edit': if (!e.target.closest('[data-act="fil-weigh"]')) filamentModal(filById(id)); break;
    case 'fil-weigh': e.stopPropagation(); weighModal(filById(id)); break;
    case 'loc-add': standortModal(); break;
    case 'loc-edit': e.stopPropagation(); standortModal(locById(id)); break;
    case 'mat-add': materialModal(); break;
    case 'mat-edit': if (!e.target.closest('[data-act="mat-fav"]')) materialModal(matById(id)); break;
    case 'mat-fav': { e.stopPropagation(); const m = matById(id); await store.update('materialien', id, { favorit: !m.favorit }); break; }
    case 'alle-mats': ui.alleMats = a.checked; render(); break;
    case 'kasse-add': kasseModal(); break;
    case 'kasse-edit': kasseModal(state.kasse.find((k) => k.id === id)); break;
    case 'kasse-csv': download(`kassenbuch-${ui.kasse.jahr || 'alle'}.csv`, toCSV(ui.kasseList || [], [
      { label: 'Belegnummer', get: (k) => k.nr }, { label: 'Datum', get: (k) => dateDE(k.datum) }, { label: 'Belegtext', get: (k) => k.text }, { label: 'Kategorie', get: (k) => k.kategorie },
      { label: 'Zahlungsart', get: (k) => k.zahlung }, { label: 'Einnahme', get: (k) => (k.typ !== 'aus' ? dec(k.betrag) : '') }, { label: 'Ausgabe', get: (k) => (k.typ === 'aus' ? dec(k.betrag) : '') }]), 'text/csv'); break;
    case 'pos-add': ui.r.positionen.push({ quelle: '', gramm: '' }); render(); break;
    case 'pos-del': ui.r.positionen.splice(+a.dataset.i, 1); render(); break;
    case 'calc-new': ui.r = newDraft(); render(); break;
    case 'calc-save': await saveCalc(); break;
    case 'calc-customer': customerView(); break;
    case 'calc-book': await bookMaterial(); break;
    case 'calc-take': ui.r.vk = dec(a.dataset.p); render(); break;
    case 'calc-kasse': {
      const r = ui.r, preis = C.num(r.vk) || C.priceFor(computeDraft(r).res.gesamt, r.ziel, S().mwst, S().preisRundung).gerundet;
      kasseModal(null, { text: `Dienstleistung 3D-Druck: ${r.name || 'Kundenobjekt'}${r.kunde ? ' für ' + r.kunde : ''}`, betrag: preis, kategorie: 'Dienstleistung' }); break;
    }
    case 'calc-load': { if (e.target.closest('[data-act="calc-del"]')) break; const k = state.kalkulationen.find((x) => x.id === id); if (!k) break;
      ui.r = { ...newDraft(), ...k, positionen: (k.positionen || []).length ? k.positionen.map((p) => ({ ...p })) : [{ quelle: '', gramm: '' }], vk: k.vk ? dec(k.vk) : '' };
      if (route() !== 'rechner') go('rechner'); else { render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } break; }
    case 'calc-del': e.stopPropagation(); if (await confirmDialog('Kalkulation löschen?')) { await store.remove('kalkulationen', id); if (ui.r?.id === id) ui.r.id = null; } break;
    case 'legend-edit': formModal({ title: 'Legende', fields: [{ key: 'txt', label: 'Eine Zeile pro Eintrag: Kürzel = Beschreibung', type: 'textarea', rows: 8 }],
      values: { txt: (S().legende || []).map((l) => `${l.k} = ${l.d}`).join('\n') },
      onSubmit: (d) => store.saveSettings({ legende: d.txt.split('\n').map((l) => l.split('=')).filter((p) => p[0].trim()).map(([k, ...r]) => ({ k: k.trim(), d: r.join('=').trim() })) }) }); break;
    case 'seed': await seed(); break;
    case 'backup': backup(); break;
    case 'logout': try { await store.signOut(); ui.r = null; toast('Abgemeldet'); } catch (err) { toast('Abmelden fehlgeschlagen: ' + err.message, 'err'); } break;
  }
});

/* ================= Login ================= */
function renderLogin() {
  $('#app').innerHTML = `<div class="login"><form class="card" id="login">
    <div class="login-logo"><img src="assets/logo.png" alt="3D-Print Sebbel"></div><h2>Filament-Tracker</h2>
    <label class="field"><span>E-Mail</span><input name="email" type="email" autocomplete="username" required></label>
    <label class="field"><span>Passwort</span><input name="pw" type="password" autocomplete="current-password" required minlength="6"></label>
    <button class="btn primary block">Anmelden</button>
    <div class="login-links"><a href="#" data-l="signup">Konto erstellen</a><a href="#" data-l="reset">Passwort vergessen</a></div>
    <p class="err" id="lerr"></p></form></div>`;
  const f = $('#login'), err = $('#lerr');
  const msg = (e) => ({ 'auth/invalid-credential': 'E-Mail oder Passwort falsch.', 'auth/email-already-in-use': 'Für diese E-Mail gibt es schon ein Konto.', 'auth/weak-password': 'Passwort zu kurz (min. 6 Zeichen).', 'auth/operation-not-allowed': 'E-Mail/Passwort-Login ist in Firebase noch nicht aktiviert.' }[e.code] || e.message);
  f.onsubmit = async (e) => { e.preventDefault(); err.textContent = ''; try { await store.signIn(f.email.value, f.pw.value); } catch (x) { err.textContent = msg(x); } };
  $$('[data-l]', f).forEach((l) => (l.onclick = async (e) => {
    e.preventDefault(); err.textContent = '';
    if (!f.email.value) { err.textContent = 'Bitte zuerst E-Mail eingeben.'; return; }
    try {
      if (l.dataset.l === 'signup') { if (f.pw.value.length < 6) { err.textContent = 'Passwort mit mind. 6 Zeichen eingeben.'; return; } await store.signUp(f.email.value, f.pw.value); }
      else { await store.resetPassword(f.email.value); err.textContent = 'Mail zum Zurücksetzen verschickt.'; }
    } catch (x) { err.textContent = msg(x); }
  }));
}

/* ================= Start ================= */
let shell = false;
window.addEventListener('hashchange', () => { if (shell) { render(); window.scrollTo(0, 0); } });
(async () => {
  try {
    store = await initStore(() => shell && render(), (user) => {
      if (user) { if (!shell) { renderShell(); shell = true; } render(); }
      else { shell = false; renderLogin(); }
    });
  } catch (e) {
    console.error(e);
    $('#app').innerHTML = `<div class="login"><div class="card"><h2>Verbindung fehlgeschlagen</h2><p>${esc(e.message)}</p><p class="muted">Prüfe js/firebase-config.js und deine Internetverbindung.</p></div></div>`;
  }
})();
