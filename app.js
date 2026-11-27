// Ludus Krida: meteor typing defence plus a classic timed passage.

const $ = (s) => document.querySelector(s);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- storage (never trust it to exist) ----------

const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

const KEY_METEOR = "ludus-krida:scores:meteor";
const KEY_CLASSIC = "ludus-krida:scores:classic";
const MAX_SCORES = 10;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function renderScores(listEl, rows, fmt) {
  listEl.replaceChildren();
  if (!rows.length) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "No scores yet. Be the first name on the wall.";
    listEl.appendChild(li);
    return;
  }
  for (const r of rows) {
    const li = document.createElement("li");
    fmt(li, r);
    listEl.appendChild(li);
  }
}

function meteorScores() {
  const rows = store.get(KEY_METEOR, []);
  return Array.isArray(rows) ? rows : [];
}

function showMeteorScores() {
  renderScores($("#scores-meteor"), meteorScores(), (li, r) => {
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = r.n;
    li.append(who, ` ${r.s.toLocaleString()} pts, ${r.wpm} wpm`);
  });
}

// ---------- words ----------

const WORDS = {
  short: ["sun", "orb", "ion", "ray", "arc", "dust", "moon", "star", "nova", "glow", "void", "ash", "ice", "core", "beam", "jet", "rock", "fire", "wave", "zone", "echo", "flux", "halo", "iron", "mars", "tide", "dawn", "dusk", "grit", "spin", "warp", "zinc", "cold", "heat", "bolt", "rust", "node", "fuse", "gate", "hull", "kite", "lamp", "mint", "oath", "pine", "quiz", "reef", "silo", "tusk", "yawn"],
  mid: ["comet", "orbit", "lunar", "solar", "pulse", "laser", "radar", "crater", "plasma", "nebula", "quasar", "photon", "gravity", "galaxy", "rocket", "shield", "meteor", "zenith", "vortex", "cosmic", "ember", "falcon", "harbor", "jigsaw", "kettle", "lantern", "marble", "nectar", "oxygen", "pepper", "quiver", "rhythm", "saddle", "thunder", "uplink", "velvet", "whisker", "yonder", "zipper", "bridge", "candle", "dynamo", "fathom", "goblet", "hollow", "insect", "jungle", "kernel", "lizard", "mantle"],
  long: ["asteroid", "satellite", "supernova", "telescope", "spacecraft", "atmosphere", "trajectory", "magnetism", "observatory", "wavelength", "horizon", "momentum", "astronaut", "eclipse", "starlight", "blueprint", "carnival", "dinosaur", "elephant", "fireworks", "gondolier", "hurricane", "invisible", "jellyfish", "kaleidoscope", "labyrinth", "marmalade", "navigator", "orchestra", "pineapple", "quicksand", "rendezvous", "saxophone", "trampoline", "umbrella", "volcano", "watermelon", "xylophone", "yesterday", "zeppelin"],
};

const PASSAGES = [
  "The lighthouse keeper had a rule about storms: count the seconds between the flash and the thunder, then make tea for exactly that many minutes. Some nights the tea was weak. Some nights it was strong enough to stand a spoon in.",
  "Every map of the old city was wrong in a different way. One forgot the river, one invented a cathedral, and one showed a street that only existed on Tuesdays. The locals used all three and arrived everywhere slightly late.",
  "A good bicycle asks very little. Air in the tyres, oil on the chain, and a rider who is willing to go up the hill so that the coming down is earned. It will repay you with wind, and with the smug feeling of having beaten the bus.",
  "The bakery opened at four in the morning, which meant the baker had long ago stopped believing in evenings. She measured flour by the handful and time by the smell, and she had never once burned a loaf she cared about.",
  "When the power went out, the whole street came outside to look at the stars they had forgotten were there. Somebody brought a guitar. Somebody else brought a telescope and a very long explanation. Nobody wanted the lights back on.",
  "Octopuses have three hearts, blue blood, and a talent for escaping from aquariums at night. One was found in the next tank eating crabs and then returned to its own, closing the lid behind it as if nothing had happened.",
  "The trick to packing a suitcase is to roll everything, forget one sock, and remember the charger at the last possible moment. The trick to unpacking is to never quite finish, so the suitcase lives in the corner like a loyal dog.",
  "Typing quickly is mostly a matter of not looking down. Your fingers know where the keys live long before you trust them. Keep your eyes on the words, breathe, and let the small mistakes go past like traffic.",
];

// ---------- tabs ----------

const tabs = [$("#tab-meteor"), $("#tab-classic")];
function selectTab(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  }
  if (tab.id === "tab-classic") {
    if (game.state === "play") pauseGame();
    resetClassic();
  }
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t));
  t.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      const next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      selectTab(next);
    }
  });
});
tabs[1].tabIndex = -1;

// ======================================================================
// Meteor storm
// ======================================================================

const canvas = $("#game");
const g = canvas.getContext("2d");
const input = $("#meteor-input");
const typebar = input.closest(".typebar");
let W = 960, H = 540, DPR = 1;

const game = {
  state: "menu",
  meteors: [],
  lasers: [],
  sparks: [],
  skyline: [],
  stars: [],
  target: null,
  score: 0,
  combo: 0,
  best: 0,
  lives: 5,
  wave: 1,
  killsThisWave: 0,
  kills: 0,
  keys: 0,
  goodKeys: 0,
  charsDone: 0,
  playTime: 0,
  spawnIn: 0,
  shake: 0,
  banner: null,
};

function resizeCanvas() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  W = Math.max(280, rect.width);
  H = Math.max(240, rect.height);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildScenery();
}

function buildScenery() {
  game.skyline = [];
  let x = 0;
  while (x < W) {
    const w = 24 + Math.random() * 50;
    const h = 30 + Math.random() * Math.min(110, H * 0.18);
    const windows = [];
    for (let dy = 8; dy < h - 10; dy += 12) {
      for (let wx = x + 5; wx < x + w - 8; wx += 10) if (Math.random() < 0.35) windows.push([wx, dy]);
    }
    game.skyline.push({ x, w, h, windows });
    x += w + 2;
  }
  game.stars = Array.from({ length: 90 }, () => [Math.random() * W, Math.random() * H * 0.6, Math.random() * 1.4 + 0.3]);
}

const groundY = () => H - 26;
const cannon = () => ({ x: W / 2, y: groundY() - 14 });

function pickWord() {
  const w = game.wave;
  const pool = w < 3 ? WORDS.short.concat(WORDS.short, WORDS.mid)
    : w < 6 ? WORDS.short.concat(WORDS.mid, WORDS.mid, WORDS.long)
    : WORDS.mid.concat(WORDS.long, WORDS.long);
  const taken = new Set(game.meteors.map((m) => m.word[0]));
  for (let i = 0; i < 20; i++) {
    const word = pool[Math.floor(Math.random() * pool.length)];
    if (!taken.has(word[0])) return word;
  }
  return null; // every opening letter is busy; skip this spawn
}

function spawnMeteor() {
  const word = pickWord();
  if (!word) return;
  g.font = "22px VT323, monospace";
  const half = g.measureText(word).width / 2 + 16;
  const fallTime = Math.max(4.2, 13 - game.wave * 0.75) + Math.random() * 2;
  game.meteors.push({
    word,
    typed: 0,
    x: half + Math.random() * Math.max(1, W - half * 2),
    y: -20,
    vy: (groundY() + 20) / fallTime,
    vx: (Math.random() - 0.5) * 12,
    r: 9 + word.length * 1.3,
    rot: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 2,
  });
}

function startGame() {
  Object.assign(game, {
    state: "play",
    meteors: [],
    lasers: [],
    sparks: [],
    target: null,
    score: 0,
    combo: 0,
    best: 0,
    lives: 5,
    wave: 1,
    killsThisWave: 0,
    kills: 0,
    keys: 0,
    goodKeys: 0,
    charsDone: 0,
    playTime: 0,
    spawnIn: 0.4,
    shake: 0,
    banner: { text: "Wave 1", t: 1.6 },
  });
  $("#meteor-menu").hidden = true;
  $("#meteor-over").hidden = true;
  $("#meteor-paused").hidden = true;
  input.disabled = false;
  input.value = "";
  lastValue = "";
  input.focus();
  updateHud();
}

function pauseGame() {
  if (game.state !== "play") return;
  game.state = "paused";
  $("#meteor-paused").hidden = false;
  input.disabled = true;
  $("#resume").focus();
}

function resumeGame() {
  if (game.state !== "paused") return;
  game.state = "play";
  $("#meteor-paused").hidden = true;
  input.disabled = false;
  input.focus();
}

function endGame() {
  game.state = "over";
  input.disabled = true;
  input.value = "";
  const wpm = currentWpm();
  const acc = accuracy();
  $("#over-title").textContent = game.score > 3000 ? "The city fell, gloriously" : "The city fell";
  const stats = [
    ["Score", game.score.toLocaleString()],
    ["Words destroyed", game.kills],
    ["Best combo", "x" + comboMult(game.best)],
    ["Speed", wpm + " wpm"],
    ["Accuracy", acc + "%"],
    ["Wave reached", game.wave],
  ];
  const dl = $("#over-stats");
  dl.replaceChildren();
  for (const [k, v] of stats) {
    const dt = document.createElement("dt");
    dt.textContent = k;
    const dd = document.createElement("dd");
    dd.textContent = v;
    dl.append(dt, dd);
  }
  const rows = meteorScores();
  const qualifies = game.score > 0 && (rows.length < MAX_SCORES || game.score > rows[rows.length - 1].s);
  $("#initials-form").hidden = !qualifies;
  $("#meteor-over").hidden = false;
  if (qualifies) {
    $("#initials").value = "";
    $("#initials").focus();
  } else {
    $("#again-meteor").focus();
  }
  game.final = { s: game.score, wpm, acc };
}

$("#initials-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const n = ($("#initials").value.toUpperCase().replace(/[^A-Z0-9]/g, "") || "???").slice(0, 3);
  const rows = meteorScores();
  rows.push({ n, ...game.final, d: today() });
  rows.sort((a, b) => b.s - a.s);
  const saved = store.set(KEY_METEOR, rows.slice(0, MAX_SCORES));
  $("#initials-form").hidden = true;
  showMeteorScores();
  $("#over-title").textContent = saved ? `Signed, ${n}` : "Score kept for this visit only (storage is blocked)";
  $("#again-meteor").focus();
});

const comboMult = (c) => 1 + Math.floor(c / 5);

function currentWpm() {
  const minutes = game.playTime / 60;
  return minutes > 0.05 ? Math.round(game.charsDone / 5 / minutes) : 0;
}
function accuracy() {
  return game.keys ? Math.round((game.goodKeys / game.keys) * 100) : 100;
}

function updateHud() {
  $("#hud-score").textContent = game.score.toLocaleString();
  const mult = comboMult(game.combo);
  const comboEl = $("#hud-combo");
  comboEl.textContent = "x" + mult;
  comboEl.classList.toggle("hot", mult > 1);
  $("#hud-wpm").textContent = currentWpm();
  $("#hud-acc").textContent = accuracy() + "%";
  $("#hud-wave").textContent = game.wave;
  const lives = $("#hud-lives");
  lives.textContent = "▮".repeat(game.lives) + "▯".repeat(Math.max(0, 5 - game.lives));
  lives.setAttribute("aria-label", `${game.lives} shields`);
}

function miss() {
  game.combo = 0;
  typebar.classList.remove("miss");
  void typebar.offsetWidth;
  typebar.classList.add("miss");
}

function destroy(m) {
  const c = cannon();
  game.lasers.push({ x1: c.x, y1: c.y, x2: m.x, y2: m.y, life: 0.22 });
  burst(m.x, m.y, reducedMotion ? 10 : 34, ["#ff8a3d", "#ff4f8b", "#ffeccc", "#5ff2e8"]);
  game.meteors.splice(game.meteors.indexOf(m), 1);
  game.combo++;
  game.best = Math.max(game.best, game.combo);
  game.kills++;
  game.charsDone += m.word.length + 1; // count the implied space like a real typist
  const heightBonus = Math.round((1 - m.y / groundY()) * 50);
  game.score += (m.word.length * 10 + heightBonus) * comboMult(game.combo);
  game.killsThisWave++;
  if (game.killsThisWave >= 8) {
    game.wave++;
    game.killsThisWave = 0;
    game.banner = { text: `Wave ${game.wave}`, t: 1.6 };
    if (game.lives < 5 && game.wave % 3 === 0) {
      game.lives++;
      game.banner.text += ", shield restored";
    }
  }
  game.target = null;
}

function burst(x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 40 + Math.random() * 220;
    game.sparks.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 40,
      life: 0.5 + Math.random() * 0.6,
      c: colors[i % colors.length],
      s: 1.5 + Math.random() * 2.5,
    });
  }
}

let lastValue = "";
input.addEventListener("input", () => {
  if (game.state !== "play") return;
  const value = input.value.toLowerCase().replace(/\s+/g, "");
  if (value.length < lastValue.length) {
    // Backspace: shrink the lock, or release it entirely.
    if (game.target) game.target.typed = value.length;
    if (!value) game.target = null;
    lastValue = value;
    input.value = value;
    return;
  }
  for (let i = lastValue.length; i < value.length; i++) {
    const prefix = value.slice(0, i + 1);
    game.keys++;
    if (!game.target) {
      const candidates = game.meteors.filter((m) => m.word.startsWith(prefix));
      if (candidates.length) {
        game.target = candidates.reduce((a, b) => (b.y > a.y ? b : a));
      }
    }
    if (game.target && game.target.word.startsWith(prefix)) {
      game.goodKeys++;
      game.target.typed = prefix.length;
      if (prefix === game.target.word) {
        destroy(game.target);
        input.value = "";
        lastValue = "";
        updateHud();
        return;
      }
    } else {
      miss();
      input.value = value.slice(0, i);
      lastValue = input.value;
      updateHud();
      return;
    }
  }
  lastValue = value;
  input.value = value;
  updateHud();
});

input.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.preventDefault();
  if (game.target || input.value) {
    if (game.target) game.target.typed = 0;
    game.target = null;
    input.value = "";
    lastValue = "";
  } else {
    pauseGame();
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && game.state === "paused") {
    e.preventDefault();
    resumeGame();
  }
});

window.addEventListener("blur", pauseGame);
document.addEventListener("visibilitychange", () => document.hidden && pauseGame());

$("#start-meteor").addEventListener("click", startGame);
$("#again-meteor").addEventListener("click", startGame);
$("#resume").addEventListener("click", resumeGame);
$("#menu-meteor").addEventListener("click", () => {
  game.state = "menu";
  game.meteors = [];
  $("#meteor-over").hidden = true;
  $("#meteor-menu").hidden = false;
  showMeteorScores();
  $("#start-meteor").focus();
});

function update(dt) {
  if (game.state === "play") {
    game.playTime += dt;
    game.spawnIn -= dt;
    if (game.spawnIn <= 0) {
      spawnMeteor();
      const interval = Math.max(0.75, 2.6 - game.wave * 0.18);
      game.spawnIn = interval * (0.7 + Math.random() * 0.6);
    }
    for (let i = game.meteors.length - 1; i >= 0; i--) {
      const m = game.meteors[i];
      m.y += m.vy * dt;
      m.x = Math.min(W - 20, Math.max(20, m.x + m.vx * dt));
      m.rot += m.spin * dt;
      if (m.y >= groundY() - m.r * 0.4) {
        game.meteors.splice(i, 1);
        burst(m.x, groundY(), reducedMotion ? 8 : 26, ["#ff5a4f", "#ff8a3d", "#555"]);
        if (game.target === m) {
          game.target = null;
          input.value = "";
          lastValue = "";
        }
        game.lives--;
        game.combo = 0;
        if (!reducedMotion) game.shake = 0.35;
        updateHud();
        if (game.lives <= 0) {
          endGame();
          break;
        }
      }
    }
    if (Math.floor(game.playTime * 2) !== Math.floor((game.playTime - dt) * 2)) updateHud();
  }
  if (game.state !== "paused") {
    for (let i = game.sparks.length - 1; i >= 0; i--) {
      const s = game.sparks[i];
      s.life -= dt;
      s.vy += 300 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life <= 0) game.sparks.splice(i, 1);
    }
    for (let i = game.lasers.length - 1; i >= 0; i--) {
      game.lasers[i].life -= dt;
      if (game.lasers[i].life <= 0) game.lasers.splice(i, 1);
    }
    if (game.banner) {
      game.banner.t -= dt;
      if (game.banner.t <= 0) game.banner = null;
    }
    game.shake = Math.max(0, game.shake - dt);
  }
}

function draw() {
  g.save();
  if (game.shake > 0) g.translate((Math.random() - 0.5) * 10 * game.shake, (Math.random() - 0.5) * 10 * game.shake);

  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#170b26");
  sky.addColorStop(0.55, "#4a2160");
  sky.addColorStop(0.85, "#c2456e");
  sky.addColorStop(1, "#ff8a3d");
  g.fillStyle = sky;
  g.fillRect(-10, -10, W + 20, H + 20);

  g.fillStyle = "#ffeccc";
  for (const [x, y, r] of game.stars) {
    g.globalAlpha = 0.25 + r * 0.3;
    g.fillRect(x, y, r, r);
  }
  g.globalAlpha = 1;

  // sun
  g.fillStyle = "rgba(255, 196, 110, 0.85)";
  g.beginPath();
  g.arc(W * 0.72, groundY() - 10, Math.min(W, H) * 0.16, Math.PI, 0);
  g.fill();

  // skyline
  for (const b of game.skyline) {
    g.fillStyle = "#1d0d2c";
    g.fillRect(b.x, groundY() - b.h, b.w, b.h);
    g.fillStyle = "rgba(255, 210, 120, 0.7)";
    for (const [wx, dy] of b.windows) g.fillRect(wx, groundY() - b.h + dy, 4, 5);
  }
  g.fillStyle = "#12081d";
  g.fillRect(0, groundY(), W, H - groundY());

  // shield line
  if (game.state !== "menu") {
    g.strokeStyle = `rgba(95, 242, 232, ${0.15 + game.lives * 0.08})`;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, groundY() - 2);
    g.lineTo(W, groundY() - 2);
    g.stroke();
  }

  // cannon
  const c = cannon();
  g.fillStyle = "#5ff2e8";
  g.beginPath();
  g.moveTo(c.x - 16, c.y + 14);
  g.lineTo(c.x, c.y - 6);
  g.lineTo(c.x + 16, c.y + 14);
  g.closePath();
  g.fill();

  // lasers
  for (const l of game.lasers) {
    g.strokeStyle = `rgba(95, 242, 232, ${l.life / 0.22})`;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(l.x1, l.y1);
    g.lineTo(l.x2, l.y2);
    g.stroke();
    g.strokeStyle = `rgba(255, 255, 255, ${l.life / 0.22})`;
    g.lineWidth = 1.5;
    g.stroke();
  }

  // meteors
  g.textAlign = "center";
  g.textBaseline = "bottom";
  g.font = "22px VT323, monospace";
  for (const m of game.meteors) {
    const isTarget = m === game.target;
    // tail
    const tail = g.createLinearGradient(m.x, m.y, m.x - m.vx * 0.6, m.y - m.r * 4);
    tail.addColorStop(0, "rgba(255, 138, 61, 0.65)");
    tail.addColorStop(1, "rgba(255, 79, 139, 0)");
    g.fillStyle = tail;
    g.beginPath();
    g.moveTo(m.x - m.r * 0.8, m.y);
    g.lineTo(m.x - m.vx * 0.6, m.y - m.r * 4.5);
    g.lineTo(m.x + m.r * 0.8, m.y);
    g.fill();
    // rock
    g.save();
    g.translate(m.x, m.y);
    g.rotate(m.rot);
    g.fillStyle = isTarget ? "#7a3b4e" : "#5b3a3f";
    g.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const rr = m.r * (0.82 + ((k * 37) % 7) / 25);
      g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath();
    g.arc(m.r * 0.25, -m.r * 0.2, m.r * 0.25, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // word label
    const done = m.word.slice(0, m.typed);
    const rest = m.word.slice(m.typed);
    const fullW = g.measureText(m.word).width;
    const lx = m.x - fullW / 2;
    const ly = m.y - m.r - 6;
    g.fillStyle = "rgba(23, 11, 38, 0.75)";
    g.fillRect(lx - 5, ly - 20, fullW + 10, 22);
    if (isTarget) {
      g.strokeStyle = "#5ff2e8";
      g.lineWidth = 1.5;
      g.strokeRect(lx - 5, ly - 20, fullW + 10, 22);
    }
    g.textAlign = "left";
    g.fillStyle = "#5ff2e8";
    g.fillText(done, lx, ly);
    g.fillStyle = "#ffeccc";
    g.fillText(rest, lx + g.measureText(done).width, ly);
    g.textAlign = "center";
  }

  // sparks
  for (const s of game.sparks) {
    g.globalAlpha = Math.max(0, Math.min(1, s.life * 1.6));
    g.fillStyle = s.c;
    g.fillRect(s.x, s.y, s.s, s.s);
  }
  g.globalAlpha = 1;

  if (game.banner && game.state === "play") {
    g.font = `${Math.round(Math.min(W, H) * 0.08)}px Bungee, sans-serif`;
    g.textBaseline = "middle";
    g.globalAlpha = Math.min(1, game.banner.t * 2);
    g.fillStyle = "#ff4f8b";
    g.fillText(game.banner.text, W / 2 + 3, H * 0.38 + 3);
    g.fillStyle = "#ff8a3d";
    g.fillText(game.banner.text, W / 2, H * 0.38);
    g.globalAlpha = 1;
  }

  if (game.state === "play" && comboMult(game.combo) > 1) {
    g.font = "26px VT323, monospace";
    g.textAlign = "right";
    g.textBaseline = "top";
    g.fillStyle = "#ff8a3d";
    g.fillText(`combo x${comboMult(game.combo)}`, W - 12, 10);
  }
  g.restore();
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resizeCanvas);

// ======================================================================
// Timed passage
// ======================================================================

const cInput = $("#classic-input");
const passageEl = $("#passage");
const classic = {
  text: "",
  started: false,
  done: false,
  startAt: 0,
  duration: 60,
  keys: 0,
  errors: 0,
  timer: 0,
};

function shuffled(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function resetClassic() {
  clearInterval(classic.timer);
  const dur = Number(document.querySelector('input[name="dur"]:checked').value);
  Object.assign(classic, {
    text: shuffled(PASSAGES).slice(0, dur > 60 ? 5 : 3).join(" "),
    started: false,
    done: false,
    startAt: 0,
    duration: dur,
    keys: 0,
    errors: 0,
    timer: 0,
  });
  cInput.value = "";
  cLast = "";
  cInput.disabled = false;
  $("#passage-plain").textContent = classic.text;
  $("#classic-result").hidden = true;
  $("#c-time").textContent = dur;
  $("#c-wpm").textContent = "0";
  $("#c-acc").textContent = "100";
  renderPassage();
  showClassicScores();
}

function renderPassage() {
  const typed = cInput.value;
  const frag = document.createDocumentFragment();
  let curEl = null;
  for (let i = 0; i < classic.text.length; i++) {
    const span = document.createElement("span");
    span.textContent = classic.text[i];
    if (i < typed.length) span.className = typed[i] === classic.text[i] ? "ok" : "bad";
    else if (i === typed.length) {
      span.className = "cur";
      curEl = span;
    }
    frag.appendChild(span);
  }
  passageEl.replaceChildren(frag);
  if (curEl) passageEl.scrollTop = Math.max(0, curEl.offsetTop - passageEl.offsetTop - 40);
}

function classicStats() {
  const typed = cInput.value;
  let correct = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === classic.text[i]) correct++;
  const elapsed = classic.started ? Math.min(classic.duration, (performance.now() - classic.startAt) / 1000) : 0;
  const wpm = elapsed > 1 ? Math.round(correct / 5 / (elapsed / 60)) : 0;
  const acc = classic.keys ? Math.max(0, Math.round(((classic.keys - classic.errors) / classic.keys) * 100)) : 100;
  return { wpm, acc, elapsed, correct };
}

function tickClassic() {
  const s = classicStats();
  $("#c-time").textContent = Math.max(0, Math.ceil(classic.duration - s.elapsed));
  $("#c-wpm").textContent = s.wpm;
  $("#c-acc").textContent = s.acc;
  if (s.elapsed >= classic.duration) finishClassic();
}

function finishClassic() {
  if (classic.done) return;
  classic.done = true;
  clearInterval(classic.timer);
  cInput.disabled = true;
  const s = classicStats();
  const verdict = s.wpm >= 90 ? "Absolute keyboard weather." : s.wpm >= 60 ? "Fast and tidy." : s.wpm >= 35 ? "A steady hand." : "Every expert started here.";
  const res = $("#classic-result");
  res.replaceChildren();
  const strong = document.createElement("strong");
  strong.textContent = `${s.wpm} wpm`;
  res.append(strong, ` at ${s.acc}% accuracy over ${Math.round(s.elapsed)} s. ${verdict} Press New passage to go again.`);
  res.hidden = false;
  const rows = store.get(KEY_CLASSIC, []);
  const list = Array.isArray(rows) ? rows : [];
  if (s.wpm > 0) {
    list.push({ wpm: s.wpm, acc: s.acc, t: classic.duration, d: today() });
    list.sort((a, b) => b.wpm - a.wpm || b.acc - a.acc);
    store.set(KEY_CLASSIC, list.slice(0, MAX_SCORES));
  }
  showClassicScores(list.slice(0, MAX_SCORES));
  $("#new-passage").focus();
}

function showClassicScores(rows) {
  const list = rows || store.get(KEY_CLASSIC, []);
  renderScores($("#scores-classic"), Array.isArray(list) ? list : [], (li, r) => {
    li.textContent = `${r.wpm} wpm, ${r.acc}% (${r.t} s run, ${r.d})`;
  });
}

let cLast = "";
cInput.addEventListener("input", () => {
  if (classic.done) return;
  if (!classic.started) {
    classic.started = true;
    classic.startAt = performance.now();
    classic.timer = setInterval(tickClassic, 100);
  }
  const v = cInput.value;
  if (v.length > cLast.length) {
    for (let i = cLast.length; i < v.length; i++) {
      classic.keys++;
      if (v[i] !== classic.text[i]) classic.errors++;
    }
  }
  if (v.length > classic.text.length) cInput.value = v.slice(0, classic.text.length);
  cLast = cInput.value;
  renderPassage();
  tickClassic();
  if (cInput.value.length >= classic.text.length) finishClassic();
});

$("#new-passage").addEventListener("click", () => {
  cLast = "";
  resetClassic();
  cInput.focus();
});
document.querySelectorAll('input[name="dur"]').forEach((r) =>
  r.addEventListener("change", () => {
    cLast = "";
    resetClassic();
  })
);

// ---------- boot ----------

showMeteorScores();
resizeCanvas();
requestAnimationFrame(frame);
