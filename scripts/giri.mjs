// Giro per giro delle gare (lap chart): griglia e posizione di ogni pilota a ogni giro.
// MotoGP: documento ufficiale «Lap Chart» (PDF) della gara e della Sprint + classifica dall'API dei risultati.
// F1: API pubblica Jolpica (ex Ergast), giri e risultati.
// I dati sono riservati agli utenti dell'app: ogni gara è salvata cifrata (AES-GCM, con la chiave cifrata
// con RSA-OAEP e la chiave pubblica in config/). La chiave privata la ricevono da Supabase solo gli utenti abilitati.
import { webcrypto as crypto } from 'node:crypto';
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';

const UA = { 'User-Agent': 'RacingTv/1.0 (https://github.com/Manitou84/RacingTv)' };
const MGP = 'https://api.motogp.pulselive.com/motogp/v1/results';
const JOL = 'https://api.jolpi.ca/ergast/f1';
const attendi = ms => new Promise(r => setTimeout(r, ms));
const json = async u => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const esiste = p => access(p).then(() => true, () => false);

/* ---------- Lettura del PDF «Lap Chart» ---------- */
// Raggruppo le parole del PDF per riga (stessa altezza sulla pagina) e tengo le righe fatte di numeri:
// «Grid» con i numeri sulla griglia, poi una riga per giro: numero del giro e numeri dei piloti in ordine.
export async function righePdf(buffer) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer), useSystemFonts: false, isEvalSupported: false, disableFontFace: true }).promise;
  const righe = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const pag = await doc.getPage(n);
    const tc = await pag.getTextContent();
    const perY = new Map();
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const y = Math.round(it.transform[5]);
      const k = [...perY.keys()].find(v => Math.abs(v - y) <= 2) ?? y;
      if (!perY.has(k)) perY.set(k, []);
      perY.get(k).push({ x: it.transform[4], t: it.str });
    }
    [...perY.entries()].sort((a, b) => b[0] - a[0]).forEach(([, it]) => righe.push(it.sort((a, b) => a.x - b.x).map(x => x.t).join(' ').replace(/\s+/g, ' ').trim()));
  }
  return righe;
}
export function parseLapChart(righe) {
  let griglia = null;
  const giri = new Map();
  for (const r0 of righe) {
    const r = r0.replace(/^([A-Za-z] )+/, ''); // le lettere verticali «L a p s» sul bordo
    const g = r.match(/^Grid ((?:\d+ ?)+)$/);
    if (g) { if (!griglia) griglia = g[1].trim().split(' ').map(Number); continue; }
    const m = r.match(/^(\d{1,3}) ((?:\d{1,3} ?){2,})$/);
    if (!m || /^Pos/.test(r)) continue;
    const giro = +m[1], ordine = m[2].trim().split(' ').map(Number);
    if (giro >= 1 && giro <= 120 && !giri.has(giro)) giri.set(giro, ordine);
  }
  if (!griglia || !giri.size) return null;
  const n = Math.max(...giri.keys());
  const posizioni = [];
  for (let i = 1; i <= n; i++) { if (!giri.has(i)) return null; posizioni.push(giri.get(i)); }
  // controllo: ogni giro ha solo piloti della griglia, senza doppioni
  const ok = posizioni.every(o => new Set(o).size === o.length && o.every(x => griglia.includes(x)));
  return ok ? { griglia, posizioni } : null;
}

/* ---------- Cifratura ---------- */
const b64 = a => Buffer.from(a).toString('base64');
async function cifra(oggetto, jwk) {
  const pub = await crypto.subtle.importKey('jwk', jwk, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const dati = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(JSON.stringify(oggetto)));
  const k = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, pub, await crypto.subtle.exportKey('raw', aes));
  return { v: 1, k: b64(k), iv: b64(iv), d: b64(dati) };
}
export async function decifra(file, jwkPrivata) {
  const priv = await crypto.subtle.importKey('jwk', jwkPrivata, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
  const raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, priv, Buffer.from(file.k, 'base64'));
  const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const d = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(file.iv, 'base64') }, aes, Buffer.from(file.d, 'base64'));
  return JSON.parse(new TextDecoder().decode(d));
}

/* ---------- MotoGP ---------- */
async function gareMotoGp(anno, fatte, max, log) {
  const out = [];
  const stagioni = await json(`${MGP}/seasons`);
  const s = stagioni.find(x => x.year === anno);
  if (!s) return out;
  const eventi = (await json(`${MGP}/events?seasonUuid=${s.id}&isFinished=true`)).filter(e => !e.test);
  for (const ev of eventi) {
    if (out.length >= max) break;
    const data = String(ev.date_end || ev.date_start || '').slice(0, 10);
    const sigla = String(ev.short_name || ev.name).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (['RAC', 'SPR'].every(t => fatte.has(`motogp-${anno}-${sigla}-${t}`))) continue;
    const cat = (await json(`${MGP}/categories?eventUuid=${ev.id}`)).find(c => /motogp/i.test(c.name));
    if (!cat) continue;
    const sessioni = await json(`${MGP}/sessions?eventUuid=${ev.id}&categoryUuid=${cat.id}`);
    for (const tipo of ['SPR', 'RAC']) {
      const chiave = `motogp-${anno}-${sigla}-${tipo}`;
      if (fatte.has(chiave)) continue;
      const se = sessioni.find(x => x.type === tipo);
      const url = se?.session_files?.lap_chart?.url;
      if (!url) continue;
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (!r.ok) { log(`giri ${chiave}: lap chart ${r.status}`); continue; }
      const righe = await righePdf(Buffer.from(await r.arrayBuffer()));
      const lc = parseLapChart(righe);
      if (!lc) { log(`giri ${chiave}: lap chart non letto | ${righe.filter(x => /^(\w )*(Grid|\d)/.test(x)).slice(0, 6).join(' || ')}`); continue; }
      const piloti = {};
      try {
        const cl = await json(`${MGP}/session/${se.id}/classification?test=false`);
        for (const x of cl.classification || []) {
          const num = Number(x.rider?.number);
          if (!num) continue;
          piloti[num] = { nome: x.rider?.full_name || '', team: x.team?.name || '', pos: x.position || null, stato: x.status || '' };
        }
      } catch (e) { log(`giri ${chiave}: classifica ${e.message}`); }
      out.push({ chiave, serie: 'motogp', anno, data: dataDaSessione(se, data, tipo), gp: ev.name || ev.sponsored_name || sigla, circuito: ev.circuit?.name || '', sessione: tipo === 'RAC' ? 'Gara' : 'Sprint', ...lc, piloti });
      await attendi(400);
    }
  }
  return out;
}
const dataDaSessione = (se, data, tipo) => String(se?.date || '').slice(0, 10) || (tipo === 'SPR' ? new Date(Date.parse(data + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10) : data);

/* ---------- F1 ---------- */
async function gareF1(anno, fatte, max, log) {
  const out = [];
  try { await gareF1Dentro(anno, fatte, max, out); } catch (e) { log(`giri F1 ${anno}: ${e.message}`); }
  return out;
}
async function gareF1Dentro(anno, fatte, max, out) {
  const cal = (await json(`${JOL}/${anno}.json?limit=100`)).MRData?.RaceTable?.Races || [];
  for (const g of cal) {
    if (out.length >= max) break;
    const chiave = `f1-${anno}-${String(g.round).padStart(2, '0')}-RAC`;
    if (fatte.has(chiave) || Date.parse(g.date + 'T23:00:00Z') > Date.now()) continue;
    const ris = (await json(`${JOL}/${anno}/${g.round}/results.json?limit=100`)).MRData?.RaceTable?.Races?.[0]?.Results || [];
    if (!ris.length) continue;
    await attendi(300);
    const giri = new Map();
    for (let offset = 0; offset < 3000; offset += 100) {
      const r = await json(`${JOL}/${anno}/${g.round}/laps.json?limit=100&offset=${offset}`);
      const laps = r.MRData?.RaceTable?.Races?.[0]?.Laps || [];
      for (const l of laps) for (const t of l.Timings) {
        if (!giri.has(+l.number)) giri.set(+l.number, []);
        giri.get(+l.number).push([+t.position, t.driverId]);
      }
      await attendi(900);
      if (offset + 100 >= +r.MRData.total) break;
    }
    if (!giri.size) continue;
    const num = new Map(ris.map(x => [x.Driver.driverId, Number(x.number || x.Driver.permanentNumber)]));
    const griglia = ris.filter(x => +x.grid > 0).sort((a, b) => a.grid - b.grid).map(x => num.get(x.Driver.driverId));
    ris.filter(x => +x.grid === 0).forEach(x => griglia.push(num.get(x.Driver.driverId))); // partiti dalla pit lane
    const n = Math.max(...giri.keys()), posizioni = [];
    for (let i = 1; i <= n; i++) posizioni.push((giri.get(i) || []).sort((a, b) => a[0] - b[0]).map(x => num.get(x[1])));
    const piloti = Object.fromEntries(ris.map(x => [num.get(x.Driver.driverId), { nome: `${x.Driver.givenName} ${x.Driver.familyName}`, team: x.Constructor?.name || '', pos: /^\d+$/.test(x.positionText) ? +x.positionText : null, stato: x.status }]));
    out.push({ chiave, serie: 'f1', anno, data: g.date, gp: g.raceName, circuito: g.Circuit?.circuitName || '', sessione: 'Gara', griglia, posizioni, piloti });
  }
}

/* ---------- Passo dell'aggiornamento ---------- */
export async function aggiornaGiri({ RADICE, DATI, ADESSO, log, tenta }) {
  const jwk = JSON.parse(await readFile(RADICE + 'config/chiave-dati-pubblica.json', 'utf8'));
  const indice = JSON.parse(await readFile(DATI + 'giri.json', 'utf8').catch(() => '{"gare":[]}'));
  const cartella = DATI + 'giri/';
  await mkdir(cartella, { recursive: true });
  const fatte = new Set();
  for (const g of indice.gare) if (await esiste(cartella + g.chiave + '.json')) fatte.add(g.chiave);
  const anno = ADESSO.getUTCFullYear();
  const nuove = [];
  for (const a of [anno - 1, anno]) {
    nuove.push(...await tenta(`giri MotoGP ${a}`, () => gareMotoGp(a, fatte, 10, log), []));
    nuove.push(...await tenta(`giri F1 ${a}`, () => gareF1(a, fatte, a < anno ? 2 : 3, log), []));
  }
  for (const g of nuove) {
    await writeFile(cartella + g.chiave + '.json', JSON.stringify(await cifra(g, jwk)));
    indice.gare = indice.gare.filter(x => x.chiave !== g.chiave);
    indice.gare.push({ chiave: g.chiave, serie: g.serie, anno: g.anno, data: g.data, gp: g.gp, sessione: g.sessione, giri: g.posizioni.length });
  }
  indice.gare = indice.gare.filter(g => g.anno >= anno - 1).sort((a, b) => a.data.localeCompare(b.data) || a.sessione.localeCompare(b.sessione));
  if (nuove.length || !indice.aggiornato) {
    indice.aggiornato = ADESSO.toISOString();
    indice._nota = 'Elenco delle gare con il giro per giro. I dati di ogni gara sono in giri/<chiave>.json, cifrati: si leggono solo dall\'app dopo l\'accesso.';
    await writeFile(DATI + 'giri.json', JSON.stringify(indice, null, 1));
  }
  log(`giri: ${nuove.length} gare nuove (${nuove.map(g => g.chiave).join(', ') || 'nessuna'}), ${indice.gare.length} in tutto`);
}
