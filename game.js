'use strict';
/* =========================================================
   漢気競馬(男気モード)
   app.js の state / compute 等を利用します
   ========================================================= */

/* ---------------- 馬のパーツ ---------------- */
const COLORS = [
  { c: '#a4421c', n: '栗毛' },
  { c: '#e63946', n: 'レッド' }, { c: '#1d7fe0', n: 'ブルー' }, { c: '#2a9d55', n: 'グリーン' }, { c: '#f77f00', n: 'オレンジ' },
  { c: '#7b2cbf', n: 'パープル' }, { c: '#ff5fa2', n: 'ピンク' }, { c: '#8d5524', n: 'ブラウン' }, { c: '#2b2d42', n: 'ブラック' },
  { c: '#f4f4f4', n: 'ホワイト' }, { c: '#ffd60a', n: 'イエロー' }, { c: '#00b4d8', n: 'シアン' }, { c: '#8d99ae', n: 'グレー' },
];
const PATTERNS = [{ v: 'solid', n: '無地' }, { v: 'stripe', n: 'ストライプ' }, { v: 'dots', n: '水玉' }, { v: 'check', n: 'チェック' }, { v: 'star', n: '星' }, { v: 'zigzag', n: 'ギザギザ' }];
/* 画像があるたてがみだけを選べる(assets/horse/idle_<v>_hair_band_sheet.png) */
const MANES = [{ v: 'natural', n: 'ノーマル' }, { v: 'mohawk', n: 'モヒカン' }, { v: 'pompadour', n: 'ヤンキー' }, { v: 'bald', n: 'はげ' }]
  .filter(m => SHEETS[`idle_${m.v}_hair_band`]);
const JACKET_COLORS = [{ c: '#b9a283', n: 'ベージュ' }, { c: '#e63946', n: 'レッド' }, { c: '#1d5fd0', n: 'ブルー' }, { c: '#2a9d55', n: 'グリーン' }, { c: '#7b2cbf', n: 'パープル' }, { c: '#ffc300', n: 'イエロー' }, { c: '#2b2d42', n: 'ブラック' }, { c: '#f4f4f4', n: 'ホワイト' }];
const MANE_COLORS = [
  { c: '#2b2d42', n: 'ブラック' }, { c: '#7a4a1f', n: 'ブラウン' }, { c: '#f2c14e', n: 'ゴールド' }, { c: '#ffffff', n: 'ホワイト' },
  { c: '#ff7eb6', n: 'ピンク' }, { c: '#4cc9f0', n: 'スカイ' }, { c: '#e63946', n: 'レッド' }, { c: '#9b5de5', n: 'パープル' },
];
const HEADS = [{ v: 'none', n: 'なし' }, { v: 'horn', n: 'ユニコーン' }, { v: 'sushi', n: '大トロ' }, { v: 'ricecooker', n: '炊飯器' }, { v: 'kabuto', n: '兜' }];
const HNAMES = ['ハヤテノカゼ', 'ダイスキニンジン', 'オトコギサンダー', 'ゴールデンマーチ', 'ナイトメアラン', 'ウマウマタロウ', 'サクラフブキ', 'ブルーコメット',
  'ワリカンキング', 'ゴチソウサマ', 'カチウマゴウ', 'ニンジンロケット', 'イッキノミ', 'シメノラーメン', 'オゴリマスヨ', 'サイフガピンチ', 'ノミホウダイ', 'カンパイボーイ'];
const swatches = list => list.map(c => ({ v: c.c, n: c.n, sw: c.c }));
const OPTS = [
  { key: 'color', label: '馬の色', list: swatches(COLORS) },
  { key: 'pattern', label: '模様', list: PATTERNS.map(p => ({ ...p, pt: true })) },
  { key: 'mane', label: '髪型', list: MANES },
  { key: 'maneColor', label: '毛の色', list: swatches(MANE_COLORS) },
  { key: 'head', label: 'かぶりもの', list: HEADS },
  { key: 'jacket', label: '服の色', list: swatches(JACKET_COLORS) },
  { key: 'band', label: '鉢巻の色', list: swatches([{ c: '#d62828', n: 'レッド' }, ...MANE_COLORS.filter(c => c.n !== 'レッド')]) },
  { key: 'hair', label: '騎手の髪', list: swatches([{ c: '#2a211d', n: '黒髪' }, ...MANE_COLORS.filter(c => c.n !== 'ブラック')]) },
].filter(o => o.list.length > 1);
const DEFAULT_LOOK = { color: '#a4421c', pattern: 'solid', mane: 'natural', maneColor: '#2b2d42', head: 'none', jacket: '#b9a283', band: '#d62828', hair: '#2a211d' };
const pickR = a => a[Math.floor(Math.random() * a.length)];
const randomLook = () => Object.fromEntries(Object.keys(DEFAULT_LOOK).map(k => {
  const o = OPTS.find(x => x.key === k);
  return [k, o ? pickR(o.list).v : DEFAULT_LOOK[k]];
}));
/* 以前の保存データにある、画像の無い髪型・かぶりものは既定に戻す */
const withDefaults = h => {
  const d = { ...DEFAULT_LOOK, ...h };
  if (!MANES.some(m => m.v === d.mane)) d.mane = 'natural';
  if (!HEADS.some(x => x.v === d.head)) d.head = 'none';
  return d;
};

/* ---------------- 色ユーティリティ・模様 ---------------- */
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function lum(h) { const [r, g, b] = hexRgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }
function shade(h, k) { const [r, g, b] = hexRgb(h); const f = v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k); return `rgb(${f(r)},${f(g)},${f(b)})`; }
const contrast = h => (lum(h) > 0.62 ? '#2b2d42' : '#ffffff');

const tileCache = new Map();
function patternTile(color, pat) {
  const key = color + pat;
  if (tileCache.has(key)) return tileCache.get(key);
  const s = 12, oc = document.createElement('canvas');
  oc.width = oc.height = s;
  const c = oc.getContext('2d');
  c.fillStyle = color; c.fillRect(0, 0, s, s);
  c.fillStyle = c.strokeStyle = contrast(color);
  c.lineCap = 'round';
  switch (pat) {
    case 'stripe': c.lineWidth = 2.6; c.beginPath(); c.moveTo(-3, 3); c.lineTo(3, -3); c.moveTo(-3, 15); c.lineTo(15, -3); c.moveTo(9, 15); c.lineTo(15, 9); c.stroke(); break;
    case 'dots': c.beginPath(); c.arc(3, 3, 1.9, 0, 7); c.moveTo(11, 9); c.arc(9, 9, 1.9, 0, 7); c.fill(); break;
    case 'check': c.globalAlpha = 0.85; c.fillRect(0, 0, 6, 6); c.fillRect(6, 6, 6, 6); break;
    case 'star': c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2 : 4.8, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(6 + r * Math.cos(a), 6.5 + r * Math.sin(a)); } c.closePath(); c.fill(); break;
    case 'zigzag': c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, 4); c.lineTo(3, 1); c.lineTo(6, 4); c.lineTo(9, 1); c.lineTo(12, 4); c.moveTo(0, 10); c.lineTo(3, 7); c.lineTo(6, 10); c.lineTo(9, 7); c.lineTo(12, 10); c.stroke(); break;
    default: break;
  }
  tileCache.set(key, oc);
  return oc;
}
const tileUrlCache = new Map();
const tileUrl = (c, p) => { const k = c + p; if (!tileUrlCache.has(k)) tileUrlCache.set(k, patternTile(c, p).toDataURL()); return tileUrlCache.get(k); };

/* ---------------- 馬の描画(右向き・原点中心) ---------------- */
const INK = '#1f2340';
function drawHorse(c, hh, gait = 0, o = {}) {
  drawSprite(c, withDefaults(hh), gait, o);
}
function horseImage(h, w = 132, ht = 96) {
  const cv = document.createElement('canvas');
  const k = 2;
  cv.width = w * k; cv.height = ht * k;
  const c = cv.getContext('2d');
  c.scale(k, k);
  const u = Math.min(w / 64, ht / 54);
  c.translate(w / 2 - u, ht / 2 + 9.5 * u);
  c.scale(u, u);
  drawHorse(c, h, 0, { idle: true, size: Math.min(560, Math.round(67 * u * k)) });
  return cv.toDataURL();
}

/* ---------------- コース(assets/bg/track.jpg を上から見た絵) ---------------- */
/* 外側ダートの [外ラチx, y, 内ラチx, y](元画像756x1344の座標)。走る向きの順 */
const TRACK_PTS = [
  [650,480,552,480], [642,390,548,390], [625,300,530,320], [590,240,502,285], [540,195,465,260], [460,160,420,245],
  [375,150,372,240], [290,158,325,247], [215,185,275,265], [165,230,240,295], [130,300,222,345], [118,390,215,400],
  [105,500,205,500], [92,650,195,650], [80,800,188,800], [72,925,185,900], [85,1010,195,960], [130,1090,230,1025],
  [210,1160,275,1070], [290,1195,325,1090], [378,1208,378,1098], [470,1195,432,1090], [550,1155,485,1070],
  [625,1085,535,1022], [665,1010,562,965], [680,930,572,905], [675,800,567,800], [664,650,558,650],
];
const IMG_W = 600, IMG_H = Math.round(600 * 1344 / 756);
/* なめらかにつないだ走行ライン。画像中心を原点とし、rot=90°で絵の向きになる座標 */
const PATH = (() => {
  const k = IMG_W / 756, n = TRACK_PTS.length, out = [];
  const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < n; i++) {
    const P = [-1, 0, 1, 2].map(j => TRACK_PTS[(i + j + n) % n]);
    for (let j = 0; j < 8; j++) {
      const v = [0, 1, 2, 3].map(m => spline(P[0][m], P[1][m], P[2][m], P[3][m], j / 8) * k);
      out.push({ ox: v[1] - IMG_H / 2, oy: IMG_W / 2 - v[0], ix: v[3] - IMG_H / 2, iy: IMG_W / 2 - v[2] });
    }
  }
  let len = 0;
  out.forEach((q, i) => {
    q.s = len;
    const r = out[(i + 1) % out.length];
    len += Math.hypot((r.ox + r.ix - q.ox - q.ix) / 2, (r.oy + r.iy - q.oy - q.iy) / 2);
  });
  out.len = len;
  return out;
})();
function geom(portrait) {
  const W = portrait ? IMG_W : IMG_H, H = portrait ? IMG_H : IMG_W;
  return { W, H, cx: W / 2, cy: H / 2, rot: portrait ? Math.PI / 2 : 0, S: 240, Rc: 180, TB: 112, F: 60 };
}
/* 走行ライン上の位置 p(0〜1)の外ラチ・内ラチ */
function rails(p) {
  const s = (p - Math.floor(p)) * PATH.len;
  let lo = 0, hi = PATH.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (PATH[m].s <= s) lo = m; else hi = m - 1; }
  const a = PATH[lo], b = PATH[(lo + 1) % PATH.length];
  const t = (s - a.s) / (((b.s || PATH.len) - a.s) || 1);
  const mix = k => a[k] + (b[k] - a[k]) * t;
  return { ox: mix('ox'), oy: mix('oy'), ix: mix('ix'), iy: mix('iy') };
}
/* p=0(=1)がスタート兼ゴール。d はコース中央からのずれ(+が外側) */
function lanePos(g, p, d) {
  const q = rails(p), u = 0.5 + d / g.TB;
  const f = rails(p + 0.004), b = rails(p - 0.004);
  return { x: q.ix + (q.ox - q.ix) * u, y: q.iy + (q.oy - q.iy) * u, a: Math.atan2(f.oy + f.iy - b.oy - b.iy, f.ox + f.ix - b.ox - b.ix) };
}
const toScreen = (g, x, y) => ({ x: g.cx + x * Math.cos(g.rot) - y * Math.sin(g.rot), y: g.cy + x * Math.sin(g.rot) + y * Math.cos(g.rot) });
/* コース全体を描く(ローカル座標系に変換済みの状態で呼ぶ) */
function drawTrack(c) {
  c.save();
  c.rotate(-Math.PI / 2);
  if (TRACK.complete && TRACK.naturalWidth) c.drawImage(TRACK, -IMG_W / 2, -IMG_H / 2, IMG_W, IMG_H);
  c.restore();
  // ゴール(チェッカー)
  const q = rails(0), n = 12;
  c.lineWidth = 7;
  for (let i = 0; i < n; i++) {
    c.strokeStyle = i % 2 ? INK : '#fff';
    c.beginPath();
    c.moveTo(q.ix + (q.ox - q.ix) * i / n, q.iy + (q.oy - q.iy) * i / n);
    c.lineTo(q.ix + (q.ox - q.ix) * (i + 1) / n, q.iy + (q.oy - q.iy) * (i + 1) / n);
    c.stroke();
  }
}
/* コース上の馬を描く */
function drawHorseOnTrack(c, g, q, h, gait, o = {}) {
  // 馬は常に立った姿で描き、画面上の進行方向で左右だけ反転する
  const sa = q.a + g.rot;
  const cs = Math.cos(sa);
  let face = o.mem ? (o.mem.face || 1) : (cs >= 0 ? 1 : -1);
  if (Math.abs(cs) > 0.25) face = cs > 0 ? 1 : -1;
  if (o.mem) o.mem.face = face;
  c.save();
  c.translate(q.x, q.y);
  c.rotate(-g.rot);
  c.scale(face, 1);
  c.rotate(clamp(Math.sin(sa) * face * 0.22, -0.22, 0.22)); // 坂道っぽく少し傾ける
  if (o.spin) c.rotate(o.spin);
  c.translate(0, -(o.hop || 0));
  const s = o.scale || 1;
  c.scale(s, s);
  if (o.boost) {
    c.strokeStyle = 'rgba(255,170,60,.9)'; c.lineWidth = 2;
    for (let k = 0; k < 3; k++) { const off = (o.t * 90 + k * 13) % 26; c.beginPath(); c.moveTo(-26 - off, -8 + k * 6); c.lineTo(-40 - off, -8 + k * 6); c.stroke(); }
  }
  c.translate(0, -4);
  if (o.wobble) c.rotate(Math.sin(o.t * 30) * 0.12);
  drawHorse(c, h, gait, { noJockey: o.noJockey, idle: o.idle });
  c.restore();
}

/* =========================================================
   ゲーム全体
   ========================================================= */
const game = $('#game'), screenEl = $('#screen'), bgCv = $('#bgCanvas'), dim = $('#gameDim');
let M = null;      // 進行状態
let R = null;      // レース
let BG = null;     // 背景アニメ
$('#otokoBtn').addEventListener('click', openGame);
$('#gameClose').addEventListener('click', closeGame);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !game.hidden) closeGame(); });

function openGame() {
  normalize();
  const racers = state.people.map(p => p.id).slice(0, MAX_RACERS);
  M = { racers, itemIds: state.items.filter(i => amountOf(i) > 0 && !i.done).map(i => i.id), mode: null, pcts: defaultPcts(racers.length), entries: {}, order: [], turn: 0, draft: null, ranking: null };
  game.hidden = false;
  // canvas で使う前に書体を読み込んでおく
  document.fonts?.load('24px "Reggae One"', '漢気競馬残り最後の直線先頭番各馬ゲートインドッ' + state.people.map(p => p.name).join('') + HNAMES.join('')).catch(() => {});
  document.body.style.overflow = 'hidden';
  startBg();
  show('title');
}
function closeGame() {
  stopRace(); stopBg();
  game.hidden = true;
  document.body.style.overflow = '';
  M = null;
}
const mTotal = () => state.items.filter(i => M.itemIds.includes(i.id)).reduce((s, i) => s + amountOf(i), 0);
const mPcts = () => (M.mode === 'full' ? fullPcts(M.racers.length) : M.pcts);
const pctSum = p => Math.round(p.reduce((a, b) => a + (Number(b) || 0), 0) * 1000) / 1000;

function show(stage) {
  M.stage = stage;
  dim.className = 'game-dim' + (stage === 'title' ? ' light' : '') + (stage === 'race' ? ' off' : '');
  if (stage !== 'race') startBg();
  ({ title: renderTitle, mode: renderMode, intro: renderIntro, cust: renderCust, name: renderName, pass: renderPass, race: renderRace, podium: renderPodium, result: renderResultScreen })[stage]();
  screenEl.scrollTop = 0;
}

/* ---------------- 背景(競馬場を走り回るふざけた馬たち) ---------------- */
function startBg() {
  if (BG) return;
  BG = { raf: 0, last: performance.now(), t: 0, horses: [] };
  for (let i = 0; i < 22; i++) {
    BG.horses.push({
      h: randomLook(), p: Math.random(), d: rand(-46, 46), v: rand(0.03, 0.09) * (Math.random() < 0.15 ? -1 : 1),
      s: rand(0.8, 1.7), gait: Math.random() * 6, spin: 0, spinV: 0, hop: 0, hopV: 0,
    });
  }
  resizeBg();
  BG.raf = requestAnimationFrame(bgTick);
}
function stopBg() { if (BG) cancelAnimationFrame(BG.raf); BG = null; }
function resizeBg() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  bgCv.width = Math.round(game.clientWidth * dpr); bgCv.height = Math.round(game.clientHeight * dpr);
}
window.addEventListener('resize', () => { if (BG) resizeBg(); });
function bgTick(ts) {
  if (!BG) return;
  const dt = Math.min(0.05, (ts - BG.last) / 1000); BG.last = ts; BG.t += dt;
  const c = bgCv.getContext('2d'), cw = bgCv.width, ch = bgCv.height;
  const g = geom(ch > cw);
  const k = Math.max(cw / g.W, ch / g.H); // 余白が出ないように画面を覆う
  c.setTransform(k, 0, 0, k, cw / 2 - g.W / 2 * k, ch / 2 - g.H / 2 * k);
  c.save(); c.translate(g.cx, g.cy); c.rotate(g.rot);
  drawTrack(c);
  BG.horses.forEach(o => {
    // ランダムに速度変化・回転・ジャンプ(ふざけた動き)
    if (Math.random() < dt * 0.6) o.v = rand(0.03, 0.11) * Math.sign(o.v || 1);
    if (Math.random() < dt * 0.15) o.spinV = rand(8, 16) * (Math.random() < 0.5 ? -1 : 1);
    if (Math.random() < dt * 0.4 && !o.hop) o.hopV = rand(60, 110);
    o.p += o.v * dt;
    o.gait += dt * 16 * o.s;
    if (o.spinV) { o.spin += o.spinV * dt; if (Math.abs(o.spin) > Math.PI * 2) { o.spin = 0; o.spinV = 0; } }
    if (o.hopV || o.hop > 0) { o.hop += o.hopV * dt; o.hopV -= 400 * dt; if (o.hop <= 0) { o.hop = 0; o.hopV = 0; } }
    const q = lanePos(g, o.p, o.d);
    if (o.v < 0) q.a += Math.PI;
    drawHorseOnTrack(c, g, q, o.h, o.gait, { scale: o.s, spin: o.spin, hop: o.hop, mem: o });
  });
  c.restore();
  drawCustPreview(dt);
  BG.raf = requestAnimationFrame(bgTick);
}

/* ---------------- 1. タイトル ---------------- */
function renderTitle() {
  const flames = Array.from({ length: 34 }, () => {
    const s = rand(30, 90);
    return `<i style="left:${rand(0, 96)}%;--s:${s}px;--d:${rand(0.9, 1.8).toFixed(2)}s;--dl:${rand(0, 1.6).toFixed(2)}s;--h:${rand(60, 160).toFixed(0)}px;--x:${rand(-20, 20).toFixed(0)}px"></i>`;
  }).join('');
  screenEl.innerHTML = `
    <div class="title-wrap" data-act="toMode">
      <div class="flames">${flames}</div>
      <h1 class="fire-title">漢気競馬</h1>
      <p class="title-sub outline">〜 払うのは誰だ!? 1周勝負 〜</p>
      <p class="title-quote">財布の覚悟はいいか</p>
      <div class="tap outline">▶ TAP TO START</div>
    </div>`;
}

/* ---------------- 2. モード選択 ---------------- */
function renderMode() {
  const items = state.items.filter(i => amountOf(i) > 0 && !i.done);
  const n = M.racers.length;
  const total = mTotal();
  screenEl.innerHTML = `
    <div class="panel">
      <div class="g-label">今回のお会計</div>
      <div class="g-total">${yen(total)}</div>
      <div class="mode-cards">
        <button type="button" class="mcard full ${M.mode === 'full' ? 'on' : ''}" data-mode="full"><span class="em">💀</span><b>完全な漢</b><small>ビリが全額!</small></button>
        <button type="button" class="mcard tier ${M.mode === 'tier' ? 'on' : ''}" data-mode="tier"><span class="em">🔥</span><b>ちょっと漢</b><small>順位で割合が変わる</small></button>
      </div>
      <div class="mode-detail">${modeDetail(n, total)}</div>
      <details class="g-set"><summary>出走メンバー・対象のお会計を変える</summary>
        <div class="g-sec-t">出走メンバー(2〜${MAX_RACERS}人)</div>
        <div class="g-chips">${state.people.map(p => `<label><input type="checkbox" data-racer="${p.id}" ${M.racers.includes(p.id) ? 'checked' : ''}>${esc(p.name || '名無し')}</label>`).join('')}</div>
        <div class="g-sec-t">対象のお会計</div>
        <div class="g-chips">${items.map(i => `<label><input type="checkbox" data-item="${i.id}" ${M.itemIds.includes(i.id) ? 'checked' : ''}>${esc(i.name || '支払い')} ${yen(amountOf(i))}</label>`).join('')}</div>
      </details>
      <p class="g-err" id="modeErr" style="color:#e8231a;text-shadow:none"></p>
      <div class="g-row" style="margin-top:6px"><button type="button" class="g-btn" id="modeOk" data-act="toIntro">これで勝負!</button></div>
    </div>`;
  updateModeCheck();
}
function modeDetail(n, total) {
  if (M.mode === 'full') return `<div class="full-msg">ビリの1人が <b>${yen(total)}</b> を全額負担!<br><small>ほかの人は0円</small></div>`;
  if (M.mode !== 'tier') return '<div class="full-msg" style="background:#f3f3f8">↑ モードを選んでください</div>';
  const amts = otokoAmounts(total, M.pcts);
  return `<table class="ptable"><tbody>${M.pcts.map((p, i) => `
      <tr><td>${i + 1}着${i === n - 1 ? ' 💀' : ''}</td>
      <td><span class="stepper"><button type="button" data-pstep="${i}" data-d="-5">−</button><input type="number" inputmode="decimal" class="pct" data-i="${i}" value="${p}" min="0" max="100" step="1"><button type="button" data-pstep="${i}" data-d="5">＋</button></span> %</td>
      <td data-amt="${i}">${yen(amts[i])}</td></tr>`).join('')}</tbody></table>
    <div class="psum" id="psum"></div>
    <div style="text-align:center;margin-top:6px"><button type="button" class="g-btn sub" data-act="defpct" style="padding:6px 14px;font-size:.8rem">おすすめの割合</button></div>`;
}
function updateModeCheck() {
  const total = mTotal();
  if (M.mode === 'tier') {
    const amts = otokoAmounts(total, M.pcts);
    M.pcts.forEach((_, i) => { const el = $(`[data-amt="${i}"]`, screenEl); if (el) el.textContent = yen(amts[i]); });
    const s = pctSum(M.pcts), ps = $('#psum');
    if (ps) { ps.textContent = `合計 ${s}% ・ ${yen(amts.reduce((a, b) => a + b, 0))}`; ps.className = 'psum ' + (s === 100 ? 'ok' : 'ng'); }
  }
  let err = '';
  if (M.racers.length < 2) err = '出走メンバーを2人以上にしてください';
  else if (total <= 0) err = '対象のお会計がありません(先に支払いを入力)';
  else if (!M.mode) err = '';
  else if (M.mode === 'tier' && M.pcts.some(p => Number(p) < 0)) err = 'マイナスは設定できません';
  else if (M.mode === 'tier' && pctSum(M.pcts) !== 100) err = `割合の合計を100%にしてください(いま${pctSum(M.pcts)}%)`;
  $('#modeErr').textContent = err;
  $('#modeOk').disabled = !!err || !M.mode;
}

/* ---------------- 3. カスタマイズ ---------------- */
const comboKey = h => h.color + '|' + h.pattern;
function takenBy(exceptPid) {
  const combos = new Set(), names = new Set();
  Object.entries(M.entries).forEach(([pid, h]) => { if (pid !== exceptPid) { combos.add(comboKey(h)); names.add(normName(h.name)); } });
  return { combos, names };
}
function freeCombos(pid) {
  const { combos } = takenBy(pid);
  const free = [];
  COLORS.forEach(c => PATTERNS.forEach(p => { if (!combos.has(c.c + '|' + p.v)) free.push([c.c, p.v]); }));
  return free;
}
function makeDraft(pid, forceRandom) {
  const { combos, names } = takenBy(pid);
  const saved = !forceRandom && (M.entries[pid] || state.horses[pid]);
  const d = saved ? withDefaults(saved) : { name: '', ...DEFAULT_LOOK };
  if (combos.has(comboKey(d))) {
    const used = new Set(Object.values(M.entries).map(h => h.color));
    const free = freeCombos(pid);
    const fresh = free.filter(([c]) => !used.has(c));
    const pick = pickR(fresh.length ? fresh : free);
    d.color = pick[0]; d.pattern = pick[1];
  }
  if (!d.name || names.has(normName(d.name))) d.name = pickR(HNAMES.filter(n => !names.has(normName(n)))) || '';
  return d;
}
function startCustom() {
  M.order = [...M.racers];
  M.entries = {};
  M.turn = 0;
  M.draft = makeDraft(M.order[0]);
  show('intro');
}
/* カスタムを飛ばす: 残りの人は前回の馬、なければおまかせで決めてレースへ */
const SKIP_BTN = label => `<div class="g-row" style="margin-top:12px"><button type="button" class="g-btn sub" data-act="skipCust">${label}</button></div>`;
function skipCustom() {
  for (; M.turn < M.order.length; M.turn++) {
    const pid = M.order[M.turn];
    const d = makeDraft(pid);
    if (!M.entries[pid] && !state.horses[pid]) { // 初めての人は見た目をランダムに
      const free = freeCombos(pid), used = new Set(Object.values(M.entries).map(h => h.color));
      const fresh = free.filter(([c]) => !used.has(c));
      const [color, pattern] = pickR(fresh.length ? fresh : free);
      Object.assign(d, randomLook(), { color, pattern });
    }
    M.entries[pid] = d;
  }
  M.gates = shuffle(M.order);
  show('race');
}
function renderIntro() {
  const pid = M.order[M.turn];
  screenEl.innerHTML = `
    <div class="big-msg">
      <span class="em">🎨🐎</span>
      <h2 class="outline">自分の馬を<br>カスタムしよう!</h2>
      <p class="outline">トップバッターは…</p>
      <div class="who">${esc(personName(pid))} さん</div>
      <div class="g-row"><button type="button" class="g-btn" data-act="toCust">スタート!</button></div>
      ${SKIP_BTN('⏩ 馬カスタムをスキップ')}
    </div>`;
}
function renderCust() {
  const pid = M.order[M.turn];
  const d = M.draft;
  const { combos } = takenBy(pid);
  screenEl.innerHTML = `
    <div class="cust">
      <div class="cust-head outline">${esc(personName(pid))} さんの馬 <span class="n">${M.turn + 1} / ${M.order.length}</span></div>
      <div class="stage"><canvas id="custPrev" width="520" height="380"></canvas></div>
      <div class="opts">${OPTS.map(o => {
        const idx = o.list.findIndex(x => x.v === d[o.key]);
        const it = o.list[idx] || o.list[0];
        const taken = (o.key === 'pattern' || o.key === 'color') && combos.has(comboKey(d));
        return `<div class="opt">
          <span class="opt-l">${o.label}</span>
          <button type="button" class="arr" data-opt="${o.key}" data-dir="-1" aria-label="前へ">◀</button>
          <div><div class="opt-v">${it.sw ? `<span class="sw" style="background:${it.sw}"></span>` : ''}${it.pt ? `<span class="pt" style="background-image:url(${tileUrl(d.color, it.v)})"></span>` : ''}${esc(it.n)}${taken ? ' ⚠' : ''}</div>
            <div class="dots">${o.list.map((_, i) => `<i class="${i === idx ? 'on' : ''}"></i>`).join('')}</div></div>
          <button type="button" class="arr" data-opt="${o.key}" data-dir="1" aria-label="次へ">▶</button>
        </div>`;
      }).join('')}</div>
      <div class="g-row cust-btns">
        <button type="button" class="g-btn sub" data-act="randomLook">🎲 おまかせ</button>
        <button type="button" class="g-btn sub" data-act="skipCust">⏩ スキップ</button>
        <button type="button" class="g-btn" data-act="toName">決定 ▶</button>
      </div>
    </div>`;
}
let custT = 0;
function drawCustPreview(dt) {
  const cv = document.getElementById('custPrev') || document.getElementById('namePrev');
  if (!cv || !M?.draft) return;
  custT += dt;
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  const k = Math.min(cv.width / 70, cv.height / 58);
  c.translate(cv.width / 2 - 2.5 * k, cv.height / 2 + 6.5 * k + Math.sin(custT * 3) * 4);
  c.scale(k, k);
  drawHorse(c, M.draft, custT * 9, { idle: true, size: 560 });
}
/* ◀▶ で選択肢を切り替え(色×模様が他の人と被る組み合わせは飛ばす) */
function cycleOpt(key, dir) {
  const pid = M.order[M.turn];
  const { combos } = takenBy(pid);
  const o = OPTS.find(x => x.key === key);
  let idx = o.list.findIndex(x => x.v === M.draft[key]);
  for (let tries = 0; tries < o.list.length; tries++) {
    idx = (idx + dir + o.list.length) % o.list.length;
    const next = { ...M.draft, [key]: o.list[idx].v };
    if (key === 'pattern' && combos.has(comboKey(next))) continue;
    M.draft[key] = o.list[idx].v;
    if (key === 'color' && combos.has(comboKey(M.draft))) {
      const free = PATTERNS.find(p => !combos.has(M.draft.color + '|' + p.v));
      if (!free) continue;
      M.draft.pattern = free.v;
    }
    break;
  }
  renderCust();
}
function renderName() {
  screenEl.innerHTML = `
    <div class="panel name-panel">
      <h2>🏷️ 馬の名前をつけよう!</h2>
      <div class="stage" style="height:160px"><canvas id="namePrev" width="520" height="380"></canvas></div>
      <input id="hName" class="name-in" maxlength="10" value="${esc(M.draft.name)}" placeholder="例: オトコギサンダー" autocomplete="off" enterkeyhint="done">
      <p class="g-err" id="hErr" style="color:#e8231a;text-shadow:none"></p>
      <div class="g-row" style="margin-top:4px">
        <button type="button" class="g-btn sub" data-act="backCust">◀ 見た目</button>
        <button type="button" class="g-btn sub" data-act="randName">🎲</button>
        <button type="button" class="g-btn" id="hOk" data-act="confirmHorse">決定!</button>
      </div>
    </div>`;
  validateName();
}
function validateName() {
  const pid = M.order[M.turn];
  const { combos, names } = takenBy(pid);
  const d = M.draft;
  let err = '';
  if (!d.name.trim()) err = '名前を入力してください';
  else if (names.has(normName(d.name))) err = 'その名前はほかの馬が使っています';
  else if (combos.has(comboKey(d))) err = 'その色と模様の組み合わせは使用中です(見た目を変えてください)';
  const e = $('#hErr'); if (e) e.textContent = err;
  const b = $('#hOk'); if (b) b.disabled = !!err;
  return !err;
}
function confirmHorse() {
  if (!validateName()) return;
  const pid = M.order[M.turn];
  M.entries[pid] = { ...M.draft, name: M.draft.name.trim() };
  state.horses[pid] = { ...M.entries[pid] };
  save();
  M.turn++;
  if (M.turn >= M.order.length) { M.gates = shuffle(M.order); show('race'); return; }
  M.draft = makeDraft(M.order[M.turn]);
  show('pass');
}
function renderPass() {
  const prev = M.order[M.turn - 1], next = M.order[M.turn];
  screenEl.innerHTML = `
    <div class="big-msg">
      <p class="outline">${esc(personName(prev))} さんの馬「${esc(M.entries[prev].name)}」登録完了!</p>
      <span class="phone">📱</span>
      <h2 class="outline">次の人に渡して!</h2>
      <div class="who">${esc(personName(next))} さん</div>
      <p class="outline" style="margin-top:10px;font-size:.9rem">受け取ったらOKを押してね</p>
      <div class="g-row"><button type="button" class="g-btn" data-act="toCust">OK!</button></div>
      ${SKIP_BTN('⏩ 残りは全部おまかせ')}
    </div>`;
}

/* ---------------- 4. レース ---------------- */
const BASE = 0.024;             // 1周 ≒ 30秒(1着のゴールタイム。ブースト類込み)
const ENTRY_T = 2.6;            // ゲートへ入る演出の長さ
let RG = null;                  // レースのコース形状

function renderRace() {
  stopBg();
  screenEl.innerHTML = `
    <div class="race-screen">
      <div class="race-top"><span class="ttl">漢気競馬</span><span class="lap">1周勝負</span><button type="button" class="mute" aria-label="音の切り替え">${SFX.muted ? '🔇' : '🔊'}</button><button type="button" class="skip" data-act="skip">⏩ 結果へ</button></div>
      <div class="race-area" id="raceArea"><div class="race-box" id="raceBox"><canvas id="raceCanvas"></canvas>
        <div class="flash" id="flash"></div><div class="banner" id="banner"></div><div class="cutin" id="cutin"></div></div></div>
      <ol id="standings"></ol>
    </div>`;
  const area = $('#raceArea');
  const aw = area.clientWidth, ah = area.clientHeight;
  RG = geom(ah > aw);
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cv = $('#raceCanvas');
  cv.style.width = aw + 'px'; cv.style.height = ah + 'px';
  cv.width = Math.round(aw * dpr); cv.height = Math.round(ah * dpr);
  // スマホ(縦画面)は上1/4が中継画面、下3/4がサーキット。それ以外は全面サーキットの中央に中継画面
  const split = ah > aw && aw <= 600;
  const raceTop = $('.race-top');
  const inset = split ? Math.max(0, (parseFloat(getComputedStyle(raceTop).top) || 8) - 8) : 0; // ノッチの分
  const tvW = split ? aw : Math.floor(Math.min(aw * 0.96, ah * 0.62 * TV_W / TV_H));
  const tvH = split ? Math.round(ah / 4) : Math.round(tvW * TV_H / TV_W);
  const mapH = split ? ah - inset - tvH : ah;
  if (split) raceTop.style.top = `${inset + tvH + 8}px`; // 見出しは中継画面の下へ
  // サーキットは表示する範囲を覆う倍率
  const cover = Math.max(aw / RG.W, mapH / RG.H);
  const layer = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }).getContext('2d');
  const n = M.gates.length;
  const inner = -RG.TB / 2 + 14, outer = RG.TB / 2 - 14;
  R = {
    ctx: cv.getContext('2d'),
    mapCtx: layer(RG.W * cover * dpr, RG.H * cover * dpr), mk: cover * dpr,
    tvCtx: layer(tvW * dpr, tvH * dpr), tk: tvW * dpr / TV_W, tvH: split ? TV_W * tvH / tvW : TV_H,
    split, tvTop: Math.round(inset * dpr), t: 0, pt: 0, phase: 'entry', cd: 0, cdShown: null, last: performance.now(),
    done: false, finished: [], popups: [], leader: null, lastBig: -99, slowT: 0, gateT: 0,
    ev1: rand(9, 13), ev2: rand(17, 21), ev1Done: false, ev2Done: false, raf: 0, timers: [], silent: false, endTimer: null,
    // アイテム関連
    // アイテムボックスはコース幅いっぱいに5個並ぶ(取られた箱だけ一定時間消える)
    boxes: [0.2, 0.45, 0.68].map(pos => ({ pos: pos + rand(-0.03, 0.03), slots: [0, 1, 2, 3, 4].map(k => ({ d: inner + (outer - inner) * k / 4, t: -9 })) })),
    panels: [rand(0.3, 0.4), rand(0.55, 0.62), rand(0.78, 0.86)].map(pos => ({ pos })),
    // 障害物・にんじんはコース上の決まった位置に置く(その位置を通った馬だけが当たる)
    fences: Array.from({ length: Math.ceil(n * 0.7) + 1 }, () => ({ pos: rand(0.12, 0.88), d: rand(inner, outer), hit: {} })),
    carrots: Array.from({ length: Math.ceil(n * 0.5) + 1 }, () => ({ pos: rand(0.15, 0.9), d: rand(inner, outer), done: false })),
    bananas: [], throws: [], shells: [], fx: [], blueAt: rand(0.62, 0.88), blueDone: false,
    // ゴール前のロケット:先頭がこの位置まで来たら下位の馬の前に出現
    rocketAt: [rand(0.68, 0.76), rand(0.8, 0.88)], rockets: [],
    L: 2 * RG.S + 2 * Math.PI * RG.Rc, IN: inner, OUT: outer,
    lanes: M.gates.map((pid, i) => {
      const h = M.entries[pid];
      return {
        idx: i, no: i + 1, pid, name: personName(pid), horse: h, img: horseImage(h, 150, 110),
        d: n === 1 ? 0 : inner + (outer - inner) * i / (n - 1),
        p: -0.11 - i * 0.012, p0: -0.11 - i * 0.012, mul: 1, tgt: 1, next: 0, fall: 0, fallType: '', slow: 0, boost: 0, boostMul: 1, rb: rand(0, 1),
        jump: 0, rank: null, finT: null, wasLast: false, gait: Math.random() * 6, item: null, itemT: 0, star: 0, slip: 0,
        rocket: 0, dTgt: 0, dv: 0, steerT: rand(0.3, 1.2), squeeze: 0,
      };
    }),
  };
  R.lanes.forEach(l => { l.dTgt = l.d; });
  R.rig = { win: R.lanes.find(l => l.pid === RIG.win), lose: R.lanes.find(l => l.pid === RIG.lose) };
  M.rigged = !!(R.rig.win || R.rig.lose);
  R.raf = requestAnimationFrame(raceLoop);
}
function stopRace() {
  if (!R) return;
  cancelAnimationFrame(R.raf);
  R.timers.forEach(clearTimeout);
  R = null;
}
function showBanner(text, cls, ms) {
  if (!R || R.silent) return;
  const b = $('#banner'); if (!b) return;
  b.className = 'banner'; void b.offsetWidth;
  b.textContent = text;
  b.style.animationDuration = ms ? ms + 'ms' : '';
  b.className = 'banner show ' + (cls || '');
}
function cutin(l, main, sub, cls, slow) {
  if (!R || R.silent) return;
  const el = $('#cutin'); if (!el) return;
  el.className = 'cutin'; void el.offsetWidth;
  el.innerHTML = `<div class="band"><img src="${l.img}" alt=""><div class="ci-t"><span class="ci-sub">${esc(sub)}</span><span class="ci-main">${esc(main)}</span></div></div>`;
  el.className = 'cutin show ' + cls;
  SFX.whoosh(cls.startsWith('t-') ? cls.slice(2) : '');
  R.lastBig = R.t;
  if (slow) R.slowT = 1.1;
}
function flash(color) {
  if (!R || R.silent) return;
  const f = $('#flash'); if (!f) return;
  f.style.background = color; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}
function popup(l, text, color = '#fff') { if (R && !R.silent) R.popups.push({ l, text, color, t0: R.t }); }
const label = l => `${l.horse.name}(${l.name})`;

function ordered() {
  return [...R.lanes].sort((a, b) => {
    if (a.rank && b.rank) return a.rank - b.rank;
    if (a.rank) return -1;
    if (b.rank) return 1;
    return b.p - a.p;
  });
}

/* ---- アイテム ---- */
const ITEMS = {
  red: { e: '🔴', n: '赤甲羅' }, banana: { e: '🍌', n: 'バナナの皮' }, dash: { e: '⚡', n: 'ダッシュ' },
  gold: { e: '🥕', n: '金のにんじん' }, star: { e: '⭐', n: 'スター' },
};
/* 順位が低いほど強いアイテムが出やすい(r: 0=先頭〜1=最後尾) */
function pickItem(r) {
  const w = { banana: 0.1 + 0.45 * (1 - r), red: 0.25 + 0.2 * r, dash: 0.3, gold: 0.05 + 0.25 * r, star: 0.02 + 0.2 * r };
  let x = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const [k, v] of Object.entries(w)) { x -= v; if (x <= 0) return k; }
  return 'dash';
}
function boost(l, sec, mul) { if (l.boost > 0 && l.boostMul > mul) { l.boost = Math.max(l.boost, sec); return; } l.boost = sec; l.boostMul = mul; }
function fx(kind, p, d) { if (!R.silent) R.fx.push({ kind, p, d, t0: R.t }); }
/* 攻撃を受ける(スター中は無効) */
function hit(l, kind, sec, text) {
  if (l.rank || l === R.rig.win) return;
  if (l.star > 0) { popup(l, '⭐ガード!', '#fff59d'); return; }
  l.fall = Math.max(l.fall, sec); l.fallType = kind; l.boost = 0; l.jump = 0;
  popup(l, text, '#ff8a80');
}
/* バナナを対抗馬(すぐ前の馬。自分が先頭なら2番手)の目の前に投げる */
function throwBanana(l, ord) {
  const rivals = ord.filter(o => !o.rank && o !== l);
  if (!rivals.length) return;
  const ahead = rivals.filter(o => o.p > l.p).sort((a, b) => a.p - b.p)[0];
  const target = ahead || rivals[0];
  R.throws.push({ from: l, target, p0: l.p, d0: l.d, t0: R.t, dur: 0.75 });
  popup(l, `🍌${target.name}の前へポイッ!`, '#fff59d');
}
function useItem(l, ord) {
  const it = l.item; l.item = null;
  switch (it) {
    case 'dash': boost(l, 1.5, 1.85); popup(l, '⚡ダッシュ!', '#fff176'); fx('spark', l.p, l.d); break;
    case 'gold': boost(l, 3.2, 1.9); popup(l, '✨金のにんじん!!', '#ffd54f'); fx('spark', l.p, l.d); break;
    case 'star':
      l.star = 4.5; popup(l, '⭐スター!!', '#fff59d');
      if (R.t - R.lastBig > 2.5) cutin(l, 'スター!!', `無敵モード ${label(l)}`, 'star');
      break;
    case 'banana': throwBanana(l, ord); break;
    case 'red': {
      const ahead = ord.filter(o => !o.rank && o.p > l.p).sort((a, b) => a.p - b.p)[0];
      if (!ahead) { throwBanana(l, ord); break; } // 先頭で撃つ相手がいない時はバナナを投げる
      R.shells.push({ kind: 'red', p: l.p, d: l.d, from: l, target: ahead, t0: R.t });
      popup(l, '🔴赤甲羅!', '#ff8a80'); break;
    }
    default: break;
  }
}

/* 横方向の動き:インコースを狙ったり、前が詰まると外から抜きに行ったり。
   ただし他の馬とは完全に重ならないように押し広げる */
const GAP_S = 36, GAP_D = 18; // 前後・左右の最低間隔(コース座標)
function steer(dt) {
  const run = R.lanes.filter(l => !l.rank);
  const IN = R.IN, OUT = R.OUT, L = R.L;
  for (const l of run) {
    if (l.fall > 0) { l.dTgt = l.d; continue; }
    if (R.t >= l.steerT) { // 進路を選び直す
      l.steerT = R.t + rand(0.7, 1.8);
      const r = Math.random();
      const band = Math.min(OUT - IN, 20 + run.length * 4); // 頭数が多いほどインの取り合いは広めに
      l.dTgt = r < 0.6 ? rand(IN, IN + band) : r < 0.85 ? rand(IN, OUT) : rand(OUT - 24, OUT);
    }
    // すぐ前に馬がいたら、空いている側へ並びかける
    const blk = run.find(o => o !== l && (o.p - l.p) * L > 0 && (o.p - l.p) * L < 60 && Math.abs(o.d - l.d) < GAP_D + 2);
    if (blk) {
      const sides = [blk.d - GAP_D - 6, blk.d + GAP_D + 6].filter(d => d >= IN && d <= OUT);
      if (sides.length) l.dTgt = sides.reduce((a, b) => Math.abs(a - l.d) <= Math.abs(b - l.d) ? a : b);
    }
    l.dv += (clamp((l.dTgt - l.d) * 2.5, -40, 40) - l.dv) * Math.min(1, dt * 5);
    l.d = clamp(l.d + l.dv * dt, IN, OUT);
  }
  // 重なり防止(楕円の範囲内に入った2頭を左右に押し広げる)
  run.forEach(l => { l.squeeze = 0; });
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < run.length; i++) for (let j = i + 1; j < run.length; j++) {
      const a = run[i], b = run[j];
      const ds = (b.p - a.p) * L, dd = b.d - a.d;
      if ((ds / GAP_S) ** 2 + (dd / GAP_D) ** 2 >= 1) continue;
      const need = GAP_D * Math.sqrt(Math.max(0, 1 - (ds / GAP_S) ** 2));
      const sg = dd !== 0 ? Math.sign(dd) : (a.idx < b.idx ? 1 : -1);
      const push = Math.min((need - Math.abs(dd)) / 2, 150 * dt);
      a.d = clamp(a.d - sg * push, IN, OUT); b.d = clamp(b.d + sg * push, IN, OUT);
      if (it === 2) {
        const dd2 = Math.abs(b.d - a.d);
        if (dd2 >= GAP_D) continue;
        // 横に押し広げきれない時は後ろの馬が下がって譲る
        const [fr, bk] = ds >= 0 ? [b, a] : [a, b];
        const needS = GAP_S * Math.sqrt(1 - (dd2 / GAP_D) ** 2) / L;
        const def = bk.p - (fr.p - needS);
        if (def > 0) { bk.p -= Math.min(def, BASE * 1.2 * dt); bk.squeeze = 1; }
      }
    }
  }
}

function step(dt) {
  const t0 = R.t;
  R.t += dt;
  const lanes = R.lanes, n = lanes.length;
  const running0 = lanes.filter(l => !l.rank);
  const leaderP = Math.max(...lanes.map(l => Math.min(1, l.p)));
  const avgP = running0.reduce((s, l) => s + l.p, 0) / Math.max(1, running0.length);
  const anyFin = R.finished.length > 0;
  const crossed = [];
  const ord0 = ordered();

  for (const l of lanes) {
    l.gait += dt * (l.fall > 0 ? 3 : 14 * (0.6 + l.mul * 0.5));
    if (l.rank) { if (l.p < 1.06) l.p += BASE * 0.5 * dt; continue; }
    // 速度はランダムに変化
    if (R.t >= l.next) { l.tgt = rand(0.55, 1.6); l.next = R.t + rand(0.3, 0.9); }
    l.mul += (l.tgt - l.mul) * Math.min(1, dt * 6);
    let v = BASE * l.mul;
    // 差が開きすぎないように:後方は加速、前に出すぎた馬は減速
    v *= 1 + clamp((leaderP - l.p) * 1.5, 0, 0.35) - clamp((l.p - avgP) * 1.0, 0, 0.2);
    // 急ブースト(ランダム)
    l.rb -= dt;
    if (l.rb <= 0) {
      l.rb = 1;
      const r = Math.random();
      if (l.fall <= 0 && l.boost <= 0) {
        if (r < 0.045) { boost(l, 1.4, 1.8); popup(l, '⚡急加速!!', '#fff176'); }
        else if (r < 0.06) { boost(l, 2.2, 2.0); popup(l, '🚀ジェット噴射!!', '#80d8ff'); fx('spark', l.p, l.d); }
      }
    }
    if (l.boost > 0) { v *= l.boostMul; l.boost -= dt; }
    if (l.star > 0) { v *= 1.5; l.star -= dt; }
    if (l.fall > 0) {
      // 青甲羅は「吹っ飛んでよろける」程度(完全には止まらない)
      const flying = isAir(l);
      v = l.fallType === 'spin' ? v * 0.15 : l.fallType === 'boom' ? v * 0.35 : l.fallType === 'tornado' ? v * 0.35 : l.fallType === 'homerun' ? v * 0.5 : 0; l.fall -= dt;
      if (l.fall <= 0) {
        if (flying) land(l); else if (l.fallType !== 'boom') l.slow = 1.4;
        popup(l, l.fallType === 'jockey' ? '再騎乗!' : '復活!', '#b3e5fc'); l.fallType = '';
      }
    } else if (l.slow > 0) { v *= 0.6; l.slow -= dt; }
    if (l.rocket > 0) { v *= 2.3; l.rocket -= dt; }
    if (l.rage > 0) v *= 1.6;
    if (anyFin) v *= 1.3;
    if (l.jump > 0) l.jump -= dt;
    // インコースはほんの少し有利、横の馬とぶつかりそうな時は少し減速
    v *= 1.03 - 0.05 * (l.d - R.IN) / (R.OUT - R.IN);
    if (l.squeeze > 0) v *= 0.75;

    let np = l.p + v * dt;
    for (const rk of R.rockets) { // ロケット
      if (rk.dead || Math.abs(l.d - rk.d) > 22 || l.p >= rk.p || np < rk.p) continue;
      rk.dead = true;
      l.rocket = 2.0; l.fall = 0; l.fallType = ''; l.slow = 0;
      popup(l, '🚀ロケット発射!!', '#ffab40'); fx('spark', l.p, l.d);
      if (R.t - R.lastBig > 1.5) cutin(l, 'ロケット!!', `${label(l)} がぶっ飛ぶ!`, 'chance');
    }
    for (const f of R.fences) { // 障害物
      if (isAir(l) || f.hit[l.idx] || Math.abs(l.d - f.d) > 15 || l.p >= f.pos || np < f.pos) continue;
      f.hit[l.idx] = true;
      const r = Math.random();
      if (l.star > 0 || l.rocket > 0 || r >= 0.3) { l.jump = 0.45; popup(l, 'ジャンプ!', '#fff59d'); continue; }
      np = f.pos; l.boost = 0;
      if (r < 0.12) {   // 落馬
        l.fall = 2.2; l.fallType = 'jockey';
        popup(l, '落馬💥', '#ff8a80');
        if (R.t - R.lastBig > 2.5) cutin(l, '落馬!!', label(l), 'fall');
      } else {           // 障害物に引っかかる
        l.fall = 1.1; l.fallType = 'snag';
        popup(l, '引っかかった!💦', '#ffcdd2');
      }
    }
    for (const c of R.carrots) { // にんじん
      if (c.done || Math.abs(l.d - c.d) > 16 || l.p >= c.pos || np < c.pos || l.fall > 0) continue;
      c.done = true; boost(l, 1.9, 1.7);
      popup(l, '🥕にんじんダッシュ!', '#ffcc80');
    }
    for (const b of R.boxes) {   // アイテムボックス(一番近い箱を取る)
      if (l.p >= b.pos || np < b.pos || l.item) continue;
      const s = b.slots.reduce((a, x) => Math.abs(x.d - l.d) < Math.abs(a.d - l.d) ? x : a);
      if (R.t - s.t < 2.5) continue;
      s.t = R.t;
      const r = ord0.indexOf(l) / Math.max(1, n - 1);
      l.item = pickItem(r); l.itemT = rand(0.6, 2.2);
      popup(l, `❓→${ITEMS[l.item].e}${ITEMS[l.item].n}`, '#e1bee7');
    }
    for (const pn of R.panels) { // ダッシュパネル
      if (l.p >= pn.pos || np < pn.pos || l.fall > 0) continue;
      boost(l, 1.1, 1.75); popup(l, '≫ダッシュパネル!', '#ffe082');
    }
    for (const b of R.bananas) { // バナナ
      if (isAir(l) || b.dead || (b.owner === l && R.t - b.t < 1) || Math.abs(l.d - b.d) > 16 || l.p >= b.p || np < b.p) continue;
      b.dead = true;
      if (l.star > 0) { popup(l, '⭐バナナ粉砕!', '#fff59d'); continue; }
      hit(l, 'spin', 1.0, '🍌ツルッ!!'); np = Math.min(np, b.p + 0.002);
    }
    // スリップストリーム(すぐ前の馬の後ろに付くと加速)
    if (l.fall <= 0 && l.boost <= 0) {
      const near = lanes.some(o => o !== l && !o.rank && o.p - l.p > 0.004 && o.p - l.p < 0.02 && Math.abs(o.d - l.d) < 22);
      l.slip = near ? l.slip + dt : Math.max(0, l.slip - dt);
      if (l.slip > 1.3) { l.slip = -2; boost(l, 1.2, 1.6); popup(l, '🌀スリップストリーム!', '#b2ebf2'); }
    }
    // アイテムを使う
    if (l.item && l.fall <= 0 && (l.itemT -= dt) <= 0) useItem(l, ord0);
    np = rigMove(l, np, dt);
    if (np >= 1) crossed.push({ l, at: t0 + (np > l.p ? (1 - l.p) / (np - l.p) : 1) * dt });
    l.p = np;
  }
  R.bananas = R.bananas.filter(b => !b.dead && b.p > -0.5);
  R.rockets = R.rockets.filter(r => !r.dead);
  steer(dt);
  stepEvents(dt, leaderP);
  stepHype(leaderP);

  // 甲羅の移動・命中
  for (const s of R.shells) {
    const tg = s.target;
    if (tg.rank || R.t - s.t0 > 6) { s.dead = true; continue; }
    if (s.kind === 'red') {
      s.p += BASE * 3.4 * dt;
      s.d += (tg.d - s.d) * Math.min(1, dt * 4);
      if (s.p >= tg.p - 0.002) { s.dead = true; hit(tg, 'spin', 1.3, '🔴赤甲羅ヒット!'); fx('boom', tg.p, tg.d); }
    } else { // 青甲羅:先頭めがけて一直線
      s.p += Math.max(BASE * 5, (tg.p - s.p) * 1.6) * dt;
      s.d += (tg.d - s.d) * Math.min(1, dt * 3);
      if (s.p >= tg.p - 0.001) {
        s.dead = true; hit(tg, 'boom', 0.9, '💥ドカーン!!');
        fx('bigboom', tg.p, tg.d); flash('#ffffff');
      }
    }
  }
  R.shells = R.shells.filter(s => !s.dead);
  // 投げたバナナ:対抗馬の少し前に着地(着地点は相手の現在位置に合わせて追従)
  for (const th of R.throws) {
    const k = (R.t - th.t0) / th.dur;
    const tg = th.target;
    th.landP = tg.p + 0.016; th.landD = tg.d;
    th.p = th.p0 + (th.landP - th.p0) * Math.min(1, k);
    th.d = th.d0 + (th.landD - th.d0) * Math.min(1, k);
    th.h = Math.sin(Math.min(1, k) * Math.PI) * 46;
    if (k >= 1) {
      th.dead = true;
      if (!tg.rank && th.landP < 1) R.bananas.push({ p: th.landP, d: th.landD, owner: th.from, t: R.t });
    }
  }
  R.throws = R.throws.filter(th => !th.dead);
  R.fx = R.fx.filter(f => R.t - f.t0 < 1);

  // 着順:ゴールラインを越えた正確な時刻順に確定
  crossed.sort((a, b) => a.at - b.at || b.l.p - a.l.p).forEach(({ l, at }) => {
    R.finished.push(l);
    l.rank = R.finished.length;
    l.finT = at;
    l.item = null;
    popup(l, `🏁${l.rank}着!`, '#fff');
    if (l.rank === 1) { // 最下位から直接ゴールをさらった時も大逆転
      if (l.wasLast) cutin(l, '大逆転!!', `最下位から1着ゴール ${label(l)}`, 'reverse'); else cutin(l, '1着ゴール!!', label(l), 'goal');
      flash('#ffd60a');
    }
  });

  const ord = ordered();
  const running = ord.filter(l => !l.rank);
  // 大逆転の判定用: 中盤以降に、はっきり離された最下位になった馬を覚えておく
  const tail = ord[ord.length - 1];
  if (!tail.rank && leaderP > 0.45 && ord[0].p - tail.p > 0.06) tail.wasLast = true;

  const lead = ord[0];
  if (R.leader && lead !== R.leader && !R.finished.length && lead.p > 0.3) {
    if (lead.wasLast) { lead.wasLast = false; cutin(lead, '大逆転!!', `最下位からトップへ ${label(lead)}`, 'reverse', true); flash('#ff1744'); }
    else popup(lead, '👑トップ!', '#ffd60a');
  }
  R.leader = lead;

  const late = leaderP > 0.88;
  if (!R.ev1Done && R.t >= R.ev1) { // 逆転チャンス(最下位が覚醒)
    R.ev1Done = true;
    const cand = running.filter(l => l.fall <= 0);
    const tg = cand[cand.length - 1];
    if (tg && !late && tg !== lead) chance(tg, '覚醒!!');
  }
  if (!R.ev2Done && R.t >= R.ev2) { // ラストスパート
    R.ev2Done = true;
    const cand = running.slice(Math.floor(running.length / 2)).filter(l => l.fall <= 0);
    const tg = cand[Math.floor(Math.random() * cand.length)];
    if (tg && !late) chance(tg, 'ラストスパート!');
  }
  // ゴール前:順位の低い馬の目の前にロケットが出現
  while (R.rocketAt.length && leaderP >= R.rocketAt[0] && running.length >= 2) {
    R.rocketAt.shift();
    const low = running.slice(Math.ceil(running.length / 2)).filter(l => l.p < 0.93);
    const l = low[Math.floor(Math.random() * low.length)];
    if (!l) break;
    R.rockets.push({ p: Math.min(0.97, l.p + 0.03), d: l.d, t: R.t });
    l.dTgt = l.d; l.steerT = R.t + 2; // ロケットに向かってまっすぐ
    popup(l, '🚀ロケット出現!?', '#ffab40');
  }
  // 救済措置:終盤のランダムなタイミングで最後尾から先頭へ青甲羅
  if (!R.blueDone && !R.finished.length && running.length >= 2 && leaderP >= R.blueAt) {
    R.blueDone = true;
    const from = running[running.length - 1], tg = running[0];
    R.shells.push({ kind: 'blue', p: from.p, d: from.d, from, target: tg, t0: R.t });
    cutin(from, '青甲羅!!', `救済措置発動 → ${tg.horse.name}`, 'blue', true); flash('#3a86ff');
  }
  if (R.finished.length === n) R.done = true;
  R.popups = R.popups.filter(p => R.t - p.t0 < 1.4);
}

function raceLoop(ts) {
  if (!R) return;
  const dt = Math.min(0.05, Math.max(0, (ts - R.last) / 1000));
  R.last = ts;
  if (R.phase === 'entry') {             // ゲートへ移動
    R.pt += dt;
    R.lanes.forEach((l, i) => {
      const k = clamp((R.pt - i * 0.08) / (ENTRY_T - 0.4), 0, 1);
      const e = 1 - (1 - k) ** 3;
      l.p = l.p0 + (-0.006 - l.p0) * e;
      l.gait += dt * (k < 1 ? 10 : 1.5);
    });
    if (R.pt > ENTRY_T + R.lanes.length * 0.08) { R.phase = 'count'; R.cd = 3.4; }
  } else if (R.phase === 'count') {      // カウントダウン
    R.cd -= dt;
    R.lanes.forEach(l => { l.gait += dt * 1.5; });
    const c = R.cd > 0.4 ? Math.ceil(R.cd - 0.4) : 0;
    if (c !== R.cdShown) { R.cdShown = c; showBanner(c ? String(c) : 'スタート!!', 'count', c ? 900 : 1300); SFX.beep(!c); if (!c) flash('#fff'); }
    if (R.cd <= 0) R.phase = 'run';
  } else if (!R.done) {
    if (!R.paused) { // ボタン待ちや復活演出の間は止める
      R.gateT += dt;
      let sdt = dt;
      if (R.slowT > 0) { R.slowT -= dt; sdt = dt * 0.35; }
      sdt *= tameRate(dt);
      step(sdt);
      if ((R.hoofT = (R.hoofT || 0) - dt) <= 0) { R.hoofT = R.tame > 0 ? 0.7 : 0.3; SFX.hoof(); }
    }
  } else {
    R.lanes.forEach(l => { if (l.p < 1.06) l.p += BASE * 0.5 * dt; l.gait += dt * 8; });
  }
  drawRace();
  updateStandings();
  if (R.done && !R.endTimer) { R.endTimer = setTimeout(finishRace, 2600); R.timers.push(R.endTimer); }
  if (R) R.raf = requestAnimationFrame(raceLoop);
}
function skipRace() {
  if (!R || R.done) return;
  R.silent = true; R.phase = 'run'; R.paused = false;
  R.lanes.forEach(l => { if (l.p < 0) l.p = -0.006; });
  let guard = 0;
  while (!R.done && guard++ < 50000) step(0.02);
  finishRace();
}
function finishRace() {
  if (!R) return;
  const ranked = R.lanes.filter(l => l.rank).sort((a, b) => a.rank - b.rank);
  if (ranked.length !== R.lanes.length) return; // 全頭ゴールするまで確定しない
  M.ranking = ranked.map(l => ({ pid: l.pid, horse: l.horse.name, h: l.horse, no: l.no }));
  const silent = R.silent;
  stopRace();
  if (!silent) SFX.fanfare();
  RIG.win = RIG.lose = null; // 仕込みは1レースだけ
  show('podium');
}

let lastStand = 0;
function updateStandings() {
  const now = performance.now();
  if (now - lastStand < 150) return;
  lastStand = now;
  const el = $('#standings'); if (!el || !R) return;
  el.innerHTML = ordered().map((l, i) => `<li class="${l.rank ? 'fin' : ''}"><span class="ps">${l.rank ? l.rank + '着' : i + 1}</span><span class="dot" style="--c:${l.horse.color}"></span>${esc(l.name)}${l.fall > 0 ? (l.fallType === 'jockey' ? ' 💫' : l.fallType === 'boom' ? ' 💥' : l.fallType === 'spin' ? ' 🌀' : ' 💦') : l.rocket > 0 ? ' 🚀' : l.star > 0 ? ' ⭐' : l.boost > 0 ? ' 🔥' : ''}${l.item && !l.rank ? ` <small>${ITEMS[l.item].e}</small>` : ''}</li>`).join('');
}

const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
function drawMap() {
  const c = R.mapCtx, g = RG;
  c.setTransform(R.mk, 0, 0, R.mk, 0, 0);
    c.fillStyle = '#9edc78'; c.fillRect(-g.W, -g.H, g.W * 3, g.H * 3);
  c.fillStyle = '#93d36c';
  for (let x = 0; x < Math.max(g.W, g.H); x += 60) g.rot ? c.fillRect(0, x, g.W, 30) : c.fillRect(x, 0, 30, g.H);
  c.save(); c.translate(g.cx, g.cy); c.rotate(g.rot);
  drawTrack(c);
  // 障害物・にんじん
  R.fences.forEach(f => {
    const q = lanePos(g, f.pos, f.d);
    c.save(); c.translate(q.x, q.y); c.rotate(q.a);
    c.fillStyle = '#fff'; c.fillRect(-2.5, -9, 5, 18);
    c.fillStyle = '#e63946'; c.fillRect(-2.5, -9, 5, 4.5); c.fillRect(-2.5, 0, 5, 4.5);
    c.restore();
  });
  R.carrots.forEach(cr => {
    if (cr.done) return;
    const q = lanePos(g, cr.pos, cr.d);
    c.save(); c.translate(q.x, q.y); c.rotate(-g.rot);
    c.font = `16px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🥕', 0, 0);
    c.restore();
  });
  // ロケット(光りながら浮いている)
  R.rockets.forEach(rk => {
    if (rk.dead) return;
    const q = lanePos(g, rk.p, rk.d);
    c.save(); c.translate(q.x, q.y); c.rotate(-g.rot);
    const pul = 1 + Math.sin(R.t * 10) * 0.15;
    c.fillStyle = 'rgba(255,140,0,.35)'; c.beginPath(); c.arc(0, -6, 16 * pul, 0, 7); c.fill();
    c.font = `22px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('🚀', 0, -6 - Math.abs(Math.sin(R.t * 5)) * 5);
    c.restore();
  });
  // ダッシュパネル(コース幅いっぱいの矢印)
  R.panels.forEach(pn => {
    const q = lanePos(g, pn.pos, 0);
    c.save(); c.translate(q.x, q.y); c.rotate(q.a);
    c.fillStyle = '#ffb300'; c.fillRect(-14, -g.TB / 2 + 4, 28, g.TB - 8);
    c.strokeStyle = '#fff3c4'; c.lineWidth = 3;
    const off = (R.t * 40) % 10;
    for (let y = -g.TB / 2 + 12; y < g.TB / 2 - 8; y += 16) {
      c.beginPath(); c.moveTo(-8 + off - 5, y - 5); c.lineTo(-2 + off - 5, y); c.lineTo(-8 + off - 5, y + 5); c.stroke();
      c.beginPath(); c.moveTo(2 + off - 5, y - 5); c.lineTo(8 + off - 5, y); c.lineTo(2 + off - 5, y + 5); c.stroke();
    }
    c.restore();
  });
  // アイテムボックス(レーンごと、取られると一定時間消える)
  c.textAlign = 'center'; c.textBaseline = 'middle';
  R.boxes.forEach(b => {
    b.slots.forEach((s, k) => {
      if (R.t - s.t < 2.5) return;
      const q = lanePos(g, b.pos, s.d);
      c.save(); c.translate(q.x, q.y); c.rotate(-g.rot + Math.sin(R.t * 3 + k) * 0.35);
      const hue = (R.t * 120 + k * 40) % 360;
      c.fillStyle = `hsla(${hue},90%,60%,.92)`; c.strokeStyle = '#fff'; c.lineWidth = 2;
      c.beginPath(); c.roundRect ? c.roundRect(-8, -8, 16, 16, 4) : c.rect(-8, -8, 16, 16); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = '12px "Reggae One", sans-serif'; c.fillText('?', 0, 1);
      c.restore();
    });
  });
  // 投げられて飛んでいるバナナ(回転しながら放物線)
  R.throws.forEach(th => {
    if (th.p === undefined) return;
    const q = lanePos(g, th.p, th.d);
    c.save(); c.translate(q.x, q.y); c.rotate(-g.rot);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(0, 4, 7, 3, 0, 0, 7); c.fill(); // 影
    c.translate(0, -th.h); c.rotate(R.t * 14);
    c.font = `19px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🍌', 0, 0);
    c.restore();
  });
  // バナナ
  R.bananas.forEach(b => {
    const q = lanePos(g, b.p, b.d);
    c.save(); c.translate(q.x, q.y); c.rotate(-g.rot);
    c.font = `17px ${EMOJI}`; c.fillText('🍌', 0, 0);
    c.restore();
  });
  // スタートゲート(開くと上に消える)
  if (R.phase !== 'run' || R.gateT < 0.6) {
    const a = R.phase === 'run' ? 1 - R.gateT / 0.6 : 1;
    c.save(); c.globalAlpha = a;
    const q0 = lanePos(g, -0.001, 0);
    c.translate(q0.x, q0.y - (R.phase === 'run' ? R.gateT * 60 : 0));
    c.rotate(q0.a);
    c.fillStyle = '#3a3e52'; c.fillRect(-7, -g.TB / 2 - 10, 16, g.TB + 20);
    c.fillStyle = '#ffd60a'; c.fillRect(-4, -g.TB / 2 - 6, 10, g.TB + 12);
    c.fillStyle = '#3a3e52';
    const nL = Math.max(2, R.lanes.length);
    for (let i = 0; i <= nL; i++) { const y = -g.TB / 2 + 14 - (g.TB - 28) / (nL - 1) / 2 + i * (g.TB - 28) / (nL - 1); c.fillRect(-22, y - 2, 34, 4); }
    c.restore();
  }
  // 馬
  const list = R.lanes.map(l => { const q = lanePos(g, l.p, l.d + (airOf(l)?.out || 0)); return { l, q, s: toScreen(g, q.x, q.y) }; }).sort((a, b) => a.s.y - b.s.y);
  list.forEach(({ l, q }) => {
    const jk = l.jump > 0 ? Math.sin((1 - l.jump / 0.45) * Math.PI) : 0;
    const fallen = l.fall > 0 && l.fallType === 'jockey';
    if (l.rage > 0) { c.save(); c.translate(q.x, q.y); c.rotate(-g.rot); drawRage(c, 1.3); c.restore(); }
    const air = airOf(l);
    if (l.star > 0) { // スター中は虹色に光る
      c.save(); c.translate(q.x, q.y);
      const hue = (R.t * 400) % 360;
      const gr = c.createRadialGradient(0, -8, 4, 0, -8, 40);
      gr.addColorStop(0, `hsla(${hue},100%,70%,.9)`); gr.addColorStop(1, `hsla(${(hue + 120) % 360},100%,60%,0)`);
      c.fillStyle = gr; c.beginPath(); c.arc(0, -8, 40, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    const boom = l.fall > 0 && l.fallType === 'boom';
    drawHorseOnTrack(c, g, q, l.horse, l.gait, {
      scale: (1.3 + jk * 0.3) * (air ? 1 + air.h * 0.7 : 1), hop: (air ? air.h * 55 : 0) + jk * 12 + (boom ? Math.sin(Math.min(1, (0.9 - l.fall) / 0.6) * Math.PI) * 26 : 0), boost: (l.boost > 0 || l.star > 0 || l.rocket > 0) && l.fall <= 0, t: R.t, mem: l,
      noJockey: fallen, wobble: l.fall > 0 && l.fallType === 'snag', idle: R.phase !== 'run' && R.phase !== 'entry',
      spin: air ? air.rot : l.fall > 0 && (l.fallType === 'spin' || boom) ? R.t * (boom ? 14 : 20) : 0,
    });
    if (l.rocket > 0) { // ロケット噴射の炎
      c.save(); c.translate(q.x, q.y); c.rotate(-g.rot); c.scale(l.face || 1, 1);
      const fl = 18 + Math.sin(R.t * 40) * 6;
      const gr = c.createLinearGradient(-26, 0, -26 - fl * 2, 0);
      gr.addColorStop(0, '#fff59d'); gr.addColorStop(0.4, '#ff9100'); gr.addColorStop(1, 'rgba(255,61,0,0)');
      c.fillStyle = gr; c.beginPath(); c.moveTo(-24, -26); c.lineTo(-26 - fl * 2, -18); c.lineTo(-24, -10); c.fill();
      c.font = `18px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🚀', -18, -18);
      c.restore();
    }
    if (boom) { c.save(); c.translate(q.x, q.y); c.rotate(-g.rot); c.font = `22px ${EMOJI}`; c.globalAlpha = 0.85; c.fillText('💨', -14 + Math.sin(R.t * 9) * 4, 6); c.restore(); }
    if (fallen) { // ジョッキーがコロコロ転がる
      c.save(); c.translate(q.x, q.y); c.rotate(-g.rot); c.scale(l.face || 1, 1);
      const back = (2.2 - l.fall) * 8;
      c.translate(-18 - Math.min(14, back), 10);
      c.rotate(R.t * 9);
      c.scale(0.9, 0.9); c.translate(0, 14);
      drawRider(c, withDefaults(l.horse));
      c.restore();
    }
  });
  if (R.twister) { const q = lanePos(g, R.twister.p, R.twister.d); c.save(); c.translate(q.x, q.y); c.rotate(-g.rot); drawTwister(c, 1.1); c.restore(); }
  // 甲羅
  R.shells.forEach(s => {
    const q = lanePos(g, s.p, s.d);
    c.save(); c.translate(q.x, q.y); c.rotate(-g.rot);
    if (s.kind === 'blue') {
      const hy = -22 - Math.sin(R.t * 10) * 4;
      for (let k = 1; k <= 4; k++) { // 残像
        const qq = lanePos(g, s.p - k * 0.006, s.d), sp = toScreen(g, qq.x, qq.y), s0 = toScreen(g, q.x, q.y);
        c.globalAlpha = 0.35 - k * 0.07; c.fillStyle = '#3a86ff';
        c.beginPath(); c.arc(sp.x - s0.x, sp.y - s0.y + hy, 9 - k, 0, 7); c.fill();
      }
      c.globalAlpha = 1;
      c.fillStyle = '#fff'; // 羽
      c.beginPath(); c.ellipse(-12, hy - 4 + Math.sin(R.t * 30) * 3, 9, 4, -0.5, 0, 7); c.fill();
      c.beginPath(); c.ellipse(12, hy - 4 - Math.sin(R.t * 30) * 3, 9, 4, 0.5, 0, 7); c.fill();
      c.fillStyle = '#1d5fe0'; c.strokeStyle = '#fff'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(0, hy, 10, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#8fd0ff'; c.beginPath(); c.arc(-3, hy - 3, 3, 0, 7); c.fill();
    } else {
      c.rotate(R.t * 12);
      c.fillStyle = '#e63946'; c.strokeStyle = '#fff'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(0, -6, 7.5, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(-2.5, -8.5, 2, 0, 7); c.fill();
    }
    c.restore();
  });
  // 爆発・キラキラ
  R.fx.forEach(f => {
    const k = (R.t - f.t0) / 1;
    const q = lanePos(g, f.p, f.d);
    c.save(); c.translate(q.x, q.y); c.rotate(-g.rot);
    if (f.kind === 'spark') {
      c.globalAlpha = 1 - k; c.fillStyle = '#fff59d';
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + k; c.beginPath(); c.arc(Math.cos(a) * k * 34, -8 + Math.sin(a) * k * 34, 3 * (1 - k) + 1, 0, 7); c.fill(); }
    } else {
      const big = f.kind === 'bigboom' ? 2.2 : 1;
      c.globalAlpha = Math.max(0, 1 - k);
      c.fillStyle = '#ffeb3b'; c.beginPath(); c.arc(0, -8, (10 + k * 40) * big, 0, 7); c.fill();
      c.fillStyle = '#ff6d00'; c.beginPath(); c.arc(0, -8, (6 + k * 28) * big, 0, 7); c.fill();
      c.font = `${Math.round(26 * big)}px ${EMOJI}`; c.fillText('💥', 0, -10);
    }
    c.restore();
  });
  c.restore();
  // ラベル(画面座標)
  c.textAlign = 'center'; c.textBaseline = 'middle';
  list.forEach(({ l, s }) => {
    const y = s.y - 36;
    c.fillStyle = l.horse.color; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.arc(s.x, y, 11, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = contrast(l.horse.color); c.font = '13px "Reggae One", sans-serif'; c.fillText(l.no, s.x, y + 0.5);
    if (l.fall > 0 && l.fallType !== 'snag') { c.font = `18px ${EMOJI}`; c.fillText('💫', s.x + 17, y + 4); }
    if (l.item && !l.rank) { // 持っているアイテム
      c.fillStyle = 'rgba(255,255,255,.9)'; c.strokeStyle = INK; c.lineWidth = 1.5;
      c.beginPath(); c.arc(s.x - 22, y, 10, 0, 7); c.fill(); c.stroke();
      c.font = `13px ${EMOJI}`; c.fillText(ITEMS[l.item].e, s.x - 22, y + 1);
    }
    if (l.rank) { c.font = '15px "Reggae One", sans-serif'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText(`${l.rank}着`, s.x + 28, y); c.fillStyle = '#ffd60a'; c.fillText(`${l.rank}着`, s.x + 28, y); }
  });
  c.font = '34px "Reggae One", sans-serif'; c.fillStyle = 'rgba(255,255,255,.85)';
  const cp = toScreen(g, g.S * 0.35, 0);
  c.fillText('漢気杯', cp.x, cp.y);
  c.font = '14px "Reggae One", sans-serif'; c.fillText('OTOKOGI CUP · 1周', cp.x, cp.y + 26);
  const gp = toScreen(g, g.F + 4, g.Rc - g.TB / 2 - 20);
  c.font = '15px "Reggae One", sans-serif'; c.lineWidth = 3; c.strokeStyle = INK; c.strokeText('GOAL', gp.x, gp.y); c.fillStyle = '#fff'; c.fillText('GOAL', gp.x, gp.y);
}

/* ---------------- 5. レース結果(1着を大きく表示) ---------------- */
function renderPodium() {
  const n = M.ranking.length;
  const win = M.ranking[0];
  const medal = i => ['🥇', '🥈', '🥉'][i] || `${i + 1}着`;
  const COLORS_CF = ['#ff3d3d', '#ffd60a', '#2ec4b6', '#3a86ff', '#ff5fa2', '#9b5de5', '#fff'];
  const confetti = Array.from({ length: 46 }, () =>
    `<i style="left:${rand(0, 100).toFixed(1)}%;background:${pickR(COLORS_CF)};--d:${rand(2.2, 4.2).toFixed(2)}s;--dl:${rand(0, 2.5).toFixed(2)}s;--r:${rand(-540, 540).toFixed(0)}deg;--x:${rand(-60, 60).toFixed(0)}px"></i>`).join('');
  screenEl.innerHTML = `
    <div class="podium">
      <div class="confetti">${confetti}</div>
      <h2 class="pod-title outline">🏆 レース結果</h2>
      <div class="winner">
        <div class="rays"></div>
        <div class="win-badge">1着</div>
        <img class="win-horse" src="${horseImage(win.h, 320, 232)}" alt="">
        <div class="win-name outline">${esc(win.horse)}</div>
        <div class="who">${esc(personName(win.pid))} さん</div>
      </div>
      <ol class="rank-list">${M.ranking.map((r, i) => `
        <li class="${i === 0 ? 'first' : ''} ${i === n - 1 ? 'last' : ''}" style="animation-delay:${(0.5 + i * 0.12).toFixed(2)}s">
          <span class="m">${medal(i)}</span><img src="${horseImage(r.h, 80, 58)}" alt="">
          <span class="t"><b>${esc(personName(r.pid))}</b><small>${r.no}番 ${esc(r.horse)}</small></span>
          ${i === n - 1 ? '<span class="tag">ビリ</span>' : ''}
        </li>`).join('')}</ol>
      <div class="g-row"><button type="button" class="g-btn" data-act="toPay">${M.rigged ? '📣 結果を発表!' : '💸 支払いを発表!'}</button></div>
    </div>`;
}

/* ---------------- 6. 支払い発表 ---------------- */
function renderResultScreen() {
  const pcts = mPcts(), total = mTotal(), amts = otokoAmounts(total, pcts);
  const n = M.ranking.length;
  const loser = M.ranking[n - 1];
  const medal = i => ['🥇', '🥈', '🥉'][i] || `${i + 1}`;
  screenEl.innerHTML = `
    <div class="res-hero">
      <h1 class="fire-title">${M.mode === 'full' ? '漢 誕生!!' : '結果発表'}</h1>
      ${M.mode === 'full' ? `<img src="${horseImage(loser.h, 260, 190)}" alt=""><br><div class="who">${esc(personName(loser.pid))} さん</div>
        <span class="amt">${yen(total)} 全額おごり!</span>` : ''}
      ${M.rigged ? '<div class="rig-note">実は仕込み?(笑)</div>' : ''}
    </div>
    <div class="panel">
      <div class="ranks">${M.ranking.map((r, i) => `
        <div class="rk ${i === n - 1 ? 'loser' : ''}"><span class="m">${medal(i)}</span><img src="${horseImage(r.h, 80, 58)}" alt="">
          <div><b>${esc(personName(r.pid))}</b><small>${r.no}番 ${esc(r.horse)}</small></div>
          <div style="text-align:right"><span class="y">${yen(amts[i])}</span><br><small>${pcts[i]}%</small></div></div>`).join('')}</div>
      ${M.rigged ? '' : `<div class="g-row">
        <button type="button" class="g-btn" data-act="apply">✅ 精算に反映</button>
      </div>`}
      <div class="g-row" style="margin-top:10px">
        <button type="button" class="g-btn sub" data-act="again">🔁 もう1レース</button>
        <button type="button" class="g-btn sub" data-act="remake">🎨 馬を作り直す</button>
      </div>
    </div>`;
}

/* ---------------- イベント ---------------- */
screenEl.addEventListener('click', e => {
  if (!M) return;
  const mode = e.target.closest('[data-mode]');
  if (mode) { M.mode = mode.dataset.mode; if (M.mode === 'tier' && M.pcts.length !== M.racers.length) M.pcts = defaultPcts(M.racers.length); renderMode(); return; }
  const ps = e.target.closest('[data-pstep]');
  if (ps) {
    const i = Number(ps.dataset.pstep);
    M.pcts[i] = clamp(Math.round((Number(M.pcts[i]) || 0) + Number(ps.dataset.d)), 0, 100);
    const inp = $(`.pct[data-i="${i}"]`, screenEl); if (inp) inp.value = M.pcts[i];
    updateModeCheck(); return;
  }
  const arr = e.target.closest('[data-opt]');
  if (arr) { cycleOpt(arr.dataset.opt, Number(arr.dataset.dir)); return; }
  const act = e.target.closest('[data-act]')?.dataset.act;
  switch (act) {
    case 'toMode': show('mode'); break;
    case 'defpct': M.pcts = defaultPcts(M.racers.length); renderMode(); break;
    case 'toIntro': if (!$('#modeOk').disabled) startCustom(); break;
    case 'toCust': show('cust'); break;
    case 'skipCust': skipCustom(); break;
    case 'randomLook': {
      const pid = M.order[M.turn];
      const free = freeCombos(pid);
      const pick = pickR(free);
      M.draft = { ...M.draft, ...randomLook(), color: pick[0], pattern: pick[1] };
      renderCust(); break;
    }
    case 'toName': show('name'); setTimeout(() => $('#hName')?.focus(), 50); break;
    case 'backCust': M.draft.name = $('#hName').value; show('cust'); break;
    case 'randName': {
      const { names } = takenBy(M.order[M.turn]);
      M.draft.name = pickR(HNAMES.filter(x => !names.has(normName(x)))) || '';
      $('#hName').value = M.draft.name; validateName(); break;
    }
    case 'confirmHorse': confirmHorse(); break;
    case 'skip': skipRace(); break;
    case 'toPay': show('result'); break;
    case 'again': M.gates = shuffle(M.order); show('race'); break;
    case 'remake': startCustom(); break;
    case 'apply':
      if (M.rigged) break;
      state.otoko = { itemIds: [...M.itemIds], mode: M.mode, pcts: [...mPcts()], ranking: M.ranking.map(r => ({ pid: r.pid, horse: r.horse })) };
      closeGame(); setTab('list');
      break;
    default: break;
  }
});
screenEl.addEventListener('change', e => {
  if (M?.stage !== 'mode') return;
  const t = e.target;
  if (t.dataset.racer) {
    if (t.checked && M.racers.length >= MAX_RACERS) { t.checked = false; return; }
    const id = t.dataset.racer;
    M.racers = state.people.map(p => p.id).filter(pid => (pid === id ? t.checked : M.racers.includes(pid)));
    M.pcts = defaultPcts(M.racers.length);
    renderMode(); $('.g-set', screenEl).open = true;
  } else if (t.dataset.item) {
    const id = t.dataset.item;
    M.itemIds = t.checked ? [...M.itemIds, id] : M.itemIds.filter(x => x !== id);
    renderMode(); $('.g-set', screenEl).open = true;
  }
});
screenEl.addEventListener('input', e => {
  if (!M) return;
  if (M.stage === 'mode' && e.target.classList.contains('pct')) {
    M.pcts[Number(e.target.dataset.i)] = e.target.value === '' ? 0 : Number(e.target.value);
    updateModeCheck();
  } else if (M.stage === 'name' && e.target.id === 'hName') {
    M.draft.name = e.target.value;
    validateName();
  }
});
screenEl.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'hName') { e.preventDefault(); confirmHorse(); } });
