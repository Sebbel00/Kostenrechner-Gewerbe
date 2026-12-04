// Startdaten – übernommen aus der bisherigen App (Materialien-Tabelle & Standorte).
// preisRef = Referenzpreis aus der alten Tabelle, hdt in °C, Festigkeiten in MPa, schlag in kJ/m².
const m = (name, preisRef, hdt, zug, biege, schlag) => ({ name, preisRef, hdt, zug, biege, schlag });

export const SEED_MATERIALIEN = [
  m('PLA', 40, 57, 35, 76, 26.6),
  m('PLA+', 44, 55, 45, 70, 10.0),
  m('PLA Matte', 46, 58, 30, 53, 19.2),
  m('PLA Silk+', 51.98, 66, 33, 75, 18.5),
  m('PLA Silk Multi-Color', 56, '', '', '', ''),
  m('PLA Wood', 55.98, 57, 26, 2780, 15.7),
  m('PLA Metal', 56, 62, 34, 66, 58.9),
  m('PLA Marble', 56, 56, 33, 75, 24.0),
  m('Recycling PLA', 18.4, '', '', '', ''),
  m('PETG', 48, 70, 35, 60, 12.0),
  m('PETG HF', 50, 69, 34, 64, 31.5),
  m('PETG Translucent', 50, 74, 33, 68, 37.4),
  m('PETG-CF', 72, 74, 35, 70, 41.2),
  m('ABS', 52, 87, 33, 62, 39.0),
  m('ABS-GF', 64, 99, 36, 68, 14.5),
  m('ASA', 64, 100, 37, 65, 41.0),
  m('ASA-CF', 78, 110, 34, 72, 14.0),
  m('PC', 90, 117, 55, 108, 34.8),
  m('TPU 95A HF', 90, '', 27, '', ''),
  m('PA6-GF', 130, 186, 102, 151, 40.3),
  m('PA6-CF', 90, 186, 102, 151, 40.3),
  m('PET-CF', 100, 205, 74, 131, 36.0),
  m('PAHT-CF', 108, 194, 92, 125, 57.5),
  m('PPA-CF', 312, 227, 168, 208, 41.7),
  m('PPS-CF', 268, 268, 87, 142, 27.8),
];

export const SEED_STANDORTE = [
  { name: 'Filamentregal', beschreibung: 'Keller bei mir daheim', typ: 'lager' },
  { name: 'A1 Melty', beschreibung: 'Keller bei mir daheim', typ: 'drucker', leistung: '' },
  { name: 'P1S Melty', beschreibung: 'Keller bei mir daheim', typ: 'drucker', leistung: '' },
  { name: 'A1 JUZ', beschreibung: 'Drucker im JUZ', typ: 'drucker', leistung: '' },
  { name: 'Warenkorb', beschreibung: 'Einkaufsliste – noch zu bestellen', typ: 'einkauf' },
];
