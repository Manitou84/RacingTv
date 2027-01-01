const Q = (lat, lon) => `[out:json][timeout:60];way["highway"="raceway"](around:1800,${lat},${lon});out geom tags;`;
for (const [k, lat, lon] of [['balaton', 47.0081, 18.1989], ['most', 50.5225, 13.6006]]) {
  const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(Q(lat, lon)), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'RacingTv/1.0' } });
  const j = await r.json();
  const out = j.elements.map(e => ({ id: e.id, tags: e.tags, g: e.geometry.map(p => [+p.lon.toFixed(6), +p.lat.toFixed(6)]) }));
  console.log('OSM ' + k + ' ' + JSON.stringify(out));
}
