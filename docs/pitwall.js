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
  impostazioni: '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>'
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
const duello = { a: null, b: null, anno: null };
function disegnaDuello() {
  const el = $('#vista-duello');
  if (finestreAttive(stato.serie).length) { el.innerHTML = `<div class="vuoto coperta-grande"><strong>Testa a testa coperto</strong>C'è una sessione di questo weekend che non hai ancora visto: i numeri potrebbero svelare il risultato.<br><br></div>` + barraSpoiler(); return; }
  const anni = [annoStagione(stato.serie), annoStagione(stato.serie) - 1].filter(a => datiStagione(stato.serie, a));
  if (!anni.length) { el.innerHTML = `<div class="vuoto"><strong>Dati non ancora pronti</strong>I risultati gara per gara arrivano con il prossimo aggiornamento automatico.</div>`; return; }
  if (!anni.includes(duello.anno)) duello.anno = anni[0];
  const dati = datiStagione(stato.serie, duello.anno);
  const elenco = [...dati.piloti].sort((x, y) => x.pos - y.pos);
  const trova = n => elenco.find(x => x.nomeCompleto === n);
  const pref = elenco.filter(x => x.id && stato.preferiti.has(x.id));
  if (!trova(duello.a)) duello.a = (pref[0] || elenco[0]).nomeCompleto;
  if (!trova(duello.b) || duello.b === duello.a) duello.b = (pref.find(x => x.nomeCompleto !== duello.a) || elenco.find(x => x.nomeCompleto !== duello.a)).nomeCompleto;
  const A = trova(duello.a), B = trova(duello.b);
  const scelta = (lato, val) => `<label class="duello-scelta lato-${lato}"><span class="nascosto">Pilota ${lato === 'a' ? 'rosso' : 'giallo'}</span>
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
  el.innerHTML = `${anni.length > 1 ? `<div class="commuta" role="group" aria-label="Stagione">${anni.map(a => `<button type="button" data-pw-duello-anno="${a}" aria-pressed="${a === duello.anno}">${a}</button>`).join('')}</div>` : ''}
    <div class="duello-scelte">${scelta('a', duello.a)}<span class="duello-vs">VS</span>${scelta('b', duello.b)}</div>
    <ul class="duello">${righe.map(riga).join('')}</ul>
    <section class="andamento"><div class="and-testa"><strong>Punti gara dopo gara</strong><small>${duello.anno}</small></div>
      ${svgAndamento(dati, [{ p: A, colore: '#e4002b', spesso: true }, { p: B, colore: '#ffd23f', spesso: true }])}</section>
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
// Il mio gioco: pronostici e quiz, più i due giochi (semafori della partenza e Sorpasso)
const giochi = { scheda: 'pronostici' };
function disegnaGioco() {
  const el = $('#vista-gioco');
  const serie = stato.serie;
  const schede = `<div class="commuta" role="group" aria-label="Giochi">${[['pronostici', 'Pronostici'], ['semafori', 'Semafori'], ['sorpasso', 'Sorpasso']].map(([k, t]) => `<button type="button" data-pw-giochi="${k}" aria-pressed="${giochi.scheda === k}">${t}</button>`).join('')}</div>`;
  if (giochi.scheda === 'sorpasso') {
    if (arcade.vivo && $('#arcadeTela')) return; // non interrompo una partita
    el.innerHTML = schede + htmlSorpasso(); preparaSorpasso(); return;
  }
  if (giochi.scheda === 'semafori') {
    if ((sem.fase === 'accensione' || sem.fase === 'via') && $('#semTocca')) return; // non interrompo una partenza in corso
    sem.fase = 'pronto'; semFine(); el.innerHTML = schede + htmlSemafori(); return;
  }
  const g = prossimoGpGioco(serie);
  let html = schede;
  if (g) {
    const k = chiavePron(serie, g), pr = stato.pronostici[k];
    const chiude = chiusuraPronostico(serie, g);
    const slot = (i, etichetta) => { const x = i === 'pole' ? pr?.pole : pr?.podio?.[i];
      return `<button type="button" class="pr-slot${x ? ' pieno' : ''}" data-pw-scegli="${i}"><b>${etichetta}</b><span>${x ? esc(x.cog) : 'scegli'}</span></button>`; };
    html += `<section class="pronostico">
      <div class="pr-testa"><span>Pronostico</span><strong>${esc(g.gp)}</strong><small>${esc(capital(fGiorno.format(new Date(g.data + 'T12:00:00Z'))))} · si chiude ${esc(fGiornoBreve.format(chiude))} alle ${ora(chiude.toISOString())}</small></div>
      <div class="pr-slot-riga">${slot(0, '1°')}${slot(1, '2°')}${slot(2, '3°')}${slot('pole', 'Pole')}</div>
      <p class="nota piccola">${pr?.podio?.every(Boolean) && pr?.pole ? 'Pronostico salvato: puoi cambiarlo fino alla chiusura.' : 'Tocca una casella per scegliere il pilota. Vincitore esatto 10 punti, 2° o 3° esatto 5, pilota sul podio ma in un\'altra posizione 2, pole 5, podio perfetto +5.'}</p>
    </section>`;
  } else html += `<div class="vuoto"><strong>Nessun GP in arrivo</strong>Il prossimo pronostico si apre quando esce il calendario.</div>`;
  const s = statistichePronostici(serie);
  html += `<h2 class="sezione-titolo">Le tue statistiche · ${esc(SERIE[serie])}</h2>`;
  if (s.giocati) html += `<section class="gioco-stat">${anello(s.percentuale, s.percentuale + '%')}
      <dl><div><dt>Punti</dt><dd class="giallo">${s.punti}</dd></div><div><dt>GP giocati</dt><dd>${s.giocati}</dd></div>
      <div><dt>Vincitori indovinati</dt><dd>${s.vincitori} / ${s.giocati}</dd></div><div><dt>Podi perfetti</dt><dd>${s.perfetti}</dd></div>
      <div><dt>Pole indovinate</dt><dd>${s.pole} / ${s.polePossibili || s.giocati}</dd></div><div><dt>Media a GP</dt><dd>${(s.punti / s.giocati).toFixed(1)}</dd></div></dl></section>`;
  else html += `<p class="nota">Le statistiche compaiono dopo il primo GP che hai pronosticato: percentuale di piloti a podio indovinati, vincitori, pole e punti.</p>`;
  const storico = esitiPronostici(serie).filter(x => x.g.data < oggiIso() || x.esito || x.coperto);
  if (storico.length) html += `<h2 class="sezione-titolo">I tuoi pronostici</h2><ul class="pr-storico">${storico.slice(0, 12).map(x => `<li>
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
function apriScelta(casella) {
  const serie = stato.serie, g = prossimoGpGioco(serie);
  if (!g) return;
  sceltaAperta = { casella, k: chiavePron(serie, g), g };
  const pr = stato.pronostici[sceltaAperta.k] || { podio: [null, null, null], pole: null };
  const usati = new Set(pr.podio.map((x, i) => x && i !== casella ? x.nome : null).filter(Boolean));
  const lista = pilotiGioco(serie, g);
  const squadre = [...new Set(lista.map(x => x.team))];
  $('#sceltaPilota').innerHTML = `<div class="foglio-testa"><h2>${casella === 'pole' ? 'Chi fa la pole?' : `Chi arriva ${casella + 1}°?`}</h2><button type="button" class="testo-btn" data-pw-chiudi-scelta>Annulla</button></div>
    <div class="scelta-lista">${squadre.map(t => `<h3>${esc(t)}</h3>${lista.filter(x => x.team === t).map(x => `<button type="button" class="scelta-pilota" data-pw-pilota="${esc(x.nome)}"${casella !== 'pole' && usati.has(x.nome) ? ' disabled' : ''}>${x.p ? piastra(x.p, ' piccola') : '<span class="piastra piccola vuota"></span>'}<span>${esc(x.nome)}</span></button>`).join('')}`).join('')}</div>`;
  $('#sceltaPilota').showModal();
}
function scegliPilota(nome) {
  if (!sceltaAperta) return;
  const { casella, k, g } = sceltaAperta;
  if (adesso() >= chiusuraPronostico(stato.serie, g)) { $('#sceltaPilota').close(); return disegna(); }
  const x = pilotiGioco(stato.serie, g).find(p => p.nome === nome);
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
    <button type="button" data-pw-vai="gioco"><small>Il mio gioco</small><strong>Pronostico</strong><span>${g ? (pr?.podio?.every(Boolean) ? `Fatto per il ${esc(g.gp)}` : `Apri il ${esc(g.gp)}`) : 'In attesa del calendario'}</span></button>
    <button type="button" data-pw-quiz><small>Quiz del giorno</small><strong>${q.oggi ? `${q.oggi.punti} su 5` : '5 domande'}</strong><span>${q.oggi ? 'Allenati ancora' : 'Gioca'} ›</span></button></div>`;
  if (inv?.novita?.length) html += `<button type="button" class="inv-riga" data-pw-vai="novita"><span><strong>Cosa cambia nel ${esc(String(D.inverno.anno))}</strong><small>${inv.novita.slice(0, 3).map(n => esc(n.titolo)).join(' · ')}</small></span><span class="freccia" aria-hidden="true">›</span></button>`;
  return html;
}

/* ---------- Il foglio Pit wall ---------- */
function disegnaPitwall() {
  const serie = stato.serie;
  const anno = annoStagione(serie), prossimo = D.inverno?.anno || anno + 1;
  const cal = D.calendario?.[serie];
  const annoIcs = cal?.prossimoCalendario?.anno || (cal?.gare?.[0]?.data || '').slice(0, 4);
  const q = statisticheQuiz();
  const tess = [
    ['garage', 'Garage', 'Mezzi in 3D e tecnica', 'data-pw-vai="garage"'],
    ['gioco', 'Il mio gioco', 'Pronostici, quiz e giochi', 'data-pw-vai="gioco"'],
    ['quiz', 'Quiz', q.oggi ? `Oggi ${q.oggi.punti} su 5` : 'Il quiz del giorno', 'data-pw-quiz'],
    ['riepilogo', `Riepilogo ${anno}`, 'Numeri e record della stagione', 'data-pw-riepilogo'],
    ['duello', 'Testa a testa', 'Due piloti a confronto', 'data-pw-vai="duello"'],
    ['mercato', `Schieramenti ${prossimo}`, 'Chi va dove', 'data-pw-vai="mercato"'],
    ['novita', `Cosa cambia nel ${prossimo}`, 'Regole e calendario', 'data-pw-vai="novita"'],
    ['test', 'Test e presentazioni', 'Il precampionato', 'data-pw-vai="test"'],
    ['hof', 'Hall of Fame', 'Le leggende', 'data-pw-hof']
  ];
  $('#pwGriglia').innerHTML = `<p class="pw-serie">${esc(SERIE[serie])}</p>${tess.map(([ic, t, s, attr]) => `<button type="button" class="pw-tassello" ${attr}>${icona(ic)}<strong>${esc(t)}</strong><small>${esc(s)}</small></button>`).join('')}
    ${annoIcs ? `<a class="pw-tassello largo" href="${esc(linkIcs(serie, annoIcs))}">${icona('calendario')}<strong>Calendario ${esc(String(annoIcs))} sull'iPhone</strong><small>Tutti i weekend di ${esc(SERIE[serie])}, aggiornati da soli</small></a>` : ''}
    <button type="button" class="pw-tassello largo" data-pw-impostazioni>${icona('impostazioni')}<strong>Impostazioni</strong><small>Anti-spoiler, avvisi, account</small></button>`;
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
  if (d.pwHof !== undefined) { chiudiPitwall(); stato.pilotiVista = 'hof'; return mostra('piloti'); }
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
  if (d.pwScegli !== undefined) return apriScelta(d.pwScegli === 'pole' ? 'pole' : +d.pwScegli);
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
    const lista = G.glossario || [];
    html += `<label class="g-cerca"><span class="nascosto">Cerca nel glossario</span><input type="search" placeholder="Cerca una parola" data-pw-glossario autocomplete="off"></label>
      <dl class="glossario">${lista.map(([k, v]) => `<div data-voce="${esc(compatto(k + ' ' + v))}"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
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
  if (d.pwGiochi) { giochi.scheda = d.pwGiochi; return disegna(); }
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

/* ---------- Gioco: i semafori della partenza ----------
   Si accendono le cinque luci rosse, una al secondo; dopo una pausa a caso si spengono: tocca il più in fretta possibile.
   Se tocchi prima che si spengano è partenza anticipata. Migliore tempo e ultime prove restano nel profilo. */
const sem = { fase: 'pronto', timer: [], t0: 0 };
const VOTI_REAZIONE = [[180, 'Da campione del mondo'], [220, 'Da pole position'], [260, 'Da zona punti'], [320, 'Da metà griglia'], [450, 'Partenza lenta'], [Infinity, 'Ti hanno passato tutti']];
const votoReazione = ms => VOTI_REAZIONE.find(([lim]) => ms < lim)[1];
function htmlSemafori() {
  const r = stato.reazione || {};
  const media = r.ultimi?.length ? Math.round(r.ultimi.reduce((a, b) => a + b, 0) / r.ultimi.length) : null;
  return `<section class="semafori-gioco">
    <div class="sem-portale" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<div class="sem-colonna"><i></i><i class="sem-luce" data-luce="${i}"></i></div>`).join('')}</div>
    <button type="button" class="sem-tocca" id="semTocca" aria-live="polite"><strong>Tocca per iniziare</strong><small>Quando le luci rosse si spengono, tocca qui il più in fretta possibile</small></button>
    <div class="g-numeri sem-numeri"><div><b>${r.migliore ? r.migliore : '–'}</b><small>miglior tempo (ms)</small></div><div><b>${media ?? '–'}</b><small>media ultime ${r.ultimi?.length || 0}</small></div><div><b>${r.partenze || 0}</b><small>partenze</small></div></div>
    <div class="g-numeri sem-numeri sem-numeri2"><div><b>${r.migliorPosizione && r.migliorPosizione < 99 ? 'P' + r.migliorPosizione : '–'}</b><small>miglior posizione</small></div><div><b>${r.vittorie || 0}</b><small>partenze vinte</small></div></div>
    <div id="semGriglia" class="sem-griglia"></div>
    <p class="nota">Dopo ogni partenza valida ti metto in classifica con i piloti di ${esc(SERIE[stato.serie])}. I loro tempi sono simulati a ogni partenza, attorno ai valori reali: in F1 una partenza tipica è tra 0,2 e 0,3 secondi. Sotto i 100 ms il tempo non vale: è partenza anticipata.</p>
  </section>`;
}
function semFine() { sem.timer.forEach(clearTimeout); sem.timer = []; }
function semLuci(n) { document.querySelectorAll('.sem-luce').forEach((l, i) => l.classList.toggle('accesa', i < n)); }
function semScrivi(titolo, sotto, classe = '') {
  const b = $('#semTocca'); if (!b) return;
  b.className = 'sem-tocca ' + classe;
  b.innerHTML = `<strong>${titolo}</strong><small>${sotto}</small>`;
}
function semTocco() {
  if (sem.fase === 'pronto' || sem.fase === 'finito') {
    semFine(); semLuci(0); sem.fase = 'accensione';
    semScrivi('Attento…', 'Aspetta che si spengano tutte', 'attesa');
    for (let i = 1; i <= 5; i++) sem.timer.push(setTimeout(() => { if (sem.fase === 'accensione') semLuci(i); }, i * 900));
    const buio = 5 * 900 + 400 + Math.random() * 2600;
    sem.timer.push(setTimeout(() => { if (sem.fase !== 'accensione') return; semLuci(0); sem.fase = 'via'; sem.t0 = performance.now(); semScrivi('VIA!', 'Tocca adesso', 'via'); }, buio));
    return;
  }
  if (sem.fase === 'accensione') {
    semFine(); sem.fase = 'finito'; semLuci(0);
    return semScrivi('Partenza anticipata', 'Hai toccato prima che le luci si spegnessero. Tocca per riprovare', 'anticipata');
  }
  if (sem.fase === 'via') {
    const ms = Math.round(performance.now() - sem.t0);
    sem.fase = 'finito';
    if (ms < 100) return semScrivi('Partenza anticipata', `${ms} ms è troppo poco per essere vero. Tocca per riprovare`, 'anticipata');
    const r = stato.reazione = { migliore: null, ultimi: [], partenze: 0, ...(stato.reazione || {}) };
    const record = !r.migliore || ms < r.migliore;
    if (record) r.migliore = ms;
    r.ultimi = [...(r.ultimi || []), ms].slice(-10); r.partenze = (r.partenze || 0) + 1;
    salva();
    // la partenza contro i piloti della serie: i loro tempi sono simulati attorno ai valori reali (0,2-0,3 secondi)
    const griglia = grigliaSimulata(ms);
    const pos = griglia.findIndex(x => x.io) + 1;
    r.vittorie = (r.vittorie || 0) + (pos === 1 ? 1 : 0);
    r.migliorPosizione = Math.min(r.migliorPosizione || 99, pos);
    salva();
    const media = Math.round(r.ultimi.reduce((a, b) => a + b, 0) / r.ultimi.length);
    const g = $('#semGriglia');
    if (g) g.innerHTML = htmlGrigliaReazione(griglia, pos);
    const n = document.querySelectorAll('.sem-numeri b');
    if (n.length >= 5) {
      n[0].textContent = r.migliore; n[1].textContent = media; n[2].textContent = r.partenze; n[1].nextElementSibling.textContent = `media ultime ${r.ultimi.length}`;
      n[3].textContent = 'P' + r.migliorPosizione; n[4].textContent = r.vittorie;
    }
    return semScrivi(`${ms} ms · P${pos}`, `${pos === 1 ? 'Sei scattato meglio di tutti!' : votoReazione(ms)}${record ? ' · nuovo record!' : ''} · tocca per riprovare`, record || pos === 1 ? 'record' : 'fatto');
  }
}
// pointerdown invece di click: risponde subito al dito, senza il ritardo del tocco
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#semTocca')) return;
  e.preventDefault();
  semTocco();
});

function grigliaSimulata(mio) {
  // tempi a caso con distribuzione normale (media 235 ms, deviazione 28), mai sotto i 150
  const normale = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const piloti = pilotiSerie(stato.serie).slice(0, 24);
  const lista = piloti.map(p => ({ nome: `${p.nome[0]}. ${p.cognome}`, p, ms: Math.max(150, Math.round(235 + 28 * normale())) }));
  lista.push({ nome: 'Tu', io: true, ms: mio });
  return lista.sort((a, b) => a.ms - b.ms || (a.io ? -1 : 1));
}
function htmlGrigliaReazione(g, pos) {
  // mostro i primi 3, poi chi ti sta intorno
  const vicini = new Set([0, 1, 2, pos - 3, pos - 2, pos - 1, pos, pos + 1].filter(i => i >= 0 && i < g.length));
  let html = '<h3 class="pal-titolo">Classifica della partenza</h3><ol class="sem-classifica">', prima = -1;
  [...vicini].sort((a, b) => a - b).forEach(i => {
    if (i > prima + 1) html += '<li class="sem-salto" aria-hidden="true">…</li>';
    const x = g[i];
    html += `<li class="${x.io ? 'io' : ''}"><span class="sc-pos">${i + 1}</span>${x.p ? piastra(x.p, ' piccola') : '<span class="piastra piccola sem-io">TU</span>'}<span class="sc-nome">${esc(x.nome)}</span><span class="sc-ms">${x.ms} ms</span></li>`;
    prima = i;
  });
  return html + '</ol>';
}

/* ---------- Arcade: Sorpasso ----------
   Tre corsie, la pista scorre verso il basso: tocca a sinistra o a destra per cambiare corsia ed evitare chi va più piano.
   Le scie (frecce gialle) danno velocità e punti in più. Il punteggio sono i metri percorsi. */
const arcade = { vivo: false, raf: 0 };
function htmlSorpasso() {
  const r = stato.sorpasso || {};
  return `<section class="arcade">
    <div class="arcade-tela-box"><canvas id="arcadeTela" class="arcade-tela" aria-label="Gioco Sorpasso: tocca a sinistra o a destra per cambiare corsia"></canvas>
      <div class="arcade-schermo" id="arcadeSchermo"><strong>Sorpasso</strong><p>Guidi una Formula 1: tocca a sinistra o a destra per cambiare corsia. Evita chi va più piano, prendi le scie gialle.</p><button type="button" class="bottone" data-pw-arcade>Via!</button></div></div>
    <div class="g-numeri sem-numeri"><div><b id="arcadeRecord">${r.record ? r.record.toLocaleString('it-IT') : '–'}</b><small>record (metri)</small></div><div><b id="arcadePartite">${r.partite || 0}</b><small>partite</small></div></div>
  </section>`;
}
function preparaSorpasso() {
  const tela = $('#arcadeTela');
  if (!tela) return;
  const box = tela.parentElement, dpr = Math.min(devicePixelRatio || 1, 2);
  // la pista deve stare tutta nello schermo, sopra la barra delle schede: altezza calcolata dallo spazio libero
  const barra = document.querySelector('.schede')?.offsetHeight || 84;
  const sopra = box.getBoundingClientRect().top + scrollY;
  const W = box.clientWidth, H = Math.round(Math.max(300, Math.min(480, innerHeight - barra - 16 - Math.min(sopra, innerHeight * 0.45))));
  tela.width = W * dpr; tela.height = H * dpr; tela.style.height = H + 'px';
  const c = tela.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // sempre monoposto di F1, con i colori delle squadre; la mia ha il colore del mio pilota F1 preferito
  const grigliaF1 = pilotiSerie('f1');
  const pref = grigliaF1.find(p => stato.preferiti.has(p.id));
  const mioColore = pref?.colore || '#e4002b';
  const altri = [...new Set(grigliaF1.map(p => p.colore).filter(Boolean))];
  const margine = 34, larghCorsia = (W - margine * 2) / 3;
  const corsiaX = i => margine + larghCorsia * (i + 0.5);
  const g = { corsia: 1, x: corsiaX(1), vel: 260, metri: 0, ostacoli: [], scie: [], scorri: 0, boost: 0, prossimo: 0.9, prossimaScia: 4, fine: false, t: 0 };
  const lungh = Math.min(92, larghCorsia * 0.95), largh = lungh * 0.42;
  // ogni monoposto la disegno una volta su una tela a parte, poi la copio: più fluido
  const sprite = new Map();
  function monoposto(col, mio) {
    const k = col + (mio ? '*' : '');
    if (sprite.has(k)) return sprite.get(k);
    const t = document.createElement('canvas'), sc = lungh / 92;
    t.width = Math.ceil(44 * sc * dpr); t.height = Math.ceil(96 * sc * dpr);
    const x = t.getContext('2d');
    x.setTransform(dpr * sc, 0, 0, dpr * sc, 22 * dpr * sc, 48 * dpr * sc);
    const scuro = '#15171b', seconda = mio ? '#ffd23f' : '#f2f2f2';
    const rr = (px, py, w, h, r) => { x.beginPath(); x.roundRect(px, py, w, h, r); x.fill(); };
    // bracci delle sospensioni
    x.strokeStyle = '#2b2e34'; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(-5, -30); x.lineTo(-15, -26); x.moveTo(5, -30); x.lineTo(15, -26); x.moveTo(-5, -20); x.lineTo(-15, -24); x.moveTo(5, -20); x.lineTo(15, -24);
    x.moveTo(-7, 24); x.lineTo(-15, 27); x.moveTo(7, 24); x.lineTo(15, 27); x.stroke();
    // gomme con la spalla colorata
    x.fillStyle = '#0d0e10';
    rr(-20, -34, 8, 16, 2.5); rr(12, -34, 8, 16, 2.5); rr(-21.5, 18, 10, 19, 3); rr(11.5, 18, 10, 19, 3);
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(-19.2, -26.5, 6.4, 1.2); x.fillRect(12.8, -26.5, 6.4, 1.2); x.fillRect(-20.7, 27, 8.4, 1.4); x.fillRect(12.3, 27, 8.4, 1.4);
    // ala anteriore con le paratie
    x.fillStyle = seconda; rr(-19, -46, 38, 4, 1.5);
    x.fillStyle = scuro; rr(-19, -47, 2.5, 7, 1); rr(16.5, -47, 2.5, 7, 1); x.fillRect(-17, -42.5, 34, 1.4);
    // muso
    x.fillStyle = col; x.beginPath(); x.moveTo(-3, -44); x.lineTo(3, -44); x.lineTo(5.5, -14); x.lineTo(-5.5, -14); x.closePath(); x.fill();
    // pance laterali e scocca
    x.beginPath(); x.moveTo(-6, -16); x.quadraticCurveTo(-16, -12, -15, 4); x.quadraticCurveTo(-14, 18, -7, 26); x.lineTo(7, 26); x.quadraticCurveTo(14, 18, 15, 4); x.quadraticCurveTo(16, -12, 6, -16); x.closePath(); x.fill();
    // ombra delle pance e prese d'aria
    x.fillStyle = 'rgba(0,0,0,.28)'; x.beginPath(); x.ellipse(-11, 4, 2.2, 9, 0, 0, Math.PI * 2); x.ellipse(11, 4, 2.2, 9, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = scuro; x.fillRect(-13.5, -11, 4, 2.2); x.fillRect(9.5, -11, 4, 2.2);
    // cofano motore con la striscia
    x.fillStyle = col; x.beginPath(); x.moveTo(-7, 6); x.lineTo(7, 6); x.lineTo(3.5, 36); x.lineTo(-3.5, 36); x.closePath(); x.fill();
    x.fillStyle = seconda; x.beginPath(); x.moveTo(-1.6, -40); x.lineTo(1.6, -40); x.lineTo(2.2, -14); x.lineTo(-2.2, -14); x.closePath(); x.fill();
    x.fillRect(-1.2, 8, 2.4, 26);
    // abitacolo, casco e halo
    x.fillStyle = '#0b0c0e'; x.beginPath(); x.ellipse(0, -6, 4.2, 7.5, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = mio ? '#ffd23f' : '#e8e8e8'; x.beginPath(); x.arc(0, -4.5, 3.3, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#2b2e34'; x.lineWidth = 1.8; x.beginPath(); x.moveTo(-4.5, 1); x.quadraticCurveTo(-5, -12, 0, -13.5); x.quadraticCurveTo(5, -12, 4.5, 1); x.stroke();
    x.beginPath(); x.moveTo(0, -13.5); x.lineTo(0, -10); x.stroke();
    // ala posteriore
    x.fillStyle = scuro; rr(-15, 37, 30, 3, 1); x.fillStyle = seconda; rr(-14, 40.5, 28, 4, 1.2);
    x.fillStyle = col; rr(-16, 36, 2.5, 10, 1); rr(13.5, 36, 2.5, 10, 1);
    // luce posteriore
    x.fillStyle = '#ff3b3b'; x.fillRect(-1.2, 45, 2.4, 1.6);
    sprite.set(k, t);
    return t;
  }
  function veicolo(px, py, col, mio) {
    const t = monoposto(col, mio);
    c.drawImage(t, px - t.width / dpr / 2, py - t.height / dpr / 2, t.width / dpr, t.height / dpr);
  }
  function pista() {
    c.fillStyle = '#2a2d33'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#3c7a3a'; c.fillRect(0, 0, margine - 10, H); c.fillRect(W - margine + 10, 0, margine - 10, H);
    const passo = 28, off = g.scorri % (passo * 2);
    for (let y = -passo * 2 + off; y < H; y += passo * 2) {     // cordoli che scorrono
      for (const [x, w] of [[margine - 10, 10], [W - margine, 10]]) { c.fillStyle = '#e4002b'; c.fillRect(x, y, w, passo); c.fillStyle = '#f2f2f2'; c.fillRect(x, y + passo, w, passo); }
    }
    c.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 1; i < 3; i++) { const x = margine + larghCorsia * i; for (let y = -40 + (g.scorri % 40); y < H; y += 40) c.fillRect(x - 1.5, y, 3, 20); }
  }
  function disegnaTutto() {
    pista();
    for (const s of g.scie) { c.fillStyle = '#ffd23f'; c.save(); c.translate(corsiaX(s.corsia), s.y); for (const dy of [0, 12]) { c.beginPath(); c.moveTo(-12, dy + 8); c.lineTo(0, dy - 4); c.lineTo(12, dy + 8); c.lineTo(12, dy + 2); c.lineTo(0, dy - 10); c.lineTo(-12, dy + 2); c.fill(); } c.restore(); }
    for (const o of g.ostacoli) veicolo(corsiaX(o.corsia), o.y, o.col, false);
    veicolo(g.x, H - 70, mioColore, true);
    if (g.boost > 0) { c.fillStyle = 'rgba(255,210,63,.55)'; for (let i = 0; i < 3; i++) c.fillRect(g.x - 1.5 + (i - 1) * 8, H - 70 + lungh / 2 + 2 + (i === 1 ? 4 : 0), 3, 18 + (i === 1 ? 8 : 0)); }
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(8, 8, 150, 46);
    c.fillStyle = '#fff'; c.font = '800 22px "Big Shoulders Display", sans-serif'; c.fillText(`${Math.floor(g.metri).toLocaleString('it-IT')} m`, 16, 32);
    c.fillStyle = '#ffd23f'; c.font = '600 12px Archivo, sans-serif'; c.fillText(`${Math.round(g.vel * 0.9)} km/h${g.boost > 0 ? ' · scia!' : ''}`, 16, 48);
  }
  function passo(dt) {
    g.t += dt;
    g.vel = Math.min(620, g.vel + dt * 7);                       // si accelera piano piano
    const v = g.vel + (g.boost > 0 ? 160 : 0);
    g.boost = Math.max(0, g.boost - dt);
    g.metri += v * dt / 3.6 * (g.boost > 0 ? 1.5 : 1);
    g.scorri += v * dt * 0.9;
    g.x += (corsiaX(g.corsia) - g.x) * Math.min(1, dt * 14);
    // nuovi avversari: mai tre corsie chiuse insieme
    g.prossimo -= dt;
    if (g.prossimo <= 0) {
      const libere = [0, 1, 2].filter(i => !g.ostacoli.some(o => o.corsia === i && o.y < 80));
      if (libere.length > 1) { const k = libere[Math.floor(Math.random() * libere.length)]; g.ostacoli.push({ corsia: k, y: -lungh, vel: 140 + Math.random() * 120, col: altri[Math.floor(Math.random() * altri.length)] || '#888' }); }
      g.prossimo = Math.max(0.35, 1.1 - g.t * 0.012) * (0.7 + Math.random() * 0.6);
    }
    g.prossimaScia -= dt;
    if (g.prossimaScia <= 0) { g.scie.push({ corsia: Math.floor(Math.random() * 3), y: -30 }); g.prossimaScia = 5 + Math.random() * 5; }
    for (const o of g.ostacoli) o.y += (v - o.vel) * dt * 0.9;
    for (const s of g.scie) s.y += v * dt * 0.9;
    g.ostacoli = g.ostacoli.filter(o => o.y < H + lungh);
    const yMio = H - 70;
    for (const s of g.scie) if (!s.presa && Math.abs(s.y - yMio) < 30 && Math.abs(corsiaX(s.corsia) - g.x) < larghCorsia / 2) { s.presa = true; g.boost = 2.5; g.metri += 50; }
    g.scie = g.scie.filter(s => !s.presa && s.y < H + 40);
    // tamponamento: rettangoli che si toccano
    for (const o of g.ostacoli) if (Math.abs(o.y - yMio) < lungh - 10 && Math.abs(corsiaX(o.corsia) - g.x) < largh - 2) { g.fine = true; break; }
  }
  let ultimo = 0;
  function giro(t) {
    if (!arcade.vivo || !tela.isConnected) { arcade.vivo = false; return; }
    if (document.hidden) { ultimo = t; arcade.raf = requestAnimationFrame(giro); return; }
    const dt = Math.min(0.05, (t - (ultimo || t)) / 1000); ultimo = t;
    passo(dt); disegnaTutto();
    if (g.fine) return finePartita();
    arcade.raf = requestAnimationFrame(giro);
  }
  function finePartita() {
    arcade.vivo = false;
    const m = Math.floor(g.metri);
    const r = stato.sorpasso = { record: 0, partite: 0, ...(stato.sorpasso || {}) };
    const record = m > r.record;
    if (record) r.record = m;
    r.partite++; salva();
    $('#arcadeRecord').textContent = r.record.toLocaleString('it-IT'); $('#arcadePartite').textContent = r.partite;
    const s = $('#arcadeSchermo'); s.hidden = false;
    s.innerHTML = `<strong>${record ? 'Nuovo record!' : 'Tamponato!'}</strong><p>${m.toLocaleString('it-IT')} metri${record ? '' : ` · record ${r.record.toLocaleString('it-IT')}`}</p><button type="button" class="bottone" data-pw-arcade>Riprova</button>`;
  }
  disegnaTutto();
  arcade.parti = () => {
    Object.assign(g, { corsia: 1, x: corsiaX(1), vel: 260, metri: 0, ostacoli: [], scie: [], boost: 0, prossimo: 0.9, prossimaScia: 4, fine: false, t: 0 });
    $('#arcadeSchermo').hidden = true;
    // porto la pista in vista, intera
    const r = box.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight - barra) window.scrollBy({ top: r.top - Math.max(8, (innerHeight - barra - r.height) / 2), behavior: 'smooth' });
    arcade.vivo = true; ultimo = 0;
    cancelAnimationFrame(arcade.raf); arcade.raf = requestAnimationFrame(giro);
  };
  // tocco: metà sinistra o destra della pista; anche lo scorrimento del dito
  let x0 = null;
  tela.addEventListener('pointerdown', e => { e.preventDefault(); x0 = e.clientX; if (!arcade.vivo) return; const r = tela.getBoundingClientRect(); g.corsia = Math.max(0, Math.min(2, g.corsia + (e.clientX - r.left < r.width / 2 ? -1 : 1))); });
  tela.addEventListener('pointerup', () => { x0 = null; });
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-pw-arcade]')) arcade.parti?.();
});
