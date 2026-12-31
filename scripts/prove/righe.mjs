import { righePdf } from '../giri.mjs';
for (const u of ['https://resources.motogp.com/files/results/2026/THA/MotoGP/SPR/LapChart.pdf', 'https://resources.motogp.com/files/results/2025/FRA/MotoGP/RAC/LapChart.pdf']) {
  const r = await fetch(u); const righe = await righePdf(Buffer.from(await r.arrayBuffer()));
  console.log('=====', u); righe.slice(0, 22).forEach(x => console.log('R|' + x));
}
