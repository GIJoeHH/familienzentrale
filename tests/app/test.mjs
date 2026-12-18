// Oberflächentests der Familienzentrale mit Beispieldaten (keine echten Daten, kein Netz).
// Start: node tests/app/test.mjs   (Screenshots landen in tests/app/out/)
import { createRequire } from 'module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import { readFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..'), OUT = join(HERE, 'out');
mkdirSync(OUT, { recursive: true });
const TYP = { html: 'text/html', js: 'text/javascript', png: 'image/png', webp: 'image/webp', webmanifest: 'application/manifest+json' };
let fehler = 0; const ok = (b, t) => { console.log((b ? 'ok   ' : 'FEHLER ') + t); if (!b) fehler++; };

const daten = () => ({
  termine: {
    t1: { titel: 'Training', art: 'Handball', datum: '2026-12-18', von: '17:00', bis: '18:30', wer: ['finn'], ort: 'Sporthalle' },
    t2: { titel: 'Auswärtsspiel', art: 'Handball', datum: '2026-12-19', von: '10:00', wer: ['finn'] },
    t3: { titel: '', fach: 'Mathe', art: 'Klassenarbeit', datum: '2026-12-21', wer: ['kjell'] },
    t4: { titel: 'Elternabend', art: 'Schule', datum: '2026-12-17', von: '19:00', wer: ['daniel'] }
  },
  haushalt: {
    h1: { name: 'Tisch decken', rh: 't', wer: 'daniel', rot: '0', tag: '' },
    h2: { name: 'Müll rausbringen', rh: 'w', wer: 'daniel', rot: '0', tag: '4' },
    h3: { name: 'Bad putzen', rh: 'w', wer: 'daniel', rot: '0', tag: '0' },
    h4: { name: 'Wäsche', rh: 'w', wer: 'daniel', rot: '0', tag: '' },
    h5: { name: 'Staubsaugen', rh: 'w', wer: 'daniel', rot: '0', tag: '5' }
  },
  erledigt: { '2026-12-18_h1': { von: 'daniel' } },
  geburtstage: { b1: { name: 'Finn', tag: '28.12.2012', gruppe: 'Familie', person: 'finn', punkte: ['Handball'] }, b2: { name: 'Oma Inge', tag: '02.01.1950', gruppe: 'Familie' } },
  geschenke: { g_b1: { geburtstag: 'b1', fuer: 'finn', ideen: [{ idee: 'Trikot', preis: '60 €' }], idee: 'Ball', status: 'planung' } },
  rechnungen: { r1: { absender: 'Praxis Dr. Beispiel', betrag: 84.5, faellig: '2026-12-10', rdatum: '2026-11-30', person: 'finn', art: 'arzt', bezahlt: false, diagnosen: [{ text: 'Bronchitis', region: 'brust' }] } },
  fixkosten: { fx1: { empfaenger: 'Stromanbieter Beispiel', betrag: 95, rhythmus: 1, kategorie: 'Energie', status: 'behalten', letzte: '2026-12-01' } },
  einkauf: { e1: { text: 'Milch', ok: false, von: 'daniel' } },
  fristen: { f1: { was: 'TÜV Camper', datum: '2027-01-05', wer: 'daniel' } },
  wuensche: {}, gerichte: { g1: { name: 'Lasagne', zutaten: 'Nudeln, Hack', mag: ['finn'] } }, plan: {}, lernsets: {}
});

async function neueSeite(browser, { person = 'daniel', rolle = 'eltern', device = devices['iPhone 13'], tz = 'Europe/Berlin', zeit = '2026-12-18T09:00:00+01:00', fail = {} } = {}) {
  const ctx = await browser.newContext({ ...device, timezoneId: tz, locale: 'de-DE', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  page.on('pageerror', e => { console.log('JS-Fehler:', e.message); fehler++; });
  await page.clock.install({ time: new Date(zeit) });
  await page.addInitScript(([d, p, r, f]) => { window.FAKE = { docs: d, person: p, rolle: r, fail: f }; try { localStorage.clear(); } catch (e) {} }, [daten(), person, rolle, fail]);
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: TYP.js, body: readFileSync(join(HERE, 'fake-supabase.js')) });
    if (u.hostname === 'cdnjs.cloudflare.com') return route.fulfill({ contentType: TYP.js, body: '' });
    if (u.hostname === 'fz.test') { const f = u.pathname === '/' ? 'index.html' : u.pathname.slice(1); try { return route.fulfill({ contentType: TYP[f.split('.').pop()] || 'application/octet-stream', body: readFileSync(join(ROOT, f)) }); } catch { return route.fulfill({ status: 404, body: '' }); } }
    return route.abort();
  });
  await page.goto('https://fz.test/');
  await page.waitForFunction(() => document.getElementById('stat').textContent === 'live', null, { timeout: 5000 }).catch(() => {});
  return { ctx, page };
}
const ueberlauf = page => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
const tabs = ['home', 'kal', 'essen', 'rg', 'akte', 'lern', 'geb', 'haus', 'fix', 'verlauf'];

const browser = await chromium.launch();
try {
  // 1) iPhone, Daniel
  let { ctx, page } = await neueSeite(browser);
  ok(await page.textContent('#heute') === 'Freitag, 18. Dezember 2026', 'Kopfzeile zeigt heutiges Datum (Berlin)');
  ok(await page.textContent('#stat') === 'live', 'Live-Status „live“ nach bestätigter Verbindung');
  ok((await page.textContent('.angem')).includes('Angemeldet als Daniel'), 'angemeldete Person wird angezeigt');
  ok(await page.$eval('#ich', s => s.value) === 'daniel', 'Ansicht startet mit der angemeldeten Person');
  // Übersicht ohne Doppelungen
  const mt = await page.textContent('#meinTag'), nk = await page.textContent('#hKal'), rw = await page.textContent('#hHaus'), fg = await page.textContent('#hFr');
  ok(mt.includes('Müll rausbringen') && mt.includes('Wäsche'), 'Mein Tag: heutige Aufgaben');
  ok(!rw.includes('Müll rausbringen') && !fg.includes('Müll rausbringen'), 'heutige Aufgabe erscheint nicht doppelt');
  ok(rw.includes('Bad putzen') && rw.includes('montags, offen'), 'überfällige Aufgabe im Rest der Woche markiert');
  ok(await page.$eval('#mtHaus details', d => !d.open && d.textContent.includes('1 erledigt')), 'Erledigtes eingeklappt');
  ok(!nk.includes('Elternabend'), 'vergangene Termine nicht in der Übersicht');
  await page.selectOption('#ich', 'alle');
  ok((await page.textContent('#mtKal')).includes('Training') && !(await page.textContent('#hKal')).includes('Training'), 'Termin von heute nur in „Mein Tag“, nicht in „Als Nächstes“');
  ok((await page.textContent('#hKal')).includes('Auswärtsspiel'), '„Als Nächstes“ zeigt kommende Termine');
  ok(fg.includes('TÜV Camper') && fg.includes('Finn'), 'Fristen und Geburtstage in eigener Karte');
  await page.screenshot({ path: join(OUT, 'iphone-uebersicht.png'), fullPage: true });
  for (const t of tabs) {
    await page.evaluate(t => document.querySelector(`[data-tab="${t}"]`)?.click(), t);
    await page.waitForTimeout(150);
    const ue = await ueberlauf(page); ok(ue <= 0, `iPhone: kein horizontales Scrollen in „${t}“ (${ue}px)`);
  }
  await page.evaluate(() => document.querySelector('[data-tab="akte"]').click());
  ok(await page.$eval('#aTab table', t => getComputedStyle(t.querySelector('thead')).display === 'none'), 'Krankenakte-Tabelle am iPhone als Karten');
  await page.screenshot({ path: join(OUT, 'iphone-akte.png'), fullPage: true });
  await page.evaluate(() => document.querySelector('[data-tab="verlauf"]').click()); await page.waitForTimeout(200);
  ok((await page.textContent('#vList')).includes('Datenbank-Erweiterung'), '„Zuletzt gelöscht“ erklärt, solange die Migration fehlt');
  await page.evaluate(() => document.querySelector('[data-tab="geb"]').click());
  ok((await page.textContent('#gebList')).includes('Trikot'), 'Eltern sehen Geschenkideen für Finn');
  // Kalender: mehrere Personen kombinieren
  await page.evaluate(() => document.querySelector('[data-tab="kal"]').click());
  await page.click('#kFilter [data-f="alle"]'); await page.click('#kFilter [data-f="finn"]'); await page.click('#kFilter [data-f="kjell"]');
  { const k = await page.textContent('#kList'); ok(k.includes('Auswärtsspiel') && k.includes('Mathe'), 'Kalender: Finn + Kjell gleichzeitig');
    ok(await page.$eval('#kFilter [data-f="finn"]', b => b.getAttribute('aria-pressed')) === 'true' && await page.$eval('#kFilter [data-f="kjell"]', b => b.getAttribute('aria-pressed')) === 'true', 'beide Personen markiert'); }
  await page.click('#kFilter [data-f="kjell"]');
  ok(!(await page.textContent('#kList')).includes('Mathe'), 'Kjell wieder abwählbar');
  await page.click('#kFilter [data-f="alle"]');
  ok(await page.$eval('#kFilter [data-f="alle"]', b => b.getAttribute('aria-pressed')) === 'true', '„Alle“ setzt den Filter zurück');
  // Tageswechsel um Mitternacht
  await page.clock.setSystemTime(new Date('2026-12-19T00:00:20+01:00')); await page.clock.runFor(31000);
  ok(await page.textContent('#heute') === 'Samstag, 19. Dezember 2026', 'Datum wechselt um Mitternacht ohne Neuladen');
  await page.evaluate(() => document.querySelector('[data-tab="home"]').click());
  ok((await page.textContent('#mtKal')).includes('Auswärtsspiel'), 'nach Tageswechsel stehen die neuen Termine in „Mein Tag“');
  // Offline
  await ctx.setOffline(true); await page.evaluate(() => window.dispatchEvent(new Event('offline'))); await page.waitForTimeout(100);
  ok(await page.textContent('#stat') === 'offline' && await page.isVisible('#offline'), 'offline: Status und Hinweis');
  await ctx.setOffline(false); await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.clock.runFor(6000);
  ok(await page.textContent('#stat') === 'live' && !(await page.isVisible('#offline')), 'wieder online: „live“');
  await page.evaluate(() => window.FAKE_CTL.setRealtime(false)); await page.clock.runFor(6000);
  ok(await page.textContent('#stat') !== 'live', 'abgerissene Echtzeit-Verbindung zeigt nicht mehr „live“');
  await page.evaluate(() => window.FAKE_CTL.setRealtime(true));
  // Urheber = Login, nicht Ansicht
  await page.selectOption('#ich', 'kjell');
  await page.evaluate(() => document.querySelector('[data-tab="essen"]').click());
  await page.fill('#ekNeu', 'Brot'); await page.click('#ekAdd'); await page.waitForTimeout(100);
  const w = await page.evaluate(() => window.FAKE_CTL.writes.find(x => x[0] === 'einkauf'));
  ok(w && w[2].von === 'daniel', 'Einkauf wird mit angemeldeter Person gespeichert, nicht mit der Ansicht');
  await ctx.close();

  // 2) Gerät in anderer Zeitzone: trotzdem Berliner Datum
  ({ ctx, page } = await neueSeite(browser, { tz: 'America/New_York', zeit: '2026-12-19T00:30:00+01:00' }));
  ok(await page.textContent('#heute') === 'Samstag, 19. Dezember 2026', 'Datum folgt Europe/Berlin auch bei anderer Gerätezeitzone');
  await ctx.close();

  // 3) Finn (Kind)
  ({ ctx, page } = await neueSeite(browser, { person: 'finn', rolle: 'kind' }));
  ok(!(await page.isVisible('.tabbar [data-tab="rg"]')) && !(await page.evaluate(() => [...document.querySelectorAll('#more .tile.par')].some(t => t.offsetParent))), 'Finn sieht keine Eltern-Bereiche');
  await page.evaluate(() => document.querySelector('[data-tab="geb"]').click());
  const geb = await page.textContent('#gebList');
  ok(!geb.includes('Trikot') && !geb.includes('Ball') && !(await page.$('[data-b="b1"] [data-bact="gesch"]')), 'Finn sieht an seinem Geburtstag keine Geschenke und keine Geschenk-Knöpfe');
  ok(!!(await page.$('[data-b="b2"] [data-bact="gesch"]')), 'Finn kann für Oma Geschenke notieren');
  await page.screenshot({ path: join(OUT, 'iphone-finn-geburtstage.png'), fullPage: true });
  await ctx.close();

  // 4) Fehler werden angezeigt
  ({ ctx, page } = await neueSeite(browser, { fail: { einkauf: true } }));
  await page.evaluate(() => document.querySelector('[data-tab="essen"]').click());
  await page.fill('#ekNeu', 'Käse'); await page.click('#ekAdd'); await page.waitForTimeout(150);
  ok(await page.isVisible('#toast') && (await page.textContent('#toast')).includes('Berechtigung'), 'abgelehnte Änderung zeigt verständliche Meldung');
  await ctx.close();

  // 5) iPad und Desktop
  for (const [name, device] of [['ipad', devices['iPad (gen 7)']], ['desktop', { viewport: { width: 1280, height: 860 } }]]) {
    ({ ctx, page } = await neueSeite(browser, { device }));
    for (const t of tabs) { await page.evaluate(t => document.querySelector(`[data-tab="${t}"]`)?.click(), t); await page.waitForTimeout(80); const ue = await ueberlauf(page); ok(ue <= 0, `${name}: kein horizontales Scrollen in „${t}“`); }
    await page.evaluate(() => document.querySelector('[data-tab="akte"]').click());
    ok(await page.$eval('#aTab table thead', t => getComputedStyle(t).display !== 'none'), `${name}: Krankenakte als Tabelle`);
    await page.evaluate(() => document.querySelector('[data-tab="home"]').click());
    await page.screenshot({ path: join(OUT, name + '-uebersicht.png') });
    await ctx.close();
  }
} finally { await browser.close(); }
console.log(fehler ? `\n${fehler} FEHLER` : '\nALLE OBERFLÄCHENTESTS BESTANDEN');
process.exit(fehler ? 1 : 0);
