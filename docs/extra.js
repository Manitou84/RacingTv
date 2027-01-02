'use strict';
/* RacingTv – funzioni aggiunte a fine 2026:
   giro per giro delle gare (lap chart), il mio programma del weekend (diretta / differita / no per sessione),
   guida al weekend, stagioni dei piloti a confronto, i miei circuiti, glossario e regole, tasto «torna su» nei feed. */

/* errori imprevisti: li segnalo (al massimo 5 per sessione) per capire cosa non va sui telefoni */
let segnalati = 0;
const segnala = (contesto, e) => { if (segnalati++ < 5) window.Account?.segnalaErrore?.({ contesto, messaggio: String(e?.message || e), dettaglio: String(e?.stack || ''), versione: VERSIONE_APP }); };
addEventListener('error', e => segnala('errore', e.error || e.message));
addEventListener('unhandledrejection', e => segnala('promessa', e.reason));

/* ======================================================================
   Lap chart (giro per giro)
   ====================================================================== */
const GIRI = { indice: [], chiave: null, cache: new Map() };
const giri = { dati: null, sel: new Set(), modo: 'tutti', errore: null, caricando: false };
fetch('data/giri.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
  GIRI.indice = j?.gare || [];
  if (GIRI.indice.length && ['diario', 'calendario', 'lapchart'].includes(stato.vista)) disegna();
}).catch(() => {});

// la gara con il giro per giro per un GP del calendario (stessa serie, data entro un giorno)
function garaGiri(serie, data, sessione = 'Gara') {
  const t = Date.parse(data + 'T12:00:00Z');
  return GIRI.indice.find(g => g.serie === serie && g.sessione === sessione && Math.abs(Date.parse(g.data + 'T12:00:00Z') - t) <= (sessione === 'Sprint' ? 2.1 : 1.1) * 864e5) || null;
}
const garaCoperta = (serie, data) => { const dal = copertoDal(serie); return !!(dal && new Date(data + 'T23:59:00Z') >= dal); };
function bottoniGiri(serie, data, stile = '') {
  const gara = garaGiri(serie, data), sprint = garaGiri(serie, data, 'Sprint');
  if (!gara && !sprint) return '';
  if (stile === 'cal') return `<div class="lc-cal"><span class="lc-cal-et">${ico('<path d="M3 17l5-5 4 3 8-9"/><path d="M3 21h18"/>')}Lap chart</span><span class="lc-cal-seg">${sprint ? `<button type="button" data-giri="${esc(sprint.chiave)}">Sprint</button>` : ''}${gara ? `<button type="button" data-giri="${esc(gara.chiave)}">Gara</button>` : ''}</span></div>`;
  return `<div class="giri-bottoni">${ico('<path d="M3 17l5-5 4 3 8-9"/><path d="M3 21h18"/>')}<span>Lap chart</span>${sprint ? `<button type="button" class="chip-btn" data-giri="${esc(sprint.chiave)}">Sprint</button>` : ''}${gara ? `<button type="button" class="chip-btn" data-giri="${esc(gara.chiave)}">Gara</button>` : ''}</div>`;
}

const b64u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const K_CHIAVE_GIRI = 'racingtv-chiave-giri';
const importaChiave = jwk => crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, d: jwk.d, p: jwk.p, q: jwk.q, dp: jwk.dp, dq: jwk.dq, qi: jwk.qi, ext: true }, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
async function chiaveGiri() {
  if (GIRI.chiave) return GIRI.chiave;
  // la chiave resta su questo dispositivo dopo la prima volta: il lap chart si apre anche senza rete
  try { const j = JSON.parse(localStorage.getItem(K_CHIAVE_GIRI) || 'null'); if (j?.d) { GIRI.chiave = await importaChiave(j); return GIRI.chiave; } } catch { /* la richiedo */ }
  if (!window.Account?.configurato || typeof Account.rpc !== 'function') throw new Error('Il lap chart si vede solo dopo l’accesso.');
  const jwk = await Account.rpc('racingtv_chiave_dati');
  if (!jwk || !jwk.d) throw new Error('Il tuo account non può ancora vedere questi dati.');
  GIRI.chiave = await importaChiave(jwk);
  try { localStorage.setItem(K_CHIAVE_GIRI, JSON.stringify(jwk)); } catch { /* memoria piena: pazienza */ }
  return GIRI.chiave;
}
async function leggiGiri(chiave) {
  if (GIRI.cache.has(chiave)) return GIRI.cache.get(chiave);
  if (!/^[a-z0-9-]+$/i.test(chiave)) throw new Error('Gara non valida');
  const r = await fetch(`data/giri/${chiave}.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error('Dati della gara non trovati');
  const f = await r.json();
  const priv = await chiaveGiri();
  let raw;
  try { raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, priv, b64u8(f.k)); }
  catch (e) { localStorage.removeItem(K_CHIAVE_GIRI); GIRI.chiave = null; throw new Error('Chiave non valida: riprova, la richiedo di nuovo.'); }
  const aes = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const d = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64u8(f.iv) }, aes, b64u8(f.d))));
  GIRI.cache.set(chiave, d);
  return d;
}
async function apriGiri(chiave) {
  const d = $('#giri');
  giri.dati = null; giri.errore = null; giri.sel = new Set(); giri.modo = 'tutti'; giri.caricando = true; giri.voce = GIRI.indice.find(g => g.chiave === chiave);
  let passo = 'apertura';
  try {
    if (d && !d.open) d.showModal();
    passo = 'disegno'; disegnaGiri();
    passo = 'dati'; giri.dati = await leggiGiri(chiave);
  } catch (e) {
    giri.errore = `${e.message || e}`;
    window.Account?.segnalaErrore?.({ contesto: `lapchart ${chiave} ${passo}`, messaggio: giri.errore, dettaglio: String(e.stack || ''), versione: VERSIONE_APP });
  }
  giri.caricando = false;
  try { disegnaGiri(); } catch (e) { if (d) d.innerHTML = `<div class="vuoto"><strong>Errore</strong>${esc(e.message)}</div><button type="button" class="bottone" data-giri-chiudi>Chiudi</button>`; window.Account?.segnalaErrore?.({ contesto: `lapchart ${chiave} disegno finale`, messaggio: e.message, dettaglio: String(e.stack || ''), versione: VERSIONE_APP }); }
}
// colori: quelli della squadra; il secondo pilota della squadra ha la linea tratteggiata.
// I piloti scelti per il confronto prendono colori ben distinti.
// pilota visibile nel grafico con il filtro scelto (Tutti / Preferiti / Primi 6)
const visibileGiri = p => giri.modo === 'tutti' || (giri.modo === 'pref' && p.pref) || (giri.modo === 'top' && p.f && p.f <= 6);
// colore di un pilota scelto: colori ben distinti finché bastano, poi quelli della squadra
const coloreScelto = (p, n) => { const sel = [...giri.sel]; return sel.length > COLORI_CONFRONTO.length ? p.colore : COLORI_CONFRONTO[sel.indexOf(n) % COLORI_CONFRONTO.length]; };
const COLORI_CONFRONTO = ['#ffd23f', '#4cc9f0', '#ff5d8f', '#7ae582', '#ff8c42', '#b28dff', '#f2f2f2'];
function coloreTeamSerie(team, serie) {
  const n = compatto(team || ''), ps = pilotiSerie(serie);
  const t = ps.filter(p => n.includes(compatto(p.team)) || compatto(p.team).includes(n)).sort((a, b) => compatto(b.team).length - compatto(a.team).length)[0];
  const c = (t || ps.find(p => n.includes(compatto(p.moto))) || {}).colore || '#7d838c';
  // colori troppo scuri sul fondo nero (es. Aprilia): li schiarisco
  const v = parseInt(c.slice(1), 16), lum = .299 * (v >> 16) + .587 * (v >> 8 & 255) + .114 * (v & 255);
  return lum < 70 ? '#a7adb6' : c;
}
function preparaGiri(d) {
  const nums = [...new Set([...d.griglia, ...d.posizioni.flat()])];
  const colonne = [d.griglia, ...d.posizioni], NG = d.posizioni.length;
  const pos = (n, c) => { const i = colonne[c].indexOf(n); return i < 0 ? null : i + 1; };
  const visti = {};
  const P = {};
  for (const n of [...nums].sort((a, b) => (pos(a, 0) || 99) - (pos(b, 0) || 99))) {
    const info = d.piloti?.[n] || {};
    const app = D.piloti.find(p => p.serie === d.serie && +p.numero === +n);
    const team = info.team || app?.team || '';
    const chiaveT = compatto(team) || 'x' + n;
    const tr = !!visti[chiaveT]; visti[chiaveT] = 1;
    const parti = String(info.nome || '').trim().split(/\s+/);
    const cognome = app && compatto(info.nome || '').includes(compatto(app.cognome)) ? app.cognome : parti.length > 1 ? parti.slice(1).join(' ').replace(/\b(\p{L})(\p{L}*)/gu, (m, a, b) => a + b.toLowerCase()) : (app?.cognome || '#' + n);
    let led = 0, fatti = 0, subiti = 0;
    for (let c = 1; c <= NG; c++) {
      const p = pos(n, c); if (!p) continue;
      if (p === 1) led++;
      const q = pos(n, c - 1);
      if (q && c > 1) for (const o of colonne[c - 1]) { const a = pos(o, c - 1), b = pos(o, c); if (!b) continue; if (a < q && b > p) fatti++; if (a > q && b < p) subiti++; }
    }
    let ultimo = 0; for (let c = 0; c <= NG; c++) if (pos(n, c)) ultimo = c;
    const fin = ultimo === NG ? pos(n, NG) : null;
    P[n] = { n, cognome, nome: info.nome || cognome, team, colore: coloreTeamSerie(team, d.serie), tr, id: app?.id || null, pref: !!(app && stato.preferiti.has(app.id)),
      g: pos(n, 0), f: info.pos && fin ? info.pos : fin, ritiro: !fin, ultimo, led, fatti, subiti, l1: pos(n, 0) && pos(n, 1) ? pos(n, 0) - pos(n, 1) : 0 };
  }
  return { P, nums, colonne, NG, pos };
}
function svgGiri(d, X) {
  const { P, nums, colonne, NG, pos } = X;
  const righe = Math.max(...colonne.map(c => c.length));
  const W = Math.max(4, Math.min(16, 300 / NG)), H = 16, L = 22, R = 80, T = 12, B = 18, w = L + NG * W + R, h = T + (righe - 1) * H + B + 6;
  const sel = [...giri.sel];
  const colSel = n => coloreScelto(P[n], n);
  // con «Tutti» si vedono solo le linee dei piloti scelti; con Preferiti e Primi 6 quelle del filtro
  const mostra = n => giri.modo === 'tutti' ? giri.sel.has(n) : visibileGiri(P[n]);
  let g = '';
  const passo = NG > 40 ? 10 : 5;
  for (let c = 0; c <= NG; c++) {
    const x = L + c * W;
    if (c === 0 || c % passo === 0 || c === NG) {
      g += `<line class="lc-col" x1="${x}" x2="${x}" y1="${T - 6}" y2="${h - B}"/>`;
      if (c === 0 || c === NG || c < NG - 2) g += `<text class="lc-ax" x="${x}" y="${h - 4}" text-anchor="middle">${c === 0 ? 'Via' : c}</text>`;
    }
  }
  const ordine = [...nums].filter(mostra).sort((a, b) => (giri.sel.has(a) ? 1 : 0) - (giri.sel.has(b) ? 1 : 0));
  for (const n of ordine) {
    const p = P[n], pts = [];
    for (let c = 0; c <= NG; c++) { const q = pos(n, c); if (q) pts.push([+(L + c * W).toFixed(1), T + (q - 1) * H]); }
    if (!pts.length) continue;
    const on = giri.sel.has(n), col = on ? colSel(n) : p.colore;
    const punti = pts.map(x => x.join(',')).join(' ');
    g += `<polyline class="lc-lin${on ? ' on' : ''}" points="${punti}" stroke="${col}"${p.tr && !on ? ' stroke-dasharray="4 3"' : ''}/>`;
    const [ux, uy] = pts.at(-1);
    if (p.ritiro) g += `<text x="${ux + 3}" y="${uy + 4}" class="lc-x">×</text>`;
    if (p.g) g += `<text class="lc-lab${on ? ' on' : ''}" data-giri-p="${n}" x="${L - 5}" y="${T + (p.g - 1) * H + 3.5}" text-anchor="end"${on ? ` fill="${col}"` : ''}>${n}</text>`;
    if (!p.ritiro) g += `<text class="lc-lab${on ? ' on' : ''}" data-giri-p="${n}" x="${L + NG * W + 6}" y="${uy + 3.5}"${on ? ` fill="${col}"` : ''}>${esc(p.cognome)}${p.pref ? ' ★' : ''}</text>`;
    g += `<polyline data-giri-p="${n}" points="${punti}" class="lc-tocco"/>`;
  }
  if (giri.modo === 'tutti' && !giri.sel.size) g += `<text x="${(L + NG * W / 2).toFixed(0)}" y="${(T + (righe - 1) * H / 2).toFixed(0)}" class="lc-vuoto" text-anchor="middle">Scegli i piloti qui sotto</text><text x="${(L + NG * W / 2).toFixed(0)}" y="${(T + (righe - 1) * H / 2 + 16).toFixed(0)}" class="lc-vuoto piccolo" text-anchor="middle">o tocca «Seleziona tutti»</text>`;
  return `<svg class="lc-svg${giri.sel.size && giri.modo !== 'tutti' ? ' sbiadito' : ''}" viewBox="0 0 ${w.toFixed(0)} ${h}" role="img" aria-label="Lap chart: posizioni giro per giro">${g}</svg>`;
}
function disegnaGiri() {
  const box = $('#giri'), v = giri.voce || {};
  const serie = v.serie || 'motogp';
  const g = calendarioGioco(serie).find(x => Math.abs(Date.parse(x.data + 'T12:00:00Z') - Date.parse((v.data || '2000-01-01') + 'T12:00:00Z')) <= 2 * 864e5);
  const titolo = `${g?.gp || v.gp || 'Gara'}${v.sessione === 'Sprint' ? ' · Sprint' : ''}`;
  let html = `<div class="foglio-testa"><div><small class="kick">${esc(SIGLA[serie] || '')} · ${v.data ? esc(fGiornoMeseBreve(v.data)) : ''} · lap chart</small><h2>${esc(titolo)}</h2></div><button type="button" class="chiudi" data-giri-chiudi aria-label="Chiudi">×</button></div>`;
  if (giri.caricando) html += '<div class="vuoto">Carico la gara…</div>';
  else if (giri.errore) html += `<div class="vuoto"><strong>Non riesco ad aprire la gara</strong>${esc(giri.errore)}</div>`;
  else if (giri.dati && garaCoperta(serie, v.data)) {
    html += `<div class="giri-velo">${SCUDO}<strong>Gara non ancora vista</strong><span>Il lap chart svela il risultato.</span><button type="button" class="bottone" data-giri-scopri="${serie}">Ho visto la gara: scopri</button></div>`;
  } else if (giri.dati) {
    const d = giri.dati, X = preparaGiri(d), { P } = X;
    const elenco = [...X.nums].sort((a, b) => (P[a].f || 99) - (P[b].f || 99) || P[b].ultimo - P[a].ultimo);
    html += `<p class="nota">Dalla griglia all’arrivo: ogni incrocio è un sorpasso. Scegli uno o più piloti per vedere le loro linee e confrontarli.</p>
      <div class="commuta piccolo" role="group" aria-label="Piloti nel grafico">${[['tutti', 'Tutti'], ['pref', 'Preferiti'], ['top', 'Primi 6']].map(([k, t]) => `<button type="button" data-giri-modo="${k}" aria-pressed="${giri.modo === k}">${t}</button>`).join('')}</div>
      ${(() => { const vis = X.nums.filter(n => visibileGiri(P[n])), tutti = vis.length && vis.every(n => giri.sel.has(n));
        return `<div class="lc-azioni"><button type="button" class="chip-btn" data-giri-tutti="${tutti ? 'no' : 'si'}">${tutti ? 'Deseleziona tutti' : 'Seleziona tutti'}</button><small>${giri.sel.size ? `${giri.sel.size} ${giri.sel.size === 1 ? 'pilota scelto' : 'piloti scelti'}` : ''}</small></div>`; })()}
      <div class="lc-corpo"><div class="lc-sx"><div class="lc-carta">${svgGiri(d, X)}</div>
      <div class="lc-chips">${elenco.map(n => { const p = P[n], on = giri.sel.has(n), i = [...giri.sel].indexOf(n);
        const vis = visibileGiri(p);
        return `<button type="button" data-giri-p="${n}" aria-pressed="${on}" class="${p.tr ? 'tr' : ''}${vis ? '' : ' off'}" style="--c:${on ? coloreScelto(p, n) : p.colore}"${vis ? '' : ' disabled aria-disabled="true"'}><i></i>${n} ${esc(p.cognome)}${p.pref ? ' <b>★</b>' : ''}</button>`; }).join('')}</div>`;
    html += `</div><div class="lc-dx">` + schedaGiri(X);
    // numeri della gara
    const fin = elenco.filter(n => !P[n].ritiro && P[n].g);
    const diff = n => P[n].g - P[n].f;
    const su = [...fin].sort((a, b) => diff(b) - diff(a)).slice(0, 3), giu = [...fin].sort((a, b) => diff(a) - diff(b)).slice(0, 3);
    html += `<div class="pan"><h3>La gara in numeri</h3><div class="lc-due"><div><small>Più posizioni guadagnate</small>${su.map(n => `<div class="lc-riga"><span>${esc(P[n].cognome)}</span><b class="su">${diff(n) > 0 ? '+' : ''}${diff(n)}</b></div>`).join('')}</div>
      <div><small>Più posizioni perse</small>${giu.map(n => `<div class="lc-riga"><span>${esc(P[n].cognome)}</span><b class="giu">${diff(n)}</b></div>`).join('')}</div></div></div>`;
    // momenti chiave: cambi al comando e ritiri
    const ev = []; let lead = X.colonne[0][0];
    for (let c = 1; c <= X.NG; c++) { const l = X.colonne[c][0]; if (l !== lead) { ev.push(`Giro ${c}: ${P[l].cognome} passa in testa${c === 1 ? ' al via' : ''}`); lead = l; } }
    elenco.filter(n => P[n].ritiro).sort((a, b) => P[a].ultimo - P[b].ultimo).forEach(n => ev.push(`Giro ${P[n].ultimo + 1}: ritiro di ${P[n].cognome}`));
    html += `<div class="pan"><h3>Momenti chiave</h3><ol class="lc-ev">${ev.slice(0, 12).map(e => `<li>${esc(e)}</li>`).join('')}</ol></div>
      </div></div><p class="nota piccola">${serie === 'f1' ? 'Dati: Jolpica (ex Ergast).' : 'Dati: Lap Chart ufficiale MotoGP.'} Linea tratteggiata = secondo pilota della squadra · × = ritiro. Solo per uso personale.</p>`;
  }
  box.innerHTML = html;
}
function schedaGiri(X) {
  const { P } = X, sel = [...giri.sel];
  const dif = p => p.ritiro ? 'rit.' : (p.g - p.f > 0 ? '+' : '') + (p.g - p.f);
  if (sel.length > 4) {
    const righe = [...sel].sort((a, b) => (P[a].f || 99) - (P[b].f || 99));
    return `<div class="pan"><h3>Confronto <small>· ${sel.length} piloti</small></h3><div class="lc-tab"><table class="lc-tab-righe"><thead><tr><th></th><th>Gr.</th><th>Arr.</th><th>+/−</th><th>1° giro</th><th>In testa</th><th>Sorp.</th><th>Subiti</th></tr></thead><tbody>
      ${righe.map(n => { const p = P[n]; return `<tr><th><i style="background:${coloreScelto(p, n)}"></i>${esc(p.cognome)}</th><td>${p.g || '–'}</td><td>${p.ritiro ? 'rit' : p.f}</td><td>${dif(p)}</td><td>${(p.l1 > 0 ? '+' : '') + p.l1}</td><td>${p.led}</td><td>${p.fatti}</td><td>${p.subiti}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  }
  if (sel.length >= 2) {
    return `<div class="pan"><h3>Confronto</h3><div class="lc-tab"><table><thead><tr><th></th>${sel.map(n => `<th style="color:${coloreScelto(P[n], n)}">${esc(P[n].cognome)}</th>`).join('')}</tr></thead><tbody>
      ${[['Griglia', p => p.g ? p.g + '°' : '–'], ['Arrivo', p => p.ritiro ? 'rit.' : p.f + '°'], ['Posizioni', dif], ['Al primo giro', p => (p.l1 > 0 ? '+' : '') + p.l1], ['Giri in testa', p => p.led], ['Sorpassi fatti', p => p.fatti], ['Sorpassi subiti', p => p.subiti]]
        .map(([t, f]) => `<tr><th>${t}</th>${sel.map(n => `<td>${f(P[n])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${sel.length === 2 ? duelloGiri(X, sel) : ''}</div>`;
  }
  const n = sel[0] ?? X.colonne.at(-1)[0], p = P[n];
  return `<div class="pan"><h3>${esc(p.nome)} <small>· ${esc(p.team)}</small></h3>
    <div class="lc-num"><div><b>${p.g || '–'}→${p.ritiro ? 'rit' : p.f}</b><small>griglia → arrivo</small></div><div><b>${dif(p)}</b><small>posizioni</small></div><div><b>${p.led}</b><small>giri in testa</small></div>
    <div><b>${p.l1 > 0 ? '+' : ''}${p.l1}</b><small>al primo giro</small></div><div><b>${p.fatti}</b><small>sorpassi fatti</small></div><div><b>${p.subiti}</b><small>sorpassi subiti</small></div></div>
    ${sel.length ? '' : '<p class="nota">Il vincitore. Tocca un pilota, o più di uno per confrontarli.</p>'}</div>`;
}
// con due piloti: chi stava davanti, giro per giro
function duelloGiri(X, [a, b]) {
  let da = 0, db = 0;
  for (let c = 1; c <= X.NG; c++) { const pa = X.pos(a, c), pb = X.pos(b, c); if (pa && pb) pa < pb ? da++ : db++; else if (pa) da++; else if (pb) db++; }
  const tot = da + db || 1;
  return `<div class="lc-duello"><small>Giri davanti all’altro</small><div class="lc-barra"><i style="width:${da / tot * 100}%;background:${COLORI_CONFRONTO[0]}"></i><i style="width:${db / tot * 100}%;background:${COLORI_CONFRONTO[1]}"></i></div><div class="lc-riga"><span>${esc(X.P[a].cognome)} ${da}</span><span>${db} ${esc(X.P[b].cognome)}</span></div></div>`;
}
document.addEventListener('click', e => {
  const t = e.target;
  const a = t.closest('[data-giri]'); if (a) { e.stopPropagation(); apriGiri(a.dataset.giri); return; }
  if (!t.closest('#giri')) return;
  if (t.closest('[data-giri-chiudi]')) { $('#giri').close(); return; }
  const s = t.closest('[data-giri-scopri]'); if (s) { finestreAttive(s.dataset.giriScopri).forEach(f => stato.visti.add(f.id)); salva(); disegnaGiri(); disegna(); return; }
  const m = t.closest('[data-giri-modo]');
  if (m) {
    giri.modo = m.dataset.giriModo;
    // restano scelti solo i piloti che si vedono nel grafico
    if (giri.dati) { const { P } = preparaGiri(giri.dati); giri.sel = new Set([...giri.sel].filter(n => visibileGiri(P[n]))); }
    disegnaGiri(); return;
  }
  const tt = t.closest('[data-giri-tutti]');
  if (tt && giri.dati) { const X = preparaGiri(giri.dati); giri.sel = tt.dataset.giriTutti === 'si' ? new Set(X.nums.filter(n => visibileGiri(X.P[n]))) : new Set(); disegnaGiri(); return; }
  if (t.closest('[data-giri-azzera]')) { giri.sel.clear(); disegnaGiri(); return; }
  const p = t.closest('[data-giri-p]'); if (p && !p.disabled) { const n = +p.dataset.giriP; giri.sel.has(n) ? giri.sel.delete(n) : giri.sel.add(n); disegnaGiri(); }
});

/* ======================================================================
   Il mio programma del weekend: per ogni sessione Diretta, Differita o No
   ====================================================================== */
const catSessione = s => eGara(s.sessione) ? 'gara' : eSprint(s.sessione) ? 'sprint' : eQualifica(s.sessione) ? 'qualifiche' : 'prove';
const idSess = (w, s) => `${w.id}|${s.classe}|${s.sessione}`;
const durataMs = s => durataTv(s) * 60000;
function sceltaDefault(w, s) {
  const d = stato.programmaDef?.[`${w.serie}|${catSessione(s)}`];
  if (d) return d;
  if (catSessione(s) === 'prove') return 'n';
  return s.tv8?.tipo === 'differita' ? 'r' : 'd';
}
const sceltaSess = (w, s) => stato.programma?.[idSess(w, s)] || sceltaDefault(w, s);
// orario in cui la guardi: diretta = in pista; differita = la differita TV8 (se c'è)
function quandoGuardi(w, s, c = sceltaSess(w, s)) {
  if (c === 'd' && s.inizio) return { da: new Date(s.inizio), dove: s.tv8?.tipo === 'diretta' ? 'TV8 e Sky' : 'Sky / NOW' };
  if (c === 'r') return s.tv8?.tipo === 'differita' ? { da: new Date(s.tv8.inizio), dove: 'TV8' } : { da: null, dove: s.tv8 ? 'registrata o on demand' : 'on demand su Sky / NOW' };
  return null;
}
// sessione vista in diretta già finita: per l'anti-spoiler conta come vista
function vistaInDiretta(f) {
  const [wid, classe, sessione] = f.id.split('|');
  const w = D.palinsesto.weekend.find(x => x.id === wid);
  const s = w?.sessioni.find(x => x.classe === classe && x.sessione === sessione);
  if (!w || !s || !s.inizio) return false;
  // solo se l'hai scelto tu (per la sessione o come scelta di partenza): la scelta automatica non scopre niente
  const scelta = stato.programma?.[f.id] || stato.programmaDef?.[`${w.serie}|${catSessione(s)}`];
  if (scelta !== 'd') return false;
  return adesso().getTime() > new Date(s.inizio).getTime() + durataMs(s);
}
// i weekend da mettere in programma: quelli in corso o in arrivo, tutti e tre i campionati, raggruppati per settimana
function weekendProgramma() {
  const t = adesso().getTime();
  const ws = D.palinsesto.weekend.filter(w => w.sessioni.some(s => new Date((s.inizio ? s : s.tv8).inizio).getTime() + 3 * 3600e3 > t));
  if (!ws.length) return [];
  const inizio = w => Math.min(...w.sessioni.map(s => Date.parse((s.inizio ? s : s.tv8).inizio)));
  const primo = Math.min(...ws.map(inizio));
  return ws.filter(w => inizio(w) - primo < 5 * 864e5).sort((a, b) => ELENCO_SERIE.indexOf(a.serie) - ELENCO_SERIE.indexOf(b.serie));
}
function voceProgramma() {
  const out = [];
  for (const w of weekendProgramma()) for (const s of w.sessioni) {
    if (!s.inizio && !s.tv8) continue;
    const c = sceltaSess(w, s), q = quandoGuardi(w, s, c);
    out.push({ w, s, c, q, ord: (q?.da || new Date(s.inizio || s.tv8.inizio)).getTime() });
  }
  return out.sort((a, b) => a.ord - b.ord);
}
function disegnaProgramma() {
  const el = $('#vista-programma');
  const voci = voceProgramma();
  if (!voci.length) {
    el.innerHTML = `<div class="vuoto"><strong>Nessun weekend in arrivo con gli orari</strong>Quando escono gli orari del prossimo GP (di solito tra lunedì e giovedì) qui scegli, sessione per sessione, se guardarla in diretta, in differita o per niente.</div>${programmaPredefiniti()}`;
    return;
  }
  const t = adesso();
  const attive = new Set(finestreAttive().map(f => f.id));
  let html = `<p class="nota">Per ogni sessione scegli <b>Diretta</b>, <b>Differita</b> o <b>No</b>. L’orario segue la tua scelta e l’anti-spoiler si regola da solo: quello che scegli di guardare in diretta si scopre appena finisce, il resto resta coperto finché non lo segni come visto.</p>
    <div class="pg-legenda">${[...new Set(voci.map(v => v.w.serie))].map(s => `<span><i style="background:${COLORE[s]}"></i>${SIGLA[s]} · ${esc(voci.find(v => v.w.serie === s).w.gp)}</span>`).join('')}</div>`;
  let giorno = '';
  const scelte = voci.filter(v => v.c !== 'n' && v.q?.da);
  for (const v of voci) {
    const { w, s, c, q } = v;
    const quando = q?.da || new Date(s.inizio || s.tv8.inizio);
    const k = fChiave.format(quando);
    if (k !== giorno) { const [gs, ...resto] = fGiornoBreve.format(quando).split(' '); html += `<h2 class="giorno"><strong>${esc(capital(gs))}</strong> ${esc(resto.join(' '))}</h2>`; giorno = k; }
    const id = idSess(w, s);
    const sov = c !== 'n' && q?.da && scelte.find(o => o !== v && o.q.da < q.da && o.q.da.getTime() + durataMs(o.s) > q.da.getTime());
    const finita = q?.da ? q.da.getTime() + durataMs(s) < t : new Date(s.inizio || s.tv8.inizio).getTime() + durataMs(s) < t;
    const nomeS = `${s.classe === 'F1' ? 'F1' : s.classe === 'SBK' ? 'SBK' : s.classe} · ${s.sessione}`;
    if (sov) html += `<div class="pg-sov">⚠️ Si sovrappone a ${esc(sov.s.classe === 'F1' ? 'F1' : sov.s.classe)} ${esc(sov.s.sessione)}</div>`;
    html += `<div class="pg-sess${c === 'n' ? ' no' : ''}${finita ? ' finita' : ''}" style="--c:${COLORE[w.serie]}">
      <div class="pg-ora">${c === 'n' ? '–' : q?.da ? ora(q.da.toISOString()) : '·'}<small>${c === 'd' ? 'Diretta' : c === 'r' ? 'Differita' : 'Non guardo'}</small></div>
      <div class="pg-cosa"><b>${esc(nomeS)}</b><small>${c === 'n' ? (s.tv8 ? `Su TV8 ${s.tv8.tipo === 'diretta' ? 'in diretta' : 'in differita'} alle ${ora(s.tv8.inizio)}` : 'Solo Sky') : esc(q?.dove || '')}${attive.has(id) ? ' · <span class="giallo">coperta</span>' : ''}</small>
        <div class="pg-scelta" role="group" aria-label="Come la guardi">${[['d', 'Diretta'], ['r', 'Differita'], ['n', 'No']].map(([x, tt]) => `<button type="button" class="${x}" data-pg="${esc(id)}|${x}" aria-pressed="${c === x}"${x === 'd' && !s.inizio ? ' disabled' : ''}>${tt}</button>`).join('')}</div>
      </div>
      ${attive.has(id) ? `<button type="button" class="bottone secondario piccolo" data-visto="${esc(id)}">Vista</button>` : ''}
    </div>`;
  }
  html += `<div class="pg-azioni"><button type="button" class="bottone secondario" data-pg-ricorda>Usa queste scelte anche nei prossimi weekend</button></div>${programmaPredefiniti()}`;
  el.innerHTML = html;
}
const NOMI_CAT = { gara: 'Gare', sprint: 'Sprint e Superpole Race', qualifiche: 'Qualifiche e Superpole', prove: 'Prove libere' };
function programmaPredefiniti() {
  const def = stato.programmaDef || {};
  const righe = Object.entries(def);
  if (!righe.length) return '<p class="nota piccola">Le scelte che fai valgono per questo weekend. Con il tasto qui sopra diventano quelle di partenza per i prossimi.</p>';
  return `<h2 class="sezione-titolo">Le tue scelte di partenza</h2><ul class="pg-def">${righe.sort().map(([k, v]) => { const [serie, cat] = k.split('|'); return `<li><span>${SIGLA[serie] || ''} · ${NOMI_CAT[cat] || cat}</span><b>${{ d: 'Diretta', r: 'Differita', n: 'No' }[v]}</b></li>`; }).join('')}</ul>
    <button type="button" class="testo-btn" data-pg-azzera>Torna alle scelte automatiche</button>`;
}
// banner in Home: il prossimo appuntamento del mio programma
function bannerProgramma() {
  const t = adesso().getTime();
  const voci = voceProgramma().filter(v => v.c !== 'n' && v.q?.da && v.q.da.getTime() + durataMs(v.s) > t);
  if (!voci.length) return '';
  const v = voci[0], inOnda = v.q.da.getTime() <= t;
  const nome = `${v.s.classe === 'F1' ? 'Formula 1' : v.s.classe === 'SBK' ? 'Superbike' : v.s.classe} ${v.s.sessione}`;
  return `<button type="button" class="banner-prog" data-vista="programma" style="--c:${COLORE[v.w.serie]}">
    <span class="bp-ic">${ico('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>')}</span>
    <span><small>Il mio programma${voci.length > 1 ? ` · ${voci.length} da guardare` : ''}</small><b>${esc(nome)}</b><em>${inOnda ? 'In onda ora' : `${esc(capital(fGiornoBreve.format(v.q.da)))} alle ${ora(v.q.da.toISOString())}`} · ${v.c === 'd' ? 'diretta' : 'differita'}</em></span><span class="freccia">›</span></button>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-pg]');
  if (b) {
    const i = b.dataset.pg.lastIndexOf('|'), id = b.dataset.pg.slice(0, i), v = b.dataset.pg.slice(i + 1);
    stato.programma = { ...(stato.programma || {}), [id]: v };
    const k = Object.keys(stato.programma); if (k.length > 150) k.slice(0, k.length - 150).forEach(x => delete stato.programma[x]);
    salva(); disegna(); return;
  }
  if (e.target.closest('[data-pg-ricorda]')) {
    const def = { ...(stato.programmaDef || {}) };
    for (const v of voceProgramma()) def[`${v.w.serie}|${catSessione(v.s)}`] = v.c;
    stato.programmaDef = def; salva(); disegna(); return;
  }
  if (e.target.closest('[data-pg-azzera]')) { stato.programmaDef = {}; salva(); disegna(); }
});

/* ======================================================================
   Guida al weekend: dal giovedì, cosa tenere d'occhio (senza risultati)
   ====================================================================== */
const PAROLE_RIENTRI = /rientr|infortun|frattur|operat|sostitut|wild ?card|salta il|torna in pista|forfait|non correr/i;
const PAROLE_TECNICA = /aggiornament|novit[aà] tecnic|evoluzion|aerodinamic|carena|telaio|nuovo motore|nuova moto|fondo|ala anteriore|pacchetto/i;
function bannerGuida(serie = stato.serie) {
  const oggi = oggiIso();
  const g = calendarioGioco(serie).find(x => x.data >= oggi);
  if (!g) return '';
  const giorni = giorniTra(oggi, g.data);
  if (giorni > 3) return '';
  const w = weekendCorrente(serie);
  const c = D.circuiti[g.circuito] || {};
  const coperto = finestreAttive(serie).length > 0;
  const punti = [];
  // classifica prima del weekend
  const righe = [...(D.classifica?.[serie]?.piloti || [])].sort((a, b) => b.punti - a.punti).slice(0, 3);
  if (righe.length && !coperto) punti.push(['📊', 'In classifica', righe.map((r, i) => `${i + 1}. ${esc(nomePil(r, serie))} ${r.punti}${i ? ` (−${righe[0].punti - r.punti})` : ''}`).join(' · ')]);
  else if (righe.length) punti.push(['📊', 'In classifica', 'Coperta dall’anti-spoiler']);
  const mp = w && typeof matchpoint === 'function' ? matchpoint(w) : null;
  if (mp && !coperto) punti.push(['🏆', 'Titolo in palio', `${esc(mp.nome || 'Il leader')} può chiudere il campionato in questo weekend`]);
  if (c.albo?.[serie]) { const a = c.albo[serie]; punti.push(['👑', 'Il re della pista', `${esc(a.piuVittorie)}${a.vittorie ? `, ${a.vittorie} vittorie` : ''}${a.ultimo ? ` · l’ultima edizione l’ha vinta ${esc(a.ultimo.chi)} (${a.ultimo.anno})` : ''}`]); }
  // dalle notizie degli ultimi 7 giorni (solo quelle non coperte)
  const recenti = D.notizie.articoli.filter(a => a.serie === serie && Date.now() - Date.parse(a.data) < 7 * 864e5 && !copertaNotizia(a));
  const link = a => `<a href="${esc(urlSicuro(a.link))}" target="_blank" rel="noopener noreferrer">${esc(a.titolo)}</a>`;
  const rientri = recenti.filter(a => PAROLE_RIENTRI.test(a.titolo)).slice(0, 2);
  if (rientri.length) punti.push(['🩹', 'Chi rientra o manca', rientri.map(link).join('<br>')]);
  const tecnica = recenti.filter(a => PAROLE_TECNICA.test(a.titolo)).slice(0, 2);
  if (tecnica.length) punti.push(['🔧', 'Novità tecniche', tecnica.map(link).join('<br>')]);
  const meteo = meteoGaraBreve(serie, g);
  if (meteo) punti.push(['🌦️', 'Meteo della gara', meteo]);
  const rec = c.record?.[serie];
  if (c.lunghezza) punti.push(['🏁', esc(c.nome || 'Il circuito'), `${String(c.lunghezza).replace('.', ',')} km${c.curve ? ` · ${c.curve} curve` : ''}${rec ? ` · record ${esc(rec.tempo)} (${esc(rec.chi)}, ${rec.anno})` : ''}`]);
  if (!punti.length) return '';
  return `<details class="guida" style="--c:${COLORE[serie]}"${stato.guidaAperta === g.data + serie ? ' open' : ''} data-guida="${esc(g.data + serie)}">
    <summary><span class="gd-ic">📋</span><span><small>Guida al weekend</small><b>${esc(g.gp)}</b></span><span class="freccia">›</span></summary>
    <ul class="gd-punti">${punti.map(([i, t, x]) => `<li><span class="gd-i">${i}</span><span><b>${t}</b><small>${x}</small></span></li>`).join('')}</ul>
    <button type="button" class="testo-btn" data-glossario-apri>Glossario e regole ›</button>
  </details>`;
}
document.addEventListener('toggle', e => { const d = e.target.closest?.('[data-guida]'); if (d) stato.guidaAperta = d.open ? d.dataset.guida : null; }, true);

/* ======================================================================
   Stagioni del pilota, anche a confronto con altri piloti
   ====================================================================== */
const confrontoStagioni = new Map(); // id pilota → piloti aggiunti al confronto (solo per la sessione)
function graficoStagioni(p) {
  const base = (D.storico?.[p.id] || []).filter(r => !r.inCorso || r.pos);
  if (base.length < 2) return '';
  const altri = [...(confrontoStagioni.get(p.id) || [])].map(pilota).filter(Boolean);
  const serie = [p, ...altri].map((x, i) => ({ p: x, col: COLORI_CONFRONTO[i], righe: (D.storico?.[x.id] || []) }));
  const anni = serie.flatMap(s => s.righe.map(r => r.anno));
  const a0 = Math.min(...anni), a1 = Math.max(...anni);
  const maxPos = Math.min(30, Math.max(10, ...serie.flatMap(s => s.righe.map(r => r.pos))));
  const W = 320, H = 170, L = 26, T = 10, B = 22, R = 8;
  const x = a => L + (a1 === a0 ? 0 : (a - a0) / (a1 - a0) * (W - L - R));
  const y = pos => T + (pos - 1) / (maxPos - 1) * (H - T - B);
  let g = '';
  [1, 5, 10, 15, 20, 25, 30].filter(v => v <= maxPos).forEach(v => { g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="st-g"/><text x="${L - 4}" y="${y(v) + 3}" class="st-ax" text-anchor="end">${v}°</text>`; });
  const passo = a1 - a0 > 12 ? 4 : a1 - a0 > 6 ? 2 : 1;
  for (let a = a0; a <= a1; a++) if ((a - a0) % passo === 0 || a === a1) g += `<text x="${x(a)}" y="${H - 6}" class="st-ax" text-anchor="middle">${String(a).slice(2)}</text>`;
  serie.slice().reverse().forEach(s => {
    const pts = s.righe.filter(r => r.pos).map(r => [x(r.anno), y(Math.min(r.pos, maxPos)), r]);
    g += `<polyline points="${pts.map(q => q[0] + ',' + q[1]).join(' ')}" fill="none" stroke="${s.col}" stroke-width="${s.p === p ? 2.6 : 2}" stroke-linejoin="round"/>`;
    pts.forEach(([px, py, r]) => {
      const top = !/^(MotoGP|Formula 1|Superbike)$/.test(r.campionato);
      g += `<circle cx="${px}" cy="${py}" r="${r.pos === 1 ? 4.5 : 3}" fill="${r.pos === 1 ? '#ffd23f' : top ? '#1d1f23' : s.col}" stroke="${s.col}" stroke-width="1.6"><title>${r.anno} · ${esc(r.campionato)} · ${r.pos}°</title></circle>`;
    });
  });
  const ok = base.filter(r => r.pos);
  const migliore = ok.reduce((m, r) => (r.pos < m.pos || (r.pos === m.pos && /MotoGP|Formula 1|Superbike/.test(r.campionato)) ? r : m), ok[0]);
  const candidati = D.piloti.filter(x => x.id !== p.id && (stato.preferiti.has(x.id) || x.serie === p.serie) && (D.storico?.[x.id] || []).length > 1)
    .sort((a, b) => (stato.preferiti.has(b.id) - stato.preferiti.has(a.id)) || (a.serie === p.serie ? -1 : 1) - (b.serie === p.serie ? -1 : 1)).slice(0, 24);
  const scelti = confrontoStagioni.get(p.id) || new Set();
  return `<h3 class="pal-titolo">Stagione per stagione</h3>
    <div class="st-carta"><svg viewBox="0 0 ${W} ${H}" class="st-svg" role="img" aria-label="Posizione finale in campionato anno per anno">${g}</svg></div>
    <div class="st-leg">${serie.map(s => `<span><i style="background:${s.col}"></i>${esc(s.p.cognome)}</span>`).join('')}<span class="st-nota">● pieno: classe regina · ○ vuoto: altre categorie · giallo: titolo</span></div>
    <div class="lc-num tre"><div><b>${migliore.anno}</b><small>miglior stagione (${migliore.pos}° ${esc(migliore.campionato)})</small></div><div><b>${(p.palmares?.titoli || []).length}</b><small>titoli</small></div><div><b>${base.length}</b><small>stagioni lette</small></div></div>
    <details class="st-confronta"${scelti.size ? ' open' : ''}><summary>Confronta con altri piloti${scelti.size ? ` (${scelti.size})` : ''}</summary>
      <div class="lc-chips">${candidati.map(x => `<button type="button" data-st="${esc(p.id)}|${esc(x.id)}" aria-pressed="${scelti.has(x.id)}" style="--c:${scelti.has(x.id) ? COLORI_CONFRONTO[[...scelti].indexOf(x.id) + 1] : '#555b63'}"><i></i>${esc(x.cognome)}${stato.preferiti.has(x.id) ? ' <b>★</b>' : ''}</button>`).join('')}</div>
      <p class="nota piccola">Fino a 5 piloti insieme.</p></details>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-st]');
  if (!b) return;
  e.stopPropagation();
  const [pid, xid] = b.dataset.st.split('|');
  const s = confrontoStagioni.get(pid) || new Set();
  s.has(xid) ? s.delete(xid) : s.size < 5 && s.add(xid);
  confrontoStagioni.set(pid, s);
  const box = b.closest('.st-box');
  if (box) box.innerHTML = graficoStagioni(pilota(pid));
});

/* ======================================================================
   I miei circuiti: dai GP votati nel diario
   ====================================================================== */
function mieiCircuiti(anno) {
  const per = new Map();
  for (const [k, v] of Object.entries(stato.diario)) {
    if (v.saltato || (anno && +v.data.slice(0, 4) !== anno)) continue;
    const g = calendarioGioco(v.serie).find(x => x.data === v.data);
    const id = g?.circuito || v.gp;
    const c = per.get(id) || { id, serie: new Set(), voti: [], gp: [] };
    c.serie.add(v.serie); c.voti.push(v.voto); c.gp.push({ k, ...v });
    per.set(id, c);
  }
  return [...per.values()].map(c => ({ ...c, media: c.voti.reduce((a, b) => a + b, 0) / c.voti.length })).sort((a, b) => b.media - a.media || b.voti.length - a.voti.length);
}
function htmlCircuiti() {
  const l = mieiCircuiti();
  if (!l.length) return '<div class="vuoto"><strong>Ancora nessun circuito</strong>Vota i GP che guardi: qui vedrai le piste che ti hanno fatto divertire di più.</div>';
  return `<ol class="mc-lista">${l.map(c => {
    const info = D.circuiti[c.id] || {};
    const serie = [...c.serie];
    const re = serie.map(s => info.albo?.[s] ? `${SIGLA[s]}: ${info.albo[s].piuVittorie}${info.albo[s].vittorie ? ` (${info.albo[s].vittorie})` : ''}` : '').filter(Boolean).join(' · ');
    const mappa = D.mappe[c.id];
    return `<li><button type="button" class="mc-voce" data-circuito="${esc(c.id)}">${mappa ? sagoma(mappa, 'mc-mappa', serie[0]) : '<span class="mc-mappa"></span>'}
      <span class="mc-testo"><b>${serie.map(s => `<span class="tag-serie ts-${s}">${CORTO[s]}</span>`).join('')}${esc(info.nome || c.gp[0].gp)}</b>
      <small>${c.voti.length} ${c.voti.length === 1 ? 'GP visto' : 'GP visti'}${re ? ` · re della pista ${esc(re)}` : ''}</small></span>
      <span class="mc-voto">${stelleTesto(Math.round(c.media))}<small>${c.media.toFixed(1).replace('.', ',')}</small></span></button></li>`; }).join('')}</ol>
    <p class="nota">Media dei tuoi voti per pista, dal migliore. Tocca un circuito per la sua scheda.</p>`;
}

/* ======================================================================
   Glossario e regole: bandiere disegnate, filtri per argomento
   ====================================================================== */
const CAT_GLOSS = [['tutto', 'Tutto'], ['bandiere', 'Bandiere'], ['penalita', 'Penalità'], ['regole', 'Regole'], ['tecnica', 'Tecnica']];
const BANDIERE = {
  'Bandiera gialla': 'background:#ffd23f', 'Bandiera rossa': 'background:#e4002b', 'Bandiera verde': 'background:#2fbf71', 'Bandiera blu': 'background:#2d6cdf',
  'Bandiera bianca': 'background:#f2f2f2', 'Bandiera a scacchi': 'background:repeating-conic-gradient(#111 0 25%,#f2f2f2 0 50%) 0 0/9px 9px',
  'Bandiera gialla e rossa a strisce': 'background:repeating-linear-gradient(90deg,#ffd23f 0 4px,#e4002b 4px 8px)',
  'Bandiera nera': 'background:#111', 'Bandiera nera con disco arancione': 'background:radial-gradient(circle,#ff8c42 0 34%,#111 36%)',
  'Bandiera bianca e nera divisa in diagonale': 'background:linear-gradient(135deg,#111 0 50%,#f2f2f2 50%)', 'Bandiera bianca con croce rossa': 'background:linear-gradient(45deg,transparent 44%,#e4002b 44% 56%,transparent 56%),linear-gradient(-45deg,transparent 44%,#e4002b 44% 56%,transparent 56%),#f2f2f2'
};
const catGlossario = ([k, , c]) => c || (/^Bandiera/.test(k) ? 'bandiere' : 'tecnica');
let filtroGlossario = 'tutto';
function htmlGlossario(lista) {
  const voci = lista.filter(x => filtroGlossario === 'tutto' || catGlossario(x) === filtroGlossario).sort((a, b) => a[0].localeCompare(b[0], 'it'));
  return `<div class="commuta piccolo gl-filtri" role="group" aria-label="Argomento">${CAT_GLOSS.map(([k, t]) => `<button type="button" data-gl-filtro="${k}" aria-pressed="${filtroGlossario === k}">${t}</button>`).join('')}</div>
    <label class="g-cerca"><span class="nascosto">Cerca nel glossario</span><input type="search" placeholder="Cerca: bandiera, long lap, DRS…" data-pw-glossario autocomplete="off"></label>
    <dl class="glossario">${voci.map(x => { const [k, v] = x; const b = BANDIERE[k];
      return `<div data-voce="${esc(compatto(k + ' ' + v))}"><dt>${b ? `<span class="gl-band" style="${b}"></span>` : ''}${esc(k)}${x[3] ? ` <small class="gl-serie">${esc(x[3])}</small>` : ''}</dt><dd>${esc(v)}</dd></div>`; }).join('')}</dl>`;
}
document.addEventListener('click', e => {
  const f = e.target.closest('[data-gl-filtro]');
  if (f) { filtroGlossario = f.dataset.glFiltro; disegna(); return; }
  if (e.target.closest('[data-glossario-apri]')) { garage.scheda = 'glossario'; mostra('garage'); }
});

/* ======================================================================
   Feed Instagram: tasto «torna su» accanto al selettore del campionato
   ====================================================================== */
(function tornaSu() {
  let btn = null;
  const nelFeed = () => stato.vista === 'notizie' && ['social', 'atleti'].includes(stato.filtro);
  function aggiorna() {
    const mostra_ = nelFeed() && window.scrollY > 500;
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'su-feed'; btn.setAttribute('aria-label', 'Torna all’inizio del feed');
      btn.innerHTML = ico('<path d="M12 19V5M5 12l7-7 7 7"/>');
      btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
      document.body.appendChild(btn);
    }
    // vicino al selettore: sopra la barra in basso, allineato al selettore del campionato
    const sel = document.querySelector('#barraBasso .bb-serie, #barraBasso [data-serie-cicla], #barraBasso [data-serie-menu], #barraBasso .bb-sel');
    const barra = $('#barraBasso');
    if (barra) {
      const r = (sel || barra).getBoundingClientRect(), rb = barra.getBoundingClientRect();
      btn.style.bottom = `${Math.max(16, innerHeight - rb.top + 10)}px`;
      btn.style.left = `${Math.min(innerWidth - 56, Math.max(10, r.left + r.width / 2 - 23))}px`;
    }
    btn.classList.toggle('su', mostra_);
    btn.tabIndex = mostra_ ? 0 : -1;
  }
  addEventListener('scroll', aggiorna, { passive: true });
  addEventListener('resize', aggiorna);
  document.addEventListener('click', () => setTimeout(aggiorna, 50));
})();

/* ======================================================================
   Paddock · Squadre e costruttori: andamento dell'anno, come per i piloti
   ====================================================================== */
const nascostiSquadre = new Set();
function bloccoAndamentoSquadre(serie, tabella, righe) {
  const dati = typeof datiStagione === 'function' ? datiStagione(serie) : null;
  if (!dati || dati.corse < 2 || !righe?.length) return '';
  // costruttori in MotoGP e Superbike: conta il miglior pilota di ogni marca; squadre (e costruttori F1): somma dei piloti
  const perMarca = tabella === 'costruttori' && serie !== 'f1';
  const chiave = p => compatto(perMarca ? p.moto : p.team);
  const gruppi = righe.slice(0, 6).map(r => ({ r, k: compatto(r.nome), membri: [] }));
  for (const x of dati.piloti) {
    const p = x.p || (x.id && pilota(x.id));
    if (!p) continue;
    const k = chiave(p);
    const g = gruppi.find(g => k && (g.k.includes(k) || k.includes(g.k)));
    if (g) g.membri.push(x);
  }
  const ok = gruppi.filter(g => g.membri.length);
  if (ok.length < 2) return '';
  const scelti = ok.map((g, i) => {
    let tot = 0;
    const round = dati.round.map((_, j) => { const pti = perMarca ? Math.max(0, ...g.membri.map(m => m.round[j]?.pti || 0)) : g.membri.reduce((n, m) => n + (m.round[j]?.pti || 0), 0); tot += pti; return { tot }; });
    return { p: { round, nome: g.r.nome }, colore: COLORI_LINEE[i], tratteggio: i >= 3 && i < 5, spesso: i === 0 };
  });
  const visibili = scelti.filter(x => !nascostiSquadre.has(x.p.nome));
  return `<section class="andamento">
    <div class="and-testa"><strong>Andamento ${dati.anno}</strong><small>punti dopo ogni ${serie === 'sbk' ? 'round' : 'GP'}</small></div>
    ${svgAndamento(dati, visibili.length ? visibili : scelti)}
    <div class="and-legenda">${scelti.map(x => `<button type="button" data-and-sq="${esc(x.p.nome)}" aria-pressed="${!nascostiSquadre.has(x.p.nome)}"><i style="background:${x.colore}"></i>${esc(x.p.nome.replace(/ (Racing|MotoGP|Team|Factory|Formula One|F1 Team).*$/i, ''))}</button>`).join('')}</div>
    <p class="nota piccola">Calcolato dai risultati dei piloti di ${perMarca ? 'ogni marca (conta il migliore di ogni gara)' : 'ogni squadra'} gara per gara: può scostarsi di poco dalla classifica ufficiale.</p>
  </section>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-and-sq]');
  if (!b) return;
  const n = b.dataset.andSq; nascostiSquadre.has(n) ? nascostiSquadre.delete(n) : nascostiSquadre.add(n); disegna();
});

/* ======================================================================
   Scheda pilota: la stagione sulla linea del tempo (podi in evidenza, il resto in piccolo)
   ====================================================================== */
function lineaRisultati(p) {
  const dati = typeof datiStagione === 'function' ? datiStagione(p.serie) : null;
  const r = dati?.piloti.find(x => x.id === p.id);
  if (!r || !dati.corse) return '';
  const cal = (D.calendario?.[p.serie]?.gare || []).filter(g => +g.data.slice(0, 4) === dati.anno);
  const dal = copertoDal(p.serie);
  const sbk = p.serie === 'sbk';
  const voce = (pos, testo) => pos && pos <= 3 ? `<span class="lr-med m${pos}">${pos}</span>` : `<span class="lr-pic">${pos ? pos + '°' : testo}</span>`;
  let podi = 0, vittorie = 0;
  const righe = [];
  for (let i = 0; i < dati.corse; i++) {
    const g = cal[i], ro = r.round[i];
    if (g && dal && new Date(g.data + 'T23:59:00Z') >= dal) break; // anti-spoiler
    const gare = ro.gare, sprint = ro.sprint;
    gare.forEach(x => { if (x && x <= 3) podi++; if (x === 1) vittorie++; });
    const migliore = Math.min(...gare.filter(Boolean), 99);
    const podio = migliore <= 3;
    const nome = g ? g.gp.replace(/^gran premio (d'|dell'|del |della |di |dei |delle )?/i, 'GP ') : dati.round[i];
    const testoGare = gare.length ? gare.map(x => voce(x, 'rit.')).join('') : '<span class="lr-pic">non corso</span>';
    const testoSprint = sprint.length ? `<small class="lr-sp">${sbk ? 'SR' : 'Sprint'} ${sprint.map(x => x <= 3 ? `<b>${x}°</b>` : x + '°').join(' ')}</small>` : '';
    const nGare = sbk ? 2 : 1;
    righe.push(`<li class="${podio ? 'podio' : ''}${migliore === 1 ? ' vinta' : ''}"><span class="lr-punto"></span><span class="lr-gp"><b>${esc(nome)}</b>${g ? `<small>${esc(fGiornoMeseBreve(g.data))}</small>` : ''}</span><span class="lr-ris"><span class="lr-spc">${testoSprint}</span><span class="lr-gara">${testoGare}</span></span></li>`);
  }
  if (!righe.length) return '';
  return `<div class="lr-box"><h3 class="pal-titolo">La stagione ${dati.anno} gara per gara</h3>
    <p class="nota piccola">${vittorie} ${vittorie === 1 ? 'vittoria' : 'vittorie'} e ${podi} podi nelle gare${p.serie === 'motogp' ? ' della domenica' : ''}. I podi sono in evidenza.</p>
    <ol class="linea-ris">${righe.reverse().join('')}</ol></div>`;
}

/* ======================================================================
   Pit wall · Lap chart: l'elenco di tutte le gare con il giro per giro
   ====================================================================== */
let lcAnno = null, lcSerie = null;
function disegnaLapchart() {
  const el = $('#vista-lapchart');
  if (!GIRI.indice.length) { el.innerHTML = '<div class="vuoto"><strong>Carico l’elenco delle gare…</strong></div>'; return; }
  const anni = [...new Set(GIRI.indice.map(g => g.anno))].sort((a, b) => b - a);
  if (!anni.includes(lcAnno)) lcAnno = anni[0];
  const serieDisp = ELENCO_SERIE.filter(s => GIRI.indice.some(g => g.serie === s && g.anno === lcAnno));
  if (!lcSerie) lcSerie = stato.tutti ? 'tutte' : stato.serie;
  if (lcSerie !== 'tutte' && !serieDisp.includes(lcSerie)) lcSerie = 'tutte';
  const gare = GIRI.indice.filter(g => g.anno === lcAnno && (lcSerie === 'tutte' || g.serie === lcSerie));
  // raggruppo Sprint e Gara dello stesso weekend
  const weekend = new Map();
  for (const g of gare) {
    const gara = g.sessione === 'Gara' ? g : gare.find(x => x.serie === g.serie && x.sessione === 'Gara' && Math.abs(Date.parse(x.data) - Date.parse(g.data)) <= 2.1 * 864e5) || g;
    const k = gara.chiave;
    if (!weekend.has(k)) weekend.set(k, { serie: g.serie, data: gara.data, gp: gara.gp, voci: [] });
    weekend.get(k).voci.push(g);
  }
  const elenco = [...weekend.values()].sort((a, b) => b.data.localeCompare(a.data));
  let html = `<div class="commuta" role="group" aria-label="Stagione">${anni.map(a => `<button type="button" data-lc-anno="${a}" aria-pressed="${a === lcAnno}">${a}</button>`).join('')}</div>
    <div class="commuta piccolo" role="group" aria-label="Campionato"><button type="button" data-lc-serie="tutte" aria-pressed="${lcSerie === 'tutte'}">Tutti</button>${serieDisp.map(s => `<button type="button" data-lc-serie="${s}" aria-pressed="${lcSerie === s}">${SIGLA[s]}</button>`).join('')}</div>`;
  if (!elenco.length) html += '<div class="vuoto"><strong>Nessuna gara</strong>Per questo campionato il lap chart non è ancora disponibile.</div>';
  html += `<ol class="lc-elenco">${elenco.map(w => {
    const g = calendarioGioco(w.serie).find(x => Math.abs(Date.parse(x.data + 'T12:00:00Z') - Date.parse(w.data + 'T12:00:00Z')) <= 1.1 * 864e5);
    const nome = g?.gp || w.gp;
    const coperta = garaCoperta(w.serie, w.data);
    const voci = w.voci.sort((a, b) => (a.sessione === 'Sprint' ? 0 : 1) - (b.sessione === 'Sprint' ? 0 : 1));
    return `<li><span class="lc-e-testo"><b><span class="tag-serie ts-${w.serie}">${CORTO[w.serie]}</span>${esc(nome)}</b><small>${esc(fGiornoMeseBreve(w.data))}${coperta ? ' · coperta dall’anti-spoiler' : ''}</small></span>
      <span class="lc-e-tasti">${voci.map(v => `<button type="button" class="chip-btn" data-giri="${esc(v.chiave)}">${v.sessione}</button>`).join('')}</span></li>`;
  }).join('')}</ol>
  <p class="nota piccola">${lcSerie === 'sbk' ? '' : 'Superbike: il lap chart non è ancora disponibile. '}Le gare nuove arrivano da sole qualche ora dopo la fine.</p>`;
  el.innerHTML = html;
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-lc-anno]'); if (a) { lcAnno = +a.dataset.lcAnno; disegna(); return; }
  const s = e.target.closest('[data-lc-serie]'); if (s) { lcSerie = s.dataset.lcSerie; disegna(); }
});

/* ======================================================================
   Calendario: risultato del GP (podio, Sprint, pole) insieme al lap chart
   ====================================================================== */
function pilotaDaNome(serie, nome) {
  const n = compatto(nome || '');
  if (!n) return null;
  return D.piloti.filter(p => p.serie === serie && n.endsWith(compatto(p.cognome))).sort((a, b) => compatto(b.cognome).length - compatto(a.cognome).length)[0] || null;
}
const cognomeDa = (serie, nome) => pilotaDaNome(serie, nome)?.cognome || String(nome || '').split(' ').slice(1).join(' ') || nome;
// podio e dati del GP: prima dai dettagli del GP, poi dai risultati gara per gara della stagione
function esitoGp(serie, g, i) {
  const anno = g.data.slice(0, 4);
  const vicino = d => d && Math.abs(Date.parse(d + 'T12:00:00Z') - Date.parse(g.data + 'T12:00:00Z')) < 2 * 864e5;
  const det = Object.values(D.gpDettagli?.[serie]?.[anno] || {}).find(x => vicino(x.data) && !x.futuro);
  if (det?.podio?.length >= 3) return { gare: [det.podio.slice(0, 3)], sprint: det.sprint?.[0] || null, pole: det.pole?.chi || null };
  // da stagione.json (Superbike: Gara 1 e Gara 2, Superpole Race)
  const dati = typeof datiStagione === 'function' ? datiStagione(serie) : null;
  if (!dati || String(dati.anno) !== anno || i >= dati.corse) return null;
  const nome = x => x.p ? `${x.p.nome} ${x.p.cognome}` : (pilota(x.id)?.cognome || '');
  const nGare = Math.max(...dati.piloti.map(x => x.round[i]?.gare.length || 0));
  const gare = [];
  for (let k = 0; k < nGare; k++) {
    const podio = [1, 2, 3].map(pos => dati.piloti.find(x => x.round[i]?.gare[k] === pos)).map(x => x ? nome(x) : null);
    if (podio[0]) gare.push(podio);
  }
  const sp = dati.piloti.find(x => x.round[i]?.sprint?.[0] === 1);
  return gare.length ? { gare, sprint: sp ? nome(sp) : null, pole: null } : null;
}
function esitoCal(serie, g, i, coperto) {
  const lc = bottoniLc(serie, g.data);
  const es = esitoGp(serie, g, i);
  if (!es && !lc) return '';
  let corpo = '';
  if (coperto) corpo = `<div class="ce-coperto">${SCUDO}<span>Risultato coperto dall’anti-spoiler</span></div>`;
  else if (es) {
    const riga = (podio, titolo) => {
      const v = pilotaDaNome(serie, podio[0]);
      return `<div class="ce-gara">${titolo ? `<span class="ce-tit">${titolo}</span>` : ''}
        <span class="ce-vinc" style="--tc:${v ? coloreTeamSerie(v.team, serie) : 'var(--giallo)'}"><span class="ce-coppa" aria-hidden="true">1</span><b>${esc(cognomeDa(serie, podio[0]))}</b>${v ? `<small>${esc(v.team)}</small>` : ''}</span>
        <span class="ce-altri">${podio.slice(1).map((n, k) => n ? `<span><i class="m${k + 2}">${k + 2}</i>${esc(cognomeDa(serie, n))}</span>` : '').join('')}</span></div>`;
    };
    corpo = es.gare.map((p, k) => riga(p, es.gare.length > 1 ? `Gara ${k + 1}` : '')).join('');
    const extra = [es.sprint ? `${serie === 'sbk' ? 'Superpole Race' : 'Sprint'}: <b>${esc(cognomeDa(serie, es.sprint))}</b>` : '', es.pole ? `Pole: <b>${esc(cognomeDa(serie, es.pole))}</b>` : ''].filter(Boolean);
    if (extra.length) corpo += `<div class="ce-extra">${extra.join('<span class="ce-sep">·</span>')}</div>`;
  }
  return `<div class="cal-esito">${corpo}${lc}</div>`;
}
function bottoniLc(serie, data) {
  const gara = garaGiri(serie, data), sprint = garaGiri(serie, data, 'Sprint');
  if (!gara && !sprint) return '';
  return `<div class="ce-lc"><span class="lc-cal-et">${ico('<path d="M3 17l5-5 4 3 8-9"/><path d="M3 21h18"/>')}Lap chart</span><span class="lc-cal-seg">${sprint ? `<button type="button" data-giri="${esc(sprint.chiave)}">Sprint</button>` : ''}${gara ? `<button type="button" data-giri="${esc(gara.chiave)}">Gara</button>` : ''}</span></div>`;
}
