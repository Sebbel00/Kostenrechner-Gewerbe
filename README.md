# Filament-Tracker · 3D-Print Sebbel

Statische Web-App (HTML/CSS/JS, kein Build-Schritt) für GitHub Pages mit Firebase-Login und Firestore-Datenbank.

**Seiten:** Übersicht · Filamente · Standorte · Kostenrechner · Kassenbuch · Materialien · Einstellungen

Solange `js/firebase-config.js` leer ist, läuft die App im **Demo-Modus**. Die Daten liegen dann nur im Browser (localStorage). So kannst du alles ausprobieren, bevor Firebase eingerichtet ist.

---

## 1. Firebase einrichten (ca. 10 Minuten, kostenloser Spark-Tarif reicht)

1. <https://console.firebase.google.com> → **Projekt hinzufügen** → Name z. B. `sebbel-filament` (Google Analytics brauchst du nicht).
2. **Build → Authentication → Jetzt starten → Anmeldemethode: E-Mail/Passwort → aktivieren**.
3. **Build → Firestore Database → Datenbank erstellen** → Standort `eur3 (europe-west)` → *Produktionsmodus*.
4. Bei Firestore auf den Tab **Regeln** gehen, den Inhalt von `firestore.rules` einfügen und **Veröffentlichen** klicken.
5. **Projekteinstellungen (Zahnrad) → Allgemein → Deine Apps → Web-App `</>`** → Namen vergeben (Hosting *nicht* anhaken) → den angezeigten `firebaseConfig`-Block kopieren.
6. Die Werte in `js/firebase-config.js` eintragen.

> Die Firebase-Web-Konfiguration ist **kein Geheimnis**. Sie darf öffentlich auf GitHub liegen. Geschützt werden die Daten durch die Firestore-Regeln: Jede/r sieht nur die eigenen Daten unter `users/{uid}`.

## 2. Auf GitHub Pages veröffentlichen

1. Neues Repository anlegen, z. B. `filament-tracker` (öffentlich, oder privat mit GitHub Pro).
2. Alle Dateien aus diesem Ordner hochladen (inkl. der leeren Datei `.nojekyll`).
3. Im Repository: **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`** → Save.
4. Nach ca. 1 Minute ist die App unter `https://<dein-name>.github.io/filament-tracker/` erreichbar.
5. **Wichtig:** In Firebase unter **Authentication → Einstellungen → Autorisierte Domains** die Domain `<dein-name>.github.io` hinzufügen (und ggf. `tools.3dprintsebbel.de`).

### Eigene Subdomain (optional)
Zum Beispiel `filament.3dprintsebbel.de`: Unter Settings → Pages → *Custom domain* eintragen. Bei IONOS einen **CNAME**-Eintrag `filament` → `<dein-name>.github.io` anlegen. Danach die Domain auch in Firebase unter *Autorisierte Domains* eintragen.

## 3. Erster Start

1. Seite öffnen → E-Mail + Passwort eingeben → **Konto erstellen** (einmalig).
2. **Übersicht → „Startdaten laden"** legt deine Materialtabelle (mit Festigkeitswerten) und deine Standorte (A1 JUZ, A1 Melty, P1S Melty, Filamentregal, Warenkorb) an.
3. **Einstellungen → Kalkulationsvariablen** prüfen (Stundenlohn, Strompreis, Druckerleistung …).
4. Filamente anlegen oder per **CSV-Import** aus Glide übernehmen (Glide: Daten-Editor → Tabelle → Export CSV).

Wenn du willst, dass sich niemand sonst registrieren kann: Nach dem Anlegen deines Kontos in Firebase *Authentication → Einstellungen → Nutzeraktionen → „Registrierung aktivieren"* ausschalten. Fremde könnten ohnehin nur ein leeres eigenes Konto sehen.

---

## So rechnet der Kostenrechner

| Posten | Formel |
|---|---|
| Material | Σ (Gramm ÷ 1000 × €/kg) × (1 + Ausschuss %), optional auf volle € aufgerundet |
| Strom | Druckstunden × Leistung (W) ÷ 1000 × Strompreis |
| Verschleiß | Druckstunden × €/h (Standard 0) |
| Arbeit | Arbeitsminuten ÷ 60 × Stundenlohn |
| Zusatz | Zusatzmaterial + Versand |
| Nötiger Preis | Gesamtkosten × (1 + Gewinn %) × (1 + USt %), optional gerundet |

**€/kg pro Material** = Durchschnitt (Kaufpreis ÷ Füllgewicht) über alle Spulen dieses Materials, die einen Preis haben. Unter *Einstellungen → Materialkosten* lässt sich der Wert pro Material fest überschreiben. Wählst du im Rechner eine **bestimmte Spule**, wird deren Preis genommen, und der Verbrauch kann direkt abgebucht werden.

## Dateien

```
index.html
css/style.css
js/app.js              Seiten & Logik
js/calc.js             Rechenformeln + Standard-Einstellungen
js/db.js               Firebase / Demo-Speicher
js/ui.js               Formulare, Modals, CSV
js/seed.js             Startdaten (Materialien, Standorte)
js/firebase-config.js  ← hier deine Firebase-Daten
firestore.rules        Sicherheitsregeln für Firestore
assets/logo.svg        Logo (durch eigenes ersetzen, gleicher Dateiname)
```

## Datenmodell (Firestore)

```
users/{uid}/filamente/{id}      marke, farbe, farbcode, materialId, standortId, spulenart, gewicht, netto, preis, kaufdatum, shop, bild, notiz
users/{uid}/standorte/{id}      name, typ (lager|drucker|einkauf), beschreibung, leistung, bild
users/{uid}/materialien/{id}    name, preisOverride, preisRef, hdt, zug, biege, schlag, duese, notiz
users/{uid}/kasse/{id}          nr, datum, typ (ein|aus), text, betrag, kategorie, zahlung
users/{uid}/kalkulationen/{id}  name, kunde, positionen[], druckerId, stunden, minuten, arbeit, zusatz, versand, vk, ziel, ergebnis
users/{uid}/meta/settings       alle Kalkulationsvariablen, Spulenarten, Legende
```

Bilder werden beim Hochladen auf max. 480 px verkleinert und direkt im Dokument gespeichert. Firebase Storage (kostenpflichtiger Blaze-Tarif) wird deshalb nicht gebraucht. Alternativ kann eine Bild-URL eingefügt werden.
