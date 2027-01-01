"""Sagome pulite dei circuiti: solo il nastro della pista, su fondo trasparente, ritagliato stretto.
Servono come maschera (CSS mask) per disegnare la pista del colore del campionato, senza riquadro.
Uso: python3 scripts/linee_mappe.py [--tutte]   → docs/mappe/<id>-linea.png e campo «linea» in mappe.json"""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stilizza_mappe import nastro, ORIGINALE, RADICE, CARTELLA
# mappe in cui la sagoma esce spezzata o con strade in più: resta la mappa disegnata
SCARTA = {'adelaide', 'balaton', 'madrid', 'most', 'montreal'}

def linea(src, dst, lato=640):
    im = Image.open(src).convert('RGBA')
    bianco = Image.new('RGBA', im.size, 'white'); bianco.alpha_composite(im)
    m = nastro(bianco)
    if m is None or m.sum() < 500: return False
    # spessore uniforme: chiudo i buchi, prendo lo scheletro della pista e ci ridisegno sopra un tratto costante
    from skimage.morphology import skeletonize, disk, binary_dilation
    h, w = m.shape
    m = ndimage.binary_closing(m, structure=np.ones((3, 3)), iterations=3)
    sk = skeletonize(m)
    lab, n = ndimage.label(sk, structure=np.ones((3, 3)))
    if n > 1:   # tengo i tratti lunghi, butto i pezzetti (scritte, frecce)
        aree = ndimage.sum(sk, lab, range(1, n + 1)); grande = aree.max()
        sk = np.isin(lab, [i + 1 for i, a in enumerate(aree) if a >= grande * 0.12])
    spessore = max(2, round(max(h, w) / 140))
    m = binary_dilation(sk, disk(spessore))
    ys, xs = np.where(m)
    pad = spessore * 3
    y0, y1 = max(0, ys.min() - pad), min(h, ys.max() + pad)
    x0, x1 = max(0, xs.min() - pad), min(w, xs.max() + pad)
    alfa = Image.fromarray((m[y0:y1, x0:x1] * 255).astype(np.uint8))
    alfa.thumbnail((lato, lato), Image.LANCZOS)
    out = Image.new('RGBA', alfa.size, (255, 255, 255, 0)); out.putalpha(alfa)
    out.save(dst, optimize=True)
    return True

if __name__ == '__main__':
    tutte = '--tutte' in sys.argv
    mj = os.path.join(RADICE, 'docs', 'data', 'mappe.json')
    mappe = json.load(open(mj, encoding='utf-8'))
    fatte = 0
    for k, v in mappe.items():
        if k.startswith('_') or not isinstance(v, dict) or v.get('fonteLinea'): continue   # sagome da tracciati vettoriali: non si toccano
        src = os.path.join(RADICE, 'docs', v.get('immagine') or '')
        dst = os.path.join(CARTELLA, f'{k}-linea.png')
        if not v.get('immagine') or not os.path.exists(src) or k in ORIGINALE or src.lower().endswith(('.jpg', '.jpeg')) or not v.get('stile') or k in SCARTA:
            v.pop('linea', None)
            if os.path.exists(dst): os.remove(dst)
            continue
        if os.path.exists(dst) and v.get('linea') and not tutte: continue
        ok = linea(src, dst)
        if ok: v['linea'] = f'mappe/{k}-linea.png'
        else: v.pop('linea', None)
        fatte += 1
        print(k, 'ok' if ok else 'no')
    json.dump(mappe, open(mj, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    open(mj, 'a').write('\n')
    print(fatte, 'sagome')

def trasparente(src, dst, lato=900):
    """Per le mappe senza sagoma: la mappa disegnata con il fondo scuro reso trasparente (niente riquadro)."""
    a = np.asarray(Image.open(src).convert('RGB')).astype(float)
    fondo = np.array([18, 20, 24], float)
    d = np.clip(a - fondo, 0, None)
    alfa = np.clip(d.max(axis=2) / 210.0, 0, 1)
    col = np.where(alfa[..., None] > 0.01, fondo + d / np.maximum(alfa[..., None], 0.01), 0)
    out = np.dstack([np.clip(col, 0, 255), alfa * 255]).astype(np.uint8)
    im = Image.fromarray(out, 'RGBA')
    # ritaglio stretto sul disegno
    bb = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox()
    if bb: im = im.crop((max(0, bb[0] - 8), max(0, bb[1] - 8), min(im.width, bb[2] + 8), min(im.height, bb[3] + 8)))
    im.thumbnail((lato, lato), Image.LANCZOS)
    im.save(dst, optimize=True)

if __name__ == '__main__':
    mj = os.path.join(RADICE, 'docs', 'data', 'mappe.json')
    mappe = json.load(open(mj, encoding='utf-8'))
    for k, v in mappe.items():
        if not isinstance(v, dict) or v.get('linea') or not v.get('stile'): continue
        dst = os.path.join(CARTELLA, f'{k}-trasp.png')
        if not os.path.exists(dst) or '--tutte' in sys.argv:
            trasparente(os.path.join(RADICE, 'docs', v['stile']), dst)
        v['trasp'] = f'mappe/{k}-trasp.png'
    json.dump(mappe, open(mj, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    open(mj, 'a').write('\n')
