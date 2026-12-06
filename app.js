/* Två sätt att sortera — samma bär, två olika högar.
   Barnet väljer korguppsättning (färg eller storlek), sorterar åtta bär med
   drag eller tryck, och ser sedan att exakt samma bär hamnar i andra högar när
   man byter grund. Ingen timer, inga minuspoäng: fel korg ger ett vänligt nej,
   efter två försök lyser rätt korg, och alla bär hamnar alltid i korg. */
'use strict';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const live = document.getElementById('sr');

/* Skolappar's snippet (class mode): one game – the same eight berries sorted both ways – is a
   round; its result is the share of the 16 placements that were right at the first try. */
const report = (name, value) => window.skolappar?.event(name, value);
let rundaMiss = 0;

const FARG = {
  rod: { namn: 'rött bär', f: '#d8423f', d: '#9d2626', l: '#f4908c' },
  bla: { namn: 'blått bär', f: '#5a6ac8', d: '#39418f', l: '#9aa8f0' }
};

const MODES = {
  farg: {
    rubrik: 'EFTER FÄRG', sag: 'Sortera efter färg!',
    korgar: [
      { key: 'rod', etikett: 'RÖD', f: FARG.rod.f, d: FARG.rod.d, l: FARG.rod.l, namn: 'den röda korgen' },
      { key: 'bla', etikett: 'BLÅ', f: FARG.bla.f, d: FARG.bla.d, l: FARG.bla.l, namn: 'den blå korgen' }
    ]
  },
  storlek: {
    rubrik: 'EFTER STORLEK', sag: 'Sortera efter storlek!',
    korgar: [
      { key: 'liten', etikett: 'LITEN', f: '#e8bd8a', d: '#a8743f', l: '#fff2dc', namn: 'den lilla korgen' },
      { key: 'stor', etikett: 'STOR', f: '#d09a63', d: '#8a5a35', l: '#f6d7ad', namn: 'den stora korgen' }
    ]
  }
};

const COL = {
  sky1: '#a9dcf2', sky2: '#d9f1f8', sky3: '#eefaf2',
  hill1: '#b6e0b8', hill2: '#cdebc6',
  grass: '#7cb86a', grassD: '#67a55c', grassL: '#93cb7c',
  pine: '#3f7a54', pineD: '#2f6042', pineL: '#5b9a6c',
  trunk: '#8a5a35',
  moss: '#a9d78f',
  wood: '#d09a63', woodD: '#a8743f', woodL: '#e8bd8a',
  ink: '#3f4b58', dim: '#6f7d88', cream: '#fffdf7',
  star: '#f7c948', starD: '#dfa616',
  mint: '#6cc3ae', mintD: '#419c87',
  mat: '#f6ecd8', matD: '#e2d3b6'
};

let W = 0, H = 0, DPR = 1, U = 1;
const L = {
  gy: 0, bTop: 0, bW: 0, bh: 0, baskets: [], itemR: 30, slots: [],
  kW: 100, kottenX: 0, kottenY: 0,
  playR: 60, playX: 0, playY: 0,
  repR: 26, repX: 0, repY: 0,
  againX: 0, againY: 0,
  bubble: { x: 0, y: 0, w: 0, h: 0 },
  cards: [], panW: 0, panH: 0, panY: 0
};

const G = {
  screen: 'intro',          // intro | val | spel | byt | jamfor
  mode: null, first: null,
  t: 0, last: 0,
  items: [], nextId: 1, sel: null, drag: null, hoverK: -1,
  stars: 0, fel: {}, glowK: -1, glowT: 0, wrongT: 0, shakeK: -1,
  sparks: [], confetti: [], pendingT: 0, pendingFn: null,
  bytT: 0, klarT: 0, mening: '', saidAt: -9
};

/* ---------------- små hjälpmedel ---------------- */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function rr(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(cx, cy, rx, ry, col, rot) {
  ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), rot || 0, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
}
function ci(cx, cy, r, col) { ctx.beginPath(); ctx.arc(cx, cy, Math.abs(r), 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }
function star(cx, cy, r, col, col2) {
  ctx.save(); ctx.translate(cx, cy); ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.46 : r;
    i ? ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  ctx.lineWidth = Math.max(1.5, r * 0.13); ctx.strokeStyle = col2 || col; ctx.stroke();
  ctx.restore();
}
function text(str, x, y, size, col, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
}
function fitText(str, x, y, size, maxW, col, align, weight) {
  let s = size;
  const set = () => { ctx.font = (weight || 'bold') + ' ' + Math.round(s) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif'; };
  set();
  while (ctx.measureText(str).width > maxW && s > 11) { s -= 1; set(); }
  text(str, x, y, s, col, align, weight);
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const sfx = {
  pick: () => tone(620, 0.07, 'sine', 0.035, 0, 760),
  plopp: () => { tone(420, 0.10, 'sine', 0.05, 0, 620); tone(880, 0.09, 'triangle', 0.02, 0.05); },
  wrong: () => { tone(300, 0.15, 'sine', 0.04, 0, 225); tone(215, 0.18, 'sine', 0.035, 0.12, 175); },
  star: () => { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.05, i * 0.09)); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.12)); }
};

/* ---------------- röst ---------------- */
let röst = null;
function say(str, now) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}

/* ---------------- layout ---------------- */
function layout() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(300, window.innerWidth);
  H = Math.max(300, window.innerHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

  const porträtt = H > W;
  U = clamp(Math.min(W, H) / 760, 0.62, 1.3);

  L.bTop = Math.round(H * (porträtt ? 0.655 : 0.660));
  L.gy = L.bTop;
  L.bW = Math.min(W * 0.30, 250, H * 0.34);
  L.bh = Math.min(H * 0.225, W * 0.30, 240);
  const gap = L.bW * 1.10;
  L.baskets = [0, 1].map(i => ({
    x: W * 0.5 + (i - 0.5) * gap, ytop: L.bTop, w: L.bW, h: L.bh
  }));

  L.itemR = clamp(Math.min(W, H) * 0.045, 19, 36);

  const topBar = Math.max(78, H * 0.145);
  const trayTop = topBar + 16 * U;
  const trayBot = L.bTop - 22 * U;
  const marg = Math.min(W * 0.05, 26);
  const stepX = Math.min(164, (W - 2 * marg - 4 * L.itemR) / 3);
  L.slots = [];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      L.slots.push({
        x: W * 0.5 + (c - 1.5) * stepX,
        y: trayTop + (r + 0.5) * (trayBot - trayTop) / 2
      });
    }
  }

  L.kW = clamp(Math.min(W, H) * 0.145, 62, 120);
  L.kottenX = W * 0.925;
  L.kottenY = L.gy;

  L.playR = clamp(Math.min(W, H) * 0.090, 42, 70);
  L.playX = W * 0.5;
  L.playY = Math.min(H * 0.58, L.gy - L.playR - 18);

  L.repR = clamp(Math.min(W, H) * 0.042, 22, 34);
  L.repX = W - L.repR - 12 * U;
  L.repY = L.repR + 10 * U;

  L.againX = W * 0.5;
  L.againY = H * (porträtt ? 0.84 : 0.86);

  /* Kottens hörn (80×80 uppe till vänster) ska vara tomt: på smala skärmar hålls bubblan
     innanför x=80 i stället för att växa in i hörnet */
  const bubW = Math.min(W * 0.70, 700, W - 164);
  L.bubble = { x: W * 0.5 - bubW / 2, y: H * 0.026, w: bubW, h: clamp(H * 0.075, 50, 78) };

  const cw = Math.min((W - 3 * 14 * U) / 2, 300, H * 0.34);
  const ch = Math.min(H * 0.38, 330);
  const cy = Math.max(topBar + 18, H * 0.21);
  L.cards = [0, 1].map(i => ({
    x: W * 0.5 + (i - 0.5) * (cw + 14 * U) - cw / 2,
    y: cy, w: cw, h: ch
  }));

  L.panW = Math.min((W - 3 * 14 * U) / 2, 340);
  L.panH = Math.min(H * 0.44, 340);
  L.panY = Math.max(topBar + 22, H * 0.30);
}

/* ---------------- bären ---------------- */
function makeItems() {
  const kombos = [
    { rod: true, stor: false }, { rod: true, stor: false },
    { rod: false, stor: false }, { rod: false, stor: false },
    { rod: true, stor: true }, { rod: true, stor: true },
    { rod: false, stor: true }, { rod: false, stor: true }
  ];
  G.items = kombos.map((k, i) => ({
    id: i + 1, rod: k.rod, stor: k.stor, slot: 0, korg: null, kslot: 0, pop: 0, x: null, y: null
  }));
}
function shuffleSlots() {
  const idx = G.items.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    const t = idx[i]; idx[i] = idx[j]; idx[j] = t;
  }
  G.items.forEach((b, i) => { b.slot = idx[i]; b.korg = null; b.korgSlot = 0; b.pop = 0; b.x = null; b.y = null; });
}
function itemHome(b) { return L.slots[b.slot] || { x: W * 0.5, y: H * 0.4 }; }
function itemPos(b) {
  if (b.x != null && b.y != null) return { x: b.x, y: b.y };
  return itemHome(b);
}
function itemRadius(b) { return b.stor ? L.itemR : L.itemR * 0.64; }

function korgFack(k, slot) {
  const b = L.baskets[k];
  const col = slot % 2, rad = (slot / 2) | 0;
  return {
    x: b.x + (col - 0.5) * b.w * 0.42,
    y: b.ytop + b.h * (0.155 + rad * 0.135)
  };
}
function desc(b) {
  return (b.stor ? 'stort ' : 'litet ') + (b.rod ? 'rött' : 'blått') + ' bär';
}
function correctK(b) {
  return G.mode === 'farg' ? (b.rod ? 0 : 1) : (b.stor ? 1 : 0);
}

/* ---------------- flöde ---------------- */
function startSpel() {
  audio();
  G.stars = 0; G.first = null; G.mode = null;
  G.sparks = []; G.confetti = []; G.pendingT = 0; G.pendingFn = null;
  G.sel = null; G.drag = null; G.fel = {}; G.glowK = -1; G.glowT = 0;
  G.wrongT = 0; G.shakeK = -1; G.bytT = 0; G.klarT = 0;
  makeItems();
  shuffleSlots();
  G.mening = '';
  rundaMiss = 0;
  report('round_start');
  goVal(true);
}
function goVal(first) {
  G.screen = 'val';
  G.mode = null;
  G.sel = null; G.drag = null; G.pendingT = 0; G.pendingFn = null;
  G.glowK = -1; G.glowT = 0;
  say(first ? 'Sortera bären på två sätt!' : 'Välj ett sätt till!', true);
}
function startSort(mode) {
  G.mode = mode;
  G.screen = 'spel';
  G.first = G.first || mode;
  shuffleSlots();
  G.sel = null; G.drag = null; G.hoverK = -1; G.fel = {};
  G.glowK = -1; G.glowT = 0; G.pendingT = 0; G.pendingFn = null;
  G.bytT = 0;
  say(MODES[mode].sag, true);
}
function annatMode() { return G.mode === 'farg' ? 'storlek' : 'farg'; }

function place(b, k) {
  if (b.korg != null) return;
  const korg = MODES[G.mode].korgar[k];
  if (!korg) return;
  if (correctK(b) === k) {
    b.korg = k;
    b.kslot = G.items.filter(x => x.korg === k).length;
    b.x = null; b.y = null; b.pop = 0;
    G.sel = null; G.wrongT = 0;
    sfx.plopp();
    gnistor(L.baskets[k].x, L.baskets[k].ytop + L.baskets[k].h * 0.24, 10, korg.l);
    const ord = G.mode === 'farg' ? (b.rod ? 'Rött!' : 'Blått!') : (b.stor ? 'Stort!' : 'Litet!');
    say(ord);
    if (G.items.every(x => x.korg != null)) {
      G.pendingT = 0.85;
      G.pendingFn = nästaSteg;
    }
  } else {
    b.x = null; b.y = null;
    G.sel = null;
    G.wrongT = 0.7; G.shakeK = k;
    sfx.wrong();
    if (!G.fel[b.id]) rundaMiss++;
    report('hint');
    G.fel[b.id] = (G.fel[b.id] || 0) + 1;
    say('Nej, det här är ' + korg.namn + '.');
    if (G.fel[b.id] >= 2) { G.glowK = correctK(b); G.glowT = 6; }
  }
}

function nästaSteg() {
  if (G.mode === G.first) {
    // första sorteringen klar: samma bär ska sorteras på det andra sättet
    G.stars = 1;
    G.screen = 'byt';
    G.bytT = 0;
    G.sel = null;
    say('Samma bär! Nu sorterar vi efter ' + (annatMode() === 'farg' ? 'färg' : 'storlek') + '!', true);
  } else {
    G.stars = 3;
    G.screen = 'jamfor';
    report('round_done', Math.round(100 * (16 - rundaMiss) / 16));
    G.klarT = 0;
    konfetti();
    sfx.win();
    say('Titta! Samma bär, men andra högar!', true);
  }
}

/* ---------------- rita bär ---------------- */
function drawBär(b, x, y, r, t, glöd, skugga) {
  const F = b.rod ? FARG.rod : FARG.bla;
  ctx.save();
  if (skugga) {
    ctx.globalAlpha = 0.16;
    el(x, y + r * 1.02, r * 0.94, r * 0.28, '#2d4a2a');
    ctx.globalAlpha = 1;
  }
  if (glöd) {
    const g = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 2.1);
    g.addColorStop(0, 'rgba(255,246,200,.9)');
    g.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ci(x, y, r, F.d);
  ci(x - r * 0.03, y - r * 0.04, r * 0.93, F.f);
  el(x - r * 0.32, y - r * 0.36, r * 0.27, r * 0.17, 'rgba(255,255,255,.55)', -0.6);
  // stjälk och litet blad
  ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = Math.max(1.6, r * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + r * 0.05, y - r * 0.94); ctx.lineTo(x + r * 0.12, y - r * 1.22); ctx.stroke();
  el(x + r * 0.48, y - r * 1.02, r * 0.30, r * 0.15, COL.grass, 0.5);
  ctx.restore();
}

/* ---------------- korgar ---------------- */
function korgBak(b) {
  const hw = b.w / 2, yt = b.ytop, h = b.h;
  ctx.beginPath();
  ctx.moveTo(b.x - hw, yt);
  ctx.lineTo(b.x + hw, yt);
  ctx.lineTo(b.x + hw * 0.88, yt + h * 0.44);
  ctx.lineTo(b.x - hw * 0.88, yt + h * 0.44);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, yt, 0, yt + h * 0.44);
  g.addColorStop(0, '#4a3221');
  g.addColorStop(1, '#8a6039');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,206,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(b.x - hw + 5, yt + 3); ctx.lineTo(b.x + hw - 5, yt + 3); ctx.stroke();
}

function korgFram(b, korg, glöd, skaka) {
  const hw = b.w / 2, yt = b.ytop, h = b.h;
  ctx.save();
  ctx.translate(b.x + (skaka || 0), 0);
  const y0 = yt + h * 0.32, y1 = yt + h;
  ctx.beginPath();
  ctx.moveTo(-hw, y0); ctx.lineTo(hw, y0);
  ctx.lineTo(hw * 0.86, y1); ctx.lineTo(-hw * 0.86, y1);
  ctx.closePath();
  const g = ctx.createLinearGradient(-hw, 0, hw, 0);
  g.addColorStop(0, '#b7834f'); g.addColorStop(0.4, COL.wood); g.addColorStop(1, '#a77544');
  ctx.fillStyle = g; ctx.fill();

  ctx.save(); ctx.clip();
  ctx.strokeStyle = 'rgba(112,74,38,.30)'; ctx.lineWidth = Math.max(2, hw * 0.035);
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(i * hw * 0.28, y0); ctx.lineTo(i * hw * 0.245, y1); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,242,220,.28)'; ctx.lineWidth = Math.max(2, h * 0.026);
  for (let k = 1; k <= 3; k++) {
    const yy = y0 + (y1 - y0) * (k / 4);
    ctx.beginPath(); ctx.moveTo(-hw, yy); ctx.lineTo(hw, yy); ctx.stroke();
  }
  const gs = ctx.createLinearGradient(0, y1 - h * 0.18, 0, y1);
  gs.addColorStop(0, 'rgba(80,48,22,0)'); gs.addColorStop(1, 'rgba(80,48,22,.22)');
  ctx.fillStyle = gs; ctx.fillRect(-hw, y1 - h * 0.18, hw * 2, h * 0.18);
  ctx.restore();

  // storlekskorgarna får en rund symbol på framsidan: liten prick eller stor prick
  if (G.mode === 'storlek') {
    const sr = korg.key === 'stor' ? h * 0.105 : h * 0.055;
    const sy = y0 + (y1 - y0) * 0.56;
    ci(0, sy, sr, 'rgba(255,253,247,.92)');
    ctx.strokeStyle = korg.d; ctx.lineWidth = Math.max(2, sr * 0.14); ctx.stroke();
  }

  rr(-hw, y0 - h * 0.045, hw * 2, h * 0.115, h * 0.055);
  ctx.fillStyle = korg.f; ctx.fill();
  ctx.strokeStyle = korg.d; ctx.lineWidth = Math.max(2, h * 0.014); ctx.stroke();
  ctx.globalAlpha = 0.5;
  rr(-hw + hw * 0.06, y0 - h * 0.032, hw * 1.88, h * 0.035, h * 0.02);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.globalAlpha = 1;

  if (glöd > 0) {
    ctx.globalAlpha = glöd * (0.55 + 0.45 * Math.sin(G.t * 7));
    rr(-hw - 6, y0 - h * 0.10, hw * 2 + 12, y1 - y0 + h * 0.14, 22);
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 7; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawKorgIkon(korg, cx, cy, r) {
  if (G.mode === 'storlek') {
    const rad = korg.key === 'stor' ? r : r * 0.55;
    ci(cx, cy, rad, korg.key === 'stor' ? '#8a5a35' : '#a8743f');
    ci(cx - rad * 0.25, cy - rad * 0.28, rad * 0.30, 'rgba(255,255,255,.45)');
  } else {
    ci(cx, cy, r * 0.94, korg.f);
    ci(cx - r * 0.28, cy - r * 0.30, r * 0.26, 'rgba(255,255,255,.5)');
  }
}

function drawEtikett(b, korg, n) {
  const w = b.w * 0.92, h = Math.max(36, b.h * 0.20);
  const x = b.x - w / 2, y = b.ytop + b.h + Math.max(8, H * 0.010);
  ctx.globalAlpha = 0.95;
  rr(x, y, w, h, h * 0.32);
  ctx.fillStyle = 'rgba(255,253,247,.95)'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,75,88,.13)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.globalAlpha = 1;
  const r = Math.min(h * 0.30, w * 0.07);
  drawKorgIkon(korg, x + h * 0.52, y + h * 0.50, r);
  fitText(korg.etikett, x + h * 0.92, y + h * 0.52, h * 0.42, w - h * 1.35, COL.ink, 'left');
  if (n > 0) {
    ci(x + w - h * 0.36, y + h * 0.5, h * 0.30, korg.l);
    text(String(n), x + w - h * 0.36, y + h * 0.5 + 1, h * 0.36, korg.d);
  }
}

/* ---------------- landskap ---------------- */
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  g.addColorStop(0, COL.sky1); g.addColorStop(0.6, COL.sky2); g.addColorStop(1, COL.sky3);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 3; i++) {
    const cx = W * (0.16 + i * 0.34), cy = H * (0.10 + (i % 2) * 0.06);
    el(cx, cy, W * 0.10, H * 0.030, '#ffffff');
    el(cx + W * 0.06, cy + H * 0.010, W * 0.07, H * 0.024, '#ffffff');
    el(cx - W * 0.06, cy + H * 0.008, W * 0.06, H * 0.020, '#ffffff');
  }
  ctx.globalAlpha = 1;
}
function drawKullar() {
  el(W * 0.30, H * 0.735, W * 0.62, H * 0.24, COL.hill1);
  el(W * 0.78, H * 0.745, W * 0.55, H * 0.22, COL.hill2);
  ctx.fillStyle = COL.grass; ctx.fillRect(0, L.gy, W, H - L.gy);
  ctx.fillStyle = COL.grassL;
  ctx.beginPath();
  ctx.moveTo(0, L.gy + 6);
  for (let x = 0; x <= W; x += W / 8) ctx.lineTo(x, L.gy + 4 + Math.sin(x * 0.01) * 3);
  ctx.lineTo(W, L.gy + 18); ctx.lineTo(0, L.gy + 18); ctx.closePath(); ctx.fill();
}
function drawGran(x, gy, h, w) {
  ctx.fillStyle = COL.trunk;
  ctx.fillRect(x - w * 0.06, gy - h * 0.20, w * 0.12, h * 0.22);
  for (let i = 0; i < 3; i++) {
    const yy = gy - h * (0.18 + i * 0.24), ww = w * (0.92 - i * 0.22);
    ctx.beginPath();
    ctx.moveTo(x, yy - h * 0.30);
    ctx.lineTo(x + ww / 2, yy);
    ctx.lineTo(x - ww / 2, yy);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? COL.pine : COL.pineD; ctx.fill();
  }
}
function drawSkog() {
  drawGran(W * 0.08, L.gy + 2, H * 0.20, W * 0.10);
  drawGran(W * 0.20, L.gy + 1, H * 0.14, W * 0.07);
  drawGran(W * 0.93, L.gy + 1, H * 0.17, W * 0.085);
  ctx.fillStyle = COL.grassD;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 97) % 1000) / 1000 * W;
    const y = L.gy + 14 + ((i * 53) % 100) / 100 * (H - L.gy - 20);
    ctx.fillRect(x, y, 2 * U, 6 * U);
  }
}
function drawDuk() {
  // en mjuk duk under bären, så de ligger på något och inte i luften
  const top = (L.slots[0] ? L.slots[0].y : H * 0.3) - L.itemR * 1.55;
  const bot = (L.slots[5] ? L.slots[5].y : H * 0.45) + L.itemR * 1.5;
  const wid = Math.min(W * 0.94, 860);
  ctx.globalAlpha = 0.85;
  rr(W / 2 - wid / 2, top, wid, bot - top, Math.min(28, W * 0.03));
  ctx.fillStyle = COL.mat; ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = COL.matD; ctx.lineWidth = 3; ctx.stroke();
  ctx.globalAlpha = 0.5;
  rr(W / 2 - wid / 2 + 8, top + 8, wid - 16, 5, 3);
  ctx.fillStyle = '#fffdf7'; ctx.fill();
  ctx.globalAlpha = 1;
}
function drawVärld() {
  drawSky(); drawKullar(); drawSkog();
}

function drawKotten() {
  const w = L.kW;
  const bob = Math.sin(G.t * 2.2) * 2 * U;
  ctx.globalAlpha = 0.18;
  el(L.kottenX, L.kottenY + 2, w * 0.32, w * 0.10, '#2d4a2a');
  ctx.globalAlpha = 1;
  KOTTEN.drawAtFeet(ctx, L.kottenX, L.kottenY + bob, w, {});
}

/* ---------------- bubbla & knappar ---------------- */
function drawBubbla(str) {
  const b = L.bubble;
  ctx.globalAlpha = 0.96;
  rr(b.x, b.y, b.w, b.h, b.h * 0.34);
  ctx.fillStyle = COL.cream; ctx.fill();
  ctx.strokeStyle = 'rgba(63,75,88,.12)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 1;
  fitText(str, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h * 0.42, b.w - 28, COL.ink, 'center');
}
function drawHögtalare(x, y, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,253,247,.94)'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,75,88,.16)'; ctx.lineWidth = 2; ctx.stroke();
  const s = r * 0.46;
  ctx.fillStyle = COL.ink;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.85, y - s * 0.35);
  ctx.lineTo(x - s * 0.30, y - s * 0.35);
  ctx.lineTo(x + s * 0.18, y - s * 0.85);
  ctx.lineTo(x + s * 0.18, y + s * 0.85);
  ctx.lineTo(x - s * 0.30, y + s * 0.35);
  ctx.lineTo(x - s * 0.85, y + s * 0.35);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.ink; ctx.lineWidth = Math.max(2, r * 0.09); ctx.lineCap = 'round';
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath(); ctx.arc(x + s * 0.28, y, s * (0.42 + i * 0.34), -0.9, 0.9); ctx.stroke();
  }
  ctx.restore();
}
function drawVidare(cx, cy, r, typ, etikett) {
  const puls = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.globalAlpha = 0.22; ci(cx, cy + r * 0.10, r * puls * 1.03, '#2f6042'); ctx.globalAlpha = 1;
  ci(cx, cy, r * puls, COL.mint);
  ctx.strokeStyle = COL.mintD; ctx.lineWidth = Math.max(3, r * 0.07); ctx.stroke();
  const s = r * 0.40;
  ctx.fillStyle = COL.cream;
  if (typ === 'play') {
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.55, cy - s);
    ctx.lineTo(cx + s * 1.0, cy);
    ctx.lineTo(cx - s * 0.55, cy + s);
    ctx.closePath(); ctx.fill();
  } else if (typ === 'again') {
    ctx.beginPath(); ctx.arc(cx, cy, s * 0.9, -Math.PI * 0.35, Math.PI * 1.25);
    ctx.lineWidth = Math.max(3, s * 0.42); ctx.strokeStyle = COL.cream; ctx.stroke();
    const a = -Math.PI * 0.35;
    const ex = cx + Math.cos(a) * s * 0.9, ey = cy + Math.sin(a) * s * 0.9;
    ctx.beginPath();
    ctx.moveTo(ex - s * 0.42, ey - s * 0.10);
    ctx.lineTo(ex + s * 0.34, ey + s * 0.10);
    ctx.lineTo(ex - s * 0.06, ey + s * 0.52);
    ctx.closePath(); ctx.fillStyle = COL.cream; ctx.fill();
  }
  ctx.restore();
  if (etikett) {
    const fs = clamp(13 * U, 12, 16);
    text(etikett, 0, 0, fs, COL.ink, 'center'); // bara för att mäta
    const tw = ctx.measureText(etikett).width + 22 * U;
    const ty = cy + r * puls + 14 * U;
    ctx.globalAlpha = 0.92;
    rr(cx - tw / 2, ty - fs * 0.86, tw, fs * 1.72, fs * 0.86);
    ctx.fillStyle = COL.cream; ctx.fill();
    ctx.globalAlpha = 1;
    text(etikett, cx, ty + 1, fs, COL.ink, 'center');
  }
  return { x: cx, y: cy, r: r * 1.25 };
}

/* ---------------- små korgar (val & jämförelse) ---------------- */
function drawMiniKorg(cx, cyTop, w, h, rim, kind, ljus) {
  const hw = w / 2;
  // öppning
  ctx.beginPath();
  ctx.moveTo(cx - hw, cyTop);
  ctx.lineTo(cx + hw, cyTop);
  ctx.lineTo(cx + hw * 0.84, cyTop + h * 0.62);
  ctx.lineTo(cx - hw * 0.84, cyTop + h * 0.62);
  ctx.closePath();
  ctx.fillStyle = '#5a3f28'; ctx.fill();
  // bär i korgen
  const rr2 = kind === 'liten' ? w * 0.060 : w * 0.095;
  const pos = [[-0.30, 0.15], [-0.10, 0.15], [0.10, 0.15], [0.30, 0.15]];
  pos.forEach((p, i) => {
    // färgkorgarna visar sin färg; storlekskorgarna samma blandade bär som spelet
    const col = kind === 'rod' ? FARG.rod : kind === 'bla' ? FARG.bla : (i % 2 ? FARG.bla : FARG.rod);
    ci(cx + p[0] * w, cyTop + p[1] * h, rr2, col.d);
    ci(cx + p[0] * w - rr2 * 0.08, cyTop + p[1] * h - rr2 * 0.08, rr2 * 0.9, col.f);
  });
  // framsida
  ctx.beginPath();
  ctx.moveTo(cx - hw, cyTop + h * 0.40);
  ctx.lineTo(cx + hw, cyTop + h * 0.40);
  ctx.lineTo(cx + hw * 0.84, cyTop + h);
  ctx.lineTo(cx - hw * 0.84, cyTop + h);
  ctx.closePath();
  ctx.fillStyle = COL.wood; ctx.fill();
  ctx.strokeStyle = 'rgba(112,74,38,.30)'; ctx.lineWidth = 1.4;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * hw * 0.3, cyTop + h * 0.40);
    ctx.lineTo(cx + i * hw * 0.26, cyTop + h);
    ctx.stroke();
  }
  // kant
  rr(cx - hw, cyTop + h * 0.34, hw * 2, h * 0.13, h * 0.06);
  ctx.fillStyle = rim; ctx.fill();
  ctx.strokeStyle = 'rgba(90,60,30,.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  if (ljus) {
    ctx.globalAlpha = ljus * (0.5 + 0.5 * Math.sin(G.t * 6));
    rr(cx - hw - 5, cyTop + h * 0.30, hw * 2 + 10, h * 1.02, 16);
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 5; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function drawKort(card, i) {
  const mode = i === 0 ? 'farg' : 'storlek';
  const M = MODES[mode];
  rr(card.x, card.y, card.w, card.h, Math.min(24, card.w * 0.10));
  ctx.fillStyle = 'rgba(255,253,247,.95)'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,75,88,.14)'; ctx.lineWidth = 2; ctx.stroke();

  // pulsande ring: visar att kortet går att trycka på
  const pul = 0.5 + 0.5 * Math.sin(G.t * 3.2 + i);
  ctx.globalAlpha = 0.25 + 0.35 * pul;
  rr(card.x + 4, card.y + 4, card.w - 8, card.h - 8, Math.min(22, card.w * 0.09));
  ctx.strokeStyle = mode === 'farg' ? FARG.rod.f : COL.mintD;
  ctx.lineWidth = 4; ctx.stroke();
  ctx.globalAlpha = 1;

  const iw = card.w * 0.72, ih = iw * 0.62;
  const baseY = card.y + card.h * 0.15;
  drawMiniKorg(card.x + card.w * 0.30, baseY, iw * 0.44, ih, M.korgar[0].f, M.korgar[0].key, 0);
  drawMiniKorg(card.x + card.w * 0.70, baseY, iw * 0.44, ih, M.korgar[1].f, M.korgar[1].key, 0);

  fitText(M.rubrik, card.x + card.w / 2, card.y + card.h * 0.76, card.h * 0.115, card.w - 20, COL.ink, 'center');
  fitText(mode === 'farg' ? 'samma färg i samma korg' : 'små för sig, stora för sig',
    card.x + card.w / 2, card.y + card.h * 0.88, card.h * 0.060, card.w - 22, COL.dim, 'center', 'normal');
}

/* ---------------- skärmar ---------------- */
function drawIntro() {
  drawVärld();
  drawKotten();
  drawDuk();
  // fyra bär som smakprov på duken
  const y = L.slots[1] ? L.slots[1].y : H * 0.30;
  for (let i = 0; i < 4; i++) {
    const b = { rod: i < 2, stor: i % 2 === 0 };
    drawBär(b, W / 2 + (i - 1.5) * L.itemR * 2.1, y, L.itemR * 0.9, G.t, false, true);
  }
  fitText('TVÅ SÄTT ATT SORTERA', W * 0.5, H * 0.115, clamp(W * 0.062, 24, 52), W * 0.92, COL.ink, 'center');
  fitText('samma bär – andra högar', W * 0.5, H * 0.115 + clamp(W * 0.055, 22, 40), clamp(W * 0.030, 13, 22), W * 0.92, COL.dim, 'center', 'normal');
  drawVidare(L.playX, L.playY, L.playR, 'play', 'BÖRJA');
}

function drawVal() {
  drawVärld();
  drawKotten();
  drawBubbla('Efter färg eller storlek?');
  for (let i = 0; i < 2; i++) drawKort(L.cards[i], i);
}

function drawSpel() {
  drawVärld();
  drawDuk();
  const antal = [0, 0];
  for (const b of G.items) if (b.korg != null) antal[b.korg]++;

  for (let i = 0; i < 2; i++) korgBak(L.baskets[i]);
  for (const b of G.items) {
    if (b.korg == null) continue;
    const p = korgFack(b.korg, b.kslot);
    drawBär(b, p.x, p.y, itemRadius(b) * 0.78, G.t, false, false);
  }
  const skaka = (i) => G.shakeK === i && G.wrongT > 0
    ? Math.sin(G.t * 60) * 8 * U * clamp(G.wrongT / 0.6, 0, 1) : 0;
  for (let i = 0; i < 2; i++) {
    const korg = MODES[G.mode].korgar[i];
    const glöd = (G.glowT > 0 && G.glowK === i) ? clamp(G.glowT / 2, 0, 1) : 0;
    korgFram(L.baskets[i], korg, glöd, skaka(i));
  }
  for (let i = 0; i < 2; i++) drawEtikett(L.baskets[i], MODES[G.mode].korgar[i], antal[i]);

  // bär kvar på duken
  for (const b of G.items) {
    if (b.korg != null) continue;
    const p = itemPos(b);
    const ärDrag = G.drag && G.drag.id === b.id;
    const ärVald = G.sel === b.id;
    const glöd = ärVald || (G.glowT > 0 && G.glowK === correctK(b) && G.fel[b.id] >= 2);
    const lyft = ärDrag ? 1.20 : ärVald ? 1.10 : 1;
    drawBär(b, p.x, p.y - (ärVald && !ärDrag ? 6 * U + Math.sin(G.t * 5) * 2 : 0),
      itemRadius(b) * lyft, G.t, !!glöd, true);
  }

  drawKotten();
  drawBubbla(G.mening || MODES[G.mode].sag);
  drawHögtalare(L.repX, L.repY, L.repR);
}

function drawByt() {
  drawVärld();
  drawKotten();
  const p = clamp(G.bytT / 0.35, 0, 1);
  ctx.globalAlpha = p;
  fitText('SAMMA BÄR', W * 0.5, H * 0.36, clamp(W * 0.075, 26, 64), W * 0.92, COL.ink, 'center');
  fitText('nu sorterar vi efter ' + (annatMode() === 'farg' ? 'färg' : 'storlek'),
    W * 0.5, H * 0.44, clamp(W * 0.034, 14, 26), W * 0.92, COL.dim, 'center', 'normal');
  ctx.globalAlpha = 1;
  drawVidare(W * 0.5, Math.min(H * 0.66, L.gy - 50), L.playR * 0.62, 'play', 'nästa');
}

function drawJamfor() {
  drawVärld();
  drawBubbla('Samma bär – andra högar!');
  const p = clamp(G.klarT / 0.4, 0, 1);
  ctx.globalAlpha = p;
  for (let i = 0; i < 3; i++) {
    const r = clamp(W * 0.024, 11, 22) * (1 + 0.05 * Math.sin(G.t * 5 + i));
    star(W * 0.5 + (i - 1) * clamp(W * 0.07, 34, 56), L.panY - 26, r, COL.star, COL.starD);
  }
  const modes = ['farg', 'storlek'];
  for (let i = 0; i < 2; i++) {
    const x = W * 0.5 + (i - 0.5) * (L.panW + 14 * U) - L.panW / 2;
    const y = L.panY;
    rr(x, y, L.panW, L.panH, 20);
    ctx.fillStyle = 'rgba(255,253,247,.93)'; ctx.fill();
    ctx.strokeStyle = 'rgba(63,75,88,.14)'; ctx.lineWidth = 2; ctx.stroke();
    const M = MODES[modes[i]];
    fitText(M.rubrik, x + L.panW / 2, y + L.panH * 0.11, L.panH * 0.072, L.panW - 20, COL.ink, 'center');
    const kw = L.panW * 0.34, kh = kw * 0.80;
    drawMiniKorg(x + L.panW * 0.27, y + L.panH * 0.24, kw, kh, M.korgar[0].f, M.korgar[0].key, 0);
    drawMiniKorg(x + L.panW * 0.73, y + L.panH * 0.24, kw, kh, M.korgar[1].f, M.korgar[1].key, 0);
    fitText(M.korgar[0].etikett, x + L.panW * 0.27, y + L.panH * 0.76, L.panH * 0.062, kw * 1.2, COL.ink, 'center');
    fitText(M.korgar[1].etikett, x + L.panW * 0.73, y + L.panH * 0.76, L.panH * 0.062, kw * 1.2, COL.ink, 'center');
    fitText(modes[i] === 'farg' ? '4 röda · 4 blå' : '4 små · 4 stora',
      x + L.panW / 2, y + L.panH * 0.90, L.panH * 0.052, L.panW - 24, COL.dim, 'center', 'normal');
  }
  ctx.globalAlpha = 1;
  drawVidare(L.againX, L.againY, L.playR * 0.78, 'again', 'en gång till');
}

function draw() {
  try {
    if (G.screen === 'intro') { drawIntro(); return; }
    if (G.screen === 'val') { drawVal(); }
    else if (G.screen === 'spel') { drawSpel(); }
    else if (G.screen === 'byt') { drawByt(); }
    else if (G.screen === 'jamfor') { drawJamfor(); }

    for (const s of G.sparks) {
      ctx.globalAlpha = clamp(s.life, 0, 1);
      ci(s.x, s.y, s.r, s.col);
    }
    ctx.globalAlpha = 1;
    for (const c of G.confetti) {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.globalAlpha = clamp(c.life / 2, 0, 1);
      ctx.fillStyle = c.col; ctx.fillRect(-4 * U, -7 * U, 8 * U, 14 * U);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } catch (err) {
    (window.__errs = window.__errs || []).push(String(err));
  }
}

/* ---------------- partiklar ---------------- */
function gnistor(x, y, n, col) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = (40 + Math.random() * 110) * U;
    G.sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, r: 2 + Math.random() * 4, col: col, life: 1 });
  }
}
function konfetti() {
  const cols = ['#f7c948', '#ef6f6f', '#6cc3ae', '#5a6ac8', '#f2a63c'];
  for (let i = 0; i < 70; i++) {
    G.confetti.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
      vx: (Math.random() - 0.5) * 60, vy: 70 + Math.random() * 130,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8,
      col: cols[(Math.random() * cols.length) | 0], life: 3.2 + Math.random() * 2
    });
  }
}

/* ---------------- uppdatering ---------------- */
function update(dt) {
  G.t += dt;
  if (G.wrongT > 0) G.wrongT -= dt;
  if (G.glowT > 0) G.glowT -= dt;
  if (G.pendingT > 0) {
    G.pendingT -= dt;
    if (G.pendingT <= 0 && G.pendingFn) { const f = G.pendingFn; G.pendingFn = null; f(); }
  }
  if (G.screen === 'byt') {
    G.bytT += dt;
    if (G.bytT > 3.4) startSort(annatMode());
  }
  if (G.screen === 'jamfor') G.klarT += dt;
  for (const b of G.items) if (b.pop < 1) b.pop = Math.min(1, b.pop + dt * 4);
  for (let i = G.sparks.length - 1; i >= 0; i--) {
    const s = G.sparks[i];
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 320 * dt; s.life -= dt * 1.6;
    if (s.life <= 0) G.sparks.splice(i, 1);
  }
  for (let i = G.confetti.length - 1; i >= 0; i--) {
    const c = G.confetti[i];
    c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 40 || c.life <= -2) G.confetti.splice(i, 1);
  }
}

/* ---------------- pek ---------------- */
function itemUnder(p) {
  let bäst = null, bästD = 1e9;
  for (const b of G.items) {
    if (b.korg != null) continue;
    const q = itemPos(b);
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const hit = Math.max(itemRadius(b) * 2.0, 42);
    if (d < hit && d < bästD) { bästD = d; bäst = b; }
  }
  return bäst;
}
function basketUnder(p) {
  let bäst = -1, bästD = 1e9;
  for (let i = 0; i < L.baskets.length; i++) {
    const b = L.baskets[i];
    if (Math.abs(p.x - b.x) <= b.w / 2 * 1.04 &&
        p.y >= b.ytop - b.h * 0.12 && p.y <= b.ytop + b.h * 1.06) {
      const d = Math.abs(p.x - b.x);
      if (d < bästD) { bästD = d; bäst = i; }
    }
  }
  return bäst;
}

function onDown(p) {
  audio();
  if (G.screen === 'intro') {
    if (Math.hypot(p.x - L.playX, p.y - L.playY) <= L.playR * 1.3) startSpel();
    return;
  }
  if (G.screen === 'val') {
    for (let i = 0; i < 2; i++) {
      const c = L.cards[i];
      if (p.x >= c.x && p.x <= c.x + c.w && p.y >= c.y && p.y <= c.y + c.h) {
        startSort(i === 0 ? 'farg' : 'storlek');
        return;
      }
    }
    return;
  }
  if (G.screen === 'byt') { startSort(annatMode()); return; }
  if (G.screen === 'jamfor') {
    if (Math.hypot(p.x - L.againX, p.y - L.againY) <= L.playR * 1.05) startSpel();
    return;
  }
  // spel
  if (Math.hypot(p.x - L.repX, p.y - L.repY) <= L.repR * 1.5) {
    say(G.mening || MODES[G.mode].sag, true);
    return;
  }
  const b = itemUnder(p);
  if (b) {
    G.sel = b.id;
    b.x = p.x; b.y = p.y;
    G.drag = { id: b.id, sx: p.x, sy: p.y, moved: false };
    sfx.pick();
    if (G.t - G.saidAt > 1.1) say(desc(b));
    return;
  }
  const k = basketUnder(p);
  if (k >= 0) {
    const it = G.items.find(x => x.id === G.sel && x.korg == null);
    if (it) place(it, k);
    else say(MODES[G.mode].korgar[k].namn + '.');
    return;
  }
  G.sel = null;
}

function onMove(p) {
  if (!G.drag) return;
  const b = G.items.find(x => x.id === G.drag.id);
  if (!b) { G.drag = null; return; }
  if (Math.hypot(p.x - G.drag.sx, p.y - G.drag.sy) > 6) G.drag.moved = true;
  b.x = p.x; b.y = p.y;
  G.hoverK = basketUnder({ x: b.x, y: b.y });
}

function onUp(p) {
  if (!G.drag) return;
  const b = G.items.find(x => x.id === G.drag.id);
  const flyttad = G.drag.moved;
  G.drag = null;
  if (!b) return;
  const k = basketUnder(p);
  if (k >= 0) place(b, k);
  else { b.x = null; b.y = null; }
  if (!flyttad) b.x = null, b.y = null;
  G.hoverK = -1;
}

function pt(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
cv.addEventListener('pointerdown', (e) => { const p = pt(e); onDown(p); }, { passive: true });
cv.addEventListener('pointermove', (e) => { const p = pt(e); onMove(p); }, { passive: true });
cv.addEventListener('pointerup', (e) => { const p = pt(e); onUp(p); }, { passive: true });
cv.addEventListener('pointercancel', () => {
  if (G.drag) {
    const b = G.items.find(x => x.id === G.drag.id);
    if (b) { b.x = null; b.y = null; }
    G.drag = null;
  }
  G.hoverK = -1;
}, { passive: true });

/* ---------------- loop ---------------- */
function frame(ts) {
  const dt = Math.min(0.05, (ts - G.last) / 1000 || 0.016);
  G.last = ts;
  if (W !== window.innerWidth || H !== window.innerHeight) { layout(); }
  try { update(dt); draw(); } catch (err) { (window.__errs = window.__errs || []).push(String(err)); }
  requestAnimationFrame(frame);
}

function resize() {
  layout();
  draw();
  if (G.screen === 'val' || G.screen === 'spel') {
    G.mening = G.mening || (G.screen === 'val' ? 'Efter färg eller storlek?' : MODES[G.mode].sag);
  }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));

/* ---------------- testkrok ---------------- */
function tryck(x, y) { onDown({ x: x, y: y }); onUp({ x: x, y: y }); }
window.__tv = {
  state() {
    return {
      screen: G.screen, mode: G.mode, first: G.first, stars: G.stars, sel: G.sel,
      mening: G.mening, klar: G.items.every(x => x.korg != null) && G.items.length === 8,
      korgar: G.mode ? MODES[G.mode].korgar.map(k => k.key) : [],
      items: G.items.map(b => ({ id: b.id, rod: b.rod, stor: b.stor, korg: b.korg, slot: b.slot })),
      errs: window.__errs || []
    };
  },
  play() { tryck(L.playX, L.playY); return this.state(); },
  choose(i) {
    if (G.screen !== 'val') return this.state();
    const c = L.cards[i];
    tryck(c.x + c.w / 2, c.y + c.h / 2);
    return this.state();
  },
  start(mode) { startSort(mode); return this.state(); },
  lay() {
    return {
      cards: L.cards.map(c => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 })),
      baskets: L.baskets.map(b => ({ x: b.x, y: b.ytop + b.h * 0.35 })),
      items: G.items.map(b => itemPos(b)),
      play: { x: L.playX, y: L.playY },
      again: { x: L.againX, y: L.againY }
    };
  },
  pos(id) { const b = G.items.find(x => x.id === id); return b ? itemPos(b) : null; },
  korgPos(i) { return { x: L.baskets[i].x, y: L.baskets[i].ytop + L.baskets[i].h * 0.35 }; },
  drag(id, k) {
    const b = G.items.find(x => x.id === id);
    if (!b) return { ok: false, skäl: 'inget bär' };
    const p = itemPos(b), q = this.korgPos(k);
    onDown(p);
    onMove({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
    onMove(q);
    onUp(q);
    return { ok: true, state: this.state() };
  },
  tapBasket(k) { const q = this.korgPos(k); tryck(q.x, q.y); return this.state(); },
  tapAt(x, y) { tryck(x, y); return this.state(); },
  step(ms) { const n = Math.max(1, Math.round(ms / 16)); for (let i = 0; i < n; i++) update(0.016); return this.state(); },
  auto() {
    const log = [];
    for (let guard = 0; guard < 60 && G.screen !== 'jamfor'; guard++) {
      if (G.screen === 'intro') { this.play(); log.push('intro→val'); continue; }
      if (G.screen === 'val') { this.choose(0); log.push('val→' + G.mode); continue; }
      if (G.screen === 'byt') { this.step(3600); log.push('byt→' + G.mode); continue; }
      const it = G.items.find(x => x.korg == null);
      if (!it) { this.step(1500); continue; }
      const k = G.mode === 'farg' ? (it.rod ? 0 : 1) : (it.stor ? 1 : 0);
      this.drag(it.id, k);
      this.step(300);
      log.push('bär ' + it.id + '→korg ' + k);
    }
    this.step(600);
    return { log: log, state: this.state() };
  }
};

/* ---------------- start ---------------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
layout();
makeItems();
shuffleSlots();
requestAnimationFrame((ts) => { G.last = ts; requestAnimationFrame(frame); });