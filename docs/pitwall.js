'use strict';
/* RacingTv · Pit wall: le funzioni in più (gioco dei pronostici, quiz, riepilogo della stagione,
   grafico del campionato, testa a testa, schieramenti e novità della prossima stagione).
   Usa i dati e gli aiuti di app.js (D, stato, esc, salva, disegna, mostra…). */

const oggiIso = () => fIso.format(adesso());
const giorniTra = (da, a) => Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(da + 'T12:00:00Z')) / 864e5);
const fGiornoMese = d => fmt({ day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
const fGiornoMeseBreve = d => fmt({ day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'));
const cognomeDi = nome => { const p = String(nome || '').trim().split(/\s+/); return p.length > 1 ? p.slice(1).join(' ') : p[0] || ''; };
const ICONA = {
  gioco: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.4 6.6 19.4l1.3-6L3.4 9.3l6-.7z"/>',
  quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"/>',
  riepilogo: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  duello: '<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 20c0-3 2-5 5-5s5 2 5 5M12 20c0-3 2-5 5-5s5 2 5 5"/>',
  mercato: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  novita: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5"/>',
  test: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  hof: '<path d="M5 21h14M7 21V10M17 21V10M12 21V10M3 10l9-6 9 6z"/>',
  garage: '<path d="M3 21V9l9-6 9 6v12M7 21v-8h10v8M7 17h10"/>',
  calendario: '<path d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5M12 13v5M9.5 15.5h5"/>',
  impostazioni: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  bandiera: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  chiudi: '<path d="M6 6l12 12M18 6L6 18"/>',
  diario: '<path d="M5 3h12a2 2 0 0 1 2 2v16l-4-2-4 2-4-2-2 1V5a2 2 0 0 1 2-2zM9 8h6M9 12h6"/>',
  lapchart: '<path d="M3 17l5-5 4 3 8-9"/><path d="M3 21h18M3 3v18"/>',
  programma: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M8 14h3M8 17h6"/>',
  glossario: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 0 2 2h13M9 8h6M9 11h4"/>',
  atleti: '<circle cx="14" cy="4.5" r="2"/><path d="M8 21l3-6 3 2v4M6 12l3-4h5l3 4M11 15l1-7"/>'
};
const icona = k => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONA[k]}</svg>`;

/* ---------- Stagione gara per gara (da Wikipedia, docs/data/stagione.json) ---------- */
const posNum = t => { const m = /^(\d+)/.exec(t || ''); return m ? +m[1] : null; };
// la stagione da raccontare: quella del calendario se ha già dei risultati, altrimenti la precedente
function annoStagione(serie) {
  const cal = D.calendario?.[serie];
  const anno = cal?.gare?.length ? +cal.gare[0].data.slice(0, 4) : adesso().getFullYear();
  return D.stagione?.[anno]?.[serie]?.piloti?.length ? anno : anno - 1;
}
const cacheStagione = new Map();
function datiStagione(serie, anno = annoStagione(serie)) {
  const s = D.stagione?.[anno]?.[serie];
  if (!s?.piloti?.length || !s.round?.length) return null;
  const chiave = `${serie}|${anno}|${D.stagione.aggiornato}`;
  if (cacheStagione.has(chiave)) return cacheStagione.get(chiave);
  const sbk = serie === 'sbk';
  // in Superbike tre colonne per round (R1, SR, R2): le raggruppo
  const gruppi = [];
  s.round.forEach((r, i) => {
    const nome = sbk ? r.split(' ')[0] : r;
    const tipo = sbk ? (/SR$/i.test(r) ? 'sprint' : 'gara') : 'gara';
    const g = sbk && gruppi.at(-1)?.nome === nome ? gruppi.at(-1) : (gruppi.push({ nome, colonne: [] }), gruppi.at(-1));
    g.colonne.push({ i, tipo });
  });
  const tg = PUNTI[serie]?.Gara || [], ts = PUNTI[serie]?.Sprint || [];
  const piloti = s.piloti.map(r => {
    const p = r.id ? pilota(r.id) : null;
    let tot = 0;
    const st = { vittorie: 0, podi: 0, pole: 0, sprintVinte: 0, sprintPodi: 0, ritiri: 0, gare: 0, somma: 0, migliore: null, giriVeloci: 0 };
    const round = gruppi.map(g => {
      let pti = 0;
      const gare = [], sprint = [];
      for (const c of g.colonne) {
        const [testo, sup, pole, gv] = r.gare[c.i] || ['', '', 0, 0];
        const pos = posNum(testo), sp = posNum(sup);
        if (c.tipo === 'sprint') { if (pos) { pti += ts[pos - 1] || 0; sprint.push(pos); if (pos === 1) st.sprintVinte++; if (pos <= 3) st.sprintPodi++; } }
        else {
          if (pos) { pti += tg[pos - 1] || 0; gare.push(pos); st.gare++; st.somma += pos; if (pos === 1) st.vittorie++; if (pos <= 3) st.podi++; st.migliore = Math.min(st.migliore ?? 99, pos); }
          else if (/^(ret|dnf|nc|dsq)/i.test(testo)) { st.ritiri++; gare.push(null); }
          if (sp) { pti += ts[sp - 1] || 0; sprint.push(sp); if (sp === 1) st.sprintVinte++; if (sp <= 3) st.sprintPodi++; }
          if (pole && (!sbk || c === g.colonne[0])) st.pole++; // in Superbike la Superpole vale per il round: conto solo Gara 1
          if (gv) st.giriVeloci++;
        }
      }
      tot += pti;
      return { pti, gare, sprint, tot };
    });
    const nome = p ? p.cognome : cognomeDi(r.nome);
    return { id: r.id, p, nomeCompleto: r.nome, nome, pos: r.pos, punti: r.punti ?? tot, calcolati: tot, round, st };
  });
  // la classifica dei piloti si ordina per i punti ufficiali; le altre statistiche le calcolo
  const out = { serie, anno, round: gruppi.map(g => g.nome), piloti, corse: gruppi.filter((g, i) => piloti.some(p => p.round[i].gare.length || p.round[i].sprint.length)).length };
  cacheStagione.set(chiave, out);
  return out;
}
const classificaPer = (dati, campo, n = 3) => [...dati.piloti].filter(p => p.st[campo] > 0).sort((a, b) => b.st[campo] - a.st[campo] || a.pos - b.pos).slice(0, n);

/* ---------- Grafico: andamento del campionato ---------- */
const COLORI_LINEE = ['#e4002b', '#ffd23f', '#4cc9f0', '#f2f2f2', '#ff8c42', '#b28dff', '#7ae582'];
const nascosti = new Set();
function svgAndamento(dati, scelti, { alto = 190, conAssi = true } = {}) {
  const L = 340, M = { s: conAssi ? 30 : 4, d: 6, a: 8, b: conAssi ? 20 : 6 };
  const n = dati.corse;
  if (n < 2) return '';
  const max = Math.max(...scelti.map(x => x.p.round[n - 1]?.tot || 0), 1);
  const X = i => M.s + (L - M.s - M.d) * (i / (n - 1));
  const Y = v => alto - M.b - (alto - M.a - M.b) * (v / max);
  const passo = max > 300 ? 100 : max > 120 ? 50 : 25;
  let griglia = '';
  if (conAssi) {
    for (let v = 0; v <= max; v += passo) griglia += `<line x1="${M.s}" x2="${L - M.d}" y1="${Y(v)}" y2="${Y(v)}" class="gr-riga"/><text x="${M.s - 5}" y="${Y(v) + 4}" class="gr-asse" text-anchor="end">${v}</text>`;
    const ogni = n > 16 ? 4 : n > 8 ? 2 : 1;
    dati.round.slice(0, n).forEach((r, i) => { if (i % ogni === 0) griglia += `<text x="${X(i)}" y="${alto - 5}" class="gr-asse" text-anchor="middle">${esc(r.slice(0, 3))}</text>`; });
  }
  const linee = scelti.map(x => {
    const pts = x.p.round.slice(0, n).map((r, i) => `${X(i).toFixed(1)},${Y(r.tot).toFixed(1)}`).join(' ');
    return `<polyline points="${pts}" fill="none" stroke="${x.colore}" stroke-width="${x.spesso ? 3 : 2}" stroke-linejoin="round" stroke-linecap="round"${x.tratteggio ? ' stroke-dasharray="5 4"' : ''}/>`;
  }).join('');
  return `<svg class="grafico" viewBox="0 0 ${L} ${alto}" role="img" aria-label="Punti accumulati gara dopo gara">${griglia}${linee}</svg>`;
}
function bloccoAndamento(serie) {
  const dati = datiStagione(serie);
  if (!dati || dati.corse < 2) return '';
  const primi = [...dati.piloti].sort((a, b) => a.pos - b.pos);
  const scelta = [...primi.slice(0, 5), ...primi.slice(5).filter(p => p.id && stato.preferiti.has(p.id))].slice(0, 7);
  const scelti = scelta.map((p, i) => ({ p, colore: COLORI_LINEE[i], tratteggio: i >= 3 && i < 5, spesso: i === 0 }));
  const visibili = scelti.filter(x => !nascosti.has(x.p.nomeCompleto));
  return `<section class="andamento">
    <div class="and-testa"><strong>Andamento ${dati.anno}</strong><small>punti dopo ogni ${serie === 'sbk' ? 'round' : 'GP'}</small></div>
    ${svgAndamento(dati, visibili.length ? visibili : scelti)}
    <div class="and-legenda">${scelti.map(x => `<button type="button" data-pw-linea="${esc(x.p.nomeCompleto)}" aria-pressed="${!nascosti.has(x.p.nomeCompleto)}"><i style="background:${x.colore}"></i>${esc(x.p.nome)}</button>`).join('')}</div>
    <button type="button" class="bottone secondario piccolo and-duello" data-pw-vai="duello">Testa a testa tra due piloti ›</button>
  </section>`;
}

// distacco tra due piloti dopo ogni gara: barre sopra (avanti il primo) o sotto lo zero (avanti il secondo)
function svgDistacco(dati, A, B, ca, cb, alto = 190) {
  const L = 340, M = { s: 34, d: 6, a: 8, b: 20 }, n = dati.corse;
  if (n < 2) return '';
  const diff = A.round.slice(0, n).map((r, i) => r.tot - B.round[i].tot);
  const max = Math.max(10, ...diff.map(Math.abs));
  const X = i => M.s + (L - M.s - M.d) * ((i + .5) / n);
  const Y = v => M.a + (alto - M.a - M.b) * (1 - (v + max) / (2 * max));
  const passo = max > 150 ? 100 : max > 60 ? 50 : max > 25 ? 20 : 10;
  let g = '';
  for (let v = -Math.floor(max / passo) * passo; v <= max; v += passo) g += `<line x1="${M.s}" x2="${L - M.d}" y1="${Y(v)}" y2="${Y(v)}" class="gr-riga"${v === 0 ? ' style="stroke:#6b717a"' : ''}/><text x="${M.s - 5}" y="${Y(v) + 4}" class="gr-asse" text-anchor="end">${v > 0 ? '+' : ''}${v}</text>`;
  const ogni = n > 16 ? 4 : n > 8 ? 2 : 1;
  dati.round.slice(0, n).forEach((r, i) => { if (i % ogni === 0) g += `<text x="${X(i)}" y="${alto - 5}" class="gr-asse" text-anchor="middle">${esc(r.slice(0, 3))}</text>`; });
  const w = Math.max(3, (L - M.s - M.d) / n - 3);
  diff.forEach((v, i) => { const y0 = Y(0), y1 = Y(v); g += `<rect x="${(X(i) - w / 2).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(1, Math.abs(y1 - y0)).toFixed(1)}" rx="1.5" fill="${v >= 0 ? ca : cb}"/>`; });
  return `<svg class="grafico" viewBox="0 0 ${L} ${alto}" role="img" aria-label="Distacco in punti dopo ogni gara">${g}</svg>`;
}

/* ---------- Riepilogo della stagione: una pagina da scorrere ---------- */
let testoRiepilogo = '';
function apriRiepilogo() { mostra('riepilogo'); }
function disegnaRiepilogo() {
  const el = $('#vista-riepilogo');
  const serie = stato.serie;
  if (finestreAttive(serie).length) { el.innerHTML = `<div class="vuoto coperta-grande"><strong>Riepilogo coperto</strong>C'è una sessione di questo weekend che non hai ancora visto: i numeri potrebbero svelare il risultato.<br><br></div>` + barraSpoiler(); return; }
  const dati = datiStagione(serie);
  const cl = D.classifica?.[serie];
  const ordinati = dati ? [...dati.piloti].sort((a, b) => a.pos - b.pos)
    : (cl?.piloti || []).map(r => { const p = trovaPilota(r, serie); return { nome: p ? p.cognome : r.nome, nomeCompleto: r.nome, punti: r.punti, pos: r.pos, p, st: null }; });
  if (!ordinati.length) { el.innerHTML = `<div class="vuoto"><strong>Riepilogo non ancora disponibile</strong>Arriva con il prossimo aggiornamento automatico.</div>`; return; }
  const anno = dati?.anno || (D.calendario?.[serie]?.gare?.[0]?.data || '').slice(0, 4);
  const [c, s2, s3] = ordinati;
  const nomeIntero = x => x.p ? `${x.p.nome} ${x.p.cognome}` : x.nomeCompleto;
  const fineAnno = stagioneFinita(serie) || +anno < +(D.calendario?.[serie]?.gare?.[0]?.data || '0').slice(0, 4);
  let html = `<p class="nota">Stagione ${esc(String(anno))} di ${esc(SERIE[serie])}${dati ? ` · ${dati.corse} ${serie === 'sbk' ? 'round' : 'Gran Premi'}, ${dati.piloti.filter(p => p.st.vittorie > 0).length} vincitori diversi` : ''}${fineAnno ? '' : ' · stagione ancora in corso'}.</p>`;
  html += `<section class="rp-campione">
    <span class="campione-etichetta">${fineAnno ? `Campione ${esc(String(anno))}` : 'In testa al campionato'}</span>
    <h2>${esc(nomeIntero(c))}</h2>
    <div class="rp-numeri"><div><b>${c.punti}</b><small>punti</small></div>${s2 ? `<div><b>+${c.punti - s2.punti}</b><small>sul secondo</small></div>` : ''}
      ${c.st ? `<div><b>${c.st.vittorie}</b><small>${serie === 'sbk' ? 'gare vinte' : 'vittorie'}</small></div><div><b>${c.st.podi}</b><small>podi</small></div>${c.st.pole ? `<div><b>${c.st.pole}</b><small>pole</small></div>` : ''}` : ''}</div></section>`;
  if (s2 && s3) html += `<h2 class="sezione-titolo">Il podio del campionato</h2><ol class="classifica">${[c, s2, s3].map(x => `<li class="cl-riga"><span class="pos">${x.pos}</span>${piastra(x.p, ' piccola')}
      <span class="chi"><strong><b>${esc(x.nome)}</b></strong><small>${x.p ? esc(x.p.team) : ''}</small></span><span class="punti"><span>${x.punti}<small>pt</small></span>${x === c ? '' : `<small class="dist">−${c.punti - x.punti}</small>`}</span></li>`).join('')}</ol>
    ${s2.punti - s3.punti <= 10 ? `<p class="nota piccola">Secondo posto deciso per ${s2.punti - s3.punti} punt${s2.punti - s3.punti === 1 ? 'o' : 'i'}.</p>` : ''}`;
  if (dati) {
    const blocco = (titolo, campo, unita) => {
      const r = classificaPer(dati, campo, 5);
      return r.length ? `<section class="rp-blocco"><h3>${esc(titolo)}</h3><ol>${r.map(x => `<li><span>${esc(x.nome)}</span><b>${x.st[campo]}</b></li>`).join('')}</ol><small>${esc(unita)}</small></section>` : '';
    };
    html += `<h2 class="sezione-titolo">I record della stagione</h2><div class="rp-griglia">
      ${blocco('Vittorie', 'vittorie', serie === 'sbk' ? 'gare vinte' : 'GP vinti')}
      ${blocco(serie === 'sbk' ? 'Superpole Race' : 'Sprint', 'sprintVinte', serie === 'sbk' ? 'Superpole Race vinte' : 'Sprint vinte')}
      ${blocco('Pole', 'pole', serie === 'sbk' ? 'Superpole' : 'pole position')}
      ${blocco('Podi', 'podi', serie === 'sbk' ? 'podi in gara' : 'podi nei GP')}</div>`;
    const miei = dati.piloti.filter(p => p.id && stato.preferiti.has(p.id));
    html += `<h2 class="sezione-titolo">I tuoi piloti</h2>${miei.length
      ? `<ul class="rp-miei">${miei.map(x => `<li>${piastra(x.p, ' piccola')}<span><strong>${esc(nomeIntero(x))}</strong><small>${x.pos}° · ${x.punti} punti · ${x.st.vittorie} vittori${x.st.vittorie === 1 ? 'a' : 'e'} · ${x.st.podi} podi${x.st.pole ? ` · ${x.st.pole} pole` : ''}</small></span></li>`).join('')}</ul>`
      : '<p class="nota">Non segui ancora nessun pilota di questa serie: tocca la stella nel Paddock e qui ritrovi la sua stagione.</p>'}`;
    html += bloccoAndamento(serie);
  }
  const prossima = D.calendario?.[serie]?.prossimoCalendario?.gare?.[0];
  html += `<div class="st-azioni">${prossima ? `<button type="button" class="bottone secondario" data-pw-vai="novita">Cosa cambia nel ${esc(prossima.data.slice(0, 4))}</button>` : ''}<button type="button" class="bottone" data-pw-condividi>Condividi il riepilogo</button></div>`;
  html += `<p class="nota">Statistiche calcolate dai risultati gara per gara di Wikipedia.</p>`;
  testoRiepilogo = `${SERIE[serie]} ${anno}: ${fineAnno ? 'campione' : 'in testa'} ${nomeIntero(c)} con ${c.punti} punti${s2 ? `, davanti a ${nomeIntero(s2)} (${s2.punti})` : ''}${s3 ? ` e ${nomeIntero(s3)} (${s3.punti})` : ''}.`;
  el.innerHTML = html;
}

/* ---------- Testa a testa ---------- */
const duello = { a: null, b: null, anno: null, grafico: 'punti' };
function disegnaDuello() {
  const el = $('#vista-duello');
  if (finestreAttive(stato.serie).length) { el.innerHTML = commutaPaddock() + `<div class="vuoto coperta-grande"><strong>Testa a testa coperto</strong>C'è una sessione di questo weekend che non hai ancora visto: i numeri potrebbero svelare il risultato.<br><br></div>` + barraSpoiler(); return; }
  const anni = [annoStagione(stato.serie), annoStagione(stato.serie) - 1].filter(a => datiStagione(stato.serie, a));
  if (!anni.length) { el.innerHTML = commutaPaddock() + `<div class="vuoto"><strong>Dati non ancora pronti</strong>I risultati gara per gara arrivano con il prossimo aggiornamento automatico.</div>`; return; }
  if (!anni.includes(duello.anno)) duello.anno = anni[0];
  const dati = datiStagione(stato.serie, duello.anno);
  const elenco = [...dati.piloti].sort((x, y) => x.pos - y.pos);
  const trova = n => elenco.find(x => x.nomeCompleto === n);
  const pref = elenco.filter(x => x.id && stato.preferiti.has(x.id));
  if (!trova(duello.a)) duello.a = (pref[0] || elenco[0]).nomeCompleto;
  if (!trova(duello.b) || duello.b === duello.a) duello.b = (pref.find(x => x.nomeCompleto !== duello.a) || elenco.find(x => x.nomeCompleto !== duello.a)).nomeCompleto;
  const A = trova(duello.a), B = trova(duello.b);
  const scelta = (lato, val) => `<label class="duello-scelta lato-${lato}"><span class="nascosto">Pilota ${lato === 'a' ? 'giallo' : 'azzurro'}</span>
    <select data-pw-duello="${lato}">${elenco.map(x => `<option value="${esc(x.nomeCompleto)}"${x.nomeCompleto === val ? ' selected' : ''}>${x.pos}. ${esc(x.nomeCompleto)}</option>`).join('')}</select></label>`;
  // gare in cui sono arrivati entrambi: chi è stato davanti
  let davantiA = 0, davantiB = 0;
  A.round.forEach((r, i) => r.gare.forEach((pa, k) => { const pb = B.round[i].gare[k]; if (pa && pb) pa < pb ? davantiA++ : davantiB++; }));
  const righe = [
    ['Posizione finale', A.pos, B.pos, true], ['Punti', A.punti, B.punti], [stato.serie === 'sbk' ? 'Gare vinte' : 'Vittorie', A.st.vittorie, B.st.vittorie], ['Podi', A.st.podi, B.st.podi],
    ...(stato.serie === 'sbk' ? [['Superpole Race vinte', A.st.sprintVinte, B.st.sprintVinte]] : [['Sprint vinte', A.st.sprintVinte, B.st.sprintVinte]]),
    ['Pole', A.st.pole, B.st.pole], ['Davanti all\'altro in gara', davantiA, davantiB], ['Miglior piazzamento', A.st.migliore ?? '–', B.st.migliore ?? '–', true],
    ['Piazzamento medio', A.st.gare ? (A.st.somma / A.st.gare).toFixed(1) : '–', B.st.gare ? (B.st.somma / B.st.gare).toFixed(1) : '–', true], ['Ritiri', A.st.ritiri, B.st.ritiri, true]
  ];
  const riga = ([t, a, b, basso]) => {
    const na = parseFloat(a), nb = parseFloat(b);
    const vinceA = !isNaN(na) && !isNaN(nb) && na !== nb && (basso ? na < nb : na > nb), vinceB = !isNaN(na) && !isNaN(nb) && na !== nb && !vinceA;
    const tot = (isNaN(na) ? 0 : na) + (isNaN(nb) ? 0 : nb);
    const qa = !basso && tot ? Math.round(na / tot * 100) : 50;
    return `<li><span class="dv-a${vinceA ? ' vince' : ''}">${a}</span><span class="dv-t">${esc(t)}${!basso && tot ? `<i class="dv-barra"><b style="width:${qa}%"></b></i>` : ''}</span><span class="dv-b${vinceB ? ' vince' : ''}">${b}</span></li>`;
  };
  const CA = '#ffd23f', CB = '#4cc9f0';
  const grafico = duello.grafico === 'distacco' ? svgDistacco(dati, A, B, CA, CB) : svgAndamento(dati, [{ p: B, colore: CB, spesso: true }, { p: A, colore: CA, spesso: true }]);
  el.innerHTML = `${commutaPaddock()}${anni.length > 1 ? `<div class="commuta" role="group" aria-label="Stagione">${anni.map(a => `<button type="button" data-pw-duello-anno="${a}" aria-pressed="${a === duello.anno}">${a}</button>`).join('')}</div>` : ''}
    <div class="duello-scelte">${scelta('a', duello.a)}<span class="duello-vs">VS</span>${scelta('b', duello.b)}</div>
    <div class="duello-punti"><span style="color:${CA}">${A.punti}</span><small>punti</small><span style="color:${CB}">${B.punti}</span></div>
    <section class="andamento"><div class="and-testa"><strong>Grafico</strong><div class="mini-commuta" role="group" aria-label="Tipo di grafico"><button type="button" data-pw-grafico="punti" aria-pressed="${duello.grafico !== 'distacco'}">Punti</button><button type="button" data-pw-grafico="distacco" aria-pressed="${duello.grafico === 'distacco'}">Distacco</button></div></div>
      ${grafico}
      <div class="and-legenda statica">${duello.grafico === 'distacco' ? `<span><i style="background:${CA}"></i>avanti ${esc(A.nome)}</span><span><i style="background:${CB}"></i>avanti ${esc(B.nome)}</span>` : `<span><i style="background:${CA}"></i>${esc(A.nome)}</span><span><i style="background:${CB}"></i>${esc(B.nome)}</span>`}</div></section>
    <ul class="duello">${righe.map(riga).join('')}</ul>
    <p class="nota">Risultati gara per gara dalla classifica di Wikipedia; i punti del grafico sono calcolati dai piazzamenti.</p>`;
}

/* ---------- Schieramenti della prossima stagione ---------- */
function infoCambio(serie, x) {
  const cog = compatto(cognomeDi(x.nome));
  const tutti = pilotiSerie(serie), iniz = compatto(x.nome)[0];
  const prima = tutti.find(p => compatto(p.nome + p.cognome) === compatto(x.nome))
    || tutti.find(p => compatto(p.cognome) === cog && compatto(p.nome)[0] === iniz);
  if (x.provenienza) return { etichetta: x.debuttante ? 'Debuttante' : 'Nuovo', testo: x.provenienza, tipo: x.debuttante ? 'debutto' : 'nuovo', p: prima };
  if (x.cambio && prima) return { etichetta: 'Cambia squadra', testo: `dal team ${prima.team}`, tipo: 'cambio', p: prima };
  return { p: prima };
}
function disegnaMercato() {
  const el = $('#vista-mercato');
  const inv = D.inverno?.[stato.serie];
  if (!inv?.squadre?.length) { el.innerHTML = `<div class="vuoto"><strong>Schieramenti non ancora disponibili</strong>Arrivano appena le squadre annunciano i piloti.</div>`; return; }
  const tutti = inv.squadre.flatMap(t => t.piloti.map(x => ({ ...x, team: t.team, moto: t.moto, info: infoCambio(stato.serie, x) })));
  const cambi = tutti.filter(x => x.info.tipo).sort((a, b) => (b.info.p && stato.preferiti.has(b.info.p.id)) - (a.info.p && stato.preferiti.has(a.info.p.id)));
  let html = `<p class="nota">Stagione ${esc(String(D.inverno.anno))} · ${esc(inv.fonte)}.</p>`;
  if (cambi.length) html += `<h2 class="sezione-titolo">Chi cambia</h2><ul class="mercato-cambi">${cambi.map(x => `<li class="mc-${x.info.tipo}">
      <span class="mc-chi"><strong>${esc(x.nome)}</strong><small>${esc(x.info.testo)}</small></span>
      <span class="mc-verso"><em>${esc(x.info.etichetta)}</em><small>${esc(x.team)}</small></span></li>`).join('')}</ul>`;
  html += `<h2 class="sezione-titolo">Tutte le squadre</h2><div class="mercato-squadre">${inv.squadre.map(t => `<section class="ms-squadra">
      <h3><span>${esc(t.team)}</span><small>${esc(t.moto)}</small></h3>
      <ul>${t.piloti.map(x => { const i = infoCambio(stato.serie, x); const pref = i.p && stato.preferiti.has(i.p.id);
        return `<li class="${x.nome === 'Da definire' ? 'da-definire' : ''}">${i.p ? piastra(i.p, ' piccola') : '<span class="piastra piccola vuota"></span>'}<span><strong>${esc(x.nome)}${pref ? ' <span class="stellina" aria-label="preferito">★</span>' : ''}</strong>${x.nota ? `<small>${esc(x.nota)}</small>` : i.tipo ? `<small>${esc(i.etichetta)} · ${esc(i.testo)}</small>` : ''}</span></li>`; }).join('')}</ul></section>`).join('')}</div>`;
  if (inv.usciti?.length) html += `<h2 class="sezione-titolo">Non ci saranno</h2><p class="mercato-usciti">${inv.usciti.map(esc).join(' · ')}</p>`;
  const rx = /mercato|ufficiale|firma|contratto|rinnov|sostitut|compagno|202[7-9]/i;
  const notizie = D.notizie.articoli.filter(a => a.serie === stato.serie && rx.test(a.titolo)).slice(0, 6);
  if (notizie.length) html += `<h2 class="sezione-titolo">Ultime dal mercato</h2><ul class="lista-notizie compatta">${notizie.map(a => `<li><a href="${esc(urlSicuro(a.link))}" target="_blank" rel="noopener noreferrer"><strong>${esc(a.titolo)}</strong><small>${esc(a.fonte)}, ${quandoRelativo(a.data)}</small></a></li>`).join('')}</ul>`;
  html += `<p class="nota">Aggiornato al ${esc(fGiornoMese(inv.aggiornato))}. I cambi di squadra sono rispetto alla stagione appena finita.</p>`;
  el.innerHTML = html;
}

/* ---------- Cosa cambia nella prossima stagione ---------- */
const linkIcs = (serie, anno) => { const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, ''); return base.replace(/^https?:/, 'webcal:') + `calendari/${serie}-${anno}.ics`; };
function disegnaNovita() {
  const el = $('#vista-novita');
  const inv = D.inverno?.[stato.serie];
  const cal = D.calendario?.[stato.serie]?.prossimoCalendario;
  let html = '';
  if (inv?.novita?.length) html += `<ol class="novita">${inv.novita.map((n, i) => `<li><b>${String(i + 1).padStart(2, '0')}</b><div><strong>${esc(n.titolo)}</strong><p>${esc(n.testo)}</p></div></li>`).join('')}</ol>`;
  else html += `<div class="vuoto"><strong>Nessuna novità in elenco</strong>Le aggiungo appena vengono annunciate.</div>`;
  if (cal) html += `<section class="andamento"><div class="and-testa"><strong>Calendario ${cal.anno}</strong><small>${cal.gare.length} ${stato.serie === 'sbk' ? 'round' : 'GP'}${cal.provvisorio ? ', provvisorio' : ''}</small></div>
      <ol class="nov-cal">${cal.gare.slice(0, 4).map((g, i) => `<li><b>${i + 1}</b><span>${esc(g.gp)}</span><small>${esc(fGiornoMeseBreve(g.data))}</small></li>`).join('')}</ol>
      <div class="st-azioni"><button type="button" class="bottone secondario piccolo" data-pw-calendario="${cal.anno}">Tutto il calendario</button><a class="bottone piccolo" href="${esc(linkIcs(stato.serie, cal.anno))}">Aggiungi all'iPhone</a></div></section>`;
  html += `<p class="nota">Fonte: comunicati ufficiali e stampa specializzata${inv?.aggiornato ? `, aggiornato al ${esc(fGiornoMese(inv.aggiornato))}` : ''}.</p>`;
  el.innerHTML = html;
}

/* ---------- Il mio gioco: pronostici personali ---------- */
// Prima di ogni GP scegli 1°, 2°, 3° e la pole. Si chiude all'inizio delle qualifiche.
// Punti: vincitore esatto 10, 2° o 3° esatto 5, pilota sul podio ma in un'altra posizione 2, pole 5, podio perfetto +5.
function calendarioGioco(serie) {
  const cal = D.calendario?.[serie] || {};
  return [...(cal.gare || []), ...(cal.prossimoCalendario?.gare || [])].filter(g => !g.annullata);
}
function prossimoGpGioco(serie) {
  const oggi = oggiIso();
  return calendarioGioco(serie).find(g => g.data >= oggi && adesso() < chiusuraPronostico(serie, g)) || null;
}
const chiavePron = (serie, g) => `${serie}|${g.data}`;
function chiusuraPronostico(serie, g) {
  const w = D.palinsesto.weekend.find(x => x.serie === serie && Math.abs(Date.parse(g.data + 'T12:00:00Z') - Date.parse((x.sessioni.find(s => s.inizio)?.inizio) || 0)) < 4 * 864e5);
  const q = w?.sessioni.filter(s => eRegina(s) && eQualifica(s.sessione) && s.inizio).map(s => new Date(s.inizio)).sort((a, b) => a - b)[0];
  return q || oraItalia(spostaGiorno(g.data, -1), 0);
}
function pilotiGioco(serie, g) {
  const anno = +g.data.slice(0, 4);
  const inv = D.inverno?.[serie];
  if (inv?.squadre?.length && D.inverno.anno === anno) {
    return inv.squadre.flatMap(t => t.piloti.filter(x => x.nome !== 'Da definire').map(x => {
      const p = infoCambio(serie, x).p;
      return { nome: x.nome, cog: p ? p.cognome : cognomeDi(x.nome), id: p?.id || null, team: t.team, p };
    }));
  }
  return pilotiSerie(serie).map(p => ({ nome: `${p.nome} ${p.cognome}`, cog: p.cognome, id: p.id, team: p.team, p }));
}
function risultatoGp(serie, g) {
  const vicino = d => d && Math.abs(Date.parse(d + 'T12:00:00Z') - Date.parse(g.data + 'T12:00:00Z')) < 2 * 864e5;
  const anno = g.data.slice(0, 4);
  const det = Object.values(D.gpDettagli?.[serie]?.[anno] || {}).find(x => vicino(x.data) && !x.futuro);
  const ris = (D.risultati?.[serie]?.gare || []).find(r => vicino(r.data));
  const podio = ris?.podio?.length >= 3 ? ris.podio : det?.podio?.length >= 3 ? det.podio : null;
  if (!podio) return null;
  return { podio, pole: det?.pole?.chi || null };
}
const stessoPilota = (scelta, attuale) => !!scelta && !!attuale && compatto(attuale).includes(compatto(scelta.cog).slice(-8));
function puntiPronostico(pr, ris) {
  if (!pr || !ris) return null;
  let punti = 0, giusti = 0, esatti = 0;
  pr.podio.forEach((x, i) => {
    if (!x) return;
    if (stessoPilota(x, ris.podio[i])) { punti += i === 0 ? 10 : 5; esatti++; giusti++; }
    else if (ris.podio.some(a => stessoPilota(x, a))) { punti += 2; giusti++; }
  });
  const pole = !!(pr.pole && ris.pole && stessoPilota(pr.pole, ris.pole));
  if (pole) punti += 5;
  if (esatti === 3) punti += 5;
  return { punti, giusti, esatti, vincitore: stessoPilota(pr.podio[0], ris.podio[0]), pole, polePossibile: !!(pr.pole && ris.pole) };
}
function esitiPronostici(serie) {
  return Object.entries(stato.pronostici).filter(([k]) => k.startsWith(serie + '|')).map(([k, pr]) => {
    const g = calendarioGioco(serie).find(x => chiavePron(serie, x) === k) || { gp: pr.gp, data: pr.data };
    const ris = risultatoGp(serie, g);
    const dal = copertoDal(serie);
    const coperto = !!(dal && new Date(g.data + 'T23:59:00Z') >= dal);
    return { k, g, pr, ris, coperto, esito: coperto ? null : puntiPronostico(pr, ris) };
  }).sort((a, b) => b.g.data.localeCompare(a.g.data));
}
function statistichePronostici(serie) {
  const e = esitiPronostici(serie).filter(x => x.esito);
  const s = { giocati: e.length, punti: 0, vincitori: 0, esatti: 0, pole: 0, polePossibili: 0, giusti: 0, perfetti: 0 };
  for (const x of e) { s.punti += x.esito.punti; s.vincitori += x.esito.vincitore; s.giusti += x.esito.giusti; s.esatti += x.esito.esatti; s.pole += x.esito.pole; s.polePossibili += x.esito.polePossibile; s.perfetti += x.esito.esatti === 3; }
  s.percentuale = s.giocati ? Math.round(s.giusti / (s.giocati * 3) * 100) : 0;
  return s;
}
const anello = (perc, testo) => `<svg class="anello" viewBox="0 0 96 96" role="img" aria-label="${perc}% dei piloti a podio indovinati">
  <circle cx="48" cy="48" r="40" fill="none" stroke="var(--riga)" stroke-width="10"/>
  <circle cx="48" cy="48" r="40" fill="none" stroke="var(--giallo)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(perc / 100 * 251.3).toFixed(1)} 251.3" transform="rotate(-90 48 48)"/>
  <text x="48" y="54" text-anchor="middle">${testo}</text></svg>`;
// Pronostici e quiz: i pronostici di tutti i campionati che corrono nello stesso weekend, poi statistiche e quiz
function weekendPronostici() {
  const voci = ELENCO_SERIE.map(serie => ({ serie, g: prossimoGpGioco(serie) })).filter(x => x.g).sort((x, y) => x.g.data.localeCompare(y.g.data));
  if (!voci.length) return null;
  const d0 = voci[0].g.data;
  const qui = voci.filter(x => giorniTra(d0, x.g.data) <= 3);
  const chiude = new Date(Math.min(...qui.map(x => chiusuraPronostico(x.serie, x.g))));
  const fatti = qui.reduce((n, x) => { const pr = stato.pronostici[chiavePron(x.serie, x.g)]; return n + (pr ? pr.podio.filter(Boolean).length + (pr.pole ? 1 : 0) : 0); }, 0);
  return { data: d0, voci: qui, chiude, fatti, tot: qui.length * 4 };
}
const nomiSerie = voci => voci.map(x => SIGLA[x.serie]).join(' + ');
function traQuanto(d) {
  const ms = d - adesso(), h = Math.floor(ms / 36e5);
  if (ms <= 0) return 'chiuso';
  return h >= 24 ? `${Math.floor(h / 24)}g ${h % 24}h` : h >= 1 ? `${h}h ${Math.floor(ms % 36e5 / 6e4)}m` : `${Math.max(1, Math.floor(ms / 6e4))} min`;
}
// banner in Home (e nella Dashboard) quando si avvicina un weekend di gara
function bannerPronostici() {
  const wk = weekendPronostici();
  if (!wk) return '';
  const gg = giorniTra(oggiIso(), wk.data);
  if (gg > 10 || gg < 0) return '';
  const titolo = wk.voci.length > 1 ? (wk.voci.length === 3 ? 'Weekend tris: fai i pronostici' : 'Weekend doppio: fai i pronostici') : `Pronostici: ${wk.voci[0].g.gp}`;
  return `<button type="button" class="banner-pron" data-pw-vai="gioco">
    <span class="bp-icona">${icona('bandiera')}</span>
    <span class="bp-testo"><small>${wk.fatti === wk.tot ? 'Pronostici fatti' : `Gara in arrivo · ${wk.fatti}/${wk.tot} fatti`}</small><strong>${esc(titolo)}</strong>
      <span class="bp-chips">${wk.voci.map(x => `<span class="chip-serie">${pallinoSerie(x.serie)}${SIGLA[x.serie]}</span>`).join('')}<span class="chip-serie">chiude tra ${traQuanto(wk.chiude)}</span></span></span>
    <span class="freccia" aria-hidden="true">›</span></button>`;
}
function disegnaGioco() {
  const el = $('#vista-gioco');
  const serie = stato.serie;
  const wk = weekendPronostici();
  let html = '';
  if (wk) {
    html += `<section class="pr-weekend"><p class="pr-wk-kick">Pronostici del weekend · ${esc(nomiSerie(wk.voci))}</p>
      <div class="pr-avanz"><i style="width:${Math.round(wk.fatti / wk.tot * 100)}%"></i></div><small class="pr-avanz-testo">${wk.fatti} di ${wk.tot} pronostici · tocca una casella e scegli il pilota</small></section>`;
    for (const { serie: s, g } of wk.voci) {
      const pr = stato.pronostici[chiavePron(s, g)];
      const chiude = chiusuraPronostico(s, g);
      const slot = (i, etichetta, cl) => { const x = i === 'pole' ? pr?.pole : pr?.podio?.[i];
        return `<button type="button" class="pr-riga${x ? ' pieno' : ''}" data-pw-scegli="${s}|${i}"><span class="pr-pos ${cl}">${etichetta}</span><span class="pr-nome">${x ? esc(x.nome || x.cog) : `${i === 'pole' ? 'Pole position' : ['Vincitore', 'Secondo', 'Terzo'][i]}: scegli`}</span><span class="freccia" aria-hidden="true">›</span></button>`; };
      html += `<section class="pr-serie" style="--c:${COLORE[s]}">
        <div class="pr-serie-testa">${pallinoSerie(s)}<strong>${esc(SERIE[s])}</strong><span>${esc(g.gp)}</span>
          <small>${esc(capital(fGiorno.format(new Date(g.data + 'T12:00:00Z'))))} · si chiude ${esc(fGiornoBreve.format(chiude))} alle ${ora(chiude.toISOString())} ${meteoGaraBreve(s, g)}</small></div>
        ${slot('pole', 'P', '')}${slot(0, '1', 'oro')}${slot(1, '2', 'argento')}${slot(2, '3', 'bronzo')}</section>`;
    }
    html += `<p class="nota piccola">Vincitore esatto 10 punti, 2° o 3° esatto 5, pilota sul podio ma in un'altra posizione 2, pole 5, podio perfetto +5. Puoi cambiare fino alla chiusura.</p>`;
  } else html += `<div class="vuoto"><strong>Nessun GP in arrivo</strong>Il prossimo pronostico si apre quando esce il calendario.</div>`;
  const st_ = statistichePronostici(serie);
  html += `<h2 class="sezione-titolo">Le tue statistiche</h2><div class="commuta" role="group" aria-label="Campionato delle statistiche">${ELENCO_SERIE.map(k => `<button type="button" data-pw-stat-serie="${k}" aria-pressed="${k === serie}">${SIGLA[k]}</button>`).join('')}</div>`;
  if (st_.giocati) html += `<section class="gioco-stat">${anello(st_.percentuale, st_.percentuale + '%')}
      <dl><div><dt>Punti</dt><dd class="giallo">${st_.punti}</dd></div><div><dt>GP giocati</dt><dd>${st_.giocati}</dd></div>
      <div><dt>Vincitori indovinati</dt><dd>${st_.vincitori} / ${st_.giocati}</dd></div><div><dt>Podi perfetti</dt><dd>${st_.perfetti}</dd></div>
      <div><dt>Pole indovinate</dt><dd>${st_.pole} / ${st_.polePossibili || st_.giocati}</dd></div><div><dt>Media a GP</dt><dd>${(st_.punti / st_.giocati).toFixed(1)}</dd></div></dl></section>`;
  else html += `<p class="nota">Le statistiche di ${esc(SERIE[serie])} compaiono dopo il primo GP che hai pronosticato: percentuale di piloti a podio indovinati, vincitori, pole e punti.</p>`;
  const storico = esitiPronostici(serie).filter(x => x.g.data < oggiIso() || x.esito || x.coperto);
  if (storico.length) html += `<h2 class="sezione-titolo">I tuoi pronostici · ${esc(SERIE[serie])}</h2><ul class="pr-storico">${storico.slice(0, 12).map(x => `<li>
      <span><strong>${esc(x.g.gp)} ${x.g.data.slice(0, 4)}</strong><small>${x.pr.podio.map(p => p ? esc(p.cog) : '–').join(' · ')}${x.pr.pole ? ` · pole ${esc(x.pr.pole.cog)}` : ''}</small></span>
      <em>${x.coperto ? 'coperto' : x.esito ? `+${x.esito.punti}` : 'in attesa'}</em></li>`).join('')}</ul>`;
  const q = statisticheQuiz();
  html += `<h2 class="sezione-titolo">Quiz</h2><section class="quiz-scheda">
      <div><strong>${q.oggi ? `Oggi: ${q.oggi.punti} su ${q.oggi.n}` : 'Quiz del giorno'}</strong><small>${q.giorni ? `${q.giorni} giorni giocati · record ${q.record}/5 · serie di ${q.serie} giorn${q.serie === 1 ? 'o' : 'i'}` : '5 domande su piloti, circuiti e record, nuove ogni giorno.'}</small></div>
      <button type="button" class="bottone" data-pw-quiz>${q.oggi ? 'Allenati ancora' : 'Gioca'}</button></section>`;
  html += `<p class="nota">Il gioco è solo tuo: pronostici e risultati restano nel tuo profilo. L'esito di un GP resta coperto finché l'anti-spoiler lo copre.</p>`;
  el.innerHTML = html;
}
// scelta del pilota per una casella del pronostico
let sceltaAperta = null;
function apriScelta(serie, casella) {
  const g = prossimoGpGioco(serie);
  if (!g) return;
  sceltaAperta = { serie, casella, k: chiavePron(serie, g), g };
  const pr = stato.pronostici[sceltaAperta.k] || { podio: [null, null, null], pole: null };
  const usati = new Set(pr.podio.map((x, i) => x && i !== casella ? x.nome : null).filter(Boolean));
  const lista = pilotiGioco(serie, g);
  const squadre = [...new Set(lista.map(x => x.team))];
  $('#sceltaPilota').innerHTML = `<div class="foglio-testa"><h2>${SIGLA[serie]} · ${casella === 'pole' ? 'chi fa la pole?' : `chi arriva ${casella + 1}°?`}</h2><button type="button" class="testo-btn" data-pw-chiudi-scelta>Annulla</button></div>
    <div class="scelta-lista">${squadre.map(t => `<h3>${esc(t)}</h3>${lista.filter(x => x.team === t).map(x => `<button type="button" class="scelta-pilota" data-pw-pilota="${esc(x.nome)}"${casella !== 'pole' && usati.has(x.nome) ? ' disabled' : ''}>${x.p ? piastra(x.p, ' piccola') : '<span class="piastra piccola vuota"></span>'}<span>${esc(x.nome)}</span></button>`).join('')}`).join('')}</div>`;
  $('#sceltaPilota').showModal();
}
function scegliPilota(nome) {
  if (!sceltaAperta) return;
  const { serie, casella, k, g } = sceltaAperta;
  if (adesso() >= chiusuraPronostico(serie, g)) { $('#sceltaPilota').close(); return disegna(); }
  const x = pilotiGioco(serie, g).find(p => p.nome === nome);
  const pr = stato.pronostici[k] || { gp: g.gp, data: g.data, podio: [null, null, null], pole: null };
  const v = x ? { nome: x.nome, cog: x.cog, id: x.id } : null;
  if (casella === 'pole') pr.pole = v; else pr.podio[casella] = v;
  pr.salvato = adesso().toISOString();
  stato.pronostici[k] = pr;
  salva();
  $('#sceltaPilota').close();
  disegna();
}

/* ---------- Quiz ---------- */
// generatore pseudo-casuale con seme: le domande del giorno sono le stesse per tutta la giornata
function casuale(seme) {
  let h = 1779033703 ^ seme.length;
  for (let i = 0; i < seme.length; i++) { h = Math.imul(h ^ seme.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const nomeDaSlug = (slug, serie) => {
  const p = D.piloti.find(x => x.serie === serie && (x.slugClassifica === slug || x.id === slug));
  return p ? `${p.nome} ${p.cognome}` : String(slug).split('-').map(capital).join(' ');
};
function domandeQuiz(seme) {
  const r = casuale(seme);
  const pesca = a => a[Math.floor(r() * a.length)];
  const mescola = a => a.map(x => [r(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  const opzioni = (giusta, altre) => mescola([giusta, ...mescola([...new Set(altre.filter(x => x && x !== giusta))]).slice(0, 3)]);
  const numeriVicini = (n, passo) => opzioni(String(n), [n - passo, n + passo, n + 2 * passo, n - 2 * passo].filter(x => x > 0).map(String));
  const tipi = [];
  for (const serie of ELENCO_SERIE) {
    const dal = copertoDal(serie);
    const scoperta = d => !dal || new Date(d + 'T23:59:00Z') < dal;
    const gare = (D.risultati?.[serie]?.gare || []).filter(g => g.podio?.length >= 3 && scoperta(g.data));
    const tuttiPodio = [...new Set(gare.flatMap(g => g.podio))].map(s => nomeDaSlug(s, serie));
    if (gare.length >= 4) tipi.push(() => { const g = pesca(gare); const giusta = nomeDaSlug(g.podio[0], serie);
      return { d: `Chi ha vinto il ${g.gp} ${g.data.slice(0, 4)} di ${SERIE[serie]}?`, o: opzioni(giusta, [...g.podio.slice(1).map(s => nomeDaSlug(s, serie)), ...tuttiPodio]), g: giusta }; });
    const det = Object.values(D.gpDettagli?.[serie] || {}).flatMap(a => Object.values(a)).filter(x => x.pole?.chi && !x.futuro && scoperta(x.data));
    const polemen = [...new Set(det.map(x => x.pole.chi))];
    if (det.length >= 4 && polemen.length >= 4) tipi.push(() => { const x = pesca(det); const c = D.circuiti[x.circuito];
      return { d: `Chi ha fatto la pole in ${SERIE[serie]} a ${c?.nome || x.luogo || x.circuito} nel ${x.data.slice(0, 4)}?`, o: opzioni(x.pole.chi, polemen), g: x.pole.chi }; });
    const hof = D.hof?.[serie] || [];
    const conTitoli = hof.filter(h => h.titoli?.length);
    if (conTitoli.length >= 4) tipi.push(() => { const h = pesca(conTitoli); const n = h.titoli.reduce((s, t) => s + (t.anni?.length || 0), 0);
      return { d: `Quanti titoli mondiali ha vinto ${h.nome} ${h.cognome}?`, o: numeriVicini(n, 1), g: String(n) }; });
    const conVittorie = hof.filter(h => h.numeri?.vittorie > 5);
    if (conVittorie.length >= 4) tipi.push(() => { const h = pesca(conVittorie); const n = h.numeri.vittorie; const passo = Math.max(2, Math.round(n * 0.15));
      return { d: `Quante vittorie ha ottenuto in carriera ${h.nome} ${h.cognome}${serie === 'f1' ? ' in Formula 1' : ''}?`, o: numeriVicini(n, passo), g: String(n) }; });
    const conNascita = hof.filter(h => h.luogo);
    if (conNascita.length >= 4) tipi.push(() => { const h = pesca(conNascita);
      return { d: `Dov'è nato ${h.nome} ${h.cognome}?`, o: opzioni(h.luogo, conNascita.map(x => x.luogo)), g: h.luogo }; });
    const conRecord = Object.entries(D.circuiti).filter(([, c]) => c.record?.[serie]?.chi);
    const recordisti = [...new Set(conRecord.map(([, c]) => c.record[serie].chi))];
    if (conRecord.length >= 4 && recordisti.length >= 4) tipi.push(() => { const [, c] = pesca(conRecord);
      return { d: `Chi ha il record sul giro in gara della ${SERIE[serie]} a ${c.nome}?`, o: opzioni(c.record[serie].chi, recordisti), g: c.record[serie].chi }; });
    const annoCal = +(D.calendario?.[serie]?.gare?.[0]?.data || '0').slice(0, 4);
    const st = D.stagione && Object.keys(D.stagione).filter(a => /^\d{4}$/.test(a) && D.stagione[a]?.[serie]?.piloti?.length && (+a < annoCal || stagioneFinita(serie)));
    if (st?.length) tipi.push(() => { const a = pesca(st); const pl = D.stagione[a][serie].piloti; const giusta = pl[0].nome;
      return { d: `Chi ha vinto il mondiale ${SERIE[serie]} ${a}?`, o: opzioni(giusta, pl.slice(1, 8).map(x => x.nome)), g: giusta }; });
  }
  const circuiti = Object.values(D.circuiti).filter(c => c.nome);
  const conCurve = circuiti.filter(c => c.curve), conAnno = circuiti.filter(c => c.dal);
  if (conCurve.length >= 4) tipi.push(() => { const c = pesca(conCurve); return { d: `Quante curve ha ${c.nome}?`, o: numeriVicini(c.curve, 2), g: String(c.curve) }; });
  if (conAnno.length >= 4) tipi.push(() => { const c = pesca(conAnno); return { d: `In che anno è stato inaugurato ${c.nome}?`, o: numeriVicini(c.dal, 4), g: String(c.dal) }; });
  if (!tipi.length) return [];
  const out = [], viste = new Set();
  for (let t = 0; out.length < 5 && t < 60; t++) {
    const q = pesca(tipi)();
    if (!q || q.o.length < 3 || viste.has(q.d)) continue;
    viste.add(q.d); out.push(q);
  }
  return out;
}
let partita = null;
function statisticheQuiz() {
  const giorni = Object.entries(stato.quiz || {}).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && v?.n).sort((a, b) => a[0].localeCompare(b[0]));
  let serie = 0;
  for (let d = oggiIso(), i = 0; i < 400; i++) {
    if (stato.quiz?.[d]?.n) serie++;
    else if (i > 0) break;
    d = spostaGiorno(d, -1);
  }
  return { giorni: giorni.length, record: Math.max(0, ...giorni.map(([, v]) => v.punti)), serie, oggi: stato.quiz?.[oggiIso()] || null };
}
function apriQuiz() {
  const oggi = oggiIso(), giocato = !!stato.quiz?.[oggi];
  const seme = giocato ? `${oggi}-${Date.now()}` : oggi;
  partita = { domande: domandeQuiz(seme), i: 0, punti: 0, risposta: null, conta: !giocato };
  if (!partita.domande.length) return;
  disegnaQuiz();
  $('#quiz').showModal();
}
function disegnaQuiz() {
  const { domande, i, punti, risposta } = partita;
  const q = domande[i];
  if (!q) {
    $('#quiz').innerHTML = `<div class="foglio-testa"><h2>Quiz</h2><button type="button" class="testo-btn" data-pw-chiudi-quiz>Chiudi</button></div>
      <div class="quiz-fine"><b>${punti}<small>/${domande.length}</small></b><p>${punti >= 5 ? 'Perfetto, da direttore sportivo.' : punti >= 3 ? 'Bene, sei da zona punti.' : 'C\'è da lavorare ai box.'}</p>
      <p class="nota">${partita.conta ? 'Risultato salvato nelle tue statistiche.' : 'Allenamento: non conta per le statistiche.'}</p>
      <button type="button" class="bottone" data-pw-quiz>Altre 5 domande</button></div>`;
    return;
  }
  $('#quiz').innerHTML = `<div class="foglio-testa"><h2>Domanda ${i + 1} di ${domande.length}</h2><button type="button" class="testo-btn" data-pw-chiudi-quiz>Chiudi</button></div>
    <p class="quiz-domanda">${esc(q.d)}</p>
    <div class="quiz-opzioni">${q.o.map(o => `<button type="button" data-pw-risposta="${esc(o)}" class="${risposta ? (o === q.g ? 'giusta' : o === risposta ? 'sbagliata' : '') : ''}"${risposta ? ' disabled' : ''}>${esc(o)}</button>`).join('')}</div>
    ${risposta ? `<p class="quiz-esito">${risposta === q.g ? 'Esatto!' : `No: era ${esc(q.g)}.`}</p><button type="button" class="bottone" data-pw-avanti>${i + 1 < domande.length ? 'Avanti' : 'Risultato'}</button>` : `<p class="nota piccola">Punteggio: ${punti}</p>`}`;
}
function rispondi(o) {
  if (!partita || partita.risposta) return;
  partita.risposta = o;
  if (o === partita.domande[partita.i].g) partita.punti++;
  disegnaQuiz();
}
function avantiQuiz() {
  partita.i++; partita.risposta = null;
  if (partita.i >= partita.domande.length && partita.conta) {
    stato.quiz = { ...(stato.quiz || {}), [oggiIso()]: { punti: partita.punti, n: partita.domande.length } };
    // tengo solo l'ultimo anno
    const limite = spostaGiorno(oggiIso(), -370);
    for (const k of Object.keys(stato.quiz)) if (k < limite) delete stato.quiz[k];
    salva();
    if (stato.vista === 'gioco') disegna();
  }
  disegnaQuiz();
}

/* ---------- Home fuori stagione ---------- */
function prossimoAppuntamento(serie) {
  const oggi = oggiIso();
  const test = (D.test?.[serie] || []).filter(t => t.al >= oggi).map(t => ({ nome: t.nome, dove: t.circuito, data: t.dal, tipo: t.tipo || 'test' }));
  const prima = calendarioGioco(serie).find(g => g.data >= oggi);
  const gara = prima ? [{ nome: prima.gp, dove: D.circuiti[prima.circuito]?.nome || '', data: prima.data, tipo: 'gara' }] : [];
  return [...test, ...gara].sort((a, b) => a.data.localeCompare(b.data));
}
function homeInverno(serie) {
  const cl = D.classifica?.[serie];
  const dati = datiStagione(serie);
  const campione = dati ? [...dati.piloti].sort((a, b) => a.pos - b.pos)[0] : null;
  const r0 = cl?.piloti?.length ? [...cl.piloti].sort((a, b) => b.punti - a.punti) : [];
  const p0 = campione?.p || (r0[0] && trovaPilota(r0[0], serie));
  const nome = p0 ? `${p0.nome} ${p0.cognome}` : campione?.nomeCompleto || r0[0]?.nome || '';
  const punti = campione?.punti ?? r0[0]?.punti, distacco = r0[1] ? r0[0].punti - r0[1].punti : null;
  const anno = dati?.anno || (D.calendario?.[serie]?.gare?.at(-1)?.data || '').slice(0, 4);
  const eventi = prossimoAppuntamento(serie);
  const primo = eventi[0];
  let html = '';
  if (primo) {
    const gg = giorniTra(oggiIso(), primo.data);
    html += `<div class="lavagna"><div class="lav-riga"><span class="marchio-tv8">${esc(primo.tipo === 'gara' ? 'GP' : primo.tipo === 'presentazione' ? 'Evento' : 'Test')}</span><span class="gomma attesa">Fuori stagione</span></div>
      <div class="lav-evento">${esc(primo.nome)}</div>
      <div class="lav-cifre">${gg <= 0 ? 'Oggi' : `${gg}<small>${gg === 1 ? 'giorno' : 'giorni'}</small>`}</div>
      <div class="lav-quando">${esc(capital(fGiorno.format(new Date(primo.data + 'T12:00:00Z'))))}${primo.dove ? `, ${esc(primo.dove)}` : ''}</div>
      ${eventi.length > 1 ? `<div class="lav-nota">Poi: ${eventi.slice(1, 4).map(e => `${esc(e.nome)} (${esc(fGiornoMeseBreve(e.data))})`).join(', ')}.</div>` : ''}</div>`;
  }
  if (nome) html += `<button type="button" class="inv-campione" data-pw-riepilogo>
      <span class="inv-coppa">${icona('riepilogo')}</span>
      <span class="inv-testo"><small>Riepilogo ${esc(String(anno))}</small><strong>${esc(nome)} campione</strong><em>${punti != null ? `${punti} punti` : ''}${distacco != null ? ` · +${distacco} sul secondo` : ''}</em></span>
      <span class="freccia" aria-hidden="true">›</span></button>`;
  const inv = D.inverno?.[serie];
  if (inv?.squadre?.length) {
    const cambi = inv.squadre.flatMap(t => t.piloti.map(x => ({ ...x, team: t.team, info: infoCambio(serie, x) }))).filter(x => x.info.tipo)
      .sort((a, b) => (b.info.p && stato.preferiti.has(b.info.p.id)) - (a.info.p && stato.preferiti.has(a.info.p.id)));
    if (cambi.length) html += `<section class="inv-scheda"><div class="inv-scheda-testa"><strong>Mercato ${esc(String(D.inverno.anno))}</strong><button type="button" class="testo-btn" data-pw-vai="mercato">Schieramenti ›</button></div>
      <ul class="inv-cambi">${cambi.slice(0, 4).map(x => `<li><i class="mc-${x.info.tipo}"></i><span>${esc(x.nome)}</span><small>→ ${esc(x.team)}</small></li>`).join('')}</ul></section>`;
  }
  const g = prossimoGpGioco(serie), pr = g && stato.pronostici[chiavePron(serie, g)];
  const q = statisticheQuiz();
  html += `<div class="inv-tasselli">
    <button type="button" data-pw-vai="gioco"><small>Pronostici e quiz</small><strong>Pronostico</strong><span>${g ? (pr?.podio?.every(Boolean) ? `Fatto per il ${esc(g.gp)}` : `Apri il ${esc(g.gp)}`) : 'In attesa del calendario'}</span></button>
    <button type="button" data-pw-quiz><small>Quiz del giorno</small><strong>${q.oggi ? `${q.oggi.punti} su 5` : '5 domande'}</strong><span>${q.oggi ? 'Allenati ancora' : 'Gioca'} ›</span></button></div>`;
  if (inv?.novita?.length) html += `<button type="button" class="inv-riga" data-pw-vai="novita"><span><strong>Cosa cambia nel ${esc(String(D.inverno.anno))}</strong><small>${inv.novita.slice(0, 3).map(n => esc(n.titolo)).join(' · ')}</small></span><span class="freccia" aria-hidden="true">›</span></button>`;
  return html;
}



/* ---------- Diario dei GP: voto, nota e migliore in pista, con risultati, pronostico e notizie del weekend ---------- */
const chiaveDiario = (serie, g) => `${serie}|${g.data}`;
const ET_VOTO = ['', 'Noiosa', 'Così così', 'Bella', 'Molto bella', 'Indimenticabile'];
const stelleTesto = v => '★'.repeat(v) + '☆'.repeat(5 - v);
// le gare finite da poco (ultimi 10 giorni), già «viste» per l'anti-spoiler e non ancora nel diario
function gareDaVotare() {
  const oggi = oggiIso(), ora = adesso();
  return ELENCO_SERIE.flatMap(serie => {
    if (finestreAttive(serie).length) return [];
    const g = calendarioGioco(serie).filter(x => x.data <= oggi && giorniTra(x.data, oggi) <= 10).at(-1);
    if (!g || stato.diario[chiaveDiario(serie, g)]) return [];
    if (g.data === oggi && ora.getHours() < 18) return [];
    return [{ serie, g }];
  });
}
let votoInCorso = {};
function schedaVoto({ serie, g }) {
  const k = chiaveDiario(serie, g), v = votoInCorso[k] || 0;
  const piloti = pilotiSerie(serie).slice().sort((a, b) => a.cognome.localeCompare(b.cognome));
  return `<section class="diario-voto" data-diario-scheda="${esc(k)}">
    <div class="dv-testa"><span class="dv-icona" aria-hidden="true">✍️</span><span><small>Diario · ${esc(SIGLA[serie])}</small><strong>Com'è stato il ${esc(g.gp)}?</strong></span></div>
    <div class="dv-stelle" role="group" aria-label="Voto">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-diario-stella="${esc(k)}|${i}" class="${i <= v ? 'on' : ''}" aria-label="${i} stelle">★</button>`).join('')}</div>
    <p class="dv-etichetta">${v ? ET_VOTO[v] : 'Tocca le stelle per dare un voto'}</p>
    <label class="dv-campo"><span>Una nota (facoltativa)</span><input id="dvNota-${esc(k)}" maxlength="120" placeholder="es. vista in differita la sera"></label>
    <label class="dv-campo"><span>Il migliore in pista (facoltativo)</span><select id="dvMigliore-${esc(k)}"><option value="">—</option>${piloti.map(p => `<option value="${esc(p.id)}">${esc(p.cognome)} ${esc(p.nome)}</option>`).join('')}</select></label>
    <div class="dv-azioni"><button type="button" class="bottone secondario" data-diario-salta="${esc(k)}">Non l'ho vista</button><button type="button" class="bottone" data-diario-salva="${esc(k)}">Salva nel diario</button></div>
  </section>`;
}
function bannerDiario() { return gareDaVotare().slice(0, 3).map(schedaVoto).join(''); }
// le notizie del weekend di quel GP, salvate nel diario (le notizie normali dopo qualche giorno spariscono)
function notizieDelGp(serie, g) {
  const t0 = Date.parse(g.data + 'T00:00:00Z') - 3 * 864e5, t1 = Date.parse(g.data + 'T00:00:00Z') + 2 * 864e5;
  const parole = compatto(g.gp.replace(/^gp\s+|gran premio\s+/i, '')).slice(0, 6);
  return D.notizie.articoli.filter(a => a.serie === serie && Date.parse(a.data) >= t0 && Date.parse(a.data) <= t1)
    .sort((a, b) => (compatto(b.titolo).includes(parole) - compatto(a.titolo).includes(parole)) || b.data.localeCompare(a.data))
    .slice(0, 3).map(a => ({ t: a.titolo.slice(0, 140), l: a.link, f: a.fonte }));
}
function salvaDiario(k, saltato) {
  const [serie, data] = k.split('|');
  const g = calendarioGioco(serie).find(x => x.data === data);
  if (!g) return;
  const voto = votoInCorso[k] || 0;
  if (!saltato && !voto) { const e = document.querySelector(`[data-diario-scheda="${CSS.escape(k)}"] .dv-etichetta`); if (e) e.textContent = 'Scegli almeno le stelle'; return; }
  const voce = { serie, data, gp: g.gp, circuito: g.circuito || null, salvato: adesso().toISOString() };
  if (saltato) voce.saltato = true;
  else Object.assign(voce, { voto, nota: ($(`#dvNota-${CSS.escape(k)}`)?.value || '').trim().slice(0, 120), migliore: $(`#dvMigliore-${CSS.escape(k)}`)?.value || null, notizie: notizieDelGp(serie, g) });
  stato.diario[k] = voce;
  delete votoInCorso[k];
  salva(); disegna();
}
// classifica dopo quel GP (dai risultati gara per gara)
function classificaDopo(serie, data) {
  const anno = +data.slice(0, 4), dati = datiStagione(serie, anno);
  if (!dati) return null;
  const idx = calendarioGioco(serie).filter(x => +x.data.slice(0, 4) === anno && x.data <= data).length - 1;
  if (idx < 0 || idx >= dati.corse) return null;
  return dati.piloti.map(p => ({ p, tot: p.round[idx]?.tot ?? 0 })).sort((a, b) => b.tot - a.tot).slice(0, 3);
}
let diarioAperto = null, diarioAnno = null;
let diarioVista = 'gare';
function disegnaDiario() {
  const el = $('#vista-diario');
  const voci = Object.entries(stato.diario).map(([k, v]) => ({ k, ...v }));
  const anni = [...new Set(voci.map(v => +v.data.slice(0, 4)))].sort((a, b) => b - a);
  if (!anni.length) { el.innerHTML = `${bannerDiario()}<div class="vuoto"><strong>Il diario è vuoto</strong>Dopo ogni GP in Home compare la scheda per dare un voto alla gara. Le gare votate finiscono qui, con risultati, il tuo pronostico e le notizie del weekend.</div>`; return; }
  if (!anni.includes(diarioAnno)) diarioAnno = anni[0];
  const qui = voci.filter(v => +v.data.slice(0, 4) === diarioAnno);
  const viste = qui.filter(v => !v.saltato), saltate = qui.filter(v => v.saltato);
  const media = l => l.length ? (l.reduce((n, v) => n + v.voto, 0) / l.length).toFixed(1).replace('.', ',') : '–';
  let html = bannerDiario();
  if (anni.length > 1) html += `<div class="commuta" role="group" aria-label="Stagione">${anni.map(a => `<button type="button" data-diario-anno="${a}" aria-pressed="${a === diarioAnno}">${a}</button>`).join('')}</div>`;
  html += `<div class="commuta" role="group" aria-label="Vista del diario"><button type="button" data-diario-vista="gare" aria-pressed="${diarioVista !== 'circuiti'}">Gare</button><button type="button" data-diario-vista="circuiti" aria-pressed="${diarioVista === 'circuiti'}">I miei voti</button></div>`;
  if (diarioVista === 'circuiti' && typeof htmlCircuiti === 'function') { el.innerHTML = html + htmlCircuiti(); return; }
  html += `<div class="diario-numeri"><div><b>${viste.length}</b><small>GP visti</small></div><div><b>${media(viste)}</b><small>voto medio</small></div><div><b>${saltate.length}</b><small>saltati</small></div></div>`;
  const ordinate = [...viste].sort((a, b) => b.voto - a.voto || b.data.localeCompare(a.data));
  html += `<h2 class="sezione-titolo">Le gare più belle</h2><ol class="diario-lista">${[...ordinate, ...saltate.sort((a, b) => b.data.localeCompare(a.data))].map((v, i) => rigaDiario(v, v.saltato ? null : i + 1)).join('')}</ol>`;
  const perSerie = ELENCO_SERIE.map(sr => [sr, viste.filter(v => v.serie === sr)]).filter(([, l]) => l.length);
  if (perSerie.length > 1) html += `<h2 class="sezione-titolo">Per campionato</h2><div class="diario-numeri">${perSerie.map(([sr, l]) => `<div><b>${media(l)}</b><small>${SIGLA[sr]} · ${l.length} GP</small></div>`).join('')}</div>`;
  html += '<p class="nota">Tocca una gara per rivedere voto, nota, risultati, il tuo pronostico e le notizie di quel weekend.</p>';
  el.innerHTML = html;
}
function rigaDiario(v, pos) {
  const aperto = diarioAperto === v.k;
  const testa = `<button type="button" class="dl-testa" data-diario-apri="${esc(v.k)}" aria-expanded="${aperto}">
      <span class="dl-pos">${pos ?? '–'}</span>
      <span class="dl-gp"><b><span class="tag-serie ts-${esc(v.serie)}">${CORTO[v.serie]}</span>${esc(v.gp)}</b><small>${v.saltato ? 'Non vista' : v.nota ? `«${esc(v.nota)}»` : esc(fGiornoMeseBreve(v.data))}</small></span>
      <span class="dl-stelle">${v.saltato ? '' : stelleTesto(v.voto)}</span></button>`;
  if (!aperto) return `<li class="${v.saltato ? 'saltata' : ''}">${testa}</li>`;
  const g = calendarioGioco(v.serie).find(x => x.data === v.data) || { gp: v.gp, data: v.data };
  const coperto = finestreAttive(v.serie).length > 0;
  let corpo = '';
  if (v.saltato) corpo += `<p class="nota">L'hai segnata come non vista. <button type="button" class="testo-btn" data-diario-riapri="${esc(v.k)}">Dai un voto</button></p>`;
  else {
    corpo += `<div class="dv-stelle piccole" role="group" aria-label="Cambia voto">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-diario-cambia="${esc(v.k)}|${i}" class="${i <= v.voto ? 'on' : ''}" aria-label="${i} stelle">★</button>`).join('')}<span>${ET_VOTO[v.voto]}</span></div>`;
    const m = v.migliore && pilota(v.migliore);
    if (m) corpo += `<p class="dl-riga">Migliore in pista: <strong>${esc(m.nome)} ${esc(m.cognome)}</strong></p>`;
  }
  if (!coperto) {
    const ris = risultatoGp(v.serie, g);
    if (typeof bottoniGiri === 'function') corpo += bottoniGiri(v.serie, v.data);
    if (ris) corpo += `<h3 class="pal-titolo">Risultato</h3><ol class="dl-podio">${ris.podio.slice(0, 3).map((x, i) => `<li><span class="pos-p p${i + 1}">${i + 1}</span>${esc((p => p ? `${p.nome} ${p.cognome}` : /^[a-z]+(-[a-z]+)+$/.test(x) ? x.split('-').map(capital).join(' ') : x)(D.piloti.find(q => q.slugClassifica === x || q.id === x)))}</li>`).join('')}</ol>${ris.pole ? `<p class="dl-riga">Pole: ${esc(ris.pole)}</p>` : ''}`;
    const cl = classificaDopo(v.serie, v.data);
    if (cl) corpo += `<h3 class="pal-titolo">Classifica dopo il GP</h3><ol class="dl-podio">${cl.map((x, i) => `<li><span class="pos-p p${i + 1}">${i + 1}</span>${esc(x.p.nome)} <small>${x.tot} pt</small></li>`).join('')}</ol>`;
    const pr = stato.pronostici[chiavePron(v.serie, g)];
    if (pr) { const es = puntiPronostico(pr, ris); corpo += `<h3 class="pal-titolo">Il tuo pronostico</h3><p class="dl-riga">${pr.podio.map(x => x ? esc(x.cog) : '–').join(' · ')}${pr.pole ? ` · pole ${esc(pr.pole.cog)}` : ''}${es ? ` <strong class="giallo">+${es.punti} punti</strong>` : ''}</p>`; }
  } else corpo += '<p class="nota">Risultati e classifica coperti dall\'anti-spoiler in questo momento.</p>';
  if (v.notizie?.length) corpo += `<h3 class="pal-titolo">Notizie di quel weekend</h3><div class="pilota-notizie">${v.notizie.map(n => `<a href="${esc(urlSicuro(n.l))}" target="_blank" rel="noopener noreferrer">${esc(n.t)} <small>${esc(n.f)}</small></a>`).join('')}</div>`;
  corpo += `<button type="button" class="testo-btn pericolo" data-diario-togli="${esc(v.k)}">Togli dal diario</button>`;
  return `<li class="aperta${v.saltato ? ' saltata' : ''}">${testa}<div class="dl-corpo">${corpo}</div></li>`;
}

/* ---------- Dashboard condivisa: tutti e tre i campionati ---------- */
const domenicaDi = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + (7 - x.getUTCDay()) % 7); return x.toISOString().slice(0, 10); };
// le prossime gare di tutti i campionati, raggruppate per weekend
function agendaTutti(max = 8) {
  const oggi = oggiIso();
  const gare = ELENCO_SERIE.flatMap(serie => calendarioGioco(serie).filter(g => g.data >= oggi).map(g => ({ serie, g }))).sort((a, b) => a.g.data.localeCompare(b.g.data) || ELENCO_SERIE.indexOf(a.serie) - ELENCO_SERIE.indexOf(b.serie));
  const per = new Map();
  for (const x of gare) { const k = domenicaDi(x.g.data); if (!per.has(k)) { if (per.size >= max) break; per.set(k, []); } per.get(k).push(x); }
  return [...per.entries()];
}
function htmlAgenda(gruppi) {
  return `<div class="agenda">${gruppi.map(([d, ev]) => { const dt = new Date(d + 'T12:00:00Z');
    return `<div class="ag${ev.length > 1 ? ' multi' : ''}"><div class="ag-gg">${dt.getUTCDate()}<small>${esc(fmt({ month: 'short', timeZone: 'UTC' }).format(dt))}</small></div><div class="ag-ev">${ev.length > 1 ? `<span class="ag-tag">Weekend ${ev.length === 3 ? 'tris' : 'doppio'}</span>` : ''}${ev.map(x => `<button type="button" data-serie-scelta="${x.serie}"><i style="background:${COLORE[x.serie]}"></i><span><b>${SIGLA[x.serie]}</b> · ${esc(x.g.gp)}${D.circuiti[x.g.circuito]?.nome ? ` <small>${esc(D.circuiti[x.g.circuito].nome)}</small>` : ''}</span></button>`).join('')}</div></div>`; }).join('')}</div>`;
}
function disegnaDashboard() {
  const el = $('#vista-tv8');
  clearInterval(timer);
  $('#etichettaGp').hidden = true; document.querySelector('.testata').classList.remove('annullato');
  $('#titoloGp').textContent = 'Dashboard'; $('#dateGp').textContent = 'MotoGP, Formula 1 e Superbike in un colpo d’occhio';
  const oggi = oggiIso();
  let html = `<div class="sez-titolo"><h2>Al via</h2><small>il prossimo appuntamento di ogni campionato</small></div><div class="dash-via">${ELENCO_SERIE.map(serie => {
    const w = weekendCorrente(serie), e = prossimoAppuntamento(serie)[0];
    const gg = e ? giorniTra(oggi, e.data) : null;
    return `<button type="button" class="dash-lav" data-serie-scelta="${serie}" style="--c:${COLORE[serie]}"><small>${SIGLA[serie]}</small>${w ? `<b class="ora">Ora</b><span>${esc(w.gp)}</span>` : e ? `<b>${gg <= 0 ? 'Oggi' : gg}</b><span>${esc(e.nome)}</span><em>${gg > 0 ? (gg === 1 ? 'giorno' : 'giorni') + ' · ' : ''}${esc(fGiornoMeseBreve(e.data))}</em>${(() => { const g = calendarioGioco(serie).find(x => x.data === e.data); return g ? meteoGaraBreve(serie, g) : ''; })()}` : '<b>–</b><span>Date in arrivo</span>'}</button>`; }).join('')}</div>`;
  const ag = agendaTutti(6);
  if (ag.length) html += `<div class="sez-titolo"><h2>Prossimi weekend</h2><button type="button" class="testo-btn" data-vista="calendario">Tutti ›</button></div>${htmlAgenda(ag)}`;
  html += `<div class="sez-titolo"><h2>Classifiche</h2><small>rispettano l’anti-spoiler</small></div><div class="dash-camp">${ELENCO_SERIE.map(serie => {
    const righe = [...(D.classifica?.[serie]?.piloti || [])].sort((a, b) => b.punti - a.punti);
    const r = righe[0], p = r && trovaPilota(r, serie);
    const coperto = finestreAttive(serie).length > 0;
    return `<button type="button" class="dash-c" data-serie-scelta="${serie}" style="--c:${COLORE[serie]}"><small>${SIGLA[serie]}</small><small>${stagioneFinita(serie) ? 'Campione' : 'In testa'}</small>${coperto ? `<span class="nasc">${SCUDO} Coperto</span>` : r ? `<b>${esc(p ? p.cognome : r.nome)}</b><em>${r.punti} punti${righe[1] ? ` · +${r.punti - righe[1].punti}` : ''}</em>` : '<em>In arrivo</em>'}</button>`; }).join('')}</div>`;
  const notizie = D.notizie.articoli.filter(a => SERIE[a.serie] && !copertaNotizia(a)).slice(0, 6);
  if (notizie.length) html += `<div class="sez-titolo"><h2>Notizie</h2><button type="button" class="testo-btn" data-vista="notizie">Tutte ›</button></div><ul class="dash-notizie">${notizie.map(a => `<li><a href="${esc(urlSicuro(a.link))}" target="_blank" rel="noopener noreferrer"><span class="tag-serie ts-${esc(a.serie)}">${CORTO[a.serie]}</span><span><strong>${esc(a.titolo)}</strong><small>${esc(a.fonte)} · ${quandoRelativo(a.data)}</small></span></a></li>`).join('')}</ul>`;
  el.innerHTML = html;
}
// Calendario e Paddock quando è scelto «Tutti»
function disegnaTuttiVista(vista) {
  const el = $(`#vista-${vista}`);
  if (vista === 'calendario') {
    const ag = agendaTutti(60);
    el.innerHTML = ag.length ? `<p class="nota">Le prossime gare di MotoGP, Formula 1 e Superbike insieme. Tocca una gara per aprire il calendario di quel campionato.</p>${htmlAgenda(ag)}` : `<div class="vuoto"><strong>Calendari in arrivo</strong>Le date compaiono appena vengono pubblicate.</div>`;
    return;
  }
  el.innerHTML = `<div class="vuoto"><strong>${vista === 'duello' ? 'Il testa a testa' : vista === 'piloti' ? 'I piloti' : 'Le classifiche'} sono per campionato</strong>Scegli quale vedere:<br><br><div class="tutti-scegli">${ELENCO_SERIE.map(k => `<button type="button" class="bottone secondario" data-serie-scelta="${k}">${pallinoSerie(k)}${SERIE[k]}</button>`).join('')}</div></div>`;
}

/* ---------- Il foglio Pit wall ---------- */
const SETTORI = [['#b28dff', '#2fbf71', '#ffd23f'], ['#2fbf71', '#2fbf71', '#b28dff'], ['#ffd23f', '#b28dff', '#2fbf71']];
const COLORI_VOLANTE = ['#e4002b', '#ffd23f', '#4cc9f0', '#2fbf71', '#ff8c42', '#b28dff'];
function disegnaPitwall() {
  const serie = stato.serie, stile = stato.aspetto.pitwall, c = COLORE[serie];
  const anno = annoStagione(serie), prossimo = D.inverno?.anno || anno + 1;
  const cal = D.calendario?.[serie];
  const annoIcs = cal?.prossimoCalendario?.anno || (cal?.gare?.[0]?.data || '').slice(0, 4);
  const q = statisticheQuiz();
  const tess = [
    ['garage', 'Garage', 'Mezzi in 3D e tecnica', 'data-pw-vai="garage"'],
    ['gioco', 'Pronostici e quiz', q.oggi ? `Quiz di oggi: ${q.oggi.punti} su 5` : 'Il tuo gioco e il quiz del giorno', 'data-pw-vai="gioco"'],
    ['programma', 'Il mio programma', 'Diretta, differita o no: sessione per sessione', 'data-pw-vai="programma"'],
    ['diario', 'Il mio diario', 'Voti, circuiti e lap chart dei GP visti', 'data-pw-vai="diario"'],
    ['riepilogo', `Riepilogo ${anno}`, 'Numeri e record della stagione', 'data-pw-riepilogo'],
    ['mercato', `Schieramenti ${prossimo}`, 'Chi va dove', 'data-pw-vai="mercato"'],
    ['novita', `Cosa cambia nel ${prossimo}`, 'Regole e calendario', 'data-pw-vai="novita"'],
    ['test', 'Test e presentazioni', 'Il precampionato', 'data-pw-vai="test"'],
    ['atleti', 'Altri atleti', 'I post degli sportivi che scegli tu', 'data-pw-vai="atleti"'],
    ['glossario', 'Glossario e regole', 'Bandiere, penalità e parole della gara', 'data-glossario-apri'],
    ['lapchart', 'Lap chart', 'Tutte le gare giro per giro, dalla griglia all’arrivo', 'data-pw-vai="lapchart"'],
    ['hof', 'Hall of Fame', 'Le leggende di MotoGP, F1 e Superbike', 'data-pw-hof']
  ];
  const extra = [
    ...(annoIcs ? [['calendario', 'Calendario sull\'iPhone', `Tutti i weekend ${annoIcs} di ${SERIE[serie]}, aggiornati da soli`, `href="${esc(linkIcs(serie, annoIcs))}"`, 'a']] : []),
    ['impostazioni', 'Impostazioni', 'Anti-spoiler, aspetto, avvisi, account', 'data-pw-impostazioni']
  ];
  const chiudi = `<button type="button" class="pw-x" data-pw-chiudi aria-label="Chiudi">${icona('chiudi')}</button>`;
  const testa = {
    monitor: `<div class="pw-testa"><h2>Pit wall <span class="pw-live"><i></i>${esc(SIGLA[serie])}</span></h2>${chiudi}</div><div class="pw-sottot"><span>Pos · Sezione</span><span>Settori</span></div>`,
    lavagna: `<div class="pw-cordolo"></div><div class="pw-testa"><h2>Pit <span>wall</span></h2>${chiudi}</div><p class="pw-sottot">Box ${esc(SERIE[serie])}</p>`,
    griglia: `<div class="pw-scacchi"></div><div class="pw-testa"><h2>Pit wall</h2>${chiudi}</div><p class="pw-sottot"><i></i>Griglia ${esc(SERIE[serie])}</p>`,
    tv: `<div class="pw-testa"><h2><span class="a">Pit</span><span class="b">Wall</span></h2>${chiudi}</div>`,
    volante: `<div class="pw-testa pw-lcd"><div class="pw-lcd-tx"><b>PIT WALL</b><small>${esc(SERIE[serie].toUpperCase())} · BOX</small><span class="pw-led">${['#2fbf71', '#2fbf71', '#2fbf71', '#ffd23f', '#ffd23f', '#e4002b', '#e4002b', '#4cc9f0'].map(x => `<i style="background:${x};color:${x}"></i>`).join('')}</span></div>${chiudi}</div>`,
    pitlane: `<div class="pw-testa"><span class="pw-limite">60</span><h2>Pit wall</h2>${chiudi}</div>`
  }[stile];
  const tassello = ([ic, t, sub, attr, tag = 'button'], i, largo) => {
    const hof = ic === 'hof' || ic === 'lapchart', cl = `pw-t${largo ? ' largo' : ''}${hof ? ' hof' : ''}${i === 0 && !largo ? ' p1' : ''}`;
    const apri = tag === 'a' ? `<a class="${cl}" ${attr}>` : `<button type="button" class="${cl}" ${attr}>`, fine = tag === 'a' ? '</a>' : '</button>';
    const testo = `<span class="tt"><b>${esc(t)}</b><small>${esc(sub)}</small></span>`;
    let n = '', dopo = '';
    if (stile === 'monitor') { n = `<span class="n">${largo ? '·' : String(i + 1).padStart(2, '0')}</span><span class="bar"></span>`; if (!largo) dopo = `<span class="sett">${SETTORI[i % 3].map(x => `<i style="background:${x}"></i>`).join('')}</span>`; }
    else if (stile === 'pitlane') n = largo ? '' : `<span class="n">${hof ? '<em>Parc</em>fermé' : `box<em>${i + 1}</em>`}</span>`;
    else if (stile === 'volante') return `${apri}${largo ? icona(ic) : `<span class="bt" style="--c:${hof ? '#ffd23f' : COLORI_VOLANTE[i % 6]}">${icona(ic)}</span>`}${testo}${fine}`;
    else if (!largo) n = `<span class="n">${stile === 'tv' ? i + 1 : `P${i + 1}`}</span>`;
    return `${apri}${n}${icona(ic)}${testo}${dopo}${fine}`;
  };
  const griglia = tess.map((x, i) => tassello(x, i, false)).join(''), sotto = extra.map((x, i) => tassello(x, i, true)).join('');
  const d = $('#pitwall');
  d.dataset.s = stile; d.style.setProperty('--acc', c);
  $('#pwIn').innerHTML = `<div class="pw-maniglia" aria-hidden="true"></div>${testa}` + (stile === 'pitlane'
    ? `<div class="pw-corsia"><div class="pw-g">${griglia}</div></div><p class="pw-uscita">Uscita box</p><div class="pw-g">${sotto}</div>`
    : `<div class="pw-g">${griglia}${sotto}</div>`);
}
function apriPitwall() {
  disegnaPitwall();
  const d = $('#pitwall');
  d.classList.remove('chiuso');
  if (!d.open) d.showModal();
}
function chiudiPitwall() {
  const d = $('#pitwall');
  if (!d.open) return;
  d.classList.add('chiuso');
  setTimeout(() => { d.close(); d.classList.remove('chiuso'); d.style.transform = ''; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220);
}
// trascinando verso il basso la maniglia (o la testata) il foglio si chiude
(function trascina() {
  let y0 = null;
  const d = () => $('#pitwall');
  document.addEventListener('pointerdown', e => { if (e.target.closest('.pw-maniglia, .pw-testa')) { y0 = e.clientY; } });
  document.addEventListener('pointermove', e => { if (y0 === null) return; const dy = Math.max(0, e.clientY - y0); d().style.transform = `translateY(${dy}px)`; });
  const fine = e => { if (y0 === null) return; const dy = e.clientY - y0; y0 = null; if (dy > 80) chiudiPitwall(); else d().style.transform = ''; };
  document.addEventListener('pointerup', fine);
  document.addEventListener('pointercancel', fine);
})();

/* ---------- Eventi ---------- */
document.addEventListener('click', e => {
  const dlg = e.target;
  // tocco fuori dal contenuto dei fogli: chiude
  if (dlg.id === 'pitwall') return chiudiPitwall();
  if (dlg.id === 'sceltaPilota' || dlg.id === 'quiz') return dlg.close();
  const t = e.target.closest('button, a');
  if (!t) return;
  const d = t.dataset;
  if (d.pitwall !== undefined) return apriPitwall();
  if (d.pwChiudi !== undefined) return chiudiPitwall();
  if (d.pwVai) { chiudiPitwall(); return mostra(d.pwVai); }
  if (d.pwHof !== undefined) { chiudiPitwall(); stato.aperto = null; return mostra('hof'); }
  if (d.pwImpostazioni !== undefined) { chiudiPitwall(); return $('#apriImpostazioni').click(); }
  if (d.pwRiepilogo !== undefined) { chiudiPitwall(); return apriRiepilogo(); }
  if (d.pwQuiz !== undefined) { chiudiPitwall(); return apriQuiz(); }
  if (d.pwCondividi !== undefined) {
    const testo = `${testoRiepilogo} (da RacingTv)`;
    if (navigator.share) navigator.share({ title: 'RacingTv', text: testo }).catch(() => {});
    else navigator.clipboard?.writeText(testo).then(() => { t.textContent = 'Copiato'; }).catch(() => {});
    return;
  }
  if (d.pwLinea) { nascosti.has(d.pwLinea) ? nascosti.delete(d.pwLinea) : nascosti.add(d.pwLinea); return disegna(); }
  if (d.pwDuelloAnno) { duello.anno = +d.pwDuelloAnno; return disegna(); }
  if (d.pwScegli) { const [se, c] = d.pwScegli.split('|'); return apriScelta(se, c === 'pole' ? 'pole' : +c); }
  if (d.diarioStella) { const [se, dt, n] = d.diarioStella.split('|'); votoInCorso[`${se}|${dt}`] = +n; const box = t.closest('[data-diario-scheda]'); box.querySelectorAll('.dv-stelle button').forEach((b, i) => b.classList.toggle('on', i < +n)); box.querySelector('.dv-etichetta').textContent = ET_VOTO[+n]; return; }
  if (d.diarioSalva) return salvaDiario(d.diarioSalva, false);
  if (d.diarioSalta) return salvaDiario(d.diarioSalta, true);
  if (d.diarioApri) { diarioAperto = diarioAperto === d.diarioApri ? null : d.diarioApri; return disegna(); }
  if (d.diarioVista) { diarioVista = d.diarioVista; return disegna(); }
  if (d.diarioAnno) { diarioAnno = +d.diarioAnno; diarioAperto = null; return disegna(); }
  if (d.diarioCambia) { const [se, dt, n] = d.diarioCambia.split('|'); const v = stato.diario[`${se}|${dt}`]; if (v) { v.voto = +n; salva(); } return disegna(); }
  if (d.diarioRiapri) { delete stato.diario[d.diarioRiapri]; salva(); return mostra('tv8'); }
  if (d.diarioTogli) { delete stato.diario[d.diarioTogli]; diarioAperto = null; salva(); return disegna(); }
  if (d.pwStatSerie) { stato.serie = d.pwStatSerie; salva(); return disegna(); }
  if (d.pwGrafico) { duello.grafico = d.pwGrafico; return disegna(); }
  if (d.pwPilota) return scegliPilota(d.pwPilota);
  if (d.pwChiudiScelta !== undefined) return $('#sceltaPilota').close();
  if (d.pwChiudiQuiz !== undefined) return $('#quiz').close();
  if (d.pwRisposta) return rispondi(d.pwRisposta);
  if (d.pwAvanti !== undefined) return avantiQuiz();
  if (d.pwCalendario) { D.calendarioAnno[stato.serie] = +d.pwCalendario; return mostra('calendario'); }
});
document.addEventListener('change', e => {
  const s = e.target.closest('[data-pw-duello]');
  if (!s) return;
  duello[s.dataset.pwDuello] = s.value;
  disegna();
});

/* ---------- Garage: 3D, come funziona, mezzi, confronto, glossario ---------- */
const garage = { scheda: '3d', mezzo3d: null, spiegone: null, a: null, b: null };
let visore3d = null, contenitore3d = null, caricamento3d = null;
const FIGURE = {
  aero: '<circle cx="52" cy="100" r="18"/><circle cx="150" cy="100" r="18"/><path d="M36 58 L74 66 Q98 52 124 54 L138 48 Q162 56 172 76 L154 90 L112 98 L84 94 L60 76 Z"/><path d="M136 48 L130 38"/><path d="M150 100 L160 82 M52 100 L76 92"/><path d="M170 26 v24 m-6 -6 l6 6 6 -6 M150 22 v24 m-6 -6 l6 6 6 -6" class="fig-acc"/><path d="M162 70 l18 -4" class="fig-acc"/>',
  abbassatore: '<circle cx="52" cy="100" r="18"/><circle cx="150" cy="100" r="18"/><path d="M36 58 L74 66 Q98 52 124 54 L138 48 Q162 56 172 76 L154 90 L112 98 L84 94 L60 76 Z"/><path d="M136 48 L130 38"/><path d="M150 100 L160 82 M52 100 L76 92"/><path d="M56 22 v26 m-7 -7 l7 7 7 -7" class="fig-acc"/><path d="M80 120 h-56" class="fig-acc" stroke-dasharray="6 6"/>',
  elettronica: '<rect x="70" y="40" width="70" height="60" rx="6"/><path d="M80 40 v-14 M100 40 v-14 M120 40 v-14 M80 100 v14 M100 100 v14 M120 100 v14 M70 60 h-14 M70 80 h-14 M140 60 h14 M140 80 h14"/><path d="M88 74 l10 -12 l10 16 l12 -14" class="fig-acc"/>',
  gomme: '<circle cx="90" cy="72" r="46"/><circle cx="90" cy="72" r="26"/><path d="M150 30 v60" /><circle cx="150" cy="100" r="10" class="fig-acc"/><path d="M150 50 v44" class="fig-acc"/>',
  pu: '<rect x="30" y="46" width="70" height="50" rx="6"/><path d="M42 46 v-12 h46 v12 M50 66 h30 M50 78 h30"/><rect x="128" y="50" width="50" height="40" rx="6" class="fig-acc"/><path d="M150 58 l-8 14 h14 l-8 14" class="fig-acc"/><path d="M100 70 h28"/>',
  aeroattiva: '<path d="M30 60 h70 l10 -14" /><path d="M30 96 h70 l10 4" class="fig-acc"/><text x="120" y="54">curva</text><text x="120" y="102">rettilineo</text>',
  sorpasso: '<rect x="20" y="78" width="60" height="22" rx="8"/><rect x="110" y="56" width="60" height="22" rx="8"/><path d="M92 40 l-12 22 h16 l-12 22" class="fig-acc"/>',
  sicurezza: '<path d="M40 100 C40 40, 160 40, 160 100" /><path d="M100 46 v54"/><circle cx="100" cy="88" r="14" class="fig-acc"/>',
  serie: '<g transform="translate(-18 10) scale(.6)"><circle cx="52" cy="100" r="18"/><circle cx="150" cy="100" r="18"/><path d="M36 58 L74 66 Q98 52 124 54 L138 48 Q162 56 172 76 L154 90 L112 98 L84 94 L60 76 Z"/><path d="M136 48 L130 38"/><path d="M150 100 L160 82 M52 100 L76 92"/></g><path d="M96 70 h18 m-6 -6 l6 6 -6 6" class="fig-acc"/><g transform="translate(78 10) scale(.6)"><circle cx="52" cy="100" r="18"/><circle cx="150" cy="100" r="18"/><path d="M36 58 L74 66 Q98 52 124 54 L138 48 Q162 56 172 76 L154 90 L112 98 L84 94 L60 76 Z"/><path d="M136 48 L130 38"/><path d="M150 100 L160 82 M52 100 L76 92"/><path d="M40 60 h30" class="fig-acc"/></g>',
  bilanciamento: '<path d="M40 100 A60 60 0 0 1 160 100"/><path d="M100 100 L72 58" class="fig-acc"/><circle cx="100" cy="100" r="6"/><text x="42" y="120">meno</text><text x="132" y="120">più</text>'
};
const figura = k => FIGURE[k] ? `<svg class="g-figura" viewBox="0 0 200 130" role="img" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${FIGURE[k]}</g></svg>` : '';
function statCostruttore(serie, m) {
  const dati = datiStagione(serie, D.garage?.mezzi?.[serie]?.anno || annoStagione(serie));
  if (!dati) return null;
  const suoi = dati.piloti.filter(x => x.p && (serie === 'f1' ? x.p.team === m.costruttore : compatto(x.p.moto) === compatto(m.costruttore)));
  if (!suoi.length) return { vittorie: 0, podi: 0, pole: 0, punti: 0, migliore: null, piloti: 0 };
  return {
    vittorie: suoi.reduce((s, x) => s + x.st.vittorie, 0), podi: suoi.reduce((s, x) => s + x.st.podi, 0),
    pole: suoi.reduce((s, x) => s + x.st.pole, 0), punti: suoi.reduce((s, x) => s + (x.punti || 0), 0),
    migliore: [...suoi].sort((a, b) => a.pos - b.pos)[0], piloti: suoi.length, anno: dati.anno
  };
}
function schedeGarage() {
  return `<div class="commuta garage-schede" role="group" aria-label="Sezioni del garage">${[['3d', '3D'], ['spiegoni', 'Tecnica'], ['mezzi', 'Mezzi'], ['confronto', 'Confronto'], ['glossario', 'Glossario']]
    .map(([k, t]) => `<button type="button" data-pw-garage="${k}" aria-pressed="${garage.scheda === k}">${t}</button>`).join('')}</div>`;
}
function disegnaGarage() {
  const el = $('#vista-garage');
  const serie = stato.serie, G = D.garage || {};
  let html = schedeGarage();
  if (garage.scheda === '3d') {
    const mezzo = garage.mezzo3d || (serie === 'f1' ? 'f1' : 'motogp');
    html += `${serie === 'sbk' && !garage.mezzo3d ? '<p class="nota piccola">Per la Superbike non c\'è ancora un modello 3D: intanto c\'è la MotoGP.</p>' : ''}
      <div class="g3-posto"></div>
      <div class="g3-comandi"><div class="commuta" role="group" aria-label="Inquadratura">${[['tre4', '3/4'], ['lato', 'Lato'], ['fronte', 'Fronte'], ['alto', 'Dall\'alto']].map(([k, t], i) => `<button type="button" data-pw-vista3d="${k}" aria-pressed="${i === 0}">${t}</button>`).join('')}</div>
        <div class="commuta g3-livree" role="group" aria-label="Mezzo">${[['motogp', 'MotoGP'], ['f1', 'F1']].map(([k, t]) => `<button type="button" data-pw-mezzo3d="${k}" aria-pressed="${k === mezzo}">${t}</button>`).join('')}</div></div>
      <div class="g3-elenco" id="g3Elenco"></div>
      <section class="g3-scheda" id="g3Scheda" aria-live="polite"><span class="g3-num">?</span><div><strong>Tocca un numero</strong><p>Ruota col dito, avvicinati con due dita. Ogni punto spiega una parte e cosa cambia con le regole nuove.</p></div></section>
      <p class="nota piccola g3-crediti" id="g3Crediti"></p>`;
    el.innerHTML = html;
    monta3d(mezzo);
    return;
  }
  if (garage.scheda === 'spiegoni') {
    const lista = G.spiegoni?.[serie] || [];
    const aperto = lista.find(x => x.id === garage.spiegone);
    if (aperto) html += `<article class="spiegone"><button type="button" class="testo-btn" data-pw-spiegone="">‹ Tutti gli argomenti</button>
        <h2>${esc(aperto.titolo)}</h2>${figura(aperto.figura)}${aperto.testo.map(t => `<p>${esc(t)}</p>`).join('')}</article>`;
    else html += `<div class="spiegoni">${lista.map(x => `<button type="button" class="spiegone-tassello" data-pw-spiegone="${x.id}">${figura(x.figura)}<strong>${esc(x.titolo)}</strong><small>${esc(x.breve)}</small></button>`).join('')}</div>`;
  }
  if (garage.scheda === 'mezzi') {
    const M = G.mezzi?.[serie];
    if (M) {
      html += `<section class="andamento"><div class="and-testa"><strong>Regole comuni ${M.anno}</strong><small>${esc(SERIE[serie])}</small></div>
        <dl class="g-comune">${M.comune.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>`;
      html += `<div class="g-mezzi">${M.lista.map(m => { const s = statCostruttore(serie, m);
        const f = D.fotoMezzi?.foto?.[`${serie}-${m.id}`];
        const foto = f?.file ? `<figure class="g-foto"><img src="${esc(f.file)}" alt="${esc(m.nome)}" loading="lazy"><figcaption>${esc(f.pagina || '')} · foto ${esc(f.autore || 'Wikimedia Commons')}${f.licenza ? `, ${esc(f.licenza)}` : ''} · <a href="${esc(urlSicuro(f.url))}" target="_blank" rel="noopener noreferrer">Commons</a></figcaption></figure>` : '';
        return `<article class="g-mezzo" style="--colore:${esc(m.colore)}">${foto}<h3>${esc(m.nome)}</h3>
          <p class="g-motore">${esc(m.motore)}${m.flusso ? ` · ${String(m.flusso).replace('.', ',')} kg/h` : ''}</p>
          ${s ? `<div class="g-numeri"><div><b>${s.vittorie}</b><small>vittorie</small></div><div><b>${s.podi}</b><small>podi</small></div><div><b>${s.pole}</b><small>pole</small></div>${s.migliore ? `<div><b>${s.migliore.pos}°</b><small>${esc(s.migliore.nome)}</small></div>` : ''}</div>` : ''}
          <p class="g-nota">${esc(m.nota)}</p><p class="g-squadre">${m.squadre.map(esc).join(' · ')}</p>
          ${m.modello3d ? `<button type="button" class="bottone secondario piccolo" data-pw-vedi3d="${m.modello3d}">Guardala in 3D</button>` : ''}</article>`; }).join('')}</div>`;
      html += `<p class="nota">${M.notaFlusso ? esc(M.notaFlusso) + ' ' : ''}Vittorie, podi e pole della stagione ${M.anno} calcolati dai risultati di Wikipedia per i piloti in elenco nell'app.</p>`;
    }
  }
  if (garage.scheda === 'confronto') {
    const M = G.mezzi?.[serie];
    if (M) {
      const ids = M.lista.map(m => m.id);
      if (!ids.includes(garage.a)) garage.a = ids[0];
      if (!ids.includes(garage.b) || garage.b === garage.a) garage.b = ids.find(x => x !== garage.a);
      const A = M.lista.find(m => m.id === garage.a), B = M.lista.find(m => m.id === garage.b);
      const sa = statCostruttore(serie, A) || {}, sb = statCostruttore(serie, B) || {};
      const scelta = (lato, val) => `<label class="duello-scelta lato-${lato}"><span class="nascosto">Mezzo ${lato === 'a' ? 'rosso' : 'giallo'}</span><select data-pw-confronto="${lato}">${M.lista.map(m => `<option value="${m.id}"${m.id === val ? ' selected' : ''}>${esc(m.nome)}</option>`).join('')}</select></label>`;
      const testo = (t, a, b) => `<li class="dv-testo"><span class="dv-t">${esc(t)}</span><span class="dv-a">${esc(a)}</span><span class="dv-b">${esc(b)}</span></li>`;
      const riga = ([t, a, b, basso]) => { const vinceA = a !== b && (basso ? a < b : a > b), vinceB = a !== b && !vinceA;
        return `<li><span class="dv-a${vinceA ? ' vince' : ''}">${a}</span><span class="dv-t">${esc(t)}</span><span class="dv-b${vinceB ? ' vince' : ''}">${b}</span></li>`; };
      html += `<div class="duello-scelte">${scelta('a', garage.a)}<span class="duello-vs">VS</span>${scelta('b', garage.b)}</div>
        <ul class="duello">${[['Vittorie', sa.vittorie ?? 0, sb.vittorie ?? 0], ['Podi', sa.podi ?? 0, sb.podi ?? 0], ['Pole', sa.pole ?? 0, sb.pole ?? 0], ['Punti dei piloti', sa.punti ?? 0, sb.punti ?? 0], ['Piloti in griglia', sa.piloti ?? 0, sb.piloti ?? 0],
          ...(A.flusso ? [['Carburante (kg/h)', A.flusso, B.flusso]] : [])].map(riga).join('')}
          ${sa.migliore || sb.migliore ? `<li><span class="dv-a">${sa.migliore ? sa.migliore.pos + '°' : '–'}</span><span class="dv-t">Miglior pilota${sa.migliore || sb.migliore ? `<small>${esc(sa.migliore?.nome || '–')} / ${esc(sb.migliore?.nome || '–')}</small>` : ''}</span><span class="dv-b">${sb.migliore ? sb.migliore.pos + '°' : '–'}</span></li>` : ''}</ul>
        <ul class="g-confronto-testo">${[['Motore', A.motore, B.motore], ['Squadre', A.squadre.join(', '), B.squadre.join(', ')]].map(([t, a, b]) => `<li><strong>${esc(t)}</strong><span class="lato-a">${esc(a)}</span><span class="lato-b">${esc(b)}</span></li>`).join('')}</ul>
        <p class="nota">Numeri della stagione ${M.anno}, sommando tutti i piloti di quel costruttore.</p>`;
    }
  }
  if (garage.scheda === 'glossario') {
    html += htmlGlossario(G.glossario || []);
  }
  el.innerHTML = html;
}
function monta3d(mezzo) {
  const posto = $('#vista-garage .g3-posto');
  if (!posto) return;
  if (!contenitore3d) { contenitore3d = document.createElement('div'); contenitore3d.className = 'g3-visore'; contenitore3d.setAttribute('aria-label', 'Modello 3D da ruotare'); }
  posto.replaceWith(contenitore3d);
  // la spiegazione compare dentro il riquadro 3D (sotto potrebbe essere fuori dallo schermo) e anche nella scheda sotto
  const mostraPunto = (p, i) => {
    const html = `<span class="g3-num">${i + 1}</span><div><strong>${esc(p.titolo)}</strong><p>${esc(p.testo)}</p></div>`;
    const s = $('#g3Scheda'); if (s) s.innerHTML = html;
    let f = contenitore3d.querySelector('.g3-fumetto');
    if (!f) { f = document.createElement('div'); f.className = 'g3-fumetto'; contenitore3d.appendChild(f); }
    f.innerHTML = html + '<button type="button" class="g3-chiudi" aria-label="Chiudi la spiegazione">×</button>';
    f.querySelector('.g3-chiudi').addEventListener('click', ev => { ev.stopPropagation(); f.remove(); contenitore3d.querySelectorAll('.g3-punto.attivo').forEach(b => b.classList.remove('attivo')); });
  };
  const crediti = M => { const c = $('#g3Crediti'); if (c) c.innerHTML = `Modello 3D «${esc(M.titolo)}» di <a href="${esc(M.fonte)}" target="_blank" rel="noopener noreferrer">${esc(M.autore)}</a> su Sketchfab, licenza <a href="https://creativecommons.org/licenses/by/4.0/deed.it" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Alleggerito per l'app; punti e testi di RacingTv.`; };
  const elenco = M => { const e = $('#g3Elenco'); if (e) e.innerHTML = M.punti.map((p, i) => `<button type="button" data-pw-punto3d="${i}"><b>${i + 1}</b>${esc(p.titolo)}</button>`).join(''); };
  if (visore3d && visore3d.mezzo === mezzo) { crediti(visore3d.M); elenco(visore3d.M); visore3d.alPunto = mostraPunto; return; }
  if (caricamento3d === mezzo) return;
  caricamento3d = mezzo;
  if (visore3d) { visore3d.v.chiudi(); visore3d = null; }
  contenitore3d.innerHTML = '<p class="g3-attesa">Carico il modello 3D…</p>';
  import('./garage/moto3d.js').then(mod => {
    const M = mod.MEZZI[mezzo];
    contenitore3d.innerHTML = '';
    const rif = { mezzo, M, alPunto: mostraPunto };
    rif.v = mod.creaVisore(contenitore3d, { alPunto: (p, i) => rif.alPunto(p, i), modello: 'garage/' + M.modello, ruotaModello: M.ruota * Math.PI / 180, lunghezza: M.lunghezza, elenco: M.punti, punti: M.posizioni || null });
    visore3d = rif; caricamento3d = null;
    crediti(M); elenco(M);
  }).catch(() => { caricamento3d = null; contenitore3d.innerHTML = '<p class="g3-attesa">Il visore 3D non si è caricato: riprova più tardi.</p>'; });
}

/* ---------- Freni nella scheda del circuito (dati Brembo) ---------- */
function bloccoFreni(id) {
  const F = D.garage?.freni;
  if (!F) return '';
  const parti = [['motogp', F.motogp?.[id], F.scalaMotogp], ['f1', F.f1?.[id], F.scalaF1]].filter(x => x[1]);
  if (!parti.length) return '';
  return `<h3 class="pal-titolo">Freni</h3>${parti.map(([se, d, scala]) => `<div class="freni">
    <div class="freni-testa"><strong>${esc(SERIE[se])}</strong>${d.indice ? `<span class="freni-indice" aria-label="Indice di difficoltà ${d.indice} su ${scala}">${Array.from({ length: scala }, (_, i) => `<i class="${i < d.indice ? 'pieno' : ''}"></i>`).join('')}<b>${d.indice}/${scala}</b></span>` : ''}</div>
    <div class="pal-numeri">${d.frenate ? `<div><b>${d.frenate}</b><small>frenate al giro</small></div>` : ''}${d.secondi ? `<div><b>${String(d.secondi).replace('.', ',')}</b><small>secondi sui freni al giro</small></div>` : ''}</div>
    ${d.curva ? `<p class="freni-curva">${esc(d.curva)}</p>` : ''}${d.nota ? `<p class="nota piccola">${esc(d.nota)}</p>` : ''}
    <p class="nota piccola">Dati Brembo${d.anno ? ` (${d.anno})` : ''}, indice di difficoltà per i freni da 1 a ${scala}.</p></div>`).join('')}`;
}

document.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  const d = t.dataset;
  if (d.pwGarage) { garage.scheda = d.pwGarage; garage.spiegone = null; return disegna(); }
  if (d.pwSpiegone !== undefined) { garage.spiegone = d.pwSpiegone || null; disegna(); return window.scrollTo(0, 0); }
  if (d.pwMezzo3d) { garage.mezzo3d = d.pwMezzo3d; return disegna(); }
  if (d.pwVedi3d) { garage.mezzo3d = d.pwVedi3d; garage.scheda = '3d'; disegna(); return window.scrollTo(0, 0); }
  if (d.pwPunto3d) { visore3d?.v.punto(+d.pwPunto3d); return; }
  if (d.pwVista3d) { visore3d?.v.vista(d.pwVista3d); t.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === t)); }
});
document.addEventListener('change', e => {
  const s = e.target.closest('[data-pw-confronto]');
  if (!s) return;
  garage[s.dataset.pwConfronto] = s.value;
  disegna();
});
document.addEventListener('input', e => {
  const s = e.target.closest('[data-pw-glossario]');
  if (!s) return;
  const q = compatto(s.value);
  document.querySelectorAll('.glossario > div').forEach(v => { v.hidden = !!q && !v.dataset.voce.includes(q); });
});
