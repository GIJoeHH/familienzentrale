// Fernseher: Eltern sperren und geben frei, Status und Kopplung, Kinder sehen nichts.
// Start: node tests/app/test-tv.mjs   (Beispieldaten, kein Netz)
import { join } from 'path';
import { chromium, OUT, fehler, ok, neueSeite, ueberlauf } from './hilfe.mjs';
const browser = await chromium.launch();
const geh = async (page, t) => { await page.click('#moreBtn'); await page.click(`#more .tile[data-tab="${t}"]`); await page.waitForTimeout(150); };
const tv = (page, v) => page.evaluate(v => { window.FAKE_CTL.tv = v; }, v);
const neu = async page => { await page.clock.runFor(10500); await page.waitForTimeout(100); };
const lage = page => page.textContent('#tvLage');
const befehl = page => page.evaluate(() => window.FAKE.docs.tv?.philips);
try {
  let { ctx, page } = await neueSeite(browser);
  await geh(page, 'tv');
  ok((await lage(page)).includes('noch nicht eingespielt') && await page.isDisabled('[data-tvb="sperren"]'), 'ohne SQL: Hinweis, Knöpfe aus, App läuft weiter');
  await tv(page, { gekoppelt: false }); await neu(page);
  ok((await lage(page)).includes('noch kein Fernseher verbunden'), 'ohne Fernseher: Hinweis');
  await page.click('#tvBox summary'); await page.click('#tvNeu'); await page.waitForTimeout(100);
  ok((await page.textContent('#tvCode')) === '01234 56789', 'Kopplungscode wird angezeigt');
  await neu(page); ok(await page.isVisible('#tvCode'), 'Code bleibt stehen, bis der Fernseher sich meldet');
  await tv(page, { gekoppelt: true, gekoppelt_am: 1, gesehen_vor_s: 4, sperre_aktiv: false }); await neu(page);
  ok(!(await page.$('#tvCode')) && (await lage(page)) === 'Fernseher ist an und nicht gesperrt.', 'verbunden: Code weg, Status da');
  await page.click('[data-tvb="sperren"]'); await page.waitForTimeout(150);
  { const b = await befehl(page); ok(b?.befehl === 'sperren' && b.von === 'daniel' && b.zeit, 'Sperren gespeichert'); }
  ok((await page.textContent('#tvBox h2')) === 'Gesperrt' && (await lage(page)).includes('noch unterwegs'), 'Anzeige: gesperrt, Fernseher noch nicht bestätigt');
  await tv(page, { gekoppelt: true, gekoppelt_am: 1, gesehen_vor_s: 3, sperre_aktiv: true }); await neu(page);
  ok((await lage(page)).includes('zeigt die PIN-Abfrage'), 'Fernseher bestätigt die Sperre');
  await page.screenshot({ path: join(OUT, 'iphone-tv.png'), fullPage: true });
  ok(await ueberlauf(page) <= 0, 'kein seitliches Überlaufen');
  await tv(page, { gekoppelt: true, gekoppelt_am: 1, gesehen_vor_s: 7200, sperre_aktiv: true }); await neu(page);
  ok((await lage(page)).includes('vor 2 Stunden') && (await lage(page)).includes('sobald er wieder online ist'), 'offline: letzte Meldung und Hinweis');
  await page.click('[data-tvb="freigeben"]'); await page.waitForTimeout(150);
  ok((await befehl(page)).befehl === 'freigeben', 'Freigeben gespeichert');
  await ctx.close();
  // Neu verbinden: Code darf nicht sofort verschwinden, solange sich noch der alte Schlüssel meldet
  ({ ctx, page } = await neueSeite(browser)); await tv(page, { gekoppelt: true, gekoppelt_am: 1, gesehen_vor_s: 4, sperre_aktiv: false }); await geh(page, 'tv');
  await page.click('#tvBox summary'); await page.click('#tvNeu'); await neu(page);
  ok(await page.isVisible('#tvCode'), 'Neu verbinden: Code bleibt sichtbar');
  await tv(page, { gekoppelt: true, gekoppelt_am: 2, gesehen_vor_s: 1, sperre_aktiv: false }); await neu(page); ok(!(await page.$('#tvCode')), 'Neu verbunden: Code verschwindet'); await ctx.close();
  ({ ctx, page } = await neueSeite(browser, { fail: { tv: true } })); await tv(page, { gekoppelt: true, gekoppelt_am: 1, gesehen_vor_s: 4, sperre_aktiv: false }); await geh(page, 'tv');
  await page.click('[data-tvb="sperren"]'); await page.waitForTimeout(150);
  ok(await page.isVisible('#toast') && (await page.textContent('#tvBox h2')) !== 'Gesperrt' && await page.isEnabled('[data-tvb="sperren"]'), 'Speichern fehlgeschlagen: Hinweis, keine falsche Anzeige'); await ctx.close();
  ({ ctx, page } = await neueSeite(browser, { person: 'finn', rolle: 'kind', start: 'tv', extra: { tv: { philips: { befehl: 'sperren', von: 'daniel' } } } }));
  await page.click('#moreBtn'); ok(await page.isHidden('#more .tile[data-tab="tv"]') && !(await page.$('[data-tvb]')), 'Finn: keine Kachel, keine Knöpfe'); await ctx.close();
} finally { await browser.close(); }
console.log(fehler ? `\n${fehler} FEHLER` : '\nFERNSEHER-TESTS BESTANDEN');
process.exit(fehler ? 1 : 0);
