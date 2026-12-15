// Three bundles of vibrating strings share a waveform. The intervals open into
// two speech bubbles when the strings cross. Keep the individual filaments.
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const mark = `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="6.5">
  <path stroke="var(--ink)" d="M5 22H18L28 7 39 30 48 18H59M5 42H16L27 29 38 56 49 42H59"/>
  <path stroke="var(--a)" d="M5 32H19L28 19 39 43 48 30H59"/></g>`;

const trace = (count, color, make) =>
  `<g fill="none" stroke="var(--${color})" stroke-width="1.72" stroke-linecap="round">${repeat(count, (i) => `<path d="${make(i / (count - 1))}"/>`)}</g>`;
const hero = `<g class="wobble" transform="rotate(-9 320 250)">
  ${trace(25, "ink", (t) => `M25 ${255 + t * 17} C112 ${257 + t * 16} ${106 + t * 40} ${115 + 275 * t} 192 ${115 + 275 * t} S${277 + t * 16} ${408 - 355 * t} 351 ${408 - 355 * t} S${433 + t * 34} ${127 + 206 * t} 489 ${127 + 206 * t} S551 ${254 - 22 * t} 613 ${254 - 22 * t}`)}
  ${trace(20, "a", (t) => `M25 ${252 - 16 * t} C108 ${252 - 12 * t} 118 ${350 - 201 * t} 189 ${350 - 201 * t} S271 ${89 + 273 * t} 345 ${89 + 273 * t} S435 ${386 - 273 * t} 490 ${386 - 273 * t} S560 ${224 + 51 * t} 613 ${224 + 51 * t}`)}
  ${trace(15, "ink", (t) => `M25 ${234 - t * 6} C118 232 102 ${395 - 77 * t} 187 ${395 - 77 * t} S271 ${49 + 85 * t} 350 ${49 + 85 * t} S432 ${358 - 101 * t} 491 ${358 - 101 * t} S554 276 613 ${277 - 11 * t}`)}
  <g stroke-width="5" stroke="var(--paper)" fill="var(--ink)"><circle cx="25" cy="251" r="13"/><circle cx="613" cy="251" r="13"/></g>
  <g fill="var(--a)" stroke="var(--paper)" stroke-width="5"><circle cx="187" cy="394" r="16"/><circle cx="350" cy="49" r="16"/><circle cx="490" cy="386" r="16"/></g>
</g>`;
const mouths = [
  "M22 39Q32 55 42 39",
  "M23 44L30 37 35 46 42 39",
  "M26 40H38",
  "M25 43Q32 33 40 44",
  "M24 42L41 38",
  "M27 42a5 5 0 1 0 10 0a5 5 0 1 0-10 0",
  "M23 42Q27 35 32 42T41 42",
  "M24 39H40Q33 53 24 39Z",
];
const avatars = mouths.map(
  (mouth, i) => `
  <g fill="var(--${i % 2 ? "a" : "ink"})">${repeat(6 + (i % 3), (k) => `<rect x="${6 + 7 * k}" y="${6 + 7 * Math.cos(k + i)}" width="5.5" height="${49 + 6 * Math.sin(k * 1.1 + i) - 7 * Math.cos(k + i)}" rx="3"/>`)}
  <rect x="10" y="16" width="44" height="35" rx="16" fill="var(--paper)" stroke="var(--ink)" stroke-width="2.5"/>
  <circle cx="24" cy="29" r="3.7"/><circle cx="39" cy="29" r="3.7"/>
  <path d="${mouth}" stroke="var(--ink)" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
);
const backdrop = `<g fill="none" stroke="var(--ink)" opacity=".22" stroke-width="1.25">${repeat(31, (i) => `<path d="M-20 ${600 + i * 7} C320 ${1200 - i * 15} 624 ${715 + i * 13} 900 ${826 + i * 4} S1370 ${1050 - i * 12} 1490 ${435 + i * 11}"/>`)}</g>`;
export default {
  name: "Live Wire",
  pitch: "Three spoken answers pull a single wave in different directions.",
  light: ["#ece7db", "#1b1a16", "#d33d1b", "#225c83", "#eda12c"],
  dark: ["#0e1115", "#ece8de", "#ff7047", "#82a8fa", "#ffd579"],
  mark,
  hero,
  avatars,
  backdrop,
};
