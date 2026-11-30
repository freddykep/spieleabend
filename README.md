# MIPS TP2 – Spieleabend-Challenge

Mobile-first Web-App für den Spieleabend des Teams **MIPS TP2**: Teilnehmer registrieren sich, reichen Spielergebnisse ein, der Admin prüft und bestätigt sie, die Rangliste wird zum gewünschten Zeitpunkt veröffentlicht und am Ende gibt es eine Siegerehrung für Beamer/TV.

- **Next.js** (App Router, TypeScript) · **Drizzle ORM** · **Neon PostgreSQL** · Hosting auf **Vercel**
- Ausschließlich **individuelle** Teilnehmer und Punktestände – es gibt keine Teams.
- Design im Markant-Stil (Rot `#EB002D`, Weinrot `#5A0037`, Blau `#7896BE`, Arial) mit eigenem MIPS-TP2-Logo (SVG-Komponente `src/components/Logo.tsx`; Varianten `main`, `compact`, `icon`, `winner`; Favicon `src/app/icon.svg`).

> Das offizielle Markant-Logo ist **nicht** enthalten. Wenn du es einbinden möchtest, lege die freigegebene Datei unter `public/` ab.

## Seiten

| URL | Zweck |
| --- | --- |
| `/` | Anmeldung/Registrierung, Ergebnis eintragen, eigene Einreichungen, Rangliste (nach Veröffentlichung) |
| `/reset` | Passwort mit Admin-Code zurücksetzen |
| `/admin` | Admin-Bereich (eigenes Passwort, unabhängig von Teilnehmerkonten) |
| `/siegerehrung` | Siegerehrung (erst nach Freigabe durch den Admin; Admin sieht eine Vorschau) |

## Lokale Entwicklung

```bash
npm install
cp .env.example .env.local   # Werte eintragen
npm run db:migrate           # Migrationen auf die Neon-Datenbank anwenden
npm run dev
```

Umgebungsvariablen (nie ins Repository einchecken – `.env*` ist in `.gitignore`):

| Variable | Beschreibung |
| --- | --- |
| `DATABASE_URL` | Neon-Connection-String (gepoolt, `sslmode=require`) |
| `SESSION_SECRET` | Zufallswert, mind. 32 Zeichen (`openssl rand -base64 48`) |
| `ADMIN_PASSWORD` | Passwort für `/admin` |
| `APP_URL` | Produktions-URL für Teilnahme-Link und QR-Code, z. B. `https://mips-tp2.vercel.app`. Lokale Adressen werden nie verwendet; ohne Wert fällt die App auf `VERCEL_PROJECT_PRODUCTION_URL` zurück. |

## Deployment (Vercel + Neon + GitHub)

1. Repository auf GitHub anlegen und pushen (`git remote add origin … && git push -u origin main`).
2. In Vercel: **Add New → Project**, das GitHub-Repository importieren. Jeder Push auf den Produktions-Branch deployt automatisch.
3. Neon anbinden: Im Vercel-Projekt unter **Storage / Marketplace** die *Neon*-Integration hinzufügen (setzt `DATABASE_URL`) oder die Connection-String manuell als Umgebungsvariable eintragen.
4. Umgebungsvariablen `SESSION_SECRET`, `ADMIN_PASSWORD`, `APP_URL` setzen (Production).
5. Deployen. Der Build-Befehl `vercel-build` führt `drizzle-kit migrate` automatisch vor `next build` aus, die Datenbank wird also bei jedem Deploy migriert.

Schemaänderungen: `src/lib/db/schema.ts` anpassen → `npm run db:generate` → generierte SQL-Datei in `drizzle/` committen.

## Ablauf am Spieleabend

1. `/admin` → **Spiele**: Spiele anlegen und Punkte je Platzierung festlegen (leer = Platzierung wird nicht angeboten). Beispiel Hitster 10/6/3/0, Activity 3 (Platz 1) / 0 (Verloren).
2. **Veröffentlichung**: QR-Code anzeigen/drucken, Teilnehmer scannen und registrieren sich.
3. Teilnehmer reichen Ergebnisse ein → **Prüfung**: bestätigen, ablehnen oder korrigieren. Nur bestätigte Ergebnisse zählen. Punkte werden serverseitig aus der Spielkonfiguration berechnet; Änderungen an der Punktevergabe wirken auf bereits bestätigte Ergebnisse dieses Spiels.
4. **Veröffentlichung**: Rangliste freigeben/zurücknehmen, am Ende die Siegerehrung freigeben und `/siegerehrung` auf dem Beamer öffnen (Vollbild-Button, Konfetti beim Start).
5. Passwort vergessen: **Teilnehmer → Passwort zurücksetzen** zeigt einmalig einen 6-stelligen Code (15 Min. gültig, max. 5 Fehlversuche), den der Teilnehmer unter `/reset` einlöst.

## Sicherheit

- Passwörter: bcrypt. Reset-Codes: HMAC-SHA256 (mit `SESSION_SECRET`), einmalig, 15 Min., Fehlversuche begrenzt.
- Sessions: signierte JWTs in HttpOnly-/SameSite=Lax-Cookies (`Secure` in Produktion). Teilnehmer- (`mips_session`) und Admin-Session (`mips_admin`) sind vollständig getrennt; ein Passwort-Reset oder eine Sperre macht bestehende Teilnehmer-Sessions ungültig.
- Alle `/api/admin/*`-Routen prüfen serverseitig die Admin-Session. Rangliste und Siegerehrung liefern ohne Veröffentlichung/Freigabe `403` – auch bei direktem API-Aufruf.
- Rate-Limiting (Datenbank-gestützt) für Registrierung, Login, Admin-Login und Passwort-Reset.
- Eingaben werden mit Zod validiert, Datenbankzugriffe laufen über parametrisierte Drizzle-Queries. Benutzernamen sind per Unique-Index auf der kleingeschriebenen Spalte `username_lower` eindeutig. Doppelklicks beim Einreichen werden serverseitig abgefangen.
- Änderungen an Ergebnissen werden in `submission_log` protokolliert.

Mehrfachteilnahme: Teilnehmer können an jedem Spiel beliebig oft teilnehmen (z. B. mehrere Runden Activity). Jede bestätigte Runde zählt einzeln. Nur ein identisches Ergebnis innerhalb von 60 Sekunden wird als versehentlicher Doppelklick abgewiesen.

## Tests

`scripts/e2e.mjs` testet die wichtigsten Abläufe (Registrierung, Eindeutigkeit, Einreichen, Prüfung, Punkteberechnung, Veröffentlichung, Reset, Sperren, Rate-Limits, QR) gegen eine laufende Instanz:

```bash
BASE_URL=http://localhost:3000 ADMIN_PASSWORD=… node scripts/e2e.mjs
```

Der Test legt Daten mit dem Präfix `e2e` an und löscht sie wieder. Nicht gegen die Produktionsdatenbank während des Events ausführen. Für lokale Tests ohne Neon kann `NEON_HTTP_ENDPOINT` auf einen Neon-HTTP-Proxy zeigen (wird in Produktion ignoriert).
