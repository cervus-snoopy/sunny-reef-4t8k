// Sunspill Lagoon — a bright midday fishing game.
// Everything is drawn with Canvas 2D code and every sound is synthesized
// with WebAudio: no images, no fonts, no network requests, no library.
// The lagoon is a cross-section with three depth layers; you read the
// shadows swimming in each layer, pick a layer and a bait, cast, hook
// the bite, then fight the fish on a tension needle.

const W = 1280, H = 720;
const SURFACE = 216;                 // water line, design pixels
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || '';
let seed = (parseInt(params.get('seed') || '7', 10) >>> 0) || 7;
function rnd() {                     // mulberry32, so ?seed= is reproducible
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (a, b) => a + rnd() * (b - a);
const ri = (a, b) => Math.floor(rr(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

// ---------- the three layers ----------
const LAYERS = [
  { name: 'Sunlit Shallows', top: 232, bot: 368, tint: 'rgba(255,244,180,0.16)', label: '#fff3b0' },
  { name: 'Coral Shelf',     top: 368, bot: 528, tint: 'rgba(120,255,220,0.10)', label: '#b8ffe9' },
  { name: 'Blue Deep',       top: 528, bot: 694, tint: 'rgba(20,60,180,0.20)',   label: '#bcd8ff' },
];

// ---------- 18 species, six per layer ----------
// body/belly/fin colours, pattern, size in px, weight kg range, coin value,
// rarity weight (higher = commoner), fight strength 1..5.
const SPECIES = [
  // Sunlit Shallows
  { n: 'Lemon Sprat',     layer: 0, body: '#ffd93b', belly: '#fff6c9', fin: '#f2a81d', pat: 'stripe', size: 34, kg: [0.1, 0.4], coins: 8,   rare: 30, fight: 1 },
  { n: 'Peppermint Goby', layer: 0, body: '#ff6b6b', belly: '#ffe3e3', fin: '#c92a2a', pat: 'bands',  size: 38, kg: [0.2, 0.6], coins: 12,  rare: 26, fight: 1 },
  { n: 'Sky Damsel',      layer: 0, body: '#4dabf7', belly: '#d6ecff', fin: '#1971c2', pat: 'plain',  size: 42, kg: [0.2, 0.7], coins: 14,  rare: 24, fight: 2 },
  { n: 'Melon Wrasse',    layer: 0, body: '#69db7c', belly: '#e6ffe9', fin: '#2b8a3e', pat: 'spots',  size: 52, kg: [0.4, 1.1], coins: 20,  rare: 18, fight: 2 },
  { n: 'Coral Trout',     layer: 0, body: '#ffa94d', belly: '#fff0db', fin: '#e8590c', pat: 'spots',  size: 64, kg: [0.8, 2.0], coins: 32,  rare: 12, fight: 3 },
  { n: 'Golden Koi',      layer: 0, body: '#fab005', belly: '#fff9db', fin: '#f08c00', pat: 'patch',  size: 70, kg: [1.0, 2.6], coins: 90,  rare: 3,  fight: 3 },
  // Coral Shelf
  { n: 'Parrotfish',      layer: 1, body: '#20c997', belly: '#d3f9f0', fin: '#0b7285', pat: 'bands',  size: 66, kg: [0.9, 2.4], coins: 38,  rare: 22, fight: 3 },
  { n: 'Clown Trigger',   layer: 1, body: '#845ef7', belly: '#e5dbff', fin: '#5f3dc4', pat: 'spots',  size: 60, kg: [0.7, 1.8], coins: 42,  rare: 18, fight: 3 },
  { n: 'Mango Snapper',   layer: 1, body: '#ff8787', belly: '#ffe8e8', fin: '#d64545', pat: 'stripe', size: 78, kg: [1.2, 3.2], coins: 55,  rare: 15, fight: 4 },
  { n: 'Emperor Angel',   layer: 1, body: '#3b5bdb', belly: '#fff3bf', fin: '#fab005', pat: 'bands',  size: 72, kg: [1.0, 2.8], coins: 68,  rare: 10, fight: 4 },
  { n: 'Reef Shark Pup',  layer: 1, body: '#adb5bd', belly: '#f1f3f5', fin: '#868e96', pat: 'plain',  size: 96, kg: [2.0, 5.0], coins: 95,  rare: 6,  fight: 5 },
  { n: 'Rainbow Runner',  layer: 1, body: '#f06595', belly: '#ffe0ec', fin: '#a61e4d', pat: 'stripe', size: 84, kg: [1.4, 3.6], coins: 120, rare: 3,  fight: 5 },
  // Blue Deep
  { n: 'Lantern Cod',     layer: 2, body: '#748ffc', belly: '#dbe4ff', fin: '#4263eb', pat: 'spots',  size: 80, kg: [1.6, 4.2], coins: 85,  rare: 20, fight: 4 },
  { n: 'Violet Eel',      layer: 2, body: '#9775fa', belly: '#e5dbff', fin: '#7048e8', pat: 'eel',    size: 104, kg: [1.8, 4.6], coins: 105, rare: 15, fight: 4 },
  { n: 'Silver Barracuda',layer: 2, body: '#ced4da', belly: '#ffffff', fin: '#868e96', pat: 'stripe', size: 112, kg: [2.4, 6.0], coins: 140, rare: 11, fight: 5 },
  { n: 'Moonfin Tuna',    layer: 2, body: '#228be6', belly: '#e7f5ff', fin: '#1864ab', pat: 'plain',  size: 118, kg: [3.0, 7.5], coins: 175, rare: 8,  fight: 5 },
  { n: 'Crystal Squid',   layer: 2, body: '#99e9f2', belly: '#e3fafc', fin: '#3bc9db', pat: 'squid',  size: 92, kg: [1.2, 3.0], coins: 210, rare: 4,  fight: 4 },
  { n: 'Sunspill Marlin', layer: 2, body: '#15aabf', belly: '#fff3bf', fin: '#fab005', pat: 'marlin', size: 140, kg: [5.0, 12.0], coins: 340, rare: 2, fight: 5 },
];

const BAITS = [
  { n: 'Bread Crumb', desc: 'shallows love it', layerBonus: [1.6, 0.8, 0.4], rareBonus: 0 },
  { n: 'Pink Shrimp', desc: 'coral shelf favourite', layerBonus: [0.8, 1.7, 0.8], rareBonus: 0.4 },
  { n: 'Glow Squid',  desc: 'calls the deep up', layerBonus: [0.4, 0.9, 1.8], rareBonus: 1.0 },
];

const WEATHERS = [
  { n: 'Blazing Sun', icon: 'sun',   wind: 0,   bite: 1.0, rare: 0 },
  { n: 'Sea Breeze',  icon: 'wind',  wind: 46,  bite: 0.9, rare: 0.2 },
  { n: 'Passing Cloud', icon: 'cloud', wind: -30, bite: 1.15, rare: 0.5 },
  { n: 'Glitter Squall', icon: 'rain', wind: 70, bite: 1.3, rare: 1.0 },
];

// ---------- game state ----------
const G = {
  mode: 'title',            // title | aim | casting | waiting | bite | fight | catch | shop | journal | dayend
  t: 0, day: 1, clock: 10 * 60, // minutes; day runs 10:00 -> 18:00
  coins: 40, dayCoins: 0, quota: 320, combo: 0, bestCombo: 0,
  layer: 0, bait: 0, baitStock: [99, 3, 1],
  rod: 0, line: 0,          // upgrade tiers 0..2
  weather: WEATHERS[0], weatherTimer: 0,
  journal: new Set(), caughtLog: [], totalCaught: 0,
  power: 0, powerDir: 1, charging: false,
  bobber: null, hook: null, lineFish: null,
  waitTimer: 0, biteTimer: 0, nibble: 0,
  tension: 0, distance: 0, stamina: 0, surge: 0, surgeWarn: 0, jump: 0,
  catchCard: null, message: '', messageT: 0,
  muted: false, shake: 0, dayStars: 0,
};
const ROD_NAMES = ['Bamboo Rod', 'Carbon Rod', 'Sunspill Rod'];
const LINE_NAMES = ['Cotton Line', 'Braided Line', 'Titan Line'];
const ROD_COST = [0, 160, 420], LINE_COST = [0, 140, 380];

let fishes = [];            // ambient shadows swimming in the layers
let particles = [];
let floaters = [];          // rising text
let bubbles = [];
let buttons = [];           // rebuilt every frame: {x,y,w,h,label,fn,hot}

function say(msg) { G.message = msg; G.messageT = 3.2; statusEl.textContent = msg; }

function spawnFish() {
  fishes = [];
  for (let layer = 0; layer < 3; layer++) {
    const pool = SPECIES.map((s, i) => [s, i]).filter(([s]) => s.layer === layer);
    for (let k = 0; k < 5; k++) {
      const [sp, idx] = pool[ri(0, pool.length - 1)];
      fishes.push({
        sp, idx, layer,
        x: rr(420, 1220), y: rr(LAYERS[layer].top + 26, LAYERS[layer].bot - 26),
        dir: rnd() < 0.5 ? -1 : 1, speed: rr(14, 34), phase: rr(0, TAU),
        scale: rr(0.75, 1.15), state: 'swim', tx: 0, ty: 0,
      });
    }
  }
}
function newDay() {
  G.clock = 10 * 60; G.dayCoins = 0; G.combo = 0;
  G.quota = 320 + (G.day - 1) * 140;
  G.weather = WEATHERS[ri(0, WEATHERS.length - 1)];
  G.weatherTimer = rr(70, 110);
  spawnFish();
}
newDay();

// ---------- synthesized audio ----------
let AC = null, master = null;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = G.muted ? 0 : 0.5;
    master.connect(AC.destination);
    // gentle wave wash: looping filtered noise breathing in and out
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = AC.createGain(); g.gain.value = 0.045;
    const lfo = AC.createOscillator(); lfo.frequency.value = 0.14;
    const lg = AC.createGain(); lg.gain.value = 0.03;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(); lfo.start();
  } catch (e) { AC = null; }
  return AC;
}
function tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
  if (!audio() || G.muted) return;
  const t0 = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noiseHit(dur, freq, vol = 0.25, delay = 0) {
  if (!audio() || G.muted) return;
  const t0 = AC.currentTime + delay;
  const len = Math.floor(AC.sampleRate * dur), buf = AC.createBuffer(1, len, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start(t0);
}
const sfx = {
  cast() { noiseHit(0.35, 1400, 0.16); },
  splash() { noiseHit(0.3, 700, 0.3); tone(320, 0.18, 'sine', 0.12, -180); },
  nibble() { tone(880, 0.07, 'triangle', 0.12); },
  bite() { tone(1320, 0.12, 'square', 0.14); tone(1760, 0.16, 'square', 0.12, 0, 0.09); },
  hook() { tone(520, 0.15, 'triangle', 0.22, 420); noiseHit(0.2, 900, 0.2); },
  reel() { tone(1900, 0.03, 'square', 0.035); },
  snap() { tone(240, 0.3, 'sawtooth', 0.2, -170); noiseHit(0.25, 500, 0.25); },
  escape() { tone(600, 0.35, 'sine', 0.16, -380); },
  caught() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.2, 0, i * 0.1)); },
  coin() { tone(1568, 0.09, 'square', 0.1); tone(2093, 0.16, 'square', 0.1, 0, 0.07); },
  buy() { sfx.coin(); tone(784, 0.18, 'triangle', 0.16, 0, 0.14); },
  deny() { tone(220, 0.18, 'square', 0.12); },
  jump() { noiseHit(0.22, 1100, 0.22); },
  fanfare() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.2, 0, i * 0.13)); },
};

// ---------- core fishing logic ----------
function pickSpecies(layer) {
  const bait = BAITS[G.bait];
  let total = 0;
  const weights = SPECIES.map(sp => {
    if (sp.layer !== layer) return 0;
    let w = sp.rare;
    if (sp.coins >= 90) w *= 1 + bait.rareBonus + G.weather.rare * 0.5;
    total += w; return w;
  });
  let roll = rnd() * total;
  for (let i = 0; i < SPECIES.length; i++) { roll -= weights[i]; if (roll <= 0) return i; }
  return SPECIES.findIndex(s => s.layer === layer);
}

function startCast() {
  if (G.baitStock[G.bait] <= 0) { say('Out of ' + BAITS[G.bait].n + '! Visit the dock shop (B).'); sfx.deny(); return; }
  G.baitStock[G.bait]--;
  const power = G.power;
  const targetX = clamp(430 + power * 760 + G.weather.wind, 400, 1240);
  const layer = LAYERS[G.layer];
  G.bobber = { x: 318, y: 150, tx: targetX, ty: (layer.top + layer.bot) / 2, t: 0, sunk: false };
  G.mode = 'casting'; G.charging = false; G.power = 0;
  G.clock += 12;                       // every cast costs twelve minutes of daylight
  sfx.cast();
}

function landBobber() {
  const b = G.bobber;
  b.sunk = true;
  splash(b.tx, SURFACE, 26);
  sfx.splash();
  // the nearest shadow in the chosen layer turns and investigates
  let best = null, bd = 1e9;
  for (const f of fishes) {
    if (f.layer !== G.layer || f.state !== 'swim') continue;
    const d = Math.abs(f.x - b.tx);
    if (d < bd) { bd = d; best = f; }
  }
  if (!best) { best = fishes[0]; }
  const idx = pickSpecies(G.layer);
  best.sp = SPECIES[idx]; best.idx = idx; best.layer = G.layer;
  best.state = 'approach'; best.tx = b.tx; best.ty = b.ty;
  G.lineFish = best;
  const baitPull = BAITS[G.bait].layerBonus[G.layer];
  G.waitTimer = rr(2.2, 4.6) / (baitPull * G.weather.bite);
  G.nibble = 0;
  G.mode = 'waiting';
  say('The ' + LAYERS[G.layer].name + ' shadows are circling your ' + BAITS[G.bait].n + '…');
}

function triggerBite() {
  G.mode = 'bite';
  G.biteTimer = 1.1;
  if (G.lineFish) { G.lineFish.x = G.bobber.tx; G.lineFish.y = G.bobber.ty; }
  splash(G.bobber.tx, SURFACE, 14);
  sfx.bite();
  say('BITE! Press SPACE or click NOW!');
}

function hookFish() {
  const f = G.lineFish;
  f.state = 'hooked';
  G.mode = 'fight';
  G.distance = clamp((G.bobber.tx - 330) / 9, 34, 96);
  G.stamina = 30 + f.sp.fight * 16;
  G.tension = 30; G.surge = rr(1.6, 3.0); G.surgeWarn = 0; G.jump = 0;
  sfx.hook();
  say('Hooked a ' + f.sp.n + '! Hold SPACE to reel — keep the needle in the green!');
}

function loseFish(reason) {
  if (G.lineFish) { G.lineFish.state = 'swim'; G.lineFish.dir = 1; }
  G.lineFish = null; G.bobber = null; G.combo = 0;
  G.mode = 'aim';
  if (reason === 'snap') { sfx.snap(); G.shake = 0.35; say('SNAP! The line gave out. Ease off when the needle climbs!'); }
  else if (reason === 'late') { sfx.escape(); say('Too slow — it spat the hook and vanished.'); }
  else { sfx.escape(); say('It slipped away…'); }
  checkDayEnd();
}

function landCatch() {
  const f = G.lineFish, sp = f.sp;
  const kg = rr(sp.kg[0], sp.kg[1]);
  const sizeFrac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo);
  const comboMult = 1 + Math.min(G.combo - 1, 8) * 0.12;
  const coins = Math.round(sp.coins * (0.7 + sizeFrac * 0.7) * comboMult);
  const isNew = !G.journal.has(f.idx);
  G.journal.add(f.idx);
  G.coins += coins; G.dayCoins += coins; G.totalCaught++;
  G.catchCard = { sp, idx: f.idx, kg, coins, isNew, combo: G.combo, comboMult, sizeFrac };
  G.caughtLog.unshift({ n: sp.n, kg, coins, layer: sp.layer });
  if (G.caughtLog.length > 14) G.caughtLog.pop();
  splash(360, SURFACE, 40);
  sparkle(360, 150, 30);
  sfx.caught(); sfx.coin();
  floater(360, 110, '+' + coins + ' coins', '#b8860b', 30);
  f.state = 'swim'; f.x = rr(700, 1150); f.y = (LAYERS[f.layer].top + LAYERS[f.layer].bot) / 2;
  G.lineFish = null; G.bobber = null;
  G.mode = 'catch';
  say('Caught a ' + sp.n + ' — ' + kg.toFixed(2) + ' kg, worth ' + coins + ' coins!');
}

function checkDayEnd() {
  if (G.clock >= 18 * 60 && G.mode === 'aim') {
    G.dayStars = G.dayCoins >= G.quota * 1.8 ? 3 : G.dayCoins >= G.quota * 1.3 ? 2 : G.dayCoins >= G.quota ? 1 : 0;
    G.mode = 'dayend';
    sfx.fanfare();
    say('Sunset! Day ' + G.day + ' brought in ' + G.dayCoins + ' of ' + G.quota + ' coins.');
  }
}

function splash(x, y, n) {
  for (let i = 0; i < n; i++) particles.push({
    x: x + rr(-8, 8), y, vx: rr(-90, 90), vy: rr(-230, -60),
    g: 620, life: rr(0.35, 0.8), r: rr(2, 5), col: 'rgba(255,255,255,0.9)',
  });
}
function sparkle(x, y, n) {
  for (let i = 0; i < n; i++) particles.push({
    x: x + rr(-70, 70), y: y + rr(-50, 50), vx: rr(-30, 30), vy: rr(-70, -15),
    g: -40, life: rr(0.5, 1.1), r: rr(2, 4.5), col: '#ffd93b',
  });
}
function floater(x, y, text, col, size) {
  floaters.push({ x, y, text, col, size: size || 22, life: 1.6 });
}

// ---------- per-frame update ----------
let reeling = false, reelClick = 0;
function update(dt) {
  G.t += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.shake > 0) G.shake -= dt;
  G.weatherTimer -= dt;
  if (G.weatherTimer <= 0 && G.mode !== 'title') {
    G.weather = WEATHERS[ri(0, WEATHERS.length - 1)];
    G.weatherTimer = rr(70, 110);
    say('Weather shifts: ' + G.weather.n + (G.weather.wind ? ' (wind pushes your cast ' + (G.weather.wind > 0 ? 'right' : 'left') + ')' : ''));
  }
  // ambient fish drift and wrap
  for (const f of fishes) {
    if (f.state === 'swim') {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(G.t * 1.4 + f.phase) * 7 * dt;
      const L = LAYERS[f.layer];
      f.y = clamp(f.y, L.top + 22, L.bot - 22);
      if (f.x > 1260) { f.x = 1260; f.dir = -1; }
      if (f.x < 380) { f.x = 380; f.dir = 1; }
    } else if (f.state === 'approach' && G.bobber) {
      const dx = G.bobber.tx - f.x, dy = G.bobber.ty - f.y;
      const d = Math.hypot(dx, dy) || 1;
      const sp = clamp(d * 1.6, 26, 120);
      f.x += (dx / d) * sp * dt; f.y += (dy / d) * sp * dt;
      f.dir = dx >= 0 ? 1 : -1;
    } else if (f.state === 'hooked') {
      const nearDock = 1 - G.distance / 100;
      f.x = lerp(1250, 372, clamp(nearDock, 0, 1)) + Math.sin(G.t * 6) * 14;
      f.y = clamp(G.bobber ? G.bobber.ty : 400, SURFACE + 40, 660)
        - nearDock * 130 + Math.sin(G.t * 7.3) * 16;
      if (G.jump > 0) { G.jump -= dt; f.y = SURFACE - Math.sin(clamp(G.jump / 0.7, 0, 1) * Math.PI) * 92; }
      f.dir = -1;
    }
  }
  // bubbles rise from the reef
  if (rnd() < dt * 7) bubbles.push({ x: rr(420, 1240), y: rr(560, 700), r: rr(2, 5.5), v: rr(26, 55) });
  bubbles = bubbles.filter(b => (b.y -= b.v * dt) > SURFACE + 6);
  particles = particles.filter(p => {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
    return p.life > 0;
  });
  floaters = floaters.filter(f => { f.life -= dt; f.y -= 42 * dt; return f.life > 0; });

  if (SHOT) return;                    // staged screenshots hold their pose

  if (G.mode === 'aim' && G.charging) {
    G.power += G.powerDir * dt * 0.85;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  } else if (G.mode === 'casting' && G.bobber) {
    const b = G.bobber;
    b.t += dt / 0.85;
    if (b.t >= 1) { b.x = b.tx; b.y = b.ty; landBobber(); }
    else {
      b.x = lerp(318, b.tx, b.t);
      b.y = lerp(150, SURFACE, b.t) - Math.sin(b.t * Math.PI) * 130;
    }
  } else if (G.mode === 'waiting') {
    G.waitTimer -= dt;
    G.nibble -= dt;
    if (G.waitTimer < 1.1 && G.nibble <= 0) {   // teasing nibbles before the bite
      G.nibble = rr(0.35, 0.6); sfx.nibble();
      splash(G.bobber.tx, SURFACE, 5);
    }
    if (G.waitTimer <= 0) triggerBite();
  } else if (G.mode === 'bite') {
    G.biteTimer -= dt;
    if (G.biteTimer <= 0) loseFish('late');
  } else if (G.mode === 'fight') {
    updateFight(dt);
  }
}

function updateFight(dt) {
  const f = G.lineFish, fight = f.sp.fight;
  const greenLo = 34 - G.rod * 5, greenHi = 74 + G.rod * 6;
  const tensionCap = 100 + G.line * 16;
  // the fish surges: a warning flash, then a hard pull
  G.surge -= dt;
  if (G.surge <= 0.55 && G.surgeWarn === 0) { G.surgeWarn = 1; tone(980, 0.1, 'square', 0.1); }
  const surging = G.surge <= 0;
  if (surging) {
    G.tension += (11 + fight * 5) * dt;
    G.distance += (2.2 + fight * 0.9) * dt;
    if (G.surge <= -0.8) { G.surge = rr(1.7, 3.2) - fight * 0.14; G.surgeWarn = 0; }
    if (rnd() < dt * 1.4 && G.distance < 46) { G.jump = 0.7; sfx.jump(); splash(f.x, SURFACE, 18); }
  }
  if (reeling) {
    const inGreen = G.tension >= greenLo && G.tension <= greenHi;
    G.tension += (16 + fight * 2.6 - G.line * 3) * dt;
    G.distance -= (9.5 + G.rod * 2.6) * (inGreen ? 1.5 : 0.85) * dt;
    G.stamina -= (inGreen ? 17 : 7) * dt;
    reelClick -= dt;
    if (reelClick <= 0) { reelClick = 0.09; sfx.reel(); }
  } else {
    G.tension -= 40 * dt;
    G.distance += (0.55 + fight * 0.3) * dt;
    G.stamina = Math.min(30 + fight * 16, G.stamina + 2.2 * dt);
  }
  if (G.stamina <= 0) G.distance -= 16 * dt;    // a tired fish comes in fast
  G.tension = clamp(G.tension, 0, tensionCap + 30);
  G.distance = clamp(G.distance, 0, 115);
  if (G.tension >= tensionCap) loseFish('snap');
  else if (G.distance >= 112) loseFish('away');
  else if (G.distance <= 0.5) landCatch();
}

// ---------- input ----------
const keys = {};
let mouse = { x: 0, y: 0, down: false };
function toDesign(e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
  return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
}
function pressAction() {
  audio();
  if (G.mode === 'title') { G.mode = 'aim'; say('Pick a layer (1/2/3) and bait (Q/W/E). Hold SPACE to charge your cast!'); return; }
  if (G.mode === 'aim' && !G.charging) { G.charging = true; G.power = 0; G.powerDir = 1; }
  else if (G.mode === 'bite') hookFish();
  else if (G.mode === 'fight') reeling = true;
  else if (G.mode === 'catch') { G.mode = 'aim'; checkDayEnd(); }
  else if (G.mode === 'dayend') { G.day++; newDay(); G.mode = 'aim'; say('Day ' + G.day + ' — quota ' + G.quota + ' coins. The lagoon sparkles!'); }
}
function releaseAction() {
  if (G.mode === 'aim' && G.charging) startCast();
  reeling = false;
}
canvas.addEventListener('pointermove', e => { mouse = { ...mouse, ...toDesign(e) }; });
canvas.addEventListener('pointerdown', e => {
  const p = toDesign(e); mouse = { ...p, down: true };
  audio();
  for (const b of buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
  }
  // clicking a water band in aim mode selects that layer
  if (G.mode === 'aim' && p.x > 400 && p.y > SURFACE) {
    for (let i = 0; i < 3; i++) if (p.y >= LAYERS[i].top && p.y <= LAYERS[i].bot) {
      G.layer = i; tone(660 + i * 110, 0.08, 'triangle', 0.12);
      say('Targeting the ' + LAYERS[i].name + '. Hold SPACE or mouse to cast.');
      return;
    }
  }
  pressAction();
});
window.addEventListener('pointerup', () => { mouse.down = false; releaseAction(); });
window.addEventListener('keydown', e => {
  if (e.repeat) return;
  keys[e.code] = true;
  audio();
  if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); pressAction(); }
  else if (e.code === 'Digit1') G.layer = 0;
  else if (e.code === 'Digit2') G.layer = 1;
  else if (e.code === 'Digit3') G.layer = 2;
  else if (e.code === 'KeyQ') G.bait = 0;
  else if (e.code === 'KeyW') G.bait = 1;
  else if (e.code === 'KeyE') G.bait = 2;
  else if (e.code === 'KeyB') toggleShop();
  else if (e.code === 'KeyJ') toggleJournal();
  else if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'Escape') { if (G.mode === 'shop' || G.mode === 'journal') G.mode = 'aim'; }
});
window.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space' || e.code === 'Enter') releaseAction();
});
function toggleShop() {
  if (G.mode === 'shop') G.mode = 'aim';
  else if (G.mode === 'aim' || G.mode === 'title' || G.mode === 'catch') G.mode = 'shop';
}
function toggleJournal() {
  if (G.mode === 'journal') G.mode = 'aim';
  else if (G.mode === 'aim' || G.mode === 'title' || G.mode === 'catch') G.mode = 'journal';
}
function toggleMute() {
  G.muted = !G.muted;
  if (master) master.gain.value = G.muted ? 0 : 0.5;
  say(G.muted ? 'Sound off.' : 'Sound on.');
}
function buy(kind) {
  if (kind === 'rod' && G.rod < 2 && G.coins >= ROD_COST[G.rod + 1]) {
    G.coins -= ROD_COST[G.rod + 1]; G.rod++; sfx.buy();
    say('Bought the ' + ROD_NAMES[G.rod] + ' — wider green zone, faster reel!');
  } else if (kind === 'line' && G.line < 2 && G.coins >= LINE_COST[G.line + 1]) {
    G.coins -= LINE_COST[G.line + 1]; G.line++; sfx.buy();
    say('Bought ' + LINE_NAMES[G.line] + ' — it holds far more tension!');
  } else if (kind === 'shrimp' && G.coins >= 25) {
    G.coins -= 25; G.baitStock[1] += 5; sfx.buy(); say('+5 Pink Shrimp in the bait bucket.');
  } else if (kind === 'squid' && G.coins >= 60) {
    G.coins -= 60; G.baitStock[2] += 3; sfx.buy(); say('+3 Glow Squid. The deep will notice.');
  } else { sfx.deny(); say('Not enough coins for that yet — catch more fish!'); }
}

// ---------- drawing helpers ----------
function rr2(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(x, y, w, h, fill) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,60,90,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  rr2(x, y, w, h, 16); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr2(x, y, w, h, 16); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.stroke();
}
function text(str, x, y, size, col, align = 'left', weight = 800) {
  ctx.font = weight + ' ' + size + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = col; ctx.fillText(str, x, y);
}
function outlined(str, x, y, size, col, align = 'center') {
  ctx.font = '900 ' + size + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 7); ctx.strokeStyle = 'rgba(6,70,100,0.85)';
  ctx.strokeText(str, x, y); ctx.fillStyle = col; ctx.fillText(str, x, y);
}

// One parameterized fish painter: every species is body/belly/fin colours
// plus a pattern, so the journal can show the same art at any size.
function drawFish(x, y, size, sp, dir, wiggle, alpha = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  const L = size, Hh = size * 0.44;
  const wag = Math.sin(wiggle) * 0.16;
  if (sp.pat === 'eel') {
    ctx.strokeStyle = sp.body; ctx.lineWidth = Hh * 0.52; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-L * 0.55, Math.sin(wiggle) * 8);
    ctx.quadraticCurveTo(-L * 0.1, Math.sin(wiggle + 1.4) * 13, L * 0.42, 0); ctx.stroke();
    ctx.fillStyle = sp.fin;
    ctx.beginPath(); ctx.ellipse(L * 0.48, 0, L * 0.14, Hh * 0.3, 0, 0, TAU); ctx.fill();
  } else if (sp.pat === 'squid') {
    ctx.fillStyle = sp.body;
    ctx.beginPath(); ctx.ellipse(0, -Hh * 0.1, L * 0.3, Hh * 0.62, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = sp.fin; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 6, Hh * 0.42);
      ctx.quadraticCurveTo(i * 9 + Math.sin(wiggle + i) * 7, Hh * 0.85, i * 7, Hh * 1.15); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(-L * 0.1, -Hh * 0.25, 4, 0, TAU); ctx.arc(L * 0.12, -Hh * 0.05, 3, 0, TAU); ctx.fill();
  } else {
    // tail fin, wagging
    ctx.save(); ctx.translate(-L * 0.42, 0); ctx.rotate(wag);
    ctx.fillStyle = sp.fin;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.lineTo(-L * 0.3, -Hh * 0.62); ctx.quadraticCurveTo(-L * 0.18, 0, -L * 0.3, Hh * 0.62);
    ctx.closePath(); ctx.fill(); ctx.restore();
    // body
    const grad = ctx.createLinearGradient(0, -Hh / 2, 0, Hh / 2);
    grad.addColorStop(0, sp.body); grad.addColorStop(0.62, sp.body); grad.addColorStop(1, sp.belly);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-L * 0.48, 0);
    ctx.quadraticCurveTo(-L * 0.1, -Hh * 0.58, L * 0.34, -Hh * 0.34);
    ctx.quadraticCurveTo(L * 0.56, -Hh * 0.08, L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.56, Hh * 0.12, L * 0.3, Hh * 0.38);
    ctx.quadraticCurveTo(-L * 0.12, Hh * 0.56, -L * 0.48, 0);
    ctx.fill();
    // patterns, clipped to the body
    ctx.save(); ctx.clip();
    if (sp.pat === 'stripe') {
      ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.85;
      ctx.fillRect(-L * 0.5, -Hh * 0.14, L, Hh * 0.26);
    } else if (sp.pat === 'bands') {
      ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.8;
      for (let i = 0; i < 3; i++) ctx.fillRect(-L * 0.28 + i * L * 0.26, -Hh * 0.6, L * 0.11, Hh * 1.2);
    } else if (sp.pat === 'spots') {
      ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.75;
      const spots = [[-0.3, -0.12], [-0.05, 0.14], [0.16, -0.18], [0.3, 0.1], [-0.16, 0.28]];
      for (const [sx, sy] of spots) { ctx.beginPath(); ctx.arc(sx * L, sy * Hh, L * 0.055, 0, TAU); ctx.fill(); }
    } else if (sp.pat === 'patch') {
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath(); ctx.ellipse(-L * 0.05, -Hh * 0.1, L * 0.2, Hh * 0.34, 0.4, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e8590c';
      ctx.beginPath(); ctx.ellipse(L * 0.24, Hh * 0.12, L * 0.13, Hh * 0.24, -0.3, 0, TAU); ctx.fill();
    }
    ctx.restore();
    // dorsal + pectoral fins
    ctx.fillStyle = sp.fin;
    ctx.beginPath(); ctx.moveTo(-L * 0.16, -Hh * 0.42);
    ctx.quadraticCurveTo(L * 0.02, -Hh * 0.95, L * 0.2, -Hh * 0.4);
    ctx.quadraticCurveTo(0, -Hh * 0.3, -L * 0.16, -Hh * 0.42); ctx.fill();
    ctx.save(); ctx.translate(L * 0.08, Hh * 0.18); ctx.rotate(0.7 + wag * 0.6);
    ctx.beginPath(); ctx.ellipse(0, 0, L * 0.16, Hh * 0.2, 0, 0, TAU); ctx.fill(); ctx.restore();
    if (sp.pat === 'marlin') {
      ctx.strokeStyle = sp.body; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(L * 0.5, -2); ctx.lineTo(L * 0.95, -Hh * 0.16); ctx.stroke();
      ctx.fillStyle = sp.fin;
      ctx.beginPath(); ctx.moveTo(-L * 0.05, -Hh * 0.4); ctx.lineTo(L * 0.34, -Hh * 1.25);
      ctx.lineTo(L * 0.4, -Hh * 0.34); ctx.closePath(); ctx.fill();
    }
  }
  // eye + smile
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#12303f';
  ctx.beginPath(); ctx.arc(L * 0.36, -Hh * 0.12, Math.max(2.6, L * 0.045), 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.375, -Hh * 0.16, Math.max(1.1, L * 0.018), 0, TAU); ctx.fill();
  ctx.restore();
}

function drawSky() {
  const dayFrac = clamp((G.clock - 600) / 480, 0, 1);   // 10:00 -> 18:00
  const sky = ctx.createLinearGradient(0, 0, 0, SURFACE);
  sky.addColorStop(0, dayFrac > 0.85 ? '#7fb2e8' : '#4fc3f7');
  sky.addColorStop(1, dayFrac > 0.85 ? '#ffd9a0' : '#c8f4ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, SURFACE);
  // sun travelling its arc, high and bright most of the day
  const sunX = lerp(240, 1120, dayFrac), sunY = 118 - Math.sin(dayFrac * Math.PI) * 62;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  glow.addColorStop(0, 'rgba(255,246,180,0.95)'); glow.addColorStop(1, 'rgba(255,246,180,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = '#fff59d';
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffee58';
  ctx.beginPath(); ctx.arc(sunX, sunY, 27, 0, TAU); ctx.fill();
  // clouds drifting with the weather's wind
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  const drift = (G.t * (6 + G.weather.wind * 0.35)) % 1500;
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 330 + 120 + drift) % 1500) - 110, cy = 42 + (i % 3) * 34;
    for (const [dx, dy, r] of [[0, 0, 30], [34, 6, 24], [-34, 8, 22], [8, -14, 24]]) {
      ctx.beginPath(); ctx.arc(cx + dx, cy + dy, r, 0, TAU); ctx.fill();
    }
  }
  if (G.weather.icon === 'rain') {
    ctx.strokeStyle = 'rgba(90,160,220,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 46; i++) {
      const x = ((i * 97 + G.t * 260) % W), y = ((i * 61 + G.t * 420) % SURFACE);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 17); ctx.stroke();
    }
  }
  // distant island + palms on the horizon
  ctx.fillStyle = '#5ec98a';
  ctx.beginPath(); ctx.ellipse(1090, SURFACE + 4, 230, 42, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#3aa655';
  ctx.beginPath(); ctx.ellipse(1040, SURFACE + 2, 150, 34, 0, Math.PI, TAU); ctx.fill();
  for (const px of [990, 1075, 1160]) drawPalm(px, SURFACE - 26, 0.62);
  // gulls
  ctx.strokeStyle = 'rgba(20,70,100,0.7)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const gx = ((i * 380 + G.t * 26) % 1400) - 60, gy = 58 + i * 22 + Math.sin(G.t * 2 + i) * 6;
    const flap = Math.sin(G.t * 7 + i * 2) * 6;
    ctx.beginPath();
    ctx.moveTo(gx - 13, gy + flap); ctx.quadraticCurveTo(gx, gy - 6, gx, gy);
    ctx.quadraticCurveTo(gx, gy - 6, gx + 13, gy + flap); ctx.stroke();
  }
}
function drawPalm(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 40); ctx.quadraticCurveTo(8, 0, 20, -34); ctx.stroke();
  ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    const a = -0.4 - i * 0.5;
    ctx.beginPath(); ctx.moveTo(20, -34);
    ctx.quadraticCurveTo(20 + Math.cos(a) * 42, -34 + Math.sin(a) * 30 - 14,
      20 + Math.cos(a) * 66, -34 + Math.sin(a) * 44 + 16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWater() {
  const grad = ctx.createLinearGradient(0, SURFACE, 0, H);
  grad.addColorStop(0, '#5fe3d8'); grad.addColorStop(0.32, '#22b8cf');
  grad.addColorStop(0.66, '#1283c4'); grad.addColorStop(1, '#0b4f8f');
  ctx.fillStyle = grad; ctx.fillRect(0, SURFACE, W, H - SURFACE);
  // layer tints + dashed boundaries + labels
  for (let i = 0; i < 3; i++) {
    const L = LAYERS[i];
    ctx.fillStyle = L.tint; ctx.fillRect(0, L.top, W, L.bot - L.top);
    if (G.layer === i && (G.mode === 'aim' || G.mode === 'title')) {
      ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fillRect(392, L.top, W - 392, L.bot - L.top);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 3;
      ctx.strokeRect(394, L.top + 2, W - 398, L.bot - L.top - 4);
    }
    if (i > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.setLineDash([10, 9]);
      ctx.beginPath(); ctx.moveTo(392, L.top); ctx.lineTo(W, L.top); ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.save();
    ctx.translate(1266, (L.top + L.bot) / 2); ctx.rotate(Math.PI / 2);
    text(['1 · SHALLOWS', '2 · CORAL SHELF', '3 · BLUE DEEP'][i], 0, 0, 15, L.label, 'center');
    ctx.restore();
  }
  // slanted sun rays through the clear water
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 7; i++) {
    const rx = 430 + i * 128 + Math.sin(G.t * 0.5 + i) * 22;
    const rg = ctx.createLinearGradient(rx, SURFACE, rx + 190, H);
    rg.addColorStop(0, 'rgba(255,250,190,0.20)'); rg.addColorStop(1, 'rgba(255,250,190,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(rx, SURFACE); ctx.lineTo(rx + 54, SURFACE);
    ctx.lineTo(rx + 250, H); ctx.lineTo(rx + 150, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // sandy floor with caustic sparkle
  ctx.fillStyle = '#f4e2b8';
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, 694 + Math.sin(x * 0.011) * 9);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 26; i++) {
    const x = (i * 173) % W, y = 698 + ((i * 37) % 16);
    ctx.beginPath(); ctx.ellipse(x + Math.sin(G.t * 2 + i) * 5, y, 13, 2.6, 0, 0, TAU); ctx.fill();
  }
  drawReef();
  // surface sparkle line
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = SURFACE + Math.sin(x * 0.045 + G.t * 3.2) * 2.6;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 30; i++) {
    const x = ((i * 211 + G.t * 34) % W);
    ctx.fillRect(x, SURFACE - 2 + Math.sin(i + G.t * 4) * 2, 9, 2.4);
  }
}

function drawReef() {
  // rocks
  ctx.fillStyle = '#7d8fa3';
  for (const [x, y, r] of [[520, 700, 46], [760, 706, 58], [1010, 700, 50], [1210, 708, 42], [430, 710, 34]]) {
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, 0, Math.PI, TAU); ctx.fill();
  }
  ctx.fillStyle = '#93a8bd';
  for (const [x, y, r] of [[760, 700, 40], [1010, 694, 34]]) {
    ctx.beginPath(); ctx.ellipse(x - 8, y, r, r * 0.42, 0, Math.PI, TAU); ctx.fill();
  }
  // branching corals in candy colours
  const corals = [[500, '#ff6b9d'], [640, '#ffa94d'], [880, '#b197fc'], [1080, '#ff8787'], [1190, '#63e6be'], [700, '#f783ac']];
  for (const [cx, col] of corals) {
    ctx.strokeStyle = col; ctx.lineCap = 'round';
    for (let b = -2; b <= 2; b++) {
      ctx.lineWidth = 9 - Math.abs(b) * 1.6;
      ctx.beginPath(); ctx.moveTo(cx, 700);
      ctx.quadraticCurveTo(cx + b * 17, 664, cx + b * 30 + Math.sin(G.t + b) * 3, 636 + Math.abs(b) * 13);
      ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(cx + b * 30, 634 + Math.abs(b) * 13, 6.5, 0, TAU); ctx.fill();
    }
  }
  // anemone puffs + starfish
  for (const [x, col] of [[580, '#e599f7'], [960, '#ffa8a8'], [1140, '#99e9f2']]) {
    ctx.fillStyle = col;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * 17, 698 - Math.sin(a) * 13, 6, 11, a - Math.PI / 2, 0, TAU);
      ctx.fill();
    }
  }
  for (const [x, col] of [[660, '#ff922b'], [920, '#f06595']]) {
    ctx.save(); ctx.translate(x, 706); ctx.rotate(x);
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 6 : 15, a = (i / 10) * TAU;
      i === 0 ? ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // swaying kelp
  ctx.strokeStyle = 'rgba(32,160,110,0.85)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  for (const kx of [452, 828, 1052, 1246]) {
    ctx.beginPath(); ctx.moveTo(kx, 704);
    ctx.quadraticCurveTo(kx + Math.sin(G.t * 1.3 + kx) * 17, 620,
      kx + Math.sin(G.t * 1.3 + kx + 1) * 26, 548);
    ctx.stroke();
  }
  // bubbles
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.6;
  for (const b of bubbles) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke(); }
}

function drawDock() {
  // white wooden dock on the left, posts going down into the shallows
  ctx.fillStyle = '#a1887f';
  for (const px of [36, 150, 268, 352]) ctx.fillRect(px, SURFACE - 6, 17, 190);
  ctx.fillStyle = '#8d6e63';
  for (const px of [36, 150, 268, 352]) ctx.fillRect(px + 11, SURFACE - 6, 6, 190);
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 ? '#fdf6ec' : '#f3e5cf';
    ctx.fillRect(0, SURFACE - 22 + i * 0, 392, 20);
    break;
  }
  ctx.fillStyle = '#e8d5b5'; ctx.fillRect(0, SURFACE - 4, 392, 5);
  ctx.strokeStyle = 'rgba(141,110,99,0.55)'; ctx.lineWidth = 2;
  for (let x = 24; x < 392; x += 46) { ctx.beginPath(); ctx.moveTo(x, SURFACE - 22); ctx.lineTo(x, SURFACE - 2); ctx.stroke(); }
  // red-and-white beach umbrella
  ctx.strokeStyle = '#795548'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(96, SURFACE - 20); ctx.lineTo(122, 100); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : '#e63946';
    ctx.beginPath(); ctx.moveTo(122, 92);
    const a1 = Math.PI + (i / 8) * Math.PI, a2 = Math.PI + ((i + 1) / 8) * Math.PI;
    ctx.arc(122, 120, 96, a1, a2);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.arc(122, 88, 7, 0, TAU); ctx.fill();
  // bait bucket + crate + cooler
  ctx.fillStyle = '#ff922b'; ctx.fillRect(196, SURFACE - 56, 44, 36);
  ctx.fillStyle = '#e8590c'; ctx.fillRect(196, SURFACE - 56, 44, 8);
  ctx.fillStyle = '#ffd8a8';
  ctx.beginPath(); ctx.ellipse(218, SURFACE - 56, 20, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c98f4e'; ctx.fillRect(28, SURFACE - 62, 58, 42);
  ctx.strokeStyle = '#8d5a2b'; ctx.lineWidth = 3; ctx.strokeRect(28, SURFACE - 62, 58, 42);
  ctx.beginPath(); ctx.moveTo(28, SURFACE - 62); ctx.lineTo(86, SURFACE - 20);
  ctx.moveTo(86, SURFACE - 62); ctx.lineTo(28, SURFACE - 20); ctx.stroke();
  drawPalm(18, 128, 0.9);
  drawFisher();
}

function rodTip() {
  const bend = G.mode === 'fight' ? clamp(G.tension / 100, 0, 1.25) * 66
    : G.charging ? G.power * 34 : 8 + Math.sin(G.t * 1.6) * 3;
  return { x: 318 + 118 - bend * 0.55, y: 150 - 96 + bend };
}
function drawFisher() {
  const fx = 300, fy = SURFACE - 22;                 // feet on the dock
  const lean = G.mode === 'fight' ? -0.16 : G.charging ? -G.power * 0.22 : Math.sin(G.t * 1.6) * 0.02;
  ctx.save(); ctx.translate(fx, fy); ctx.scale(0.9, 0.9); ctx.rotate(lean); // fisher, slightly small so the hat clears the HUD
  // legs + sandals
  ctx.strokeStyle = '#8d5524'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -44); ctx.lineTo(-12, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, -44); ctx.lineTo(16, -2); ctx.stroke();
  ctx.fillStyle = '#e63946';
  ctx.fillRect(-22, -6, 20, 6); ctx.fillRect(8, -6, 20, 6);
  // coral shirt + shorts
  ctx.fillStyle = '#2ec4b6'; rr2(-17, -96, 36, 56, 12); ctx.fill();
  ctx.fillStyle = '#ffd93b'; ctx.fillRect(-17, -52, 36, 16);
  ctx.fillStyle = '#ff8fab';
  for (const [dx, dy] of [[-8, -82], [8, -70], [-2, -58]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 4.6, 0, TAU); ctx.fill();
  }
  // head + straw hat
  ctx.fillStyle = '#c68642';
  ctx.beginPath(); ctx.arc(2, -112, 17, 0, TAU); ctx.fill();
  ctx.fillStyle = '#12303f';
  ctx.beginPath(); ctx.arc(11, -114, 2.6, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(9, -104, 6, 0.15, 1.5); ctx.stroke();
  ctx.fillStyle = '#f4d35e';
  ctx.beginPath(); ctx.ellipse(2, -126, 34, 8, -0.06, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(2, -132, 19, 12, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#e63946'; ctx.fillRect(-17, -130, 38, 6);
  // arms reaching to the rod grip
  ctx.strokeStyle = '#c68642'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(10, -86); ctx.lineTo(30, -66); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -78); ctx.lineTo(22, -58); ctx.stroke();
  ctx.restore();
  // rod, bending under load
  const tip = rodTip();
  ctx.strokeStyle = ['#a9713f', '#37474f', '#f4b400'][G.rod];
  ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(318, 150);
  ctx.quadraticCurveTo(392, 84, tip.x, tip.y); ctx.stroke();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(332, 142, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#eceff1';
  ctx.beginPath(); ctx.arc(332, 142, 4, 0, TAU); ctx.fill();
}

function drawLine() {
  const tip = rodTip();
  if (G.mode === 'aim' || G.mode === 'title' || G.mode === 'shop' || G.mode === 'journal') {
    // idle line dangling with a red-white bobber near the dock
    const bx = tip.x + 26 + Math.sin(G.t * 1.3) * 6, by = SURFACE - 4 + Math.sin(G.t * 3) * 3;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 40, (tip.y + by) / 2, bx, by); ctx.stroke();
    drawBobber(bx, by);
    if (G.mode === 'aim' && G.charging) drawCastPreview(tip);
    return;
  }
  if (!G.bobber) return;
  const b = G.bobber;
  const fx = G.mode === 'fight' && G.lineFish ? G.lineFish.x : b.tx;
  const fy = G.mode === 'fight' && G.lineFish ? G.lineFish.y : (b.sunk ? b.ty : b.y);
  const px = G.mode === 'casting' ? b.x : fx;
  const py = G.mode === 'casting' ? b.y : fy;
  ctx.strokeStyle = G.mode === 'fight' && G.tension > 82 ? 'rgba(255,80,80,0.95)' : 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  const sag = G.mode === 'fight' ? 6 : 46;
  ctx.quadraticCurveTo((tip.x + px) / 2, Math.min(py, SURFACE) + sag, px, py);
  ctx.stroke();
  if (G.mode !== 'fight') drawBobber(px, G.mode === 'casting' ? py : SURFACE - 3 + Math.sin(G.t * 4) * 2.5);
  if (G.mode === 'waiting' || G.mode === 'bite') {
    // bait glinting at hook depth
    ctx.fillStyle = ['#ffe8cc', '#ff8fab', '#a5f3fc'][G.bait];
    ctx.beginPath(); ctx.arc(b.tx, b.ty + Math.sin(G.t * 3) * 4, 6, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(b.tx, b.ty, 13 + Math.sin(G.t * 4) * 4, 0, TAU); ctx.stroke();
  }
  if (G.mode === 'bite') {
    const bx = b.tx, by = SURFACE - 56 + Math.sin(G.t * 14) * 5;
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(bx, by, 25, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
    outlined('!', bx, by + 1, 36, '#fff');
  }
}
function drawBobber(x, y) {
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.arc(x, y, 9, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(18,48,63,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.stroke();
}
function drawCastPreview(tip) {
  const targetX = clamp(430 + G.power * 760 + G.weather.wind, 400, 1240);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3; ctx.setLineDash([2, 13]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const x = lerp(tip.x, targetX, t);
    const y = lerp(tip.y, SURFACE, t) - Math.sin(t * Math.PI) * 150;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = '#ffd93b'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.ellipse(targetX, SURFACE + 3, 30 + Math.sin(G.t * 6) * 5, 8, 0, 0, TAU); ctx.stroke();
  const L = LAYERS[G.layer];
  ctx.strokeStyle = 'rgba(255,217,59,0.75)'; ctx.setLineDash([6, 7]);
  ctx.beginPath(); ctx.moveTo(targetX, SURFACE + 8); ctx.lineTo(targetX, (L.top + L.bot) / 2); ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- HUD ----------
function clockStr() {
  const h = Math.floor(G.clock / 60), m = Math.floor(G.clock % 60);
  return h + ':' + String(m).padStart(2, '0');
}
function button(x, y, w, h, label, fn, hot = false, size = 17) {
  buttons.push({ x, y, w, h, fn });
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.save();
  ctx.shadowColor = 'rgba(8,60,90,0.3)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  rr2(x, y, w, h, 12);
  ctx.fillStyle = hot ? '#ffb703' : hover ? '#ffffff' : 'rgba(255,255,255,0.88)';
  ctx.fill(); ctx.restore();
  rr2(x, y, w, h, 12);
  ctx.strokeStyle = hot ? '#e08e00' : 'rgba(18,90,130,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, size, '#0b4f6c', 'center');
}
function drawHUD() {
  // top bar: coins, day quota, clock, weather, combo
  panel(14, 12, 1252, 56, 'rgba(255,255,255,0.9)');
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(48, 40, 15, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#e08e00'; ctx.lineWidth = 3; ctx.stroke();
  text('¢', 48, 41, 19, '#8a5a00', 'center');
  text(G.coins + ' coins', 72, 40, 23, '#0b4f6c');
  text('Day ' + G.day + ' quota', 268, 29, 15, '#5a7d8c');
  rr2(268, 42, 250, 16, 8); ctx.fillStyle = '#d7eef5'; ctx.fill();
  const frac = clamp(G.dayCoins / G.quota, 0, 1);
  if (frac > 0) { rr2(268, 42, 250 * frac, 16, 8); ctx.fillStyle = frac >= 1 ? '#2fbf71' : '#ffb703'; ctx.fill(); }
  text(G.dayCoins + ' / ' + G.quota, 393, 51, 15, '#0b4f6c', 'center');
  for (let s = 0; s < 3; s++) {
    const need = [1, 1.3, 1.8][s];
    text('★', 540 + s * 30, 40, 26, G.dayCoins >= G.quota * need ? '#ffb703' : '#c3d5dd', 'center');
  }
  text('◷ ' + clockStr(), 700, 40, 23, '#0b4f6c', 'center');
  const wIcon = { sun: '☀', wind: '≋', cloud: '☁', rain: '☂' }[G.weather.icon];
  text(wIcon + ' ' + G.weather.n, 862, 40, 19, '#0b4f6c', 'center');
  if (G.combo >= 2) text('COMBO ×' + G.combo, 1018, 40, 21, '#e8590c', 'center');
  button(1096, 21, 74, 38, 'Shop B', toggleShop, false, 16);
  button(1178, 21, 74, 38, G.muted ? 'Muted' : '♪ M', toggleMute, false, 16);
  // message ribbon
  if (G.messageT > 0 && G.message) {
    ctx.font = '800 20px "Trebuchet MS", system-ui, sans-serif';
    const w = ctx.measureText(G.message).width + 44;
    panel((W - w) / 2, 76, w, 40, 'rgba(11,79,108,0.88)');
    text(G.message, W / 2, 97, 20, '#ffffff', 'center');
  }
}
function drawAimUI() {
  // layer + bait selectors along the bottom
  panel(14, 636, 700, 72, 'rgba(255,255,255,0.92)');
  text('LAYER', 34, 658, 14, '#5a7d8c');
  for (let i = 0; i < 3; i++) {
    button(28 + i * 150, 668, 140, 34, (i + 1) + ' ' + LAYERS[i].name.split(' ')[0] + ' ' + LAYERS[i].name.split(' ')[1],
      () => { G.layer = i; }, G.layer === i, 14.5);
  }
  text('BAIT', 496, 658, 14, '#5a7d8c');
  const baitLabels = ['Q Bread ∞', 'W Shrimp ×' + G.baitStock[1], 'E Squid ×' + G.baitStock[2]];
  for (let i = 0; i < 2; i++) {
    button(490 + i * 108, 668, 102, 34, baitLabels[i],
      () => { G.bait = i; }, G.bait === i, 13.5);
  }
  // third bait sits right of the panel edge to keep labels readable
  button(714, 668, 118, 34, baitLabels[2], () => { G.bait = 2; }, G.bait === 2, 13.5);
  text('Journal ' + G.journal.size + '/18 · J', 1058, 668, 17, '#ffffff', 'center');
  text('Hold SPACE / mouse: charge · release: throw', 1058, 692, 14.5, 'rgba(255,255,255,0.92)', 'center');
  if (G.charging) {
    panel(430, 560, 420, 52, 'rgba(11,79,108,0.9)');
    text('CAST POWER', 640, 576, 15, '#bfe9ff', 'center');
    rr2(452, 588, 376, 16, 8); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
    rr2(452, 588, 376 * G.power, 16, 8);
    ctx.fillStyle = G.power > 0.85 ? '#ff6b6b' : '#ffd93b'; ctx.fill();
  }
}
function drawFightUI() {
  const f = G.lineFish;
  panel(330, 560, 620, 118, 'rgba(255,255,255,0.94)');
  text('FIGHTING: ' + f.sp.n, 356, 584, 21, '#0b4f6c');
  text('hold = reel · release = ease off', 924, 584, 15, '#5a7d8c', 'right');
  // tension needle with green zone
  const tx = 356, tw = 568, ty = 606;
  const cap = 100 + G.line * 16;
  const greenLo = 34 - G.rod * 5, greenHi = 74 + G.rod * 6;
  rr2(tx, ty, tw, 24, 12); ctx.fillStyle = '#ffe3e3'; ctx.fill();
  ctx.fillStyle = '#b2f2bb';
  ctx.fillRect(tx + tw * greenLo / cap, ty, tw * (greenHi - greenLo) / cap, 24);
  ctx.fillStyle = '#ffd8a8';
  ctx.fillRect(tx + tw * greenHi / cap, ty, tw * (100 - greenHi) / cap, 24);
  rr2(tx, ty, tw, 24, 12); ctx.strokeStyle = 'rgba(18,90,130,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  text('TENSION', tx + 8, ty + 12, 13, '#7a4a21');
  const nx = tx + tw * clamp(G.tension / cap, 0, 1);
  ctx.fillStyle = G.tension > 88 ? '#e03131' : '#0b4f6c';
  ctx.beginPath(); ctx.moveTo(nx, ty - 8); ctx.lineTo(nx - 9, ty - 22); ctx.lineTo(nx + 9, ty - 22);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2.5, ty - 4, 5, 32);
  if (G.surgeWarn && G.surge > 0) outlined('SURGE!', 640, 540, 30, '#ff6b6b');
  // distance + stamina bars
  text('DISTANCE', tx, 650, 13, '#5a7d8c');
  rr2(tx + 92, 642, 220, 15, 7); ctx.fillStyle = '#d7eef5'; ctx.fill();
  rr2(tx + 92, 642, 220 * clamp(G.distance / 100, 0, 1), 15, 7); ctx.fillStyle = '#4dabf7'; ctx.fill();
  text('FISH STAMINA', tx + 332, 650, 13, '#5a7d8c');
  const maxSt = 30 + f.sp.fight * 16;
  rr2(tx + 448, 642, 120, 15, 7); ctx.fillStyle = '#d7eef5'; ctx.fill();
  rr2(tx + 448, 642, 120 * clamp(G.stamina / maxSt, 0, 1), 15, 7); ctx.fillStyle = '#69db7c'; ctx.fill();
}

// ---------- overlays ----------
function drawTitle() {
  ctx.fillStyle = 'rgba(6,70,110,0.18)'; ctx.fillRect(0, 0, W, H);
  outlined('SUNSPILL LAGOON', 770, 128, 76, '#fff8d6');
  outlined('a midday fishing game', 770, 178, 30, '#ffffff');
  panel(520, 216, 500, 196, 'rgba(255,255,255,0.94)');
  const lines = [
    'Read the shadows in three sunny layers,',
    'pick a layer (1/2/3) and a bait (Q/W/E),',
    'hold SPACE to charge your cast, hook the',
    'bite, then reel with the needle in the green.',
    '',
    'Fill the 18-species journal, spend coins at',
    'the dock shop, and beat each day\'s quota',
    'before the 18:00 sunset.',
  ];
  lines.forEach((l, i) => text(l, 770, 248 + i * 21, 18.5, '#0b4f6c', 'center', 600));
  button(650, 436, 240, 56, '▶  START FISHING', () => pressAction(), true, 21);
  text('keyboard + mouse · M sound · B shop · J journal', 770, 522, 16, '#ffffff', 'center');
}
function drawCatch() {
  const c = G.catchCard;
  ctx.fillStyle = 'rgba(6,70,110,0.28)'; ctx.fillRect(0, 0, W, H);
  panel(300, 118, 680, 452, 'rgba(255,253,245,0.97)');
  outlined('CAUGHT!', 640, 162, 46, '#ffb703');
  if (c.isNew) {
    ctx.save(); ctx.translate(872, 168); ctx.rotate(0.22);
    rr2(-58, -24, 116, 48, 12); ctx.fillStyle = '#e63946'; ctx.fill();
    text('NEW!', 0, 1, 28, '#fff', 'center'); ctx.restore();
  }
  // the fish, big, over a lagoon-blue oval
  ctx.fillStyle = '#c9f2f7';
  ctx.beginPath(); ctx.ellipse(520, 300, 190, 104, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#7fd8e8'; ctx.lineWidth = 4; ctx.stroke();
  drawFish(520, 300, 250, c.sp, 1, G.t * 6);
  text(c.sp.n, 520, 436, 34, '#0b4f6c', 'center');
  text(LAYERS[c.sp.layer].name + ' · ' + '★'.repeat(c.sp.fight) + ' fight', 520, 470, 17, '#5a7d8c', 'center', 600);
  // the counted numbers
  const rows = [
    ['Weight', c.kg.toFixed(2) + ' kg'],
    ['Size grade', c.sizeFrac > 0.8 ? 'Trophy!' : c.sizeFrac > 0.5 ? 'Fine' : c.sizeFrac > 0.25 ? 'Fair' : 'Small fry'],
    ['Combo', '×' + c.combo + '  (+' + Math.round((c.comboMult - 1) * 100) + '%)'],
    ['Coins earned', '+' + c.coins + ' ¢'],
    ['Day total', G.dayCoins + ' / ' + G.quota + ' ¢'],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 742, 238 + i * 44, 18, '#5a7d8c');
    text(v, 946, 238 + i * 44, 21, i === 3 ? '#b8860b' : '#0b4f6c', 'right');
  });
  // journal strip: all 18, caught ones in colour
  text('JOURNAL ' + G.journal.size + '/18', 640, 508, 16, '#5a7d8c', 'center');
  SPECIES.forEach((sp, i) => {
    const x = 356 + i * 33.5, y = 540;
    if (G.journal.has(i)) drawFish(x, y, 30, sp, 1, G.t * 5 + i);
    else drawFish(x, y, 30, { ...sp, body: '#b8cdd6', belly: '#d7e6ec', fin: '#9db8c4' }, 1, 0, 0.8);
  });
  button(540, 592, 200, 50, 'CAST AGAIN', () => pressAction(), true, 19);
}
function drawShop() {
  ctx.fillStyle = 'rgba(6,70,110,0.3)'; ctx.fillRect(0, 0, W, H);
  panel(196, 96, 888, 528, 'rgba(255,253,245,0.97)');
  outlined('DOCK SHOP', 470, 140, 44, '#0b4f6c');
  text('coins: ' + G.coins + ' ¢', 470, 182, 21, '#b8860b', 'center');
  const items = [
    { kind: 'rod', title: G.rod < 2 ? ROD_NAMES[G.rod + 1] : ROD_NAMES[2] + ' (owned)',
      desc: 'wider green zone, faster reel', cost: G.rod < 2 ? ROD_COST[G.rod + 1] : null,
      owned: 'now: ' + ROD_NAMES[G.rod] },
    { kind: 'line', title: G.line < 2 ? LINE_NAMES[G.line + 1] : LINE_NAMES[2] + ' (owned)',
      desc: 'holds far more tension', cost: G.line < 2 ? LINE_COST[G.line + 1] : null,
      owned: 'now: ' + LINE_NAMES[G.line] },
    { kind: 'shrimp', title: 'Pink Shrimp ×5', desc: 'Coral Shelf favourite', cost: 25,
      owned: 'bucket: ×' + G.baitStock[1] },
    { kind: 'squid', title: 'Glow Squid ×3', desc: 'calls rare Blue Deep fish up', cost: 60,
      owned: 'bucket: ×' + G.baitStock[2] },
  ];
  items.forEach((it, i) => {
    const y = 216 + i * 92;
    rr2(232, y, 476, 80, 14); ctx.fillStyle = '#eaf7fb'; ctx.fill();
    ctx.strokeStyle = 'rgba(18,90,130,0.25)'; ctx.lineWidth = 2; ctx.stroke();
    text(it.title, 256, y + 26, 22, '#0b4f6c');
    text(it.desc + ' · ' + it.owned, 256, y + 56, 16, '#5a7d8c', 'left', 600);
    if (it.cost !== null) button(576, y + 16, 112, 48, it.cost + ' ¢ BUY', () => buy(it.kind), G.coins >= it.cost, 17);
    else text('MAX', 632, y + 40, 20, '#2fbf71', 'center');
  });
  // the day's ledger: what the day was worth so far
  rr2(736, 216, 316, 356, 14); ctx.fillStyle = '#fff7e0'; ctx.fill();
  ctx.strokeStyle = 'rgba(184,134,11,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  text('TODAY\'S CATCH LOG', 894, 242, 18, '#8a5a00', 'center');
  if (!G.caughtLog.length) text('nothing yet — cast!', 894, 282, 16, '#a98a4a', 'center', 600);
  G.caughtLog.slice(0, 9).forEach((e, i) => {
    text(e.n, 756, 276 + i * 30, 16.5, '#0b4f6c');
    text(e.kg.toFixed(1) + 'kg +' + e.coins + '¢', 1032, 276 + i * 30, 16.5, '#b8860b', 'right');
  });
  text('day total ' + G.dayCoins + ' / ' + G.quota + ' ¢', 894, 552, 18, '#8a5a00', 'center');
  button(540, 592, 200, 48, 'BACK (B)', toggleShop, true, 18);
}
function drawJournal() {
  ctx.fillStyle = 'rgba(6,70,110,0.3)'; ctx.fillRect(0, 0, W, H);
  panel(150, 84, 980, 552, 'rgba(255,253,245,0.97)');
  outlined('LAGOON JOURNAL — ' + G.journal.size + '/18', 640, 126, 38, '#0b4f6c');
  for (let layer = 0; layer < 3; layer++) {
    text(LAYERS[layer].name.toUpperCase(), 190, 178 + layer * 148, 17, '#5a7d8c');
    SPECIES.filter(s => s.layer === layer).forEach((sp, k) => {
      const idx = SPECIES.indexOf(sp);
      const x = 190 + k * 152, y = 196 + layer * 148;
      rr2(x, y, 140, 108, 12);
      ctx.fillStyle = G.journal.has(idx) ? '#eaf7fb' : '#eef2f4'; ctx.fill();
      if (G.journal.has(idx)) drawFish(x + 70, y + 40, 92, sp, 1, G.t * 5 + idx);
      else {
        drawFish(x + 70, y + 40, 92, { ...sp, body: '#b8cdd6', belly: '#d7e6ec', fin: '#9db8c4' }, 1, 0, 0.85);
        text('?', x + 70, y + 40, 34, '#7d99a8', 'center');
      }
      text(G.journal.has(idx) ? sp.n : '???', x + 70, y + 84, 15.5, '#0b4f6c', 'center');
      text(sp.coins + '¢ · ' + '★'.repeat(sp.fight), x + 70, y + 100, 13, '#8a5a00', 'center', 600);
    });
  }
  button(540, 644, 200, 0 + 44, 'BACK (J)', toggleJournal, true, 18);
}
function drawDayEnd() {
  ctx.fillStyle = 'rgba(30,40,90,0.35)'; ctx.fillRect(0, 0, W, H);
  panel(340, 130, 600, 440, 'rgba(255,253,245,0.97)');
  outlined('SUNSET — DAY ' + G.day + ' DONE', 640, 182, 40, '#0b4f6c');
  for (let s = 0; s < 3; s++) text('★', 580 + s * 60, 244, 54, s < G.dayStars ? '#ffb703' : '#d3dee4', 'center');
  const rows = [
    ['Coins today', G.dayCoins + ' ¢'],
    ['Quota', G.quota + ' ¢'],
    ['Fish caught (all days)', String(G.totalCaught)],
    ['Journal', G.journal.size + ' / 18 species'],
    ['Best combo', '×' + G.bestCombo],
    ['Wallet', G.coins + ' ¢'],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 420, 308 + i * 38, 19, '#5a7d8c');
    text(v, 860, 308 + i * 38, 21, '#0b4f6c', 'right');
  });
  text(G.dayStars ? 'Quota beaten — the dock cheers!' : 'Quota missed — tomorrow the fish owe you.',
    640, 548, 18, '#e8590c', 'center');
  button(520, 578, 240, 52, 'NEXT DAY ▶', () => pressAction(), true, 20);
}

// ---------- render ----------
function render() {
  buttons = [];
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) {
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#7fd8e8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate((canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  ctx.scale(scale, scale);
  if (G.shake > 0) ctx.translate(rr(-6, 6) * G.shake, rr(-4, 4) * G.shake);
  drawSky();
  drawWater();
  // ambient shadows first, the hooked fish on top
  for (const f of fishes) {
    if (f.state === 'hooked') continue;
    const alpha = f.state === 'approach' ? 0.95 : 0.82;
    drawFish(f.x, f.y, f.sp.size * f.scale, f.sp, f.dir, G.t * 7 + f.phase, alpha);
  }
  drawDock();
  drawLine();
  if (G.lineFish && G.lineFish.state === 'hooked') {
    const f = G.lineFish;
    drawFish(f.x, f.y, f.sp.size * 1.12, f.sp, -1, G.t * 13, 1);
    if (f.y < SURFACE) splash(f.x, SURFACE, 1);
  }
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life * 1.6, 0, 1);
    ctx.fillStyle = p.col;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    outlined(f.text, f.x, f.y, f.size, f.col);
  }
  ctx.globalAlpha = 1;
  drawHUD();
  if (G.mode === 'aim') drawAimUI();
  if (G.mode === 'fight') drawFightUI();
  if (G.mode === 'waiting' && SHOT !== 'cover') { // cover shot keeps the title clean
    panel(480, 640, 320, 48, 'rgba(11,79,108,0.88)');
    text('waiting… watch the bobber', 640, 665, 19, '#fff', 'center');
  }
  if (G.mode === 'title' || SHOT === 'cover') drawTitle();
  if (G.mode === 'catch') drawCatch();
  if (G.mode === 'shop') drawShop();
  if (G.mode === 'journal') drawJournal();
  if (G.mode === 'dayend') drawDayEnd();
}

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (?shot=cover|fight|catch|shop&seed=1) ----------
// Builds a rich, honest state through the real engine variables, then holds
// the pose (update() returns early in shot mode) while water and fish keep
// their idle animation from G.t.
function stageShot() {
  if (!SHOT) return;
  G.coins = 486; G.dayCoins = 412; G.quota = 320; G.combo = 4; G.bestCombo = 6;
  G.clock = 13 * 60 + 40; G.weather = WEATHERS[0];
  G.rod = 1; G.line = 1; G.baitStock = [99, 6, 3]; G.totalCaught = 23;
  [0, 1, 2, 3, 4, 6, 7, 8, 10, 12, 14].forEach(i => G.journal.add(i));
  G.caughtLog = [
    { n: 'Mango Snapper', kg: 2.6, coins: 78, layer: 1 },
    { n: 'Coral Trout', kg: 1.7, coins: 41, layer: 0 },
    { n: 'Lantern Cod', kg: 3.4, coins: 112, layer: 2 },
    { n: 'Parrotfish', kg: 1.9, coins: 47, layer: 1 },
    { n: 'Golden Koi', kg: 2.1, coins: 134, layer: 0 },
  ];
  if (SHOT === 'cover') {
    G.mode = 'title'; G.layer = 1; G.bait = 1;
    // a line already in the water with a fish circling the bait
    G.bobber = { x: 1128, y: 448, tx: 1128, ty: 448, t: 1, sunk: true };
    const f = fishes.find(f => f.layer === 1);
    f.sp = SPECIES[8]; f.idx = 8; f.x = 1052; f.y = 452; f.dir = 1; f.state = 'approach';
    G.lineFish = f; G.mode = 'waiting';
    say('Read the shadows. Pick your layer. Cast into the sun!');
  } else if (SHOT === 'fight') {
    G.layer = 2; G.bait = 2;
    const f = fishes.find(f => f.layer === 2);
    f.sp = SPECIES[15]; f.idx = 15; f.state = 'hooked';
    f.x = 742; f.y = 392; f.dir = -1;
    G.lineFish = f;
    G.bobber = { x: 742, y: 395, tx: 880, ty: 472, t: 1, sunk: true };
    G.mode = 'fight'; G.tension = 58; G.distance = 42; G.stamina = 52; G.surge = 2.4; // mid-fight, needle in the green
    say('Hooked a Moonfin Tuna! Keep the needle in the green!');
  } else if (SHOT === 'catch') {
    G.catchCard = { sp: SPECIES[11], idx: 11, kg: 3.18, coins: 168, isNew: true, combo: 4, comboMult: 1.36, sizeFrac: 0.81 };
    G.journal.add(11);
    G.mode = 'catch';
    say('Caught a Rainbow Runner — 3.18 kg, worth 168 coins!');
  } else if (SHOT === 'shop') {
    G.mode = 'shop';
    say('Spend the day\'s coins before tomorrow\'s quota grows.');
  }
  G.messageT = (SHOT === 'cover' || SHOT === 'shop') ? 0 : 99; // ribbon would hide behind those panels
}
stageShot();
if (!SHOT) say('Welcome to Sunspill Lagoon!');
requestAnimationFrame(frame);
