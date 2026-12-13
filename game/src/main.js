// LANTERN TIDE — one wharf, one day, twelve bells.
// An original fishing game drawn and sounded entirely in code: cast from a
// lantern-lit wharf, work the lure through three depths, strike on the bite,
// then win the tension duel before the line snaps. Every catch is counted in
// the creel, written into the day log, and sold at the wharf shop; the order
// board pays bonuses for named species. A day runs dawn to deep night in
// twelve bells, and the end-of-day ledger says what the day was worth.

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const WATER_Y = 408;          // surface line
const WHARF_X = 268;          // end of the planks
const ROD_TIP = { x: 318, y: 252 };

// ---------- deterministic rng (seeded so screenshots are real but stable) ----------
let seed = 7;
function srand(s) { seed = (s >>> 0) || 1; }
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b) { return a + rnd() * (b - a); }
function ri(a, b) { return Math.floor(rr(a, b + 1)); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const TAU = Math.PI * 2;

// ---------- the fish of Lantern Tide (all names, art and prices invented here) ----------
// depth: 0 shallows, 1 mid-water, 2 the deep. bell: the hours it feeds (0..11).
const SPECIES = [
  { id:'sprat',    name:'Cinder Sprat',     depth:0, bell:[0,11], kg:[0.1,0.5],  price:6,   rarity:1, fight:0.25, body:'#f2a65a', belly:'#ffe3b3', fin:'#c96f2e', pattern:'speckle', shape:0.62 },
  { id:'darter',   name:'Pale Darter',      depth:0, bell:[0,6],  kg:[0.2,0.9],  price:11,  rarity:1, fight:0.4,  body:'#b8d8c8', belly:'#f4fbf2', fin:'#6fae94', pattern:'stripe',  shape:0.55 },
  { id:'honeyfin', name:'Honeyfin Bream',   depth:0, bell:[1,8],  kg:[0.4,1.6],  price:18,  rarity:2, fight:0.5,  body:'#e8c24a', belly:'#fff0bc', fin:'#b98a1e', pattern:'bands',   shape:0.95 },
  { id:'brine',    name:'Brine Bass',       depth:1, bell:[0,11], kg:[0.8,3.2],  price:26,  rarity:2, fight:0.75, body:'#4f8f7b', belly:'#cfe8d8', fin:'#2e5f4f', pattern:'stripe',  shape:0.8 },
  { id:'copper',   name:'Copperback',       depth:1, bell:[2,9],  kg:[1.0,3.8],  price:34,  rarity:2, fight:0.85, body:'#b4653a', belly:'#f3cfa8', fin:'#7c3f20', pattern:'speckle', shape:0.82 },
  { id:'mirage',   name:'Mirage Carp',      depth:1, bell:[3,10], kg:[1.4,5.0],  price:48,  rarity:3, fight:0.95, body:'#d98cb3', belly:'#ffe0ee', fin:'#a24e7c', pattern:'bands',   shape:0.9 },
  { id:'pike',     name:'Storm Pike',       depth:1, bell:[5,11], kg:[1.2,4.6],  price:55,  rarity:3, fight:1.25, body:'#5b7fa6', belly:'#d6e6f5', fin:'#33506e', pattern:'speckle', shape:0.5 },
  { id:'eel',      name:'Gloam Eel',        depth:2, bell:[7,11], kg:[0.9,3.4],  price:62,  rarity:3, fight:1.1,  body:'#4a4e7a', belly:'#aab0e0', fin:'#2c2f52', pattern:'plain',   shape:0.34 },
  { id:'ray',      name:'Velvet Ray',       depth:2, bell:[4,11], kg:[2.0,7.0],  price:78,  rarity:3, fight:1.05, body:'#7a5ba6', belly:'#e2d4f5', fin:'#4c3670', pattern:'speckle', shape:1.25 },
  { id:'catfish',  name:'Nightjar Catfish', depth:2, bell:[8,11], kg:[2.5,9.0],  price:95,  rarity:4, fight:1.35, body:'#3e4a5a', belly:'#b9c6d4', fin:'#232c38', pattern:'plain',   shape:0.78 },
  { id:'aurora',   name:'Aurora Salmon',    depth:1, bell:[0,2],  kg:[1.8,6.0],  price:110, rarity:4, fight:1.45, body:'#3fbfae', belly:'#d9fff4', fin:'#e86a92', pattern:'bands',   shape:0.72 },
  { id:'sturgeon', name:'Crown Sturgeon',   depth:2, bell:[6,11], kg:[4.0,14.0], price:150, rarity:4, fight:1.6,  body:'#8a7a4a', belly:'#efe3bc', fin:'#5a4c26', pattern:'bands',   shape:0.66 },
  { id:'moon',     name:'Moon Mackerel',    depth:0, bell:[9,11], kg:[0.6,2.2],  price:88,  rarity:4, fight:1.2,  body:'#c9d6ff', belly:'#ffffff', fin:'#7d92d9', pattern:'stripe',  shape:0.58 },
  { id:'leviathan',name:'Old Bell Leviathan',depth:2,bell:[10,11],kg:[12.0,30.0],price:420, rarity:5, fight:2.1,  body:'#274b63', belly:'#9fd8e8', fin:'#ffb84d', pattern:'bands',   shape:0.7 },
];
const BAITS = [
  { id:'crumb',  name:'Dock Crumbs',   price:0,   bite:1.0,  rare:0.0,  blurb:'free, and the sprats know it' },
  { id:'worm',   name:'Lantern Worms', price:25,  bite:1.35, rare:0.06, blurb:'they glow a little. so do the fish' },
  { id:'squid',  name:'Velvet Squid',  price:70,  bite:1.6,  rare:0.14, blurb:'deep-water table manners' },
  { id:'bell',   name:'Bell-Chime Lure',price:160,bite:1.9,  rare:0.26, blurb:'it rings under water. something answers' },
];
const RODS = [
  { name:'Wharf Reed',      price:0,   cast:1.0,  line:1.0,  reel:1.0 },
  { name:'Copperbound Rod', price:90,  cast:1.18, line:1.35, reel:1.2 },
  { name:'Tideglass Rod',   price:240, cast:1.4,  line:1.8,  reel:1.45 },
];
const WEATHERS = [
  { name:'Glass Calm', bite:1.0,  sky:0 },
  { name:'Soft Rain',  bite:1.25, sky:1 },
  { name:'Brisk Wind', bite:0.9,  sky:2 },
  { name:'Lantern Mist',bite:1.4, sky:3 },
];

// ---------- state ----------
const G = {
  mode: 'title',            // title | aim | charge | cast | sink | bite | fight | caught | shop | dayend
  t: 0, day: 1, bell: 0, bellT: 0,
  coins: 40, dayCoins: 0, casts: 0,
  creel: [],                // caught fish this day, counted
  log: [],                  // day log lines {bell, text, value}
  journal: {},              // species id -> best kg
  totalCaught: 0, bestKg: 0, bestName: '',
  bait: 0, baitOwned: [true, false, false, false],
  rod: 0, lantern: false,
  weather: WEATHERS[0],
  orders: [],
  combo: 0, msg: '', msgT: 0,
  power: 0, powerDir: 1, aimX: 760,
  lure: null, fish: [], hooked: null,
  tension: 0, strain: 0, distance: 0, fishRun: 0, runT: 0,
  splash: [], rings: [], sparks: [], bubbles: [], clouds: [], stars: [],
  shake: 0, flash: 0, muted: false, help: false,
  shopTab: 'log', catchCard: null, daySummary: null,
  nibble: 0, biteWindow: 0, waitT: 0, jig: 0,
};
for (let i = 0; i < 90; i++) G.stars.push({ x: rnd() * W, y: rnd() * 300, r: rr(0.6, 1.9), tw: rr(0, TAU) });
for (let i = 0; i < 9; i++) G.clouds.push({ x: rr(-100, W), y: rr(36, 190), s: rr(0.7, 1.7), v: rr(2, 7) });
for (let i = 0; i < 46; i++) G.bubbles.push({ x: rr(300, W - 20), y: rr(WATER_Y + 30, H - 16), r: rr(1, 3.4), v: rr(6, 20) });

function newOrders() {
  const pool = SPECIES.filter(s => s.rarity <= 4);
  G.orders = [];
  for (let i = 0; i < 3; i++) {
    const sp = pool[Math.floor(rnd() * pool.length)];
    G.orders.push({ sp: sp.id, name: sp.name, need: ri(1, 3), got: 0, bonus: Math.round(sp.price * rr(1.6, 2.4)) });
  }
}
newOrders();

function say(text, secs = 3.2) { G.msg = text; G.msgT = secs; }
function bellName(b) {
  return ['First Light','Morning Bell','Second Bell','Noon Bell','Afternoon Bell','Long Light',
          'Ember Bell','Dusk Bell','Lantern Bell','Night Bell','Deep Bell','Last Bell'][clamp(b, 0, 11)];
}

// ---------- sound: everything synthesised, nothing loaded ----------
let AC = null, master = null;
function audio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = G.muted ? 0 : 0.5; master.connect(AC.destination);
    // gentle water bed: filtered noise, breathing slowly
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = AC.createGain(); g.gain.value = 0.05;
    const lfo = AC.createOscillator(), lg = AC.createGain();
    lfo.frequency.value = 0.09; lg.gain.value = 0.022;
    lfo.connect(lg); lg.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(master); src.start(); lfo.start();
  } catch (e) { AC = null; }
  return AC;
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!audio()) return;
  const t0 = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseBurst(dur, freq, vol, delay = 0) {
  if (!audio()) return;
  const t0 = AC.currentTime + delay;
  const len = Math.floor(AC.sampleRate * dur), buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = AC.createBufferSource(); s.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  const g = AC.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}
const sfx = {
  cast()   { noiseBurst(0.35, 900, 0.12); tone(520, 0.3, 'sine', 0.05, 980); },
  splash(big = 1) { noiseBurst(0.28 * big, 700, 0.16 * big); tone(210, 0.22, 'sine', 0.08, 90); },
  nibble() { tone(880, 0.09, 'triangle', 0.1); },
  bite()   { tone(1240, 0.14, 'square', 0.07); tone(1660, 0.18, 'square', 0.06, null, 0.09); },
  hook()   { noiseBurst(0.18, 1400, 0.14); tone(340, 0.25, 'triangle', 0.14, 720); },
  reel()   { tone(1900 + Math.random() * 500, 0.03, 'square', 0.025); },
  snap()   { noiseBurst(0.12, 2600, 0.2); tone(900, 0.4, 'sawtooth', 0.08, 140); },
  coin()   { tone(1320, 0.1, 'triangle', 0.12); tone(1760, 0.16, 'triangle', 0.12, null, 0.07); },
  bell()   { tone(392, 1.6, 'sine', 0.14); tone(587, 1.2, 'sine', 0.06); tone(784, 0.9, 'sine', 0.04); },
  catchJingle(rarity) {
    const base = [523, 587, 659, 784, 880, 1047];
    for (let i = 0; i < 3 + rarity; i++) tone(base[i % base.length] * (i > 4 ? 2 : 1), 0.34, 'triangle', 0.13, null, i * 0.09);
  },
};

// ---------- the water is alive: ambient fish at three depths ----------
const DEPTH_Y = [WATER_Y + 74, WATER_Y + 168, WATER_Y + 256];
function spawnFish() {
  G.fish = [];
  for (let i = 0; i < 15; i++) {
    const depth = i % 3;
    const cands = SPECIES.filter(s => s.depth === depth);
    const sp = cands[Math.floor(rnd() * cands.length)];
    G.fish.push({
      sp, depth, x: rr(360, W - 60), y: DEPTH_Y[depth] + rr(-26, 26),
      dir: rnd() < 0.5 ? -1 : 1, speed: rr(14, 34), phase: rr(0, TAU),
      size: rr(0.55, 1.05), curious: 0,
    });
  }
}
spawnFish();

function speciesForBite(depth) {
  const bait = BAITS[G.bait];
  let pool = SPECIES.filter(s => s.depth === depth && G.bell >= s.bell[0] && G.bell <= s.bell[1]);
  if (!pool.length) pool = SPECIES.filter(s => s.depth === depth);
  const weights = pool.map(s => {
    let w = Math.pow(0.42, s.rarity - 1);
    if (s.rarity >= 4) w *= (0.35 + bait.rare * 3.2) * (G.lantern && G.bell >= 8 ? 1.9 : 1);
    if (s.id === 'leviathan') w *= G.bait === 3 ? 1.6 : 0.25;
    return w;
  });
  let sum = weights.reduce((a, b) => a + b, 0), roll = rnd() * sum;
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) return pool[i]; }
  return pool[0];
}

// ---------- casting, sinking, the bite, the duel ----------
function startCast() {
  const rod = RODS[G.rod];
  const targetX = clamp(430 + G.power * 640 * rod.cast, 430, W - 46);
  G.lure = {
    x: ROD_TIP.x, y: ROD_TIP.y, vx: (targetX - ROD_TIP.x) / 0.95,
    vy: -330 - G.power * 130, state: 'fly', depth: 1, depthY: DEPTH_Y[1],
    bob: 0, targetX,
  };
  G.mode = 'cast'; G.casts++;
  sfx.cast();
}
function lureSplash() {
  const l = G.lure;
  l.state = 'sink'; l.y = WATER_Y + 4;
  G.mode = 'sink'; G.waitT = 0; G.nibble = 0;
  for (let i = 0; i < 26; i++) G.splash.push({ x: l.x + rr(-6, 6), y: WATER_Y, vx: rr(-70, 70), vy: rr(-190, -60), r: rr(1.4, 3.6), life: rr(0.4, 0.8) });
  G.rings.push({ x: l.x, y: WATER_Y + 3, r: 6, life: 1 });
  sfx.splash(1);
  say('Work the lure: ↑ ↓ choose a depth, A / D jig it. Strike on the !', 3.6);
}
function hookFish() {
  const sp = speciesForBite(G.lure.depth);
  const kg = rr(sp.kg[0], sp.kg[1]);
  const sizeFrac = (kg - sp.kg[0]) / Math.max(0.01, sp.kg[1] - sp.kg[0]);
  G.hooked = { sp, kg, sizeFrac, x: G.lure.x, y: G.lure.y, phase: rr(0, TAU), jump: 0, jumpV: 0 };
  G.distance = clamp((G.lure.x - WHARF_X) / 7.5, 18, 120);
  G.tension = 0.42; G.strain = 0; G.fishRun = 0; G.runT = rr(0.8, 1.6);
  G.mode = 'fight';
  G.shake = 5; sfx.hook(); sfx.splash(1.3);
  for (let i = 0; i < 34; i++) G.splash.push({ x: G.lure.x + rr(-10, 10), y: WATER_Y, vx: rr(-110, 110), vy: rr(-260, -80), r: rr(1.6, 4), life: rr(0.4, 0.9) });
  say(sp.name + ' on the line! Hold to reel — keep the needle in the green.', 3.4);
}
function landFish() {
  const h = G.hooked, sp = h.sp;
  const value = Math.round(sp.price * (0.65 + h.sizeFrac * 0.9) * (1 + G.combo * 0.06));
  const entry = { sp: sp.id, name: sp.name, kg: h.kg, value, rarity: sp.rarity, bell: G.bell };
  G.creel.push(entry);
  G.totalCaught++; G.combo++;
  if (h.kg > G.bestKg) { G.bestKg = h.kg; G.bestName = sp.name; }
  if (!G.journal[sp.id] || h.kg > G.journal[sp.id]) G.journal[sp.id] = h.kg;
  G.log.unshift({ bell: G.bell, text: sp.name + ' · ' + h.kg.toFixed(1) + ' kg', value });
  for (const o of G.orders) if (o.sp === sp.id && o.got < o.need) o.got++;
  G.catchCard = { ...entry, spObj: sp, sizeFrac: h.sizeFrac, t: 0 };
  G.mode = 'caught'; G.hooked = null; G.lure = null;
  G.flash = 0.5;
  for (let i = 0; i < 42; i++) G.sparks.push({ x: 392 + rr(-70, 70), y: 300 + rr(-60, 40), vx: rr(-40, 40), vy: rr(-90, -10), r: rr(1.4, 3.2), life: rr(0.6, 1.3), hue: pick(['#ffd98a', '#9fe8ff', '#ffb3c8', '#c8ffb3']) });
  sfx.catchJingle(sp.rarity); sfx.splash(0.8);
  advanceBell(0.34);
}
function loseFish(why) {
  G.combo = 0;
  say(why, 3.6);
  if (why.includes('snapped')) sfx.snap(); else sfx.splash(1.1);
  G.hooked = null; G.lure = null; G.mode = 'aim'; G.power = 0;
  advanceBell(0.22);
}
function advanceBell(frac) {
  G.bellT += frac;
  while (G.bellT >= 1) {
    G.bellT -= 1; G.bell++;
    if (G.bell >= 12) { endDay(); return; }
    sfx.bell();
    say(bellName(G.bell) + ' — ' + (12 - G.bell) + ' bells of light left.', 3);
  }
}
function creelValue() { return G.creel.reduce((a, c) => a + c.value, 0); }
function endDay() {
  const sold = creelValue();
  let orderBonus = 0;
  for (const o of G.orders) if (o.got >= o.need) orderBonus += o.bonus;
  G.daySummary = {
    day: G.day, caught: G.creel.length, sold, orderBonus,
    best: G.creel.slice().sort((a, b) => b.value - a.value)[0] || null,
    total: sold + orderBonus,
  };
  G.coins += sold + orderBonus; G.dayCoins = sold + orderBonus;
  G.mode = 'dayend'; G.lure = null; G.hooked = null;
  sfx.bell(); setTimeout(() => sfx.coin(), 350);
}
function nextDay() {
  G.day++; G.bell = 0; G.bellT = 0; G.creel = []; G.log = []; G.combo = 0; G.casts = 0;
  G.weather = pick(WEATHERS);
  newOrders(); spawnFish();
  G.mode = 'aim'; G.power = 0;
  say('Day ' + G.day + ' — ' + G.weather.name + '. The wharf bell rings at first light.', 4);
}

// ---------- shop actions ----------
function sellCreel() {
  if (!G.creel.length) { say('The creel is empty — nothing to sell yet.', 2.6); return; }
  const v = creelValue();
  G.coins += v; G.dayCoins += v;
  G.log.unshift({ bell: G.bell, text: 'Sold ' + G.creel.length + ' fish at the wharf shop', value: v });
  G.creel = [];
  sfx.coin();
  say('Sold for ' + v + ' coins. The shopkeeper nods, impressed-ish.', 3);
}
function claimOrders() {
  let paid = 0;
  for (const o of G.orders) if (o.got >= o.need && !o.paid) { o.paid = true; paid += o.bonus; }
  if (!paid) { say('No finished orders yet — the board waits.', 2.6); return; }
  G.coins += paid; G.dayCoins += paid;
  G.log.unshift({ bell: G.bell, text: 'Order board bonuses claimed', value: paid });
  sfx.coin(); say('Order bonuses: +' + paid + ' coins.', 3);
}
function buy(kind, idx) {
  if (kind === 'bait') {
    if (G.baitOwned[idx]) { G.bait = idx; say(BAITS[idx].name + ' tied on.', 2.4); return; }
    if (G.coins < BAITS[idx].price) { say('Not enough coins for ' + BAITS[idx].name + '.', 2.6); return; }
    G.coins -= BAITS[idx].price; G.baitOwned[idx] = true; G.bait = idx;
  } else if (kind === 'rod') {
    if (idx <= G.rod) { say('You already fish with a finer rod.', 2.4); return; }
    if (G.coins < RODS[idx].price) { say('Not enough coins for the ' + RODS[idx].name + '.', 2.6); return; }
    G.coins -= RODS[idx].price; G.rod = idx;
  } else if (kind === 'lantern') {
    if (G.lantern) { say('Your storm lantern already burns.', 2.4); return; }
    if (G.coins < 120) { say('The storm lantern costs 120 coins.', 2.6); return; }
    G.coins -= 120; G.lantern = true;
  }
  sfx.coin(); say('Bought. The wharf approves of your ambition.', 2.8);
}

// ---------- input ----------
const keys = {};
let mouse = { x: 760, y: 300, down: false };
function pressAction() {
  audio();
  if (G.mode === 'title') { G.mode = 'aim'; say('Hold SPACE or mouse to charge the cast, release to throw.', 4); return; }
  if (G.mode === 'aim') { G.mode = 'charge'; G.power = 0; G.powerDir = 1; return; }
  if (G.mode === 'bite') { hookFish(); return; }
  if (G.mode === 'caught') { G.mode = 'aim'; G.power = 0; G.catchCard = null; return; }
  if (G.mode === 'dayend') { nextDay(); return; }
}
function releaseAction() {
  if (G.mode === 'charge') startCast();
}
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  audio();
  if (e.code === 'Space' || e.code === 'Enter') pressAction();
  if (e.code === 'KeyM') { G.muted = !G.muted; if (master) master.gain.value = G.muted ? 0 : 0.5; }
  if (e.code === 'KeyH') G.help = !G.help;
  if (e.code === 'Tab' || e.code === 'KeyL') {
    if (G.mode === 'shop') G.mode = 'aim';
    else if (['aim', 'title', 'caught'].includes(G.mode)) { G.mode = 'shop'; G.shopTab = 'log'; }
  }
  if (e.code === 'KeyB' && ['aim', 'title'].includes(G.mode)) { G.mode = 'shop'; G.shopTab = 'shop'; }
  if (e.code === 'Escape') { G.mode = G.mode === 'shop' ? 'aim' : G.mode; G.help = false; }
  if (G.mode === 'sink' && G.lure) {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') G.lure.depth = clamp(G.lure.depth - 1, 0, 2);
    if (e.code === 'ArrowDown' || e.code === 'KeyS') G.lure.depth = clamp(G.lure.depth + 1, 0, 2);
  }
  if (G.mode === 'shop') {
    if (e.code === 'Digit1') G.shopTab = 'log';
    if (e.code === 'Digit2') G.shopTab = 'shop';
    if (e.code === 'Digit3') G.shopTab = 'journal';
  }
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'Space' || e.code === 'Enter') releaseAction();
});
function canvasPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
cv.addEventListener('pointermove', e => { const p = canvasPos(e); mouse.x = p.x; mouse.y = p.y; });
cv.addEventListener('pointerdown', e => {
  const p = canvasPos(e); mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  audio();
  if (G.mode === 'shop') { shopClick(p.x, p.y); return; }
  if (hudClick(p.x, p.y)) return;
  pressAction();
});
addEventListener('pointerup', () => { mouse.down = false; releaseAction(); });
cv.addEventListener('wheel', e => {
  if (G.mode === 'sink' && G.lure) G.lure.depth = clamp(G.lure.depth + (e.deltaY > 0 ? 1 : -1), 0, 2);
}, { passive: true });

// clickable HUD / shop regions, rebuilt each frame by the draw code
let clickZones = [];
function hudClick(x, y) {
  for (const z of clickZones) if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) { z.fn(); return true; }
  return false;
}
function shopClick(x, y) { hudClick(x, y); }

// ---------- simulation ----------
function update(dt) {
  G.t += dt;
  if (G.msgT > 0) G.msgT -= dt;
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 14);
  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.6);
  for (const c of G.clouds) { c.x += c.v * dt * (G.weather.sky === 2 ? 3.2 : 1); if (c.x > W + 220) c.x = -220; }
  for (const b of G.bubbles) { b.y -= b.v * dt; b.x += Math.sin(G.t * 2 + b.y * 0.05) * 4 * dt; if (b.y < WATER_Y + 14) { b.y = H - 12; b.x = rr(320, W - 20); } }
  for (const p of G.splash) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 640 * dt; p.life -= dt; }
  G.splash = G.splash.filter(p => p.life > 0 && p.y < WATER_Y + 26);
  for (const r of G.rings) { r.r += 46 * dt; r.life -= dt * 0.75; }
  G.rings = G.rings.filter(r => r.life > 0);
  for (const s of G.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt; s.life -= dt; }
  G.sparks = G.sparks.filter(s => s.life > 0);

  // ambient fish swim; the curious drift toward a sunk lure
  for (const f of G.fish) {
    f.phase += dt * (2.2 + f.speed * 0.05);
    let tx = null;
    if (G.lure && G.lure.state === 'sink' && f.depth === G.lure.depth) tx = G.lure.x;
    if (tx !== null && Math.abs(tx - f.x) < 330) {
      f.dir = tx > f.x ? 1 : -1;
      f.x += f.dir * (f.speed + 26) * dt;
      f.y += (DEPTH_Y[f.depth] + Math.sin(f.phase) * 10 - f.y) * dt * 1.4;
    } else {
      f.x += f.dir * f.speed * dt;
      f.y += Math.sin(f.phase * 0.7) * 7 * dt;
      if (f.x > W - 44) f.dir = -1;
      if (f.x < 330) f.dir = 1;
    }
    f.y = clamp(f.y, WATER_Y + 34, H - 26);
  }

  if (G.mode === 'aim') {
    G.aimX = clamp(mouse.x, 430, W - 46);
    if (keys.ArrowLeft || keys.KeyA) G.aimX = clamp(G.aimX - 260 * dt, 430, W - 46);
    if (keys.ArrowRight || keys.KeyD) G.aimX = clamp(G.aimX + 260 * dt, 430, W - 46);
  }
  if (G.mode === 'charge') {
    G.power += G.powerDir * dt * 1.15;
    if (G.power >= 1) { G.power = 1; G.powerDir = -1; }
    if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
  }
  if (G.mode === 'cast' && G.lure) {
    const l = G.lure;
    l.x += l.vx * dt; l.y += l.vy * dt; l.vy += 690 * dt;
    if (l.y >= WATER_Y && l.vy > 0) { l.x = clamp(l.x, 400, W - 40); lureSplash(); }
  }
  if (G.mode === 'sink' && G.lure) {
    const l = G.lure;
    l.depthY = DEPTH_Y[l.depth] + Math.sin(G.t * 2.4) * 7;
    l.y += (l.depthY - l.y) * Math.min(1, dt * 2.6);
    G.jig = Math.max(0, G.jig - dt * 1.8);
    if (keys.KeyA || keys.ArrowLeft) { l.x = clamp(l.x - 92 * dt, 360, W - 40); G.jig = 1; }
    if (keys.KeyD || keys.ArrowRight) { l.x = clamp(l.x + 92 * dt, 360, W - 40); G.jig = 1; }
    if (rnd() < dt * 1.6) G.rings.push({ x: l.x, y: WATER_Y + 3, r: 4, life: 0.8 });
    G.waitT += dt;
    const bait = BAITS[G.bait];
    const rate = 0.16 * bait.bite * G.weather.bite * (1 + G.jig * 0.9) * (G.lantern && G.bell >= 8 ? 1.35 : 1);
    if (G.waitT > 1.1 && rnd() < rate * dt * 3.2) {
      G.nibble++;
      G.rings.push({ x: l.x, y: WATER_Y + 3, r: 8, life: 1 });
      sfx.nibble();
      if (G.nibble >= ri(2, 4)) {
        G.mode = 'bite'; G.biteWindow = 0.85;
        sfx.bite(); G.shake = 2.5;
      }
    }
    if (G.waitT > 26) { say('Nothing stirs. Reel in and cast again.', 3); G.lure = null; G.mode = 'aim'; advanceBell(0.18); }
  }
  if (G.mode === 'bite') {
    G.biteWindow -= dt;
    if (G.biteWindow <= 0) {
      G.combo = 0;
      say('Too slow — it spat the hook and told the others.', 3.2);
      G.lure = null; G.mode = 'aim'; advanceBell(0.16);
    }
  }
  if (G.mode === 'fight' && G.hooked) {
    const h = G.hooked, rod = RODS[G.rod];
    const reeling = keys.Space || mouse.down;
    G.runT -= dt;
    if (G.runT <= 0) { G.fishRun = rnd() < 0.62 ? rr(0.5, 1.15) * h.sp.fight : -0.35; G.runT = rr(0.9, 2.1); }
    const pull = 0.34 * h.sp.fight * (0.7 + h.sizeFrac * 0.7) + G.fishRun * 0.5;
    if (reeling) {
      G.tension += (0.55 + pull) * dt;
      G.distance -= (9.6 * rod.reel - G.fishRun * 6.5 * h.sp.fight) * dt;
      if (rnd() < dt * 22) sfx.reel();
    } else {
      G.tension -= 0.85 * dt;
      G.distance += G.fishRun * 4.6 * h.sp.fight * dt;
    }
    G.tension = clamp(G.tension, 0, 1.12);
    G.distance = clamp(G.distance, 0, 150);
    if (G.tension > 0.86) G.strain += dt * (G.tension - 0.8) * 2.6 / rod.line;
    else G.strain = Math.max(0, G.strain - dt * 0.5);
    // the fish works its way along the line, leaping when close
    h.x = WHARF_X + 66 + G.distance * 7.4;
    h.y = WATER_Y + 40 + Math.sin(G.t * 3.1 + h.phase) * 30 + G.distance * 0.55;
    if (G.distance < 34 && rnd() < dt * 0.55 && h.jump <= 0) { h.jump = 1; h.jumpV = rr(300, 430); sfx.splash(1.2); }
    if (h.jump > 0) {
      h.y -= h.jumpV * dt; h.jumpV -= 880 * dt;
      if (h.y > WATER_Y + 26) { h.jump = 0; sfx.splash(1.25); for (let i = 0; i < 22; i++) G.splash.push({ x: h.x + rr(-8, 8), y: WATER_Y, vx: rr(-90, 90), vy: rr(-220, -70), r: rr(1.5, 3.8), life: rr(0.4, 0.85) }); }
    }
    if (rnd() < dt * 6) G.rings.push({ x: h.x, y: WATER_Y + 3, r: 6, life: 0.9 });
    if (G.strain >= 1) loseFish('The line snapped with a sound like a plucked harp. Gone.');
    else if (G.distance >= 148) loseFish('It ran for the deep and the reel gave up first.');
    else if (G.distance <= 0.5) landFish();
  }
  if (G.mode === 'caught' && G.catchCard) G.catchCard.t += dt;
}

// ---------- painting the wharf ----------
const SKIES = [
  ['#2c3e63', '#e8907c', '#ffd9a0'], ['#3d6a9e', '#9fc6e8', '#ffe9c4'],
  ['#4a90c4', '#bfe0f2', '#fff6da'], ['#3f8ac2', '#c4e6f7', '#ffffff'],
  ['#4a8ab8', '#bcdcf0', '#fff2cf'], ['#5a84b0', '#f0c9a0', '#ffe3b0'],
  ['#5a5f96', '#f09a6a', '#ffc98a'], ['#43386e', '#e87a5a', '#ffb37a'],
  ['#2c2a55', '#8a5a8e', '#f0a56a'], ['#1c2148', '#4a4478', '#c98a6a'],
  ['#121636', '#2c3060', '#8a6a8e'], ['#0c102c', '#1e2450', '#5a4a78'],
];
function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return 'rgb(' + A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',') + ')';
}
function skyColors() {
  const f = clamp(G.bell + G.bellT, 0, 11);
  const i = Math.min(10, Math.floor(f)), t = f - i;
  return [0, 1, 2].map(k => mix(SKIES[i][k], SKIES[i + 1][k], t));
}
function nightFrac() { return clamp((G.bell + G.bellT - 6.5) / 4, 0, 1); }

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(x, y, w, h, fill = 'rgba(14,26,44,0.86)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  roundRect(x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255,214,150,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
}
function text(str, x, y, size = 16, color = '#f5ecd8', align = 'left', weight = '600') {
  ctx.font = weight + ' ' + size + 'px "Segoe UI","Trebuchet MS",Verdana,sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

function drawSky() {
  const [top, mid, glow] = skyColors();
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, glow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y + 2);
  const nf = nightFrac();
  if (nf > 0.03) {
    for (const s of G.stars) {
      ctx.globalAlpha = nf * (0.45 + 0.55 * Math.abs(Math.sin(G.t * 1.4 + s.tw)));
      ctx.fillStyle = '#eef2ff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // sun by day, moon by night, both riding the same arc
  const dayF = clamp((G.bell + G.bellT) / 8, 0, 1);
  const sx = lerp(180, 1090, dayF), sy = 330 - Math.sin(dayF * Math.PI) * 240;
  if (G.bell < 9) {
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
    sg.addColorStop(0, 'rgba(255,240,200,0.95)'); sg.addColorStop(0.25, 'rgba(255,205,130,0.45)'); sg.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 130, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(sx, sy, 27, 0, TAU); ctx.fill();
  }
  if (nf > 0.05) {
    const mx = 1052, my = 96;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
    mg.addColorStop(0, 'rgba(230,238,255,' + 0.8 * nf + ')'); mg.addColorStop(1, 'rgba(200,215,255,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 90, 0, TAU); ctx.fill();
    ctx.fillStyle = '#eef2ff'; ctx.beginPath(); ctx.arc(mx, my, 24, 0, TAU); ctx.fill();
    ctx.fillStyle = mix(SKIES[11][0], '#2c3060', 0.4);
    ctx.beginPath(); ctx.arc(mx - 11, my - 5, 20, 0, TAU); ctx.fill();
  }
  // clouds, tinted by the hour
  for (const c of G.clouds) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s * 0.62);
    ctx.fillStyle = 'rgba(255,250,240,' + (0.34 - nf * 0.2) + ')';
    for (const [cx, cy, r] of [[0, 0, 42], [38, 6, 32], [-40, 8, 30], [8, -14, 30]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  // far hills and the little lighthouse across the bay
  ctx.fillStyle = mix('#3d5a74', '#141c38', nf);
  ctx.beginPath(); ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, WATER_Y - 34 - 46 * Math.abs(Math.sin(x * 0.004 + 1.2)) - 18 * Math.sin(x * 0.011));
  ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fill();
  const lx = 1152, ly = WATER_Y - 92;
  ctx.fillStyle = mix('#e8e2d4', '#8a90a8', nf);
  ctx.beginPath(); ctx.moveTo(lx - 13, WATER_Y - 18); ctx.lineTo(lx - 8, ly); ctx.lineTo(lx + 8, ly); ctx.lineTo(lx + 13, WATER_Y - 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c65a4a';
  ctx.fillRect(lx - 10.5, ly + 22, 21, 13); ctx.fillRect(lx - 12, ly + 50, 24, 13);
  ctx.fillStyle = '#2c3444'; ctx.fillRect(lx - 9, ly - 14, 18, 14);
  ctx.beginPath(); ctx.moveTo(lx - 12, ly - 14); ctx.lineTo(lx, ly - 28); ctx.lineTo(lx + 12, ly - 14); ctx.closePath(); ctx.fill();
  const beam = 0.25 + nf * 0.75;
  const bg = ctx.createRadialGradient(lx, ly - 7, 2, lx, ly - 7, 60);
  bg.addColorStop(0, 'rgba(255,230,160,' + beam + ')'); bg.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(lx, ly - 7, 60, 0, TAU); ctx.fill();
  if (nf > 0.2) {
    ctx.save(); ctx.globalAlpha = nf * 0.16;
    ctx.translate(lx, ly - 7); ctx.rotate(Math.sin(G.t * 0.24) * 0.5 - 0.12);
    ctx.fillStyle = '#ffe9b0';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-560, -46); ctx.lineTo(-560, 46); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // gulls by day
  if (nf < 0.6) {
    ctx.strokeStyle = 'rgba(40,54,74,0.75)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const gx = ((G.t * (14 + i * 3) + i * 260) % (W + 160)) - 80;
      const gy = 92 + i * 26 + Math.sin(G.t * 1.7 + i * 2) * 9;
      const flap = Math.sin(G.t * 7 + i * 1.7) * 6;
      ctx.beginPath();
      ctx.moveTo(gx - 13, gy + flap); ctx.quadraticCurveTo(gx - 4, gy - 5, gx, gy);
      ctx.quadraticCurveTo(gx + 4, gy - 5, gx + 13, gy + flap);
      ctx.stroke();
    }
  }
  if (G.weather.sky === 1) { // soft rain
    ctx.strokeStyle = 'rgba(200,225,255,0.4)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 110; i++) {
      const rx = ((i * 173 + G.t * 260) % W), ry = ((i * 97 + G.t * 620) % WATER_Y);
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 15);
    }
    ctx.stroke();
  }
}

function drawWater() {
  const nf = nightFrac();
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, mix('#3f8fae', '#16264a', nf));
  g.addColorStop(0.35, mix('#2a6a8e', '#101e3e', nf));
  g.addColorStop(1, mix('#173f5c', '#081228', nf));
  ctx.fillStyle = g; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun / moon glitter path
  const dayF = clamp((G.bell + G.bellT) / 8, 0, 1);
  const gx = G.bell < 9 ? lerp(180, 1090, dayF) : 1052;
  for (let i = 0; i < 44; i++) {
    const y = WATER_Y + 8 + i * 6.4;
    const wob = Math.sin(G.t * 2.2 + i * 1.7) * (10 + i * 1.5);
    ctx.globalAlpha = (G.bell < 9 ? 0.34 : 0.3) * (1 - i / 52);
    ctx.fillStyle = G.bell < 9 ? '#ffd98a' : '#cfe0ff';
    const w = 16 + i * 2.6 + Math.sin(G.t * 3 + i) * 8;
    roundRect(gx + wob - w / 2, y, w, 2.6, 1.3); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // layered wave strokes
  for (let row = 0; row < 7; row++) {
    const y = WATER_Y + 12 + row * 40;
    ctx.strokeStyle = 'rgba(190,230,250,' + (0.2 - row * 0.02) + ')';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 26) {
      const yy = y + Math.sin(x * 0.02 + G.t * (1.6 + row * 0.22) + row * 2) * 3.4;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // depth guides, faint, so the three storeys of the bay read at a glance
  ctx.setLineDash([3, 9]);
  for (let d = 0; d < 3; d++) {
    ctx.strokeStyle = 'rgba(180,225,255,0.14)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(340, DEPTH_Y[d]); ctx.lineTo(W - 26, DEPTH_Y[d]); ctx.stroke();
    text(['shallows', 'mid-water', 'the deep'][d], W - 30, DEPTH_Y[d] - 12, 12, 'rgba(200,232,255,0.55)', 'right', '600');
  }
  ctx.setLineDash([]);
  // kelp and rocks on the bed
  for (let i = 0; i < 12; i++) {
    const kx = 380 + i * 76 + Math.sin(i * 7.3) * 18;
    ctx.strokeStyle = 'rgba(46,120,92,' + (0.75 - nf * 0.3) + ')'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(kx, H - 4);
    ctx.quadraticCurveTo(kx + Math.sin(G.t * 1.3 + i) * 14, H - 52, kx + Math.sin(G.t * 1.3 + i + 1) * 22, H - 92 - (i % 3) * 22);
    ctx.stroke();
  }
  ctx.fillStyle = mix('#4a5a68', '#1a2438', nf);
  for (const [rx, rw] of [[430, 90], [700, 130], [990, 110], [1180, 80]]) {
    ctx.beginPath(); ctx.ellipse(rx, H - 2, rw / 2, 20, 0, Math.PI, TAU); ctx.fill();
  }
  for (const b of G.bubbles) {
    ctx.strokeStyle = 'rgba(210,240,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();
  }
  if (G.weather.sky === 3) { // lantern mist
    const mg = ctx.createLinearGradient(0, WATER_Y - 70, 0, WATER_Y + 90);
    mg.addColorStop(0, 'rgba(240,240,250,0)'); mg.addColorStop(0.5, 'rgba(240,240,250,0.3)'); mg.addColorStop(1, 'rgba(240,240,250,0)');
    ctx.fillStyle = mg; ctx.fillRect(0, WATER_Y - 70, W, 160);
  }
}

// one fish, drawn from its species: body, belly, fins, pattern, eye, tail beat
function drawFish(sp, x, y, size, dir, phase, alpha = 1, glow = false) {
  const len = 74 * size, hgt = len * sp.shape * 0.52;
  ctx.save();
  ctx.translate(x, y); ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const wag = Math.sin(phase * 3.2) * 0.16;
  if (glow) { ctx.shadowColor = sp.fin; ctx.shadowBlur = 22; }
  // tail
  ctx.fillStyle = sp.fin;
  ctx.save(); ctx.translate(-len * 0.46, 0); ctx.rotate(wag);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-len * 0.3, -hgt * 0.72); ctx.quadraticCurveTo(-len * 0.2, 0, -len * 0.3, hgt * 0.72);
  ctx.closePath(); ctx.fill(); ctx.restore();
  // body
  const bg = ctx.createLinearGradient(0, -hgt, 0, hgt);
  bg.addColorStop(0, sp.body); bg.addColorStop(0.58, sp.body); bg.addColorStop(1, sp.belly);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.28, -hgt, -len * 0.18, -hgt * 0.82);
  ctx.quadraticCurveTo(-len * 0.5, -hgt * 0.3, -len * 0.5, 0);
  ctx.quadraticCurveTo(-len * 0.5, hgt * 0.3, -len * 0.18, hgt * 0.82);
  ctx.quadraticCurveTo(len * 0.28, hgt, len * 0.52, 0);
  ctx.fill();
  ctx.shadowBlur = 0;
  // pattern, clipped to the body
  ctx.save(); ctx.clip();
  if (sp.pattern === 'stripe') {
    ctx.strokeStyle = sp.fin; ctx.lineWidth = hgt * 0.22; ctx.globalAlpha = alpha * 0.55;
    ctx.beginPath(); ctx.moveTo(-len * 0.42, 0); ctx.quadraticCurveTo(0, -hgt * 0.24, len * 0.5, -hgt * 0.05); ctx.stroke();
  } else if (sp.pattern === 'bands') {
    ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.5;
    for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.34 + i * len * 0.2, -hgt, len * 0.075, hgt * 2);
  } else if (sp.pattern === 'speckle') {
    ctx.fillStyle = sp.belly; ctx.globalAlpha = alpha * 0.75;
    for (let i = 0; i < 14; i++) {
      const px = -len * 0.4 + (i * 37 % 70) / 70 * len * 0.82;
      const py = ((i * 53 % 60) / 60 - 0.5) * hgt * 1.15;
      ctx.beginPath(); ctx.arc(px, py, 2.1 * size + 0.7, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
  ctx.globalAlpha = alpha;
  // dorsal + pectoral fins
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -hgt * 0.78);
  ctx.quadraticCurveTo(len * 0.06, -hgt * 1.42, len * 0.24, -hgt * 0.72);
  ctx.quadraticCurveTo(len * 0.02, -hgt * 0.6, -len * 0.12, -hgt * 0.78);
  ctx.fill();
  ctx.save(); ctx.translate(len * 0.16, hgt * 0.34); ctx.rotate(0.7 + Math.sin(phase * 3.2 + 1) * 0.25);
  ctx.beginPath(); ctx.ellipse(0, hgt * 0.3, len * 0.07, hgt * 0.42, 0, 0, TAU); ctx.fill(); ctx.restore();
  // gill + eye + mouth
  ctx.strokeStyle = 'rgba(20,30,44,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.62, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(len * 0.36, -hgt * 0.24, 4.6 * size + 1.4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#16222f'; ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.24, 2.5 * size + 0.8, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,44,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(len * 0.5, hgt * 0.14, 4.5 * size + 1, 0.4, 2.4); ctx.stroke();
  if (sp.id === 'catfish' || sp.id === 'leviathan') { // whiskers
    ctx.strokeStyle = sp.belly; ctx.lineWidth = 2;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(len * 0.48, hgt * 0.18);
      ctx.quadraticCurveTo(len * 0.72, hgt * (0.18 + s * 0.3), len * 0.86, hgt * (0.1 + s * 0.55));
      ctx.stroke();
    }
  }
  if (sp.id === 'leviathan') { // the old bell it swallowed, glowing in its throat
    const pulse = 0.7 + Math.sin(G.t * 3) * 0.3;
    ctx.fillStyle = 'rgba(255,196,92,' + pulse + ')';
    ctx.shadowColor = '#ffb84d'; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.arc(len * 0.3, hgt * 0.3, 6.5 * size, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawWharf() {
  const nf = nightFrac();
  // posts down into the water
  ctx.fillStyle = mix('#5a4632', '#241c2c', nf);
  for (const px of [36, 128, 220]) ctx.fillRect(px, WATER_Y - 6, 17, 150);
  // planks
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = mix(i % 2 ? '#8a6a48' : '#7a5c3e', '#33283e', nf * 0.8);
    ctx.fillRect(0, WATER_Y - 26 + i * 0, WHARF_X + 26, 15);
    break;
  }
  ctx.fillStyle = mix('#96754f', '#3a2f44', nf * 0.8);
  ctx.fillRect(0, WATER_Y - 28, WHARF_X + 26, 7);
  ctx.strokeStyle = 'rgba(40,26,16,0.5)'; ctx.lineWidth = 2;
  for (let x = 22; x < WHARF_X + 20; x += 44) { ctx.beginPath(); ctx.moveTo(x, WATER_Y - 28); ctx.lineTo(x, WATER_Y - 11); ctx.stroke(); }
  // crates, barrel, coiled rope, the creel basket
  ctx.fillStyle = mix('#a37c50', '#42354c', nf * 0.8);
  ctx.fillRect(28, WATER_Y - 74, 46, 46); ctx.fillRect(80, WATER_Y - 60, 36, 32);
  ctx.strokeStyle = 'rgba(50,34,20,0.65)'; ctx.lineWidth = 2.4;
  ctx.strokeRect(28, WATER_Y - 74, 46, 46); ctx.strokeRect(80, WATER_Y - 60, 36, 32);
  ctx.beginPath(); ctx.moveTo(28, WATER_Y - 74); ctx.lineTo(74, WATER_Y - 28); ctx.moveTo(74, WATER_Y - 74); ctx.lineTo(28, WATER_Y - 28); ctx.stroke();
  ctx.fillStyle = mix('#7c5a3a', '#352a42', nf * 0.8);
  ctx.beginPath(); ctx.ellipse(146, WATER_Y - 52, 19, 25, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#3c2c1e'; ctx.lineWidth = 3;
  for (const dy of [-66, -52, -38]) { ctx.beginPath(); ctx.moveTo(128, WATER_Y + dy + 14); ctx.lineTo(164, WATER_Y + dy + 14); ctx.stroke(); }
  ctx.strokeStyle = mix('#c9a86a', '#6a5a78', nf); ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(196, WATER_Y - 32 - i * 3, 21 - i * 4, 6.5 - i, 0, 0, TAU); ctx.stroke(); }
  // creel basket with today's counted catch poking out
  ctx.fillStyle = mix('#b08a54', '#4a3a52', nf * 0.8);
  ctx.beginPath();
  ctx.moveTo(232, WATER_Y - 62); ctx.lineTo(282, WATER_Y - 62); ctx.lineTo(274, WATER_Y - 28); ctx.lineTo(240, WATER_Y - 28);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,42,22,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(234 + i * 13, WATER_Y - 62); ctx.lineTo(242 + i * 10, WATER_Y - 28); ctx.stroke(); }
  if (G.creel.length) {
    const last = G.creel[G.creel.length - 1];
    const sp = SPECIES.find(s => s.id === last.sp);
    drawFish(sp, 258, WATER_Y - 66, 0.52, -1, G.t * 2, 1);
  }
  panel(216, WATER_Y - 102, 82, 24, 'rgba(14,26,44,0.78)');
  text('creel ' + G.creel.length, 257, WATER_Y - 89, 13, '#ffe9bd', 'center', '700');
  // lantern posts: the wharf's namesakes
  for (const lx of [104, 252]) {
    ctx.fillStyle = mix('#3c3444', '#181424', nf);
    ctx.fillRect(lx - 3, WATER_Y - 196, 6, 168);
    ctx.fillRect(lx - 3, WATER_Y - 196, 30, 5);
    const hx = lx + 24, hy = WATER_Y - 178;
    const lit = 0.35 + nf * 0.65 + (G.lantern ? 0.25 : 0);
    const lg = ctx.createRadialGradient(hx, hy, 2, hx, hy, 86);
    lg.addColorStop(0, 'rgba(255,205,120,' + 0.75 * lit + ')'); lg.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(hx, hy, 86, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2c2434'; roundRect(hx - 10, hy - 14, 20, 27, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,140,' + (0.55 + lit * 0.45) + ')';
    roundRect(hx - 6.5, hy - 10, 13, 19, 3); ctx.fill();
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath(); ctx.ellipse(hx, hy + 1 + Math.sin(G.t * 9 + lx) * 1.2, 3.4, 6, 0, 0, TAU); ctx.fill();
  }
  // the little boat, bobbing at its mooring
  const bx = 1006, by = WATER_Y + Math.sin(G.t * 1.5) * 4;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(G.t * 1.5 + 0.6) * 0.022);
  ctx.fillStyle = mix('#6a4a34', '#2c2238', nf * 0.85);
  ctx.beginPath();
  ctx.moveTo(-86, -8); ctx.lineTo(92, -8); ctx.lineTo(66, 26); ctx.lineTo(-58, 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mix('#8a6544', '#3a2e48', nf * 0.85); ctx.fillRect(-86, -14, 178, 8);
  ctx.fillStyle = mix('#4a3828', '#241a30', nf);
  ctx.fillRect(-4, -96, 5, 84);
  ctx.fillStyle = 'rgba(245,238,222,' + (0.92 - nf * 0.35) + ')';
  ctx.beginPath(); ctx.moveTo(3, -94); ctx.quadraticCurveTo(56, -58, 4, -18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c65a4a';
  ctx.beginPath(); ctx.moveTo(1, -96); ctx.lineTo(30 + Math.sin(G.t * 6) * 3, -89); ctx.lineTo(1, -82); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawAngler() {
  const nf = nightFrac();
  const ax = 226, ay = WATER_Y - 28;
  const lean = G.mode === 'charge' ? -G.power * 9 : G.mode === 'fight' ? -7 + Math.sin(G.t * 5) * 1.6 : Math.sin(G.t * 1.6) * 1.4;
  ctx.save(); ctx.translate(ax, ay);
  // boots and legs
  ctx.fillStyle = mix('#3c4a5a', '#1e2436', nf);
  ctx.fillRect(-13, -46, 11, 42); ctx.fillRect(4, -46, 11, 42);
  ctx.fillStyle = '#2a2018'; ctx.fillRect(-16, -7, 17, 7); ctx.fillRect(2, -7, 17, 7);
  // coat
  const cg = ctx.createLinearGradient(0, -118, 0, -40);
  cg.addColorStop(0, mix('#c65a3a', '#6a3a4a', nf)); cg.addColorStop(1, mix('#9c4226', '#4c2a3a', nf));
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(-17 + lean * 0.4, -44); ctx.quadraticCurveTo(-21 + lean, -92, -11 + lean, -112);
  ctx.lineTo(15 + lean, -112); ctx.quadraticCurveTo(22 + lean, -88, 17 + lean * 0.4, -44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c94c'; ctx.fillRect(-16 + lean * 0.55, -58, 33, 6); // belt
  // scarf
  ctx.fillStyle = '#3fbfae';
  ctx.beginPath(); ctx.ellipse(2 + lean, -110, 14, 6.5, 0.15, 0, TAU); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-8 + lean, -108);
  ctx.quadraticCurveTo(-24 + lean + Math.sin(G.t * 3) * 4, -88, -18 + lean + Math.sin(G.t * 3 + 1) * 5, -70);
  ctx.lineTo(-6 + lean, -74); ctx.quadraticCurveTo(-10 + lean, -92, -2 + lean, -104);
  ctx.closePath(); ctx.fill();
  // head + sou'wester hat
  ctx.fillStyle = mix('#f0c098', '#b98a72', nf);
  ctx.beginPath(); ctx.arc(3 + lean, -126, 14.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#26303e';
  ctx.beginPath(); ctx.arc(9 + lean, -128, 2.2, 0, TAU); ctx.fill(); // eye
  ctx.strokeStyle = 'rgba(90,50,30,0.8)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(10 + lean, -119, 4.5, 0.3, 2.2); ctx.stroke(); // smile
  ctx.fillStyle = mix('#e8b93e', '#8a6c2e', nf);
  ctx.beginPath(); ctx.ellipse(1 + lean, -138, 24, 6.5, -0.08, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(1 + lean, -140, 13.5, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = '#c65a3a'; ctx.fillRect(-12 + lean, -143, 27, 5);
  // arms to the rod grip
  const gripX = 44 + lean, gripY = -96;
  ctx.strokeStyle = mix('#b04e30', '#5c3244', nf); ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10 + lean, -104); ctx.quadraticCurveTo(30 + lean, -92, gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6 + lean, -100); ctx.quadraticCurveTo(24 + lean, -82, gripX - 9, gripY + 9); ctx.stroke();
  ctx.fillStyle = mix('#f0c098', '#b98a72', nf);
  ctx.beginPath(); ctx.arc(gripX, gripY, 6, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 9, gripY + 9, 5.5, 0, TAU); ctx.fill();
  ctx.restore();
  // the rod, bending with the fight
  const bend = G.mode === 'fight' ? G.tension * 46 : G.mode === 'charge' ? G.power * 20 : 5;
  const gx = ax + 44 + lean, gy = ay - 96;
  ctx.strokeStyle = mix('#5a4030', '#2c2233', nf); ctx.lineWidth = 4.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gx - 16, gy + 13);
  ctx.quadraticCurveTo(gx + 62, gy - 96 + bend * 0.5, ROD_TIP.x, ROD_TIP.y + bend);
  ctx.stroke();
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath(); ctx.arc(gx + 4, gy + 8, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7c5a2e';
  ctx.beginPath(); ctx.arc(gx + 4, gy + 8, 3, 0, TAU); ctx.fill();
  return { tipX: ROD_TIP.x, tipY: ROD_TIP.y + bend };
}

function drawLineAndLure(tip) {
  ctx.lineCap = 'round';
  if (G.mode === 'aim' || G.mode === 'charge' || G.mode === 'title') {
    // dotted cast preview toward the aim / charged power
    const tx = G.mode === 'charge' ? clamp(430 + G.power * 640 * RODS[G.rod].cast, 430, W - 46) : G.aimX;
    ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([2, 9]);
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = lerp(tip.tipX, tx, t);
      const y = lerp(tip.tipY, WATER_Y, t) - Math.sin(t * Math.PI) * (120 + (G.mode === 'charge' ? G.power * 90 : 60));
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,217,138,0.85)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(tx, WATER_Y + 3, 17 + Math.sin(G.t * 4) * 2.5, 5.5, 0, 0, TAU); ctx.stroke();
    // the lure dangling from the tip
    const sway = Math.sin(G.t * 2.2) * 7;
    ctx.strokeStyle = 'rgba(240,246,255,0.8)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY); ctx.lineTo(tip.tipX + sway, tip.tipY + 44); ctx.stroke();
    drawLure(tip.tipX + sway, tip.tipY + 50);
  }
  if (G.lure && (G.mode === 'cast')) {
    ctx.strokeStyle = 'rgba(240,246,255,0.85)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY);
    ctx.quadraticCurveTo((tip.tipX + G.lure.x) / 2, Math.min(tip.tipY, G.lure.y) - 46, G.lure.x, G.lure.y);
    ctx.stroke();
    drawLure(G.lure.x, G.lure.y);
  }
  if (G.lure && (G.mode === 'sink' || G.mode === 'bite')) {
    ctx.strokeStyle = 'rgba(240,246,255,0.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY);
    ctx.quadraticCurveTo(G.lure.x - 60, WATER_Y - 30, G.lure.x, WATER_Y + 2);
    ctx.lineTo(G.lure.x + Math.sin(G.t * 3) * 3, G.lure.y);
    ctx.stroke();
    // bobber on the surface
    ctx.fillStyle = '#e84a4a';
    ctx.beginPath(); ctx.arc(G.lure.x, WATER_Y + 1 + Math.sin(G.t * 3.4) * 2, 6.5, Math.PI, TAU); ctx.fill();
    ctx.fillStyle = '#fff6ea';
    ctx.beginPath(); ctx.arc(G.lure.x, WATER_Y + 1 + Math.sin(G.t * 3.4) * 2, 6.5, 0, Math.PI); ctx.fill();
    drawLure(G.lure.x + Math.sin(G.t * 3) * 3, G.lure.y);
    if (G.mode === 'bite') {
      const s = 1 + Math.sin(G.t * 18) * 0.14;
      ctx.save(); ctx.translate(G.lure.x, WATER_Y - 52); ctx.scale(s, s);
      ctx.fillStyle = '#ffd23e'; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 21, 0, TAU); ctx.fill(); ctx.stroke();
      text('!', 0, 2, 30, '#5a3a00', 'center', '900');
      ctx.restore();
    } else if (G.nibble > 0) {
      text('· · ·', G.lure.x, WATER_Y - 40, 22, 'rgba(255,240,210,0.9)', 'center', '900');
    }
  }
  if (G.hooked && G.mode === 'fight') {
    const h = G.hooked;
    const taut = G.tension;
    ctx.strokeStyle = taut > 0.86 ? 'rgba(255,120,110,0.95)' : 'rgba(240,246,255,0.9)';
    ctx.lineWidth = 1.6 + taut * 0.9;
    ctx.beginPath(); ctx.moveTo(tip.tipX, tip.tipY);
    const mx = (tip.tipX + h.x) / 2, my = Math.min(tip.tipY, h.y) - 26 + (1 - taut) * 74;
    ctx.quadraticCurveTo(mx, my, h.x - 26 * (0.6 + h.sizeFrac), h.y - 4);
    ctx.stroke();
    drawFish(h.sp, h.x, h.y, 0.85 + h.sizeFrac * 0.85, -1, G.t * 2.6 + h.phase, 1, h.sp.rarity >= 4);
  }
}
function drawLure(x, y) {
  const bait = BAITS[G.bait];
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(G.t * 5) * 0.3);
  if (G.bait >= 1) { ctx.shadowColor = '#ffd98a'; ctx.shadowBlur = 13; }
  ctx.fillStyle = ['#d8c9a8', '#ffe98a', '#c9a0e8', '#ffd23e'][G.bait];
  ctx.beginPath(); ctx.ellipse(0, 0, 7.5, 4.6, 0.5, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#dfe8f2'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(6, 5, 5, -0.6, 2.4); ctx.stroke();
  ctx.fillStyle = '#e84a4a';
  ctx.beginPath(); ctx.arc(-4, -2, 2.2, 0, TAU); ctx.fill();
  ctx.restore();
  if (bait.id === 'bell' && rnd() < 0.3) G.rings.push({ x, y: WATER_Y + 3, r: 3, life: 0.6 });
}
function drawParticles() {
  for (const r of G.rings) {
    ctx.strokeStyle = 'rgba(220,242,255,' + clamp(r.life, 0, 1) * 0.65 + ')';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, TAU); ctx.stroke();
  }
  for (const p of G.splash) {
    ctx.fillStyle = 'rgba(225,246,255,' + clamp(p.life * 1.5, 0, 1) + ')';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
  }
  for (const s of G.sparks) {
    ctx.globalAlpha = clamp(s.life, 0, 1);
    ctx.fillStyle = s.hue;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------- HUD and panels ----------
function drawHUD() {
  clickZones = clickZones.filter(z => z.hud);
  panel(16, 14, 512, 58);
  text('LANTERN TIDE', 34, 35, 21, '#ffd98a', 'left', '900');
  text('Day ' + G.day + ' · ' + bellName(G.bell) + ' · ' + G.weather.name, 34, 58, 13.5, '#cfe0f2');
  // twelve bell pips
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i < G.bell ? '#ffd23e' : i === G.bell ? '#fff3d0' : 'rgba(200,220,245,0.3)';
    ctx.beginPath(); ctx.arc(316 + i * 16.5, 36, i === G.bell ? 6 : 4.6, 0, TAU); ctx.fill();
  }
  text((12 - G.bell) + ' bells left', 316, 58, 12.5, '#cfe0f2');
  panel(742, 14, 522, 58);
  const stats = [
    ['coins', G.coins, '#ffd23e'],
    ['caught today', G.creel.length, '#9fe8c8'],
    ['creel worth', creelValue(), '#ffb3c8'],
    ['combo', '×' + Math.max(1, G.combo), '#9fd8ff'],
  ];
  stats.forEach(([label, val, col], i) => {
    const x = 770 + i * 128;
    text(String(val), x, 35, 22, col, 'left', '900');
    text(label, x, 58, 12, '#b9cadd');
  });
  // order board strip, always visible: what the day still wants
  panel(16, 82, 512, 44, 'rgba(14,26,44,0.72)');
  text('ORDERS', 34, 104, 12, '#ffd98a', 'left', '900');
  G.orders.forEach((o, i) => {
    const x = 104 + i * 146;
    const done = o.got >= o.need;
    text((done ? '✓ ' : '') + o.name, x, 96, 12.5, done ? '#9fe8c8' : '#f5ecd8', 'left', '700');
    text(o.got + '/' + o.need + ' · +' + o.bonus + 'c', x, 114, 11.5, '#b9cadd');
  });
  // buttons
  const btns = [
    ['📖 Log & Shop (L)', () => { G.mode = 'shop'; G.shopTab = 'log'; }],
    ['? Help (H)', () => { G.help = !G.help; }],
    [G.muted ? '🔇 Sound (M)' : '🔊 Sound (M)', () => { G.muted = !G.muted; if (master) master.gain.value = G.muted ? 0 : 0.5; }],
  ];
  btns.forEach(([label, fn], i) => {
    const x = 742 + i * 176, y = 82, w = 166, h = 40;
    panel(x, y, w, h, 'rgba(14,26,44,0.78)');
    text(label, x + w / 2, y + h / 2 + 1, 14.5, '#ffe9bd', 'center', '700');
    clickZones.push({ x, y, w, h, fn, hud: true });
  });
  // bait + rod readout
  panel(16, H - 52, 560, 38, 'rgba(14,26,44,0.72)');
  text('🎣 ' + RODS[G.rod].name + '   ·   bait: ' + BAITS[G.bait].name + (G.lantern ? '   ·   🏮 storm lantern lit' : ''), 32, H - 32, 14, '#e8f0fa');
  if (G.msg && G.msgT > 0) {
    ctx.globalAlpha = clamp(G.msgT, 0, 1);
    panel(340, H - 104, 600, 42, 'rgba(20,32,54,0.9)');
    text(G.msg, 640, H - 82, 16.5, '#fff3d0', 'center', '700');
    ctx.globalAlpha = 1;
  }
}

function drawCharge() {
  if (G.mode !== 'charge') return;
  const x = 440, y = 150, w = 400, h = 26;
  panel(x - 14, y - 40, w + 28, 84);
  text('CAST POWER — release to throw!', 640, y - 18, 16, '#ffd98a', 'center', '900');
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#3fbfae'); g.addColorStop(0.6, '#ffd23e'); g.addColorStop(1, '#e86a4a');
  roundRect(x, y, w, h, 8); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
  roundRect(x, y, w * G.power, h, 8); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.7)'; ctx.lineWidth = 1.6;
  roundRect(x, y, w, h, 8); ctx.stroke();
}
function drawDepthPicker() {
  if (G.mode !== 'sink' && G.mode !== 'bite') return;
  const x = W - 196, y = 150;
  panel(x, y, 180, 128);
  text('LURE DEPTH', x + 90, y + 22, 13, '#ffd98a', 'center', '900');
  ['☀ shallows', '≈ mid-water', '🌑 the deep'].forEach((label, i) => {
    const yy = y + 48 + i * 27;
    if (G.lure && G.lure.depth === i) { roundRect(x + 12, yy - 12, 156, 24, 7); ctx.fillStyle = 'rgba(255,210,62,0.28)'; ctx.fill(); }
    text(label, x + 90, yy, 14.5, G.lure && G.lure.depth === i ? '#fff3d0' : '#b9cadd', 'center', '700');
  });
}
function drawFight() {
  if (G.mode !== 'fight' || !G.hooked) return;
  const h = G.hooked;
  const x = 340, y = 138, w = 600;
  panel(x, y, w, 104);
  text(h.sp.name + ' — ' + G.distance.toFixed(0) + ' m of line out', x + w / 2, y + 24, 18, '#fff3d0', 'center', '900');
  // tension track with the green keeping-zone
  const tx = x + 30, tw = w - 60, ty = y + 48;
  const g = ctx.createLinearGradient(tx, 0, tx + tw, 0);
  g.addColorStop(0, '#5a7a9e'); g.addColorStop(0.3, '#3fbfae'); g.addColorStop(0.62, '#7ed957');
  g.addColorStop(0.8, '#ffd23e'); g.addColorStop(1, '#e84a4a');
  roundRect(tx, ty, tw, 20, 9); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.75)'; ctx.lineWidth = 1.6;
  roundRect(tx, ty, tw, 20, 9); ctx.stroke();
  const nx = tx + clamp(G.tension, 0, 1) * tw;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(nx, ty - 9); ctx.lineTo(nx - 8, ty - 22); ctx.lineTo(nx + 8, ty - 22); ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2, ty - 4, 4, 28);
  text('slack', tx + 4, ty + 36, 12, '#b9cadd');
  text('KEEP IT HERE — hold to reel, let go on its runs', x + w / 2, ty + 36, 12.5, '#c8ffb3', 'center', '800');
  text('SNAP!', tx + tw - 4, ty + 36, 12, '#ff9a8a', 'right', '900');
  if (G.strain > 0.04) {
    roundRect(tx, y + 90, tw * clamp(G.strain, 0, 1), 6, 3);
    ctx.fillStyle = '#e84a4a'; ctx.fill();
    text('line strain!', x + w / 2, y + 93, 11, '#ffb3a8', 'center', '800');
  }
  if (G.fishRun > 0.45) {
    panel(x + w / 2 - 130, y + 108, 260, 34, 'rgba(90,40,20,0.92)');
    text('IT RUNS! Ease off!', x + w / 2, y + 126, 18, '#ffd23e', 'center', '900');
  }
}

function stars(rarity, x, y, size = 17) {
  for (let i = 0; i < 5; i++) text(i < rarity ? '★' : '☆', x + i * (size + 3), y, size, i < rarity ? '#ffd23e' : 'rgba(200,220,245,0.4)', 'center', '900');
}
function drawCatchCard() {
  if (G.mode !== 'caught' || !G.catchCard) return;
  const c = G.catchCard;
  const pop = clamp(c.t * 3.2, 0, 1), ease = 1 - Math.pow(1 - pop, 3);
  ctx.fillStyle = 'rgba(8,16,30,' + 0.42 * ease + ')'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(640, 356); ctx.scale(0.86 + ease * 0.14, 0.86 + ease * 0.14); ctx.translate(-640, -356);
  panel(390, 196, 500, 322, 'rgba(16,30,52,0.96)');
  text('CAUGHT!  ·  catch #' + G.creel.length + ' today', 640, 232, 17, '#9fe8c8', 'center', '900');
  // a little tank of water for the portrait
  const tg = ctx.createLinearGradient(0, 258, 0, 386);
  tg.addColorStop(0, '#2a6a8e'); tg.addColorStop(1, '#14324e');
  roundRect(430, 258, 420, 128, 12); ctx.fillStyle = tg; ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = 'rgba(210,240,255,0.45)';
    ctx.beginPath(); ctx.arc(462 + (i * 83) % 380, 282 + (i * 47 + G.t * 26) % 92, 2.6, 0, TAU); ctx.stroke();
  }
  drawFish(c.spObj, 640, 322, 1.5 + c.sizeFrac * 0.7, 1, G.t * 2.2, 1, c.rarity >= 4);
  text(c.name, 640, 416, 27, '#fff3d0', 'center', '900');
  stars(c.rarity, 596, 446, 18);
  text(c.kg.toFixed(1) + ' kg  ·  worth ' + c.value + ' coins at the shop', 640, 476, 16.5, '#cfe0f2', 'center', '700');
  text('creel now holds ' + G.creel.length + ' fish worth ' + creelValue() + ' coins — SPACE to cast again', 640, 500, 13.5, '#9fd8ff', 'center');
  ctx.restore();
}

function drawTitle() {
  if (G.mode !== 'title') return;
  ctx.fillStyle = 'rgba(8,16,30,0.34)'; ctx.fillRect(0, 0, W, H);
  panel(330, 120, 620, 330, 'rgba(13,25,45,0.9)');
  text('🏮 LANTERN TIDE 🏮', 640, 176, 44, '#ffd98a', 'center', '900');
  text('one wharf · one day · twelve bells', 640, 214, 17, '#9fd8ff', 'center', '700');
  const lines = [
    'Cast from the lantern wharf and work your lure through',
    'three depths — shallows, mid-water and the deep.',
    'Strike on the !, then win the tension duel: hold to reel,',
    'ease off when it runs, and never let the needle snap red.',
    'Every catch is counted in the creel, written in the day log,',
    'and sold at the wharf shop. Fill the order board for bonuses,',
    'buy finer bait and rods, and at the Last Bell the ledger',
    'tells you exactly what the day was worth.',
  ];
  lines.forEach((l, i) => text(l, 640, 252 + i * 23, 15.5, '#e8f0fa', 'center'));
  const pulse = 0.72 + Math.sin(G.t * 3.4) * 0.28;
  ctx.globalAlpha = pulse;
  text('—  click or press SPACE to cast your first line  —', 640, 470, 18, '#ffd23e', 'center', '900');
  ctx.globalAlpha = 1;
  text('mouse + keyboard · H help · L log & shop · M mute', 640, 500, 13, '#b9cadd', 'center');
}

function drawHelp() {
  if (!G.help) return;
  panel(360, 130, 560, 420, 'rgba(13,25,45,0.95)');
  text('HOW TO FISH LANTERN TIDE', 640, 168, 21, '#ffd98a', 'center', '900');
  const rows = [
    ['Aim', 'move the mouse (or ← →)'],
    ['Cast', 'hold SPACE / mouse to charge, release to throw'],
    ['Depth', '↑ ↓ or W S or mouse wheel — species keep to a storey'],
    ['Jig', 'A / D wiggle the lure to draw fish in faster'],
    ['Strike', 'click / SPACE the instant the ! appears'],
    ['Reel', 'hold to reel; keep tension in the green'],
    ['Runs', 'when it runs, let go — red needle strains the line'],
    ['Log & shop', 'L or Tab — sell the creel, claim orders, buy gear'],
    ['Journal', 'in the shop panel, tab 3 — every species you have met'],
    ['The day', 'twelve bells, dawn to deep night; rarer fish feed late'],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 420, 208 + i * 31, 15, '#ffd98a', 'left', '900');
    text(v, 540, 208 + i * 31, 14.5, '#e8f0fa');
  });
  text('H or Esc to close', 640, 526, 13, '#b9cadd', 'center');
}

function shopButton(x, y, w, h, label, sub, fn, enabled = true, accent = '#ffd98a') {
  panel(x, y, w, h, enabled ? 'rgba(24,44,70,0.95)' : 'rgba(18,30,50,0.8)');
  text(label, x + 16, y + h / 2 - (sub ? 11 : 0), 15.5, enabled ? accent : '#8aa0b8', 'left', '800');
  if (sub) text(sub, x + 16, y + h / 2 + 13, 12.5, '#b9cadd');
  clickZones.push({ x, y, w, h, fn });
}
function drawShop() {
  if (G.mode !== 'shop') return;
  ctx.fillStyle = 'rgba(8,16,30,0.55)'; ctx.fillRect(0, 0, W, H);
  const x = 196, y = 96, w = 888, h = 536;
  panel(x, y, w, h, 'rgba(13,25,45,0.97)');
  text('🏮 THE WHARF LEDGER', x + 30, y + 36, 24, '#ffd98a', 'left', '900');
  text(G.coins + ' coins · creel ' + G.creel.length + ' fish worth ' + creelValue() + 'c · Day ' + G.day + ', ' + bellName(G.bell), x + w - 30, y + 36, 15, '#cfe0f2', 'right', '700');
  const tabs = [['1 · Day Log', 'log'], ['2 · Shop', 'shop'], ['3 · Journal', 'journal']];
  tabs.forEach(([label, id], i) => {
    const tx = x + 30 + i * 196;
    panel(tx, y + 58, 184, 42, G.shopTab === id ? 'rgba(255,210,62,0.3)' : 'rgba(24,44,70,0.9)');
    text(label, tx + 92, y + 80, 16, G.shopTab === id ? '#fff3d0' : '#b9cadd', 'center', '800');
    clickZones.push({ x: tx, y: y + 58, w: 184, h: 42, fn: () => { G.shopTab = id; } });
  });
  shopButton(x + w - 196, y + 58, 166, 42, '✕ Back to fishing', null, () => { G.mode = 'aim'; });

  if (G.shopTab === 'log') {
    // left: what the day has caught, counted and priced
    text('TODAY’S CATCH — counted in the creel', x + 30, y + 132, 14, '#9fe8c8', 'left', '900');
    if (!G.creel.length) text('Nothing yet. The water is patient; be less so.', x + 30, y + 164, 15, '#b9cadd');
    G.creel.slice(-9).forEach((c, i) => {
      const yy = y + 162 + i * 30;
      const sp = SPECIES.find(s => s.id === c.sp);
      drawFish(sp, x + 66, yy, 0.42, 1, G.t * 2 + i, 1);
      text('#' + (G.creel.length - Math.min(9, G.creel.length) + i + 1) + '  ' + c.name, x + 116, yy, 15, '#f5ecd8', 'left', '700');
      text(c.kg.toFixed(1) + ' kg', x + 330, yy, 14, '#b9cadd');
      stars(c.rarity, x + 396, yy, 12);
      text(c.value + 'c', x + 508, yy, 15, '#ffd23e', 'right', '900');
    });
    text('creel total', x + 330, y + 448, 15, '#cfe0f2', 'left', '800');
    text(creelValue() + ' coins', x + 508, y + 448, 18, '#ffd23e', 'right', '900');
    shopButton(x + 30, y + 466, 232, 50, '💰 Sell the creel', 'every fish, at shop price', sellCreel, G.creel.length > 0);
    shopButton(x + 276, y + 466, 232, 50, '📋 Claim order bonuses', 'finished orders pay out', claimOrders);
    // right: the written log + order board
    text('DAY LOG', x + 548, y + 132, 14, '#9fd8ff', 'left', '900');
    if (!G.log.length) text('The log page is blank and hopeful.', x + 548, y + 164, 15, '#b9cadd');
    G.log.slice(0, 8).forEach((l, i) => {
      const yy = y + 162 + i * 27;
      text(bellName(l.bell).replace(' Bell', ''), x + 548, yy, 12.5, '#8aa0b8');
      text(l.text, x + 648, yy, 13.5, '#e8f0fa');
      if (l.value) text('+' + l.value + 'c', x + w - 30, yy, 13.5, '#ffd23e', 'right', '800');
    });
    text('ORDER BOARD', x + 548, y + 398, 14, '#ffb3c8', 'left', '900');
    G.orders.forEach((o, i) => {
      const yy = y + 426 + i * 30;
      const done = o.got >= o.need;
      text((done ? '✓ ' : '· ') + o.name + '  ' + o.got + '/' + o.need, x + 548, yy, 14.5, done ? '#9fe8c8' : '#f5ecd8', 'left', '700');
      text(o.paid ? 'paid' : 'bonus ' + o.bonus + 'c', x + w - 30, yy, 14, o.paid ? '#8aa0b8' : '#ffd23e', 'right', '800');
    });
  }
  if (G.shopTab === 'shop') {
    text('BAIT — tied on the moment you buy it', x + 30, y + 132, 14, '#9fe8c8', 'left', '900');
    BAITS.forEach((b, i) => {
      const yy = y + 150 + i * 76;
      const owned = G.baitOwned[i], active = G.bait === i;
      shopButton(x + 30, yy, 404, 64,
        (active ? '● ' : '') + b.name + (owned ? (active ? '  (on the hook)' : '  (owned — click to use)') : '  ·  ' + b.price + 'c'),
        b.blurb, () => buy('bait', i), owned || G.coins >= b.price, active ? '#9fe8c8' : '#ffd98a');
    });
    text('RODS & LANTERN', x + 466, y + 132, 14, '#9fd8ff', 'left', '900');
    RODS.forEach((r, i) => {
      const yy = y + 150 + i * 76;
      shopButton(x + 466, yy, 392, 64,
        (G.rod === i ? '● ' : '') + r.name + (i <= G.rod ? (G.rod === i ? '  (in hand)' : '  (outgrown)') : '  ·  ' + r.price + 'c'),
        'cast ×' + r.cast + ' · line ×' + r.line + ' · reel ×' + r.reel,
        () => buy('rod', i), i > G.rod && G.coins >= r.price, G.rod === i ? '#9fe8c8' : '#ffd98a');
    });
    shopButton(x + 466, y + 378, 392, 64,
      (G.lantern ? '● ' : '') + 'Storm Lantern' + (G.lantern ? '  (burning)' : '  ·  120c'),
      'rare night fish come to its light; bites come faster after dark',
      () => buy('lantern', 0), !G.lantern && G.coins >= 120, G.lantern ? '#9fe8c8' : '#ffd98a');
    text('Sell fish and finish orders to afford finer gear. Gear is kept between days.', x + 30, y + 478, 14, '#b9cadd');
  }
  if (G.shopTab === 'journal') {
    text('THE JOURNAL — every species of the bay, and your heaviest', x + 30, y + 132, 14, '#9fe8c8', 'left', '900');
    SPECIES.forEach((sp, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const cx = x + 30 + col * 432, cy = y + 158 + row * 47;
      const met = G.journal[sp.id];
      panel(cx, cy - 20, 416, 42, met ? 'rgba(24,44,70,0.9)' : 'rgba(16,28,48,0.75)');
      drawFish(sp, cx + 48, cy + 1, 0.5, 1, G.t * 2 + i, met ? 1 : 0.22);
      text(met ? sp.name : '· · · not yet met · · ·', cx + 96, cy - 8, 14.5, met ? '#f5ecd8' : '#7288a0', 'left', '800');
      text(met ? 'best ' + met.toFixed(1) + ' kg · ' + ['shallows', 'mid-water', 'the deep'][sp.depth]
               : 'feeds at ' + ['shallows', 'mid-water', 'the deep'][sp.depth] + ', bells ' + (sp.bell[0] + 1) + '–' + (sp.bell[1] + 1),
           cx + 96, cy + 11, 12, '#b9cadd');
      stars(sp.rarity, cx + 330, cy, 12);
    });
    text('met ' + Object.keys(G.journal).length + ' of ' + SPECIES.length + ' species · ' + G.totalCaught + ' fish landed all-time' +
         (G.bestName ? ' · heaviest: ' + G.bestName + ' ' + G.bestKg.toFixed(1) + ' kg' : ''),
         x + 30, y + 508, 14, '#cfe0f2');
  }
}

function drawDayEnd() {
  if (G.mode !== 'dayend' || !G.daySummary) return;
  const s = G.daySummary;
  ctx.fillStyle = 'rgba(8,14,28,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(370, 128, 540, 440, 'rgba(13,25,45,0.97)');
  text('🔔 THE LAST BELL', 640, 176, 26, '#ffd98a', 'center', '900');
  text('what day ' + s.day + ' was worth', 640, 208, 16, '#9fd8ff', 'center', '700');
  const rows = [
    ['fish counted in the creel', String(s.caught)],
    ['sold at the wharf shop', s.sold + ' coins'],
    ['order board bonuses', s.orderBonus + ' coins'],
    ['best of the day', s.best ? s.best.name + ' · ' + s.best.kg.toFixed(1) + ' kg · ' + s.best.value + 'c' : '— the water kept its secrets'],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 430, 256 + i * 40, 15.5, '#b9cadd');
    text(v, 850, 256 + i * 40, 16.5, '#f5ecd8', 'right', '800');
  });
  ctx.strokeStyle = 'rgba(255,214,150,0.4)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(430, 424); ctx.lineTo(850, 424); ctx.stroke();
  text('THE DAY WAS WORTH', 430, 456, 15, '#ffd98a', 'left', '900');
  text(s.total + ' coins', 850, 456, 26, '#ffd23e', 'right', '900');
  const grade = s.total >= 600 ? 'S — the wharf sings your name' : s.total >= 380 ? 'A — a fine day’s fishing'
    : s.total >= 220 ? 'B — the shopkeeper smiles' : s.total >= 110 ? 'C — supper, at least' : 'D — the fish union thanks you';
  text('grade: ' + grade, 640, 496, 16, '#9fe8c8', 'center', '800');
  text('SPACE / click — first light of day ' + (s.day + 1), 640, 534, 15, '#fff3d0', 'center', '700');
}

// ---------- frame ----------
function draw() {
  ctx.save();
  if (G.shake > 0) ctx.translate(rr(-G.shake, G.shake), rr(-G.shake, G.shake));
  drawSky();
  drawWater();
  for (const f of G.fish) {
    const near = G.lure && G.lure.state === 'sink' && f.depth === G.lure.depth;
    drawFish(f.sp, f.x, f.y, f.size, f.dir, f.phase, near ? 0.92 : 0.62);
  }
  drawWharf();
  const tip = drawAngler();
  drawLineAndLure(tip);
  drawParticles();
  ctx.restore();
  if (G.flash > 0) { ctx.fillStyle = 'rgba(255,240,200,' + G.flash * 0.35 + ')'; ctx.fillRect(0, 0, W, H); }
  clickZones = [];
  drawHUD();
  drawCharge();
  drawDepthPicker();
  drawFight();
  drawCatchCard();
  drawShop();
  drawDayEnd();
  drawTitle();
  drawHelp();
}

// ---------- screenshot staging: real states of the real game, seeded ----------
// ?shot=cover|reel|ledger|night&seed=N puts the game itself into that moment
// (a hooked fish mid-leap, the tension duel, the ledger, deep night) so the
// screenshots in screenshots/ are honest renders of this code.
function stageShot(name) {
  srand(11);
  G.coins = 186; G.day = 2; G.bait = 1; G.baitOwned[1] = true; G.rod = 1;
  const demo = [
    ['sprat', 0.4], ['honeyfin', 1.3], ['brine', 2.4], ['copper', 3.1],
    ['mirage', 3.8], ['darter', 0.7], ['pike', 3.4],
  ];
  G.creel = demo.map(([id, kg], i) => {
    const sp = SPECIES.find(s => s.id === id);
    const value = Math.round(sp.price * 1.15);
    G.journal[id] = kg;
    return { sp: id, name: sp.name, kg, value, rarity: sp.rarity, bell: 2 + i };
  });
  G.log = G.creel.slice().reverse().map(c => ({ bell: c.bell, text: c.name + ' · ' + c.kg.toFixed(1) + ' kg', value: c.value }));
  G.totalCaught = 23; G.bestKg = 6.4; G.bestName = 'Velvet Ray'; G.journal.ray = 6.4; G.journal.eel = 2.6;
  G.orders = [
    { sp: 'brine', name: 'Brine Bass', need: 2, got: 2, bonus: 58 },
    { sp: 'mirage', name: 'Mirage Carp', need: 1, got: 1, bonus: 104 },
    { sp: 'eel', name: 'Gloam Eel', need: 2, got: 1, bonus: 132 },
  ];
  G.combo = 4;
  if (name === 'cover') {
    G.bell = 7; G.bellT = 0.4; G.weather = WEATHERS[3];
    const sp = SPECIES.find(s => s.id === 'mirage');
    G.hooked = { sp, kg: 4.2, sizeFrac: 0.8, x: 742, y: WATER_Y - 66, phase: 1.2, jump: 1, jumpV: 60 };
    G.distance = 55; G.tension = 0.58; G.fishRun = 0.2; G.mode = 'fight';
    say('Mirage Carp on the line! Hold to reel — keep the needle in the green.', 99);
    for (let i = 0; i < 30; i++) G.splash.push({ x: 742 + rr(-16, 16), y: WATER_Y - rr(0, 46), vx: rr(-60, 60), vy: rr(-60, 40), r: rr(1.6, 4), life: 9 });
    G.rings.push({ x: 742, y: WATER_Y + 3, r: 30, life: 9 }, { x: 742, y: WATER_Y + 3, r: 56, life: 9 });
  } else if (name === 'reel') {
    G.bell = 4; G.bellT = 0.3; G.weather = WEATHERS[1];
    const sp = SPECIES.find(s => s.id === 'pike');
    G.hooked = { sp, kg: 4.0, sizeFrac: 0.85, x: 856, y: WATER_Y + 92, phase: 2.4, jump: 0, jumpV: 0 };
    G.distance = 71; G.tension = 0.66; G.fishRun = 0.9; G.mode = 'fight';
    say('Storm Pike — it runs for the deep. Ease off, then reel!', 99);
  } else if (name === 'ledger') {
    G.bell = 8; G.bellT = 0.2; G.mode = 'shop'; G.shopTab = 'log';
  } else if (name === 'night') {
    G.bell = 10; G.bellT = 0.45; G.lantern = true; G.bait = 3; G.baitOwned[3] = true;
    const sp = SPECIES.find(s => s.id === 'leviathan');
    G.hooked = { sp, kg: 21.5, sizeFrac: 0.55, x: 820, y: WATER_Y + 128, phase: 0.6, jump: 0, jumpV: 0 };
    G.distance = 66; G.tension = 0.74; G.fishRun = 0.7; G.mode = 'fight';
    say('The bell under the water rings back. Old Bell Leviathan!', 99);
  }
}
const params = new URLSearchParams(location.search);
if (params.get('seed')) srand(parseInt(params.get('seed'), 10) || 7);
if (params.get('shot')) stageShot(params.get('shot'));

// exposed for automated play-testing in a headless browser; the game itself
// never reads it back
window.__lanternTide = { G, pressAction, releaseAction, update, keys };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!params.get('shot')) update(dt);
  else { G.t += dt; for (const c of G.clouds) c.x += c.v * dt; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
