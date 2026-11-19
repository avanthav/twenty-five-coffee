# Twenty Five website

A cinematic scroll site for Twenty Five, a fictional slow espresso bar.

- Run it: `npm run dev`, then open http://localhost:5173 in Chrome or Edge.
- Build it: `npm run build -- --base=./` (output in `dist/`, ready for any static host).
- The film scrubs with the scroll: `public/film.mp4` (wide) on laptops and desktops,
  `public/film-mobile.mp4` (portrait 9:16) on phones and touch tablets.
  Phones and reduced-motion visitors get still frames for each chapter instead,
  and never download the film.
- There is no form. The main action is "Get directions", which opens Google Maps
  for the placeholder address. Address, phone, email and prices are placeholders:
  change them in `index.html`.
