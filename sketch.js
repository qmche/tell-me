// WHAT DID YOU WANT TO TELL ME?
// A conversation with a small pastel creature.
//
// Click an answer, or press 1 / 2 / 3.
// SPACE or click to begin again at the end of a branch.
// On a phone or tablet: tap an answer, tap to type the secret, and hold a
// finger on the creature's right eye for 4 seconds if you dare.
//
// Files needed next to this sketch:
//   mascot-body.png, mascot-eyeL.png, mascot-eyeR.png, mascot-mouth.png
//   style.css (colors, fonts, sizes, positions)

// ------------------------------------------------------------
// DIALOGUE — edit the words here
// Each step: what the mascot says, then what you can answer.
// [ "answer text", "name of the next step" ]
// ------------------------------------------------------------
const TREE = {
  start: {
    say: ["What did you want to tell me?"],
    choices: [
      ["Nothing, I'm fine.", "sure"],
      ["I miss you so much.", "why"],
      ["Tell me about your day.", "day"],
    ],
  },

  // ---- "Nothing, I'm fine." ----
  // "sure" repeats while you answer Yes or Maybe (see sureChoices below)
  sure: { say: ["Are you sure?"] },
  secret: {
    say: ["Tell me about it, I'll keep it a secret!"],
    pose: { eyeOpen: 0.06, glow: 0.5 }, // eyes closed: it isn't looking
    input: true,
  },
  safe: {
    say: [
      "Your secret is safe with me.",
      { text: "You're okay now, you're alright…", speed: 95 },
    ],
    pose: { breathe: 1, glow: 0.5 },
    end: true,
  },

  // ---- "I miss you so much." ----
  why: {
    say: ["Why do you miss me?"],
    pose: { rot: 0.13, glow: 0.7 },
    choices: [
      ["You have been missing.", "missing"],
      ["Because I love you…", "love"],
    ],
  },
  love: {
    say: ["That's sweet.", { text: "I love you, too.", speed: 120 }],
    pose: { blush: 1, glow: 0.7, scale: 1.05 },
    heart: true,
    end: true,
  },
  missing: {
    say: [
      { text: "What…?", mul: 0.85, speed: 110 },
      { text: "No……?", shake: 1, speed: 110, pose: { alpha: 0.92, sat: 0.8 } },
      { text: "It can't be…!", shake: 2.5, mul: 1.1, pose: { alpha: 0.82, sat: 0.55, flake: 1 } },
      { text: "I'm talking to you!", shake: 4, mul: 1.2, speed: 35, pose: { alpha: 0.7, sat: 0.35, flake: 2 } },
      { text: "Am I not??!?!", shake: 6, mul: 1.35, speed: 35, pose: { alpha: 0.58, sat: 0.15, flake: 3, qmarks: 1 } },
    ],
    choices: [
      ["Yes, you're talking.", "voice"],
      ["No, you're not real!", "cruel"],
    ],
  },
  voice: { say: [], pose: { glow: 0.9 }, voice: true },
  cruel: {
    say: [
      { text: "Fuck you!", role: "shout", mul: 1.7, shake: 9, speed: 30, quake: 1 },
      { text: "You're so cruel.", shake: 1.5 },
      { text: ":((", mul: 1.3, speed: 200, hold: 900 },
    ],
    pose: { alpha: 0.75, sat: 0.4, glow: 0.05, eyeOpen: 0.5 },
    cry: true,
  },

  // ---- "Tell me about your day." ----
  day: { say: ["My day is interesting."], pose: { glow: 0.6 }, flowers: true },
  // after the third flower dies, the creature hides in a flower field
  field: { say: [{ text: "Can you find me?", top: true }], pose: { glow: 0.3 }, field: true },
  found: { say: ["You found me!"], pose: { glow: 1.1, blush: 0.6, scale: 1.04 }, end: true },
  // clicking the dark star in the field instead
  lost: {
    say: [
      { text: "You've lost me.", mid: true, speed: 90, hold: 1400 },
      { text: "Do you think we will meet again in another universe?", mid: true, speed: 70, hold: 1200 },
    ],
    end: true,
  },
};

const VOICE_FILE = "voice.mp3"; // the voice message, after "Yes, you're talking."
const VOICE_VOLUME = 1;
const TEXT_MAX_GROW = 1.8;       // how much bigger text gets on large monitors
const PROMPT_MIN_PHONE = 28;     // the creature's words on a phone (px)
const CHOICE_MIN_PHONE = 20;     // the reply options on a phone (px)
const SMALL_TEXT_PHONE = 1.35;   // hints and buttons on a phone (× their laptop size)
let voiceSeconds = 8;            // becomes the recording's length once it loads

// colors used by effects (text colors live in style.css)
const FLOWER_COLORS = [[255, 204, 241], [255, 233, 168], [214, 236, 255]];
const STEM_COLOR = [150, 214, 176];
const TEAR_COLOR = [196, 228, 246];
const POLLEN_COLOR = [255, 226, 130];

// where the eyes and mouth sit on mascot-body.png (0 to 1)
const MASCOT = {
  w: 785, h: 800,
  eyeL: { x: 0.3504, y: 0.5036, w: 0.1022, h: 0.0896 },
  eyeR: { x: 0.6148, y: 0.507, w: 0.1078, h: 0.0939 },
  mouth: { x: 0.4924, y: 0.6438, w: 0.0416, h: 0.0344 },
};

// ------------------------------------------------------------
let bodyImg, eyeLImg, eyeRImg, mouthImg;
let S = {}; // style values, read from style.css
let PFS, choiceFS, UI = 1, cx, M, speechY, choicesY, floorY, mY, mH, mW;

// conversation state
let nodeId, node, lineIdx, lineOpt, tLineEnd = 0, talkUntil = 0;
let phase = "saying"; // saying | choosing | chosen | input | sucking | flowers | voice | playing | fx | done | fading
let curChoices = [], hovered = -1, chosenAt = 0, pendingNext = null;
let choiceAlpha = 0, hintAlpha = 0, tDone = 0, tFx = 0, fxDur = 0;
let sureN = 0, maybeN = 0;
let fade = 1, fadeDir = -1;
let quake = 0;

// things on screen
let speechL = [], oldL = [], replyL = [], heapL = [], windL = [], suckL = [], heartL = [], qm = [];
let parts = [], bodyPts = [];
let flowers = [], hoverFlower = -1, windOn = false, bloomUntil = 0;
let pile = [], binW = 10;
let secretInput, tSuckEnd = 0;
let voiceBars = [], tPlay = 0, voiceAmp = 0, hoverBubble = false;

// ---- phones and tablets ----
// true on touch screens; the laptop version stays exactly as it was
const IS_TOUCH = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
let lastTouch = -1e9, pendingTap = false, kbShift = 0, doneBox = null;
let cryT = 0, dissolved = false;
let nextBlink = 2000, blinkT = -1000;

// the mascot's pose: m is what's drawn, mt is what it's easing toward
const POSE = { scale: 1, rot: 0, eyeOpen: 1, lookY: 0, glow: 0.35, alpha: 1, sat: 1, blush: 0, flake: 0, qmarks: 0, sway: 0, breathe: 0 };
let m = { ...POSE }, mt = { ...POSE };

function preload() {
  bodyImg = loadImage("mascot-body.png");
  eyeLImg = loadImage("mascot-eyeL.png");
  eyeRImg = loadImage("mascot-eyeR.png");
  mouthImg = loadImage("mascot-mouth.png");
  bgImg = loadImage(BG_FILE, () => {}, () => console.warn(`Couldn't load ${BG_FILE}. Using the plain color from style.css.`));
  preloadField();
  preloadDayFlowers();
  scareImg = loadImage(SCARE_FILE, () => {}, () => console.warn(`Couldn't load ${SCARE_FILE}. The jumpscare is off.`));
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  if (IS_TOUCH) pixelDensity(min(2, displayDensity())); // phones: sharp enough, much smoother
  readStyle();
  layout();

  // sample the drawing so it can crumble into pastel dust
  bodyImg.loadPixels();
  for (let y = 0; y < bodyImg.height; y += 9) {
    for (let x = 0; x < bodyImg.width; x += 9) {
      const k = (y * bodyImg.width + x) * 4;
      if (bodyImg.pixels[k + 3] > 150) {
        bodyPts.push({
          nx: x / bodyImg.width - 0.5, ny: y / bodyImg.height - 0.5,
          c: [bodyImg.pixels[k], bodyImg.pixels[k + 1], bodyImg.pixels[k + 2]],
        });
      }
    }
  }

  // an invisible text box catches typing (works with any keyboard language)
  secretInput = createInput("");
  secretInput.attribute("maxlength", "100");
  secretInput.attribute("autocomplete", "off");
  secretInput.attribute("autocorrect", "off");
  secretInput.attribute("enterkeyhint", "done");
  secretInput.style("position", "fixed");
  secretInput.style("left", "0");
  secretInput.style("top", "0");
  secretInput.style("width", "1px");
  secretInput.style("height", "1px");
  secretInput.style("opacity", "0");
  secretInput.style("border", "0");
  secretInput.style("padding", "5px");
  secretInput.style("font-size", "16px");
  secretInput.style("pointer-events", "none");
  secretInput.elt.addEventListener("keydown", (e) => {
    if (phase !== "input" || e.repeat) return;
    if (e.key === "Enter") { keySound("enter"); if (IS_TOUCH) submitSecret(); }
    else if (IS_TOUCH) return; // phone keyboards: sounds come from the "input" event below
    else if (e.key === " ") keySound("space");
    else if (e.key.length === 1 || e.key === "Backspace") keySound("key");
  });
  // phone keyboards don't say which key was pressed, so listen for the text changing
  secretInput.elt.addEventListener("input", (e) => {
    if (!IS_TOUCH || phase !== "input") return;
    keySound(e.data === " " ? "space" : "key");
  });

  setupFieldSprites();
  setupDayFlowers();
  for (let i = 0; i < 30; i++) voiceBars.push(0.25 + 0.75 * noise(i * 0.45, 7) * (0.5 + 0.5 * abs(sin(i * 0.9))));

  restart(true);
  loadCssFonts();
  loadMusic();
  loadVoice();
  loadSfx();
}

function restart(title = false) {
  speechL = []; oldL = []; replyL = []; heapL = []; windL = []; suckL = []; heartL = []; qm = [];
  parts = []; flowers = []; windOn = false; bloomUntil = 0; dissolved = false;
  sureN = 0; maybeN = 0; voiceAmp = 0; quake = 0;
  stopVoiceRecording();
  fadeClips(null);
  cryT = 0; hintAlpha = 0;
  field = null; found = false; toField = false; seekHintA = 0; hoverMascot = false; dark = null; lostT = 0;
  stopFieldSound();
  binW = PFS * 0.3;
  pile = new Array(ceil(width / binW) + 1).fill(0);
  m = { ...POSE }; mt = { ...POSE };
  if (secretInput) secretInput.value("");
  if (title) { titleMode = true; titleT = 0; phase = "title"; nodeId = "title"; }
  else gotoNode("start");
}

// ------------------------------------------------------------
// STYLE — reads the rules in style.css
// ------------------------------------------------------------
let probeBox;

function readStyle() {
  if (!probeBox) {
    probeBox = document.createElement("div");
    probeBox.style.cssText =
      "position:fixed;left:0;top:0;width:100vw;height:100vh;visibility:hidden;pointer-events:none;z-index:-1";
    for (const cls of ["mascot", "prompt", "shout", "reply", "choice", "choice-hover", "number", "label", "hint"]) {
      const el = document.createElement("div");
      el.className = cls;
      el.style.position = "absolute";
      probeBox.appendChild(el);
    }
    document.body.appendChild(probeBox);
  }
  const H = probeBox.clientHeight || height;
  const rgb = (str, fallback) => {
    const c = color(!str || str === "rgba(0, 0, 0, 0)" || str === "transparent" ? fallback : str);
    return [red(c), green(c), blue(c)];
  };
  const read = (cls, d = {}) => {
    const cs = getComputedStyle(probeBox.querySelector("." + cls));
    const top = parseFloat(cs.top), h = parseFloat(cs.height);
    return {
      color: rgb(cs.color, "#000000"),
      size: parseFloat(cs.fontSize) || d.size || 20,
      bold: parseInt(cs.fontWeight) >= 600,
      y: isNaN(top) ? d.y || 0 : top / H,
      h: isNaN(h) || h === 0 ? d.h || 0 : h / H,
      show: cs.display !== "none",
      font: pickFont(cs.fontFamily || "Helvetica"),
    };
  };
  if (getComputedStyle(probeBox.querySelector(".prompt")).top === "auto") {
    console.warn('style.css is not loaded. Add <link rel="stylesheet" href="style.css"> inside <head> in index.html.');
  }
  const body = getComputedStyle(document.body);
  S = {
    bg: rgb(body.backgroundColor, "#1515a2"),
    mascot: read("mascot", { y: 0.3, h: 0.4 }),
    prompt: read("prompt", { size: 50, y: 0.6 }),
    shout: read("shout", { size: 50 }),
    reply: read("reply", { size: 50 }),
    choice: read("choice", { size: 25 }),
    hover: read("choice-hover"),
    number: read("number"),
    label: read("label"),
    hint: read("hint"),
  };
}

function useWeight(role) {
  textFont(role.font);
  textStyle(role.bold ? BOLD : NORMAL);
}

// p5 only accepts one font name, so pick the first one that's available
function pickFont(stack) {
  const names = stack.split(",").map((f) => f.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
  const ctx = document.createElement("canvas").getContext("2d");
  const probe = "mmmmmmmmmmlli WQ@#";
  const w = (font) => { ctx.font = `72px ${font}`; return ctx.measureText(probe).width; };
  for (const name of names) {
    if (["serif", "sans-serif", "monospace"].includes(name)) continue;
    if (["monospace", "serif"].some((g) => w(`"${name}", ${g}`) !== w(g))) return name;
  }
  return "Arial";
}

// custom fonts load in the background; redo the layout when they arrive
function loadCssFonts() {
  if (!document.fonts || !probeBox) return;
  const names = new Set();
  for (const el of [document.body, ...probeBox.children]) {
    getComputedStyle(el).fontFamily.split(",").forEach((f) => {
      f = f.trim().replace(/^["']|["']$/g, "");
      if (f) names.add(f);
    });
  }
  const loads = [];
  names.forEach((n) => loads.push(document.fonts.load(`400 16px "${n}"`).catch(() => null)));
  Promise.all(loads).then(() => { readStyle(); layout(); relayLine(); });
}

function fillRGB(c, a = 1) { fill(c[0], c[1], c[2], 255 * a); }
function strokeRGB(c, a = 1) { stroke(c[0], c[1], c[2], 255 * a); }

function layout() {
  M = max(16, width * 0.06);
  // TEXT SIZE — sizes in style.css are for a 1280×800 laptop screen.
  // Bigger monitors scale everything up (to TEXT_MAX_GROW); small screens shrink it,
  // but never below the minimums, and long lines wrap instead of getting tiny.
  const shrink = min(1, width / 1150);
  const grow = constrain(min(width / 1280, height / 800), 1, TEXT_MAX_GROW);
  const phoneSize = width < 700;
  PFS = max(phoneSize ? PROMPT_MIN_PHONE : 20, S.prompt.size * shrink * grow);
  choiceFS = max(phoneSize ? CHOICE_MIN_PHONE : min(15, S.choice.size), S.choice.size * shrink * grow);
  UI = phoneSize ? SMALL_TEXT_PHONE : grow; // hints, labels, buttons
  cx = width / 2;
  speechY = height * S.prompt.y;
  choicesY = speechY + PFS * 1.05;
  floorY = height - max(10, M * 0.35);
  mY = height * S.mascot.y;
  mH = min(height * S.mascot.h, width * 0.8);
  mW = (mH * MASCOT.w) / MASCOT.h;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  readStyle();
  layout();
  relayLine();
  flowers.forEach((f) => placeFlower(f));
  if (field && !found) buildField(); // new field for the new size
}

// largest size (up to `want`) at which the text fits on one line
function fitSize(str, role, want) {
  useWeight(role);
  textSize(100);
  return min(want, ((width - 2 * M) * 100) / max(1, textWidth(str)));
}

// Break text into lines that fit the screen at `want` px. Only shrinks if a
// single word is too wide. Returns { size, lines: [{ str, start }] }.
function wrapText(str, role, want, maxLines = 4) {
  useWeight(role);
  const full = width - 2 * M;
  // greedy line breaking at a given width
  const breakAt = (room) => {
    const lines = [];
    let cur = "", curStart = 0, pos = 0, tooWide = false;
    for (const word of str.split(" ")) {
      const test = cur ? cur + " " + word : word;
      if (cur && textWidth(test) > room) { lines.push({ str: cur, start: curStart }); cur = word; curStart = pos; }
      else cur = test;
      if (textWidth(word) > room) tooWide = true;
      pos += word.length + 1;
    }
    lines.push({ str: cur, start: curStart });
    return { lines, tooWide };
  };
  let size = want;
  for (let tries = 0; tries < 30; tries++) {
    textSize(size);
    const r = breakAt(full);
    if (!r.tooWide && r.lines.length <= maxLines) {
      if (r.lines.length === 1) return { size, lines: r.lines };
      // even out the lines (no lonely last word): narrowest width with the same line count
      let lo = full * 0.3, hi = full;
      for (let k = 0; k < 14; k++) {
        const mid = (lo + hi) / 2, t = breakAt(mid);
        if (!t.tooWide && t.lines.length === r.lines.length) hi = mid; else lo = mid;
      }
      return { size, lines: breakAt(hi).lines };
    }
    size *= 0.92;
  }
  return { size, lines: [{ str, start: 0 }] };
}
// Letters for a wrapped block. The LAST line sits at y and the others stack
// above it (so nothing collides with the answers below), unless down = true.
function blockLetters(str, role, want, y, down = false) {
  const { size, lines } = wrapText(str, S[role], want);
  const lh = size * 1.15, out = [];
  lines.forEach((ln, k) => {
    const ly = down ? y + k * lh : y - (lines.length - 1 - k) * lh;
    for (const L of lineLetters(ln.str, size, ly, role)) { L.i += ln.start; out.push(L); }
  });
  return out;
}

// Split a line into letters. Each letter is positioned by its CENTER.
// x0 = left edge; leave it out to center the line on screen.
function lineLetters(str, size, y, role, x0) {
  useWeight(S[role]);
  textSize(size);
  if (x0 === undefined) x0 = cx - textWidth(str) / 2;
  const out = [];
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === " ") continue;
    const w = textWidth(ch);
    out.push({
      ch, i, role, size, w,
      x: x0 + textWidth(str.substring(0, i)) + w / 2, y,
      vx: 0, vy: 0, rot: 0, vr: 0, a: 1, sc: 1, shake: 0,
      squash: 0, rest: false, rolls: 0, t: Infinity, appear: 0, seed: random(1000),
    });
  }
  return out;
}

// ------------------------------------------------------------
// CONVERSATION ENGINE
// ------------------------------------------------------------
function pose(p) { Object.assign(mt, p); }

function gotoNode(id) {
  nodeId = id;
  node = TREE[id];
  lineIdx = -1;
  hovered = -1;
  curChoices = [];
  mt = { ...POSE };
  sceneSounds(id);
  if (node.pose) pose(node.pose);
  if (id === "sure") pose({ scale: min(1.3, 1.08 + 0.06 * sureN), eyeOpen: max(0.35, 0.7 - 0.08 * sureN) });
  if (node.heart) startHeart();
  retire(replyL); replyL = [];
  if (node.say.length) nextLine();
  else { retire(speechL); speechL = []; afterSay(); }
}

function retire(letters) {
  for (const L of letters) { L.fadeOut = true; L.shake = 0; oldL.push(L); }
}

function nextLine() {
  lineIdx++;
  const raw = node.say[lineIdx];
  lineOpt = typeof raw === "string" ? { text: raw } : raw;
  if (lineOpt.pose) pose(lineOpt.pose);
  if (lineOpt.quake) quake = lineOpt.quake;
  retire(speechL);
  const role = lineOpt.role || "prompt";
  const now = millis(), sp = lineOpt.speed || 45;
  speechL = speechLetters(lineOpt, role);
  for (const L of speechL) { L.appear = now + 280 + L.i * sp; L.a = 0; L.shake = lineOpt.shake || 0; }
  talkUntil = now + 280 + lineOpt.text.length * sp;
  tLineEnd = talkUntil + (lineOpt.hold === undefined ? 750 : lineOpt.hold);
  phase = "saying";
}

function speechLetters(opt, role) {
  const y = lineY(opt), want = PFS * (opt.mul || 1);
  // lines at the top of the screen grow downward, the rest grow upward
  return blockLetters(opt.text, role, want, y, !!opt.top);
}
function lineY(opt) { return opt.top ? fieldSayY() : opt.mid ? height * 0.5 : speechY; }

// rebuild the current line after a resize or a font load
function relayLine() {
  if (!speechL.length || !lineOpt) return;
  const role = lineOpt.role || "prompt";
  const old = speechL;
  speechL = speechLetters(lineOpt, role);
  speechL.forEach((L, j) => { if (old[j]) { L.appear = old[j].appear; L.a = old[j].a; L.shake = old[j].shake; } });
}

function afterSay() {
  const now = millis();
  if (nodeId === "sure") { curChoices = sureChoices(); phase = "choosing"; choiceAlpha = 0; }
  else if (node.choices) {
    curChoices = node.choices.map(([label, next]) => ({ label, next, scale: 1 }));
    phase = "choosing"; choiceAlpha = 0;
  }
  else if (node.input) { phase = "input"; secretInput.value(""); secretInput.elt.focus(); }
  else if (node.field) { phase = "seeking"; tSeek = now; }
  else if (node.flowers) startFlowers();
  else if (node.voice) phase = "voice";
  else if (node.cry) startCry();
  else { phase = "done"; tDone = now; }
}

// "Are you sure?" — every Yes makes Yes smaller and No bigger
function sureChoices() {
  const list = [
    { label: "Yes", next: "sure", scale: pow(0.72, sureN) },
    { label: "No", next: "secret", scale: min(1.9, pow(1.18, sureN + maybeN)) },
  ];
  if (sureN + maybeN > 0) list.push({ label: "Maybe", next: "sure", scale: pow(0.78, maybeN) });
  return list.filter((c) => c.scale > 0.32);
}

function choose(i) {
  if (phase !== "choosing" || !curChoices[i] || choiceAlpha < 0.5) return;
  uiClick();
  const c = curChoices[i];
  replyL = lineLetters(c.label, c.size, c.y + c.size * 0.5, "reply", c.tx);
  c.chosen = true;
  pendingNext = c;
  chosenAt = millis();
  phase = "chosen";
}

function finishChoice() {
  const c = pendingNext;
  if (nodeId === "sure" && c.next === "sure") {
    if (c.label === "Maybe") maybeN++; else sureN++;
    dropToHeap(speechL); // the old question falls onto the pile
    speechL = [];
  }
  gotoNode(c.next);
}

// ------------------------------------------------------------
function draw() {
  const now = millis();
  const dt = min(deltaTime, 50) / 16.67;
  drawBackground();

  // ease the mascot toward its target pose
  for (const k in mt) m[k] = lerp(m[k], mt[k], k === "alpha" && dissolved ? 0.06 : 0.045);

  update(now, dt);

  push();
  updateKeyboardShift();
  if (kbShift > 0.5) translate(0, -kbShift);
  if (quake > 0.01) { translate(random(-1, 1) * quake * 14, random(-1, 1) * quake * 14); quake *= 0.9; }

  drawLetters(heapL);
  drawFlowers(now, dt);
  drawParticles(dt, "dust");
  if (field) drawFieldScene(now, dt);
  else if (dark) drawDark(now, dt);
  else drawMascot(now);
  drawTears(now);
  drawLetters(heartL);
  drawQmarks(now);
  drawLetters(oldL);
  drawLetters(speechL);
  drawLetters(replyL);
  drawLetters(suckL);
  drawLetters(windL);
  drawChoices();
  drawInput(now);
  drawVoice(now);
  drawParticles(dt, "air");
  pop();

  drawHint(now);
  drawTitleText(now);
  drawMuteNote(now);
  updateMusic(now);
  setPointer(hovered >= 0 || hoverFlower >= 0 || hoverBubble || hoverMascot);
  drawSoundButton();
  if (pendingTap) { // a tap on a touch screen, now that we know what's under the finger
    pendingTap = false;
    press();
    if (touches.length === 0) parkPointer();
  }

  // fade between rounds
  if (fadeDir !== 0) {
    fade = constrain(fade + fadeDir * 0.035 * dt, 0, 1);
    if (fade >= 1 && fadeDir > 0) {
      if (fadeThen) { const next = fadeThen; fadeThen = null; next(); } else restart();
      fadeDir = -1;
    }
    if (fade <= 0) fadeDir = 0;
  }
  if (fade > 0) { noStroke(); fillRGB(BG_FADE_COLOR, fade); rect(0, 0, width, height); }
  updateScare(now);
  drawScare(now);
}

function update(now, dt) {
  // typing
  for (const L of speechL) L.a = constrain((now - L.appear) / 90, 0, 1);
  for (const L of oldL) L.a -= 0.09 * dt;
  oldL = oldL.filter((L) => L.a > 0);

  if (phase === "saying" && now > tLineEnd) {
    if (lineIdx + 1 < node.say.length) nextLine(); else afterSay();
  }
  if (phase === "chosen" && now > chosenAt + 650) finishChoice();
  if (phase === "titleOut" && now > titleT + TITLE_MOVE_MS) { titleMode = false; gotoNode("start"); }
  if (phase === "sucking" && now > tSuckEnd) { suckL = []; m.glow = 0.95; gotoNode("safe"); } // a softer flash as it keeps the secret
  if (phase === "playing" && now > tPlay + voiceSeconds * 1000 + 300) { voiceAmp = 0; phase = "done"; tDone = now; }
  if (phase === "fx" && now > tFx + fxDur) {
    if (toField) { toField = false; phase = "fading"; fadeThen = startField; fadeDir = 1; }
    else { phase = "done"; tDone = now; }
  }
  if (phase === "found" && now > foundT + 1900) gotoNode("found");
  updateFieldSparks(now, dt);

  updateHeap(dt);
  updateWind(now, dt);
  updateSuck(now);
  updateHeart(now);
  updateCry(now);

  // pastel flakes come off while it doubts itself
  if (m.flake > 0.2 && m.alpha > 0.1 && random() < 0.6 * m.flake * dt) {
    const p = random(bodyPts), s = m.scale;
    parts.push({
      kind: "flake", x: cx + p.nx * mW * s, y: mY + p.ny * mH * s, c: p.c,
      vx: p.nx * random(1, 3.5), vy: p.ny * random(1, 3.5) - 0.3, a: 1, sz: random(3, 6),
    });
  }

  // pollen rises from a flower in bloom
  if (now < bloomUntil && random() < 0.5 * dt) {
    const f = flowers.find((f) => f.bloom);
    if (f && f.head) {
      parts.push({
        kind: "pollen", x: f.head.x + random(-1, 1) * f.R, y: f.head.y + random(-1, 1) * f.R, c: POLLEN_COLOR,
        vx: random(-0.4, 0.4), vy: random(-1.4, -0.4), a: 1, sz: random(2, 4.5), seed: random(100),
      });
    }
  }
}

// ------------------------------------------------------------
// THE MASCOT
// ------------------------------------------------------------
function drawMascot(now) {
  if (m.alpha < 0.01) return;
  const ctx = drawingContext;

  // blinking
  if (now > nextBlink) { blinkT = now; nextBlink = now + random(2500, 6000); }
  const blink = now - blinkT < 140 ? 0.1 : 1;
  const breathSlow = 0.5 + 0.5 * sin((now / 8000) * TWO_PI); // one breath every 8 seconds
  const glow = m.glow + m.breathe * breathSlow * 0.45; // the slow breathing pulse
  const s = m.scale * (1 + sin(now * 0.0018) * 0.012 + m.breathe * breathSlow * 0.035);

  const P = mascotPlace(now);
  push();
  translate(P.x, P.y + sin(now * 0.0011) * mH * 0.008 * P.k);
  rotate(m.rot + sin(now * 0.0021) * m.sway * 0.09);
  scale(s * P.k);

  // soft halo behind
  noStroke();
  let g = ctx.createRadialGradient(0, 0, mH * 0.1, 0, 0, mH * 0.78);
  g.addColorStop(0, `rgba(255,240,200,${(0.1 + 0.28 * glow) * m.alpha * P.halo})`);
  g.addColorStop(1, "rgba(255,240,200,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-mH, -mH, mH * 2, mH * 2);

  // body
  ctx.save();
  ctx.globalAlpha = constrain(m.alpha, 0, 1);
  const night = field && !found ? HIDDEN_BRIGHTNESS : 1;
  if ((m.sat < 0.98 || night < 1) && "filter" in ctx) ctx.filter = `saturate(${round(m.sat * 100)}%) brightness(${round(night * 100)}%)`;
  image(bodyImg, -mW / 2, -mH / 2, mW, mH);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = constrain(m.alpha, 0, 1);

  // warm glow in its center
  const gx = (0.49 - 0.5) * mW, gy = (0.55 - 0.5) * mH;
  ctx.globalCompositeOperation = "lighter";
  g = ctx.createRadialGradient(gx, gy, 0, gx, gy, mH * 0.3);
  g.addColorStop(0, `rgba(255,190,70,${constrain(0.5 * glow, 0, 0.8)})`);
  g.addColorStop(1, "rgba(255,190,70,0)");
  ctx.fillStyle = g;
  ctx.fillRect(gx - mH * 0.3, gy - mH * 0.3, mH * 0.6, mH * 0.6);
  ctx.globalCompositeOperation = "source-over";

  // blush under the eyes
  if (m.blush > 0.02) {
    for (const E of [MASCOT.eyeL, MASCOT.eyeR]) {
      const bx = (E.x - 0.5) * mW + (E === MASCOT.eyeL ? -1 : 1) * mW * 0.04, by = (E.y - 0.5) * mH + mH * 0.075;
      g = ctx.createRadialGradient(bx, by, 0, bx, by, mH * 0.07);
      g.addColorStop(0, `rgba(255,110,150,${0.6 * m.blush})`);
      g.addColorStop(1, "rgba(255,110,150,0)");
      ctx.fillStyle = g;
      ctx.fillRect(bx - mH * 0.07, by - mH * 0.07, mH * 0.14, mH * 0.14);
    }
  }

  // eyes
  const open = max(0.07, m.eyeOpen * blink);
  for (const [E, img] of [[MASCOT.eyeL, eyeLImg], [MASCOT.eyeR, eyeRImg]]) {
    push();
    translate((E.x - 0.5) * mW, (E.y - 0.5) * mH + m.lookY * mH * 0.022);
    scale(1, open);
    image(img, (-E.w * mW) / 2, (-E.h * mH) / 2, E.w * mW, E.h * mH);
    pop();
  }

  // mouth moves while it talks
  const talking = now < talkUntil ? 0.5 + 0.5 * sin(now * 0.025) : 0;
  const ms = 1 + talking * 0.6 + voiceAmp * 1.6 + clipMouth() * 1.4;
  push();
  translate((MASCOT.mouth.x - 0.5) * mW, (MASCOT.mouth.y - 0.5) * mH + m.lookY * mH * 0.01);
  scale(1 + (ms - 1) * 0.4, ms);
  image(mouthImg, (-MASCOT.mouth.w * mW) / 2, (-MASCOT.mouth.h * mH) / 2, MASCOT.mouth.w * mW, MASCOT.mouth.h * mH);
  pop();

  ctx.restore();
  pop();
}

// ------------------------------------------------------------
// LETTERS
// ------------------------------------------------------------
function drawLetters(letters) {
  noStroke();
  textAlign(CENTER, CENTER);
  for (const L of letters) {
    if (L.a <= 0.003) continue;
    fillRGB(S[L.role].color, min(1, L.a));
    useWeight(S[L.role]);
    textSize(L.size);
    const k = (L.shake * L.size) / 50;
    push();
    translate(L.x + random(-k, k), L.y + random(-k, k));
    rotate(L.rot);
    const q = L.squash * 0.18;
    scale((1 + q) * L.sc, (1 - q) * L.sc);
    text(L.ch, 0, 0);
    pop();
  }
}

// old questions drop and pile up at the bottom of the screen
function dropToHeap(letters) {
  const now = millis();
  letters.forEach((L, j) => {
    L.t = now + j * 45 + random(40);
    L.vx = random(-1, 1) * width * 0.007; // scatter so the pile spreads out
    L.vr = random(-0.07, 0.07);
    L.shake = 0;
    heapL.push(L);
  });
}

function updateHeap(dt) {
  const now = millis();
  for (const L of heapL) {
    L.squash *= 0.82;
    if (now < L.t || L.rest) continue;
    L.a = lerp(L.a, 0.5, 0.03);
    const g = 0.5 * (L.size / 50), hh = L.size * 0.37, hw = L.w / 2;
    L.vy += g * dt;
    L.x += L.vx * dt;
    L.y += L.vy * dt;
    L.rot += L.vr * dt;
    if (L.x < M * 0.5 + hw) { L.x = M * 0.5 + hw; L.vx *= -0.5; }
    if (L.x > width - M * 0.5 - hw) { L.x = width - M * 0.5 - hw; L.vx *= -0.5; }
    const ground = floorY - pileAt(L.x - hw * 0.7, L.x + hw * 0.7) - hh;
    if (L.y >= ground) {
      L.y = ground;
      L.squash = 1;
      if (L.vy > 3.5) {
        L.vy *= -0.3; L.vx *= 0.6; L.vr = random(-0.12, 0.12);
      } else {
        const hC = pileAt(L.x - hw * 0.7, L.x + hw * 0.7);
        const hL = pileAt(L.x - hw - binW, L.x - hw);
        const hR = pileAt(L.x + hw, L.x + hw + binW);
        if (hC - min(hL, hR) > hh * 0.7 && L.rolls < 30) {
          L.x += (hL < hR ? -1 : 1) * binW;
          L.rot += (hL < hR ? -1 : 1) * 0.3;
          L.vy = 0;
          L.rolls++;
        } else {
          L.rest = true;
          L.vy = L.vx = L.vr = 0;
          addToPile(L.x - hw * 0.85, L.x + hw * 0.85, floorY - (L.y - hh * 0.85));
        }
      }
    }
  }
}
function pileAt(x0, x1) {
  let h = 0;
  for (let b = max(0, floor(x0 / binW)); b <= min(pile.length - 1, floor(x1 / binW)); b++) h = max(h, pile[b]);
  return h;
}
function addToPile(x0, x1, h) {
  for (let b = max(0, floor(x0 / binW)); b <= min(pile.length - 1, floor(x1 / binW)); b++) pile[b] = max(pile[b], h);
}

// letters carried off by the wind
function updateWind(now, dt) {
  for (const L of windL) {
    if (now < L.t) continue;
    L.vx += (0.07 + noise(L.seed, now * 0.0005) * 0.06) * dt;
    L.vy += (noise(L.seed + 40, now * 0.0006) - 0.52) * 0.12 * dt;
    L.x += L.vx * dt;
    L.y += L.vy * dt;
    L.rot += L.vr * dt;
  }
  windL = windL.filter((L) => L.x < width + 80);
}

// ------------------------------------------------------------
// CHOICES
// ------------------------------------------------------------
function drawChoices() {
  const target = phase === "choosing" ? 1 : 0;
  choiceAlpha = lerp(choiceAlpha, target, target ? 0.08 : 0.2);
  hovered = -1;
  if (choiceAlpha < 0.01 || !curChoices.length) return;

  // measure
  useWeight(S.choice);
  let widest = 0;
  for (const c of curChoices) {
    c.size = choiceFS * c.scale;
    textSize(c.size);
    c.w = textWidth(c.label);
    widest = max(widest, c.w);
  }
  const numW = S.number.show ? choiceFS * 1.8 : 0;
  const left = cx - (widest + numW) / 2;

  textAlign(LEFT, TOP);
  noStroke();
  let y = choicesY;
  if (S.label.show) {
    useWeight(S.label);
    textSize(choiceFS * 0.8);
    fillRGB(S.label.color, choiceAlpha);
    text("Reply", left, y);
    y += choiceFS * 1.6;
  }

  curChoices.forEach((c, i) => {
    c.x = left; c.tx = left + numW; c.y = y;
    const over = phase === "choosing" &&
      mouseX > left - 8 && mouseX < c.tx + c.w + 8 && mouseY > y - 6 && mouseY < y + c.size + 6;
    if (over) hovered = i;
    if (!(c.chosen && phase !== "choosing")) {
      useWeight(S.choice);
      textSize(c.size);
      fillRGB(over ? S.hover.color : S.choice.color, choiceAlpha);
      text(c.label, c.tx, y);
    }
    if (S.number.show) {
      useWeight(S.number);
      textSize(min(c.size, choiceFS));
      fillRGB(over ? S.hover.color : S.number.color, choiceAlpha);
      text(i + 1, left, y + (c.size - min(c.size, choiceFS)) * 0.5);
    }
    if (over) {
      strokeRGB(S.hover.color, choiceAlpha);
      strokeWeight(1);
      line(c.tx, y + c.size * 1.1, c.tx + c.w, y + c.size * 1.1);
      noStroke();
    }
    y += c.size * 1.7;
  });
}

function drawHint(now) {
  const target = S.hint.show && phase === "done" && now - tDone > 900 ? 1 : 0;
  hintAlpha = lerp(hintAlpha, target, 0.05);
  if (hintAlpha < 0.01) return;
  noStroke();
  useWeight(S.hint);
  textSize(13 * UI);
  textAlign(CENTER, TOP);
  fillRGB(S.hint.color, hintAlpha);
  text(IS_TOUCH ? "tap to begin again" : "click or press space to begin again", width / 2, M * 0.4);
}

// ------------------------------------------------------------
// THE SECRET — typed text is swallowed, never stored
// ------------------------------------------------------------
function inputLayout(str) {
  const { size, lines } = wrapText(str || "(type…)", S.reply, PFS * 0.8);
  const lh = size * 1.15;
  return { size, y: choicesY + PFS * 0.9, lines, lh, bottom: choicesY + PFS * 0.9 + (lines.length - 1) * lh };
}

function drawInput(now) {
  if (phase !== "input") return;
  const v = secretInput.value();
  const { size, y, lines, lh, bottom } = inputLayout(v);
  noStroke();
  textAlign(CENTER, CENTER);
  useWeight(S.reply);
  textSize(size);
  const typing = !IS_TOUCH || document.activeElement === secretInput.elt;
  const ph = typing ? "(type…)" : "(tap to type)";
  if (v) { fillRGB(S.reply.color); lines.forEach((ln, k) => text(ln.str, cx, y + k * lh)); }
  else { fillRGB(S.label.color, 0.7); text(ph, cx, y); }
  // blinking cursor, after the last line
  if (typing && floor(now / 530) % 2 === 0) {
    const last = v ? lines[lines.length - 1].str : "";
    const w = v ? textWidth(last) : 0;
    fillRGB(S.reply.color);
    rect(v ? cx + w / 2 + 3 : cx - textWidth(ph) / 2 - 6, bottom - size * 0.45, max(1.5, size * 0.05), size * 0.9);
  }
  doneBox = null;
  if (IS_TOUCH) {
    // a "done" button, since there's no Enter key to hint at
    if (!v.trim()) return;
    useWeight(S.choice);
    textSize(18 * UI);
    const w = textWidth("done") + 36 * UI, h = 38 * UI, bx = cx - w / 2, by = bottom + size * 0.8;
    noFill();
    stroke(...S.reply.color, 200);
    strokeWeight(1.5);
    rect(bx, by, w, h, h / 2);
    noStroke();
    fillRGB(S.reply.color);
    text("done", cx, by + h / 2 - 1);
    doneBox = { x: bx, y: by - kbShift, w, h }; // where it is on screen
    return;
  }
  if (S.hint.show) {
    useWeight(S.hint);
    textSize(13 * UI);
    fillRGB(S.hint.color, 0.8);
    text("press enter when you're done", cx, bottom + size * 1.1);
  }
}

function submitSecret() {
  const v = secretInput.value().trim();
  if (phase !== "input" || !v) return;
  const now = millis();
  const { y } = inputLayout(v);
  suckL = blockLetters(v, "reply", PFS * 0.8, y, true);
  suckL.forEach((L, k) => { L.t = now + 250 + k * 28; L.sx = L.x; L.sy = L.y; });
  tSuckEnd = now + 250 + suckL.length * 28 + 1100;
  secretInput.value(""); // the words are gone for good
  secretInput.elt.blur();
  phase = "sucking";
}

function updateSuck(now) {
  const tx = cx, ty = mY + mH * 0.05;
  for (const L of suckL) {
    const p = constrain((now - L.t) / 950, 0, 1);
    if (p <= 0) continue;
    const e = p * p * p;
    const ang = L.seed + p * 5, r = (1 - p) * sin(p * PI) * 60;
    L.x = lerp(L.sx, tx, e) + cos(ang) * r;
    L.y = lerp(L.sy, ty, e) + sin(ang) * r;
    L.sc = 1 - 0.85 * p;
    L.rot = p * 3 * (L.seed % 2 < 1 ? 1 : -1);
    L.a = 1 - pow(p, 4);
    if (p >= 1 && !L.gone) { L.gone = true; m.glow = min(m.glow + 0.03, 0.9); }
  }
}

// ------------------------------------------------------------
// THE HEART — your answer's letters arrange into a heart
// ------------------------------------------------------------
function startHeart() {
  const src = replyL.length ? replyL : lineLetters("love", choiceFS, speechY, "reply");
  // evenly spaced points along a heart curve around the mascot
  const pts = [], N = 46;
  const curve = [];
  for (let i = 0; i <= 400; i++) {
    const t = (i / 400) * TWO_PI;
    curve.push([16 * pow(sin(t), 3), -(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t))]);
  }
  const len = [0];
  for (let i = 1; i < curve.length; i++) len.push(len[i - 1] + dist(curve[i][0], curve[i][1], curve[i - 1][0], curve[i - 1][1]));
  let j = 0;
  for (let k = 0; k < N; k++) {
    const target = (k / N) * len[len.length - 1];
    while (len[j] < target) j++;
    pts.push(curve[j]);
  }
  const hh = min(mH * 0.62, mY - 24), hw = min(hh * 1.1, width * 0.46);
  const now = millis();
  heartL = pts.map((p, k) => {
    const from = src[k % src.length];
    return {
      ...from, shake: 0, fadeOut: false,
      role: "reply", size: max(14, choiceFS * 0.95),
      sx: from.x, sy: from.y,
      hx: (p[0] / 17) * hw, hy: ((p[1] - 2.5) / 14.5) * hh,
      t: now + 200 + k * 28, a: k < src.length ? 1 : 0, born: k >= src.length,
    };
  });
  replyL = [];
}

function updateHeart(now) {
  if (!heartL.length) return;
  const beat = 1 + 0.04 * pow(abs(sin(now * 0.0035)), 6); // heartbeat
  for (const L of heartL) {
    const p = easeInOutCubic(constrain((now - L.t) / 1400, 0, 1));
    L.x = lerp(L.sx, cx + L.hx * beat, p);
    L.y = lerp(L.sy, mY + L.hy * beat, p);
    if (L.born) L.a = min(1, p * 2);
  }
}

// ------------------------------------------------------------
// DOUBT — question marks crowd the screen
// ------------------------------------------------------------
function drawQmarks(now) {
  if (mt.qmarks > 0.5 && qm.length < 90 && random() < 0.35) {
    const x = random(width), y = random(height);
    const nearText = abs(x - cx) < min(width * 0.32, 330) && y > speechY - PFS;
    if (!nearText) {
      qm.push({ ch: random(["?", "?", "?", "!"]), x, y, size: random(PFS * 0.4, PFS * 1.7), rot: random(-0.5, 0.5), a: 0, ta: random(0.12, 0.55) });
    }
  }
  if (!qm.length) return;
  noStroke();
  textAlign(CENTER, CENTER);
  useWeight(S.shout);
  for (const q of qm) {
    q.a = lerp(q.a, mt.qmarks > 0.5 ? q.ta : 0, mt.qmarks > 0.5 ? 0.08 : 0.06);
    fillRGB(S.prompt.color, q.a);
    textSize(q.size);
    push();
    translate(q.x + random(-1.5, 1.5), q.y + random(-1.5, 1.5));
    rotate(q.rot);
    text(q.ch, 0, 0);
    pop();
  }
  if (mt.qmarks < 0.5) qm = qm.filter((q) => q.a > 0.01);
}

// ------------------------------------------------------------
// VOICE MESSAGE
// ------------------------------------------------------------
function voiceBox() {
  const w = min(520 * UI, width - 2 * M), h = 72 * UI;
  return { x: cx - w / 2, y: speechY - h / 2, w, h };
}

function drawVoice(now) {
  hoverBubble = false;
  if (!(phase === "voice" || phase === "playing" || (phase === "done" && nodeId === "voice"))) return;
  const b = voiceBox();
  const playing = phase === "playing";
  const p = playing ? constrain((now - tPlay) / (voiceSeconds * 1000), 0, 1) : phase === "done" ? 1 : 0;
  hoverBubble = phase === "voice" && mouseX > b.x && mouseX < b.x + b.w && mouseY > b.y && mouseY < b.y + b.h;

  // bubble
  strokeRGB(S.prompt.color, hoverBubble ? 0.9 : 0.45);
  strokeWeight(1.2);
  fill(255, hoverBubble ? 46 : 28);
  rect(b.x, b.y, b.w, b.h, b.h / 2);

  // play / pause button
  noStroke();
  fillRGB(S.reply.color);
  const bx = b.x + b.h / 2, by = b.y + b.h / 2;
  if (playing) { rect(bx - 7, by - 9, 5, 18, 1); rect(bx + 2, by - 9, 5, 18, 1); }
  else triangle(bx - 6, by - 10, bx - 6, by + 10, bx + 11, by);

  // waveform
  const x0 = b.x + b.h + 4, x1 = b.x + b.w - 62, n = voiceBars.length, step = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const played = i / n < p;
    const live = playing && floor(p * n) === i ? 1.25 : 1;
    const hgt = voiceBars[i] * b.h * 0.6 * live;
    fillRGB(played ? S.reply.color : S.number.color, played ? 1 : 0.55);
    rect(x0 + i * step, by - hgt / 2, max(2, step * 0.55), hgt, 2);
  }
  voiceAmp = playing ? (voiceAnalyser ? voiceLevel() : voiceBars[min(n - 1, floor(p * n))] * (0.6 + 0.4 * sin(now * 0.03))) : 0;

  // time
  useWeight(S.number);
  textSize(14 * UI);
  textAlign(RIGHT, CENTER);
  fillRGB(S.number.color);
  const sec = ceil(playing ? voiceSeconds * (1 - p) : voiceSeconds);
  text(floor(sec / 60) + ":" + nf(sec % 60, 2), b.x + b.w - 20, by);

  if (phase === "voice" && S.hint.show) {
    useWeight(S.hint);
    textSize(13 * UI);
    textAlign(CENTER, TOP);
    fillRGB(S.hint.color, 0.8);
    text("press to listen", cx, b.y + b.h + 12);
  }
}

function playVoice() {
  if (phase !== "voice") return;
  phase = "playing";
  tPlay = millis();
  pose({ glow: 1, scale: 1.04 });
  uiClick();
  playVoiceRecording();
}

// ------------------------------------------------------------
// CRYING — tears run to the floor, then it crumbles to dust
// ------------------------------------------------------------
function startCry() {
  playSfx("cry");
  phase = "fx";
  tFx = cryT = millis();
  fxDur = 8200;
  dissolved = false;
  pose({ eyeOpen: 0.4, glow: 0.02, lookY: 1, scale: 0.96 });
}

function updateCry(now) {
  if (nodeId !== "cruel" || !cryT || dissolved || now - cryT < 3800) return;
  dissolved = true;
  pose({ alpha: 0 });
  const s = m.scale;
  for (const p of bodyPts) {
    parts.push({
      kind: "dust", x: cx + p.nx * mW * s, y: mY + p.ny * mH * s, c: p.c,
      vx: random(-0.5, 0.5) + p.nx * 0.8, vy: random(-0.5, 0.3), a: 0, sz: random(2.5, 5.5),
      t: now + (p.ny + 0.5) * 1500 + random(500),
      floor: floorY - random(0, 1) * (8 + 46 * cos(p.nx * PI)), // settles into a small mound
    });
  }
}

function drawTears(now) {
  if (nodeId !== "cruel" || !cryT) return;
  const t = (now - cryT) / 1000;
  const fall = constrain((t - 0.4) / 3, 0, 1);
  const a = dissolved ? max(0, 1 - (t - 3.8) / 1.5) : min(1, t / 0.6);
  if (a <= 0) return;
  noStroke();
  for (const E of [MASCOT.eyeL, MASCOT.eyeR]) {
    const ex = cx + (E.x - 0.5) * mW * m.scale, ey = mY + (E.y - 0.5) * mH * m.scale + mH * 0.02;
    const w = E.w * mW * 0.34;
    const len = (floorY - ey) * fall * fall;
    fillRGB(TEAR_COLOR, 0.75 * a);
    rect(ex - w / 2, ey, w, len + w, w / 2);
    // the drop at the end
    fillRGB(TEAR_COLOR, 0.95 * a);
    ellipse(ex, ey + len + w * 0.5, w * 1.5, w * 1.9);
  }
}

// ------------------------------------------------------------
// PARTICLES — flakes, dust and pollen
// ------------------------------------------------------------
function drawParticles(dt, layer) {
  const now = millis();
  noStroke();
  for (const p of parts) {
    if ((p.kind === "dust") !== (layer === "dust")) continue;
    if (p.kind === "flake") {
      p.vx *= 0.985; p.vy = p.vy * 0.985 + 0.012 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.a -= 0.007 * dt;
    } else if (p.kind === "pollen") {
      p.x += (p.vx + sin(now * 0.003 + p.seed) * 0.4) * dt; p.y += p.vy * dt; p.a -= 0.005 * dt;
    } else if (p.kind === "dust") {
      if (now < p.t) continue;
      p.a = min(1, p.a + 0.08);
      if (!p.rest) {
        p.vy += 0.22 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.y >= p.floor) { p.y = p.floor; p.rest = true; }
      }
    }
    if (p.a <= 0) continue;
    if (p.kind === "spark") { drawSpark(p, now, dt); continue; }
    fillRGB(p.c, p.a);
    rect(p.x, p.y, p.sz, p.sz);
  }
  if (layer === "air") parts = parts.filter((p) => p.a > 0 || p.kind === "dust");
}

// ------------------------------------------------------------
// FLOWERS — "My day is interesting." Three of your pastel flowers
// grow, and they are the three choices: one blooms, one loses its
// petals to the wind, one wilts and crumbles.
// Each drawing is cut into a head (the blossom) and a body (stem,
// leaves and roots) so the head can grow, droop or come apart.
// ------------------------------------------------------------
const DAY_FLOWERS = [
  // pivot: where the stem meets the roots; attach: where the stem meets the blossom;
  // center: middle of the blossom (all as 0–1 of the drawing's width and height)
  { body: "day-flower1-body.png", head: "day-flower1-head.png", pivot: [0.482, 0.76], attach: [0.47, 0.31], center: [0.632, 0.149] },
  { body: "day-flower2-body.png", head: "day-flower2-head.png", pivot: [0.495, 0.839], attach: [0.585, 0.3], center: [0.532, 0.162] },
  { body: "day-flower3-body.png", head: "day-flower3-head.png", pivot: [0.472, 0.86], attach: [0.535, 0.3], center: [0.591, 0.14] },
];
let dayImgs = [];

function preloadDayFlowers() {
  dayImgs = DAY_FLOWERS.map((d) => ({ body: loadImage(d.body), head: loadImage(d.head) }));
}

// gray copies for wilting, and the blossom broken into pastel crumbs
function setupDayFlowers() {
  const grayCopy = (img) => {
    const c = img.get();
    c.loadPixels();
    for (let i = 0; i < c.pixels.length; i += 4) {
      const v = 0.3 * c.pixels[i] + 0.59 * c.pixels[i + 1] + 0.11 * c.pixels[i + 2];
      c.pixels[i] = c.pixels[i + 1] = c.pixels[i + 2] = v * 0.85 + 20;
    }
    c.updatePixels();
    return c;
  };
  dayImgs.forEach((d) => {
    d.bodyGray = grayCopy(d.body);
    d.headGray = grayCopy(d.head);
    d.crumbs = [];
    d.head.loadPixels();
    const W = d.head.width, H = d.head.height, step = 6;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const k = (y * W + x) * 4;
        if (d.head.pixels[k + 3] > 140) {
          d.crumbs.push({ u: x / W, v: y / H, c: [d.head.pixels[k], d.head.pixels[k + 1], d.head.pixels[k + 2]] });
        }
      }
    }
  });
}

function startFlowers() {
  phase = "flowers";
  const now = millis();
  flowers = [0, 1, 2].map((i) => {
    const f = {
      i, seed: random(100), tGrow: now + i * 260, grow: 0,
      bloom: false, bloomA: 0, bloomT: 0, gray: 0, grayT: 0, bend: 0, bendT: 0,
      droop: 0, droopT: 0, big: 1, headA: 1, bits: [], head: null, R: 10,
    };
    placeFlower(f);
    return f;
  });
}

function placeFlower(f) {
  const img = dayImgs[f.i].body;
  const gap = min(width * 0.24, 240);
  const room = floorY - (speechY + PFS * 0.9);
  f.x = cx + (f.i - 1) * gap;
  f.h = constrain(room * 0.98, 90, 260) * [0.96, 1, 0.92][f.i];
  f.w = (img.width / img.height) * f.h;
  f.R = f.h * 0.12;
}

// where a point of the blossom (u, v of the head drawing) is on screen right now
function headPoint(f, u, v) {
  const D = DAY_FLOWERS[f.i], w = f.w, h = f.h;
  const s = (1 + 0.32 * f.bloomA) * f.big;
  const dx = (u - D.attach[0]) * w * s, dy = (v - D.attach[1]) * h * s;
  const rx = dx * cos(f.droop) - dy * sin(f.droop), ry = dx * sin(f.droop) + dy * cos(f.droop);
  let X = (D.attach[0] - D.pivot[0]) * w + rx, Y = (D.attach[1] - D.pivot[1]) * h + ry;
  const g = 1 - pow(1 - f.grow, 3);
  X *= 0.6 + 0.4 * g; Y *= g;
  X += tan(-f.lean) * Y;
  return { x: f.px + X, y: f.py + Y };
}

function chooseFlower(i) {
  if (phase !== "flowers" || !flowers[i] || flowers[i].grow < 0.9) return;
  uiClick();
  const now = millis(), f = flowers[i];
  phase = "fx";
  tFx = now;

  if (i === 0) {
    // BLOOM — it opens up and glows, and the others follow
    f.bloom = true; f.bloomT = 1;
    flowers.forEach((o) => { if (o !== f) o.tOpen = now + 1100 + random(500); });
    bloomUntil = now + 6500;
    pose({ glow: 1.1, scale: 1.07, blush: 0.7 });
    playSfx("bloom");
    fxDur = 4500;
  }
  if (i === 1) {
    // WIND — the blossoms come apart and blow away, with the words
    windOn = true;
    playSfx("wind");
    flowers.forEach((o, n) => crumble(o, now + 700 + (o === f ? 0 : 900 + n * 300), "wind"));
    for (const L of speechL) {
      L.t = now + 500 + random(1600);
      L.vx = random(1, 3); L.vy = random(-1, 0.6); L.vr = random(-0.06, 0.06);
      windL.push(L);
    }
    speechL = [];
    pose({ sway: 1, rot: 0.1, eyeOpen: 0.5, glow: 0.4 });
    fxDur = 6000;
  }
  if (i === 2) {
    // DIE — it bends, its blossom hangs and turns gray, then crumbles to the ground
    playSfx("wilt");
    f.dying = true; f.bendT = 0.32; f.droopT = 2.0; f.grayT = 1;
    crumble(f, now + 3400, "fall");
    flowers.forEach((o) => { if (o !== f) o.grayT = 0.35; });
    pose({ lookY: 1, glow: 0.03, scale: 0.96, sat: 0.7, eyeOpen: 0.6 });
    fxDur = 7000;
    toField = true; // then the flower field appears
  }
}

// schedule the blossom to break into pastel crumbs
function crumble(f, t0, how) {
  f.crumbAt = t0;
  f.crumbHow = how;
  f.crumbDur = how === "wind" ? 1800 : 2200;
}

function releaseCrumbs(f, now) {
  if (!f.crumbAt || now < f.crumbAt || f.crumbsOut) return;
  f.crumbsOut = true;
  const D = dayImgs[f.i];
  for (const c of D.crumbs) {
    const p = headPoint(f, c.u, c.v);
    const delay = f.crumbHow === "wind" ? (1 - c.u) * 1200 + random(500) : random(0, 1800);
    f.bits.push({
      x: p.x, y: p.y, c: c.c, t: now + delay, sz: random(3, 6) * (f.h / 220), a: 1, seed: random(100),
      vx: f.crumbHow === "wind" ? random(2, 5) : random(-0.4, 0.4), vy: f.crumbHow === "wind" ? random(-1.6, 0.4) : 0,
      floor: floorY - random(0, 6),
    });
  }
}

function drawFlowers(now, dt) {
  hoverFlower = -1;
  if (!flowers.length) return;
  const ctx = drawingContext;
  for (const f of flowers) {
    if (now < f.tGrow) continue;
    const D = DAY_FLOWERS[f.i], I = dayImgs[f.i];
    f.grow = min(1, f.grow + 0.012 * dt);
    if (f.tOpen && now > f.tOpen) { f.bloomT = 0.5; f.tOpen = 0; }
    f.bloomA = lerp(f.bloomA, f.bloomT, 0.04);
    f.bend = lerp(f.bend, f.bendT, 0.012);
    f.droop = lerp(f.droop, f.droopT, 0.015);
    f.gray = lerp(f.gray, f.grayT, 0.012);
    releaseCrumbs(f, now);
    if (f.crumbsOut) f.headA = max(0, 1 - (now - f.crumbAt) / f.crumbDur);

    const g = 1 - pow(1 - f.grow, 3);
    const windSway = windOn ? 0.22 + 0.12 * sin(now * 0.004 + f.seed) : 0;
    f.lean = f.bend + windSway + sin(now * 0.0015 + f.seed) * 0.03;
    f.px = f.x;
    f.py = floorY - (1 - D.pivot[1]) * f.h;

    // hover
    const left = f.px - D.pivot[0] * f.w, right = left + f.w;
    const over = phase === "flowers" && f.grow > 0.9 && mouseX > left && mouseX < right && mouseY > floorY - f.h && mouseY < floorY;
    if (over) hoverFlower = f.i;
    f.big = lerp(f.big, over ? 1.1 : 1, 0.1);

    push();
    translate(f.px, f.py);
    shearX(-f.lean);
    scale(0.6 + 0.4 * g, g);
    // body (crossfades to gray as it wilts)
    const bx = -D.pivot[0] * f.w, by = -D.pivot[1] * f.h;
    ctx.globalAlpha = g * (1 - f.gray);
    if (ctx.globalAlpha > 0.01) image(I.body, bx, by, f.w, f.h);
    ctx.globalAlpha = g * f.gray;
    if (ctx.globalAlpha > 0.01) image(I.bodyGray, bx, by, f.w, f.h);
    // head: grows when it blooms, droops when it dies
    if (f.headA > 0.01) {
      push();
      translate((D.attach[0] - D.pivot[0]) * f.w, (D.attach[1] - D.pivot[1]) * f.h);
      rotate(f.droop);
      const s = (1 + 0.32 * f.bloomA) * f.big;
      scale(s);
      const hx = -D.attach[0] * f.w, hy = -D.attach[1] * f.h;
      ctx.globalAlpha = g * f.headA * (1 - f.gray);
      if (ctx.globalAlpha > 0.01) image(I.head, hx, hy, f.w, f.h);
      ctx.globalAlpha = g * f.headA * f.gray;
      if (ctx.globalAlpha > 0.01) image(I.headGray, hx, hy, f.w, f.h);
      if (f.bloomA > 0.05) {
        // a soft glow when it blooms
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.22 * f.bloomA * f.headA;
        image(I.head, hx, hy, f.w, f.h);
        ctx.globalCompositeOperation = "source-over";
      }
      pop();
    }
    ctx.globalAlpha = 1;
    pop();

    f.head = headPoint(f, D.center[0], D.center[1]);

    // crumbs of the blossom
    noStroke();
    for (const b of f.bits) {
      if (now < b.t || b.a <= 0) continue;
      if (f.crumbHow === "wind") {
        b.vx += 0.05 * dt;
        b.vy += (noise(b.seed, now * 0.0008) - 0.5) * 0.2 * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.x > width + 20) b.a = 0;
      } else if (!b.rest) {
        b.vy += 0.15 * dt;
        b.x += (b.vx + sin(now * 0.004 + b.seed) * 0.3) * dt; b.y += b.vy * dt;
        if (b.y >= b.floor) { b.y = b.floor; b.rest = true; }
      }
      const col = b.c.map((v) => lerp(v, 150, f.gray));
      fillRGB(col, b.a);
      rect(b.x, b.y, b.sz, b.sz);
    }

    // number
    if (S.number.show && phase === "flowers") {
      useWeight(S.number);
      textSize(choiceFS * 0.8);
      textAlign(CENTER, BOTTOM);
      fillRGB(over ? S.hover.color : S.number.color, g);
      text(f.i + 1, left - 6, floorY - 2);
    }
  }
  noStroke();
}

// ------------------------------------------------------------
// INPUT
// ------------------------------------------------------------
function mousePressed() {
  if (millis() - lastTouch < 900) return; // already handled as a tap
  press();
}
function press() {
  if (scareT) return; // nothing to click during the jumpscare
  if (phase === "title") return beginFromTitle();
  if (fadeDir !== 0) return;
  if (phase === "done") { fadeDir = 1; return; }
  if (phase === "choosing" && hovered >= 0) choose(hovered);
  else if (phase === "flowers" && hoverFlower >= 0) chooseFlower(hoverFlower);
  else if (phase === "voice" && hoverBubble) playVoice();
  else if (phase === "seeking") fieldClick();
  else if (phase === "input") secretInput.elt.focus();
}

// ---- touch screens ----
// A tap is acted on when the finger lifts (that's also what lets a phone play
// sound and open its keyboard). Returning false stops the page from scrolling,
// zooming or pulling to refresh.
function touchStarted() { lastTouch = millis(); return false; }
function touchMoved() { lastTouch = millis(); return false; }
function touchEnded() {
  lastTouch = millis();
  if (touches.length > 0) return false; // another finger is still down
  ensureAudio(); // unlock sound inside the tap
  if (overSoundButton()) { toggleMute(); parkPointer(); return false; }
  if (phase === "input" && !scareT && fadeDir === 0) {
    if (doneBox && overBox(doneBox)) submitSecret();
    else secretInput.elt.focus(); // opens the phone keyboard
    return false;
  }
  if (phase === "title") { beginFromTitle(); parkPointer(); return false; }
  pendingTap = true; // handled in draw(), once hover is known for this spot
  return false;
}
// after a tap there is no pointer left on screen, so nothing stays "hovered"
function parkPointer() { mouseX = mouseY = pmouseX = pmouseY = -9999; }
function overBox(b) { return mouseX > b.x - 8 && mouseX < b.x + b.w + 8 && mouseY > b.y - 8 && mouseY < b.y + b.h + 8; }

// slide everything up so the secret isn't hidden behind the phone keyboard
function updateKeyboardShift() {
  let target = 0;
  const vv = window.visualViewport;
  if (IS_TOUCH && vv && phase === "input" && document.activeElement === secretInput.elt) {
    const bottom = inputLayout(secretInput.value()).bottom + PFS * 1.6 + 50 * UI; // text + done button
    target = constrain(bottom - (vv.height + vv.offsetTop), 0, height * 0.6);
  }
  kbShift = lerp(kbShift, target, 0.15);
}

// a small sound on/off button, phones only (laptops have the M key)
function soundButton() { return { x: width - 34 * UI, y: height - 34 * UI, r: 22 * UI }; }
function overSoundButton() {
  if (!IS_TOUCH || phase === "title" || phase === "titleOut" || scareT) return false;
  const b = soundButton();
  return dist(mouseX, mouseY, b.x, b.y) < b.r + 6;
}
function drawSoundButton() {
  if (!IS_TOUCH || phase === "title" || phase === "titleOut" || scareT) return;
  const b = soundButton(), c = S.hint.color, s = 0.75;
  push();
  translate(b.x, b.y);
  scale(UI);
  noStroke();
  fill(...c, 150 * s);
  // speaker
  rect(-9, -4, 5, 8, 1);
  quad(-5, -4, 2, -9, 2, 9, -5, 4);
  noFill();
  stroke(...c, 150 * s);
  strokeWeight(1.6);
  if (muted) {
    line(6, -4, 13, 4);
    line(13, -4, 6, 4);
  } else {
    arc(3, 0, 10, 10, -PI / 3, PI / 3);
    arc(3, 0, 18, 18, -PI / 3, PI / 3);
  }
  pop();
}

function keyPressed() {
  if (scareT) return;
  if (phase === "title") return beginFromTitle();
  if (fadeDir !== 0) return;
  if (phase === "input") { if (keyCode === ENTER) submitSecret(); return; }
  if (key === "m" || key === "M") return toggleMute();
  if (["1", "2", "3"].includes(key)) {
    const i = int(key) - 1;
    if (phase === "choosing") choose(i);
    else if (phase === "flowers") chooseFlower(i);
    else if (phase === "voice" && i === 0) playVoice();
  }
  if (keyCode === ENTER && phase === "voice") playVoice();
  if ((key === " " || key === "r" || key === "R") && phase === "done") fadeDir = 1;
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - pow(-2 * x + 2, 3) / 2;
}

// ------------------------------------------------------------
// FLOWER FIELD — after the third flower dies, the creature hides
// in a field at night. Move through the grass to part it, click
// to look. The dark star hiding in the field leads somewhere else.
// The grass, flowers, moon and dark star are your pastel drawings.
// ------------------------------------------------------------
const FIELD_FLOWERS = [
  // file, and where its stem meets the ground (0 = left edge, 1 = right edge)
  ["flower-yellow.png", 0.645],
  ["flower-orange.png", 0.273],
  ["flower-pink.png", 0.386],
  ["flower-red.png", 0.571],
  ["flower-blue.png", 0.901],
];
const GRASS_PIECES = 5;          // how many clumps the grass drawing is cut into
const NIGHT = [8, 8, 52];        // color far-away things fade toward
const SKY_TOP = [6, 6, 40];      // sky color at the top of the screen
const GROUND = [[16, 40, 78], [20, 62, 66]]; // ground under the grass: far, near
// how hard the hide-and-seek is
const GRASS_DENSITY = 950;       // smaller = denser grass (more clumps), but heavier to draw
const FIELD_TUFTS = 16;          // tall tufts: one hides the creature, one the dark star, the rest are decoys
const PEEK_HEIGHT = 0;           // how far they rise when the cursor is near (0 = they stay still)
const PEEK_RANGE = 0.8;          // how close the cursor must be before they rise
const FIELD_GLINTS = false;      // true = a little glint gives away the creature now and then
const HIDDEN_BRIGHTNESS = 0.72;  // the creature is dimmed by the night while hidden
const HINT_AFTER_MS = 15000;     // when "move through the grass, click to look" appears
const SPARK_COLORS = [[255, 246, 200], [255, 204, 241], [214, 236, 255], [255, 255, 255]];

let grassImg, moonImg, blobImg, flowerImgs = [];
let grassSprites = [], flowerSprites = []; // [piece][depth level]

let field = null, found = false, foundT = 0, tSeek = 0, toField = false, fadeThen = null;
let hoverMascot = false, nextClue = 0, seekHintA = 0, lostT = 0;
let dark = null; // the "lost" route: darkness and ASCII stars

function preloadField() {
  grassImg = loadImage("grass.png");
  moonImg = loadImage("moon.png");
  blobImg = loadImage("blob.png");
  flowerImgs = FIELD_FLOWERS.map(([file]) => loadImage(file));
}

// cut the grass drawing into clumps with soft sides, and make darker
// copies of every piece for the back of the field
function setupFieldSprites() {
  const levels = [0.35, 0.6, 0.88];
  // smaller copies draw faster
  grassImg.resize(0, 220);
  flowerImgs.forEach((img) => img.resize(0, 150));
  const shadeCopy = (img, f) => {
    const c = img.get();
    c.loadPixels();
    for (let i = 0; i < c.pixels.length; i += 4) {
      for (let k = 0; k < 3; k++) c.pixels[i + k] = lerp(NIGHT[k], c.pixels[i + k], f);
    }
    c.updatePixels();
    return c;
  };
  const w = grassImg.width / GRASS_PIECES;
  for (let p = 0; p < GRASS_PIECES; p++) {
    const x0 = max(0, floor(p * w - w * 0.25)), x1 = min(grassImg.width, ceil((p + 1) * w + w * 0.25));
    const piece = grassImg.get(x0, 0, x1 - x0, grassImg.height);
    piece.loadPixels();
    const pw = piece.width, feather = (x1 - x0) * 0.22;
    for (let y = 0; y < piece.height; y++) {
      for (let x = 0; x < pw; x++) {
        const edge = min(x, pw - 1 - x);
        if (edge < feather) piece.pixels[(y * pw + x) * 4 + 3] *= edge / feather;
      }
    }
    piece.updatePixels();
    grassSprites.push(levels.map((f) => shadeCopy(piece, f)));
  }
  flowerSprites = flowerImgs.map((img) => levels.map((f) => shadeCopy(img, f)));
}

function fieldTopY() { return height * 0.4; }
function fieldSayY() { return max(M * 0.5 + PFS * 0.7, height * 0.14); }
function depthLevel(d) { return d < 0.68 ? 0 : d < 0.9 ? 1 : 2; }

function startField() {
  speechL = []; oldL = []; replyL = []; windL = []; flowers = []; parts = [];
  windOn = false; bloomUntil = 0; found = false; foundT = 0; hoverMascot = false; lostT = 0;
  buildField();
  startFieldMusic();
  m = { ...POSE, glow: 0.3 };
  nextClue = millis() + 2500;
  gotoNode("field");
}

// where the creature is drawn and how big (it's small while hidden)
function mascotPlace(now) {
  if (titleMode) {
    // title screen: big in the middle, then it settles into place
    const e = titleT ? easeInOutCubic(constrain((now - titleT) / TITLE_MOVE_MS, 0, 1)) : 0;
    return { x: cx, y: lerp(height * 0.47, mY, e), k: lerp(TITLE_SCALE, 1, e), halo: 1 };
  }
  if (!field) return { x: cx, y: mY, k: 1, halo: 1 };
  const e = found ? easeInOutCubic(constrain((now - foundT) / 1800, 0, 1)) : 0;
  const peek = field.peek * field.hh * PEEK_HEIGHT; // rises up a little when you're close
  return { x: lerp(field.hx, cx, e), y: lerp(field.cy - peek, mY, e), k: lerp(field.k, 1, e), halo: lerp(0, 1, e) };
}

function buildField() {
  const top = fieldTopY(), sc = height / 800;
  const depthOf = (y) => map(y, top, height, 0.45, 1.15);
  const items = [];
  const clump = (x, y, h) => {
    const d = depthOf(y);
    items.push({ kind: "grass", x, y, d, h: h || random(60, 115) * d * sc, sp: floor(random(GRASS_PIECES)), flip: random() < 0.5, seed: random(1000), bend: 0, kick: 0 });
  };
  const bloom = (x, y, h) => {
    const d = depthOf(y);
    items.push({ kind: "flower", x, y, d, h: h || random(50, 95) * d * sc, sp: floor(random(FIELD_FLOWERS.length)), flip: random() < 0.3, seed: random(1000), bend: 0, kick: 0 });
  };

  const n = floor(constrain((width * (height - top)) / GRASS_DENSITY, 200, 900));
  for (let i = 0; i < n; i++) clump(random(-20, width + 20), top + pow(random(), 0.8) * (height - top + 30));
  const nf = floor(constrain(width / 24, 20, 80));
  for (let i = 0; i < nf; i++) bloom(random(10, width - 10), top + random(0.05, 1) * (height - top));

  // the creature and the dark star each hide behind a tall tuft; other tufts are decoys
  const k = min(height * 0.105, width * 0.15) / mH; // smaller = harder to find
  const hw = mW * k, hh = mH * k;
  const spot = () => [random(M + hw, width - M - hw), random(top + (height - top) * 0.34, height - (height - top) * 0.14)];
  const spots = [];
  const farEnough = (x, y) => spots.every(([sx, sy]) => dist(x, y, sx, sy) > hw * 2.4);
  for (let tries = 0; spots.length < FIELD_TUFTS && tries < 400; tries++) {
    const [x, y] = spots.length < 2 ? spot() : [random(M, width - M), random(top + (height - top) * 0.2, height - (height - top) * 0.1)];
    if (farEnough(x, y)) spots.push([x, y]);
  }
  const tuft = (x, y) => {
    for (let i = 0; i < 9; i++) clump(x + random(-0.65, 0.65) * hw, y + random(1, hh * 0.4), random(0.6, 0.95) * hh);
    for (let i = 0; i < 2; i++) bloom(x + random(-0.5, 0.5) * hw, y + random(2, hh * 0.3), random(0.45, 0.7) * hh);
  };
  spots.forEach(([x, y]) => tuft(x, y));

  const [hx, hy] = spots[0];
  const [bx, by] = spots[1] || [width - hx, hy];
  const bs = hh * 0.95 / blobImg.height;
  items.push({ kind: "mascot", y: hy });
  items.push({ kind: "blob", x: bx, y: by, cy: by - hh * 0.2, s: bs, seed: random(100) });
  items.sort((a, b) => a.y - b.y);

  field = {
    items, hx, hy, cy: hy - hh * 0.22, k, hw, hh, top, peek: 0,
    blob: items.find((it) => it.kind === "blob"),
    stars: Array.from({ length: floor(width / 18) }, () => ({ x: random(width), y: random(top * 0.95), r: random(1, 2.6), seed: random(100) })),
  };
}

function updateField(now) {
  const R = 120 * sqrt(height / 800);
  const P = mascotPlace(now);
  const inside = mouseX > 0 && mouseX < width && mouseY > 0 && mouseY < height;
  for (const it of field.items) {
    if (it.kind !== "grass" && it.kind !== "flower") continue;
    let target = 0;
    if (inside && !found && !lostT) {
      const dx = it.x - mouseX, dy = it.y - it.h * 0.5 - mouseY;
      const d = sqrt(dx * dx + dy * dy);
      if (d < R) target = (dx >= 0 ? 1 : -1) * pow(1 - d / R, 1.2) * 0.9;
    }
    if (found) {
      // the grass parts to let it out
      const half = mW * P.k * 0.8, dx = it.x - P.x;
      if (abs(dx) < half) target += (dx >= 0 ? 1 : -1) * (1 - abs(dx) / half) * 1.1;
    }
    it.kick *= 0.93;
    it.bend = lerp(it.bend, target + it.kick, 0.12);
  }
  const dm = dist(mouseX, mouseY, P.x, P.y);
  field.peek = lerp(field.peek, !found && !lostT && inside && dm < R * PEEK_RANGE ? 1 - dm / (R * PEEK_RANGE) : 0, 0.06);
  // the dark star rises up too when you're close, just like the creature
  const b = field.blob;
  const db = dist(mouseX, mouseY, b.x, b.cy);
  b.peek = lerp(b.peek || 0, !found && !lostT && inside && db < R * PEEK_RANGE ? 1 - db / (R * PEEK_RANGE) : 0, 0.06);
  b.py = b.cy - b.peek * field.hh * PEEK_HEIGHT;
  const overBlob = dist(mouseX, mouseY, b.x, b.py) < field.hh * 0.4;
  hoverMascot = phase === "seeking" && (dm < field.hh * 0.4 || overBlob);
}

// grass and flowers lean by shearing from their base
function drawFieldItem(it, now) {
  const sway = sin(now * 0.0012 + it.x * 0.008 + it.seed) * 0.08 + (noise(it.x * 0.004, now * 0.0003) - 0.5) * 0.3;
  const a = constrain(sway + it.bend, -1.1, 1.1);
  const lvl = depthLevel(it.d);
  const img = it.kind === "grass" ? grassSprites[it.sp][lvl] : flowerSprites[it.sp][lvl];
  const w = (img.width / img.height) * it.h;
  const ax = it.kind === "flower" ? FIELD_FLOWERS[it.sp][1] : 0.5;
  it.tx = it.x + tan(a) * it.h * 0.85; it.ty = it.y - it.h * 0.85;
  push();
  translate(it.x, it.y);
  shearX(a);
  if (it.flip) scale(-1, 1);
  image(img, -w * ax, -it.h, w, it.h);
  pop();
}

function drawBlob(it, now) {
  const s = it.s * (1 + sin(now * 0.002 + it.seed) * 0.02);
  push();
  translate(it.x, it.py === undefined ? it.cy : it.py);
  rotate(sin(now * 0.0009 + it.seed) * 0.05);
  imageMode(CENTER);
  image(blobImg, 0, 0, blobImg.width * s, blobImg.height * s);
  imageMode(CORNER);
  pop();
}

function drawSky(now) {
  const ctx = drawingContext, top = field.top;
  const g = ctx.createLinearGradient(0, 0, 0, top + 40);
  g.addColorStop(0, `rgb(${SKY_TOP.join(",")})`);
  g.addColorStop(1, `rgb(${S.bg.join(",")})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, top + 40);
  // dark ground under the grass
  const gg = ctx.createLinearGradient(0, top - 20, 0, height);
  gg.addColorStop(0, `rgba(${GROUND[0].join(",")},0)`);
  gg.addColorStop(0.12, `rgb(${GROUND[0].join(",")})`);
  gg.addColorStop(1, `rgb(${GROUND[1].join(",")})`);
  ctx.fillStyle = gg;
  ctx.fillRect(0, top - 20, width, height - top + 20);
  noStroke();
  for (const st of field.stars) {
    fill(255, 250, 230, 255 * (0.35 + 0.35 * sin(now * 0.002 + st.seed * 9)));
    circle(st.x, st.y, st.r);
  }
  // the moon, with a soft glow
  const mh = min(height * 0.17, width * 0.13), mw = (moonImg.width / moonImg.height) * mh;
  const mx = width - M * 0.6 - mw * 0.6, my = M * 0.4 + mh * 0.5 + sin(now * 0.0006) * 4;
  const glow = ctx.createRadialGradient(mx, my, mh * 0.2, mx, my, mh * 1.3);
  glow.addColorStop(0, "rgba(255,236,150,0.22)");
  glow.addColorStop(1, "rgba(255,236,150,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(mx - mh * 1.3, my - mh * 1.3, mh * 2.6, mh * 2.6);
  imageMode(CENTER);
  image(moonImg, mx, my, mw, mh);
  imageMode(CORNER);
}

function drawFieldScene(now, dt) {
  if (!field) return;
  updateField(now);
  drawSky(now);
  for (const it of field.items) {
    if (it.kind === "mascot") { if (!found) drawMascot(now); }
    else if (it.kind === "blob") drawBlob(it, now);
    else drawFieldItem(it, now);
  }
  if (found) drawMascot(now);
  noStroke();

  // a soft band so "You found me!" is easy to read over the grass
  if (nodeId === "found" && speechL.length) {
    const ctx = drawingContext, h = PFS * 2.6, y0 = speechY - h / 2;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    const c = `${S.bg[0]},${S.bg[1]},${S.bg[2]}`;
    g.addColorStop(0, `rgba(${c},0)`);
    g.addColorStop(0.5, `rgba(${c},0.8)`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, width, h);
  }

  // a quiet hint if nobody has found it after a while
  seekHintA = lerp(seekHintA, phase === "seeking" && now - tSeek > HINT_AFTER_MS ? 1 : 0, 0.03);
  if (seekHintA > 0.01 && S.hint.show) {
    useWeight(S.hint);
    textSize(14 * UI);
    textAlign(CENTER, TOP);
    fillRGB(S.hint.color, 0.85 * seekHintA);
    text(IS_TOUCH ? "drag through the grass, tap to look" : "move through the grass, click to look", cx, fieldSayY() + PFS * 0.75);
  }

  // clicking the dark star: darkness spreads out from it
  if (lostT) {
    const e = pow(constrain((now - lostT) / 2200, 0, 1), 2.2);
    const b = field.blob, r = e * dist(0, 0, width, height) * 1.1;
    fill(4, 4, 14);
    circle(b.x, b.py, r * 2);
    if (now - lostT > 2400) startDark();
  }
}

function fieldClick() {
  const now = millis(), P = mascotPlace(now), b = field.blob;
  if (dist(mouseX, mouseY, P.x, P.y) < field.hh * 0.4) { findMascot(); return; }
  if (dist(mouseX, mouseY, b.x, b.py) < field.hh * 0.4) { loseMascot(); return; }
  // rustle the grass where you clicked
  const R = 120 * sqrt(height / 800) * 1.7;
  for (const it of field.items) {
    if (it.kind !== "grass" && it.kind !== "flower") continue;
    const dx = it.x - mouseX, dy = it.y - it.h * 0.5 - mouseY;
    const d = sqrt(dx * dx + dy * dy);
    if (d > R) continue;
    it.kick += (dx >= 0 ? 1 : -1) * (1 - d / R) * 1.1;
    if (it.kind === "flower" && d < R * 0.7 && it.tx !== undefined) {
      for (let k = 0; k < 3; k++) {
        parts.push({ kind: "pollen", x: it.tx, y: it.ty, c: POLLEN_COLOR, vx: random(-0.8, 0.8), vy: random(-1.6, -0.5), a: 1, sz: random(2, 4), seed: random(100) });
      }
    }
  }
}

function findMascot() {
  const now = millis(), P = mascotPlace(now);
  found = true;
  foundT = now;
  hoverMascot = false;
  phase = "found";
  retire(speechL);
  speechL = [];
  pose({ glow: 1.1, eyeOpen: 1, blush: 0.4 });
  for (let k = 0; k < 90; k++) {
    const ang = random(TWO_PI), sp = random(1, 6);
    parts.push(makeSpark(P.x, P.y, cos(ang) * sp, sin(ang) * sp - 1, random(4, 11), random(0.008, 0.016)));
  }
  startFieldSound();
}

function loseMascot() {
  lostT = millis();
  hoverMascot = false;
  phase = "lost";
  retire(speechL);
  speechL = [];
}

function makeSpark(x, y, vx, vy, sz, fade) {
  return { kind: "spark", x, y, vx, vy, sz, fade, a: 1, c: random(SPARK_COLORS), seed: random(100) };
}

// little glints give away where it's hiding; glitter keeps falling once it's found
function updateFieldSparks(now, dt) {
  if (!field) return;
  if (FIELD_GLINTS && phase === "seeking" && now > nextClue) {
    nextClue = now + random(2600, 4800);
    const P = mascotPlace(now);
    parts.push(makeSpark(P.x + random(-0.35, 0.35) * field.hw, P.y - field.hh * random(0.25, 0.45), 0, -0.15, random(4, 7), 0.012));
  }
  if (found && random() < 0.3 * dt) {
    const P = mascotPlace(now);
    parts.push(makeSpark(P.x + random(-0.7, 0.7) * mW * P.k, P.y + random(-0.6, 0.3) * mH * P.k, random(-0.3, 0.3), random(-0.6, 0.2), random(3, 8), random(0.008, 0.014)));
  }
}

function drawSpark(p, now, dt) {
  p.vx *= 0.97; p.vy = p.vy * 0.97 + 0.015;
  p.x += p.vx * dt; p.y += p.vy * dt; p.a -= p.fade * dt;
  const s = p.sz * (0.55 + 0.45 * sin(now * 0.02 + p.seed * 7));
  strokeRGB(p.c, p.a);
  strokeWeight(max(1, s * 0.16));
  line(p.x - s, p.y, p.x + s, p.y);
  line(p.x, p.y - s, p.x, p.y + s);
  noStroke();
  fillRGB(p.c, p.a);
  circle(p.x, p.y, max(2, s * 0.35));
}

// ------------------------------------------------------------
// LOST — complete darkness and a full sky of ASCII stars
// ------------------------------------------------------------
const STAR_CHARS = [".", ".", ".", "'", "*", "*", "+", "."];
const STAR_COLORS = [[255, 255, 255], [214, 236, 255], [255, 236, 200], [255, 204, 241]];
const DARK_BG = [4, 4, 14];

function startDark() {
  field = null;
  parts = [];
  lostT = 0;
  const now = millis();
  const n = floor(constrain((width * height) / 2600, 150, 700));
  dark = {
    t0: now,
    stars: Array.from({ length: n }, () => ({
      ch: random(STAR_CHARS), x: random(width), y: random(height),
      size: random() < 0.08 ? random(24, 40) : random(10, 22),
      c: random(STAR_COLORS), seed: random(100), t: now + random(300, 5000),
    })),
    shooting: [], nextShoot: now + 3500,
  };
  gotoNode("lost");
}

function drawDark(now, dt) {
  if (!dark) return;
  background(DARK_BG);
  textFont("Courier New");
  textStyle(NORMAL);
  textAlign(CENTER, CENTER);
  noStroke();
  for (const st of dark.stars) {
    const a = constrain((now - st.t) / 1500, 0, 1) * (0.45 + 0.55 * (0.5 + 0.5 * sin(now * 0.0015 + st.seed * 11)));
    if (a <= 0.01) continue;
    fillRGB(st.c, a);
    textSize(st.size);
    text(st.ch, st.x, st.y);
  }
  // now and then a shooting star
  if (now > dark.nextShoot) {
    dark.nextShoot = now + random(3500, 7000);
    dark.shooting.push({ x: random(width * 0.2, width), y: random(height * 0.4), vx: -random(7, 11), vy: random(2.5, 4), trail: [] });
  }
  for (const s of dark.shooting) {
    s.trail.unshift({ x: s.x, y: s.y });
    if (s.trail.length > 14) s.trail.pop();
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.trail.forEach((p, i) => {
      fill(255, 255, 255, 255 * (1 - i / 14) * 0.8);
      textSize(i === 0 ? 22 : 16);
      text(i === 0 ? "*" : ".", p.x, p.y);
    });
  }
  dark.shooting = dark.shooting.filter((s) => s.x > -100 && s.y < height + 100);
}

// ------------------------------------------------------------
// FIELD SOUND — glitter and wind, made in code.
// To use your own recordings instead, put the file names here
// (upload the files to the sketch), e.g. wind: "wind.mp3".
// ------------------------------------------------------------
const SOUND_FILES = { glitter: null, wind: null };
const SOUND_VOLUME = { glitter: 0.5, wind: 0.6 };

let audioCtx = null, fieldSound = null;

function startFieldSound() {
  if (fieldSound || !ensureAudio()) return;
  const ac = audioCtx, t = ac.currentTime;
  const master = ac.createGain();
  master.gain.setValueAtTime(0, t);
  master.gain.linearRampToValueAtTime(1, t + 1.5);
  master.connect(audioOut);
  const snd = { master, nodes: [], timers: [], files: [] };
  fieldSound = snd;

  const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const noiseSrc = () => {
    const s = ac.createBufferSource();
    s.buffer = buf; s.loop = true; s.start();
    snd.nodes.push(s);
    return s;
  };
  const filter = (type, freq, q) => {
    const f = ac.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  };
  const gain = (v) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const every = (ms, fn) => snd.timers.push(setInterval(fn, ms));

  // GLITTER — a shower of high bells, then a few now and then
  const notes = [2093, 2349, 2637, 3136, 3520, 4186, 4699, 5274];
  const glitterOut = gain(SOUND_VOLUME.glitter);
  glitterOut.connect(master);
  const ping = (when, vol) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sine";
    o.frequency.value = notes[floor(random(notes.length))] * (random() < 0.3 ? 2 : 1);
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vol, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + random(0.4, 0.9));
    o.connect(g).connect(glitterOut);
    o.start(when);
    o.stop(when + 1);
  };
  if (SOUND_FILES.glitter) snd.files.push(playSoundFile(SOUND_FILES.glitter, false, glitterOut));
  else {
    for (let k = 0; k < 30; k++) ping(t + 0.05 + pow(k / 30, 1.4) * 1.8, random(0.05, 0.14));
    every(380, () => { if (random() < 0.55) ping(ac.currentTime + random(0.05), random(0.02, 0.06)); });
  }

  // WIND — filtered noise that swells in slow gusts
  const windOut = gain(SOUND_VOLUME.wind);
  windOut.connect(master);
  if (SOUND_FILES.wind) snd.files.push(playSoundFile(SOUND_FILES.wind, true, windOut));
  else {
    const bp = filter("bandpass", 500, 0.7), lp = filter("lowpass", 1400, 0.5), g = gain(0.25);
    noiseSrc().connect(bp).connect(lp).connect(g).connect(windOut);
    every(1600, () => {
      const now = ac.currentTime;
      bp.frequency.linearRampToValueAtTime(random(260, 900), now + 1.6);
      g.gain.linearRampToValueAtTime(random(0.1, 0.4), now + 1.6);
    });
  }
}

function playSoundFile(name, loop, out) {
  const a = new Audio(name);
  a.loop = loop;
  a.crossOrigin = "anonymous";
  try { audioCtx.createMediaElementSource(a).connect(out); } catch (e) { /* plays without the volume control */ }
  a.play().catch(() => {});
  return a;
}

function stopFieldSound() {
  if (!fieldSound || !audioCtx) return;
  const { master, nodes, timers, files } = fieldSound;
  fieldSound = null;
  timers.forEach(clearInterval);
  const t = audioCtx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setValueAtTime(master.gain.value, t);
  master.gain.linearRampToValueAtTime(0, t + 1);
  setTimeout(() => {
    nodes.forEach((n) => { try { n.stop(); } catch (e) {} });
    files.forEach((a) => a.pause());
    master.disconnect();
  }, 1100);
}

// ------------------------------------------------------------
// TITLE SCREEN — the creature alone, then "click to begin"
// ------------------------------------------------------------
const TITLE_SCALE = 1.25;    // how big the creature is on the title screen
const TITLE_MOVE_MS = 1600;  // how long it takes to settle into place
let titleMode = false, titleT = 0, titleTextA = 0;

function beginFromTitle() {
  if (phase !== "title") return;
  titleT = millis();
  phase = "titleOut";
  startMusic(); // a click is what lets the browser play sound
}

function drawTitleText(now) {
  titleTextA = lerp(titleTextA, phase === "title" && now > 1200 ? 1 : 0, phase === "title" ? 0.03 : 0.15);
  if (titleTextA < 0.01) return;
  const pulse = 0.55 + 0.45 * sin(now * 0.0025);
  noStroke();
  useWeight(S.hint);
  textSize(15 * UI);
  textAlign(CENTER, TOP);
  fillRGB(S.hint.color, titleTextA * pulse);
  const ty = height * 0.47 + (mH * TITLE_SCALE) / 2 + 28;
  text(IS_TOUCH ? "tap to begin" : "click to begin", cx, ty);
  if (IS_TOUCH) {
    textSize(12 * UI);
    fillRGB(S.hint.color, titleTextA * 0.6);
    text("best with sound on", cx, ty + 24 * UI);
  }
}

// ------------------------------------------------------------
// MUSIC — your track plays only in the flower field ("Can you
// find me?"). It starts from the beginning when the field appears,
// loops with a soft crossfade, dips under the glitter when the
// creature is found, and fades out for the dark star or a new round.
// Press M to mute everything.
// ------------------------------------------------------------
const MUSIC_FILE = "music.mp3";
const MUSIC_VOLUME = 0.25;     // overall level (the track is mastered loud)
const MUSIC_FADE_IN = 4;       // seconds, when the field appears
const MUSIC_CROSSFADE = 6;     // seconds of overlap when it loops

let audioOut = null, musicBytes = null, musicBuf = null, musicChain = null;
let musicStarted = false, musicPlaying = false, musicSrcs = [], musicNextAt = 0, musicLast = { v: -1, f: -1 }, musicCheckT = 0;
let muted = false, muteNoteT = -9999;

// one audio output for everything, so the mute key covers all sound
function ensureAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  if (!audioCtx) {
    audioCtx = new AC();
    audioOut = audioCtx.createGain();
    audioOut.gain.value = muted ? 0 : 1;
    audioOut.connect(audioCtx.destination);
  }
  audioCtx.resume();
  if (voiceBytes && !voiceBuf) decodeVoice();
  decodeSfx();
  return true;
}

function loadMusic() {
  loadBytes(MUSIC_FILE, (d) => { musicBytes = d.bytes; if (musicStarted) decodeMusic(); },
    () => console.warn(`Couldn't load ${MUSIC_FILE}. The piece will play without music.`));
}

function startMusic() {
  if (musicStarted || !ensureAudio()) return;
  musicStarted = true;
  const ac = audioCtx;
  const fadeIn = ac.createGain(), duck = ac.createGain(), tone = ac.createBiquadFilter(), level = ac.createGain();
  fadeIn.gain.value = 0;
  tone.type = "lowpass"; tone.frequency.value = 20000; tone.Q.value = 0.7;
  level.gain.value = MUSIC_VOLUME;
  fadeIn.connect(duck).connect(tone).connect(level).connect(audioOut);
  musicChain = { fadeIn, duck, tone };
  if (musicBytes) decodeMusic();
}

function decodeMusic() {
  if (musicBuf || !musicBytes) return;
  const b = musicBytes;
  audioCtx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).then((buf) => {
    musicBuf = buf;
    const t = audioCtx.currentTime + 0.05;
    if (field) startFieldMusic(); // the field may already be showing
  }).catch(() => console.warn(`Couldn't decode ${MUSIC_FILE}.`));
}

// each pass of the song fades in over the end of the one before
function playMusicAt(when, first) {
  const ac = audioCtx, d = musicBuf.duration, xf = min(MUSIC_CROSSFADE, d / 4);
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = musicBuf;
  src.connect(g).connect(musicChain.fadeIn);
  g.gain.setValueAtTime(first ? 1 : 0, when);
  if (!first) g.gain.linearRampToValueAtTime(1, when + xf);
  g.gain.setValueAtTime(1, when + d - xf);
  g.gain.linearRampToValueAtTime(0, when + d);
  src.start(when);
  src.stop(when + d + 0.1);
  musicSrcs.push(src);
  musicNextAt = when + d - xf;
}

// the song starts from the beginning each time the field appears
function startFieldMusic() {
  if (!musicChain || !musicBuf) return;
  stopMusicSources();
  const t = audioCtx.currentTime + 0.05;
  musicChain.fadeIn.gain.cancelScheduledValues(t);
  musicChain.fadeIn.gain.setValueAtTime(0, t);
  musicChain.fadeIn.gain.linearRampToValueAtTime(1, t + MUSIC_FADE_IN);
  musicPlaying = true;
  playMusicAt(t, true);
}

function stopMusicSources() {
  musicSrcs.forEach((s) => { try { s.stop(); } catch (e) {} });
  musicSrcs = [];
  musicPlaying = false;
}

// how loud the music should be right now: it only plays in the field
function musicTarget() {
  if (!field || lostT) return { v: 0, f: 20000, tc: 0.7 }; // outside the field, or the dark star: fades out
  if (found) return { v: 0.55, f: 20000, tc: 1 };          // room for glitter and wind
  return { v: 1, f: 20000, tc: 0.9 };
}

function updateMusic(now) {
  if (!musicChain || !musicBuf) return;
  const ac = audioCtx;
  if (musicPlaying && ac.currentTime > musicNextAt - 0.5) playMusicAt(musicNextAt, false);
  // once it has faded out after the field, stop it so it starts fresh next time
  if (musicPlaying && !field && musicChain.duck.gain.value < 0.005) stopMusicSources();
  if (now - musicCheckT < 100) return;
  musicCheckT = now;
  const T = musicTarget(), t = ac.currentTime;
  if (abs(T.v - musicLast.v) > 0.01) {
    musicChain.duck.gain.cancelScheduledValues(t);
    musicChain.duck.gain.setTargetAtTime(T.v, t, T.tc);
  }
  if (abs(T.f - musicLast.f) / max(1, musicLast.f) > 0.03) {
    musicChain.tone.frequency.cancelScheduledValues(t);
    musicChain.tone.frequency.setTargetAtTime(T.f, t, T.tc);
  }
  musicLast = { v: T.v, f: T.f };
}

function toggleMute() {
  muted = !muted;
  muteNoteT = millis();
  if (audioOut) audioOut.gain.setTargetAtTime(muted ? 0 : 1, audioCtx.currentTime, 0.08);
}

function drawMuteNote(now) {
  const a = 1 - constrain((now - muteNoteT - 900) / 500, 0, 1);
  if (a <= 0) return;
  noStroke();
  useWeight(S.hint);
  textSize(13 * UI);
  textAlign(LEFT, BOTTOM);
  fillRGB(S.hint.color, a);
  const note = muted ? "sound off" : "sound on";
  text(IS_TOUCH ? note : note + " (M)", M * 0.4, height - M * 0.4);
}

// ------------------------------------------------------------
// VOICE RECORDING — plays when the voice message is pressed.
// The waveform is drawn from the recording, and the creature's
// mouth moves with how loud the voice is.
// ------------------------------------------------------------
let voiceBytes = null, voiceBuf = null, voiceSrc = null, voiceAnalyser = null, voiceData = null;

function loadVoice() {
  loadBytes(VOICE_FILE, (d) => { voiceBytes = d.bytes; if (audioCtx) decodeVoice(); },
    () => console.warn(`Couldn't load ${VOICE_FILE}. The voice message will play silently.`));
}

function decodeVoice() {
  if (voiceBuf || !voiceBytes || voiceBytes.decoding) return;
  const b = voiceBytes;
  b.decoding = true;
  audioCtx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).then((buf) => {
    voiceBuf = buf;
    voiceSeconds = buf.duration;
    // waveform bars from the recording itself
    const ch = buf.getChannelData(0), n = voiceBars.length, per = floor(ch.length / n), lv = [];
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = i * per; k < (i + 1) * per; k += 64) sum += ch[k] * ch[k];
      lv.push(sqrt(sum / (per / 64)));
    }
    const top = max(lv) || 1;
    voiceBars = lv.map((v) => 0.15 + 0.85 * (v / top));
  }).catch(() => console.warn(`Couldn't decode ${VOICE_FILE}.`));
}

function playVoiceRecording() {
  if (!voiceBuf || !ensureAudio()) return;
  stopVoiceRecording();
  const ac = audioCtx;
  voiceSrc = ac.createBufferSource();
  voiceSrc.buffer = voiceBuf;
  voiceAnalyser = ac.createAnalyser();
  voiceAnalyser.fftSize = 1024;
  voiceData = new Float32Array(voiceAnalyser.fftSize);
  const g = ac.createGain();
  g.gain.value = VOICE_VOLUME;
  voiceSrc.connect(voiceAnalyser).connect(g).connect(audioOut);
  voiceSrc.start(ac.currentTime + 0.05);
  voiceSrc.onended = () => { voiceAnalyser = null; };
}

function stopVoiceRecording() {
  if (voiceSrc) { try { voiceSrc.stop(); } catch (e) {} }
  voiceSrc = null;
  voiceAnalyser = null;
}

// how loud the voice is right now (0 to about 1)
function voiceLevel() {
  voiceAnalyser.getFloatTimeDomainData(voiceData);
  let sum = 0;
  for (let i = 0; i < voiceData.length; i++) sum += voiceData[i] * voiceData[i];
  return min(1, sqrt(sum / voiceData.length) * 3.5);
}

// ------------------------------------------------------------
// LITTLE SOUNDS — a mouse click when you choose an answer,
// and keyboard taps while you type a secret
// ------------------------------------------------------------
const CLICK_VOLUME = 0.45;
const TYPE_VOLUME = 0.4;
let noiseBuf = null;

function shortNoise() {
  if (!noiseBuf) {
    noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.2, audioCtx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = audioCtx.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

// one tick: a burst of filtered noise plus a short tone
function tick(when, freq, toneHz, len, vol) {
  const ac = audioCtx;
  const n = shortNoise(), f = ac.createBiquadFilter(), g = ac.createGain();
  f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.2;
  g.gain.setValueAtTime(vol, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + len);
  n.connect(f).connect(g).connect(audioOut);
  n.start(when, random(0.1));
  n.stop(when + len + 0.02);
  const o = ac.createOscillator(), og = ac.createGain();
  o.frequency.value = toneHz;
  og.gain.setValueAtTime(vol * 0.5, when);
  og.gain.exponentialRampToValueAtTime(0.001, when + len * 1.4);
  o.connect(og).connect(audioOut);
  o.start(when);
  o.stop(when + len * 1.5);
}

// mouse click: press, then release
function uiClick() {
  if (!audioCtx || audioCtx.state !== "running") return;
  const t = audioCtx.currentTime + 0.005;
  tick(t, 3800, 2300, 0.012, CLICK_VOLUME);
  tick(t + 0.07, 3200, 1900, 0.01, CLICK_VOLUME * 0.6);
}

// keyboard: a light tap per letter, a deeper one for space and enter
function keySound(kind) {
  if (!audioCtx || audioCtx.state !== "running") return;
  const t = audioCtx.currentTime + 0.003, v = TYPE_VOLUME * random(0.75, 1);
  if (kind === "key") tick(t, random(2600, 3600), random(170, 230), 0.02, v);
  else tick(t, kind === "enter" ? 1500 : 1900, kind === "enter" ? 120 : 140, 0.04, v * 1.1);
}

// ------------------------------------------------------------
// BACKGROUND — the pastel swirl behind the creature and the
// dialogue. It fills the screen like CSS "cover" (cropped, never
// stretched). The flower field and the dark route draw their own
// skies on top of it.
// ------------------------------------------------------------
const BG_FILE = "background.jpg";
const BG_DIM = 0.18;                 // 0 = as drawn, higher = darker (helps the text stand out)
const BG_FADE_COLOR = [7, 30, 110];  // the swirl's average color, used when fading between rounds
let bgImg;

function drawBackground() {
  background(S.bg);
  if (!bgImg || !bgImg.width) return;
  const k = max(width / bgImg.width, height / bgImg.height);
  const w = bgImg.width * k, h = bgImg.height * k;
  image(bgImg, (width - w) / 2, (height - h) / 2, w, h);
  if (BG_DIM > 0) { noStroke(); fill(0, 0, 20, 255 * BG_DIM); rect(0, 0, width, height); }
}

// ------------------------------------------------------------
// CURSOR — the little pastel eye creature. It grows a bit when
// it's over something you can click. Clicks land on its pupil.
// ------------------------------------------------------------
const CURSOR_FILE = "cursor.png";             // 44 × 44, pupil at 21, 21
const CURSOR_HOVER_FILE = "cursor-hover.png"; // 56 × 56, pupil at 27, 27
let cursorState = null;

function setPointer(over) {
  const state = over ? "hover" : "normal";
  if (state === cursorState) return; // only change it when it needs to
  cursorState = state;
  drawingContext.canvas.style.cursor = over
    ? `url("${CURSOR_HOVER_FILE}") 27 27, pointer`
    : `url("${CURSOR_FILE}") 21 21, auto`;
}

// ------------------------------------------------------------
// JUMPSCARE — a secret. Rest the eye cursor on the creature's
// right eye (the one on the right of the screen) for 4 seconds
// and it leaps out at you in its other colors, then settles back.
// ------------------------------------------------------------
const SCARE_FILE = "mascot-scare.png";
const SCARE_HOVER_MS = 4000;   // how long the cursor must stay on the eye
const SCARE_MS = 5000;         // how long the jumpscare lasts
const SCARE_SOUND = true;      // false = a silent jumpscare
const SCARE_VOLUME = 0.6;
let scareImg, scareHoverStart = 0, scareT = 0;

// the right eye on screen, following the creature's position, size and tilt
function rightEyeOnScreen(now) {
  const P = mascotPlace(now), s = m.scale * P.k;
  const dx = (MASCOT.eyeR.x - 0.5) * mW * s, dy = (MASCOT.eyeR.y - 0.5) * mH * s;
  const r = m.rot;
  return {
    x: P.x + dx * cos(r) - dy * sin(r),
    y: P.y + dx * sin(r) + dy * cos(r) + sin(now * 0.0011) * mH * 0.008 * P.k,
    r: MASCOT.eyeR.w * mW * s * 0.7,
  };
}

function updateScare(now) {
  if (scareT) {
    if (now > scareT + SCARE_MS + 500) scareT = 0;
    return;
  }
  // only while the creature is floating in plain view
  const visible = !field && !dark && m.alpha > 0.6 && !dissolved && scareImg && scareImg.width;
  const E = rightEyeOnScreen(now);
  const pointing = !IS_TOUCH || touches.length > 0; // on phones: a finger held on the eye
  const onEye = visible && pointing && dist(mouseX, mouseY, E.x, E.y) < E.r;
  if (!onEye) { scareHoverStart = 0; return; }
  if (!scareHoverStart) scareHoverStart = now;
  else if (now - scareHoverStart > SCARE_HOVER_MS) startScare(now);
}

function startScare(now) {
  scareT = now;
  scareHoverStart = 0;
  quake = 1.4;
  if (SCARE_SOUND) scareSound();
}

function drawScare(now) {
  if (!scareT) return;
  const t = now - scareT;
  const P = mascotPlace(now);
  const smallH = mH * m.scale * P.k;
  const bigH = height * 1.35; // bigger than the screen: it leaps out at you
  let k, a, shade, x, y;
  if (t < 160) {
    // the leap
    const e = 1 - pow(1 - t / 160, 3);
    k = lerp(smallH, bigH, e); a = 1; shade = e;
    x = lerp(P.x, width / 2, e); y = lerp(P.y, height * 0.52, e);
  } else if (t < SCARE_MS) {
    // staring at you, trembling, slowly creeping closer
    const hold = (t - 160) / (SCARE_MS - 160);
    k = bigH * (1 + 0.08 * hold); a = 1; shade = 1;
    const shake = 14 * max(0.25, 1 - hold * 1.5);
    x = width / 2 + random(-shake, shake); y = height * 0.52 + random(-shake, shake);
  } else {
    // back to normal
    const e = easeInOutCubic(constrain((t - SCARE_MS) / 450, 0, 1));
    k = lerp(bigH * 1.08, smallH, e); a = 1 - e; shade = 1 - e;
    x = lerp(width / 2, P.x, e); y = lerp(height * 0.52, P.y, e);
  }
  noStroke();
  fill(0, 0, 0, 225 * shade);
  rect(0, 0, width, height);
  drawingContext.globalAlpha = a;
  const w = (scareImg.width / scareImg.height) * k;
  image(scareImg, x - w / 2, y - k / 2, w, k);
  drawingContext.globalAlpha = 1;
  // a white flash at the moment it jumps
  if (t < 220) { fill(255, 255, 255, 200 * (1 - t / 220)); rect(0, 0, width, height); }
}

// a harsh sting: a noise burst, a low thump and a detuned screech
function scareSound() {
  if (!audioCtx || audioCtx.state !== "running") return;
  const ac = audioCtx, t = ac.currentTime + 0.01;
  const out = ac.createGain();
  out.gain.setValueAtTime(SCARE_VOLUME, t);
  out.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
  out.connect(audioOut);
  const n = shortNoise(), hp = ac.createBiquadFilter(), ng = ac.createGain();
  n.loop = true;
  hp.type = "highpass"; hp.frequency.value = 1200;
  ng.gain.setValueAtTime(0.9, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  n.connect(hp).connect(ng).connect(out);
  n.start(t); n.stop(t + 0.7);
  for (const [f, type, v] of [[55, "sine", 1], [233, "sawtooth", 0.35], [247, "sawtooth", 0.35], [466, "square", 0.12]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * (type === "sine" ? 0.5 : 0.8), t + 1.5);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    o.connect(g).connect(out);
    o.start(t); o.stop(t + 1.7);
  }
}

// ------------------------------------------------------------
// SCENE SOUNDS — your recordings, one per scene. All of them are
// leveled to the same loudness. A sound belongs to the scene it
// starts in, and fades out when the story moves to another scene
// or begins again. When a recording is a voice, the creature's
// mouth moves with it.
// ------------------------------------------------------------
const SFX = {
  sure: "sfx-are-you-sure.mp3",                       // "Are you sure?", from the 2nd Yes/Maybe on
  love: "sfx-thats-sweet-i-love-you-too.mp3",         // "That's sweet. I love you, too."
  safe: "sfx-your-secret-is-safe-with-me.mp3",        // "Your secret is safe with me."
  missing: "sfx-because-you-have-been-missing.mp3",   // "What…? … Am I not??!?!"
  shout: "sfx-fuck-you.mp3",                          // "Fuck you!"
  cry: "sfx-crying.mp3",                              // the crying
  bloom: "sfx-flower-bloom.mp3",                      // flower 1
  wind: "sfx-windy-flower.mp3",                       // flower 2
  wilt: "sfx-flower-wilt.mp3",                        // flower 3
};
const SFX_VOLUME = 0.8;                                // one level for all of them
const SFX_FADE_IN = { wind: 2.5 };                     // seconds of fade-in, per sound
const SFX_TALKING = ["sure", "love", "safe", "missing", "shout"]; // these move the mouth
let sfxBytes = {}, sfxBuf = {}, clips = [], sfxData = null;

function loadSfx() {
  for (const [k, file] of Object.entries(SFX)) {
    loadBytes(file, (d) => { sfxBytes[k] = d.bytes; if (audioCtx) decodeSfx(); },
      () => console.warn(`Couldn't load ${file}. That scene will play without it.`));
  }
}

function decodeSfx() {
  for (const k in sfxBytes) {
    const b = sfxBytes[k];
    if (sfxBuf[k] || b.decoding) continue;
    b.decoding = true;
    audioCtx.decodeAudioData(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
      .then((buf) => (sfxBuf[k] = buf))
      .catch(() => console.warn(`Couldn't decode ${SFX[k]}.`));
  }
}

// which recording goes with which scene
function sceneSounds(id) {
  fadeClips(id);
  if (id === "sure" && sureN + maybeN >= 2) playSfx("sure"); // not "No", for the 2nd time onward
  if (id === "love") playSfx("love");
  if (id === "safe") playSfx("safe");
  if (id === "missing") playSfx("missing");
  if (id === "cruel") playSfx("shout");
}

function playSfx(key) {
  if (!audioCtx || audioCtx.state !== "running" || !sfxBuf[key]) return;
  const ac = audioCtx, t = ac.currentTime + 0.02;
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = sfxBuf[key];
  const fade = SFX_FADE_IN[key] || 0;
  if (fade > 0) {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(SFX_VOLUME, t + fade);
  } else g.gain.value = SFX_VOLUME;
  let an = null;
  if (SFX_TALKING.includes(key)) {
    an = ac.createAnalyser();
    an.fftSize = 1024;
    src.connect(an).connect(g);
  } else src.connect(g);
  g.connect(audioOut);
  src.start(t);
  const clip = { key, node: nodeId, src, g, an };
  src.onended = () => { clips = clips.filter((c) => c !== clip); };
  clips.push(clip);
}

// fade out every sound that doesn't belong to this scene (null = all of them)
function fadeClips(keepNode) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  for (const c of clips) {
    if (keepNode !== null && c.node === keepNode) continue;
    c.g.gain.cancelScheduledValues(t);
    c.g.gain.setTargetAtTime(0, t, 0.15);
    try { c.src.stop(t + 0.9); } catch (e) {}
    c.node = "fading";
  }
}

// how loud the voice recordings are right now, for the mouth
function clipMouth() {
  let lvl = 0;
  for (const c of clips) {
    if (!c.an || c.node === "fading") continue;
    if (!sfxData) sfxData = new Float32Array(1024);
    c.an.getFloatTimeDomainData(sfxData);
    let sum = 0;
    for (let i = 0; i < sfxData.length; i++) sum += sfxData[i] * sfxData[i];
    lvl = max(lvl, min(1, sqrt(sum / sfxData.length) * 3.5));
  }
  return lvl;
}
