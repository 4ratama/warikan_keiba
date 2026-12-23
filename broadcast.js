'use strict';
/* =========================================================
   テレビ中継風のレース画面(横から追うカメラ + 全体マップ)
   game.js の R / RG / drawMap / ordered などを利用します
   ========================================================= */
let backdrop = null; // 観客席と柵(横に繰り返す)
function makeBackdrop(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2b2340'); g.addColorStop(0.45, '#c8733f'); g.addColorStop(1, '#f0c27b');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  // スタンドと観客
  const top = h * 0.3, tier = h * 0.16;
  const skin = ['#e8b48a', '#c98d62', '#f2cfae'], shirt = ['#7a2e2e', '#2e4a7a', '#3d6b45', '#a8832d', '#4b3b63', '#d9d2c3'];
  for (let t = 0; t < 3; t++) {
    const y = top + t * tier;
    c.fillStyle = t % 2 ? '#3a3038' : '#463a42'; c.fillRect(0, y, w, tier);
    for (let r = 0; r < 3; r++) for (let x = (r % 2) * 7; x < w; x += 14) {
      const yy = y + 12 + r * (tier - 18) / 3 + Math.random() * 3;
      c.fillStyle = pickR(shirt); c.fillRect(x - 5, yy + 3, 10, 10);
      c.fillStyle = pickR(skin); c.beginPath(); c.arc(x, yy, 4.5, 0, 7); c.fill();
    }
    c.fillStyle = '#16121c'; c.fillRect(0, y + tier - 5, w, 5);
  }
  for (let x = 40; x < w; x += 150) { // のぼり旗
    c.fillStyle = '#16121c'; c.fillRect(x, h * 0.12, 4, h * 0.34);
    c.fillStyle = pickR(['#d62828', '#f4a300', '#1d5fd0']); c.fillRect(x + 4, h * 0.13, 26, h * 0.2);
    c.fillStyle = '#fff'; c.font = '900 20px serif'; c.textAlign = 'center'; c.fillText('漢', x + 17, h * 0.2); c.fillText('気', x + 17, h * 0.27);
  }
  return cv;
}

function drawRace() {
  drawMap();
  const c = R.ctx, g = RG, W = g.W, H = g.H;
  const horizon = H * 0.42;
  if (!backdrop || backdrop.width !== Math.ceil(W / 100) * 150) backdrop = makeBackdrop(Math.ceil(W / 100) * 150, Math.ceil(horizon));

  // カメラ:先頭集団を追う。離れたら引く
  const ord = ordered();
  const lead = Math.max(...R.lanes.map(l => Math.min(l.p, 1.02)));
  const tail = Math.min(...R.lanes.map(l => Math.min(l.p, 1.02)));
  const goalClose = lead > 0.92 && !R.done;
  const zoom = goalClose ? 1.18 : 1;
  const ppTarget = clamp(W * 0.55 / Math.max(0.001, lead - tail), W * 2.2, W * 4.5);
  if (!R.tv) R.tv = { x: lead, pp: ppTarget, z: 1 };
  R.tv.x += (lead - R.tv.x) * 0.2;
  R.tv.pp += (ppTarget - R.tv.pp) * 0.05;
  R.tv.z += (zoom - R.tv.z) * 0.08;
  const pp = R.tv.pp, camX = R.tv.x;
  const sx = p => W * 0.72 + (p - camX) * pp;
  const depth = d => clamp((d - R.IN) / ((R.OUT - R.IN) || 1), 0, 1); // 0=奥 1=手前
  const sy = d => H * 0.56 + depth(d) * H * 0.32;
  const unit = d => (W * 0.0064) * (0.82 + depth(d) * 0.3) * R.tv.z;
  const scroll = camX * pp;

  c.setTransform(R.k, 0, 0, R.k, 0, 0);
  c.clearRect(0, 0, W, H);
  // 背景(奥ほどゆっくり流れる)
  const bw = backdrop.width, off = ((scroll * 0.35) % bw + bw) % bw;
  for (let x = -off; x < W; x += bw) c.drawImage(backdrop, x, 0);
  // ダート
  const dirt = c.createLinearGradient(0, horizon, 0, H);
  dirt.addColorStop(0, '#9a6a3c'); dirt.addColorStop(1, '#c89356');
  c.fillStyle = dirt; c.fillRect(0, horizon, W, H - horizon);
  c.strokeStyle = 'rgba(60,35,15,.35)'; c.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    const y = horizon + 30 + (i * 97) % (H - horizon - 40);
    const x = ((i * 211 - scroll * 1.1) % (W + 120) + W + 120) % (W + 120) - 60;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 26 + (i % 4) * 12, y - 2); c.stroke();
  }
  const rail = (y, speed) => {
    c.fillStyle = '#f4efe6'; c.strokeStyle = INK; c.lineWidth = 2;
    for (let x = -((scroll * speed) % 70); x < W + 70; x += 70) { c.fillRect(x, y, 7, 30); c.strokeRect(x, y, 7, 30); }
    c.fillRect(0, y, W, 8); c.strokeRect(-2, y, W + 4, 8);
  };
  rail(horizon - 4, 0.8);
  // ゴール板
  const gx = sx(1);
  if (gx < W + 80) {
    c.fillStyle = '#f4efe6'; c.fillRect(gx - 4, H * 0.24, 8, H * 0.7);
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? INK : '#fff'; c.fillRect(gx - 7 + (i % 2) * 7, horizon + 10 + i * 30, 7, 30); }
    c.fillStyle = '#d62828'; c.beginPath(); c.arc(gx, H * 0.24, 34, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.font = '900 20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GOAL', gx, H * 0.24);
  }

  // コース上の物と馬を、奥から順に描く
  const items = [];
  const put = (p, d, draw) => { const x = sx(p); if (x > -160 && x < W + 160) items.push({ y: sy(d), draw: () => draw(x, sy(d), unit(d)) }); };
  const emo = (ch, size, dy = 0) => (x, y, u) => { c.font = `${Math.round(size * u / 4)}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(ch, x, y + dy); };
  R.fences.forEach(f => put(f.pos, f.d, (x, y, u) => {
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2;
    c.fillRect(x - 3 * u, y - 7 * u, 6 * u, 2.4 * u); c.strokeRect(x - 3 * u, y - 7 * u, 6 * u, 2.4 * u);
    c.fillStyle = '#d62828'; c.fillRect(x - 3 * u, y - 7 * u, 2 * u, 2.4 * u);
    c.fillStyle = INK; c.fillRect(x - 2.6 * u, y - 5 * u, u, 5 * u); c.fillRect(x + 1.6 * u, y - 5 * u, u, 5 * u);
  }));
  R.carrots.forEach(cr => { if (!cr.done) put(cr.pos, cr.d, emo('🥕', 34)); });
  R.bananas.forEach(b => put(b.p, b.d, emo('🍌', 30)));
  R.shells.forEach(s => put(s.p, s.d, emo(s.kind === 'blue' ? '🔵' : '🔴', 32, s.kind === 'blue' ? -90 : 0)));
  R.rockets.forEach(rk => { if (!rk.dead) put(rk.p, rk.d, emo('🚀', 44, -20)); });
  R.throws.forEach(th => put(th.target.p, th.target.d, emo('🍌', 30, -110)));

  R.lanes.forEach(l => put(l.p, l.d, (x, y, u) => {
    const running = R.phase === 'run' || R.phase === 'entry';
    const fallen = l.fall > 0 && l.fallType === 'jockey';
    const hop = l.jump > 0 ? Math.sin((1 - l.jump / 0.45) * Math.PI) * 10 * u : 0;
    c.fillStyle = 'rgba(30,15,5,.35)'; c.beginPath(); c.ellipse(x, y, 22 * u, 3.5 * u, 0, 0, 7); c.fill();
    if (running && l.fall <= 0) for (let k = 0; k < 4; k++) { // 土煙
      const ph = (R.t * 2.6 + k / 4 + l.idx * 0.13) % 1;
      c.fillStyle = `rgba(226,196,150,${0.75 * (1 - ph)})`; c.strokeStyle = `rgba(60,35,15,${0.5 * (1 - ph)})`; c.lineWidth = 1.5;
      c.beginPath(); c.arc(x - (16 + ph * 30) * u, y - ph * 9 * u, (2 + ph * 5) * u, 0, 7); c.fill(); c.stroke();
    }
    if (l.boost > 0 || l.rocket > 0 || l.star > 0) { // 集中線
      c.strokeStyle = l.star > 0 ? `hsl(${(R.t * 400) % 360},100%,65%)` : '#ffe08a'; c.lineWidth = 4;
      for (let k = 0; k < 4; k++) { const o = (R.t * 500 + k * 37) % 60; c.beginPath(); c.moveTo(x - 26 * u - o, y - (6 + k * 8) * u); c.lineTo(x - 26 * u - o - 14 * u, y - (6 + k * 8) * u); c.stroke(); }
    }
    c.save();
    c.translate(x, y - 16 * u - hop); c.scale(u, u);
    if (l.fall > 0) c.rotate(l.fallType === 'spin' || l.fallType === 'boom' ? R.t * 10 : Math.sin(R.t * 30) * 0.1);
    drawHorse(c, l.horse, l.gait, { noJockey: fallen, idle: !running, size: 360 });
    c.restore();
    if (fallen) { c.save(); c.translate(x - (20 + (2.2 - l.fall) * 14) * u, y - 8 * u); c.scale(u, u); c.rotate(R.t * 9); drawRider(c, withDefaults(l.horse)); c.restore(); }
    // 番号と名前
    const ty = y - 46 * u - hop;
    c.fillStyle = l.horse.color; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.arc(x - 3 * u, ty, 14, 0, 7); c.fill(); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 15px sans-serif'; c.fillStyle = contrast(l.horse.color); c.fillText(l.no, x - 3 * u, ty + 1);
    c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = INK; c.fillStyle = l.rank ? '#ffd60a' : '#fff';
    const tag = (l.rank ? `${l.rank}着 ` : '') + l.name + (l.item && !l.rank ? ' ' + ITEMS[l.item].e : '');
    c.strokeText(tag, x - 3 * u + 18, ty + 1); c.fillText(tag, x - 3 * u + 18, ty + 1);
  }));
  items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
  rail(H * 0.95, 1.6);

  R.popups.forEach(p => {
    const k = (R.t - p.t0) / 1.4;
    c.globalAlpha = clamp(1 - k, 0, 1);
    c.font = '900 24px sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = INK;
    const x = clamp(sx(p.l.p), 130, W - 130), y = sy(p.l.d) - 56 * unit(p.l.d) - k * 24;
    c.strokeText(p.text, x, y); c.fillStyle = p.color; c.fillText(p.text, x, y);
    c.globalAlpha = 1;
  });

  // 全体マップ(右上)と中継テロップ
  const mw = W > H ? W * 0.22 : W * 0.26, mh = mw * g.H / g.W;
  c.drawImage(R.mapCtx.canvas, W - mw - 10, 10, mw, mh);
  c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(W - mw - 10, 10, mw, mh);
  const top = ord[0];
  c.fillStyle = 'rgba(20,16,40,.88)'; c.fillRect(10, 10, W * 0.62, 62);
  c.fillStyle = '#d62828'; c.fillRect(10, 10, 10, 62);
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillStyle = '#ffd166'; c.font = '900 18px sans-serif';
  c.fillText(goalClose ? '最後の直線!!' : `残り ${Math.max(0, Math.round((1 - lead) * 100))}%`, 30, 28);
  c.fillStyle = '#fff'; c.font = '900 22px sans-serif'; c.fillText(`先頭 ${top.no}番 ${top.horse.name}`, 30, 54, W * 0.62 - 30);
  if (R.phase === 'entry') {
    c.font = '900 34px sans-serif'; c.lineWidth = 7; c.strokeStyle = INK; c.fillStyle = '#ffd60a'; c.textAlign = 'center';
    c.strokeText('各馬ゲートイン…', W / 2, H * 0.38); c.fillText('各馬ゲートイン…', W / 2, H * 0.38);
  }
}
