// Records the Twenty Five site frame by frame: scroll down through the film,
// hold on the served cup, scroll back up. Time is driven by a fake clock, so every
// frame is exactly 1/30 s apart and the result is perfectly smooth.
// Usage: node record.mjs <url> <outDir> [width] [height]
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";

const url = process.argv[2] || "http://localhost:5173/";
const outDir = process.argv[3] || "frames";
const W = Number(process.argv[4] || 1920);
const H = Number(process.argv[5] || 1080);
const FPS = 30;
const STEP = 1000 / FPS;

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required", "--hide-scrollbars", "--force-color-profile=srgb"],
});
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.clock.install();
await page.goto(url, { waitUntil: "load" });
await page.waitForFunction(() => document.body.classList.contains("video-ready"), null, { timeout: 60000 });
await page.waitForFunction(() => document.fonts.status === "loaded");
// Let the opening headline finish assembling, then freeze time.
await page.clock.runFor(2600);
await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10));

const storyEnd = await page.evaluate(() => window.__geo().storyEnd);
const plan = [];
const hold = (y, secs) => { for (let i = 0; i < secs * FPS; i++) plan.push(y); };
const move = (a, b, secs) => { const n = Math.round(secs * FPS); for (let i = 1; i <= n; i++) plan.push(a + (b - a) * ease(i / n)); };
if (process.env.MODE === "full") {
  // The whole site, top to footer, pausing on each section.
  // Load every lazy image first so the layout is final before measuring.
  await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll("img")];
    imgs.forEach((i) => { i.loading = "eager"; });
    await Promise.all(imgs.map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = i.onerror = r; }))));
    await Promise.all(imgs.map((i) => i.decode().catch(() => {})));
    window.__lenis.resize();
    window.__ST.refresh();
  });
  await page.clock.runFor(100);
  const pos = await page.evaluate(() => {
    const vh = innerHeight;
    const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; };
    // Center a block in the screen, or show its top with a little air if it is taller than the screen.
    const frame = (s, air = 0.1) => { const b = box(s); return Math.round(b.h <= vh ? b.top - (vh - b.h) / 2 : b.top - vh * air); };
    return {
      shot: frame(".shot__copy", 0.15),
      beans: frame("#beans"),
      menu: Math.round(box(".menu__head").top - vh * 0.14),
      menu2: frame(".drink--c", 0.12),
      cafe: Math.round(box("#cafe").top + box("#cafe").h - vh),
      visit: frame(".visit__copy", 0.12),
      end: document.documentElement.scrollHeight - vh,
    };
  });
  console.log(pos);
  let y = 0;
  const go = (to, secs, pause) => { move(y, to, secs); y = to; hold(y, pause); };
  hold(0, 1.4);
  go(storyEnd, 14, 1.2);   // the film: beans to the served cup
  go(pos.shot, 2.4, 1.0);  // the 25 second dial
  go(pos.beans, 2.2, 1.0);
  go(pos.menu, 2.2, 0.8);
  go(pos.menu2, 1.8, 0.8);
  go(pos.cafe, 2.2, 1.0);
  go(pos.visit, 2.2, 1.2);
  go(pos.end, 2.0, 1.6);   // the footer
} else {
  hold(0, 1.6);              // the opening frame: beans and the headline
  move(0, storyEnd, 15);     // forward: beans, grind, espresso, milk, served
  hold(storyEnd, 2.2);       // rest on "Your 25 seconds start here."
  move(storyEnd, 0, 9);      // backward: the film rewinds
  hold(0, 1.4);
}
console.log(`frames: ${plan.length}  (${(plan.length / FPS).toFixed(1)} s)`);

let n = 0;
const MAXF = Number(process.env.MAXF || 1e9);
for (const y of plan.slice(0, MAXF)) {
  await page.evaluate((yy) => window.__lenis.scrollTo(yy, { immediate: true, force: true }), y);
  await page.clock.runFor(STEP);
  // Wait for the film to finish painting the frame the scroll asked for.
  await page.evaluate(() => new Promise((res) => { const v = window.__bgv; if (!v.seeking) return res(); v.addEventListener("seeked", () => res(), { once: true }); }));
  await page.clock.runFor(1);
  await page.evaluate(() => new Promise((res) => { const v = window.__bgv; if (!v.seeking) return res(); v.addEventListener("seeked", () => res(), { once: true }); }));
  await page.screenshot({ path: path.join(outDir, String(n).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 92 });
  n++;
  if (n % 60 === 0) console.log(`${n}/${plan.length}`);
}
await browser.close();
console.log("done", n);
