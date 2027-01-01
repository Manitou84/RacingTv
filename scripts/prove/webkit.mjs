// Prova del lap chart in WebKit (il motore di Safari), con una chiave di prova generata qui.
import { webkit, devices } from 'playwright';
import { webcrypto as crypto } from 'node:crypto';
import { cifra } from '../giri.mjs';
const kp = await crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
const pub = await crypto.subtle.exportKey('jwk', kp.publicKey), priv = await crypto.subtle.exportKey('jwk', kp.privateKey);
const dati = { chiave: 'motogp-2026-ITA-RAC', serie: 'motogp', anno: 2026, data: '2026-05-31', gp: 'ITALY', sessione: 'Gara', griglia: [1, 2, 3, 4], posizioni: [[2, 1, 3, 4], [2, 3, 1, 4], [3, 2, 1]], piloti: { 1: { nome: 'Marc MARQUEZ', team: 'Ducati Lenovo Team', pos: 3 }, 2: { nome: 'Marco BEZZECCHI', team: 'Aprilia Racing', pos: 2 }, 3: { nome: 'Jorge MARTIN', team: 'Aprilia Racing', pos: 1 }, 4: { nome: 'Pecco BAGNAIA', team: 'Ducati Lenovo Team', pos: null } } };
const file = JSON.stringify(await cifra(dati, pub));
const b = await webkit.launch();
const ctx = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
await ctx.route('**/config.js', r => r.fulfill({ body: 'window.RACINGTV_CONFIG={};', contentType: 'application/javascript' }));
await ctx.route('**/data/giri/motogp-2026-ITA-RAC.json', r => r.fulfill({ body: file, contentType: 'application/json' }));
const pg = await ctx.newPage();
pg.on('pageerror', e => console.log('ERRORE PAGINA', e.message));
pg.on('console', m => console.log('CONSOLE', m.type(), m.text()));
await pg.goto('http://localhost:8765/');
await pg.waitForTimeout(2000);
console.log('PASSI', await pg.evaluate(async ([k, f]) => {
  const out = []; const b = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  let priv, raw, aes;
  try { priv = await crypto.subtle.importKey('jwk', { kty: k.kty, n: k.n, e: k.e, d: k.d, p: k.p, q: k.q, dp: k.dp, dq: k.dq, qi: k.qi, ext: true }, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']); out.push('import ok'); } catch (e) { out.push('import ' + e.message); }
  try { priv = priv || await crypto.subtle.importKey('jwk', k, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']); out.push('import2 ok'); } catch (e) { out.push('import2 ' + e.message); }
  try { raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, priv, b(f.k)); out.push('rsa ok ' + raw.byteLength); } catch (e) { out.push('rsa ' + e.message); }
  try { aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']); out.push('aesimp ok'); } catch (e) { out.push('aesimp ' + e.message); }
  try { const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(f.iv) }, aes, b(f.d)); out.push('aes ok ' + d.byteLength); } catch (e) { out.push('aes ' + e.message); }
  try { const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(f.iv), tagLength: 128 }, aes, b(f.d).buffer); out.push('aes2 ok ' + d.byteLength); } catch (e) { out.push('aes2 ' + e.message); }
  return out.join(' | ');
}, [priv, JSON.parse(file)]));
await pg.evaluate(k => { Account.configurato = true; Account.rpc = async () => k; }, priv);
await pg.evaluate(() => { stato.tutti = false; stato.serie = 'motogp'; D.calendarioAnno && (D.calendarioAnno.motogp = 2026); mostra('calendario'); });
await pg.waitForTimeout(800);
const tasto = await pg.$('[data-giri="motogp-2026-ITA-RAC"]');
console.log('TASTO', !!tasto, await pg.evaluate(() => document.querySelectorAll('[data-giri]').length));
const anno = await pg.$('[data-cal-anno="2026"]'); if (anno && !tasto) { await anno.tap(); await pg.waitForTimeout(500); }
await pg.tap('[data-giri="motogp-2026-ITA-RAC"]');
await pg.waitForTimeout(2500);
console.log('APERTO', await pg.evaluate(() => $('#giri').open), (await pg.evaluate(() => $('#giri').innerText)).slice(0, 400).replace(/\s+/g, ' '));
await b.close();
