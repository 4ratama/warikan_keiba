'use strict';
/* =========================================================
   テレビ中継風のレース画面(横から追うカメラ + 全体マップ)
   game.js の R / RG / drawMap / ordered などを利用します
   ========================================================= */
/* 観客席の絵(assets/bg/stand.jpg)。継ぎ目が出ないように1枚おきに反転して並べる */
const STAND = loadImg(STAND_DATA);
function drawStand(c, W, height, scroll) {
  if (!STAND.complete || !STAND.naturalWidth) return;
  const w = Math.ceil(STAND.naturalWidth * height / STAND.naturalHeight);
  const first = Math.floor(scroll / w);
  for (let i = first; i * w - scroll < W; i++) {
    c.save();
    c.translate(i * w - scroll, 0);
    if (i % 2) { c.translate(w, 0); c.scale(-1, 1); }
    c.drawImage(STAND, 0, 0, w + 1, height);
    c.restore();
  }
}

const TV_W = 600, TV_H = 660; // 中継画面の大きさ(内部座標)
const RUN_SPEED = 1.6; // 背景の流れる速さ(画面幅の何倍/秒)。大きいほど疾走感が出る
function drawRace() {
  drawMap();
  const c = R.tvCtx, W = TV_W, H = R.tvH;
  const U = Math.min(W * 0.0064, H * 0.0068); // 馬の大きさ(中継画面が低いときは小さく)
  const horizon = H * 0.42;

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
  const unit = d => U * (0.82 + depth(d) * 0.3) * R.tv.z;
  // 背景は実際の進み具合より速く流して、疾走感を出す
  if (R.tv.dist === undefined) { R.tv.dist = 0; R.tv.t = R.t; }
  const moving = R.phase === 'run' && !R.done;
  const dash = R.lanes.some(l => !l.rank && (l.boost > 0 || l.rocket > 0)) ? 1.35 : 1;
  if (moving) R.tv.dist += Math.max(0, R.t - R.tv.t) * W * RUN_SPEED * dash;
  R.tv.t = R.t;
  const scroll = R.tv.dist;
  // コースに置いてある物(障害物・ゴール板など)は、集団の外では速く流れる
  const stx = p => {
    const lo = Math.min(tail, camX), far = W * 22;
    return p > lead ? sx(lead) + (p - lead) * far : p < lo ? sx(lo) + (p - lo) * far : sx(p);
  };

  c.setTransform(R.tk, 0, 0, R.tk, 0, 0);
  c.clearRect(0, 0, W, H);
  // 背景(奥ほどゆっくり流れる)
  drawStand(c, W, horizon, scroll * 0.35);
  // ダート
  const dirt = c.createLinearGradient(0, horizon, 0, H);
  dirt.addColorStop(0, '#9a6a3c'); dirt.addColorStop(1, '#c89356');
  c.fillStyle = dirt; c.fillRect(0, horizon, W, H - horizon);
  c.strokeStyle = 'rgba(60,35,15,.35)'; c.lineWidth = 3;
  for (let i = 0; i < 40; i++) {
    const y = horizon + 30 + (i * 97) % (H - horizon - 40);
    const x = ((i * 211 - scroll * 1.1) % (W + 120) + W + 120) % (W + 120) - 60;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (moving ? 90 : 26) + (i % 4) * 30, y - 2); c.stroke();
  }
  const rail = (y, speed) => {
    c.fillStyle = '#f4efe6'; c.strokeStyle = INK; c.lineWidth = 2;
    for (let x = -((scroll * speed) % 160); x < W + 160; x += 160) { c.fillRect(x, y, 7, 30); c.strokeRect(x, y, 7, 30); }
    c.fillRect(0, y, W, 8); c.strokeRect(-2, y, W + 4, 8);
  };
  rail(horizon - 4, 0.8);
  // ゴール板
  const gx = stx(1);
  if (gx < W + 80) {
    c.fillStyle = '#f4efe6'; c.fillRect(gx - 4, H * 0.24, 8, H * 0.7);
    for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? INK : '#fff'; c.fillRect(gx - 7 + (i % 2) * 7, horizon + 10 + i * 30, 7, 30); }
    c.fillStyle = '#d62828'; c.beginPath(); c.arc(gx, H * 0.24, 34, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.font = '20px "Reggae One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GOAL', gx, H * 0.24);
  }

  // コース上の物と馬を、奥から順に描く
  const items = [];
  const put = (p, d, draw, at = sx) => { const x = at(p); if (x > -160 && x < W + 160) items.push({ y: sy(d), draw: () => draw(x, sy(d), unit(d)) }); };
  const emo = (ch, size, dy = 0) => (x, y, u) => { c.font = `${Math.round(size * u / 4)}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(ch, x, y + dy); };
  R.fences.forEach(f => put(f.pos, f.d, (x, y, u) => {
    c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 2;
    c.fillRect(x - 3 * u, y - 7 * u, 6 * u, 2.4 * u); c.strokeRect(x - 3 * u, y - 7 * u, 6 * u, 2.4 * u);
    c.fillStyle = '#d62828'; c.fillRect(x - 3 * u, y - 7 * u, 2 * u, 2.4 * u);
    c.fillStyle = INK; c.fillRect(x - 2.6 * u, y - 5 * u, u, 5 * u); c.fillRect(x + 1.6 * u, y - 5 * u, u, 5 * u);
  }, stx));
  R.carrots.forEach(cr => { if (!cr.done) put(cr.pos, cr.d, emo('🥕', 34), stx); });
  R.bananas.forEach(b => put(b.p, b.d, emo('🍌', 30), stx));
  R.shells.forEach(s => put(s.p, s.d, emo(s.kind === 'blue' ? '🔵' : '🔴', 32, s.kind === 'blue' ? -90 : 0)));
  R.rockets.forEach(rk => { if (!rk.dead) put(rk.p, rk.d, emo('🚀', 44, -20)); });
  R.throws.forEach(th => put(th.target.p, th.target.d, emo('🍌', 30, -110)));

  R.lanes.forEach(l => put(l.p, l.d, (x, y, u) => {
    const running = R.phase === 'run' || R.phase === 'entry';
    const fallen = l.fall > 0 && l.fallType === 'jockey';
    const hop = l.jump > 0 ? Math.sin((1 - l.jump / 0.45) * Math.PI) * 10 * u : 0;
    const air = airOf(l), lift = air ? air.h * H * (l.fallType === 'tornado' ? 0.24 : 0.34) : 0;
    c.fillStyle = 'rgba(30,15,5,.35)'; c.beginPath(); c.ellipse(x, y, 22 * u * (air ? 0.6 : 1), 3.5 * u, 0, 0, 7); c.fill();
    if (l.rage > 0) { c.save(); c.translate(x, y); drawRage(c, u); c.restore(); }
    if (air) x += air.sway * u;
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
    c.translate(x, y - 16 * u - hop - lift); c.scale(u * (air ? air.size : 1), u * (air ? air.size : 1));
    if (air) c.rotate(air.rot); else if (l.fall > 0) c.rotate(l.fallType === 'spin' || l.fallType === 'boom' ? R.t * 10 : Math.sin(R.t * 30) * 0.1);
    drawHorse(c, l.horse, l.gait, { noJockey: fallen, idle: !running, size: 360 });
    c.restore();
    if (fallen) { c.save(); c.translate(x - (20 + (2.2 - l.fall) * 14) * u, y - 8 * u); c.scale(u, u); c.rotate(R.t * 9); drawRider(c, withDefaults(l.horse)); c.restore(); }
    // 番号と名前
    const ty = Math.max(16, y - 46 * u - hop - lift);
    c.fillStyle = l.horse.color; c.strokeStyle = INK; c.lineWidth = 2;
    c.beginPath(); c.arc(x - 3 * u, ty, 14, 0, 7); c.fill(); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '15px "Reggae One", sans-serif'; c.fillStyle = contrast(l.horse.color); c.fillText(l.no, x - 3 * u, ty + 1);
    c.textAlign = 'left'; c.lineWidth = 4; c.strokeStyle = INK; c.fillStyle = l.rank ? '#ffd60a' : '#fff';
    const tag = (l.rank ? `${l.rank}着 ` : '') + l.name + (l.item && !l.rank ? ' ' + ITEMS[l.item].e : '');
    c.strokeText(tag, x - 3 * u + 18, ty + 1); c.fillText(tag, x - 3 * u + 18, ty + 1);
  }));
  if (R.twister) put(R.twister.p, R.twister.d, (x, y, u) => { c.save(); c.translate(x, y); drawTwister(c, u * 0.95); c.restore(); });
  items.sort((a, b) => a.y - b.y).forEach(i => i.draw());
  rail(H * 0.95, 1.6);
  if (moving) { // 画面を横切るスピード線
    c.lineCap = 'round';
    for (let i = 0; i < 18; i++) {
      const len = 70 + (i * 53) % 150;
      const x = W + len - ((scroll * (1.7 + (i % 3) * 0.3) + i * 173) % (W + len * 2));
      const y = H * 0.12 + (i * 131) % Math.round(H * 0.82);
      c.strokeStyle = `rgba(255,255,255,${0.18 + (i % 4) * 0.08})`; c.lineWidth = 1.5 + (i % 3);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke();
    }
  }
  // 地響きの描き文字
  if (R.phase === 'run') {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (let k = 0; k < 4; k++) {
      const shake = Math.sin(R.t * 34 + k * 2) * 3;
      c.save(); c.translate(W * (0.07 + k * 0.085) + shake, H * (0.87 - k * 0.028) - shake); c.rotate(-0.28);
      c.font = `${Math.round((34 + k * 7) * Math.min(1, H / 450))}px "Reggae One", sans-serif`; c.lineWidth = 9; c.strokeStyle = INK; c.fillStyle = goalClose ? '#ffd60a' : '#fff';
      c.strokeText('ド', 0, 0); c.fillText('ド', 0, 0); c.restore();
    }
    c.restore();
  }

  R.popups.forEach(p => {
    const k = (R.t - p.t0) / 1.4;
    c.globalAlpha = clamp(1 - k, 0, 1);
    c.font = '24px "Reggae One", sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = INK;
    const x = clamp(sx(p.l.p), 130, W - 130), y = sy(p.l.d) - 56 * unit(p.l.d) - k * 24;
    c.strokeText(p.text, x, y); c.fillStyle = p.color; c.fillText(p.text, x, y);
    c.globalAlpha = 1;
  });

  // 中継テロップ
  const top = ord[0];
  c.save(); if (H < 480) c.scale(0.85, 0.85);
  c.fillStyle = 'rgba(20,16,40,.88)'; c.fillRect(10, 10, W * 0.62, 62);
  c.fillStyle = '#d62828'; c.fillRect(10, 10, 10, 62);
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillStyle = '#ffd166'; c.font = '18px "Reggae One", sans-serif';
  c.fillText(goalClose ? '最後の直線!!' : `残り ${Math.max(0, Math.round((1 - lead) * 100))}%`, 30, 28);
  c.fillStyle = '#fff'; c.font = '22px "Reggae One", sans-serif'; c.fillText(`先頭 ${top.no}番 ${top.horse.name}`, 30, 54, W * 0.62 - 30);
  c.restore();
  if (R.phase === 'entry') {
    c.font = '34px "Reggae One", sans-serif'; c.lineWidth = 7; c.strokeStyle = INK; c.fillStyle = '#ffd60a'; c.textAlign = 'center';
    c.strokeText('各馬ゲートイン…', W / 2, H * 0.38); c.fillText('各馬ゲートイン…', W / 2, H * 0.38);
  }
  composite();
}
/* 縦画面: 上に中継画面、下にサーキット。それ以外: 全面サーキットの中央に中継画面 */
function composite() {
  const c = R.ctx, cw = c.canvas.width, ch = c.canvas.height, map = R.mapCtx.canvas, tv = R.tvCtx.canvas;
  if (R.split) {
    const y = R.tvTop + tv.height; // ここから下がサーキット
    c.drawImage(map, (cw - map.width) / 2, y + (ch - y - map.height) / 2);
    c.fillStyle = '#16121c'; c.fillRect(0, 0, cw, y);
    c.drawImage(tv, 0, R.tvTop);
    c.fillStyle = '#ffd60a'; c.fillRect(0, y - 2, cw, 5);
    return;
  }
  c.drawImage(map, (cw - map.width) / 2, (ch - map.height) / 2);
  const x = Math.round((cw - tv.width) / 2), y = Math.round((ch - tv.height) / 2);
  c.save();
  c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 24;
  c.fillStyle = '#16121c'; c.fillRect(x - 6, y - 6, tv.width + 12, tv.height + 12);
  c.restore();
  c.drawImage(tv, x, y);
  c.strokeStyle = '#ffd60a'; c.lineWidth = 4; c.strokeRect(x - 2, y - 2, tv.width + 4, tv.height + 4);
}
