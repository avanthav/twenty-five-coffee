import "./style.css";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

// Phones and touch tablets get the portrait film; desktops get the wide one.
// Only reduced motion (or a data saver) gets the still images instead of a film.
const MOBILE_MQ = matchMedia("(max-width: 768px), (hover: none)");
let MOBILE = MOBILE_MQ.matches;
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
const SAVE_DATA = Boolean(navigator.connection && navigator.connection.saveData);
const STATIC = REDUCED || SAVE_DATA;
const body = document.body;
body.classList.toggle("static-hero", STATIC);
body.classList.toggle("is-mobile", MOBILE);
// Switching sizes (a rotated tablet, a resized window, Chrome's device toolbar)
// swaps to the right film live, no reload needed.
MOBILE_MQ.addEventListener("change", (e) => {
  MOBILE = e.matches;
  body.classList.toggle("is-mobile", MOBILE);
  last.still = -1;
  loadFilm();
  measure(); update(); ScrollTrigger.refresh();
});

let videoOn = false;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- Smooth scroll ----------
let lenis = null;
if (!REDUCED) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollY = () => (lenis ? lenis.scroll : window.scrollY);
const velocity = () => (lenis ? lenis.velocity : 0);
window.scrollTo(0, 0);

// In-page links glide instead of jumping.
$$('a[href^="#"]').forEach((a) => {
  a.addEventListener("click", (e) => {
    const id = a.getAttribute("href");
    const el = id === "#top" ? document.body : $(id);
    if (!el) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(id === "#top" ? 0 : el, { offset: id === "#top" ? 0 : -40, duration: 1.6 });
    else el.scrollIntoView();
  });
});

// ---------- Split headline words for the scroll-driven entrances ----------
$$("[data-split]").forEach((el) => {
  const text = el.textContent.trim().replace(/\s+/g, " ");
  const words = text.split(" ");
  const n = Math.max(1, words.length - 1);
  el.setAttribute("aria-label", text);
  el.innerHTML = words
    .map((w, i) => `<span class="w" aria-hidden="true" style="--d:${((i / n) * 0.7).toFixed(3)}"><span>${w}</span></span>`)
    .join(" ");
});

// ---------- Story geometry ----------
const story = $("#story");
const after = $("#after");
const beats = $$(".beat", story);
const beatInners = beats.map((b) => $(".beat__inner", b));
const stageDim = $(".stage-dim");
const atmos = $("#atmos");
const timerNum = $("#timerNum");
const timerLabel = $("#timerLabel");
const timer = $("#timer");
const nav = $("#nav");
const stills = $$(".stills img");
const PHASES = ["Beans", "Grind", "Extract", "Pour", "Served"];

let geo = { storyTop: 0, storyEnd: 1, vh: innerHeight, beats: [] };
function measure() {
  const vh = innerHeight;
  const y = window.scrollY;
  const top = story.getBoundingClientRect().top + y;
  geo = {
    vh,
    storyTop: top,
    storyEnd: top + story.offsetHeight - vh,
    beats: beats.map((b) => ({ top: b.getBoundingClientRect().top + y, h: b.offsetHeight })),
  };
}
measure();

// Beat one opens assembled: a short time-based ramp hands over to scroll.
const load = { k: 0 };
gsap.to(load, { k: 1, duration: REDUCED ? 0 : 1.8, delay: 0.25, ease: "power3.out" });

const last = { p: -1, ka: [], o: [], still: -1, dim: -1, phase: -1, secs: -1 };
let storyP = 0;

function update() {
  const y = scrollY();
  const { vh, storyTop, storyEnd } = geo;
  const p = clamp((y - storyTop) / Math.max(1, storyEnd - storyTop));
  storyP = p;

  // Beats: assembly (--ka) and visibility (--o)
  // Each caption is a fixed layer. k runs 0 to 1 across its band of scroll:
  // a short eased entrance, a long fully readable plateau, a short exit.
  geo.beats.forEach((b, i) => {
    const lastBeat = i === beats.length - 1;
    const span = lastBeat ? Math.max(1, b.h - vh) : b.h;
    const k = (y - b.top) / span;
    let ka = clamp(k / (lastBeat ? 0.4 : 0.22));
    if (i === 0) ka = Math.max(ka, load.k);
    if (REDUCED) ka = 1;
    const fadeIn = i === 0 ? 1 : clamp(k / 0.05);
    const fadeOut = lastBeat
      ? clamp((storyEnd + vh * 0.35 - y) / (vh * 0.35))
      : clamp((1 - k) / 0.12);
    const o = k < 0 || (k > 1 && !lastBeat) ? 0 : Math.min(fadeIn, fadeOut);
    if (Math.abs(ka - (last.ka[i] ?? -1)) > 0.003) { beatInners[i].style.setProperty("--ka", ka.toFixed(4)); last.ka[i] = ka; }
    if (Math.abs(o - (last.o[i] ?? -1)) > 0.003) {
      beatInners[i].style.setProperty("--o", o.toFixed(4));
      beatInners[i].classList.toggle("is-off", o < 0.01);
      last.o[i] = o;
    }
  });

  // Shot timer: 00 to 25 seconds across the film
  const secs = Math.min(25, Math.floor(p * 25.0001));
  if (secs !== last.secs) { timerNum.textContent = String(secs).padStart(2, "0"); last.secs = secs; }
  if (Math.abs(p - last.p) > 0.0005) { timer.style.setProperty("--tp", p.toFixed(4)); last.p = p; }
  const phase = p >= 0.985 ? 4 : Math.min(3, Math.floor(p * 4));
  if (phase !== last.phase) { timerLabel.textContent = PHASES[phase]; last.phase = phase; }
  body.classList.toggle("in-story", y < storyEnd + vh * 0.25);
  body.classList.toggle("shot-done", p >= 0.985);

  // If the part of the film this scroll needs hasn't downloaded yet, show the
  // chapter still instead of a frozen frame, and switch back the moment it arrives.
  let gap = false;
  if (!STATIC && videoOn) {
    gap = !isBuffered(p * filmEnd());
  }
  if (gap !== last.gap) { body.classList.toggle("film-gap", gap); last.gap = gap; }

  // Chapter stills crossfade with the scroll whenever the film isn't showing
  if (STATIC || !videoOn || gap) {
    const idx = p >= 0.93 ? 4 : Math.min(3, Math.floor(p * 4));
    if (idx !== last.still) { stills.forEach((im, j) => im.classList.toggle("is-on", j === idx)); last.still = idx; }
  }

  // The film dims behind the sections after the story
  const dim = clamp((y - storyEnd) / (vh * 0.7)) * 0.84 + clamp((y - storyEnd - vh * 2.2) / vh) * 0.15;
  if (Math.abs(dim - last.dim) > 0.002) {
    stageDim.style.opacity = dim.toFixed(3);
    atmos.style.opacity = (1 - dim * 0.75).toFixed(3);
    last.dim = dim;
  }

  // Nav: solid after the film, hides while scrolling down through the story
  nav.classList.toggle("is-solid", y > storyEnd - vh * 0.2);
}

let lastY = 0;
function navDirection() {
  const y = scrollY();
  const down = y > lastY + 2, up = y < lastY - 2;
  if (y < 80) nav.classList.remove("is-hidden");
  else if (down) nav.classList.add("is-hidden");
  else if (up) nav.classList.remove("is-hidden");
  lastY = y;
}

if (lenis) lenis.on("scroll", () => { update(); navDirection(); });
else addEventListener("scroll", () => { update(); navDirection(); }, { passive: true });
gsap.ticker.add(update);
addEventListener("resize", () => { measure(); update(); ScrollTrigger.refresh(); });
let touched = false;
["wheel", "touchstart", "keydown", "pointerdown"].forEach((ev) => addEventListener(ev, () => { touched = true; }, { once: true, passive: true }));
addEventListener("load", () => {
  // The story always starts at the first beat, unless the visitor already began scrolling.
  if (!location.hash && !touched) { window.scrollTo(0, 0); lenis?.scrollTo(0, { immediate: true, force: true }); }
  measure(); update(); ScrollTrigger.refresh();
});

// ---------- The scrubbed film (wide on desktop, portrait on phones) ----------
const bgv = $("#bgv");
const FILMS = {
  wide: { url: "./film.mp4", bytes: 6941613 },
  tall: { url: "./film-mobile.mp4", bytes: 4789772 },
};
let seekBusy = false, pendingT = null, shownT = -1, smoothT = 0;
function isBuffered(t) {
  if (filmInMemory) return true; // the whole film is downloaded: every frame is available
  const b = bgv.buffered;
  for (let i = 0; i < b.length; i++) if (t >= b.start(i) - 0.05 && t <= b.end(i) + 0.05) return true;
  return false;
}
let seekStart = 0, filmInMemory = false;
function doSeek(t) {
  seekBusy = true; pendingT = null; shownT = t; seekStart = performance.now(); bgv.currentTime = t;
}
function requestSeek(t) {
  if (!bgv.duration) return;
  if (Math.abs(t - shownT) < 0.012) return;
  // Chrome sometimes never finishes a seek. After 600 ms, give up on it and seek again.
  if (seekBusy && performance.now() - seekStart > 600) seekBusy = false;
  // A seek waiting on data that hasn't arrived must not block a seek we can show now.
  const stalled = seekBusy && !isBuffered(shownT) && isBuffered(t);
  if (seekBusy && !stalled) { pendingT = t; return; }
  doSeek(t);
}
bgv.addEventListener("seeked", () => {
  seekBusy = false;
  if (pendingT !== null) { const t = pendingT; pendingT = null; requestSeek(t); }
});
bgv.addEventListener("error", () => { seekBusy = false; pendingT = null; body.classList.add("video-failed"); });

// Stay clear of the last few frames: Chrome can hang seeking right at the end.
function filmEnd() { return Math.max(0, bgv.duration - 0.2); }
function driveFilm() {
  if (!videoOn) return;
  const target = storyP * filmEnd();
  // Re-issue a pending seek if the last one was abandoned by the watchdog.
  if (pendingT !== null && seekBusy && performance.now() - seekStart > 600) { seekBusy = false; }
  if (isBuffered(target)) {
    // Normal case: glide smoothly toward the scroll position.
    if (!isBuffered(smoothT)) smoothT = target;
    smoothT += (target - smoothT) * 0.16;
    if (Math.abs(target - smoothT) < 0.004) smoothT = target;
    requestSeek(smoothT);
  } else {
    // That part hasn't downloaded: jump straight to it, so the browser fetches it
    // next instead of crawling through everything in between. The still shows meanwhile.
    smoothT = target;
    if (!seekBusy || Math.abs(target - shownT) > 1.5) {
      doSeek(target);
    }
  }
}

// The film streams: it starts scrubbing as soon as its first part arrives, and the
// browser fetches the rest in the background (Vercel serves byte ranges). Until the
// first frame is ready, the chapter stills change with the scroll, so it never looks stuck.
let filmKind = null, ticking = false;
const bar = $(".stage-load");
function showBuffered() {
  if (!bgv.duration) return;
  const b = bgv.buffered;
  const end = b.length ? b.end(b.length - 1) : 0;
  bar.style.setProperty("--load", Math.min(1, end / bgv.duration).toFixed(3));
  if (end >= bgv.duration - 0.1) body.classList.add("film-buffered");
}
bgv.addEventListener("progress", showBuffered);
// Chrome's streaming of a paused video can stall part-way, which froze the film.
// So the film downloads in full (with a progress line) and plays from memory, where
// every seek is instant. The chapter stills follow the scroll until it's ready.
let filmAbort = null, filmUrl = null;
async function loadFilm() {
  if (STATIC) return;
  const kind = MOBILE ? "tall" : "wide";
  if (kind === filmKind) return;
  filmKind = kind;
  filmAbort?.abort();
  filmAbort = new AbortController();
  videoOn = false;
  filmInMemory = false;
  body.classList.remove("video-ready", "video-failed", "film-buffered");
  bar.style.setProperty("--load", 0.03);
  seekBusy = false; pendingT = null; shownT = -1;
  const { url, bytes } = FILMS[kind];
  let blob;
  try {
    const res = await fetch(url, { signal: filmAbort.signal });
    if (!res.ok || !res.body) throw new Error("film");
    const total = Number(res.headers.get("Content-Length")) || bytes;
    const reader = res.body.getReader();
    const chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      bar.style.setProperty("--load", Math.max(0.03, Math.min(1, got / total)).toFixed(3));
    }
    blob = new Blob(chunks, { type: "video/mp4" });
  } catch (e) {
    if (e.name !== "AbortError" && kind === filmKind) body.classList.add("video-failed");
    return;
  }
  if (kind !== filmKind) return;
  if (filmUrl) URL.revokeObjectURL(filmUrl);
  filmUrl = URL.createObjectURL(blob);
  filmInMemory = true;
  bgv.preload = "auto";
  body.classList.add("film-buffered");
  bgv.src = filmUrl;
  bgv.load();
  bgv.addEventListener("loadeddata", async () => {
    if (kind !== filmKind) return; // the screen changed size meanwhile
    // iOS Safari only paints seeks after the video has played once.
    try { await bgv.play(); bgv.pause(); } catch {}
    smoothT = storyP * filmEnd();
    videoOn = true;
    showBuffered();
    requestSeek(smoothT);
    bgv.addEventListener("seeked", () => body.classList.add("video-ready"), { once: true });
  }, { once: true });
  if (!ticking) { gsap.ticker.add(driveFilm); ticking = true; }
}
loadFilm();

// ---------- Live dust over the film ----------
if (!REDUCED) {
  // Start the dust only when the browser is idle, so it never blocks the first scrolls.
  const startDust = () => import("./atmosphere.js").then(({ initAtmosphere }) => initAtmosphere({ getVelocity: velocity }));
  const whenIdle = (fn) => ("requestIdleCallback" in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500));
  if (document.readyState === "complete") whenIdle(startDust);
  else addEventListener("load", () => whenIdle(startDust), { once: true });
}

// ---------- Sections after the film ----------
if (!REDUCED) {
  $$("[data-reveal]").forEach((el) => {
    gsap.fromTo(el,
      { y: 46, opacity: 0, filter: "blur(8px)" },
      { y: 0, opacity: 1, filter: "blur(0px)", duration: 1.2, ease: "expo.out",
        scrollTrigger: { trigger: el, start: "top 88%", toggleActions: "play none none reverse" } });
  });

  $$("[data-parallax]").forEach((el) => {
    gsap.fromTo(el, { yPercent: -Number(el.dataset.parallax) }, {
      yPercent: Number(el.dataset.parallax), ease: "none",
      scrollTrigger: { trigger: el.closest("section"), start: "top bottom", end: "bottom top", scrub: true },
    });
  });
  $$("[data-parallax-bg]").forEach((el) => {
    gsap.fromTo(el, { yPercent: -8 }, {
      yPercent: 8, ease: "none",
      scrollTrigger: { trigger: el.closest("section"), start: "top bottom", end: "bottom top", scrub: true },
    });
  });
}

// The big dial: ticks for every second, drawn and counted on scroll
const ticks = $(".shot__ticks");
for (let s = 0; s < 25; s++) {
  const a = (s / 25) * Math.PI * 2;
  const major = s % 5 === 0;
  const r1 = major ? 152 : 160, r2 = 168;
  const l = document.createElementNS("http://www.w3.org/2000/svg", "line");
  l.setAttribute("x1", 200 + Math.cos(a) * r1); l.setAttribute("y1", 200 + Math.sin(a) * r1);
  l.setAttribute("x2", 200 + Math.cos(a) * r2); l.setAttribute("y2", 200 + Math.sin(a) * r2);
  if (major) l.classList.add("is-major");
  ticks.appendChild(l);
}
const dial = $(".shot__dial");
const dialNum = $(".shot__num");
if (REDUCED) dial.style.setProperty("--dial", 1);
else {
  ScrollTrigger.create({
    trigger: dial, start: "top 85%", end: "center 62%", scrub: 0.6,
    onUpdate: (st) => {
      dial.style.setProperty("--dial", st.progress.toFixed(4));
      dialNum.textContent = String(Math.round(st.progress * 25)).padStart(2, "0");
    },
  });
}

// The beans path draws itself
const pathEl = $(".path__line path");
const pathBox = $(".path");
pathBox.style.setProperty("--len", Math.ceil(pathEl.getTotalLength()));
if (REDUCED) pathBox.style.setProperty("--draw", 1);
else {
  ScrollTrigger.create({
    trigger: pathBox, start: "top 85%", end: "top 45%", scrub: 0.6,
    onUpdate: (st) => pathBox.style.setProperty("--draw", st.progress.toFixed(4)),
  });
  gsap.from(".path__steps li", {
    opacity: 0, y: 16, stagger: 0.18, duration: 0.9, ease: "expo.out",
    scrollTrigger: { trigger: pathBox, start: "top 70%", toggleActions: "play none none reverse" },
  });
}

// The map route draws to the pin
const map = $(".map");
if (REDUCED) map.style.setProperty("--route", 1);
else {
  ScrollTrigger.create({
    trigger: map, start: "top 90%", end: "center 55%", scrub: 0.6,
    onUpdate: (st) => map.style.setProperty("--route", st.progress.toFixed(4)),
  });
}

// Menu cards tilt toward the cursor (desktop only, 6 degrees at most)
if (matchMedia("(hover: hover) and (pointer: fine)").matches && !REDUCED) {
  $$("[data-tilt]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const yy = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${(x * 7).toFixed(2)}deg) rotateX(${(-yy * 7).toFixed(2)}deg)`;
    });
    card.addEventListener("pointerleave", () => { card.style.transform = ""; });
  });
}

// ---------- Open now, from the visitor's own clock ----------
(function openStatus() {
  const hours = { 0: [9, 16], 1: [7, 19], 2: [7, 19], 3: [7, 19], 4: [7, 19], 5: [7, 19], 6: [8, 18] };
  const now = new Date();
  const d = now.getDay();
  const h = now.getHours() + now.getMinutes() / 60;
  const [o, c] = hours[d];
  const el = $("#openStatus");
  const txt = $(".status-text", el);
  if (h >= o && h < c) {
    el.classList.add("is-open");
    txt.textContent = `Open now, until ${c}:00 today`;
  } else {
    const tomorrow = hours[(d + 1) % 7][0];
    txt.textContent = h < o ? `Closed now, we open at ${o}:00 today` : `Closed now, we open at ${tomorrow}:00 tomorrow`;
  }
  $$(".hours tr").forEach((tr) => {
    if (tr.dataset.days.split(",").map(Number).includes(d)) tr.classList.add("is-today");
  });
})();

requestAnimationFrame(() => { measure(); update(); ScrollTrigger.refresh(); });

if (import.meta.env.DEV) {
  window.__lenis = lenis; window.__ST = ScrollTrigger; window.__bgv = bgv;
  window.__geo = () => geo;
}
