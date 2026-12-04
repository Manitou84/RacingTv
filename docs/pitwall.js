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

/* ---------- Riepilogo della stagione: pagine a tutto schermo ---------- */
let storia = null;
function pagineRiepilogo(serie) {
  const dati = datiStagione(serie);
  const cl = D.classifica?.[serie];
  const nomeS = SERIE[serie];
  const pagine = [];
  const ordinati = dati ? [...dati.piloti].sort((a, b) => a.pos - b.pos) : (cl?.piloti || []).map(r => ({ nome: (trovaPilota(r, serie) || {}).cognome || r.nome, nomeCompleto: r.nome, punti: r.punti, pos: r.pos, p: trovaPilota(r, serie), st: null }));
  if (!ordinati.length) return [];
  const anno = dati?.anno || (D.calendario?.[serie]?.gare?.[0]?.data || '').slice(0, 4);
  const [c, s2, s3] = ordinati;
  const nomeIntero = x => x.p ? `${x.p.nome} ${x.p.cognome}` : x.nomeCompleto;
  const vincitori = dati ? dati.piloti.filter(p => p.st.vittorie > 0).length : null;
  pagine.push({ colore: 'nero', html: `<p class="st-occhiello">${esc(nomeS)}</p><h2 class="st-enorme">Il ${esc(String(anno))}<br>in pagine</h2>
    <p class="st-testo">${dati ? `${dati.corse} ${serie === 'sbk' ? 'round' : 'Gran Premi'}, ${vincitori} vincitori diversi.` : ''} Tocca a destra per andare avanti, a sinistra per tornare indietro.</p>` });
  pagine.push({ colore: 'rosso', html: `<p class="st-occhiello">Il campione</p><h2 class="st-enorme">${esc(nomeIntero(c)).replace(' ', '<br>')}</h2>
    <p class="st-cifra">${c.punti}<small>punti</small></p>
    <dl class="st-righe">${s2 ? `<div><dt>Sul secondo, ${esc(s2.nome)}</dt><dd>+${c.punti - s2.punti}</dd></div>` : ''}
      ${c.st ? `<div><dt>Vittorie${serie === 'sbk' ? ' (gare)' : ''}</dt><dd>${c.st.vittorie}</dd></div><div><dt>Podi</dt><dd>${c.st.podi}</dd></div>${c.st.pole ? `<div><dt>Pole</dt><dd>${c.st.pole}</dd></div>` : ''}` : ''}</dl>` });
  if (s2 && s3) pagine.push({ colore: 'giallo', html: `<p class="st-occhiello">Il podio del campionato</p>
    <ol class="st-podio">${[c, s2, s3].map((x, i) => `<li><b>${i + 1}</b><span>${esc(nomeIntero(x))}</span><em>${x.punti}</em></li>`).join('')}</ol>
    <p class="st-testo">${s2.punti - s3.punti <= 10 ? `Secondo posto deciso per ${s2.punti - s3.punti} punt${s2.punti - s3.punti === 1 ? 'o' : 'i'}.` : `${esc(s2.nome)} chiude a ${c.punti - s2.punti} punti dal campione.`}</p>` });
  if (dati) {
    const lista = (campo, unita) => classificaPer(dati, campo, 5).map((x, i) => `<li><b>${i + 1}</b><span>${esc(x.nome)}</span><em>${x.st[campo]}<small> ${unita}</small></em></li>`).join('');
    const vit = lista('vittorie', serie === 'sbk' ? 'gare' : 'GP');
    if (vit) pagine.push({ colore: 'nero', html: `<p class="st-occhiello">Re delle vittorie</p><ol class="st-classifica">${vit}</ol>` });
    if (serie !== 'sbk') { const sp = lista('sprintVinte', 'Sprint'); if (sp) pagine.push({ colore: 'blu', html: `<p class="st-occhiello">Re delle Sprint</p><ol class="st-classifica">${sp}</ol>` }); }
    else { const sp = lista('sprintVinte', 'SR'); if (sp) pagine.push({ colore: 'blu', html: `<p class="st-occhiello">Superpole Race vinte</p><ol class="st-classifica">${sp}</ol>` }); }
    const po = lista('pole', 'pole');
    if (po) pagine.push({ colore: 'rosso', html: `<p class="st-occhiello">Re del giro secco</p><ol class="st-classifica">${po}</ol>` });
    const pd = lista('podi', 'podi');
    if (pd) pagine.push({ colore: 'giallo', html: `<p class="st-occhiello">Sempre lì davanti</p><ol class="st-classifica">${pd}</ol>` });
    const miei = dati.piloti.filter(p => p.id && stato.preferiti.has(p.id));
    pagine.push({ colore: 'nero', html: `<p class="st-occhiello">I tuoi piloti</p>${miei.length
      ? `<ul class="st-miei">${miei.slice(0, 4).map(x => `<li><strong>${esc(nomeIntero(x))}</strong><span>${x.pos}° · ${x.punti} punti${x.st.vittorie ? ` · ${x.st.vittorie} vittori${x.st.vittorie === 1 ? 'a' : 'e'}` : ''}${x.st.podi ? ` · ${x.st.podi} podi` : ''}</span></li>`).join('')}</ul>`
      : '<p class="st-testo">Non segui ancora nessun pilota di questa serie: tocca la stella nel Paddock e il prossimo anno ritrovi qui la sua stagione.</p>'}` });
  }
  const inv = D.inverno?.[serie], prossima = D.calendario?.[serie]?.prossimoCalendario?.gare?.[0] || D.calendario?.[serie]?.prossimaStagione;
  pagine.push({ colore: 'rosso', html: `<p class="st-occhiello">Si riparte</p><h2 class="st-enorme">${esc(String(D.inverno?.anno || +anno + 1))}</h2>
    ${prossima ? `<p class="st-testo">Primo appuntamento: ${esc(prossima.gp)}, ${esc(fGiornoMese(prossima.data))}.</p>` : ''}
    ${inv?.novita?.length ? `<p class="st-testo">${esc(inv.novita[0].titolo)}${inv.novita[1] ? `, ${esc(inv.novita[1].titolo.toLowerCase())}` : ''} e non solo.</p>` : ''}
    <div class="st-azioni"><button type="button" class="bottone" data-pw-condividi>Condividi il riepilogo</button><button type="button" class="bottone secondario" data-pw-vai="novita" data-pw-chiudi-storia>Cosa cambia</button></div>` });
  storia = { serie, pagine, testo: `${nomeS} ${anno}: campione ${nomeIntero(c)} con ${c.punti} punti${s2 ? `, davanti a ${nomeIntero(s2)} (${s2.punti})` : ''}${s3 ? ` e ${nomeIntero(s3)} (${s3.punti})` : ''}.` };
  return pagine;
}
function apriRiepilogo(serie = stato.serie) {
  if (finestreAttive(serie).length) { alert('Il riepilogo è coperto dall\'anti-spoiler: c\'è una sessione di questo weekend che non hai ancora visto.'); return; }
  const pagine = pagineRiepilogo(serie);
  if (!pagine.length) return;
  storia.i = 0;
  disegnaStoria();
  const d = $('#storia');
  if (!d.open) d.showModal();
}
function disegnaStoria() {
  const { pagine, i } = storia;
  $('#storia').innerHTML = `<div class="st-pagina st-${pagine[i].colore}">
    <div class="st-barre">${pagine.map((_, k) => `<span class="${k < i ? 'fatta' : k === i ? 'ora' : ''}"></span>`).join('')}</div>
    <div class="st-testa"><span>${esc(SERIE[storia.serie])}</span><button type="button" class="st-chiudi" data-pw-chiudi-storia aria-label="Chiudi">${'<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>'}</button></div>
    <div class="st-corpo">${pagine[i].html}</div>
    <div class="st-tocchi"><button type="button" data-pw-storia="-1" aria-label="Pagina precedente"></button><button type="button" data-pw-storia="1" aria-label="Pagina successiva"></button></div>
  </div>`;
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
function disegnaGioco() {
  const el = $('#vista-gioco');
  const serie = stato.serie;
  const g = prossimoGpGioco(serie);
  let html = '';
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
    ['gioco', 'Il mio gioco', 'Pronostici e statistiche', 'data-pw-vai="gioco"'],
    ['quiz', 'Quiz', q.oggi ? `Oggi ${q.oggi.punti} su 5` : 'Il quiz del giorno', 'data-pw-quiz'],
    ['riepilogo', `Riepilogo ${anno}`, 'La stagione in pagine', 'data-pw-riepilogo'],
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
  if (d.pwVai) { chiudiPitwall(); if (d.pwChiudiStoria !== undefined) $('#storia').close(); return mostra(d.pwVai); }
  if (d.pwHof !== undefined) { chiudiPitwall(); stato.pilotiVista = 'hof'; return mostra('piloti'); }
  if (d.pwImpostazioni !== undefined) { chiudiPitwall(); return $('#apriImpostazioni').click(); }
  if (d.pwRiepilogo !== undefined) { chiudiPitwall(); return apriRiepilogo(); }
  if (d.pwQuiz !== undefined) { chiudiPitwall(); return apriQuiz(); }
  if (d.pwChiudiStoria !== undefined) return $('#storia').close();
  if (d.pwStoria) { const i = storia.i + +d.pwStoria; if (i < 0) return; if (i >= storia.pagine.length) return $('#storia').close(); storia.i = i; return disegnaStoria(); }
  if (d.pwCondividi !== undefined) {
    const testo = `${storia.testo} (da RacingTv)`;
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
