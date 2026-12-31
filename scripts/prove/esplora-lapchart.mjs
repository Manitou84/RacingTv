// Prova: trova i documenti ufficiali della gara MotoGP (lap chart) dall'API dei risultati e li salva in out/
import { writeFile, mkdir } from 'node:fs/promises';
const API = 'https://api.motogp.pulselive.com/motogp/v1/results';
const j = async u => { const r = await fetch(u, { headers: { 'User-Agent': 'RacingTv/1.0' } }); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
await mkdir('out', { recursive: true });
const stagioni = await j(`${API}/seasons`);
const s = stagioni.find(x => x.year === 2026) || stagioni[0];
console.log('stagione', s.year, s.id);
const eventi = await j(`${API}/events?seasonUuid=${s.id}&isFinished=true`);
console.log('eventi', eventi.length, eventi.slice(-3).map(e => e.name + ' ' + e.short_name));
const ev = eventi.filter(e => !e.test).at(-1);
const cat = (await j(`${API}/categories?eventUuid=${ev.id}`)).find(c => /motogp/i.test(c.name));
const sessioni = await j(`${API}/sessions?eventUuid=${ev.id}&categoryUuid=${cat.id}`);
await writeFile('out/sessioni.json', JSON.stringify(sessioni, null, 2));
const gara = sessioni.find(x => x.type === 'RAC');
console.log('gara', gara?.id, Object.keys(gara?.session_files || {}));
for (const [k, v] of Object.entries(gara?.session_files || {})) {
  if (!v?.url) continue;
  console.log('file', k, v.url);
  if (/lap_chart|grid|classification/i.test(k)) { const r = await fetch(v.url); await writeFile(`out/${k}.pdf`, Buffer.from(await r.arrayBuffer())); }
}
