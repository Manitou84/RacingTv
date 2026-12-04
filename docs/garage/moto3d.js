// RacingTv · Garage: moto da GP stilizzata in 3D (disegno originale, nessun modello di un costruttore).
// Si ruota col dito, si ingrandisce con due dita; i punti numerati spiegano le parti.
import * as THREE from '../lib/three/three.module.min.js';
import { OrbitControls } from '../lib/three/OrbitControls.js';
import { GLTFLoader } from '../lib/three/GLTFLoader.js';

export const LIVREE = {
  rossa: { carena: '#d0102a', secondo: '#f2f2f2', dettaglio: '#16181b', numero: '#ffffff' },
  nera: { carena: '#1b1d22', secondo: '#ffd23f', dettaglio: '#e4002b', numero: '#ffd23f' },
  blu: { carena: '#123a8c', secondo: '#e9eef5', dettaglio: '#4cc9f0', numero: '#ffffff' }
};

// Punti da toccare: posizione sulla moto (metri) e testo
export const PUNTI = [
  { id: 'ali', p: [0.56, 0.64, 0.26], titolo: 'Ali aerodinamiche', testo: 'Spingono la ruota anteriore a terra in accelerazione e frenata, così la moto non si impenna. Dal 2027 devono essere più piccole: meno carico, sorpassi più facili.' },
  { id: 'abbassatore', p: [-0.3, 0.5, 0.09], titolo: 'Abbassatore', testo: 'Comprimeva la sospensione posteriore in partenza e in uscita di curva per abbassare il baricentro e scaricare meglio la potenza. Dal 2027 è vietato, anche quello per la partenza (holeshot).' },
  { id: 'motore', p: [0.18, 0.36, 0.23], titolo: 'Motore 850 cc', testo: 'Quattro cilindri, a V o in linea. Dal 2027 la cilindrata scende da 1000 a 850 cc e l\'alesaggio massimo a 75 mm: meno velocità di punta, consumi più bassi. Sei motori per pilota in tutta la stagione.' },
  { id: 'freni', p: [0.6, 0.38, 0.1], titolo: 'Freni in carbonio', testo: 'Dischi in carbonio fino a 355 mm di diametro: lavorano oltre i 500 °C. Nella staccata più dura si passa da oltre 300 km/h a meno di 100 in pochi secondi.' },
  { id: 'gomme', p: [-0.7, 0.04, 0.1], titolo: 'Gomme', testo: 'Cerchi da 17 pollici con gomme slick. Dal 2027 il fornitore unico è Pirelli al posto di Michelin: per molti piloti è il cambiamento più grande.' },
  { id: 'serbatoio', p: [0.12, 0.93, 0], titolo: 'Serbatoio', testo: 'Al massimo 22 litri per la gara. Il carburante è sostenibile al 100%: non arriva dal petrolio.' }
];

export const PUNTI_F1 = [
  { id: 'alaAnt', p: [1.18, 0.1, 0.32], titolo: 'Ala anteriore', testo: 'Genera carico e indirizza l\'aria verso il resto della macchina. Dal 2026 ha un flap mobile: in rettilineo si apre per ridurre la resistenza e si richiude in frenata.' },
  { id: 'alaPost', p: [-1.2, 0.58, 0.24], titolo: 'Ala posteriore mobile', testo: 'Dal 2026 il DRS non c\'è più: anteriore e posteriore si aprono insieme nei tratti veloci (modalità rettilineo). Per sorpassare c\'è invece una spinta elettrica in più quando sei vicino a chi ti precede.' },
  { id: 'pu', p: [-0.38, 0.36, 0.2], titolo: 'Power unit', testo: 'V6 turbo di 1,6 litri. Dal 2026 circa metà della potenza è elettrica: la batteria si ricarica in frenata, senza più il recupero di calore dal turbo (MGU-H). Carburante sostenibile al 100%.' },
  { id: 'halo', p: [0.12, 0.5, 0], titolo: 'Halo', testo: 'L\'arco in titanio sopra l\'abitacolo protegge la testa del pilota: regge il peso di un autobus a due piani. Obbligatorio dal 2018.' },
  { id: 'gommeF1', p: [0.86, 0.2, 0.42], titolo: 'Gomme da 18 pollici', testo: 'Pirelli, cerchi da 18 pollici. Dal 2026 le gomme sono un po\' più strette, davanti e dietro, per ridurre peso e resistenza.' },
  { id: 'fondo', p: [-0.1, 0.06, 0.4], titolo: 'Fondo', testo: 'Le monoposto 2026 hanno fondo più piatto e meno effetto suolo: meno carico, macchine più leggere (768 kg) e più corte e strette di prima.' }
];
export const MEZZI = {
  motogp: { modello: 'modelli/motogp.glb', ruota: 90, lunghezza: 2.05, punti: PUNTI, posizioni: { ali: [0.66, 0.6, 0.27], abbassatore: [-0.26, 0.47, 0.13], motore: [0.04, 0.36, 0.22], freni: [0.66, 0.34, 0.11], gomme: [-0.74, 0.12, 0.1], serbatoio: [0.06, 0.88, 0] }, autore: 'Kenny3D89', fonte: 'https://sketchfab.com/3d-models/ducati-lenovo-team-motogp26-497ac78767344110a0046a3ab4a5d058', titolo: 'Ducati Lenovo Team MotoGP26' },
  f1: { modello: 'modelli/f1.glb', ruota: 90, lunghezza: 2.7, punti: PUNTI_F1, autore: 'Dave Love', fonte: 'https://sketchfab.com/3d-models/2026-mercedes-w17-b806f1e70aa343219e7158169549b97b', titolo: '2026 Mercedes W17' }
};

function materiale(colore, opz = {}) {
  return new THREE.MeshStandardMaterial({ color: colore, roughness: opz.ruvido ?? 0.35, metalness: opz.metallo ?? 0.1, transparent: !!opz.opacita, opacity: opz.opacita ?? 1, side: opz.doppio ? THREE.DoubleSide : THREE.FrontSide });
}
// estrude un profilo laterale (x avanti, y su) con spessore e bordi arrotondati
function profilo(punti, spessore, smusso, mat) {
  const s = new THREE.Shape();
  punti.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: spessore, bevelEnabled: true, bevelThickness: smusso, bevelSize: smusso, bevelSegments: 6, curveSegments: 18 });
  g.translate(0, 0, -spessore / 2);
  return new THREE.Mesh(g, mat);
}
function profiloCurvo(fn, spessore, smusso, mat) {
  const s = new THREE.Shape();
  fn(s);
  const g = new THREE.ExtrudeGeometry(s, { depth: spessore, bevelEnabled: true, bevelThickness: smusso, bevelSize: smusso, bevelSegments: 8, curveSegments: 24 });
  g.translate(0, 0, -spessore / 2);
  return new THREE.Mesh(g, mat);
}
function targa(numero, colore, fondo) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  if (fondo !== 'rgba(0,0,0,0)') { x.fillStyle = fondo; x.beginPath(); x.ellipse(128, 128, 120, 104, 0, 0, Math.PI * 2); x.fill(); }
  x.fillStyle = colore; x.font = 'italic 900 150px Anton, Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(numero, 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Superficie "a ordinate": per ogni stazione lungo la moto (x) altezza sopra, sotto e mezza larghezza.
// Le sezioni sono superellissi; tra una stazione e l'altra interpolo con Catmull-Rom. I colori della livrea sono per vertice.
function catmull(v, t) {
  const i = Math.min(Math.floor(t), v.length - 2), f = t - i;
  const p0 = v[Math.max(i - 1, 0)], p1 = v[i], p2 = v[i + 1], p3 = v[Math.min(i + 2, v.length - 1)];
  return 0.5 * ((2 * p1) + (-p0 + p2) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (-p0 + 3 * p1 - 3 * p2 + p3) * f * f * f);
}
function loft(stazioni, { esp = 2.6, passiU = 140, passiV = 56, colore } = {}) {
  const X = stazioni.map(s => s[0]), T = stazioni.map(s => s[1]), B = stazioni.map(s => s[2]), W = stazioni.map(s => s[3]);
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let i = 0; i <= passiU; i++) {
    const t = i / passiU * (stazioni.length - 1);
    const x = catmull(X, t), top = catmull(T, t), bot = catmull(B, t), hw = Math.max(catmull(W, t), 0.002);
    const cy = (top + bot) / 2, hh = Math.max((top - bot) / 2, 0.002);
    for (let j = 0; j < passiV; j++) {
      const a = j / passiV * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a);
      const y = cy + hh * Math.sign(sn) * Math.abs(sn) ** (2 / esp);
      const z = hw * Math.sign(cs) * Math.abs(cs) ** (2 / esp);
      pos.push(x, y, z);
      colore(x, y, z, cy, hh, c); col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < passiU; i++) for (let j = 0; j < passiV; j++) {
    const a = i * passiV + j, b = i * passiV + (j + 1) % passiV, d = (i + 1) * passiV + j, e = (i + 1) * passiV + (j + 1) % passiV;
    idx.push(a, d, b, b, d, e);
  }
  // tappi alle due estremità
  for (const [i, verso] of [[0, -1], [passiU, 1]]) {
    const base = pos.length / 3;
    let sx = 0, sy = 0, sz = 0;
    for (let j = 0; j < passiV; j++) { sx += pos[(i * passiV + j) * 3]; sy += pos[(i * passiV + j) * 3 + 1]; sz += pos[(i * passiV + j) * 3 + 2]; }
    pos.push(sx / passiV, sy / passiV, sz / passiV);
    col.push(col[i * passiV * 3], col[i * passiV * 3 + 1], col[i * passiV * 3 + 2]);
    for (let j = 0; j < passiV; j++) { const a = i * passiV + j, b = i * passiV + (j + 1) % passiV; verso > 0 ? idx.push(a, b, base) : idx.push(b, a, base); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function ruota(raggio, mat, dettaglio, anteriore) {
  const g = new THREE.Group();
  const gomma = new THREE.Mesh(new THREE.TorusGeometry(raggio - 0.055, 0.058, 20, 64), materiale('#111214', { ruvido: 0.85 }));
  g.add(gomma);
  const cerchio = new THREE.Mesh(new THREE.TorusGeometry(raggio - 0.11, 0.012, 10, 64), mat.cerchio);
  g.add(cerchio);
  for (let i = 0; i < 6; i++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(raggio - 0.12, 0.022, 0.02), mat.cerchio);
    r.position.set(Math.cos(i * Math.PI / 3) * (raggio - 0.12) / 2, Math.sin(i * Math.PI / 3) * (raggio - 0.12) / 2, 0);
    r.rotation.z = i * Math.PI / 3;
    g.add(r);
  }
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 20).rotateX(Math.PI / 2), mat.metallo));
  // dischi dei freni (due davanti, uno dietro) e pinze
  const lati = anteriore ? [0.065, -0.065] : [-0.06];
  for (const z of lati) {
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(anteriore ? 0.17 : 0.11, anteriore ? 0.17 : 0.11, 0.012, 48).rotateX(Math.PI / 2), materiale('#2b2b2e', { ruvido: 0.6, metallo: 0.3 }));
    disco.position.z = z; g.add(disco);
    const pinza = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.035), dettaglio);
    pinza.position.set(anteriore ? -0.13 : 0.08, anteriore ? 0.06 : -0.06, z + Math.sign(z) * 0.02);
    g.add(pinza);
  }
  return g;
}

export function costruisciMoto(livrea = LIVREE.rossa, numero = '27') {
  const moto = new THREE.Group();
  const M = {
    carena: materiale(livrea.carena, { ruvido: 0.28, metallo: 0.15 }),
    secondo: materiale(livrea.secondo, { ruvido: 0.3 }),
    dettaglio: materiale(livrea.dettaglio, { ruvido: 0.35 }),
    carbonio: materiale('#1c1d20', { ruvido: 0.45, metallo: 0.2 }),
    metallo: materiale('#9aa0a8', { ruvido: 0.25, metallo: 0.85 }),
    oro: materiale('#c8a24a', { ruvido: 0.25, metallo: 0.9 }),
    cerchio: materiale('#25272b', { ruvido: 0.4, metallo: 0.5 }),
    vetro: materiale('#4a5562', { ruvido: 0.05, metallo: 0.2, opacita: 0.45, doppio: true })
  };
  const R = 0.305, ant = [0.73, R], post = [-0.72, R];

  // ruote
  const ra = ruota(R, M, M.dettaglio, true); ra.position.set(ant[0], ant[1], 0); moto.add(ra);
  const rp = ruota(R, M, M.dettaglio, false); rp.position.set(post[0], post[1], 0); moto.add(rp);

  // forcella: due steli inclinati dal perno alla testa di sterzo
  const testa = new THREE.Vector3(0.53, 0.76, 0);
  for (const z of [0.07, -0.07]) {
    const da = new THREE.Vector3(ant[0], ant[1], z), a = testa.clone().setZ(z);
    const l = da.distanceTo(a);
    const stelo = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, l, 16), M.oro);
    stelo.position.copy(da).lerp(a, 0.5);
    stelo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(da).normalize());
    moto.add(stelo);
  }
  // semimanubri
  for (const z of [0.16, -0.16]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 10).rotateX(Math.PI / 2), M.carbonio);
    m.position.set(0.5, 0.79, z * 0.9); moto.add(m);
  }

  // forcellone dal perno della ruota posteriore al telaio
  for (const z of [0.09, -0.09]) {
    const da = new THREE.Vector3(post[0], post[1], z), a = new THREE.Vector3(-0.08, 0.4, z * 0.8);
    const f = new THREE.Mesh(new THREE.BoxGeometry(da.distanceTo(a), 0.07, 0.035), M.carbonio);
    f.position.copy(da).lerp(a, 0.5);
    f.rotation.z = Math.atan2(a.y - da.y, a.x - da.x);
    moto.add(f);
  }
  // ammortizzatore posteriore (dove agiva l'abbassatore)
  const amm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 14), M.dettaglio);
  amm.position.set(-0.28, 0.5, 0); amm.rotation.z = 0.5; moto.add(amm);
  const molla = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 6, 18), M.metallo);
  molla.position.copy(amm.position); molla.rotation.set(Math.PI / 2, 0.5, 0); moto.add(molla);

  // carrozzeria a ordinate: [x, sopra, sotto, mezza larghezza]
  const C = { base: new THREE.Color(livrea.carena), sec: new THREE.Color(livrea.secondo), det: new THREE.Color(livrea.dettaglio) };
  const carena = loft([
    [0.81, 0.585, 0.565, 0.01], [0.78, 0.66, 0.49, 0.075], [0.73, 0.74, 0.43, 0.125], [0.65, 0.8, 0.36, 0.17],
    [0.55, 0.835, 0.29, 0.2], [0.44, 0.85, 0.22, 0.215], [0.32, 0.87, 0.175, 0.215], [0.2, 0.895, 0.16, 0.205],
    [0.08, 0.9, 0.17, 0.19], [-0.02, 0.87, 0.24, 0.165], [-0.1, 0.82, 0.42, 0.14], [-0.18, 0.8, 0.58, 0.125],
    [-0.32, 0.8, 0.62, 0.115], [-0.46, 0.84, 0.65, 0.112], [-0.6, 0.89, 0.71, 0.1], [-0.74, 0.93, 0.79, 0.08],
    [-0.84, 0.95, 0.86, 0.05], [-0.88, 0.955, 0.9, 0.01]
  ], { esp: 3, passiU: 220, passiV: 120, colore: (x, y, z, cy, hh, c) => {
    const rel = (y - cy) / hh; // -1 sotto, +1 sopra
    const confine = -0.05 - 0.5 * Math.max(0, x - 0.35);       // la parte bassa sale verso il muso
    if (x > -0.06 && rel < confine) c.copy(C.sec);               // parte bassa della carena
    else if (x > -0.06 && rel < confine + 0.12) c.copy(C.det);   // filetto
    else if (x < -0.5 && rel > 0.45) c.copy(C.sec);              // dorso del codone
    else c.copy(C.base);
  } });
  const corpo = new THREE.Mesh(carena, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.15 }));
  moto.add(corpo);
  // sella in alcantara nera
  const sella = new THREE.Mesh(loft([[-0.12, 0.825, 0.79, 0.005], [-0.15, 0.835, 0.79, 0.1], [-0.3, 0.83, 0.79, 0.105], [-0.4, 0.84, 0.8, 0.09], [-0.43, 0.845, 0.81, 0.005]], { esp: 3, passiU: 40, passiV: 32, colore: (x, y, z, cy, hh, c) => c.set('#101114') }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  moto.add(sella);
  // cupolino fumé
  const cup = new THREE.Mesh(loft([[0.66, 0.79, 0.77, 0.12], [0.58, 0.86, 0.8, 0.16], [0.48, 0.93, 0.83, 0.17], [0.4, 0.95, 0.85, 0.15], [0.33, 0.93, 0.87, 0.1], [0.3, 0.9, 0.88, 0.04]], { esp: 2.2, passiU: 40, passiV: 40, colore: (x, y, z, cy, hh, c) => c.set('#3e4954') }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.55 }));
  moto.add(cup);
  // ali: due lame sottili per lato, leggermente curve
  for (const z of [1, -1]) for (const [dy, l] of [[0, 1], [0.065, 0.8]]) {
    const ala = profiloCurvo(sh => { sh.moveTo(0.66, 0.6); sh.quadraticCurveTo(0.56, 0.64, 0.46, 0.63); sh.lineTo(0.46, 0.615); sh.quadraticCurveTo(0.56, 0.62, 0.65, 0.585); sh.lineTo(0.66, 0.6); }, 0.08 * l, 0.004, M.dettaglio);
    ala.position.set(0, dy - 0.02, z * (0.165 + 0.04 * l)); ala.rotation.x = z * 0.12; moto.add(ala);
  }
  // prese d'aria
  for (const z of [1, -1]) {
    const presa = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 10), M.carbonio);
    presa.scale.set(0.6, 0.7, 1); presa.position.set(0.765, 0.52, z * 0.05); moto.add(presa);
  }
  // parafango anteriore
  const parafango = new THREE.Mesh(new THREE.TorusGeometry(R + 0.015, 0.045, 10, 36, Math.PI * 0.5), M.carena);
  parafango.position.set(ant[0], ant[1], 0); parafango.rotation.z = Math.PI * 0.25; parafango.scale.z = 1.2; moto.add(parafango);
  // targa con il numero sul muso
  const tg = new THREE.Mesh(new THREE.CircleGeometry(0.06, 40), new THREE.MeshStandardMaterial({ map: targa(numero, '#111', livrea.numero), roughness: 0.4 }));
  tg.position.set(0.79, 0.625, 0); tg.rotation.order = 'YXZ'; tg.rotation.y = Math.PI / 2; tg.rotation.x = -0.9;
  moto.add(tg);
  // numeri sul codone
  for (const z of [1, -1]) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.08), new THREE.MeshStandardMaterial({ map: targa(numero, livrea.numero, 'rgba(0,0,0,0)'), transparent: true, roughness: 0.4 }));
    n.position.set(-0.62, 0.82, z * 0.083); n.rotation.y = z > 0 ? 0 : Math.PI; n.rotation.z = 0.28 * (z > 0 ? 1 : -1); moto.add(n);
  }
  // scarico che esce sotto il codone
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0.24, 0.22, 0.05), new THREE.Vector3(0.0, 0.18, 0.1), new THREE.Vector3(-0.3, 0.36, 0.12), new THREE.Vector3(-0.56, 0.62, 0.1)]);
  moto.add(new THREE.Mesh(new THREE.TubeGeometry(curva, 40, 0.032, 14), materiale('#6e6a66', { ruvido: 0.3, metallo: 0.9 })));
  const terminale = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.16, 20), materiale('#3b3631', { ruvido: 0.3, metallo: 0.9 }));
  terminale.position.set(-0.6, 0.67, 0.1); terminale.rotation.z = Math.PI / 2 + 0.75; moto.add(terminale);
  // pedane
  for (const z of [0.15, -0.15]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8).rotateX(Math.PI / 2), M.metallo);
    p.position.set(-0.22, 0.36, z); moto.add(p);
  }
  moto.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return moto;
}

// Visore: scena, luci, ombra, controlli e punti numerati in HTML sopra il canvas
export function creaVisore(contenitore, { livrea = 'rossa', alPunto, modello = null, ruotaModello = 0, nascondi = [], punti = null, elenco = PUNTI, lunghezza = 2.05, alCaricato } = {}) {
  const posPunto = p => (punti && punti[p.id]) || p.p;
  const PUNTI_V = elenco;
  const largh = () => contenitore.clientWidth, alt = () => contenitore.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(largh(), alt());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  contenitore.appendChild(renderer.domElement);

  const scena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, largh() / alt(), 0.05, 50);
  const k = Math.max(1, lunghezza / 2.05); // i mezzi più lunghi si guardano da più lontano
  camera.position.set(2.7 * k, 1.3 * k, 3.7 * k);

  scena.add(new THREE.HemisphereLight('#e8eeff', '#3a3d44', 1.8));
  const sole = new THREE.DirectionalLight('#ffffff', 3.0);
  sole.position.set(2.5, 4, 2.5); sole.castShadow = true;
  sole.shadow.mapSize.set(1024, 1024);
  Object.assign(sole.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5 });
  scena.add(sole);
  const controluce = new THREE.DirectionalLight('#fff0e8', 1.4); controluce.position.set(-3, 1.5, -2); scena.add(controluce);
  const riempi = new THREE.DirectionalLight('#88aaff', 0.6); riempi.position.set(-1, 0.5, 3); scena.add(riempi);

  // pavimento: disco scuro che riceve l'ombra, con un anello di cordolo
  const suolo = new THREE.Mesh(new THREE.CircleGeometry(1.6 * Math.max(1, lunghezza / 2.05), 64), new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.95 }));
  suolo.rotation.x = -Math.PI / 2; suolo.receiveShadow = true; scena.add(suolo);
  const anello = new THREE.Group();
  for (let i = 0; i < 48; i++) {
    const rr = 1.6 * Math.max(1, lunghezza / 2.05);
    const a = new THREE.Mesh(new THREE.RingGeometry(rr, rr + 0.1, 4, 1, i * Math.PI / 24, Math.PI / 24), new THREE.MeshStandardMaterial({ color: i % 2 ? '#f2f2f2' : '#e4002b', roughness: 0.6, side: THREE.DoubleSide }));
    a.rotation.x = -Math.PI / 2; a.position.y = 0.001; anello.add(a);
  }
  scena.add(anello);

  let moto = modello ? new THREE.Group() : costruisciMoto(LIVREE[livrea]);
  scena.add(moto);
  // modello scaricato (glTF): lo giro, lo porto alla lunghezza di una MotoGP (circa 2,05 m) e lo appoggio sulla pedana
  if (modello) new GLTFLoader().load(modello, g => {
    const m = g.scene;
    const via = []; m.traverse(o => { if (nascondi.includes(o.name)) via.push(o); }); via.forEach(o => o.removeFromParent());
    m.rotation.y = ruotaModello;
    m.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(m, true);
    const dim = box.getSize(new THREE.Vector3());
    m.scale.setScalar(lunghezza / Math.max(dim.x, dim.z));
    m.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(m, true);
    const c = box.getCenter(new THREE.Vector3());
    m.position.set(-c.x, -box.min.y, -c.z);
    m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    moto.add(m);
    const alto = box.getSize(new THREE.Vector3()).y;
    controlli.target.set(0, Math.min(0.5, alto * 0.45), 0);
    alCaricato?.(box.getSize(new THREE.Vector3()));
  });

  const controlli = new OrbitControls(camera, renderer.domElement);
  controlli.target.set(0, 0.5, 0);
  controlli.enableDamping = true;
  controlli.minDistance = 1.8 * k; controlli.maxDistance = 6.5 * k;
  controlli.minPolarAngle = 0.25; controlli.maxPolarAngle = Math.PI / 2 - 0.04;
  controlli.enablePan = false;
  controlli.autoRotate = true; controlli.autoRotateSpeed = 1.2;
  controlli.addEventListener('start', () => { controlli.autoRotate = false; });
  setTimeout(() => { controlli.autoRotate = false; }, 9000); // un giro di presentazione, poi ferma: i numeri si toccano meglio

  // punti numerati
  const strato = document.createElement('div');
  strato.className = 'g3-punti';
  contenitore.appendChild(strato);
  const bottoni = PUNTI_V.map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'g3-punto'; b.textContent = i + 1;
    b.setAttribute('aria-label', p.titolo);
    const scegli = ev => { ev.preventDefault(); ev.stopPropagation(); controlli.autoRotate = false; alPunto?.(p, i); bottoni.forEach(x => x.classList.toggle('attivo', x === b)); };
    b.addEventListener('pointerdown', ev => ev.stopPropagation());
    b.addEventListener('click', scegli);
    strato.appendChild(b);
    return b;
  });
  const v = new THREE.Vector3(), verso = new THREE.Vector3(), dir = new THREE.Vector3();
  function aggiornaPunti() {
    camera.getWorldDirection(dir);
    PUNTI_V.forEach((p, i) => {
      v.set(...posPunto(p));
      // il punto sul lato nascosto della moto diventa trasparente
      verso.copy(v).sub(camera.position).normalize();
      const pz = posPunto(p)[2];
      const nascosto = pz !== 0 && Math.sign(pz) !== Math.sign(camera.position.z - controlli.target.z);
      v.project(camera);
      const b = bottoni[i];
      const tr = `translate(${Math.round((v.x * 0.5 + 0.5) * largh() - 18)}px, ${Math.round((-v.y * 0.5 + 0.5) * alt() - 18)}px)`;
      if (b.style.transform !== tr) b.style.transform = tr;
      b.classList.toggle('dietro', nascosto);
    });
  }

  let vivo = true;
  function giro() {
    if (!vivo) return;
    // fuori dalla pagina o con l'app in secondo piano non disegno, per non consumare batteria
    if (!contenitore.isConnected || document.hidden) { requestAnimationFrame(giro); return; }
    if (renderer.domElement.width !== Math.round(largh() * renderer.getPixelRatio()) && largh() > 0) ridimensiona();
    controlli.update();
    renderer.render(scena, camera);
    aggiornaPunti();
    requestAnimationFrame(giro);
  }
  const ridimensiona = () => { camera.aspect = largh() / alt(); camera.updateProjectionMatrix(); renderer.setSize(largh(), alt()); };
  addEventListener('resize', ridimensiona);
  giro();

  return {
    punto(i) { bottoni[i]?.click(); },
    livrea(nome) { if (modello) return; scena.remove(moto); moto = costruisciMoto(LIVREE[nome]); scena.add(moto); },
    vista(nome) { // inquadrature pronte
      const P = { lato: [0, 0.6, 4.6], fronte: [4.2, 1.0, 0.5], alto: [0.4, 4.2, 1.4], tre4: [2.7, 1.3, 3.7] }[nome];
      if (P) { controlli.autoRotate = false; camera.position.set(P[0] * k, P[1] * k, P[2] * k); }
    },
    chiudi() { vivo = false; removeEventListener('resize', ridimensiona); renderer.dispose(); contenitore.innerHTML = ''; }
  };
}
