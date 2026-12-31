const U = 'https://bnrvdwerzqmrloykagei.supabase.co/functions/v1/racingtv-collega', K = 'sb_publishable_dvFzK2A6N46ZTMFuTiCT4A_MyWkKJb-';
const chiama = async c => { const r = await fetch(U, { method: 'POST', headers: { apikey: K, 'Content-Type': 'application/json', Origin: 'https://manitou84.github.io' }, body: JSON.stringify(c) }); return [r.status, await r.json().catch(() => ({}))]; };
const [s, j] = await chiama({ azione: 'nuovo' });
console.log('NUOVO', s, j.codice, j.errore || '');
const [s2, j2] = await chiama({ azione: 'approva', codice: j.codice });
console.log('APPROVA senza login', s2, j2.errore);
for (let i = 0; i < 30; i++) {
  const [s3, j3] = await chiama({ azione: 'ritira', codice: j.codice, segreto: j.segreto });
  console.log('RITIRA', i, s3, j3.attesa ? 'attesa' : j3.access_token ? 'SESSIONE OK' : j3.errore);
  if (!j3.attesa) break;
  await new Promise(r => setTimeout(r, 5000));
}
