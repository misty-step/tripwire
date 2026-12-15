import wire from "./editions/wire.js";
import blurt from "./editions/blurt.js";
import cat from "./editions/cat.js";
import relay from "./editions/relay.js";
import photo from "./editions/photo.js";
import whisper from "./editions/whisper.js";
import deck from "./editions/deck.js";
import orchestra from "./editions/orchestra.js";
import {
  runSprings,
  stepSpring,
  springFromRatio,
} from "./manaburn/src/springs.mjs";

export const editions = {
  wire,
  blurt,
  deck,
  relay,
  cat,
  photo,
  whisper,
  orchestra,
};
export const ids = Object.keys(editions);
export const parts = ["art", "logo", "players", "background", "color", "clock"];
export function parseLook(value) {
  const fields = String(value || "").split(".");
  const first = ids.includes(fields[0]) ? fields[0] : "wire";
  return Object.fromEntries(
    parts.map((part, i) => [part, ids.includes(fields[i]) ? fields[i] : first]),
  );
}
export function code(look) {
  const tokens = parts.map((k) => look[k]);
  while (tokens.length > 1 && tokens.at(-1) === tokens[0]) tokens.pop();
  return tokens.join(".");
}
export const look = parseLook(
  typeof location !== "undefined"
    ? new URLSearchParams(location.search).get("look")
    : null,
);
export function gameURL(style, action = "") {
  const value = code(style);
  const query = [action, value !== "wire" ? "look=" + value : ""]
    .filter(Boolean)
    .join("&");
  return "/" + (query ? "?" + query : "");
}
export function palette(style) {
  const art = editions[style.color];
  return ["paper", "ink", "a", "b", "c"]
    .map((key, i) => `--${key}:light-dark(${art.light[i]},${art.dark[i]})`)
    .join(";");
}
export const svg = (art, box = "64 64", cls = "", extra = "") =>
  `<svg class="${cls}" viewBox="0 0 ${box}" aria-hidden="true" ${extra}>${art}</svg>`;
export const emblem = (style) =>
  svg(editions[style.logo].mark, "64 64", "emblem");
export const background = (style) =>
  svg(
    editions[style.background].backdrop,
    "1440 900",
    "screenprint",
    'preserveAspectRatio="none"',
  );
export const seat = (style, id) =>
  svg(editions[style.players].avatars[id % 8], "64 64", "avatar");
export const illustration = (style) =>
  svg(editions[style.art].hero, "640 500", "illustration");
export function cover(style) {
  return `<button type="button" class="print" data-act="pluck" aria-label="Pluck the wire">${illustration(style)}</button>`;
}

const letters = (text, attrs = "", size = 140, width = 382, x = 9, y = 125) =>
  `<text x="${x}" y="${y}" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" ${attrs}>${text}</text>`;
export function wordmark(style) {
  const slanted = 'font-style="italic"';
  const bold = 'font-family="var(--mb-sans)" font-weight="600"';
  const designs = {
    wire: letters("Tripwire", 'letter-spacing="-6"', 151, 388, 5, 119),
    blurt: `<g transform="rotate(-4 200 92) skewX(-5)">${[
      ["ink", 6],
      ["b", 3],
      ["a", 0],
    ]
      .map(([color, y]) =>
        letters(
          "TRIPWIRE",
          `${bold} fill="var(--${color})" stroke="var(--ink)" stroke-width="4" paint-order="stroke" letter-spacing="-8"`,
          125,
          365,
          22,
          128 + y,
        ),
      )
      .join("")}</g>`,
    deck: `<path d="M10 45Q200-10 390 45Q200 0 10 45M10 121Q200 164 390 121Q200 174 10 121" fill="var(--a)"/>${letters("TRIPWIRE", 'letter-spacing="3"', 98, 374, 13, 115)}`,
    relay:
      letters(
        "TRIPWIRE",
        'font-family="var(--mono)" font-weight="500" letter-spacing="-8" stroke="currentColor" stroke-width="2"',
        105,
        384,
        8,
        119,
      ) +
      `<path d="M11 137H390" stroke="var(--a)" stroke-dasharray="36 13" stroke-width="7"/>`,
    cat:
      letters("Trip", slanted, 151, 152, 6, 119) +
      letters("wire", 'letter-spacing="-6"', 151, 235, 154, 119) +
      `<path fill="var(--b)" d="M308 10l9 9-9 10-9-10z"/>`,
    photo: `<g transform="translate(32 -2) skewX(-14)">${letters("Tripwire", bold + ' letter-spacing="-9" stroke="currentColor" stroke-width="1.6"', 132, 361, 3, 116)}<path d="M0 135H350M0 146H240" stroke="var(--a)" stroke-width="6"/></g>`,
    whisper:
      letters("Tripwire", slanted, 141, 371, 5, 124) +
      `<path fill="var(--a)" d="M328 19q0 20 19 20-19 0-19 24 0-24-20-24 20 0 20-20"/>`,
    orchestra: Array.from("Tripwire", (ch, i) =>
      letters(
        ch,
        `transform="rotate(${[-7, 8, -5, 7, -3, 8, -7, 5][i]} ${[38, 84, 120, 164, 223, 272, 310, 359][i]} 89)" fill="var(--${i === 2 || i === 5 ? "a" : "ink"})"`,
        131,
        [72, 44, 27, 57, 77, 27, 43, 50][i],
        [4, 71, 112, 139, 192, 269, 298, 337][i],
        i % 2 ? 125 : 111,
      ),
    ).join(""),
  };
  return svg(
    `<g font-family="var(--serif)" fill="currentColor">${designs[style.logo]}</g>`,
    "400 164",
    "wordmark",
  );
}

export function pluck(button) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const part = button.querySelector(".wobble") || button.querySelector("svg");
  if (!part) return;
  const s = springFromRatio(520, 0.26);
  s.v = 330;
  runSprings((dt) => {
    if (!part.isConnected) return true;
    const done = stepSpring(s, dt);
    part.style.translate = done ? "" : `0 ${s.x}px`;
    return done;
  });
}

export function locks(players, style) {
  return `<div aria-hidden="true" class="locks">${players.map((p) => `<span class="${p.locked ? "taken" : ""}">${p.locked ? seat(style, p.id) : ""}</span>`).join("")}</div>`;
}

const repeat = (n, f) =>
  Array.from(
    { length: n },
    (_, i) => `<g transform="rotate(${(360 * i) / n})">${f(i)}</g>`,
  ).join("");
export function dial(seconds, style, attr = "id") {
  const d = style.clock;
  const designs = {
    wire: repeat(
      48,
      (i) =>
        `<path d="M0 -90v-${i % 6 === 0 ? 16 : 6}" stroke="currentColor" stroke-width="2"/>`,
    ),
    blurt: repeat(
      15,
      (i) =>
        `<path fill="var(--${i % 2 ? "a" : "b"})" d="M-23-71-8-109 16-79Z"/>`,
    ),
    deck: repeat(
      16,
      () => `<path fill="var(--a)" d="M0-108 7-96 0-84-7-96Z"/>`,
    ),
    relay: repeat(
      12,
      () =>
        `<circle cy="-94" r="10" fill="var(--paper)" stroke="currentColor" stroke-width="3"/><circle cy="-94" r="5" fill="var(--b)"/>`,
    ),
    cat: `<path d="M-76-21-86-103-18-72H18L86-103 76-21Z" fill="currentColor"/><path d="M-71-62-76-88-45-69M71-62 76-88 45-69" fill="var(--b)"/>`,
    photo: repeat(
      40,
      (i) =>
        `<path d="M-4-90 0-104H9L5-90Z" fill="var(--${i % 2 ? "a" : "ink"})"/>`,
    ),
    whisper: repeat(
      28,
      (i) =>
        `<ellipse cy="-92" rx="3" ry="${i % 2 ? 7 : 17}" fill="var(--a)"/>`,
    ),
    orchestra: repeat(
      28,
      (i) =>
        `<path d="M0-80v-${16 + 11 * Math.sin(i * 1.34)}" stroke="var(--${["a", "b", "c", "ink"][i % 4]})" stroke-width="8"/>`,
    ),
  };
  return `<div ${attr}="dial" role="timer"><svg viewBox="-110 -110 220 220" aria-hidden="true">${designs[d]}
    <circle r="80" fill="var(--ink)"/><circle ${attr}="sweep" r="81" fill="none" stroke="var(--a)" stroke-width="7" pathLength="1" stroke-dasharray="1" transform="rotate(-90)"/>
    </svg><span ${attr}="clock">${seconds}</span></div>`;
}
