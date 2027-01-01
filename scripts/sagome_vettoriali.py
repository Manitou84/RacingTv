"""Sagome dei circuiti da tracciati vettoriali (per le mappe da cui non si ricava una linea pulita).
Fonti: bacinger/f1-circuits (MIT, GeoJSON dei circuiti F1) e OpenStreetMap (ODbL, vie highway=raceway).
Scrive docs/mappe/<id>-linea.png con lo stesso stile delle altre sagome e il campo «linea» in mappe.json."""
import json, math, os, sys
from PIL import Image, ImageDraw
RADICE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATI = os.path.join(RADICE, 'config', 'tracciati.json')

def disegna(coord, dst, lato=640, tratto=7, scala=4):
    lat0 = sum(p[1] for p in coord) / len(coord)
    k = math.cos(math.radians(lat0))
    xy = [(p[0] * k, -p[1]) for p in coord]
    xs, ys = [p[0] for p in xy], [p[1] for p in xy]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    s = (lato - 4 * tratto) / max(w, h)
    W, H = round(w * s + 4 * tratto), round(h * s + 4 * tratto)
    im = Image.new('L', (W * scala, H * scala), 0)
    d = ImageDraw.Draw(im)
    pts = [((x - min(xs)) * s * scala + 2 * tratto * scala, (y - min(ys)) * s * scala + 2 * tratto * scala) for x, y in xy]
    d.line(pts, fill=255, width=tratto * scala, joint='curve')
    r = tratto * scala / 2
    for x, y in (pts[0], pts[-1]): d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    alfa = im.resize((W, H), Image.LANCZOS)
    if H > W * 1.4: alfa = alfa.rotate(90, expand=True); W, H = H, W   # piste lunghe e strette: in orizzontale
    out = Image.new('RGBA', (W, H), (255, 255, 255, 0)); out.putalpha(alfa)
    out.save(dst, optimize=True)

if __name__ == '__main__':
    tracciati = json.load(open(DATI, encoding='utf-8'))
    mj = os.path.join(RADICE, 'docs', 'data', 'mappe.json')
    mappe = json.load(open(mj, encoding='utf-8'))
    for k, t in tracciati.items():
        if k.startswith('_'): continue
        c = t['coord']
        if math.dist(c[0], c[-1]) < 0.002 and c[0] != c[-1]: c = c + [c[0]]   # chiudo il giro
        dst = os.path.join(RADICE, 'docs', 'mappe', f'{k}-linea.png')
        disegna(c, dst)
        if k in mappe:
            mappe[k]['linea'] = f'mappe/{k}-linea.png'; mappe[k].pop('trasp', None)
            mappe[k]['fonteLinea'] = t['fonte']
        print(k, 'ok')
    json.dump(mappe, open(mj, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    open(mj, 'a').write('\n')
