// Loads the site on a throttled connection and reports when the film becomes usable.
// Usage: node slow-test.mjs <url> [kbps]
import { chromium } from "playwright-core";

const url = process.argv[2] || "http://localhost:5173/";
const kbps = Number(process.argv[3] || 4000);
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const cdp = await page.context().newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.emulateNetworkConditions", {
  offline: false, latency: 80,
  downloadThroughput: (kbps * 1000) / 8, uploadThroughput: (kbps * 1000) / 8,
});
const t0 = Date.now();
const s = () => ((Date.now() - t0) / 1000).toFixed(1) + "s";
await page.goto(url, { waitUntil: "domcontentloaded" });
console.log(s(), "page shown");
await page.waitForFunction(() => window.__geo && window.__lenis, null, { timeout: 60000 });
// Scroll to the espresso chapter right away, before the film has loaded.
await page.evaluate(() => window.__lenis.scrollTo(window.__geo().storyEnd * 0.6, { immediate: true, force: true }));
await page.waitForTimeout(400);
console.log(s(), "stills while loading:", await page.evaluate(() => [...document.querySelectorAll(".stills img")].map((i) => (i.classList.contains("is-on") ? 1 : 0)).join(""),
  ), "stills visible:", await page.evaluate(() => getComputedStyle(document.querySelector(".stills")).display));
await page.waitForFunction(() => document.body.classList.contains("video-ready"), null, { timeout: 120000 });
console.log(s(), "film ready and scrubbing, at", await page.evaluate(() => window.__bgv.currentTime.toFixed(1)), "s of film; buffered",
  await page.evaluate(() => { const b = window.__bgv.buffered; return b.length ? b.end(b.length - 1).toFixed(1) : 0; }), "s");
await page.evaluate(() => window.__lenis.scrollTo(window.__geo().storyEnd * 0.95, { immediate: true, force: true }));
await page.waitForTimeout(3000);
console.log(s(), "after scrolling to the end, film at", await page.evaluate(() => window.__bgv.currentTime.toFixed(1)), "s");
await page.waitForFunction(() => document.body.classList.contains("film-buffered"), null, { timeout: 180000 }).catch(() => {});
console.log(s(), "fully buffered:", await page.evaluate(() => document.body.classList.contains("film-buffered")));
await browser.close();
