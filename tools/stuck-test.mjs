// Opens the site several times in fresh Chrome sessions, scrolls with real mouse-wheel
// input, and reports freezes (long tasks) and moments where the film stops following the scroll.
// Usage: node stuck-test.mjs <url> [runs]
import { chromium } from "playwright-core";

const url = process.argv[2] || "https://twenty-five-coffee.vercel.app/";
const runs = Number(process.argv[3] || 5);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });

for (let r = 1; r <= runs; r++) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__long = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: true });
  });
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.mouse.move(700, 450);
  const samples = [];
  let stuckFor = 0, worstStuck = 0, lastY = -1, scrollStuck = 0;
  // Scroll down in bursts, pause, scroll up a bit, continue: like a real visitor.
  await page.waitForFunction(() => document.body.classList.contains("video-ready"), null, { timeout: 90000 });
  const plan = [...Array(40).fill(220), ...Array(6).fill(0), ...Array(12).fill(-200), ...Array(30).fill(260), ...Array(10).fill(0), ...Array(28).fill(-320), ...Array(10).fill(0)];
  for (const dy of plan) {
    if (dy) await page.mouse.wheel(0, dy);
    await page.waitForTimeout(120);
    const s = await page.evaluate(() => {
      const v = document.getElementById("bgv"), st = document.getElementById("story");
      const end = st.offsetHeight - innerHeight, p = Math.min(1, Math.max(0, scrollY / end));
      const want = p * ((v.duration || 31) - 0.06);
      const b = v.buffered; let buffered = false;
      for (let i = 0; i < b.length; i++) if (want >= b.start(i) - 0.05 && want <= b.end(i) + 0.05) buffered = true;
      return { y: Math.round(scrollY), want, t: v.currentTime, seeking: v.seeking, ready: v.readyState, buffered, inStory: scrollY <= end,
        cls: document.body.className };
    });
    samples.push(s);
    // "Stuck film": inside the story, the needed part is downloaded, but the frame is >1.5 s away from where it should be.
    const off = s.inStory && s.buffered && s.cls.includes("video-ready") && !s.cls.includes("film-gap") && Math.abs(s.t - s.want) > 1.5;
    stuckFor = off ? stuckFor + 120 : 0;
    worstStuck = Math.max(worstStuck, stuckFor);
    if (dy && s.y === lastY) scrollStuck++;
    lastY = s.y;
  }
  const long = await page.evaluate(() => window.__long);
  const last = samples[samples.length - 1];
  console.log(`run ${r}: ${((Date.now() - t0) / 1000).toFixed(1)}s | longest freeze ${Math.max(0, ...long)} ms (${long.length} long tasks) | film off-track up to ${worstStuck} ms | wheel ignored ${scrollStuck}x | end: y=${last.y} film=${last.t.toFixed(1)}s want=${last.want.toFixed(1)}s seeking=${last.seeking}`);
  await context.close();
}
await browser.close();
