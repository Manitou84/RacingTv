import { creaVisore, MEZZI } from './moto3d.js';
const q = new URLSearchParams(location.search);
const chiave = q.get('mezzo') === 'f1' ? 'f1' : 'motogp';
const M = MEZZI[chiave];
const scheda = document.getElementById('scheda');
const mostra = (p, i) => {
  const html = `<span class="g3-num">${i + 1}</span><div><strong>${p.titolo}</strong><p>${p.testo}</p></div>`;
  scheda.innerHTML = html;
  const box = document.getElementById('visore'); let f = box.querySelector('.g3-fumetto');
  if (!f) { f = document.createElement('div'); f.className = 'g3-fumetto'; box.appendChild(f); }
  f.innerHTML = html + '<button type="button" class="g3-chiudi" aria-label="Chiudi">×</button>';
  f.querySelector('.g3-chiudi').addEventListener('click', ev => { ev.stopPropagation(); f.remove(); });
};
document.querySelector('.g3-testa h1').textContent = chiave === 'f1' ? 'La Formula 1' : 'La moto da GP';
const v = creaVisore(document.getElementById('visore'), {
  alPunto: mostra, modello: 'garage/' + M.modello, ruotaModello: +(q.get('ruota') ?? M.ruota) * Math.PI / 180,
  lunghezza: M.lunghezza, elenco: M.punti, punti: M.posizioni || null,
  alCaricato: d => console.log('dim', d.x.toFixed(2), d.y.toFixed(2), d.z.toFixed(2))
});
document.getElementById('elenco').innerHTML = M.punti.map((p, i) => `<li><button type="button" data-punto="${i}"><b>${i + 1}</b>${p.titolo}</button></li>`).join('');
document.getElementById('crediti').innerHTML = `Modello 3D «${M.titolo}» di <a href="${M.fonte}" target="_blank" rel="noopener">${M.autore}</a> su Sketchfab, licenza <a href="https://creativecommons.org/licenses/by/4.0/deed.it" target="_blank" rel="noopener">CC BY 4.0</a>. Alleggerito per l'app; punti e testi aggiunti da RacingTv.`;
document.querySelectorAll('[data-mezzo]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mezzo === chiave));
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mezzo && b.dataset.mezzo !== chiave) { location.search = '?mezzo=' + b.dataset.mezzo; return; }
  if (b.dataset.vista) { v.vista(b.dataset.vista); b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }
  if (b.dataset.punto) { const i = +b.dataset.punto; mostra(M.punti[i], i); scheda.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
});
