// End-to-End-Smoke-Test gegen eine laufende Instanz:
//   BASE_URL=http://localhost:3000 ADMIN_PASSWORD=... node scripts/e2e.mjs
// ACHTUNG: legt Testdaten (Spiele/Teilnehmer mit Präfix "e2e") an und räumt sie am Ende wieder auf.
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ADMIN_PW = process.env.ADMIN_PASSWORD;
if (!ADMIN_PW) throw new Error("ADMIN_PASSWORD fehlt");

let failed = 0;
const ok = (cond, name, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  " + extra}`);
  if (!cond) failed++;
};

class Client {
  jar = {};
  async call(method, path, data) {
    const res = await fetch(BASE + path, {
      method,
      headers: {
        ...(data !== undefined ? { "content-type": "application/json" } : {}),
        cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join("; "),
        "x-forwarded-for": this.ip ?? "10.0.0.1",
      },
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair, ...attrs] = c.split(";");
      const [k, ...v] = pair.split("=");
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(attrs.join(";")) || v.join("=") === "") delete this.jar[k];
      else this.jar[k] = v.join("=");
      this.lastCookieAttrs = attrs.join(";");
    }
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  }
}

const tag = Date.now().toString(36);
const admin = new Client(); admin.ip = "10.1.0.1";
const alice = new Client(); alice.ip = "10.1.0.2";
const bob = new Client(); bob.ip = "10.1.0.3";
const anon = new Client(); anon.ip = "10.1.0.4";
const A = `e2eAlice${tag}`, B = `e2eBob${tag}`, ME = `e2eAdminPlayer${tag}`;

// ── Admin ──
let r = await admin.call("POST", "/api/admin/login", { password: "falsch" });
ok(r.status === 401, "Admin-Login mit falschem Passwort wird abgelehnt");
r = await admin.call("POST", "/api/admin/login", { password: ADMIN_PW });
ok(r.status === 200, "Admin-Login erfolgreich");
ok(/HttpOnly/i.test(admin.lastCookieAttrs) && /SameSite=lax/i.test(admin.lastCookieAttrs), "Admin-Cookie ist HttpOnly + SameSite", admin.lastCookieAttrs);

r = await admin.call("POST", "/api/admin/games", { name: `e2e Hitster ${tag}`, description: "t", icon: "🎵", active: true, pointsFirst: 10, pointsSecond: 6, pointsThird: 3, pointsOther: 1, pointsLoss: 0 });
ok(r.status === 201, "Spiel anlegen (Hitster)");
const hitster = r.body;
r = await admin.call("POST", "/api/admin/games", { name: `e2e Activity ${tag}`, description: "", active: true, pointsFirst: 3, pointsSecond: null, pointsThird: null, pointsOther: null, pointsLoss: 0 });
const activity = r.body;
ok(r.status === 201 && activity.pointsSecond === null, "Spiel anlegen (Activity, nur Gewonnen/Verloren)");

// ── Registrierung ──
r = await alice.call("POST", "/api/auth/register", { username: A, password: "secret1", passwordConfirm: "secret1" });
ok(r.status === 201, "Registrierung Alice");
r = await anon.call("POST", "/api/auth/register", { username: A.toUpperCase(), password: "secret1", passwordConfirm: "secret1" });
ok(r.status === 409, "Gleicher Name in anderer Schreibweise ist vergeben", JSON.stringify(r));
r = await anon.call("POST", "/api/auth/register", { username: B, password: "secret1", passwordConfirm: "different" });
ok(r.status === 400, "Passwortbestätigung wird geprüft");
r = await bob.call("POST", "/api/auth/register", { username: B, password: "secret2", passwordConfirm: "secret2" });
ok(r.status === 201, "Registrierung Bob");

// Admin spielt selbst mit: beide Sessions parallel
const me = new Client(); me.jar = { ...admin.jar }; me.ip = "10.1.0.5";
r = await me.call("POST", "/api/auth/register", { username: ME, password: "secret3", passwordConfirm: "secret3" });
ok(r.status === 201 && me.jar.mips_admin && me.jar.mips_session, "Admin kann parallel Teilnehmer sein (zwei getrennte Sessions)");
r = await alice.call("GET", "/api/admin/games");
ok(r.status === 401, "Teilnehmer hat keinen Admin-Zugriff");
r = await anon.call("GET", "/api/games");
ok(r.status === 401, "Spieleliste nur angemeldet");

// ── Einreichen ──
r = await alice.call("GET", "/api/games");
ok(r.status === 200 && r.body.find((g) => g.id === activity.id)?.options.length === 2, "Angebotene Platzierungen folgen der Spielkonfiguration");
ok(!JSON.stringify(r.body).includes("points"), "Spieleliste enthält keine Punktewerte für Teilnehmer");
r = await alice.call("POST", "/api/submissions", { gameId: activity.id, placement: "second" });
ok(r.status === 400, "Nicht angebotene Platzierung wird abgelehnt");
r = await alice.call("POST", "/api/submissions", { gameId: hitster.id, placement: "first" });
ok(r.status === 201 && r.body.status === "pending", "Ergebnis eingereicht (ausstehend)");
const subA = r.body.id;
r = await alice.call("POST", "/api/submissions", { gameId: hitster.id, placement: "first" });
ok(r.status === 409, "Identische Einreichung binnen 60 s (Doppelklick) wird abgewiesen");
r = await alice.call("POST", "/api/submissions", { gameId: hitster.id, placement: "third" });
ok(r.status === 201, "Mehrfachteilnahme: weiteres Ergebnis für dasselbe Spiel möglich");
const subA2 = r.body.id;
r = await bob.call("POST", "/api/submissions", { gameId: hitster.id, placement: "second" });
const subB = r.body.id;
r = await alice.call("GET", "/api/auth/me");
ok(r.body.user.points === undefined, "Punktestand ist vor Veröffentlichung nicht abrufbar");
r = await alice.call("GET", "/api/submissions");
ok(r.body.length > 0 && r.body.every((x) => !("points" in x)), "Einreichungen enthalten vor Veröffentlichung keine Punkte");

// ── Sichtbarkeit vor Veröffentlichung ──
r = await alice.call("GET", "/api/leaderboard");
ok(r.status === 403, "Rangliste vor Veröffentlichung gesperrt (direkter API-Aufruf)");
r = await anon.call("GET", "/api/ceremony");
ok(r.status === 403, "Siegerehrung vor Freigabe gesperrt");
r = await alice.call("PATCH", `/api/admin/submissions/${subA}`, { status: "confirmed" });
ok(r.status === 401, "Teilnehmer kann nicht selbst bestätigen");

// ── Prüfung ──
r = await admin.call("PATCH", `/api/admin/submissions/${subA}`, { status: "confirmed" });
ok(r.status === 200 && r.body.points === 10, "Bestätigung berechnet Punkte serverseitig (10)", JSON.stringify(r));
r = await admin.call("PATCH", `/api/admin/submissions/${subB}`, { status: "confirmed" });
ok(r.body?.points === 6, "Platz 2 = 6 Punkte");
r = await admin.call("PATCH", `/api/admin/submissions/${subA2}`, { status: "confirmed" });
r = await admin.call("GET", "/api/admin/standings");
ok(r.body.find((s) => s.username === A)?.total === 13 && r.body.find((s) => s.username === A)?.played === 2, "Mehrere bestätigte Runden eines Spiels summieren sich (10 + 3)");
r = await admin.call("PATCH", `/api/admin/submissions/${subA2}`, { status: "rejected" });
r = await admin.call("PATCH", `/api/admin/submissions/${subA}`, { placement: "third" });
ok(r.status === 200 && r.body.points === 3, "Nachträgliche Korrektur berechnet neu (3)");
r = await admin.call("PATCH", `/api/admin/submissions/${subA}`, { placement: "first" });
r = await admin.call("PATCH", `/api/admin/submissions/${subB}`, { participantId: "00000000-0000-4000-8000-000000000000" });
ok(r.status >= 400, "Ungültige Teilnehmerzuordnung wird nicht stillschweigend akzeptiert", String(r.status));
r = await admin.call("GET", "/api/admin/standings");
const standings = r.body;
ok(standings.find((s) => s.username === A)?.total === 10 && standings.find((s) => s.username === B)?.total === 6, "Admin-Wertung korrekt");
ok(standings.find((s) => s.username === A).rank < standings.find((s) => s.username === B).rank, "Rangfolge nach Punkten");

// ── Veröffentlichung ──
r = await admin.call("PATCH", "/api/admin/settings", { published: true });
ok(r.body?.published === true, "Veröffentlichung aktiviert");
r = await alice.call("GET", "/api/leaderboard");
ok(r.status === 200 && r.body[0].username === A && r.body[0].total === 10, "Rangliste nach Veröffentlichung sichtbar");
ok(!JSON.stringify(r.body).includes('"id"') && !JSON.stringify(r.body).includes("passwordHash"), "Rangliste leakt keine IDs/Hashes");
ok(r.body[0].results.length > 0 && r.body[0].results.every((x) => typeof x.points === "number"), "Nach Veröffentlichung zeigt die Rangliste Punkte je Spiel");
const mine = await alice.call("GET", "/api/submissions");
ok(mine.body.some((x) => x.status === "confirmed" && typeof x.points === "number"), "Nach Veröffentlichung sehen Teilnehmer ihre Punkte je Ergebnis");
const meNow = await alice.call("GET", "/api/auth/me");
ok(meNow.body.user.points === 10, "Nach Veröffentlichung ist der persönliche Punktestand sichtbar (10)");
const gl = await alice.call("GET", "/api/games");
ok(!JSON.stringify(gl.body).includes("points"), "Spieleliste zeigt auch nach Veröffentlichung keine Punktewerte je Platzierung");
r = await anon.call("GET", "/api/leaderboard");
ok(r.status === 401, "Rangliste nur für angemeldete Teilnehmer");
await admin.call("PATCH", "/api/admin/settings", { published: false });
r = await alice.call("GET", "/api/leaderboard");
ok(r.status === 403, "Veröffentlichung ist zurücknehmbar");

// ── Siegerehrung ──
await admin.call("PATCH", "/api/admin/settings", { ceremony: true });
r = await anon.call("GET", "/api/ceremony");
ok(r.status === 200 && r.body.standings.length > 0, "Siegerehrung nach Freigabe abrufbar");
await admin.call("PATCH", "/api/admin/settings", { ceremony: false });

// ── Passwort-Reset ──
const people = (await admin.call("GET", "/api/admin/participants")).body;
const aliceId = people.find((p) => p.username === A).id;
r = await admin.call("POST", `/api/admin/participants/${aliceId}/reset`);
const code = r.body.code;
ok(r.status === 200 && /^\d{6}$/.test(code), "Reset-Code (6 Ziffern) erzeugt");
const wrong = code === "000000" ? "111111" : "000000";
r = await anon.call("POST", "/api/auth/reset", { username: A, code: wrong, password: "newsecret", passwordConfirm: "newsecret" });
ok(r.status === 400, "Falscher Code wird abgelehnt");
r = await anon.call("POST", "/api/auth/reset", { username: A, code, password: "newsecret", passwordConfirm: "newsecret" });
ok(r.status === 200, "Richtiger Code setzt neues Passwort");
r = await anon.call("POST", "/api/auth/reset", { username: A, code, password: "again123", passwordConfirm: "again123" });
ok(r.status === 400, "Code ist nur einmal verwendbar");
r = await alice.call("GET", "/api/auth/me");
ok(r.body.user === null, "Alte Session ist nach Reset ungültig");
r = await alice.call("POST", "/api/auth/login", { username: A, password: "secret1" });
ok(r.status === 401, "Altes Passwort ist ungültig");
r = await alice.call("POST", "/api/auth/login", { username: A.toLowerCase(), password: "newsecret" });
ok(r.status === 200 && r.body.username === A, "Login mit neuem Passwort (Groß-/Kleinschreibung egal)");
r = await alice.call("GET", "/api/auth/me");
const kept = (await admin.call("GET", "/api/admin/standings")).body.find((s) => s.username === A);
ok(r.body.user?.username === A && kept.total === 10, "Konto und Punkte bleiben nach Reset erhalten");
// Fehlversuche begrenzen den Code
r = await admin.call("POST", `/api/admin/participants/${aliceId}/reset`);
const code2 = r.body.code; const bad = code2 === "123456" ? "654321" : "123456";
let last;
for (let i = 0; i < 6; i++) last = await anon.call("POST", "/api/auth/reset", { username: A, code: bad, password: "xxxxxx", passwordConfirm: "xxxxxx" });
r = await anon.call("POST", "/api/auth/reset", { username: A, code: code2, password: "xxxxxx", passwordConfirm: "xxxxxx" });
ok(r.status !== 200, "Nach zu vielen Fehlversuchen ist der Code gesperrt", JSON.stringify(r));

// ── Sperren ──
const bobId = people.find((p) => p.username === B).id;
await admin.call("PATCH", `/api/admin/participants/${bobId}`, { blocked: true });
r = await bob.call("GET", "/api/auth/me");
ok(r.body.user === null, "Gesperrter Teilnehmer ist sofort abgemeldet");
r = await bob.call("POST", "/api/auth/login", { username: B, password: "secret2" });
ok(r.status === 403, "Gesperrter Teilnehmer kann sich nicht anmelden");

// ── Brute-Force-Schutz ──
const brute = new Client(); brute.ip = "10.9.9.9";
let got429 = false;
for (let i = 0; i < 12; i++) { r = await brute.call("POST", "/api/auth/login", { username: A, password: "wrong" + i }); if (r.status === 429) got429 = true; }
ok(got429, "Login-Rate-Limit greift (429)");
let adm429 = false;
for (let i = 0; i < 9; i++) { r = await brute.call("POST", "/api/admin/login", { password: "x" + i }); if (r.status === 429) adm429 = true; }
ok(adm429, "Admin-Login-Rate-Limit greift (429)");

// ── QR ──
const qr = await fetch(BASE + "/api/admin/qr", { headers: { cookie: `mips_admin=${admin.jar.mips_admin}` } });
const svg = await qr.text();
ok(qr.status === 200 && svg.includes("<svg"), "QR-Code (SVG) wird erzeugt");

// ── Aufräumen ──
for (const p of (await admin.call("GET", "/api/admin/participants")).body.filter((p) => p.username.startsWith("e2e") && p.username.endsWith(tag)))
  await admin.call("DELETE", `/api/admin/participants/${p.id}`);
for (const g of [hitster, activity]) await admin.call("DELETE", `/api/admin/games/${g.id}`);

console.log(failed ? `\n${failed} Test(s) FEHLGESCHLAGEN` : "\nAlle Tests bestanden");
process.exit(failed ? 1 : 0);
