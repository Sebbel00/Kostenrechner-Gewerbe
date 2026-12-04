// Reine Rechenfunktionen – keine Abhängigkeiten, leicht testbar.

export const DEFAULT_SETTINGS = {
  stundenlohn: 15,          // €/h für Arbeitszeit
  strompreis: 0.35,         // €/kWh
  standardLeistung: 260,    // W, falls Drucker keine eigene Leistung hat
  verschleiss: 0,           // €/Druckstunde (Düse, Riemen, Abschreibung …)
  ausschuss: 0,             // % Aufschlag auf Material (Fehldrucke, Stützen)
  materialAufrunden: true,  // Materialkosten auf volle Euro aufrunden
  standardGewinn: 100,      // % Ziel-Gewinn
  mwst: 0,                  // % (0 = Kleinunternehmer §19 UStG)
  preisRundung: 'none',     // 'none' | '90' | '50' | '1'
  lowStock: 250,            // g – ab hier "fast leer"
  firma: '3D-Print Sebbel',
  firmaZusatz: 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.',
  spulenarten: [
    { name: 'Bambu-Spule', tara: 250 },
    { name: 'Pappspule', tara: 140 },
    { name: 'Plastikspule', tara: 220 },
    { name: 'Refill', tara: 0 },
    { name: 'Sunlu Spool', tara: 160 },
  ],
  legende: [
    { k: 'HF', d: 'High Flowrate (schnelleres Drucken möglich)' },
    { k: '+', d: 'Einfacher zu drucken durch Zusätze im Material' },
    { k: 'CF', d: 'Carbonfaserverstärkt' },
    { k: 'GF', d: 'Glasfaserverstärkt' },
  ],
};

export const num = (v, fallback = 0) => {
  if (v === null || v === undefined || v === '') return fallback;
  if (typeof v === 'number') return isFinite(v) ? v : fallback;
  const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) ? n : fallback;
};

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** €/kg einer Spule (Kaufpreis bezogen auf Nettogewicht) */
export function spoolPricePerKg(f) {
  const price = num(f.preis), net = num(f.netto, 1000);
  if (price <= 0 || net <= 0) return null;
  return (price / net) * 1000;
}

/** Ø €/kg eines Materials aus dem Bestand; manueller Override hat Vorrang */
export function materialPricePerKg(material, filaments) {
  if (!material) return { value: 0, source: 'none', count: 0 };
  const vals = filaments
    .filter((f) => f.materialId === material.id)
    .map(spoolPricePerKg)
    .filter((v) => v !== null);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const override = num(material.preisOverride, 0);
  if (override > 0) return { value: override, avg, source: 'manuell', count: vals.length };
  if (vals.length) return { value: avg, avg, source: 'bestand', count: vals.length };
  return { value: 0, avg: 0, source: 'none', count: 0 };
}

export function roundPrice(p, mode) {
  if (p <= 0) return p;
  switch (mode) {
    case '90': { const b = Math.floor(p); return b + 0.9 >= p ? b + 0.9 : b + 1.9; }
    case '50': return Math.ceil(p * 2) / 2;
    case '1': return Math.ceil(p);
    default: return round2(p);
  }
}

/**
 * input: { positionen:[{gramm, preisProKg}], stunden, minuten, zusatz, versand, leistung }
 */
export function calculate(input, s) {
  const st = { ...DEFAULT_SETTINGS, ...s };
  let material = (input.positionen || []).reduce(
    (sum, p) => sum + (num(p.gramm) / 1000) * num(p.preisProKg), 0);
  material *= 1 + num(st.ausschuss) / 100;
  if (st.materialAufrunden && material > 0) material = Math.ceil(round2(material));
  const stunden = num(input.stunden);
  const leistung = num(input.leistung) || num(st.standardLeistung);
  const strom = stunden * (leistung / 1000) * num(st.strompreis);
  const verschleiss = stunden * num(st.verschleiss);
  const arbeit = (num(input.minuten) / 60) * num(st.stundenlohn);
  const zusatz = num(input.zusatz) + num(input.versand);
  const parts = {
    material: round2(material), strom: round2(strom), verschleiss: round2(verschleiss),
    arbeit: round2(arbeit), zusatz: round2(zusatz),
  };
  const gesamt = round2(Object.values(parts).reduce((a, b) => a + b, 0));
  return { ...parts, gesamt };
}

export function profitFor(gesamt, verkaufspreis, mwst = 0) {
  const netto = num(verkaufspreis) / (1 + num(mwst) / 100);
  const gewinn = round2(netto - gesamt);
  return { netto: round2(netto), gewinn, prozent: gesamt > 0 ? (gewinn / gesamt) * 100 : 0 };
}

export function priceFor(gesamt, zielProzent, mwst = 0, rundung = 'none') {
  const netto = gesamt * (1 + num(zielProzent) / 100);
  const brutto = netto * (1 + num(mwst) / 100);
  return { gewinn: round2(netto - gesamt), netto: round2(netto), brutto: round2(brutto), gerundet: roundPrice(brutto, rundung) };
}
