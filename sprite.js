'use strict';
/* =========================================================
   画像の馬:色替え・アクセサリー・コマ送り
   ========================================================= */
const loadImg = src => { const i = new Image(); i.src = src; return i; };
const SHEETS = {};
for (const [k, v] of Object.entries(SPRITE_DATA)) {
  SHEETS[k] = { img: loadImg(v.img), mask: loadImg(v.mask), bare: loadImg(v.bare), bareMask: loadImg(v.bareMask) };
}
const ACCS = {};
for (const [k, v] of Object.entries(ACC_DATA)) ACCS[k] = loadImg(v);

/* アクセサリーの位置 [中心x, 中心y, 幅, 角度(度)]。コマ1〜4の順(560pxのコマ座標) */
const ACC_POS = {
  horn: [[462, 135, 100, -18], [474, 135, 100, -18], [430, 130, 90, -25], [490, 150, 100, -12]],
  sushi: [[446, 148, 115, 12], [458, 148, 115, 12], [418, 148, 110, 5], [474, 164, 115, 18]],
  ricecooker: [[446, 152, 112, 14], [458, 152, 112, 14], [418, 148, 112, 2], [474, 168, 112, 20]],
  kabuto: [[444, 156, 130, 12], [456, 156, 130, 12], [416, 152, 130, 0], [472, 172, 130, 18]],
};

/* 走りのコマは頭の位置が違うので、待機1コマ目からのずれを足す */
const ACC_RUN_SHIFT = [[1, 35], [-1, 30], [-29, 25], [-29, 20]];
const TRACK = loadImg(TRACK_DATA);

const spriteCache = new Map();
/* 陰影を残して塗り替える */
function recolor(data, mask, targets, pattern) {
  const d = data.data, m = mask.data, w = data.width;
  const REF = [0, 190, 215, 190, 190, 150]; // 部位ごとの基準の明るさ
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const part = m[i];
    if (!part || part > 5 || !d[i + 3]) continue;
    let t = targets[part];
    if (part === 1 && pattern) {
      const x = p % w, y = (p / w) | 0;
      const j = (((y / 3 | 0) % 12) * 12 + ((x / 3 | 0) % 12)) * 4;
      t = [pattern[j], pattern[j + 1], pattern[j + 2]];
    }
    const k = Math.max(d[i], d[i + 1], d[i + 2]) / REF[part];
    for (let c = 0; c < 3; c++) {
      d[i + c] = k <= 1 ? t[c] * (0.15 + 0.85 * k) : t[c] + (255 - t[c]) * Math.min(1, (k - 1) * 1.4);
    }
  }
}
/* 1コマ分の色替え済みcanvas。size は出力の一辺(px) */
function spriteFrame(h, sheetKey, frame, size, bare) {
  const s = SHEETS[sheetKey];
  const img = bare ? s.bare : s.img, mimg = bare ? s.bareMask : s.mask;
  if (!img.complete || !mimg.complete || !img.naturalWidth || !mimg.naturalWidth) return null;
  const key = [sheetKey, frame, size, bare, h.color, h.pattern, h.maneColor, h.jacket, h.band, h.hair].join('|');
  if (spriteCache.has(key)) return spriteCache.get(key);
  const cell = img.naturalWidth / 2, sx = (frame % 2) * cell, sy = (frame >> 1) * cell;
  const make = () => { const cv = document.createElement('canvas'); cv.width = cv.height = size; return cv; };
  const cv = make(), c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, sx, sy, cell, cell, 0, 0, size, size);
  const mc = make().getContext('2d', { willReadFrequently: true });
  mc.imageSmoothingEnabled = false;
  mc.drawImage(mimg, sx, sy, cell, cell, 0, 0, size, size);
  const data = c.getImageData(0, 0, size, size);
  const pattern = h.pattern === 'solid' ? null : patternTile(h.color, h.pattern).getContext('2d').getImageData(0, 0, 12, 12).data;
  recolor(data, mc.getImageData(0, 0, size, size), [null, hexRgb(h.color), hexRgb(h.maneColor), hexRgb(h.jacket), hexRgb(h.band), hexRgb(h.hair)], pattern);
  c.putImageData(data, 0, 0);
  if (spriteCache.size > 220) spriteCache.delete(spriteCache.keys().next().value);
  spriteCache.set(key, cv);
  return cv;
}
const sheetFor = (kind, mane) => [`${kind}_${mane}_hair_band`, `${kind}_natural_hair_band`].find(k => SHEETS[k]);

/* 原点中心(蹄が y=16)に描く。gait は走りの位相 */
function drawSprite(c, h, gait, o = {}) {
  const run = !o.idle && sheetFor('run', h.mane);
  const key = run || sheetFor('idle', h.mane);
  if (!key) return false;
  let frame = 0;
  if (run) frame = Math.floor(Math.abs(gait) / (Math.PI / 2)) % 4;
  else if (o.idle) { const t = (gait / 9) % 5; frame = t > 4 ? 3 : t > 3 ? 2 : Math.floor(t * 3) % 2; }
  else frame = Math.floor(Math.abs(gait) / Math.PI) % 2;
  const size = o.size || 280;
  const img = spriteFrame(h, key, frame, size, !!o.noJockey);
  if (!img) return false;
  c.save();
  if (!run && !o.idle) { // 走りの画像が無い間は、揺らして走っているように見せる
    c.translate(0, -Math.abs(Math.sin(gait)) * 3);
    c.rotate(Math.sin(gait) * 0.07);
  }
  const u = 0.12; // 画像1px = 0.12単位
  c.translate(1 - 285 * u, 16 - 511 * u);
  c.scale(u, u);
  c.drawImage(img, 0, 0, C_SIZE, C_SIZE);
  const acc = ACCS[h.head], pos = ACC_POS[h.head];
  if (acc && pos && acc.complete && acc.naturalWidth) {
    let [x, y, w, deg] = pos[run ? 0 : frame];
    if (run) { x += ACC_RUN_SHIFT[frame][0]; y += ACC_RUN_SHIFT[frame][1]; }
    c.translate(x, y); c.rotate(deg * Math.PI / 180);
    const hh = w * acc.naturalHeight / acc.naturalWidth;
    c.drawImage(acc, -w / 2, -hh / 2, w, hh);
  }
  c.restore();
  return true;
}
const C_SIZE = 560;
/* 落馬した騎手だけを描く(原点=騎手の中心) */
function drawRider(c, h) {
  const key = sheetFor('idle', h.mane);
  const s = SHEETS[key];
  if (!s || !s.img.complete) return false;
  const full = spriteFrame(h, key, 0, 280, false);
  if (!full) return false;
  // 騎手の範囲(560px座標)
  const pts = [[276,84],[360,84],[362,142],[346,172],[355,206],[346,222],[322,218],[312,232],[326,262],[300,268],[292,312],[250,312],[244,262],[232,240],[218,218],[220,170],[246,124],[276,112]];
  c.save(); c.scale(0.12, 0.12); c.translate(-290, -198);
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.clip();
  c.drawImage(full, 0, 0, 560, 560);
  c.restore();
  return true;
}
