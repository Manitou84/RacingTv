'use strict';
/* RacingTv: accesso multi utente con Supabase (login, preferenze per utente, gestione utenti per l'amministratore).
   Client minimo scritto a mano: nessuna libreria esterna da scaricare. */
(() => {
  const CFG = window.RACINGTV_CONFIG || {};
  const configurato = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  const DOMINIO = CFG.dominioUtenti || 'racingtv.app';
  const K_SESSIONE = 'racingtv-sessione', K_PROFILO = 'racingtv-profilo';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const leggi = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const scrivi = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignoro */ } };
  const nomeInEmail = nome => {
    const n = nome.trim().toLowerCase();
    return n.includes('@') ? n : `${n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '')}@${DOMINIO}`;
  };

  class ErroreRete extends Error {}
  async function chiama(percorso, { metodo = 'GET', corpo, token, prefer } = {}) {
    let r;
    try {
      r = await fetch(CFG.supabaseUrl.replace(/\/$/, '') + percorso, {
        method: metodo,
        headers: {
          apikey: CFG.supabaseAnonKey,
          // con le chiavi nuove "sb_publishable_..." l'Authorization va solo con il token dell'utente
          ...(token || CFG.supabaseAnonKey.startsWith('eyJ') ? { Authorization: `Bearer ${token || CFG.supabaseAnonKey}` } : {}),
          'Content-Type': 'application/json',
          ...(prefer ? { Prefer: prefer } : {})
        },
        body: corpo === undefined ? undefined : JSON.stringify(corpo)
      });
    } catch (e) { throw new ErroreRete('Nessuna connessione'); }
    const testo = await r.text();
    const dati = testo ? (() => { try { return JSON.parse(testo); } catch { return testo; } })() : null;
    if (!r.ok) {
      const msg = dati?.msg || dati?.message || dati?.error_description || dati?.error || `Errore ${r.status}`;
      const err = new Error(msg); err.stato = r.status; throw err;
    }
    return dati;
  }

  /* ---------- Sessione: resta valida finché non esci (il rinnovo è automatico) ---------- */
  const salvaSessione = s => scrivi(K_SESSIONE, s && {
    access_token: s.access_token, refresh_token: s.refresh_token,
    expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: { id: s.user?.id }
  });
  async function token() {
    const s = leggi(K_SESSIONE);
    if (!s) return null;
    if (s.expires_at * 1000 - 120e3 > Date.now()) return s.access_token;
    try {
      const nuova = await chiama('/auth/v1/token?grant_type=refresh_token', { metodo: 'POST', corpo: { refresh_token: s.refresh_token } });
      salvaSessione(nuova);
      return nuova.access_token;
    } catch (e) {
      if (e instanceof ErroreRete) return s.access_token; // senza rete continuo con i dati salvati
      salvaSessione(null); scrivi(K_PROFILO, null);
      return null;
    }
  }
  const idUtente = () => leggi(K_SESSIONE)?.user?.id || null;

  async function caricaProfilo() {
    const t = await token();
    if (!t) return null;
    try {
      const righe = await chiama(`/rest/v1/racingtv_utenti?select=nome,admin&user_id=eq.${idUtente()}`, { token: t });
      if (!righe?.length) { await esci(false); throw new Error('Questo utente non è abilitato. Chiedi all\'amministratore.'); }
      const profilo = { id: idUtente(), nome: righe[0].nome, admin: !!righe[0].admin };
      scrivi(K_PROFILO, profilo);
      return profilo;
    } catch (e) {
      if (e instanceof ErroreRete) return leggi(K_PROFILO);
      throw e;
    }
  }

  /* ---------- Preferenze dell'utente ---------- */
  async function leggiPreferenze() {
    const t = await token();
    if (!t) return null;
    try {
      const righe = await chiama(`/rest/v1/racingtv_preferenze?select=dati&user_id=eq.${idUtente()}`, { token: t });
      return righe?.[0]?.dati || null;
    } catch { return null; }
  }
  let attesa = null, inSospeso = null;
  function salvaPreferenze(dati) {
    if (!configurato || !idUtente()) return;
    inSospeso = dati;
    clearTimeout(attesa);
    attesa = setTimeout(async () => {
      const t = await token();
      if (!t || !inSospeso) return;
      const corpo = { user_id: idUtente(), dati: inSospeso, aggiornato: new Date().toISOString() };
      inSospeso = null;
      try { await chiama('/rest/v1/racingtv_preferenze', { metodo: 'POST', corpo, token: t, prefer: 'resolution=merge-duplicates' }); }
      catch { inSospeso = corpo.dati; } // riprovo al prossimo salvataggio
    }, 1200);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden && inSospeso) { clearTimeout(attesa); salvaPreferenze(inSospeso); } });

  /* ---------- Schermata di accesso ---------- */
  function chiediAccesso(messaggio = '') {
    return new Promise(risolvi => {
      const el = $('#accesso');
      el.hidden = false;
      $('#accessoErrore').textContent = messaggio;
      const form = $('#accessoForm');
      form.onsubmit = async e => {
        e.preventDefault();
        const nome = form.nome.value, password = form.password.value;
        const bottone = form.querySelector('button');
        bottone.disabled = true; $('#accessoErrore').textContent = '';
        try {
          const s = await chiama('/auth/v1/token?grant_type=password', { metodo: 'POST', corpo: { email: nomeInEmail(nome), password } });
          salvaSessione(s);
          const profilo = await caricaProfilo();
          el.hidden = true;
          risolvi(profilo);
        } catch (err) {
          $('#accessoErrore').textContent = err instanceof ErroreRete ? 'Nessuna connessione: riprova quando sei online.'
            : /invalid/i.test(err.message) ? 'Nome utente o password non corretti.' : err.message;
        } finally { bottone.disabled = false; }
      };
      $('#accessoCollega').onclick = () => entraConIphone(risolvi);
      setTimeout(() => form.nome.focus(), 50);
    });
  }

  /* ---------- Entra con l'iPhone: codice + QR, approvato da un dispositivo già collegato ---------- */
  const FUNZ = () => CFG.supabaseUrl.replace(/\/$/, '') + '/functions/v1/racingtv-collega';
  async function funzione(corpo, t) {
    let r;
    try {
      r = await fetch(FUNZ(), { method: 'POST', headers: { apikey: CFG.supabaseAnonKey, 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(corpo) });
    } catch { throw new ErroreRete('Nessuna connessione'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok && !j.attesa) { const e = new Error(j.errore || `Errore ${r.status}`); e.stato = r.status; e.scaduto = j.scaduto; throw e; }
    return j;
  }
  let caricaQr = null;
  const libQr = () => caricaQr || (caricaQr = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/qrcode.js'; s.onload = () => ok(window.qrcode); s.onerror = ko; document.head.append(s); }));
  async function svgQr(testo) {
    const qrcode = await libQr();
    const q = qrcode(0, 'M'); q.addData(testo); q.make();
    const n = q.getModuleCount(), m = 2;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + m} ${y + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" class="collega-qr" role="img" aria-label="QR per entrare"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#0e0f11"/></svg>`;
  }
  function entraConIphone(risolvi) {
    const box = $('#collegaBox'), form = $('#accessoForm');
    form.hidden = true; box.hidden = false;
    let fermo = false, timer = null;
    const chiudi = () => { fermo = true; clearTimeout(timer); box.hidden = true; form.hidden = false; };
    async function giro() {
      if (fermo) return;
      box.innerHTML = '<p class="sotto">Preparo il codice…</p>';
      let c;
      try { c = await funzione({ azione: 'nuovo' }); }
      catch (e) { box.innerHTML = `<p class="accesso-errore">${esc(e.message)}</p><button class="bottone secondario" type="button" data-collega-indietro>Torna al login</button>`; return; }
      const link = `${location.origin}${location.pathname}#collega=${c.codice}`;
      const fine = Date.now() + (c.scade || 180) * 1000;
      box.innerHTML = `<h1>Entra con l'iPhone</h1>
        <div class="collega-qr-box">${await svgQr(link)}</div>
        <div class="collega-codice" aria-label="Codice">${esc(c.codice.slice(0, 3))} ${esc(c.codice.slice(3))}</div>
        <ol class="collega-passi">
          <li>Sull'iPhone apri <b>RacingTv</b> → <b>Impostazioni</b> → <b>Collega un altro dispositivo</b> → <b>Inquadra il QR</b>.</li>
          <li>Oppure, nello stesso punto, scrivi il codice qui sotto il QR.</li>
        </ol>
        <p class="nota piccola" id="collegaTempo"></p>
        <button class="bottone secondario" type="button" data-collega-indietro>Entra con nome utente e password</button>`;
      const attesa = async () => {
        if (fermo) return;
        const resto = Math.max(0, Math.round((fine - Date.now()) / 1000));
        const el = $('#collegaTempo'); if (el) el.textContent = `Il codice vale ancora ${Math.floor(resto / 60)}:${String(resto % 60).padStart(2, '0')}. Poi ne compare uno nuovo.`;
        if (resto <= 0) return giro();
        try {
          const r = await funzione({ azione: 'ritira', codice: c.codice, segreto: c.segreto });
          if (r.access_token) {
            salvaSessione(r);
            const profilo = await caricaProfilo();
            fermo = true; box.hidden = true; form.hidden = false; $('#accesso').hidden = true;
            return risolvi(profilo);
          }
        } catch (e) { if (e.scaduto) return giro(); if (!(e instanceof ErroreRete)) { box.insertAdjacentHTML('afterbegin', `<p class="accesso-errore">${esc(e.message)}</p>`); return; } }
        timer = setTimeout(attesa, 2500);
      };
      timer = setTimeout(attesa, 2500);
    }
    box.onclick = e => { if (e.target.closest('[data-collega-indietro]')) chiudi(); };
    giro();
  }
  // su un dispositivo già collegato: approvo il codice (scritto a mano o arrivato dal QR)
  async function approvaCodice(codice) {
    const t = await token();
    if (!t) throw new Error('Prima entra su questo dispositivo.');
    await funzione({ azione: 'approva', codice }, t);
  }
  /* ---------- Inquadra il QR con la fotocamera (il permesso si chiede solo qui, al tocco) ---------- */
  let caricaJsQr = null;
  const libJsQr = () => caricaJsQr || (caricaJsQr = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/jsqr.js'; s.onload = () => ok(window.jsQR); s.onerror = ko; document.head.append(s); }));
  const codiceDa = testo => { const m = /#collega=([A-Z0-9]{6})\b/i.exec(testo || '') || /^\s*([A-Z0-9]{6})\s*$/i.exec(testo || ''); return m ? m[1].toUpperCase() : null; };
  async function inquadraQr() {
    const d = document.createElement('dialog');
    d.className = 'foglio scan-foglio';
    d.innerHTML = `<div class="foglio-testa"><h2>Inquadra il QR</h2><button type="button" class="testo-btn" data-chiudi>Chiudi</button></div>
      <div class="scan-video"><video playsinline muted autoplay></video><span class="scan-mirino"></span></div>
      <p class="nota" data-esito>Punta la fotocamera sul QR che vedi sul Mac.</p>`;
    document.body.append(d); d.showModal();
    const video = d.querySelector('video'), esito = d.querySelector('[data-esito]');
    let flusso = null, fermo = false;
    const chiudi = () => { fermo = true; flusso?.getTracks().forEach(t => t.stop()); d.close(); d.remove(); };
    d.addEventListener('close', () => { fermo = true; flusso?.getTracks().forEach(t => t.stop()); });
    d.querySelector('[data-chiudi]').onclick = chiudi;
    try {
      flusso = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) {
      esito.textContent = e.name === 'NotAllowedError' ? 'Permesso della fotocamera negato: puoi scrivere il codice a mano. Per riattivarlo: Impostazioni dell’iPhone → Safari → Fotocamera.' : 'Fotocamera non disponibile: scrivi il codice a mano.';
      return;
    }
    video.srcObject = flusso;
    await video.play().catch(() => {});
    const rilevatore = 'BarcodeDetector' in window ? await (async () => { try { const f = await BarcodeDetector.getSupportedFormats(); return f.includes('qr_code') ? new BarcodeDetector({ formats: ['qr_code'] }) : null; } catch { return null; } })() : null;
    const jsQR = rilevatore ? null : await libJsQr().catch(() => null);
    const tela = document.createElement('canvas'), ctx = tela.getContext('2d', { willReadFrequently: true });
    const giro = async () => {
      if (fermo) return;
      let testo = null;
      if (video.readyState >= 2) {
        try {
          if (rilevatore) { const r = await rilevatore.detect(video); testo = r[0]?.rawValue || null; }
          else if (jsQR) {
            const w = Math.min(640, video.videoWidth), h = Math.round(w * video.videoHeight / video.videoWidth);
            tela.width = w; tela.height = h; ctx.drawImage(video, 0, 0, w, h);
            testo = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data || null;
          }
        } catch { /* fotogramma non leggibile */ }
      }
      const codice = codiceDa(testo);
      if (testo && !codice) esito.textContent = 'Questo QR non è di RacingTv.';
      if (codice) {
        fermo = true; flusso.getTracks().forEach(t => t.stop());
        esito.textContent = `Collego il codice ${codice}…`;
        try { await approvaCodice(codice); esito.textContent = 'Fatto: sul Mac entri tra un attimo.'; d.classList.add('ok'); setTimeout(chiudi, 1600); }
        catch (err) { esito.textContent = err.message; }
        return;
      }
      setTimeout(giro, 180);
    };
    giro();
  }
  function preparaCollega() {
    const riga = $('#rigaCollega'), form = $('#collegaForm');
    if (!riga || !form) return;
    riga.hidden = false;
    const bInq = $('#collegaInquadra');
    if (bInq) { bInq.hidden = !navigator.mediaDevices?.getUserMedia; bInq.onclick = () => inquadraQr(); }
    form.onsubmit = async e => {
      e.preventDefault();
      const codice = form.codice.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const esito = $('#collegaEsito');
      if (codice.length !== 6) { esito.textContent = 'Il codice ha 6 caratteri.'; return; }
      esito.textContent = 'Collego…';
      try { await approvaCodice(codice); esito.textContent = 'Fatto: sull\'altro dispositivo entri tra un attimo.'; form.codice.value = ''; }
      catch (err) { esito.textContent = err.message; }
    };
    // arrivo dal QR: chiedo conferma
    const m = /#collega=([A-Z0-9]{6})/i.exec(location.hash);
    if (m) {
      history.replaceState(null, '', location.pathname + location.search);
      const d = document.createElement('dialog');
      d.className = 'foglio';
      d.innerHTML = `<h2>Collegare un dispositivo?</h2><p>Un altro dispositivo chiede di entrare in RacingTv con il tuo account (codice <b>${esc(m[1].toUpperCase())}</b>). Conferma solo se è il tuo.</p><p class="nota" data-esito></p><div class="collega-azioni"><button class="bottone secondario" type="button" data-no>Annulla</button><button class="bottone" type="button" data-si>Sì, collega</button></div>`;
      document.body.append(d); d.showModal();
      d.onclick = async e => {
        if (e.target.closest('[data-no]')) { d.close(); d.remove(); }
        if (e.target.closest('[data-si]')) {
          try { await approvaCodice(m[1].toUpperCase()); d.querySelector('[data-esito]').textContent = 'Fatto: sull\'altro dispositivo entri tra un attimo.'; setTimeout(() => { d.close(); d.remove(); }, 1800); }
          catch (err) { d.querySelector('[data-esito]').textContent = err.message; }
        }
      };
    }
  }

  async function avvia() {
    if (!configurato) return null;
    let profilo = null;
    try { profilo = await caricaProfilo(); } catch (e) { const pr = await chiediAccesso(e.message); if (pr) preparaCollega(); return { profilo: pr, preferenze: await leggiPreferenze() }; }
    if (!profilo) profilo = await chiediAccesso();
    if (profilo) preparaCollega();
    return { profilo, preferenze: await leggiPreferenze() };
  }

  async function esci(ricarica = true) {
    try { localStorage.removeItem('racingtv-chiave-giri'); } catch { /* niente */ }
    const t = leggi(K_SESSIONE)?.access_token;
    if (t) chiama('/auth/v1/logout', { metodo: 'POST', token: t }).catch(() => {});
    salvaSessione(null); scrivi(K_PROFILO, null);
    if (ricarica) location.reload();
  }

  /* ---------- Gestione utenti (solo amministratore) ---------- */
  const rpc = async (nome, argomenti = {}) => chiama(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo: argomenti, token: await token() });
  async function disegnaAdmin(messaggio = '') {
    const box = $('#utentiElenco');
    box.innerHTML = '<p class="nota piccola">Carico gli utenti…</p>';
    $('#utentiMessaggio').textContent = messaggio;
    try {
      const utenti = await rpc('racingtv_admin_elenco');
      const fData = d => d ? new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(d)) : 'mai';
      box.innerHTML = `<ul class="utenti">${utenti.map(u => `<li>
          <span><strong>${esc(u.nome)}${u.admin ? ' <em>amministratore</em>' : ''}</strong><small>Ultimo accesso: ${esc(fData(u.ultimo_accesso))}</small></span>
          <span class="utente-azioni">
            <button type="button" class="bottone secondario piccolo" data-pwd="${esc(u.user_id)}" data-nome="${esc(u.nome)}">Password</button>
            ${u.user_id === idUtente() ? '' : `<button type="button" class="bottone secondario piccolo pericolo" data-elimina="${esc(u.user_id)}" data-nome="${esc(u.nome)}">Elimina</button>`}
          </span></li>`).join('')}</ul>`;
    } catch (e) { box.innerHTML = `<p class="nota piccola">Non riesco a leggere gli utenti: ${esc(e.message)}</p>`; }
  }
  // L'utente viene creato da una funzione del database che controlla che chi la chiama sia amministratore:
  // così la registrazione pubblica di Supabase può restare spenta.
  const creaUtente = (nome, password) => rpc('racingtv_admin_crea', { p_nome: nome.trim().toLowerCase(), p_email: nomeInEmail(nome), p_password: password });
  // Condivisione: apre il menu Condividi dell'iPhone (Messaggi, WhatsApp, Mail…); nessun permesso richiesto.
  const linkApp = () => location.origin + location.pathname.replace(/[^/]*$/, '');
  async function condividi(testo, esito) {
    try {
      if (navigator.share) { await navigator.share({ title: 'RacingTv', text: testo }); return; }
      await navigator.clipboard.writeText(testo);
      esito.textContent = 'Testo copiato: incollalo nel messaggio.';
    } catch (e) {
      if (e?.name === 'AbortError') return;          // condivisione annullata
      esito.textContent = testo;                       // ultima possibilità: lo mostro da copiare a mano
    }
  }
  function apriAdmin() {
    const d = $('#gestioneUtenti');
    d.showModal();
    disegnaAdmin();
    $('#invitoUtente').hidden = true;
    $('#condividiApp').onclick = () => condividi(`RacingTv: orari TV8, notizie e classifiche di MotoGP e F1, senza spoiler.\nApri ${linkApp()} con Safari, poi Condividi → Aggiungi alla schermata Home.\nScrivimi e ti creo l'accesso.`, $('#utentiMessaggio'));
    const form = $('#nuovoUtente');
    form.onsubmit = async e => {
      e.preventDefault();
      if (form.password.value.length < 8) { $('#utentiMessaggio').textContent = 'La password deve avere almeno 8 caratteri.'; return; }
      try {
        await creaUtente(form.nome.value, form.password.value);
        const nome = form.nome.value.trim().toLowerCase(), password = form.password.value; form.reset();
        disegnaAdmin(`Utente ${nome} creato.`);
        // la password resta solo in questa finestra, per mandarla all'amico; non viene salvata da nessuna parte
        const invito = $('#invitoUtente');
        invito.hidden = false;
        invito.querySelector('button').textContent = `Invia l'accesso a ${nome}`;
        invito.querySelector('button').onclick = () => condividi(`Ciao! Ecco RacingTv: orari TV8, notizie e classifiche di MotoGP e F1, senza spoiler.\n\n1. Apri ${linkApp()} con Safari\n2. Tocca Condividi → Aggiungi alla schermata Home\n3. Entra con\nNome utente: ${nome}\nPassword: ${password}`, $('#utentiMessaggio'));
      } catch (err) { $('#utentiMessaggio').textContent = /registered|exists|duplicate|esiste/i.test(err.message) ? 'Esiste già un utente con questo nome.' : err.message; }
    };
    $('#utentiElenco').onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pwd) {
        const nuova = prompt(`Nuova password per ${b.dataset.nome} (almeno 8 caratteri):`);
        if (!nuova) return;
        if (nuova.length < 8) return disegnaAdmin('La password deve avere almeno 8 caratteri.');
        try { await rpc('racingtv_admin_password', { p_user: b.dataset.pwd, p_password: nuova }); disegnaAdmin(`Password di ${b.dataset.nome} aggiornata.`); }
        catch (err) { disegnaAdmin(err.message); }
      }
      if (b.dataset.elimina) {
        if (!confirm(`Eliminare l'utente ${b.dataset.nome} e le sue preferenze?`)) return;
        try { await rpc('racingtv_admin_elimina', { p_user: b.dataset.elimina }); disegnaAdmin(`Utente ${b.dataset.nome} eliminato.`); }
        catch (err) { disegnaAdmin(err.message); }
      }
    };
  }

  async function segnalaErrore(x) {
    try {
      const t = await token(); if (!t) return;
      await chiama('/rest/v1/racingtv_errori', { metodo: 'POST', token: t, corpo: { contesto: String(x.contesto || '').slice(0, 190), messaggio: String(x.messaggio || '').slice(0, 1900), dettaglio: String(x.dettaglio || '').slice(0, 3900), versione: x.versione || null, ua: navigator.userAgent.slice(0, 390) } });
    } catch { /* la segnalazione è facoltativa */ }
  }
  window.Account = { configurato, segnalaErrore, avvia, salvaPreferenze, esci, apriAdmin, rpc: async (nome, corpo = {}) => { if (!(await token())) throw new Error('Accedi per vedere questi dati.'); return rpc(nome, corpo); }, profilo: () => leggi(K_PROFILO) };
})();
