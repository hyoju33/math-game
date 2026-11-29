(() => {
'use strict';
const $ = s => document.querySelector(s);
const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
const cv = $('#cv'), mainCtx = cv.getContext('2d');
let ctx = mainCtx; // 스토리 장면을 그릴 때는 잠시 스토리 캔버스로 바뀜
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
// localStorage가 막힌 환경(일부 브라우저/미리보기)에서도 동작하도록 안전 래퍼
const memStore = {};
const store = {
  getItem(k){ try { return window.localStorage.getItem(k); } catch (e) { return k in memStore ? memStore[k] : null; } },
  setItem(k, v){ try { window.localStorage.setItem(k, v); } catch (e) { memStore[k] = String(v); } },
};

/* ================== 설정 ================== */
const LV = [
  { name:'1단계', title:'한 자릿수 덧셈·뺄셈', desc:'+ −  (한 자릿수)', ex:'예) 7 + 5, 9 − 4', c:'#4fe3c1', tr0:15, tr1:9, i0:3.6, i1:2.1, m0:2, m1:4 },
  { name:'2단계', title:'한·두 자릿수 덧셈·뺄셈', desc:'+ −  (한·두 자릿수)', ex:'예) 27 + 8, 45 − 18', c:'#6fdcff', tr0:15, tr1:8.5, i0:3.6, i1:2.0, m0:2, m1:4 },
  { name:'3단계', title:'+ 한 자릿수 곱셈', desc:'+ − (한·두 자릿수) · × (구구단)', ex:'예) 34 + 25, 7 × 8', c:'#6fb8ff', tr0:14.5, tr1:8.2, i0:3.5, i1:1.95, m0:2, m1:4 },
  { name:'4단계', title:'+ 두 자릿수 곱셈', desc:'+ − (한·두 자릿수) · × (한·두 자릿수)', ex:'예) 6 × 9, 14 × 6', c:'#b59bff', tr0:14.5, tr1:8, i0:3.5, i1:1.9, m0:2, m1:4 },
  { name:'5단계', title:'+ 한 자릿수 나눗셈', desc:'+ − × · ÷ (구구단 범위)', ex:'예) 23 × 4, 56 ÷ 7', c:'#ffb36f', tr0:14, tr1:7.5, i0:3.4, i1:1.75, m0:2, m1:5 },
  { name:'6단계', title:'사칙연산 최고 난이도', desc:'+ − × ÷ 모두 한·두 자릿수', ex:'예) 84 ÷ 6, 96 ÷ 12', c:'#ff6fa5', tr0:13.5, tr1:7, i0:3.3, i1:1.6, m0:2, m1:5 },
];
const GAUGE_MAX = 8, FEVER_TIME = 5, FEVER_CROWD = 12;
const NAGS = ['공부 안 하고 뭐 하니?!', '지금 몇 시야?!', '또 게임하지?!', '숙제는 다 했어?!', '불 끄고 자라!', '엄마 다 듣고 있다!', '내일 학교 안 가니?!'];
const MOM_COLORS = [['#e8578a','#ffc2d8'],['#7d5ce8','#d3c4ff'],['#2fa38a','#b2f2e1'],['#e8843a','#ffd6b0'],['#3a7de8','#c0daff'],['#c94545','#ffd0d0']];
let child = store.getItem('sneak_child') || '아들';
// 정답을 맞히면 일어나는 '엄마 시선 돌리기' 사건들
const EVENTS = [
  { k:'phone', e:'📱', n:'엄마 폰에 전화!', call:'따르릉~ 따르릉~', says:['어머, 여보세요~? 호호호', '어, 언니! 웬일이야~?', '네~ 여보세요? 아 택배요~?'] },
  { k:'baby',  e:'👶', n:'동생이 운다!',   call:'응애애~! 엄마아~!', says:['아이고, 우리 막내 왜 울어~', '어머, 막내 깼나 보네!', '쉬~ 엄마 간다 가~'] },
  { k:'dad',   e:'👨', n:'아빠가 부른다!', call:'여보~ 이리 좀 와 봐~!', says:['네~ 여보, 가요~!', '왜 또~? 금방 갈게요~', '아유, 리모컨 또 못 찾지?'] },
];
const GOLD_EVENT = { k:'chicken', e:'🍗', n:'아빠가 치킨 사 왔다!', call:'치킨 왔다~! 다들 나와~!', says:['어머, 치킨이다~!', '꺄~ 양념 반 후라이드 반!', '치킨은 못 참지~!'] };
const pickEvent = () => pick(EVENTS);

/* ================== 오디오 (Web Audio) ================== */
let AC = null, master = null, bgmBus = null, noiseBuf = null;
let muted = store.getItem('sneak_muted') === '1';
function initAudio(){
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(AC.destination);
    bgmBus = AC.createBiquadFilter(); bgmBus.type = 'lowpass'; bgmBus.frequency.value = 1500; bgmBus.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { AC = null; }
}
function tone(f, dur, type='sine', vol=0.1, f2=null, delay=0, dest=null){
  if (!AC) return;
  const t0 = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(dest || master); o.start(t0); o.stop(t0 + dur + 0.03);
}
function noise(dur, vol, ftype, f1, f2=null, delay=0, q=1){
  if (!AC) return;
  const t0 = AC.currentTime + delay, src = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain();
  src.buffer = noiseBuf; fl.type = ftype; fl.Q.value = q; fl.frequency.setValueAtTime(f1, t0);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl); fl.connect(g); g.connect(master); src.start(t0); src.stop(t0 + dur + 0.03);
}
// 사람 목소리 흉내 : 톱니파 + 모음 포먼트 필터 (pts = [[시간, 음높이]...])
function voice(delay, pts, forms, vol=0.3, vib=6.5){
  if (!AC) return;
  const t0 = AC.currentTime + delay, end = pts[pts.length - 1][0];
  const o = AC.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(pts[0][1], t0);
  pts.slice(1).forEach(([t, f]) => o.frequency.linearRampToValueAtTime(f, t0 + t));
  const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = vib; lg.gain.value = pts[0][1] * 0.03;
  lfo.connect(lg); lg.connect(o.frequency);
  const out = AC.createGain();
  out.gain.setValueAtTime(0.0001, t0); out.gain.exponentialRampToValueAtTime(vol, t0 + 0.05);
  out.gain.setValueAtTime(vol, t0 + Math.max(0.06, end - 0.25)); out.gain.exponentialRampToValueAtTime(0.0001, t0 + end);
  forms.forEach(([fr, q, a]) => {
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fr; bp.Q.value = q;
    const gg = AC.createGain(); gg.gain.value = a * 3; o.connect(bp); bp.connect(gg); gg.connect(out);
  });
  out.connect(master); o.start(t0); lfo.start(t0); o.stop(t0 + end + 0.05); lfo.stop(t0 + end + 0.05);
}
// 엄마의 "어머~" 감탄사
function voiceOh(delay=0, pitch=1, vol=0.35){
  const f = 250 * pitch;
  voice(delay, [[0, f * 0.92], [0.2, f * 1.3], [0.8, f * 1.1]], [[480, 7, 1], [850, 9, 0.45], [2600, 10, 0.08]], vol);
}
function ringPhone(delay=0){
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++){
    tone(1320, 0.05, 'square', 0.05, null, delay + r * 0.55 + i * 0.07);
    tone(1660, 0.05, 'square', 0.04, null, delay + r * 0.55 + i * 0.07 + 0.035);
  }
}
function babyCry(delay=0){
  voice(delay, [[0, 430], [0.08, 580], [0.32, 620], [0.45, 470]], [[950, 5, 1], [1800, 8, 0.5], [3000, 9, 0.2]], 0.22, 9);
  voice(delay + 0.5, [[0, 470], [0.1, 640], [0.5, 600], [0.7, 420]], [[950, 5, 1], [1800, 8, 0.5], [3000, 9, 0.2]], 0.24, 9);
}
function dadCall(delay=0, pitch=1){
  voice(delay, [[0, 140 * pitch], [0.15, 175 * pitch], [0.5, 165 * pitch], [0.95, 120 * pitch]], [[520, 6, 1], [1000, 8, 0.45], [2400, 9, 0.08]], 0.38, 5);
}
const SFX = {
  key(){ tone(1100 + Math.random()*250, 0.035, 'square', 0.035); noise(0.025, 0.05, 'highpass', 3000); },
  back(){ tone(420, 0.05, 'square', 0.04, 300); },
  throw(){ noise(0.28, 0.22, 'bandpass', 600, 3500, 0, 2); tone(280, 0.18, 'triangle', 0.08, 900); },
  pop(){ tone(900, 0.06, 'sine', 0.12, 1600); },
  oh(p=1){ voiceOh(0.02, p); tone(1568, 0.12, 'sine', 0.05, null, 0.05); tone(2093, 0.18, 'sine', 0.05, null, 0.12); },
  wrong(){ tone(190, 0.22, 'sawtooth', 0.09, 120); tone(150, 0.28, 'square', 0.05, 90, 0.05); },
  warn(){ for (let i = 0; i < 3; i++){ tone(880, 0.11, 'square', 0.08, null, i*0.16); tone(660, 0.09, 'square', 0.07, null, i*0.16 + 0.08); } },
  step(v){ tone(95, 0.09, 'sine', v, 45); noise(0.05, v * 0.5, 'lowpass', 400); },
  heart(){ tone(60, 0.12, 'sine', 0.12, 40); tone(60, 0.12, 'sine', 0.09, 40, 0.16); },
  golden(){ [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, 'triangle', 0.09, null, i*0.07)); voiceOh(0.25, 1.0, 0.28); voiceOh(0.3, 1.2, 0.22); voiceOh(0.35, 0.85, 0.22); },
  phone(){ ringPhone(0); },
  baby(){ babyCry(0); },
  dad(){ dadCall(0); },
  chicken(){ tone(1046, 0.08, 'square', 0.06); tone(784, 0.15, 'square', 0.06, null, 0.1); dadCall(0.15, 1.15); },
  fever(){ [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.12, 'square', 0.05, null, i*0.05)); },
  slap(){ noise(0.18, 0.7, 'highpass', 1500, 600); tone(220, 0.25, 'sine', 0.3, 50); },
  confiscate(){ tone(600, 0.4, 'triangle', 0.1, 150); noise(0.4, 0.15, 'bandpass', 2000, 300, 0, 3); },
  gameover(){ [523, 494, 466, 440, 392].forEach((f, i) => tone(f, 0.3, 'triangle', 0.08, null, 0.4 + i*0.22)); },
  start(){ [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.05, null, i*0.08)); },
  uhoh(){ tone(520, 0.12, 'square', 0.06, 380); tone(380, 0.2, 'square', 0.06, 260, 0.13); },
};
// 몰래 하는 게임의 BGM (헤드폰 너머로 새어 나오는 듯한 먹먹한 칩튠)
const MEL = [72,0,76,79, 0,76,72,0, 74,0,77,81, 0,77,74,0, 72,0,76,79, 0,84,83,0, 81,79,77,76, 74,0,72,0];
const BASS = [48,48,50,50,48,55,53,48];
const BGM = { timer:null, next:0, step:0 };
const midi = n => 440 * Math.pow(2, (n - 69) / 12);
function bgmNote(f, t, dur, type, vol){
  const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bgmBus); o.start(t); o.stop(t + dur + 0.02);
}
function bgmStart(){
  if (!AC) return; bgmStop(); BGM.next = AC.currentTime + 0.1; BGM.step = 0;
  BGM.timer = setInterval(() => {
    const spb = (S && S.fever > 0) ? 0.1 : 0.15;
    while (BGM.next < AC.currentTime + 0.25){
      const n = MEL[BGM.step % MEL.length];
      if (n) bgmNote(midi(n), BGM.next, spb * 0.85, 'square', 0.03);
      if (BGM.step % 4 === 0) bgmNote(midi(BASS[(BGM.step / 4 | 0) % BASS.length]), BGM.next, spb * 3.5, 'triangle', 0.06);
      if (BGM.step % 2 === 1) { const t = BGM.next; const s = AC.createBufferSource(), g = AC.createGain(); s.buffer = noiseBuf; g.gain.setValueAtTime(0.012, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04); s.connect(g); g.connect(bgmBus); s.start(t); s.stop(t + 0.05); }
      BGM.next += spb; BGM.step++;
    }
  }, 50);
}
function bgmStop(){ if (BGM.timer) clearInterval(BGM.timer); BGM.timer = null; }
function setMuted(m){ muted = m; store.setItem('sneak_muted', m ? '1' : '0'); $('#btnSound').textContent = m ? '🔇' : '🔊'; if (master) master.gain.value = m ? 0 : 0.8; }

/* ================== 문제 생성 ================== */
const mk = (a, op, b, ans) => ({ text:`${a} ${op} ${b}`, ans });
// big=false : 한 자릿수만 / big=true : 한·두 자릿수 (시간이 지날수록 두 자릿수 비중 ↑)
function genAdd(big, d){ let a, b;
  const r = Math.random();
  if (!big || r < 0.25 - d * 0.15){ a = ri(1, 9); b = ri(1, 9); }
  else if (r < 0.62 - d * 0.22){ a = ri(10, 89); b = ri(1, 9); }
  else { a = ri(10, 79); b = ri(10, 99 - a); }
  if (Math.random() < 0.5) [a, b] = [b, a];
  return mk(a, '+', b, a + b); }
function genSub(big, d){ let a, b;
  const r = Math.random();
  if (!big || r < 0.25 - d * 0.15){ a = ri(2, 9); b = ri(1, a - 1); }
  else if (r < 0.62 - d * 0.22){ a = ri(10, 99); b = ri(1, 9); }
  else { a = ri(21, 99); b = ri(10, a - 1); }
  return mk(a, '−', b, a - b); }
function genMul1(){ const a = ri(2, 9), b = ri(2, 9); return mk(a, '×', b, a * b); }
function genMul2(d){ const a = ri(11, Math.round(19 + d * 20)), b = ri(2, 9);
  return Math.random() < 0.75 ? mk(a, '×', b, a * b) : mk(b, '×', a, a * b); }
function genDiv1(){ const b = ri(2, 9), q = ri(1, 9); return mk(b * q, '÷', b, q); }
function genDiv2(d){
  // 나누어지는 수는 최대 두 자릿수(≤ 99)
  if (Math.random() < 0.55){ const b = ri(2, d > 0.5 ? 9 : 6), q = ri(10, Math.floor(99 / b)); return mk(b * q, '÷', b, q); } // 84 ÷ 6
  const b = ri(11, Math.round(14 + d * 6)), q = ri(2, Math.floor(99 / b)); return mk(b * q, '÷', b, q); // 96 ÷ 12
}
const MIX = [
  [['add',1],['sub',1]],
  [['add',1],['sub',1]],
  [['add',3],['sub',3],['mul1',4]],
  [['add',2.5],['sub',2.5],['mul1',2.5],['mul2',2.5]],
  [['add',2],['sub',2],['mul1',1.5],['mul2',1.5],['div1',3]],
  [['add',2],['sub',2],['mul1',1],['mul2',2],['div1',1.5],['div2',1.5]],
];
function genProblem(level, d){
  const mix = MIX[level], big = level >= 1;
  let r = Math.random() * mix.reduce((s, x) => s + x[1], 0), kind = mix[0][0];
  for (const [k, w] of mix){ if ((r -= w) < 0){ kind = k; break; } }
  switch (kind){
    case 'add': return genAdd(big, d);
    case 'sub': return genSub(big, d);
    case 'mul1': return genMul1();
    case 'mul2': return genMul2(d);
    case 'div1': return genDiv1();
    default: return genDiv2(d);
  }
}

/* ================== 캔버스 / 지오메트리 ================== */
let W = 0, H = 0, U = 1, DPR = 1, FS = 24;
const G = {};
/* ================== 픽셀 아트 엔진 ================== */
// 장면은 작은 해상도(픽셀 버퍼)에 그린 뒤 정수배로 확대 → 도트 그래픽
let PX = 3, BW = 1, BH = 1;
const L = {};
const pbuf = document.createElement('canvas'), pgGame = pbuf.getContext('2d');
let pg = pgGame; // 지금 그리고 있는 픽셀 버퍼
function resize(){
  const r = $('#stageWrap').getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(1, r.width); H = Math.max(1, r.height);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  mainCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  U = Math.min(W / 900, H / 500);
  FS = clamp(30 * U, 17, 30);
  PX = Math.max(2, Math.round(Math.min(W / 260, H / 165)));
  BW = Math.ceil(W / PX); BH = Math.ceil(H / PX);
  pbuf.width = BW; pbuf.height = BH;
  // 직사각형 방을 위에서 내려다본 평면
  const a = L.a = Math.max(1, BW - 14);
  L.depth = Math.max(1, BH - 18);
  L.Bx = Math.round((BW - a) / 2);
  L.By = Math.round((BH - L.depth) / 2);
  L.door = { t0: 0.66 * a, t1: 0.84 * a };
  L.starts = [[3, 0.70 * a], [3, 0.75 * a], [3, 0.80 * a]];
  L.ends = [[0.56 * a, 0.20 * a], [0.49 * a, 0.42 * a], [0.40 * a, 0.64 * a]];
  L.kid = [0.75 * a, 0.27 * a];
  [L.kidX, L.kidY] = fpt(L.kid[0], L.kid[1]).map(Math.round);
  const dp = fpt(0, (L.door.t0 + L.door.t1) / 2);
  G.doorX = dp[0] * PX; G.floorY = dp[1] * PX; G.doorH = 0; G.doorW = (L.door.t1 - L.door.t0) * PX;
  G.kidX = L.kidX * PX; G.kidY = L.kidY * PX;
}
// 바닥 좌표(s, t) → 버퍼 좌표
function fpt(s, t){ return [L.Bx + s, L.By + (t / L.a) * L.depth]; }
function momPos(m){ const s0 = m.feverSlot == null ? L.starts[m.lane] : [L.a * (0.09 + (m.feverSlot % 4) * 0.12), L.a * (0.31 + Math.floor(m.feverSlot / 4) * 0.28)], e = L.ends[m.lane]; return fpt(lerp(s0[0], e[0], m.p), lerp(s0[1], e[1], m.p)).map(Math.round); }

function polyPx(pts, c, stroke){
  pg.beginPath(); pg.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) pg.lineTo(pts[i][0], pts[i][1]); pg.closePath();
  pg.fillStyle = c; pg.fill(); if (stroke){ pg.lineWidth = 1; pg.strokeStyle = stroke; pg.stroke(); }
}

// 고정 시드 난수 (벽지 질감용)
function seeded(n){ let x = n * 9301 + 49297; return () => { x = (x * 9301 + 49297) % 233280; return x / 233280; }; }
window.addEventListener('resize', resize);

const OUTLINE = '#2b1d2e';
const BASE_PAL = { K:'#2b1d2e', S:'#ffdcc2', s:'#f1b394', E:'#3a2448', W:'#ffffff', M:'#d9415f', P:'#ff9db8',
  A:'#fffaf0', a:'#e6d9c4', G:'#c3cbd6', g:'#8e98a8', R:'#ff5a6e', Y:'#ffd23f', y:'#e0a800', T:'#4fe3c1', t:'#2a9e86',
  N:'#3b4a7a', n:'#2c3760', X:'#5a5fa8', x:'#40447a', b:'#7fd8ff', F:'#ff8fb3', O:'#f4f4ff' };
const sprCache = new Map();
// layers: {rows:[문자열...], x, y} 또는 {px:[[x,y,문자]...], x, y}  → 외곽선 자동 생성
function buildSprite(key, w, h, layers, pal){
  let c = sprCache.get(key); if (c) return c;
  const GW = w + 2, GH = h + 2, grid = new Array(GW * GH).fill(null);
  const set = (x, y, ch) => { x += 1; y += 1; if (x >= 0 && y >= 0 && x < GW && y < GH) grid[y * GW + x] = ch; };
  for (const Ly of layers){
    const ox = Ly.x || 0, oy = Ly.y || 0;
    if (Ly.rows) Ly.rows.forEach((row, yy) => { for (let xx = 0; xx < row.length; xx++){ const ch = row[xx]; if (ch !== '.') set(ox + xx, oy + yy, ch); } });
    if (Ly.px) Ly.px.forEach(([xx, yy, ch]) => set(ox + xx, oy + yy, ch));
  }
  const out = grid.slice();
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++){
    if (grid[y * GW + x]) continue;
    const nb = (xx, yy) => xx >= 0 && yy >= 0 && xx < GW && yy < GH && grid[yy * GW + xx] && grid[yy * GW + xx] !== 'K';
    if (nb(x - 1, y) || nb(x + 1, y) || nb(x, y - 1) || nb(x, y + 1)) out[y * GW + x] = 'K';
  }
  c = document.createElement('canvas'); c.width = GW; c.height = GH;
  const g = c.getContext('2d');
  for (let i = 0; i < out.length; i++){ const ch = out[i]; if (!ch) continue; g.fillStyle = (pal && pal[ch]) || BASE_PAL[ch] || '#f0f'; g.fillRect(i % GW, (i / GW) | 0, 1, 1); }
  sprCache.set(key, c); return c;
}
const mirrorPx = list => list.map(([x, y, ch]) => [17 - x, y, ch]);

/* ---- 엄마 ---- */
const MOM_HEAD = {
  perm: [
    ".....HHH..HHH.....",
    "...HHHHHHHHHHHH...",
    "..HHHHLHHHHLHHHH..",
    ".HHHHHHHHHHHHHHHH.",
    ".HHHHSSSSSSSSHHHH.",
    "HHHHSSSSSSSSSSHHHH",
    "HHHSSSSSSSSSSSSHHH",
    "HHHSSSSSSSSSSSSHHH",
    "HHHSSSSSSSSSSSSHHH",
    ".HHSSSSSSSSSSSSHH.",
    ".HHHSSSSSSSSSSHHH.",
    "..hhHsSSSSSSsHhh..",
    "...hh..ssss..hh...",
  ],
  bun: [
    ".......hHHh.......",
    "......HHHHHH......",
    "....HHHHHHHHHH....",
    "...HHHHLLHHHHHH...",
    "..HHHSSSSSSSSHHH..",
    "..HHSSSSSSSSSSHH..",
    "..HSSSSSSSSSSSSH..",
    "..HSSSSSSSSSSSSH..",
    "..HSSSSSSSSSSSSH..",
    "...SSSSSSSSSSSS...",
    "....SSSSSSSSSS....",
    ".....sSSSSSSs.....",
    ".......ssss.......",
  ],
};
const MOM_BODY = [
  "....CCCAAAACCC....",
  "...CCCCAAAACCCC...",
  "...CCcAAAAAAcCC...",
  "...CcAAAAAAAAcC...",
  "....cAAaAAaAAc....",
  "....DAAAaaAAAD....",
  "...DDAAAAAAAADD...",
  "...DDAAAAAAAADD...",
  "..DDDDAAAAAADDDD..",
  "..DDDDDDDDDDDDDD..",
];
const MOM_LEGS = [
  [".....SS....SS.....", ".....SS....SS.....", "....FFF....FFF...."],
  ["......SS..SS......", ".....SS....SS.....", "....FFF.....FFF..."],
  ["......SS..SS......", "....SS......SS....", "...FFF......FFF..."],
];
const WALK_SEQ = [1, 0, 2, 0];
const EYES = [[5,6,'E'],[6,6,'E'],[5,7,'W'],[6,7,'e'],[5,8,'e'],[6,8,'e'],[11,6,'E'],[12,6,'E'],[11,7,'W'],[12,7,'e'],[11,8,'e'],[12,8,'e']];
const EYES_HAPPY = [[4,7,'E'],[5,6,'E'],[6,6,'E'],[7,7,'E'],[10,7,'E'],[11,6,'E'],[12,6,'E'],[13,7,'E']];
const EYES_SLY = [[5,7,'E'],[6,7,'E'],[5,8,'e'],[6,8,'e'],[11,7,'E'],[12,7,'E'],[11,8,'e'],[12,8,'e']];
const BROWS_ANGRY = [[5,4,'K'],[6,5,'K'],[12,4,'K'],[11,5,'K']];
const BLUSH = [[4,9,'P'],[5,9,'P'],[12,9,'P'],[13,9,'P']];
const MOUTH = {
  small: [[8,10,'M'],[9,10,'M']],
  open:  [[8,10,'M'],[9,10,'M'],[8,11,'M'],[9,11,'M']],
  big:   [[7,10,'M'],[8,10,'M'],[9,10,'M'],[10,10,'M'],[8,11,'M'],[9,11,'M']],
  smile: [[7,9,'M'],[8,10,'M'],[9,10,'M'],[10,9,'M']],
  smirk: [[9,10,'M'],[10,10,'M'],[11,9,'M']],
};
function face(kind, a){
  switch (kind){
    case 'angry': return [...EYES, ...BROWS_ANGRY, ...(a ? MOUTH.open : MOUTH.small)];
    case 'scold': return [...EYES, ...BROWS_ANGRY, ...MOUTH.big];
    case 'pout':  return [...EYES, ...BROWS_ANGRY, ...MOUTH.small];
    case 'oh':    return [...EYES, ...MOUTH.open, ...BLUSH];
    case 'happy': return [...EYES_HAPPY, ...BLUSH, ...MOUTH.smile];
    case 'calm':  return [...EYES, ...BLUSH, ...(a ? MOUTH.open : MOUTH.small)];
    case 'sly':   return [...EYES_SLY, ...BLUSH, ...MOUTH.smirk];
    case 'shock': return [...EYES, ...MOUTH.open, [15,3,'b'],[15,4,'b']];
    default:      return [...EYES, ...BLUSH, ...MOUTH.small];
  }
}
const ARM_DOWN_L = [[3,14,'C'],[3,15,'C'],[2,16,'C'],[2,17,'S']];
const ARM_HIP_L = [[3,14,'C'],[2,15,'C'],[1,16,'C'],[2,17,'S'],[3,17,'S']];
const ARM_CHEEK_L = [[3,14,'C'],[2,13,'C'],[2,12,'C'],[3,11,'S'],[3,10,'S']];
const LADLE = a => { const d = a ? -1 : 0; return [[14,13,'C'],[15,12,'C'],[16,11,'C'],[16,10,'S'],[17,10,'S'],[17+d,9,'G'],[17+d,8,'G'],[18+d,7,'G'],[18+d,6,'G'],[19+d,6,'G'],[18+d,5,'G'],[19+d,5,'G'],[20+d,5,'G'],[20+d,4,'g']]; };
const WAVE = a => a ? [[14,13,'C'],[15,12,'C'],[16,11,'C'],[16,10,'S'],[17,9,'S'],[16,9,'S']] : [[14,13,'C'],[15,12,'C'],[16,11,'C'],[17,10,'S'],[18,9,'S'],[17,9,'S']];
const PHONE = [[14,14,'C'],[15,13,'C'],[15,12,'C'],[14,11,'S'],[15,11,'S'],[15,7,'K'],[16,7,'K'],[15,8,'b'],[16,8,'K'],[15,9,'b'],[16,9,'K'],[15,10,'K'],[16,10,'K']];
const MOM_PALS = [
  { C:'#ff7aa8', c:'#e0558a', D:'#c94a7a' }, { C:'#a08cff', c:'#7d66e8', D:'#5f4bc0' },
  { C:'#5ad1b0', c:'#36ad8e', D:'#2a8a72' }, { C:'#ffa65a', c:'#e08236', D:'#c0662a' },
  { C:'#6fb0ff', c:'#4a8ae0', D:'#3a6ec0' },
];
const HAIR_PALS = [ { H:'#5a3426', h:'#3d2219', L:'#8a5440' }, { H:'#2e2640', h:'#1c1628', L:'#5a4c78' }, { H:'#8a3a2e', h:'#62281f', L:'#bf6650' } ];
// pose: angry | down | hips | cheeks | phone | wave   face: angry | scold | pout | oh | happy | calm
function momSprite(m, pose, fc, leg, a){
  const key = `mom|${m.hair}|${m.pal}|${m.hc}|${pose}|${fc}|${leg}|${a ? 1 : 0}`;
  if (sprCache.has(key)) return sprCache.get(key);
  let arms;
  switch (pose){
    case 'angry':  arms = [...ARM_HIP_L, ...LADLE(a)]; break;
    case 'hips':   arms = [...ARM_HIP_L, ...mirrorPx(ARM_HIP_L)]; break;
    case 'cheeks': arms = [...ARM_CHEEK_L, ...mirrorPx(ARM_CHEEK_L)]; break;
    case 'phone':  arms = [...ARM_DOWN_L, ...PHONE]; break;
    case 'wave':   arms = [...ARM_DOWN_L, ...WAVE(a)]; break;
    default:       arms = [...ARM_DOWN_L, ...mirrorPx(ARM_DOWN_L)];
  }
  const pal = Object.assign({ e:'#9a4bd6' }, MOM_PALS[m.pal], HAIR_PALS[m.hc]);
  const head = MOM_HEAD[m.hair];
  const top = pose === 'cheeks' ? [{ px: arms, x: 4, y: 3 }] : [];
  return buildSprite(key, 26, 29, [
    { rows: head, x: 4, y: 3 }, { rows: MOM_BODY, x: 4, y: 16 }, { rows: MOM_LEGS[leg], x: 4, y: 26 },
    { px: face(fc, a), x: 4, y: 3 }, ...(pose === 'cheeks' ? [] : [{ px: arms, x: 4, y: 3 }]), ...top,
  ], pal);
}

/* ---- 아이 ---- */
const KID_PALS = { '아들': { H:'#4a3226', h:'#33221a', L:'#7a5440', C:'#ff9a3a', c:'#e07a20', e:'#4a7ad6' },
                   '딸':   { H:'#6a3a26', h:'#4a281a', L:'#9a6040', C:'#ff7fb0', c:'#e0609a', e:'#4a7ad6' } };
const KID_BACK = [
  "....hHHHHHHHHh....",
  "...TTTTTTTTTTTT...",
  "..HHHHHHHHHHHHHH..",
  ".HHHHHLHHHHLHHHHH.",
  "tHHHHHHHHHHHHHHHHt",
  "tHHHHHHHHHHHHHHHHt",
  "tHHHHHHHHHHHHHHHHt",
  ".hHHHHHHHHHHHHHHh.",
  "..hHHHHHHHHHHHHh..",
  "...hhHHHHHHHHhh...",
  "......ssssss......",
  "...CCCCCCCCCCCC...",
  "..CCCccccccccCCC..",
  ".CCCCCccccccCCCCC.",
  ".CCCCCCCCCCCCCCCC.",
];
const KID_CHAIR = [
  "..XXXXXXXXXXXXXX..",
  "..XXXXXXXXXXXXXX..",
  "..XXXXXXXXXXXXXX..",
  "..xxxxxxxxxxxxxx..",
  "........xx........",
  "...xxxxxxxxxxxx...",
  "...K..........K...",
];
const KID_BACK_LEGS = [
  ["..CCCCCCCCCCCCCC..", "...cccccccccccc...", "....NNNNNNNNNN....", "....NNNN..NNNN....", "....NNN....NNN....", "...OOOO....OOOO..."],
  ["..CCCCCCCCCCCCCC..", "...cccccccccccc...", "....NNNNNNNNNN....", ".....NNN..NNN.....", ".....NNN..NNN.....", "....OOOO..OOOO...."],
];
const KID_HEAD = {
  '아들': [
    "...H..HH..H.......",
    "...HHHHHHHHHHH....",
    "..HHHHHLHHHHHHH...",
    "..HHHHHHHHHHHHHH..",
    ".HHHSHHSSHHSSHHHH.",
    ".HHSSSSSSSSSSSSHH.",
    ".HSSSSSSSSSSSSSSH.",
    ".HSSSSSSSSSSSSSSH.",
    "..SSSSSSSSSSSSSS..",
    "..SSSSSSSSSSSSSS..",
    "...SSSSSSSSSSSS...",
    ".....sSSSSSSs.....",
  ],
  '딸': [
    ".....hHHHHHHh.....",
    "...HHHHHHHHHHHH...",
    "..HHHHLHHHHLHHHH..",
    ".RHHHHHHHHHHHHHHR.",
    "RRHHHSSSSSSSSHHHRR",
    ".HHHSSSSSSSSSSHHH.",
    ".HHSSSSSSSSSSSSHH.",
    ".HHSSSSSSSSSSSSHH.",
    "HHHSSSSSSSSSSSSHHH",
    "HHHSSSSSSSSSSSSHHH",
    "HH.SSSSSSSSSSSS.HH",
    "HH...sSSSSSSs...HH",
  ],
};
const KID_FRONT_BODY = [
  ".......ssss.......",
  "....CCCCCCCCCC....",
  "...CCCCCWWCCCCC...",
  "...CCCCCWWCCCCC...",
  "...CCCCCCCCCCCC...",
  "....cccccccccc....",
  "....NNNNNNNNNN....",
  "....NNNN..NNNN....",
];
const KID_FRONT_LEGS = [["....NNN....NNN....", "...OOOO....OOOO..."], [".....NNN..NNN.....", "....OOOO..OOOO...."]];
const KID_ARM_L = [[3,14,'C'],[3,15,'C'],[3,16,'C'],[3,17,'S']];
// 뒷모습 (seat=true: 의자에 앉음 / false: 서 있음)
function kidBackSprite(o = {}){
  const girl = child === '딸', key = `kb|${child}|${o.phones ? 1 : 0}|${o.seat ? 1 : 0}|${o.leg || 0}`;
  if (sprCache.has(key)) return sprCache.get(key);
  let rows = KID_BACK;
  if (!o.phones) rows = rows.map(r => r.replace(/T/g, 'H').replace(/t/g, 'S'));
  const extra = [];
  if (girl) extra.push({ px: [[7,9,'R'],[8,9,'R'],[9,9,'R'],[10,9,'R'],[8,10,'H'],[9,10,'H'],[8,11,'H'],[9,11,'H'],[8,12,'h'],[9,12,'h']], x: 0, y: 1 });
  else extra.push({ px: [[6,0,'H'],[9,0,'H'],[11,0,'H'],[10,-1,'H']], x: 0, y: 1 });
  const layers = [{ rows, x: 0, y: 1 }, ...extra];
  if (o.seat) layers.push({ rows: KID_CHAIR, x: 0, y: 16 });
  else layers.push({ rows: KID_BACK_LEGS[o.leg || 0], x: 0, y: 16 });
  return buildSprite(key, 18, o.seat ? 23 : 22, layers, KID_PALS[child]);
}
// 앞모습 (서 있음) — fc: 표정, arms: 'down' | 'cross' | 'reach'
function kidFrontSprite(fc = 'calm', a = false, arms = 'down', leg = 0){
  const key = `kf|${child}|${fc}|${a ? 1 : 0}|${arms}|${leg}`;
  if (sprCache.has(key)) return sprCache.get(key);
  const R = mirrorPx(KID_ARM_L);
  const armPx = arms === 'cross' ? R : arms === 'reach' ? [...KID_ARM_L, [14,14,'C'],[15,13,'C'],[16,12,'S']] : [...KID_ARM_L, ...R];
  return buildSprite(key, 18, 23, [
    { rows: KID_HEAD[child], x: 0, y: 1 }, { rows: KID_FRONT_BODY, x: 0, y: 13 }, { rows: KID_FRONT_LEGS[leg], x: 0, y: 21 },
    { px: face(fc, a), x: 0, y: 1 }, { px: armPx, x: 0, y: 0 },
  ], KID_PALS[child]);
}

/* ---- 작은 아이콘 ---- */
const HEART_ROWS = [".RR.RR.", "RWRRRRR", "RRRRRRR", ".RRRRR.", "..RRR..", "...R..."];
const STAR_ROWS = ["..Y..", ".YYY.", "YYYYY", ".YYY.", ".Y.Y."];
const heartSpr = c => buildSprite('heart' + c, 7, 6, [{ rows: HEART_ROWS }], { R: c });
const starSpr = c => buildSprite('star' + c, 5, 5, [{ rows: STAR_ROWS }], { Y: c });

/* ---- 픽셀 그리기 도구 (pg 에 그림) ---- */
function R(x, y, w, h, c){ pg.fillStyle = c; pg.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function P(x, y, c){ R(x, y, 1, 1, c); }
function pxEll(cx, cy, rx, ry, c){
  pg.fillStyle = c;
  for (let dy = -ry; dy <= ry; dy++){ const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))); pg.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1); }
}
function spr(c, x, y, flip){
  x = Math.round(x); y = Math.round(y);
  if (flip){ pg.save(); pg.translate(x + c.width, y); pg.scale(-1, 1); pg.drawImage(c, 0, 0); pg.restore(); }
  else pg.drawImage(c, x, y);
}
// 모니터 속 미니 게임 화면
function miniGamePx(ix, iy, iw, ih, t, fever){
  if (fever){ R(ix, iy, iw, ih, `hsl(${(t * 200) % 360},85%,60%)`); R(ix, iy + (ih >> 1), iw, ih - (ih >> 1), `hsl(${(t * 200 + 90) % 360},85%,55%)`); }
  else { R(ix, iy, iw, ih, '#6fc4ff'); R(ix, iy + (ih >> 1), iw, ih - (ih >> 1), '#9edcff'); }
  P(ix + 3, iy + 2, '#fff'); R(ix + 2, iy + 3, 4, 1, '#fff');
  const gy = iy + ih - 3; R(ix, gy, iw, 3, '#3fbf5a'); R(ix, gy, iw, 1, '#7fe08a');
  for (let k = 0; k < 3; k++){ const ox = Math.floor(((k * 9 - t * 12) % iw + iw) % iw); R(ix + ox, gy - 2, 2, 2, '#c0392b'); }
  const jy = Math.round(Math.abs(Math.sin(t * 4)) * (ih * 0.35));
  R(ix + 4, gy - 3 - jy, 3, 3, '#ffd23f'); P(ix + 5, gy - 3 - jy, '#2b1d2e');
}
// 문 (o: 열린 정도 0~1)
function doorPx(x0, y0, dw, dh, o, floorY, bottom){
  if (o > 0.01){
    for (let y = floorY + 1; y < bottom; y++){
      const k = (y - floorY) / Math.max(1, bottom - floorY);
      const xa = x0 - k * dw * 0.3, xb = x0 + dw + k * dw * 2.2 * o;
      pg.fillStyle = `rgba(255,226,140,${0.3 * o * (1 - k * 0.5)})`; pg.fillRect(Math.round(xa), y, Math.round(xb - xa), 1);
    }
  }
  R(x0 - 3, y0 - 3, dw + 6, dh + 3, '#5a3a2a'); R(x0 - 3, y0 - 3, dw + 6, 1, '#7a5238');
  R(x0, y0, dw, dh, '#ffe9a8'); R(x0 + dw - 4, y0, 4, dh, '#f0c070');
  const pw = Math.max(2, Math.round(dw * (1 - o * 0.8)));
  R(x0, y0, pw, dh, '#c08a5a'); R(x0 + pw - 1, y0, 1, dh, '#9a6a44');
  if (pw > 8){
    const h1 = Math.round(dh * 0.36), y2 = y0 + Math.round(dh * 0.48), h2 = Math.round(dh * 0.44);
    R(x0 + 2, y0 + 3, pw - 4, h1, '#a8744a'); R(x0 + 3, y0 + 4, pw - 6, h1 - 2, '#cc9868');
    R(x0 + 2, y2, pw - 4, h2, '#a8744a'); R(x0 + 3, y2 + 1, pw - 6, h2 - 2, '#cc9868');
  }
  R(x0 + pw - 3, y0 + Math.round(dh * 0.44), 2, 2, '#ffd23f');
}
function woodFloor(y0, w, h, base, line, hi){
  R(0, y0, w, h, base);
  for (let y = y0, k = 0; y < y0 + h; y += 6, k++){ R(0, y, w, 1, line); R(0, y + 1, w, 1, hi); for (let x = (k % 2) * 14; x < w; x += 28) R(x, y, 1, 6, line); }
}
function wallpaper(w, h, base, stripe, dot){
  R(0, 0, w, h, base);
  for (let x = 0; x < w; x += 8) R(x, 0, 3, h, stripe);
  for (let y = 5; y < h - 3; y += 8) for (let x = ((y >> 3) % 2) * 4 + 5; x < w; x += 8) P(x, y, dot);
}
function nightWindow(wx, wy, ww, wh, t){
  R(wx - 2, wy - 2, ww + 4, wh + 4, '#7a4e33');
  R(wx, wy, ww, wh, '#1b2257'); R(wx, wy, ww, Math.floor(wh / 2), '#151b48');
  for (const s of stars){ if (((t * 2 + s.p * 3) | 0) % 4) P(wx + 1 + Math.floor(s.x * (ww - 2)), wy + 1 + Math.floor(s.y * (wh - 2)), '#fff6c8'); }
  pxEll(wx + ww - 9, wy + 6, 3, 3, '#fff6c8'); pxEll(wx + ww - 8, wy + 5, 2, 2, '#1b2257');
  R(wx + Math.floor(ww / 2) - 1, wy, 2, wh, '#7a4e33'); R(wx, wy + Math.floor(wh / 2) - 1, ww, 2, '#7a4e33');
  for (const cx of [wx - 6, wx + ww - 2]){ R(cx, wy - 4, 8, wh + 9, '#ff7aa8'); R(cx + 2, wy - 4, 1, wh + 9, '#e0558a'); R(cx + 5, wy - 4, 1, wh + 9, '#e0558a'); }
  R(wx - 8, wy - 5, ww + 16, 2, '#c98a5a');
}
function deskPx(dx, top, dw, t, on, fever){
  R(dx + 1, top + 3, 3, 10, '#6e452e'); R(dx + dw - 4, top + 3, 3, 10, '#6e452e');
  R(dx + dw - 19, top + 3, 15, 8, '#8a5a3c'); R(dx + dw - 18, top + 6, 13, 1, '#6e452e'); P(dx + dw - 12, top + 5, '#ffd23f');
  R(dx, top, dw, 3, '#b07a52'); R(dx, top, dw, 1, '#d09a6a');
  const mw = 28, mh = 18, mx = Math.round(dx + dw / 2 - mw / 2 + 2), my = top - mh - 6;
  R(mx + mw / 2 - 2, top - 6, 4, 6, '#3a3a4a'); R(mx + mw / 2 - 6, top - 1, 12, 1, '#3a3a4a');
  R(mx - 1, my - 1, mw + 2, mh + 2, '#2b1d2e'); R(mx, my, mw, mh, '#454559');
  if (on) miniGamePx(mx + 2, my + 2, mw - 4, mh - 4, t, fever); else { R(mx + 2, my + 2, mw - 4, mh - 4, '#14141f'); P(mx + 4, my + 4, '#3a3a50'); P(mx + 5, my + 5, '#3a3a50'); }
  R(dx + dw - 6, top - 10, 1, 10, '#c3cbd6'); R(dx + dw - 9, top - 13, 7, 3, '#ffd23f'); R(dx + dw - 9, top - 11, 7, 1, '#e0a800');
  R(dx + 3, top - 6, 5, 6, '#ff7a3a'); R(dx + 3, top - 6, 5, 1, '#ffb07a'); P(dx + 5, top - 4, '#fff');
  return { mx, my, mw, mh };
}
function glowPx(cx, cy, r, color){
  const g = pg.createRadialGradient(cx, cy, 1, cx, cy, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  pg.save(); pg.globalCompositeOperation = 'lighter'; pg.fillStyle = g; pg.fillRect(cx - r, cy - r, r * 2, r * 2); pg.restore();
}

function rr(x, y, w, h, r){ r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function circ(x, y, r, fill){ ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function ln(pts, w, color){ ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.lineWidth = w; ctx.strokeStyle = color; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
function poly(pts, fill){ ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function ell(x, y, rx, ry, fill){ ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); }
function outlinedText(t, x, y, size, fill, stroke='#1a1733', weight=900, align='center'){
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size * 0.18); ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(t, x, y);
  ctx.fillStyle = fill; ctx.fillText(t, x, y);
}

/* ================== 게임 상태 ================== */
const ROUND_TIME = 60, PASS_SCORE = 1500;
let mode = 'welcome'; // welcome | start | play | pause | over | result
let S = null, gt = 0, doorOpen = 0, lastStep = 0, lastBeat = 0, selLevel = 0;
const stars = Array.from({ length: 18 }, () => ({ x: Math.random(), y: Math.random(), p: Math.random() * 6 }));

function newGame(level){
  S = { level, lives:3, score:0, combo:0, maxCombo:0, gauge:0, fever:0, defended:0, elapsed:0, spawnT:1.2,
        moms:[], projs:[], calls:[], parts:[], notes:[], input:'', kidThrow:0, kidShock:0, shake:0, flash:0, flashColor:'255,60,80',
        goldFlash:0, overDelay:0, overT:0, overFlags:{}, banner:null, idc:0 };
}
function startGame(level){
  initAudio(); selLevel = level; newGame(level);
  hideAll(); mode = 'play'; SFX.start(); bgmStart(); updateHUD(true); updateInput();
}
function hideAll(){ ['#welcomeScreen', '#startScreen', '#resultScreen', '#pauseScreen', '#storyScreen'].forEach(s => $(s).classList.add('hidden')); }

/* ================== 오프닝 스토리 ================== */
const STORY = () => {
  const me = (child === '아들' ? '👦 ' : '👧 ') + '나';
  return [
    { scene:'dinner1', cap:'저녁 7시, 엄마와 저녁 식사', who:'👩 엄마', mom:true, txt:`우리 ${child}, 밥 먹고 숙제하고 일찍 자는 거다~ 오늘은 게임 금지!` },
    { scene:'dinner2', cap:'"오늘은 게임 안 할게요!"', who:me, txt:'네~ 엄마! 오늘은 게임 절대 안 할게요! (등 뒤로 슬쩍 손가락을 꼬며...)' },
    { scene:'door', cap:'방으로 쏙~ 문을 꼭 닫고...', who:me, txt:'잘 먹었습니다~! 방에 들어와서 문을 살~짝 닫았다. 딸깍.' },
    { scene:'think', cap:'...몰래 게임 해볼까?', who:me, txt:'엄마랑 약속은 했지만... 딱 한 판만, 몰래 게임 해볼까?' },
    { scene:'play', cap:'히히... 작전 개시!', who:me, txt:'헤드폰 쓰고, 볼륨 낮추고... 히히, 게임 시작!' },
    { scene:'steps', cap:'쿵... 쿵... 엄마 발소리!', who:'👩 엄마', mom:true, txt:'"공부 안 하고 뭐 하니?!" 헉, 엄마가 방으로 오고 있다!' },
    { scene:'rules', cap:'엄마 시선 돌리기 작전', who:me, txt:'엄마 머리 위 문제의 정답을 입력하고 Enter! 엄마 폰에 전화가 오거나, 동생이 울거나, 아빠가 불러서 엄마가 돌아가!' },
    { scene:'final', cap:'치킨 찬스 & 등짝 주의', who:me, txt:'반짝이는 황금 문제는 아빠 치킨 찬스! 하지만 하트 3개를 다 잃으면 등짝 스매싱 + 게임기 압수!' },
  ];
};
let storyIdx = 0, storyLevel = 0, storyFull = '', storyPos = 0, storyTimer = null;
let sceneT = 0, sceneFlags = {};
const storyMom = { state:'calm', t:0, st:0, phase:0, hair:'perm', pal:0, hc:0 };
let openingEnabled = store.getItem('sneak_opening') !== 'off';
function selectLevel(level){
  if (openingEnabled) showStory(level);
  else startGame(level);
}
function showStory(level){
  initAudio(); storyLevel = level; selLevel = level; hideAll(); mode = 'story';
  $('#storyLv').textContent = `${LV[level].name} · ${LV[level].title}`;
  $('#storyScreen').classList.remove('hidden'); storyIdx = 0; renderScene();
}

/* ---- 스토리 장면 (도트 160x80 버퍼 → 논리 좌표 640x320, 글자는 논리 좌표) ---- */
const scv = $('#storyCv'), sctx = scv.getContext('2d');
const sbuf = document.createElement('canvas'); sbuf.width = 160; sbuf.height = 80;
const sg = sbuf.getContext('2d');
const INK = '#2b1d2e';
const once = (k, fn) => { if (!sceneFlags[k]){ sceneFlags[k] = 1; fn(); } };
function sBubble(text, x, y, fs, fill, border, color, tx, ty){
  ctx.font = `900 ${fs}px ${FONT}`;
  const w = ctx.measureText(text).width + fs * 1.3, h = fs * 1.9;
  const bx = clamp(x - w / 2, 6, 634 - w), by = y - h;
  ctx.fillStyle = 'rgba(20,10,30,.35)'; ctx.fillRect(Math.round(bx + 3), Math.round(by + 5), Math.round(w - 3), Math.round(h));
  pxPanel(bx, by, w, h, fill, border, 3);
  if (tx !== undefined) pxTail(clamp(tx, bx + 16, bx + w - 16), by + h, tx, ty, fill, border, 3);
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + w / 2, by + h / 2 + 1);
}
function emo(e, x, y, size, rot = 0){ ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, 0, 0); ctx.restore(); }
const atFeet = (sp, cx, feet, flip) => spr(sp, cx - Math.floor(sp.width / 2), feet - sp.height + 1, flip);

function dinRoomPx(t){
  wallpaper(160, 48, '#ffe0b0', '#ffd49a', '#ffc98a');
  R(0, 46, 160, 9, '#e0a870'); R(0, 46, 160, 1, '#c98a5a'); R(0, 54, 160, 1, '#c98a5a');
  woodFloor(55, 160, 25, '#b8794f', '#9a613c', '#c88a5e');
  // 가족 사진
  R(13, 9, 22, 17, INK); R(14, 10, 20, 15, '#8a5a3c'); R(15, 11, 18, 13, '#bfe3ff'); R(15, 19, 18, 5, '#8fd07a');
  [['#5a3426', 18], ['#2e2640', 23], ['#4a3226', 27], ['#6a3a26', 30]].forEach(([c, x], i) => { R(x, 15 + (i > 1 ? 2 : 0), 3, 3, c); R(x, 18 + (i > 1 ? 2 : 0), 3, 3, ['#6fb0ff', '#ff7aa8', '#ff9a3a', '#ff7fb0'][i]); });
  // 시계 (7:00)
  pxEll(52, 15, 6, 6, INK); pxEll(52, 15, 5, 5, '#fffaf0'); R(52, 11, 1, 4, INK); R(50, 16, 2, 1, INK); R(49, 17, 1, 1, INK);
  // 조명 + 빛
  R(80, 0, 1, 8, '#5a3a28'); R(74, 8, 13, 3, '#ff8a5b'); R(73, 11, 15, 1, '#e06a3b');
  for (let y = 12; y < 55; y++){ const w = 8 + (y - 12) * 1.3; sg.fillStyle = 'rgba(255,240,180,0.16)'; sg.fillRect(Math.round(80 - w / 2), y, Math.round(w), 1); }
}
function tablePx(t){
  R(34, 55, 96, 4, INK); R(35, 56, 94, 2, '#a8744a');
  R(39, 59, 86, 21, INK); R(40, 59, 84, 21, '#fff6ea');
  for (let x = 42; x < 124; x += 6) R(x, 59, 3, 21, '#f8c8c8');
  const bowl = x => { R(x - 4, 52, 9, 3, INK); R(x - 3, 52, 7, 2, '#e8eef8'); R(x - 3, 51, 7, 1, '#ffffff'); };
  bowl(58); bowl(106);
  R(78, 52, 9, 3, INK); R(79, 52, 7, 2, '#a8643a'); R(79, 51, 7, 1, '#e86a3a');
  R(68, 54, 6, 1, '#fff'); R(69, 53, 4, 1, '#e8433a'); R(92, 54, 6, 1, '#fff'); R(93, 53, 4, 1, '#5fb84a');
  for (let i = 0; i < 3; i++){ const yy = 49 - Math.floor((t * 6 + i * 3) % 8); P(80 + i * 2 + (yy % 2), yy, 'rgba(255,255,255,0.85)'); }
}
function kidRoomPx(dim){
  wallpaper(160, 62, dim ? '#3a3478' : '#4c4496', dim ? '#3f3982' : '#5249a3', dim ? '#4f489a' : '#6a60c0');
  R(0, 60, 160, 3, '#2e2756');
  woodFloor(63, 160, 17, dim ? '#7a5236' : '#a8714a', dim ? '#644228' : '#8f5d3c', dim ? '#86593a' : '#b88058');
}
function checkerPx(a, b){ R(0, 0, 160, 80, a); for (let y = 0; y < 80; y += 8) for (let x = ((y >> 3) % 2) * 8; x < 160; x += 16) R(x, y, 8, 8, b); }

const SCENES = {
  dinner1: {
    bg: '#ffe0b0',
    px(t){
      dinRoomPx(t);
      atFeet(momSprite(storyMom, 'down', 'calm', 0, t < 2.6 && Math.floor(t * 6) % 2 === 1), 106, 61);
      atFeet(kidFrontSprite('calm', Math.floor(t * 3) % 3 === 0, 'down'), 56, 63);
      tablePx(t);
    },
    ui(t){ if (t > 0.4) sBubble('오늘은 게임 금지야~!', 480, 104, 16, '#fff', INK, '#c2306a', 428, 124); },
  },
  dinner2: {
    bg: '#ffe0b0',
    px(t){
      dinRoomPx(t);
      const bob = t < 0.9 ? -Math.round(Math.abs(Math.sin(t * 12)) * 2) : 0;
      atFeet(momSprite(storyMom, t > 0.9 ? 'cheeks' : 'down', t > 0.9 ? 'happy' : 'calm', 0, false), 106, 61 + bob);
      tablePx(t);
      atFeet(kidFrontSprite('calm', t < 2 && Math.floor(t * 6) % 2 === 1, 'cross'), 20, 74);
      once('chime', () => { tone(2093, 0.15, 'sine', 0.05); tone(2637, 0.2, 'sine', 0.05, null, 0.12); });
    },
    ui(t){
      emo('🤞', 30, 252, 26, Math.sin(t * 6) * 0.15);
      sBubble('오늘은 게임 안 할게요!', 175, 158, 16, '#fff', INK, '#2a4aa0', 90, 192);
      if (t > 0.9) sBubble('어머, 착하기도 하지~ ♥', 480, 104, 15, '#fff0f6', INK, '#c2306a', 428, 124);
      if (t > 1.4) outlinedText('(등 뒤로 몰래 손가락 꼬기...)', 260, 300, 13, '#ffffff', INK, 800);
    },
  },
  door: {
    bg: '#4c4496',
    px(t){
      kidRoomPx(false);
      // 침대 & 포스터
      R(6, 46, 42, 13, INK); R(7, 47, 40, 11, '#6fb8ff'); R(7, 47, 40, 2, '#9fd0ff'); R(8, 43, 13, 7, INK); R(9, 44, 11, 5, '#fff');
      R(6, 58, 42, 4, '#7a4e33');
      R(58, 13, 16, 20, INK); R(59, 14, 14, 18, '#ffd23f'); R(60, 15, 12, 10, '#ff5a6e'); R(62, 18, 8, 4, INK); P(63, 19, '#fff'); P(68, 19, '#4fe3c1');
      const o = t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 0.7);
      doorPx(114, 25, 22, 37, o, 62, 80);
      if (t < 1.6){
        const kx = Math.round(lerp(84, 104, Math.min(1, t / 0.5)));
        atFeet(kidBackSprite({ phones: false, seat: false, leg: t < 0.5 ? Math.floor(t * 8) % 2 : 0 }), kx, 77);
      } else atFeet(kidFrontSprite('sly', false, 'down'), 104, 77);
      once('enter', () => { for (let i = 0; i < 2; i++) tone(120, 0.08, 'sine', 0.12, 70, i * 0.25); });
    },
    ui(t){
      if (t > 1.3){ outlinedText('딸깍!', 520, 116 - Math.min(10, (t - 1.3) * 30), 22, '#fff', INK, 900); once('click', () => { tone(1800, 0.03, 'square', 0.08); tone(900, 0.05, 'square', 0.07, null, 0.05); }); }
      if (t >= 1.6) sBubble('후후...', 330, 190, 17, '#fff', INK, '#5a3a9a', 400, 214);
    },
  },
  think: {
    bg: '#3a3478',
    px(t){
      kidRoomPx(true); nightWindow(12, 12, 28, 20, t);
      deskPx(48, 50, 72, t, false, false);
      R(58, 46, 10, 4, INK); R(59, 47, 8, 2, '#5a5a70'); P(60, 47, '#ff5a6e'); P(65, 47, '#4fe3c1');
      atFeet(kidBackSprite({ phones: false, seat: true }), 84 + (Math.floor(t * 1.2) % 2), 74);
      once('hmm', () => { tone(500, 0.3, 'sine', 0.06, 700); tone(700, 0.3, 'sine', 0.05, 500, 0.35); });
    },
    ui(t){
      const a = Math.min(1, t / 0.6); ctx.save(); ctx.globalAlpha = a;
      pxPanel(356, 168, 12, 12, '#fff', INK, 3); pxPanel(376, 140, 18, 18, '#fff', INK, 3);
      ctx.fillStyle = 'rgba(20,10,30,.35)'; ctx.fillRect(403, 72, 228, 52);
      pxPanel(400, 66, 228, 52, '#fff', INK, 3);
      ctx.font = `900 17px ${FONT}`; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('몰래 게임... 해볼까? 🎮', 514, 93);
      ctx.restore();
    },
  },
  play: {
    bg: '#3a3478',
    px(t){
      kidRoomPx(true); nightWindow(12, 12, 28, 20, t);
      const on = t > 0.5;
      const dk = deskPx(48, 50, 72, t, on, false);
      if (on) glowPx(dk.mx + dk.mw / 2, dk.my + dk.mh / 2, 44, 'rgba(120,200,255,0.42)');
      atFeet(kidBackSprite({ phones: t > 0.2, seat: true }), 84 + (on ? (Math.floor(t * 8) % 2 ? 1 : -1) : 0), 74);
      if (on) once('on', () => SFX.start());
    },
    ui(t){
      if (t <= 0.5) return;
      for (let i = 0; i < 3; i++){ const ph = (t * 0.5 + i / 3) % 1; ctx.globalAlpha = 1 - ph; outlinedText(i % 2 ? '♪' : '♫', 250 + i * 34 + Math.sin(ph * 6) * 8, 190 - ph * 90, 20, '#bfffe9', INK); ctx.globalAlpha = 1; }
      outlinedText('히히...', 230, 140, 24, '#ffe066', INK, 900);
    },
  },
  steps: {
    bg: '#3a3478',
    px(t){
      kidRoomPx(true);
      doorPx(76, 22, 26, 40, 0, 62, 80);
      R(76, 61, 26, 1, '#ffe28a');
      for (let y = 63; y < 74; y++){ sg.fillStyle = `rgba(255,226,140,${0.22 * (1 - (y - 63) / 11)})`; sg.fillRect(74 - (y - 63), y, 30 + (y - 63) * 2, 1); }
      if (t > 0.3){ const fx = 80 + Math.floor((t * 0.9 % 1) * 8); R(fx, 61, 5, 1, '#3a2418'); R(fx + 10, 61, 5, 1, '#3a2418'); }
      atFeet(kidBackSprite({ phones: true, seat: true }), 28, 80 - (t > 1.5 && Math.floor(t * 14) % 2 ? 2 : 0));
    },
    ui(t){
      for (let i = 0; i < 3; i++){ const st = 0.3 + i * 0.5; if (t > st){ const k = Math.min(1, (t - st) / 0.2);
        outlinedText('쿵!', 250 + i * 110, 230 - i * 50, (18 + i * 7) * (0.6 + 0.4 * k), '#ffffff', '#5a1020', 900);
        once('step' + i, () => { tone(95, 0.16, 'sine', 0.2 + i * 0.1, 45); noise(0.07, 0.1 + i * 0.05, 'lowpass', 400); }); } }
      if (t > 1.5){
        outlinedText('!!', 112, 196, 34, '#ff5a6e', '#fff', 900);
        ctx.save(); ctx.translate(Math.sin(t * 50) * 2, 0);
        sBubble('공부 안 하고 뭐 하니?!', 480, 84, 19, '#ff5a6e', INK, '#ffffff', 410, 110);
        ctx.restore();
        once('warn', () => SFX.warn());
      }
    },
  },
  rules: {
    bg: '#2a2550',
    px(){ checkerPx('#2a2550', '#322c62'); },
    ui(t){
      outlinedText('정답을 맞히면 작전 발동!', 320, 70, 24, '#ffd23f', '#2b3a8f', 900);
      const cards = [
        { e:'📱', a:'엄마 폰에 전화!', b:'따르릉~ 따르릉~', c:'#7fd8ff', snd:() => ringPhone(0) },
        { e:'👶', a:'동생이 운다!', b:'응애애~!', c:'#ff9cc0', snd:() => babyCry(0) },
        { e:'👨', a:'아빠가 부른다!', b:'여보~ 이리 와 봐~!', c:'#a8b8ff', snd:() => dadCall(0) },
      ];
      cards.forEach((c, i) => {
        const st = 0.2 + i * 0.9; if (t < st) return;
        once('card' + i, c.snd);
        const k = Math.min(1, (t - st) / 0.2), cx = 120 + i * 200, cy = 180 - (1 - k) * 20;
        ctx.save(); ctx.globalAlpha = k;
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(cx - 80, cy - 70, 166, 150);
        pxPanel(cx - 84, cy - 76, 168, 150, '#fff', INK, 4);
        ctx.fillStyle = c.c; ctx.fillRect(cx - 80, cy - 72, 160, 66);
        emo(c.e, cx, cy - 40, 50, t - st < 0.9 ? Math.sin(t * 40) * 0.15 : 0);
        ctx.font = `900 18px ${FONT}`; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.a, cx, cy + 18);
        ctx.font = `800 14px ${FONT}`; ctx.fillStyle = '#7a5a9a'; ctx.fillText(c.b, cx, cy + 46);
        ctx.restore();
      });
      if (t > 2.4){ outlinedText('➜ 엄마가 "어머~" 하고 돌아가요!', 320, 290, 20, '#bfffe9', INK, 900); once('oh', () => voiceOh(0, 1)); }
    },
  },
  final: {
    bg: '#2a2550',
    px(t){
      checkerPx('#2a2550', '#322c62');
      pg.globalAlpha = 0.35 + 0.1 * Math.sin(t * 6); pxEll(42, 34, 26, 22, '#ffd23f'); pg.globalAlpha = 1;
      for (let i = 0; i < 3; i++){ const lost = t > 1.2 + i * 0.4; spr(heartSpr(lost ? '#5d5799' : '#ff5a6e'), 103 + i * 13, 20); }
      if (t > 1.2) [0, 1, 2].forEach(i => { if (t > 1.2 + i * 0.4) once('h' + i, () => tone(300 - i * 50, 0.15, 'square', 0.05, 150)); });
    },
    ui(t){
      emo('🍗', 170, 136, 84, Math.sin(t * 3) * 0.1);
      for (let i = 0; i < 6; i++){ const a = t * 1.5 + i * Math.PI / 3; outlinedText('✦', 170 + Math.cos(a) * 80, 136 + Math.sin(a) * 64, 16, '#fff3a0', '#8a5a00'); }
      outlinedText('황금 문제 = 아빠 치킨 찬스!', 170, 240, 18, '#ffd23f', INK, 900);
      outlinedText('엄마 전원 퇴각!', 170, 270, 16, '#fff', INK, 900);
      once('chicken', () => SFX.chicken());
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(338, 70, 4, 200);
      if (t > 2.4){
        const k = Math.min(1, (t - 2.4) / 0.3);
        emo('🖐️', lerp(400, 470, k), 170, 50, lerp(-0.8, 0.2, k));
        if (k >= 1){ outlinedText('짝!!', 530, 165, 30, '#fff', '#ff4d5e', 900); once('slap', () => SFX.slap()); }
        outlinedText('등짝 스매싱 + 게임기 압수!', 480, 250, 17, '#ff9cc0', INK, 900);
      }
    },
  },
};
function renderStory(dt){
  sceneT += dt; storyMom.t += dt;
  const r = $('#storyStage').getBoundingClientRect();
  const cw = Math.round(r.width * DPR), ch = Math.round(r.height * DPR);
  if (scv.width !== cw || scv.height !== ch){ scv.width = cw; scv.height = ch; }
  const k = Math.min(r.width / 640, r.height / 320);
  const sc = SCENES[STORY()[storyIdx].scene];
  pg = sg; sg.clearRect(0, 0, 160, 80);
  ctx = sctx;
  try {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = sc.bg; ctx.fillRect(0, 0, r.width, r.height);
    sc.px(sceneT);
    ctx.translate((r.width - 640 * k) / 2, (r.height - 320 * k) / 2); ctx.scale(k, k);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(sbuf, 0, 0, 640, 320);
    if (sc.ui) sc.ui(sceneT);
  } finally { ctx = mainCtx; pg = pgGame; }
}
function renderScene(){
  const list = STORY(), sc = list[storyIdx];
  sceneT = 0; sceneFlags = {}; storyMom.t = 0;
  $('#storyCap').textContent = sc.cap;
  const who = $('#storyWho'); who.textContent = sc.who; who.classList.toggle('mom', !!sc.mom);
  $('#storyStep').textContent = `${storyIdx + 1} / ${list.length}`;
  $('#storyDots').innerHTML = list.map((_, i) => `<i class="${i === storyIdx ? 'on' : ''}"></i>`).join('');
  $('#btnNext').textContent = storyIdx === list.length - 1 ? '게임 시작! 🎮' : '다음 ▶';
  storyFull = sc.txt; storyPos = 0; $('#storyTxt').textContent = ''; $('#storyNh').style.visibility = 'hidden';
  clearInterval(storyTimer);
  storyTimer = setInterval(() => {
    storyPos++; $('#storyTxt').textContent = storyFull.slice(0, storyPos);
    if (storyPos % 3 === 0 && storyFull[storyPos - 1] !== ' ') tone(700 + Math.random() * 200, 0.025, 'square', 0.02);
    if (storyPos >= storyFull.length){ clearInterval(storyTimer); $('#storyNh').style.visibility = 'visible'; }
  }, 38);
}
function storyNext(){
  if (mode !== 'story') return;
  if (storyPos < storyFull.length){ clearInterval(storyTimer); storyPos = storyFull.length; $('#storyTxt').textContent = storyFull; $('#storyNh').style.visibility = 'visible'; return; }
  if (storyIdx < STORY().length - 1){ storyIdx++; renderScene(); }
  else storyEnd();
}
function storyEnd(){ if (mode !== 'story') return; clearInterval(storyTimer); startGame(storyLevel); }
$('#btnNext').addEventListener('click', e => { e.currentTarget.blur(); storyNext(); });
$('#btnSkip').addEventListener('click', e => { e.currentTarget.blur(); storyEnd(); });
$('#storyStage').addEventListener('click', storyNext);
$('#storyDialog').addEventListener('click', storyNext);

function trySpawn(d, allowCrowd = false){
  // 문 하나에서 나오므로, 방금 나온 엄마가 문 앞을 벗어난 뒤에 다음 엄마가 나옴
  if (!allowCrowd && S.moms.some(m => m.state === 'walk' && m.p < 0.2)) return false;
  const lanes = [0, 1, 2].filter(l => allowCrowd || !S.moms.some(m => m.lane === l && (m.state === 'walk') && m.p < 0.45));
  if (!lanes.length) return false;
  const feverSlots = Array.from({ length: FEVER_CROWD }, (_, i) => i)
    .filter(i => !S.moms.some(m => m.feverSlot === i));
  if (allowCrowd && S.fever > 0 && !feverSlots.length) return false;
  const feverSlot = allowCrowd && S.fever > 0 ? pick(feverSlots) : null;
  const lane = feverSlot == null ? pick(lanes) : Math.floor(feverSlot / 4);
  let q, tries = 0;
  do { q = genProblem(S.level, d); tries++; } while (tries < 30 && S.moms.some(m => m.state === 'walk' && m.q.ans === q.ans));
  const hasGold = S.moms.some(m => m.golden && m.state === 'walk');
  const golden = !hasGold && S.elapsed > 12 && Math.random() < 0.09;
  S.moms.push({ id: ++S.idc, lane, feverSlot, p: 0, state: 'walk', q, golden, pal: ri(0, MOM_PALS.length - 1), hc: ri(0, HAIR_PALS.length - 1), hair: Math.random() < 0.55 ? 'perm' : 'bun',
    glasses: Math.random() < 0.3, t: 0, st: 0, phase: Math.random() * 6, lastSgn: false, targeted: false, nag: pick(NAGS), say: '', bob: 0 });
  return true;
}

function endFever(d){
  S.gauge = 0;
  const count = ri(1, 3);
  const candidates = S.moms.filter(m => m.state === 'walk');
  const remaining = [];
  while (remaining.length < count && candidates.length){
    remaining.push(candidates.splice(ri(0, candidates.length - 1), 1)[0]);
  }
  S.moms = remaining;
  S.projs = S.projs.filter(pr => remaining.includes(pr.mom));
  S.calls = S.calls.filter(call => !call.mom || remaining.includes(call.mom));
  for (const m of remaining) m.p = Math.min(m.p, 0.82);
  while (S.moms.length < count) trySpawn(d, true);
  S.spawnT = 2;
  S.banner = { text:'FEVER 끝! 다시 집중!', t:0, color:'#b9b3ff' };
}

function update(dt){
  S.elapsed = Math.min(ROUND_TIME, S.elapsed + dt);
  if (S.elapsed >= ROUND_TIME){
    updateHUD();
    bgmStop();
    showResult(true);
    return;
  }
  const L = LV[S.level], d = Math.min(1, S.elapsed / 150);
  if (S.fever > 0){
    S.fever = Math.max(0, S.fever - dt);
    if (S.fever === 0) endFever(d);
  }
  const fever = S.fever > 0;
  if (S.lives > 0){
    S.spawnT -= dt;
    const walking = S.moms.filter(m => m.state === 'walk');
    const maxM = fever ? FEVER_CROWD : Math.min(L.m1, L.m0 + Math.floor(S.elapsed / 25));
    if (walking.length === 0 && S.spawnT > 0.8) S.spawnT = 0.8;
    if (S.spawnT <= 0){
      if (walking.length < maxM && trySpawn(d, fever)) S.spawnT = fever ? 0.28 : lerp(L.i0, L.i1, d) * (0.8 + Math.random() * 0.4);
      else S.spawnT = 0.35;
    }
  }
  const travel = lerp(L.tr0, L.tr1, d);
  let maxP = 0;
  for (const m of S.moms){
    m.t += dt;
    if (m.state === 'walk'){
      if (!m.targeted && S.lives > 0){
        m.p += dt / travel * (S.fever > 0 ? 0.55 : 1) * (m.golden ? 0.9 : 1);
        m.phase += dt * 9;
        const sg = Math.sin(m.phase) > 0;
        if (sg !== m.lastSgn){ m.lastSgn = sg; if (gt - lastStep > 0.09){ lastStep = gt; SFX.step(0.02 + 0.1 * m.p); } }
      }
      maxP = Math.max(maxP, m.p);
      if (m.p >= 1){ m.p = 1; if (!fever) caught(m); }
    } else if (m.state === 'happy'){
      m.st += dt;
      if (m.st > 0.8){ m.p -= dt / 1.8; m.phase += dt * 12; }
      if (Math.random() < dt * 3) addPart({ type:'heart', x: m.sx + (Math.random() - .5) * 30 * U, y: m.sy - 140 * m.ss, vx: (Math.random() - .5) * 30, vy: -50, life: 1.2, size: 16 * U + 8, color: '#ff6fa5' });
      if (m.p <= 0) m.dead = true;
    } else if (m.state === 'scold'){
      m.st += dt; if (m.st > 1.5){ m.state = 'leave'; m.st = 0; }
    } else if (m.state === 'leave'){
      m.p -= dt / 2.4; m.phase += dt * 10; if (m.p <= 0) m.dead = true;
    }
  }
  S.moms = S.moms.filter(m => !m.dead);
  S.maxP = maxP;
  if (maxP > 0.8 && gt - lastBeat > 0.55){ lastBeat = gt; SFX.heart(); }

  for (const pr of S.projs){
    pr.t += dt;
    if (pr.t >= pr.dur){ pr.done = true; hit(pr); }
  }
  S.projs = S.projs.filter(p => !p.done);
  updateFx(dt);
  if (S.overDelay > 0){ S.overDelay -= dt; if (S.overDelay <= 0) startOver(); }
  updateHUD();
}
function updateFx(dt){
  for (const p of S.parts){ p.t = (p.t || 0) + dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt; }
  S.parts = S.parts.filter(p => p.t < p.life);
  for (const c of S.calls) c.t += dt;
  S.calls = S.calls.filter(c => c.t < c.life);
  S.kidThrow = Math.max(0, S.kidThrow - dt); S.kidShock = Math.max(0, S.kidShock - dt);
  S.shake = Math.max(0, S.shake - dt); S.flash = Math.max(0, S.flash - dt); S.goldFlash = Math.max(0, S.goldFlash - dt);
  if (S.banner){ S.banner.t += dt; if (S.banner.t > 1.6) S.banner = null; }
}
function addPart(p){ p.t = 0; S.parts.push(p); }
function popText(text, x, y, color, size, life=1.1){ addPart({ type:'text', text, x, y, vx:0, vy:-40, life, size, color }); }

function caught(m){
  m.state = 'scold'; m.st = 0;
  S.lives = Math.max(0, S.lives - 1);
  S.combo = 0; if (S.fever <= 0) S.gauge = 0;
  S.kidShock = 1.3; S.shake = 0.5; S.flash = 0.5; S.flashColor = '255,50,70';
  if (!S.notes.some(n => n.text === m.q.text)) S.notes.push({ text: m.q.text, ans: m.q.ans });
  SFX.warn();
  popText('헉! 들켰다!!', G.kidX, G.kidY - 150 * U, '#ff4d5e', 26 * U + 10, 1.4);
  const hs = document.querySelectorAll('#lives span'); if (hs[S.lives]) hs[S.lives].classList.add('pop');
  if (S.lives <= 0){ S.overDelay = 1.3; S.input = ''; updateInput(); }
  updateHUD(true);
}

function submit(){
  if (mode !== 'play' || S.lives <= 0) return;
  if (!S.input){ return; }
  const v = parseInt(S.input, 10); S.input = ''; updateInput();
  const cands = S.moms.filter(m => m.state === 'walk' && !m.targeted && m.q.ans === v).sort((a, b) => b.p - a.p);
  if (!cands.length){ wrong(); return; }
  const m = cands[0];
  m.targeted = true;
  const item = m.golden ? GOLD_EVENT : pickEvent();
  // 사건이 먼저 일어나고(전화벨/울음/부르는 소리), 잠시 뒤 엄마가 반응해서 돌아감
  S.projs.push({ mom: m, item, t: 0, dur: 0.6, golden: m.golden });
  S.calls.push({ ev: item, mom: m, t: 0, life: item.k === 'phone' ? 1.1 : 2.0 });
  S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo);
  if (S.fever <= 0){ S.gauge++; if (S.gauge >= GAUGE_MAX) startFever(); }
  SFX[item.k]();
  if (Math.random() < 0.35) popText(pick(['히히, 작전 성공!', '휴~ 살았다', '나이스 타이밍!']), G.kidX, G.kidY - 150 * U, '#bfffe9', 14 * U + 8, 1.0);
  flashInput('ok');
  updateHUD(true);
}
function wrong(){
  SFX.wrong(); S.combo = 0; if (S.fever <= 0) S.gauge = Math.max(0, S.gauge - 2);
  S.kidShock = Math.max(S.kidShock, 0.4);
  S.banner = { text:'❌ 땡! 틀렸어요', t:0, color:'#ff637d' };
  flashInput('bad'); updateHUD(true);
}
function startFever(){
  S.fever = FEVER_TIME; S.gauge = GAUGE_MAX; S.spawnT = 0; SFX.fever();
  S.banner = { text:'🔥 몰래 게임 집중도 MAX! FEVER! 🔥', t:0, color:'#ffcc33' };
}
function scoreFor(m, withCombo){
  const base = 10 + S.level * 5, speed = Math.round((1 - m.p) * 10), cb = withCombo ? Math.min(S.combo, 20) * 2 : 0;
  return (base + speed + cb) * (S.fever > 0 ? 2 : 1);
}
function hit(pr){
  const m = pr.mom;
  if (m.state !== 'walk'){ SFX.pop(); return; }
  if (pr.golden){
    let total = 0, n = 0;
    S.moms.filter(x => x.state === 'walk').forEach(x => {
      const sc = scoreFor(x, x === m); total += sc; n++;
      x.state = 'happy'; x.st = 0; x.targeted = false; x.ev = 'chicken'; x.say = pick(pr.item.says);
      S.defended++;
      popText('+' + sc, x.sx, x.sy - 175 * x.ss, '#ffe066', 22 * U + 8);
      burst(x.sx, x.sy - 120 * x.ss, '#ffd23f', 10);
    });
    S.score += total; S.goldFlash = 0.7; S.shake = 0.25;
    S.banner = { text:`🍗 아빠 치킨 찬스! 엄마 ${n}명 전원 퇴각! 🍗`, t:0, color:'#ffd23f' };
    SFX.golden();
  } else {
    const sc = scoreFor(m, true);
    S.score += sc; S.defended++;
    m.state = 'happy'; m.st = 0; m.targeted = false; m.ev = pr.item.k; m.say = pick(pr.item.says);
    popText(pr.item.e + ' ' + pr.item.n, m.sx, m.sy - 200 * m.ss, '#ffffff', 15 * U + 7);
    popText('+' + sc + (S.combo > 1 ? `  (${S.combo}콤보)` : ''), m.sx, m.sy - 175 * m.ss, S.fever > 0 ? '#ffcc33' : '#7dffd9', 22 * U + 8);
    burst(m.sx, m.sy - 120 * m.ss, '#ff6fa5', 7);
    SFX.pop(); SFX.oh(0.9 + Math.random() * 0.3);
  }
  updateHUD(true);
}
function burst(x, y, color, n){
  for (let i = 0; i < n; i++){
    const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 120;
    addPart({ type: Math.random() < 0.5 ? 'heart' : 'star', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 120, life: 0.9 + Math.random() * 0.5, size: 12 * U + 8, color: Math.random() < 0.5 ? color : '#ffffff' });
  }
}

/* ================== 게임 오버 ================== */
function startOver(){
  mode = 'over'; S.overT = 0; S.overFlags = {}; S.projs = []; bgmStop();
}
function updateOver(dt){
  S.overT += dt; const t = S.overT, f = S.overFlags;
  if (t > 0.7 && !f.slap){ f.slap = 1; SFX.slap(); S.shake = 0.6; S.flash = 0.35; S.flashColor = '255,255,255'; burst(G.kidX - 10 * U, G.kidY - 80 * U, '#ffcc33', 14); }
  if (t > 1.7 && !f.conf){ f.conf = 1; SFX.confiscate(); }
  if (t > 2.0 && !f.go){ f.go = 1; SFX.gameover(); }
  updateFx(dt);
  if (t > 3.8) showResult();
}
function showResult(cleared = false){
  const passed = S.score >= PASS_SCORE;
  const hasNextLevel = S.level + 1 < LV.length;
  $('#resultTitle').textContent = passed
    ? (hasNextLevel ? '🎉 단계 통과!' : '🏆 마지막 단계 통과!')
    : '아쉬워요! 한 번 더 도전해요';
  $('#btnNextLevel').hidden = !passed || !hasNextLevel;
  mode = 'result';
  const key = 'sneak_best_' + S.level, prev = +store.getItem(key) || 0, isNew = S.score > prev;
  if (isNew) store.setItem(key, S.score);
  $('#rScore').textContent = S.score.toLocaleString();
  $('#rBest').innerHTML = Math.max(prev, S.score).toLocaleString() + (isNew && S.score > 0 ? '<span class="newrec">NEW!</span>' : '');
  $('#rDef').textContent = S.defended + '회';
  $('#rTime').textContent = fmtTime(S.elapsed);
  $('#rCombo').textContent = S.maxCombo;
  const scoreMessage = passed ? '통과 점수를 달성했어요!' : `${(PASS_SCORE - S.score).toLocaleString()}점이 더 필요해요.`;
  const roundMessage = cleared ? '1분 동안 버텼어요.' : '엄마에게 들켰어요.';
  $('#resultMsg').textContent = `${LV[S.level].name} · 통과 기준 ${PASS_SCORE.toLocaleString()}점 · ${roundMessage} ${scoreMessage}`;
  const nb = $('#notes'); nb.innerHTML = '';
  if (!S.notes.length) nb.innerHTML = '<div class="empty-note">🎉 들킨 문제가 없어요! 완벽한 방어!</div>';
  S.notes.forEach(n => { const d = document.createElement('div'); d.className = 'note'; d.innerHTML = `<span class="c">들킨 문제</span>${n.text} = <span class="a">${n.ans}</span>`; nb.appendChild(d); });
  $('#resultScreen').classList.remove('hidden');
}

/* ================== 그리기 ================== */
// 화면 좌표용 도트 스타일 패널 (모서리가 깎인 상자)
function pxPanel(x, y, w, h, fill, border, b = 3){
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.fillStyle = border; ctx.fillRect(x + b, y, w - 2 * b, h); ctx.fillRect(x, y + b, w, h - 2 * b);
  ctx.fillStyle = fill; ctx.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
}
function pxTail(tx, by, hx, hy, fill, border, b = 3){
  ctx.beginPath(); ctx.moveTo(tx - 8, by - b); ctx.lineTo(hx, hy); ctx.lineTo(tx + 8, by - b); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = b; ctx.lineJoin = 'miter'; ctx.strokeStyle = border;
  ctx.beginPath(); ctx.moveTo(tx - 8, by); ctx.lineTo(hx, hy); ctx.lineTo(tx + 8, by); ctx.stroke();
}

function drawRoomPx(){
  const { a, depth, Bx: x, By: y, door } = L;
  const ink = '#2b1d2e', wall = '#6e5155';
  const doorY = fpt(0, door.t0)[1], doorEnd = fpt(0, door.t1)[1];
  const opening = doorEnd - doorY;

  R(0, 0, BW, BH, '#dce8f6');
  R(x - 3, y - 3, a + 6, depth + 6, wall);
  R(x, y, a, depth, '#ecd8b6');
  for (let row = 0; row < depth; row += 6){
    R(x, y + row, a, 1, '#d8bf98');
    for (let col = (row % 12) * 2; col < a; col += 24){
      R(x + col, y + row, 1, Math.min(6, depth - row), '#d8bf98');
    }
  }

  // 창문과 방문
  R(x + a * 0.28, y - 3, a * 0.25, 4, '#87c8eb');
  R(x + a * 0.40, y - 3, 1, 4, wall);
  R(x - 7, doorY, 7, opening, '#e2ba82');
  if (doorOpen > 0.01){
    R(x, doorY, a * 0.24 * doorOpen, opening, 'rgba(255,232,150,0.65)');
  }
  pg.beginPath();
  pg.moveTo(x, doorEnd);
  const angle = doorOpen * Math.PI / 2;
  pg.lineTo(x + Math.sin(angle) * opening, doorEnd - Math.cos(angle) * opening);
  pg.lineWidth = 2;
  pg.strokeStyle = '#91603e';
  pg.stroke();

  // 침대, 베개와 이불
  const bedX = x + a * 0.05, bedY = y + depth * 0.10;
  const bedW = Math.min(a * 0.17, depth * 0.24), bedH = depth * 0.45;
  R(bedX - 1, bedY - 1, bedW + 2, bedH + 2, '#9b717c');
  R(bedX, bedY, bedW, bedH, '#f5dfd9');
  R(bedX + bedW * 0.22, bedY + bedH * 0.10, bedW * 0.56, bedH * 0.16, '#fffaf0');
  R(bedX, bedY + bedH * 0.44, bedW, bedH * 0.56, '#c99ab2');
  R(bedX, bedY + bedH * 0.44, bedW, 2, '#e7bbcf');

  // 책상과 게임 화면
  const deskX = x + a * 0.64, deskY = y + 2;
  const deskW = a * 0.29, deskH = Math.max(6, depth * 0.20);
  R(deskX - 1, deskY - 1, deskW + 2, deskH + 2, '#91603e');
  R(deskX, deskY, deskW, deskH, '#dcb48c');
  const screenW = Math.max(6, Math.round(deskW * 0.60));
  const screenH = Math.max(5, Math.round(deskH * 0.65));
  const screenX = Math.round(deskX + (deskW - screenW) / 2);
  const screenY = deskY + 1;
  R(screenX, screenY, screenW, screenH, ink);
  miniGamePx(screenX + 1, screenY + 1, screenW - 2, screenH - 2, gt, S && S.fever > 0);
  pxEll(deskX + deskW * 0.88, deskY + deskH * 0.65, 2, 2, '#ffd23f');

  const rugX = x + a * 0.14, rugY = y + depth * 0.57;
  const rugW = a * 0.26, rugH = depth * 0.25;
  R(rugX, rugY, rugW, rugH, '#d9b994');
  for (let row = 3; row < rugH; row += 4) R(rugX, rugY + row, rugW, 1, '#c49e74');
  for (let col = 3; col < rugW; col += 4) R(rugX + col, rugY, 1, rugH, '#c49e74');

  // 화분
  const plantX = x + a * 0.92, plantY = y + depth * 0.57;
  const pot = Math.max(3, Math.min(7, depth * 0.065, a * 0.045));
  pxEll(plantX, plantY, pot, pot, '#af7558');
  pxEll(plantX, plantY, pot * 0.75, pot * 0.75, '#52644e');
  pxEll(plantX - pot * 0.45, plantY - 1, pot * 0.60, pot * 0.35, '#7db873');
  pxEll(plantX + pot * 0.40, plantY + 1, pot * 0.55, pot * 0.30, '#a6ce83');

  const danger = S && S.maxP > 0.75 && Math.floor(gt * 8) % 2 === 0;
  const lineX = 0.63 * a;
  const p0 = fpt(lineX, 0.13 * a), p1 = fpt(lineX, 0.70 * a);
  pg.save();
  pg.setLineDash([3, 3]);
  pg.lineDashOffset = -gt * 14;
  pg.strokeStyle = danger ? '#ffd23f' : '#ff5a6e';
  pg.lineWidth = 1.5;
  pg.beginPath();
  pg.moveTo(...p0);
  pg.lineTo(...p1);
  pg.stroke();
  pg.restore();
  L.dangerLbl = p1;
}

function drawKidPx(){
  const shock = S ? (mode === 'over' ? 1 : S.kidShock) : 0;
  const sp = kidBackSprite({ phones: true, seat: true });
  let jx = 0, jy = 0;
  if (shock > 0) jy = (Math.floor(gt * 14) % 2) ? -2 : 0;
  else if (S && S.fever > 0) jx = (Math.floor(gt * 8) % 2) ? 1 : -1;
  else jy = (Math.floor(gt * 1.5) % 2) ? 0 : -1 * (Math.floor(gt * 3) % 2);
  pxEll(L.kidX - 1, L.kidY, 9, 2, 'rgba(20,10,30,0.3)');
  spr(sp, L.kidX - 10 + jx, L.kidY - sp.height + 1 + jy);
}

function drawMomPx(m){
  const [x, y] = momPos(m);
  const leaving = m.state === 'leave' || (m.state === 'happy' && m.st > 0.8);
  const walking = (m.state === 'walk' && !m.targeted && (!S || S.lives > 0)) || leaving;
  const leg = walking ? WALK_SEQ[Math.floor(m.phase / (Math.PI / 2)) % 4] : 0;
  const a = Math.floor(m.t * 6) % 2 === 1;
  let pose = 'down', fc = 'calm';
  if (m.state === 'walk'){ if (m.targeted){ pose = 'down'; fc = 'oh'; } else { pose = 'angry'; fc = 'angry'; } }
  else if (m.state === 'happy'){ fc = 'happy'; pose = m.ev === 'phone' ? 'phone' : m.ev ? 'wave' : 'cheeks'; }
  else if (m.state === 'scold'){ pose = 'hips'; fc = 'scold'; }
  else if (m.state === 'leave'){ pose = 'down'; fc = 'pout'; }
  const sp = momSprite(m, pose, fc, leg, a);
  let bob = walking && leg !== 0 ? -1 : 0;
  if (m.state === 'happy' && m.st <= 0.8) bob = -Math.round(Math.abs(Math.sin(m.st * 12)) * 3);
  if (m.state === 'scold') bob = (Math.floor(m.st * 16) % 2) ? -1 : 0;
  let alpha = Math.min(1, m.t / 0.35);
  if (m.state !== 'walk' && m.p < 0.07) alpha = Math.min(alpha, Math.max(0, m.p / 0.07));
  pg.globalAlpha = alpha;
  pxEll(x, y, 8, 2, 'rgba(20,10,30,0.28)');
  if (m.golden && m.state === 'walk'){
    pg.globalAlpha = alpha * (0.3 + 0.15 * Math.sin(gt * 8)); pxEll(x, y - 14, 15, 17, '#ffd23f'); pg.globalAlpha = alpha;
    const pts = [[-13, -27], [12, -23], [-11, -6], [13, -9]], k = Math.floor(gt * 6) % 4;
    spr(starSpr('#fff3a0'), x + pts[k][0] - 3, y + pts[k][1] - 3);
  }
  spr(sp, x - sp.width / 2, y - sp.height + 1 + bob, leaving);
  pg.globalAlpha = 1;
  m.sx = x * PX; m.sy = y * PX; m.ss = sp.height * PX / 150; m.bob = -bob * PX;
}

let placedBubbles = [];
function drawBubble(m){
  if (m.sx === undefined) return;
  let alpha = Math.min(1, m.t / 0.35);
  if (m.state !== 'walk' && m.p < 0.15) alpha = Math.max(0, m.p / 0.15);
  if (m.state === 'happy' && m.st > 2.2) alpha *= Math.max(0, 1 - (m.st - 2.2) / 0.6);
  if (alpha <= 0.01) return;
  const s = m.ss, hx = m.sx, hy = m.sy - 150 * s - m.bob;
  let text, fs, style = 'normal';
  if (m.state === 'walk'){ text = m.targeted ? `${m.q.text} = ${m.q.ans}` : `${m.q.text} = ?`; fs = FS; style = m.targeted ? 'ok' : m.golden ? 'gold' : 'normal'; }
  else if (m.state === 'happy'){ text = m.say + ' ♥'; fs = FS * 0.58; style = 'happy'; }
  else if (m.state === 'scold'){ text = '게임 그만하고 자라!!'; fs = FS * 0.75; style = 'scold'; }
  else { text = '다음엔 압수야!'; fs = FS * 0.52; style = 'leave'; alpha *= 0.85; }
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = `900 ${fs}px ${FONT}`;
  const tw = ctx.measureText(text).width, padX = fs * 0.6, padY = fs * 0.42;
  const bw = tw + padX * 2, bh = fs + padY * 2, b = Math.max(3, Math.round(fs / 9));
  const bx = clamp(hx - bw / 2, 4, W - bw - 4);
  let by = Math.max(4, hy - bh - 12);
  // 다른 말풍선과 겹치면 위로 밀어 올림
  for (let guard = 0; guard < 6; guard++){
    const hit = placedBubbles.find(r => bx < r.x + r.w + 4 && bx + bw + 4 > r.x && by < r.y + r.h + 4 && by + bh + 4 > r.y);
    if (!hit) break;
    by = hit.y - bh - 6;
  }
  if (by < 4) by = 4;
  placedBubbles.push({ x: bx, y: by, w: bw, h: bh });
  const tx = clamp(hx, bx + 16, bx + bw - 16);
  const ink = '#2b1d2e';
  let fill = '#ffffff', border = ink, tcol = ink;
  if (style === 'normal' && m.p > 0.72) fill = (Math.floor(gt * 6) % 2) ? '#ffe3e8' : '#ffffff';
  if (style === 'gold'){ fill = (Math.floor(gt * 5) % 2) ? '#fff3b0' : '#ffe680'; border = '#8a5a00'; tcol = '#6a3e00'; }
  if (style === 'ok'){ fill = '#e6fff5'; border = '#1d7a5c'; tcol = '#156a4e'; }
  if (style === 'happy'){ fill = '#fff0f6'; border = '#b8326a'; tcol = '#c2306a'; }
  if (style === 'scold'){ fill = '#ff5a6e'; border = ink; tcol = '#ffffff'; }
  if (style === 'leave'){ fill = '#ece7f8'; border = '#5a5380'; tcol = '#5a5380'; }
  ctx.fillStyle = 'rgba(20,10,30,.35)'; ctx.fillRect(Math.round(bx + b), Math.round(by + b + 3), Math.round(bw - b), Math.round(bh));
  pxPanel(bx, by, bw, bh, fill, border, b);
  pxTail(tx, by + bh, hx, hy - 2, fill, border, b);
  if (style === 'normal' || style === 'gold'){ ctx.fillStyle = style === 'gold' ? 'rgba(255,255,255,.6)' : '#dfe6ff'; ctx.fillRect(Math.round(bx + b * 2), Math.round(by + bh - b * 2), Math.round(bw - b * 4), b); }
  ctx.fillStyle = tcol; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, bx + bw / 2, by + bh / 2 + 1);
  if (style === 'gold'){
    outlinedText('🍗 황금 문제: 치킨 찬스!', bx + bw / 2, by - fs * 0.38, fs * 0.45, '#ffe066', '#5a3400', 900);
  } else if (m.state === 'walk' && !m.targeted && m.t < 2){
    ctx.globalAlpha = alpha * Math.min(1, (2 - m.t) / 0.4);
    outlinedText(m.nag, clamp(bx + bw / 2, 70, W - 70) + Math.sin(gt * 40) * 1.5, by - fs * 0.42, fs * 0.5, '#ffdf6b', '#3a1020', 900);
  }
  ctx.restore();
}

// 소리 퍼지는 물결 표시
function soundWaves(x, y, r0, t, color, dir = 1){
  for (let i = 0; i < 3; i++){
    const ph = (t * 3 + i / 3) % 1;
    ctx.beginPath(); ctx.arc(x, y, r0 + ph * r0 * 1.6, dir > 0 ? -0.7 : Math.PI - 0.7, dir > 0 ? 0.7 : Math.PI + 0.7);
    ctx.lineWidth = 3; ctx.strokeStyle = color.replace('A', (1 - ph).toFixed(2)); ctx.stroke();
  }
}
// 엄마 시선 돌리기 사건 (전화/동생/아빠/치킨)
function drawCalls(){
  let doorIdx = 0;
  for (const c of S.calls){
    const a = Math.min(1, c.t / 0.12) * Math.min(1, (c.life - c.t) / 0.3);
    if (a <= 0) continue;
    ctx.save(); ctx.globalAlpha = a;
    if (c.ev.k === 'phone'){
      const m = c.mom; if (m.sx === undefined){ ctx.restore(); continue; }
      const px = m.sx + 12 * m.ss, py = m.sy - (c.t < 0.6 ? 70 : 128) * m.ss, sz = Math.max(18, 26 * m.ss * 1.6);
      if (c.t < 0.6){
        ctx.save(); ctx.translate(px + Math.sin(c.t * 80) * 2.5, py); ctx.rotate(Math.sin(c.t * 70) * 0.25);
        ctx.font = `${sz}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('📱', 0, 0); ctx.restore();
        soundWaves(px, py, sz * 0.5, c.t, 'rgba(127,216,255,A)', 1); soundWaves(px, py, sz * 0.5, c.t, 'rgba(127,216,255,A)', -1);
      }
      outlinedText('📞 ' + c.ev.call, clamp(m.sx, 80, W - 80) + Math.sin(c.t * 50) * 1.5, Math.max(FS, m.sy - 150 * m.ss - FS * 2.7 - 10), FS * 0.62, '#7fd8ff', '#0f2a40');
    } else {
      const gold = c.ev.k === 'chicken';
      const fs = FS * (gold ? 0.8 : 0.62);
      ctx.font = `900 ${fs}px ${FONT}`;
      const text = c.ev.call, tw = ctx.measureText(text).width;
      const isz = fs * 1.4, bw = tw + isz + fs * 1.6, bh = Math.max(isz, fs) + fs * 0.8, b = 3;
      const bx = Math.min(W - bw - 6, G.doorX + G.doorW * 0.6), by = Math.max(6, G.floorY - G.doorH + 6) + doorIdx * (bh + 8);
      ctx.translate(Math.sin(c.t * 45) * (c.t < 0.8 ? 2.5 : 0.8), 0);
      const fill = gold ? '#fff3b0' : c.ev.k === 'baby' ? '#fff0f6' : '#eaf1ff';
      ctx.fillStyle = 'rgba(20,10,30,.35)'; ctx.fillRect(Math.round(bx + 3), Math.round(by + 6), Math.round(bw - 3), Math.round(bh));
      pxPanel(bx, by, bw, bh, fill, '#2b1d2e', b);
      ctx.font = `${isz}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(c.ev.e, bx + fs * 0.55 + isz / 2, by + bh / 2 + 1);
      ctx.font = `900 ${fs}px ${FONT}`; ctx.textAlign = 'left';
      ctx.fillStyle = gold ? '#7a4300' : c.ev.k === 'baby' ? '#c2306a' : '#2a4aa0';
      ctx.fillText(text, bx + fs * 1.0 + isz, by + bh / 2 + 1);
      soundWaves(bx + bw + 4, by + bh / 2, fs * 0.6, c.t, gold ? 'rgba(255,210,60,A)' : 'rgba(255,255,255,A)', 1);
      doorIdx++;
    }
    ctx.restore();
  }
}
function drawParts(){
  ctx.imageSmoothingEnabled = false;
  for (const p of S.parts){
    const a = Math.max(0, 1 - p.t / p.life);
    ctx.save(); ctx.globalAlpha = a;
    if (p.type === 'text') outlinedText(p.text, p.x, p.y, p.size, p.color);
    else {
      const col = p.color === '#ffffff' ? '#ffffff' : p.type === 'heart' ? '#ff6fa5' : (p.color === '#ff6fa5' ? '#ff9cc0' : '#ffd23f');
      const sp = p.type === 'heart' ? heartSpr(col) : starSpr(col), sc = Math.max(2, PX - 1);
      ctx.drawImage(sp, Math.round(p.x - sp.width * sc / 2), Math.round(p.y - sp.height * sc / 2), sp.width * sc, sp.height * sc);
    }
    ctx.restore();
  }
}
function drawOverAnim(){
  const t = S.overT, kx = G.kidX, ky = G.kidY - 15 * PX;
  ctx.fillStyle = `rgba(10,5,25,${Math.min(0.55, t * 0.9)})`; ctx.fillRect(0, 0, W, H);
  if (t < 1.5){
    const k = t < 0.7 ? Math.pow(t / 0.7, 2) : 1;
    const hx = lerp(kx - 220 * U, kx - 30 * U, k), hy = lerp(ky - 120 * U, ky, k);
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(lerp(-1.1, 0.25, k) + (t > 0.7 ? Math.sin(t * 40) * 0.05 : 0));
    ctx.font = `${130 * U + 40}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🖐️', 0, 0);
    ctx.restore();
  }
  if (t > 0.7){
    const k = Math.min(1, (t - 0.7) / 0.15), sc = 1 + (1 - k) * 1.2;
    ctx.save(); ctx.translate(kx - 10 * U, ky - 30 * U); ctx.scale(sc, sc);
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 10; i++){ const ang = i / 10 * Math.PI * 2; ctx.save(); ctx.rotate(ang); ctx.fillRect(40 * U, -3, 40 * U, 6); ctx.restore(); }
    outlinedText('짝!!', 0, 0, 60 * U + 20, '#fff', '#ff4d5e', 900);
    ctx.restore();
  }
  if (t > 1.0){
    const k = Math.min(1, (t - 1.0) / 0.3);
    outlinedText('💥 등짝 스매싱! 💥', W / 2, H * 0.2 - (1 - k) * 40, (44 * U + 14) * (0.7 + 0.3 * k), '#ffd23f', '#2b3a8f', 900);
  }
  if (t > 1.7){
    const k = Math.min(1, (t - 1.7) / 1.0);
    const gx = lerp(kx + 30 * U, G.doorX, k), gy = lerp(ky, G.floorY - G.doorH * 0.5, k) - Math.sin(Math.PI * k) * 120 * U;
    ctx.save(); ctx.translate(gx, gy); ctx.rotate(k * 8); ctx.font = `${50 * U + 20}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 1 - Math.max(0, k - 0.85) / 0.15; ctx.fillText('🎮', 0, 0); ctx.restore();
    outlinedText('게임기 압수!!', W / 2, H * 0.2 + 54 * U + 20, 32 * U + 12, '#ff7fae', '#2b1d2e', 900);
  }
}

function render(dt){
  const target = S && (S.moms.some(m => m.p < 0.14) || S.calls.some(c => c.ev.k !== 'phone')) ? 1 : 0;
  doorOpen += (target - doorOpen) * Math.min(1, dt * 8);
  // 1) 도트 장면을 작은 버퍼에 그림
  pg = pgGame;
  pg.clearRect(0, 0, BW, BH);
  drawRoomPx();
  const moms = S ? S.moms : [];
  const ents = moms.map(m => ({ y: momPos(m)[1] + m.lane * 0.01, f: () => drawMomPx(m) }));
  ents.push({ y: L.kidY + 0.5, f: drawKidPx });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.f());
  // 2) 정수배로 확대해서 화면에
  ctx = mainCtx;
  ctx.save();
  if (S && S.shake > 0){ const a = S.shake * 14 * U + 2; ctx.translate(Math.round((Math.random() - .5) * a), Math.round((Math.random() - .5) * a)); }
  ctx.fillStyle = '#000'; ctx.fillRect(-20, -20, W + 40, H + 40);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pbuf, 0, 0, BW * PX, BH * PX);
  // 3) 글자/말풍선은 선명하게 원래 해상도로
  const lbl = Math.max(11, 13 * U + 2);
  outlinedText('🚪 안방', Math.max(lbl * 2, G.doorX + lbl), Math.min(H - lbl, G.floorY + 0.12 * L.depth * PX), lbl, '#ffe9a8', '#2b1d2e', 900);
  if (L.dangerLbl) outlinedText('⚠ 위험선', L.dangerLbl[0] * PX, (L.dangerLbl[1] + 5) * PX, lbl, '#ff8090', '#2b1d2e', 900);
  if (S){
    S.moms.forEach(m => { if (m.targeted && m.state === 'walk' && m.sx !== undefined) outlinedText('?!', m.sx + 10 * PX, m.sy - 150 * m.ss - 6, 16 + PX * 2, '#ffe066', '#2b1d2e'); });
    drawCalls();
    placedBubbles = [];
    moms.filter(m => m.sy !== undefined).sort((a, b) => b.sy - a.sy).forEach(drawBubble);
    drawParts();
    if (S.maxP > 0.7 && mode === 'play'){
      const a = (S.maxP - 0.7) / 0.3 * (0.35 + 0.15 * Math.sin(gt * 12));
      const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      vg.addColorStop(0, 'rgba(255,0,40,0)'); vg.addColorStop(1, `rgba(255,0,40,${a})`); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    }
    if (S.fever > 0){
      const hue = (gt * 300) % 360, b = Math.max(4, PX * 2);
      ctx.fillStyle = `hsl(${hue},100%,62%)`; ctx.fillRect(0, 0, W, b); ctx.fillRect(0, H - b, W, b); ctx.fillRect(0, 0, b, H); ctx.fillRect(W - b, 0, b, H);
      outlinedText(`🔥 FEVER x2  ${S.fever.toFixed(1)}s`, W / 2, 22 * U + 14, 20 * U + 8, `hsl(${hue},100%,72%)`);
    }
    if (S.flash > 0){ ctx.fillStyle = `rgba(${S.flashColor},${S.flash * 0.6})`; ctx.fillRect(0, 0, W, H); }
    if (S.goldFlash > 0){ ctx.fillStyle = `rgba(255,220,80,${S.goldFlash * 0.5})`; ctx.fillRect(0, 0, W, H); }
    if (S.banner){ const bn = S.banner, k = Math.min(1, bn.t / 0.2), a = bn.t > 1.2 ? 1 - (bn.t - 1.2) / 0.4 : 1;
      ctx.save(); ctx.globalAlpha = Math.max(0, a); outlinedText(bn.text, W / 2, H * 0.32, (26 * U + 10) * (0.6 + 0.4 * k), bn.color, '#2b1d2e'); ctx.restore(); }
    if (mode === 'over') drawOverAnim();
  }
  ctx.restore();
}
/* ================== HUD / 입력 ================== */
let hudCache = {};
const fmtTime = s => { s = Math.floor(s); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function updateHUD(force){
  if (!S) return;
  if (force || hudCache.lives !== S.lives){
    hudCache.lives = S.lives;
    const el = $('#lives'); const old = el.querySelectorAll('span');
    if (old.length !== 3 || force === 'reset'){ el.innerHTML = '<span>❤️</span><span>❤️</span><span>❤️</span>'; }
    el.querySelectorAll('span').forEach((sp, i) => sp.classList.toggle('lost', i >= S.lives));
  }
  if (force || hudCache.score !== S.score){ hudCache.score = S.score; $('#score').textContent = S.score.toLocaleString(); }
  const fev = S.fever > 0;
  const gp = fev ? S.fever / FEVER_TIME * 100 : S.gauge / GAUGE_MAX * 100;
  const gpr = Math.round(gp);
  if (force || hudCache.gp !== gpr || hudCache.fev !== fev){
    hudCache.gp = gpr; hudCache.fev = fev;
    $('#gaugeFill').style.width = gp + '%';
    $('#gauge').classList.toggle('fever', fev);
    $('#gaugeLbl').textContent = fev ? '🔥 FEVER! 점수 2배 · 하트 보호' : '🎮 몰래 게임 집중도';
  }
  if (force || hudCache.combo !== S.combo){ hudCache.combo = S.combo; $('#comboTxt').textContent = S.combo > 0 ? `콤보 x${S.combo}` : ''; }
  const tt = fmtTime(Math.ceil(ROUND_TIME - S.elapsed)); if (hudCache.time !== tt){ hudCache.time = tt; $('#timeTxt').textContent = tt; }
  if (force){ $('#levelTag').textContent = LV[S.level].name; }
}
function updateInput(){
  const el = $('#inputText');
  if (S && S.input){ el.textContent = S.input; el.classList.remove('empty'); }
  else { el.textContent = window.innerWidth < 720 ? '정답 입력!' : '정답 입력 후 Enter!'; el.classList.add('empty'); }
}
let flashTO = null;
function flashInput(cls){
  const b = $('#inputBox'); b.classList.remove('ok', 'bad'); void b.offsetWidth; b.classList.add(cls);
  clearTimeout(flashTO); flashTO = setTimeout(() => b.classList.remove('ok', 'bad'), 380);
}
function typeDigit(d){
  if (mode !== 'play' || S.lives <= 0) return;
  if (S.input.length >= 4) return;
  if (S.input === '0') S.input = '';
  S.input += d; SFX.key(); updateInput();
}
function backspace(){ if (mode !== 'play' || !S.input) return; S.input = S.input.slice(0, -1); SFX.back(); updateInput(); }

function pauseGame(){ if (mode !== 'play') return; mode = 'pause'; bgmStop(); $('#pauseScreen').classList.remove('hidden'); }
function resumeGame(){ if (mode !== 'pause') return; initAudio(); $('#pauseScreen').classList.add('hidden'); mode = 'play'; bgmStart(); }
function goHome(){ bgmStop(); mode = 'start'; S = null; hideAll(); buildLevels(); $('#startScreen').classList.remove('hidden'); resetHUD(); }
function resetHUD(){ $('#lives').innerHTML = '<span>❤️</span><span>❤️</span><span>❤️</span>'; $('#score').textContent = '0'; $('#gaugeFill').style.width = '0'; $('#comboTxt').textContent = ''; $('#timeTxt').textContent = fmtTime(ROUND_TIME); hudCache = {}; updateInput(); }

// 키패드
const KEYS = ['1','2','3','4','5','6','7','8','9','0','⌫','발사🚀'];
const kp = $('#keypad');
KEYS.forEach(k => {
  const b = document.createElement('button'); b.className = 'key' + (k === '⌫' ? ' back' : k.startsWith('발사') ? ' fire' : ''); b.textContent = k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); initAudio();
    if (k === '⌫') backspace(); else if (k.startsWith('발사')) submit(); else typeDigit(k); });
  kp.appendChild(b);
});
function pressKeyVisual(label){ const b = [...kp.children].find(x => x.textContent === label); if (b){ b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 90); } }

window.addEventListener('keydown', e => {
  if (mode === 'play'){
    if (/^[0-9]$/.test(e.key)){ typeDigit(e.key); pressKeyVisual(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace'){ backspace(); pressKeyVisual('⌫'); e.preventDefault(); }
    else if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space'){ submit(); pressKeyVisual('발사🚀'); e.preventDefault(); }
    else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P'){ pauseGame(); e.preventDefault(); }
  } else if (mode === 'pause'){
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' '){ resumeGame(); e.preventDefault(); }
  } else if (mode === 'story'){
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight'){ storyNext(); e.preventDefault(); }
    else if (e.key === 'Escape' || e.key === 's' || e.key === 'S'){ storyEnd(); e.preventDefault(); }
  } else if (mode === 'welcome'){
    if (e.key === 'Enter' && !e.target.closest('button')){ goHome(); e.preventDefault(); }
  } else if (mode === 'start'){
    if (/^[1-6]$/.test(e.key)){ selectLevel(+e.key - 1); e.preventDefault(); }
  } else if (mode === 'result'){
    if (e.key === 'Enter' || e.key === ' '){ startGame(selLevel); e.preventDefault(); }
    if (e.key === 'Escape'){ goHome(); }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

$('#btnPause').addEventListener('click', e => { e.currentTarget.blur(); if (mode === 'play') pauseGame(); else if (mode === 'pause') resumeGame(); });
$('#btnSound').addEventListener('click', e => { e.currentTarget.blur(); initAudio(); setMuted(!muted); });
$('#btnResume').addEventListener('click', resumeGame);
$('#btnQuit').addEventListener('click', goHome);
$('#btnRetry').addEventListener('click', e => { e.currentTarget.blur(); startGame(selLevel); });
$('#btnHome').addEventListener('click', goHome);
$('#btnNextLevel').addEventListener('click', e => {
  if (mode !== 'result' || S.score < PASS_SCORE || S.level + 1 >= LV.length) return;
  e.currentTarget.blur();
  selectLevel(S.level + 1);
});
$('#btnStartGame').addEventListener('click', goHome);
$('#btnWelcomeBack').addEventListener('click', () => {
  mode = 'welcome';
  hideAll();
  $('#welcomeScreen').classList.remove('hidden');
  $('#btnStartGame').focus();
});

function buildLevels(){
  const box = $('#levels'); box.innerHTML = '';
  LV.forEach((l, i) => {
    const best = +store.getItem('sneak_best_' + i) || 0;
    const b = document.createElement('button'); b.className = 'lvbtn'; b.style.setProperty('--lvc', l.c);
    b.innerHTML = `<span class="n">${l.name} · 키 ${i + 1}</span><span class="b">🏆 ${best.toLocaleString()}</span><span class="t">${l.title}</span><span class="d">${l.desc}</span><span class="e">${l.ex}</span>`;
    b.addEventListener('click', () => { b.blur(); selectLevel(i); });
    box.appendChild(b);
  });
  document.querySelectorAll('#childToggle button').forEach(bt => bt.classList.toggle('on', bt.dataset.c === child));
}
document.querySelectorAll('#childToggle button').forEach(bt => bt.addEventListener('click', () => {
  child = bt.dataset.c; store.setItem('sneak_child', child); initAudio(); SFX.pop(); buildLevels();
}));

/* ================== 루프 ================== */
let last = performance.now();
function loop(now){
  const dt = Math.min(0.05, (now - last) / 1000); last = now; gt += dt;
  if (mode === 'play') update(dt);
  else if (mode === 'over') updateOver(dt);
  if (mode === 'story') renderStory(dt); else render(dt);
  requestAnimationFrame(loop);
}
setMuted(muted);
const openingToggle = $('#openingToggle');
function updateOpeningToggle(){
  openingToggle.textContent = openingEnabled ? '🎬 오프닝 켜짐' : '🎬 오프닝 꺼짐';
  openingToggle.setAttribute('aria-pressed', String(openingEnabled));
  openingToggle.classList.toggle('on', openingEnabled);
}
openingToggle.addEventListener('click', () => {
  openingEnabled = !openingEnabled;
  store.setItem('sneak_opening', openingEnabled ? 'on' : 'off');
  updateOpeningToggle();
});
updateOpeningToggle();
resize(); buildLevels(); resetHUD();
requestAnimationFrame(loop);
// 디버그/테스트용 훅
window.__sneak = { get S(){ return S; }, get mode(){ return mode; }, startGame, submit, typeDigit, genProblem, showStory,
  tick(sec){ for (let k = 0; k < sec / 0.05; k++){ gt += 0.05; if (mode === 'play') update(0.05); else if (mode === 'over') updateOver(0.05); } render(0.05); },
  storyFrame(i, t){ storyIdx = i; renderScene(); sceneT = t; storyMom.t = t; renderStory(0); } };
})();
