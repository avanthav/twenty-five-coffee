# Twenty Five

A cinematic scroll website for Twenty Five, a fictional slow espresso bar.
Scrolling plays a 31 second film: beans fall, grounds pour, espresso runs into a
teal cup, and a latte is served, while a shot timer counts from 00 to 25 seconds.

## Run it

```
cd website
npm install
npm run dev
```

Then open http://localhost:5173 in Chrome or Edge.

## Build it

```
cd website
npm run build -- --base=./
```

The `website/dist` folder is a static site that works on any host.

## What is in here

- `website/` the site (Vite, plain HTML, CSS and JavaScript, GSAP, Lenis, three.js)
- `assets/` raw media: Gemini images, the four Veo clips and the joined film
- `copy/brand-kit.md` the brand: palette, fonts, copy, design bans
- `CLAUDE.md` the build process this project follows
- `tools/` a local ffmpeg (`npm install` inside it restores the binary)

Twenty Five is fictional. All imagery and film are AI generated (Google Gemini and Veo).
