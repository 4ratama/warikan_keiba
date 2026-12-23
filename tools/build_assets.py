"""assets/ の画像から assets.js を作る。使い方: python3 tools/build_assets.py(要 opencv-python, numpy)
画像を data URL で埋め込むので、index.html を直接開いても色替えできる。"""
import base64, glob, os, cv2, numpy as np
ROOT = os.path.join(os.path.dirname(__file__), '..')
C = 560  # 1コマの大きさ

def url(img, ext='.webp', q=88):
    ok, b = cv2.imencode(ext, img, [cv2.IMWRITE_WEBP_QUALITY, q] if ext == '.webp' else [])
    return f'data:image/{ext[1:]};base64,' + base64.b64encode(b).decode()

def masks(f):
    """色替え部位: 1=馬体 2=たてがみ・尾 3=服 4=鉢巻 5=髪"""
    hsv = cv2.cvtColor(f[..., :3], cv2.COLOR_BGR2HSV)
    h, s, v = hsv[..., 0].astype(int) * 2, hsv[..., 1].astype(int), hsv[..., 2].astype(int)
    a = f[..., 3] > 0
    m = np.zeros(a.shape, np.uint8)
    coat = a & (h >= 170) & (h <= 238) & (s > 45)
    purple = a & (h >= 250) & (h <= 300) & (s > 50)
    seed = a & (h >= 42) & (h <= 75) & (s > 115)
    near = cv2.dilate(seed.astype(np.uint8), np.ones((7, 7), np.uint8)) > 0
    mane = seed | (near & a & (h >= 40) & (h <= 80) & (s > 45) & (v > 40))
    body = cv2.morphologyEx(purple.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)) > 0
    band = a & (h >= 300) & (h <= 354) & (s > 90)
    hair = a & (h >= 80) & (h <= 168) & (s > 60)
    band[260:] = False; hair[200:] = False
    m[coat] = 1; m[mane] = 2; m[purple | (coat & body)] = 3; m[band] = 4; m[hair] = 5
    return m

# 1コマ目基準の騎手の範囲(座標は560pxのコマ)。新しい絵で位置が変わる場合は調整する
RIDER = np.array([(276,84),(360,84),(362,142),(346,172),(355,206),(346,222),(322,218),(312,232),(326,262),(300,268),
                  (292,312),(250,312),(244,262),(232,240),(218,218),(220,170),(246,124),(276,112)])
BACK_Y = 222  # これより上は背景、下は馬体を塗り直す

def rider_split(f, dy=0):
    area = np.zeros(f.shape[:2], np.uint8); cv2.fillPoly(area, [RIDER + (0, dy)], 255)
    rider = f.copy(); rider[area == 0] = 0
    bare = f.copy()
    inside = (area > 0)
    low = inside.copy(); low[:BACK_Y + dy] = False
    fixed = cv2.inpaint(f[..., :3], (inside * 255).astype(np.uint8), 9, cv2.INPAINT_TELEA)
    bare[..., :3][low] = fixed[low]
    hi = inside.copy(); hi[BACK_Y + dy:] = False
    bare[..., 3][hi] = 0
    return bare, rider

def cells(sheet):
    return [sheet[y:y+C, x:x+C].copy() for y in (0, C) for x in (0, C)]
def join(fs):
    return np.vstack([np.hstack(fs[:2]), np.hstack(fs[2:])])

out = ['/* tools/build_assets.py が生成。直接編集しない */', 'const SPRITE_DATA = {']
for path in sorted(glob.glob(f'{ROOT}/assets/horse/*_sheet.png')):
    name = os.path.basename(path)[:-len('_sheet.png')]
    fs = cells(cv2.imread(path, cv2.IMREAD_UNCHANGED))
    split = [rider_split(f, 14 if name.startswith('run_') else 0) for f in fs]
    bare = [b for b, _ in split]
    out.append(f"  '{name}': {{ img: '{url(join(fs))}', mask: '{url(join([masks(f) for f in fs]), '.png')}',")
    out.append(f"    bare: '{url(join(bare))}', bareMask: '{url(join([masks(f) for f in bare]), '.png')}' }},")
out += ['};', 'const ACC_DATA = {']
for path in sorted(glob.glob(f'{ROOT}/assets/acc/*.png')):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    k = 220 / max(im.shape[:2])
    out.append(f"  '{os.path.basename(path)[:-4]}': '{url(cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA))}',")
out.append('};')
open(f'{ROOT}/assets.js', 'w').write('\n'.join(out) + '\n')

track = f'{ROOT}/assets/bg/track.jpg'
if os.path.exists(track):
    open(f'{ROOT}/assets.js', 'a').write(f"const TRACK_DATA = '{url(cv2.imread(track), q=82)}';\n")

stand = f'{ROOT}/assets/bg/stand.jpg'
if os.path.exists(stand):
    open(f'{ROOT}/assets.js', 'a').write(f"const STAND_DATA = '{url(cv2.imread(stand), q=80)}';\n")
