// «Բռնիր նոտաները»՝ 30 վայրկյանանոց խաղ canvas-ի վրա
const W = 360;
const H = 420;
const SECONDS = 30;
const ITEMS = [
  { icon: '🎵', points: 1, weight: 6 },
  { icon: '⭐', points: 3, weight: 1.5 },
  { icon: '💣', points: -2, weight: 2.5 },
];
const TUNE = [262, 294, 330, 392, 440, 523, 587, 659]; // պենտատոնիկա. ցանկացած հերթականությամբ լավ է հնչում
const BEST = 'aiqez-best';

const pickItem = () => {
  let r = Math.random() * ITEMS.reduce((s, x) => s + x.weight, 0);
  return ITEMS.find((x) => (r -= x.weight) < 0) ?? ITEMS[0];
};

// Instagram-ի ներսի բրաուզերում հիշողությունը կարող է փակ լինել
const readBest = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } };
const saveBest = (n) => { try { localStorage.setItem(BEST, n); } catch { /* ռեկորդը կմնա մինչև էջը փակելը */ } };

export function initGame() {
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const c = canvas.getContext('2d');
  c.scale(canvas.width / W, canvas.height / H);

  let best = readBest();
  let sound = true;
  let audio;
  let caught = 0;
  let finished = null; // { score, record }
  let g = null; // ընթացիկ խաղը

  function tone(freq, length = 0.18, kind = 'triangle') {
    if (!sound || !audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = kind;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.18, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + length);
  }

  /** Լուսավոր շրջան պատկերի տակ, որ մուգ ֆոնին լավ երևա */
  function disc(x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  function draw() {
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1b0f3b');
    sky.addColorStop(1, '#5a1f78');
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 26; i++) c.fillRect((i * 97) % W, (i * 61) % H, 2, 2);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '32px sans-serif';
    for (const x of g?.items ?? []) {
      disc(x.x, x.y, 25, x.points > 0 ? '#ffe9a8' : '#ff9d9d');
      c.fillStyle = '#000';
      c.fillText(x.icon, x.x, x.y);
    }
    disc(g?.x ?? W / 2, H - 40, 37, '#f3e6ff');
    c.fillStyle = '#000';
    c.font = '50px sans-serif';
    c.fillText('🎧', g?.x ?? W / 2, H - 38);
    c.font = 'bold 22px sans-serif';
    for (const p of g?.pops ?? []) {
      c.fillStyle = p.points > 0 ? '#ffe066' : '#ff8d8d';
      c.fillText(p.points > 0 ? `+${p.points}` : p.points, p.x, H - 84 - (0.6 - p.life) * 40);
    }
  }

  function showCover() {
    $('game-cover').hidden = Boolean(g);
    $('game-start').textContent = finished ? '↻ Նորից խաղալ' : '▶ Սկսել խաղը';
    $('game-result').textContent = finished
      ? [`Դուք հավաքեցիք ${finished.score} միավոր`, finished.record ? 'Նոր ռեկորդ 🏆' : ''].filter(Boolean).join('\n')
      : '';
  }

  function showNumbers() {
    $('game-score').textContent = g?.score ?? finished?.score ?? 0;
    $('game-time').textContent = g ? Math.ceil(g.left) : SECONDS;
    $('game-best').textContent = best;
  }

  function finish() {
    const record = g.score > best;
    finished = { score: g.score, record };
    if (record) {
      best = g.score;
      saveBest(best);
    }
    g = null;
    canvas.classList.remove('playing');
    showCover();
    showNumbers();
    draw();
  }

  function frame(now) {
    if (!g) return;
    // Եթե էջը թաքցրել են, խաղը շարունակվում է նույն տեղից
    const dt = Math.min(0.05, (now - g.last) / 1000);
    g.last = now;
    g.left -= dt;
    if (g.left <= 0) return finish();
    if (g.keys) g.x = Math.max(30, Math.min(W - 30, g.x + g.keys * 380 * dt));

    const speed = 1 + (SECONDS - g.left) / SECONDS; // վերջում կրկնակի արագ
    g.next -= dt * speed;
    if (g.next <= 0) {
      g.next = 0.62;
      g.items.push({ ...pickItem(), x: 24 + Math.random() * (W - 48), y: -20 });
    }
    for (const x of g.items) x.y += 150 * speed * dt;
    g.items = g.items.filter((x) => {
      if (x.y > H - 68 && x.y < H - 16 && Math.abs(x.x - g.x) < 42) {
        g.score = Math.max(0, g.score + x.points);
        g.pops.push({ x: x.x, points: x.points, life: 0.6 });
        if (x.points > 0) tone(TUNE[caught++ % TUNE.length] * (x.points > 1 ? 2 : 1));
        else tone(110, 0.3, 'sawtooth');
        return false;
      }
      return x.y < H + 30;
    });
    for (const p of g.pops) p.life -= dt;
    g.pops = g.pops.filter((p) => p.life > 0);
    draw();
    showNumbers();
    return requestAnimationFrame(frame);
  }

  function start() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (Audio) audio ??= new Audio();
    audio?.resume();
    finished = null;
    g = { x: W / 2, items: [], pops: [], score: 0, left: SECONDS, next: 0, keys: 0, last: performance.now() };
    canvas.classList.add('playing'); // միայն խաղի ընթացքում մատը էջը չի ոլորում
    showCover();
    canvas.scrollIntoView({ block: 'center' });
    requestAnimationFrame(frame);
  }

  const move = (e) => {
    if (!g) return;
    const box = canvas.getBoundingClientRect();
    g.x = Math.max(30, Math.min(W - 30, ((e.clientX - box.left) / box.width) * W));
  };
  canvas.addEventListener('pointerdown', move);
  canvas.addEventListener('pointermove', move);
  document.addEventListener('keydown', (e) => {
    if (!g || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    g.keys = e.key === 'ArrowLeft' ? -1 : 1;
  });
  document.addEventListener('keyup', () => { if (g) g.keys = 0; });
  $('game-start').addEventListener('click', start);

  const showSound = () => {
    $('game-sound').textContent = sound ? '🔊' : '🔇';
    $('game-sound').setAttribute('aria-label', sound ? 'Ձայնն անջատել' : 'Ձայնը միացնել');
  };
  $('game-sound').addEventListener('click', () => { sound = !sound; showSound(); });

  showCover();
  showNumbers();
  showSound();
  draw();

  return {
    /** Ընդհատել՝ առանց արդյունքի (հավելվածից դուրս գալիս) */
    stop() {
      g = null;
      finished = null;
      canvas.classList.remove('playing');
      showCover();
      showNumbers();
      draw();
    },
  };
}
