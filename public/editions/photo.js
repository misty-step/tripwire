// A two-colour timing dial and a striped, three-lane letterpress track.
const ink = "var(--ink)",
  paper = "var(--paper)",
  hot = "var(--a)",
  blue = "var(--b)",
  gold = "var(--c)";
const draw = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const path = (d, fill, stroke = "none", width = 0) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
const dot = (cx, cy, r, fill, stroke = "none", width = 0) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const star = (
  x,
  y,
  s,
  color,
) => `<g transform="translate(${x} ${y}) scale(${s})">
  ${path("M0 -31Q2 -4 22 0Q2 2 0 31Q-2 4 -22 0Q-3 -3 0 -31", color)}
</g>`;
const eight = `<g fill-rule="evenodd">
  ${path("M-27 -3Q-40 -11 -40 -28C-40 -74 40 -74 40 -28Q40 -11 27 -3C56 13 44 63 0 63C-44 63 -56 13 -27 -3ZM-14 -27C-14 -9 14 -9 14 -27C14 -45 -14 -45 -14 -27ZM-17 27C-17 48 17 48 17 27C17 6 -17 6 -17 27Z", ink)}
</g>`;
const watch = `<g transform="translate(198 158) rotate(13)">
  <g stroke="${ink}" stroke-width="5">
    <rect x="-16" y="-127" width="32" height="29" rx="3" fill="${gold}"/>
    <rect x="-26" y="-139" width="52" height="18" rx="5" fill="${ink}"/>
    ${draw(9, (i) => path(`M${-20 + i * 5} -135v10`, "none", paper, 1.8))}
    <g transform="rotate(47)">
      <rect x="-11" y="-124" width="22" height="26" rx="4" fill="${paper}"/>
      <rect x="-15" y="-129" width="30" height="12" rx="3" fill="${hot}"/>
    </g>
  </g>
  ${dot(-5, 7, 109, ink)}
  ${dot(0, 0, 108, paper, ink, 6)}
  ${dot(0, 0, 98, paper, ink, 2)}
  ${path("M0 -92A92 92 0 1 1 -85 35L-65 26A70 70 0 1 0 0 -70Z", gold)}
  ${path("M0 -92A92 92 0 0 1 85 35L65 26A70 70 0 0 0 0 -70Z", hot)}
  ${draw(64, (i) => `<path transform="rotate(${(i * 360) / 64})" d="M0 -94v${i % 8 === 0 ? 23 : i % 4 === 0 ? 13 : 8}" stroke="${ink}" stroke-width="${i % 8 === 0 ? 4.7 : 1.8}"/>`)}
  <g transform="rotate(-13) skewX(-10)">${eight}</g>
</g>`;

// The checkered tape, speed lines and lettering share the same incline.
const track = `<g transform="translate(40 433) rotate(-23)">
  ${[hot, gold, blue]
    .map(
      (color, i) => `<g transform="translate(0 ${-113 + i * 69})">
    ${path(`M${i * 17 + 35} -25H602L574 26H${i * 17 + 7}Z`, color)}
    ${draw(3, (n) => path(`M${i * 17 + 9 + n * 24} ${-19 + n * 17}h${127 + i * 12}l-4 6H${i * 17 + 7 + n * 24}Z`, paper))}
    ${path("M573 -25h38l-27 51h-38ZM619 -25h10l-27 51h-10Z", ink)}
    ${path("M112 19H505L502 22H110Z", paper)}
  </g>`,
    )
    .join("")}
  ${path("M512 -159h41l-13 234h-41Z", paper, ink, 3)}
  <g transform="translate(512 -159) skewX(-3.18)">
    ${draw(17, (j) =>
      draw(3, (i) =>
        (i + j) % 2 === 0
          ? `<rect x="${i * 13.65}" y="${13.75 * j}" width="13.85" height="13.95" fill="${ink}"/>`
          : "",
      ),
    )}
  </g>
  ${path("M489 76h62v8h-62ZM503 -165h61v7h-61Z", ink)}
</g>`;

function bubble(x, y, k, accent, glyph, tail = 1) {
  const contour =
    "M-39 -49H27Q72 -49 72 -8Q72 31 24 31H-4L-50 55L-40 30Q-82 30 -82 -8Q-82 -49 -39 -49Z";
  return `<g transform="translate(${x} ${y}) rotate(-14) scale(${k}) skewX(-16)">
    <g class="wobble">
      <g transform="translate(-65) scale(${tail} 1) translate(65)">${path("M-169 -32H-34V-23H-172ZM-215 -12H-28V2H-218ZM-134 12H-59V21H-138Z", ink)}</g>
      <g transform="translate(-7 8)">${path(contour, ink, ink, 7)}</g>
      ${path(contour, paper, ink, 6)}
      ${path("M-66 -17Q-60 -39 -37 -39H17Q-15 -36 -32 -34Q-55 -33 -66 -17Z", accent)}
      ${glyph}
    </g>
  </g>`;
}
const exclaim = `${path("M-15 -39H7L3 -3H-11Z", hot)}${dot(-4, 12, 9, ink)}`;
const ask = `${path("M-29 -20Q-27 -40 -5 -40Q18 -40 18 -22Q18 -11 4 -5L0 1H-15Q-16 -10 -4 -16Q7 -25 -5 -26Q-11 -26 -12 -20Z", ink)}${dot(-7, 14, 8, blue)}`;
const pauses = draw(3, (i) => dot(-31 + i * 26, -6, 10, [hot, ink, blue][i]));
const hero = `
  ${track}
  ${path("M21 139l78 -26 -2 9ZM45 183l73 -29 -4 10ZM62 211l63 -26 -5 10Z", ink)}
  ${watch}
  ${star(353, 63, 0.84, hot)}${star(394, 34, 0.46, blue)}
  ${star(75, 70, 0.5, gold)}${star(596, 73, 0.45, ink)}
  ${star(377, 403, 1.2, blue)}${star(425, 376, 0.53, hot)}
  ${bubble(239, 385, 0.85, blue, pauses)}
  ${bubble(326, 270, 1, gold, ask)}
  ${bubble(422, 146, 1.18, hot, exclaim, 0.25)}
`;

// Hand-drawn race numbers remain legible on the helmet at scoreboard size.
const numbers = [
  "M-5 -5L1 -9V9M-5 9H7",
  "M-6 -4C-6 -12 6 -12 6 -5Q6 -1 -6 9H7",
  "M-6 -9H6L-1 -1C10 -1 7 14 -6 8",
  "M4 9V-9L-7 3H8",
  "M6 -9H-5L-6 -1C11 -6 8 14 -6 8",
  "M4 -9Q-7 -9 -7 3C-7 12 7 12 7 3C7 -4 -5 -4 -7 3",
  "M-7 -9H7L-3 9",
  "M0 0C-8 0 -8 -10 0 -10C8 -10 8 0 0 0C-9 0 -9 10 0 10C9 10 9 0 0 0",
];
const avatars = numbers.map((d, i) => {
  const color = [hot, blue, gold, paper][i % 4];
  const stripe = [gold, hot, blue, hot, blue, gold, hot, blue][i];
  return `<g transform="rotate(-8 32 32)">
    ${path("M5 48V33C5 -1 49 -5 57 25L53 38L59 46Q60 51 55 52L20 56Z", color, ink, 3.4)}
    ${path("M29 8Q42 8 52 23L43 24Q37 13 29 8ZM35 43L55 40L57 45L34 49Z", stripe)}
    ${path("M31 24H59L54 38H31Z", ink, ink, 3)}
    ${path("M43 26h5l-6 9h-5ZM51 26h2l-6 9h-2Z", paper)}
    ${dot(21, 34, 14, paper, ink, 2.9)}
    <g transform="translate(21 34) scale(.87)" stroke-linecap="round">${path(d, "none", ink, 4.5)}</g>
  </g>`;
});
const mark = `<g transform="translate(33 34) skewX(-12)">
  ${path("M-32 -14H-7V-8H-32ZM-34 -3H-9V3H-34ZM-30 8H-9V14H-30Z", hot)}
  ${path("M-3 -28H14V-21H-3Z", ink)}
  ${dot(6, 0, 21, paper, ink, 4.5)}
  <g transform="translate(6 0) scale(.25)">${eight}</g>
</g>`;
const corner = draw(3, (i) =>
  path(
    `M-50 ${798 + i * 31}C187 ${704 + i * 31} 237 ${915 + i * 31} 442 ${830 + i * 31}L555 ${778 + i * 31}L592 ${800 + i * 31}L731 ${751 + i * 31}`,
    "none",
    [hot, gold, blue][i],
    26,
  ),
);
export default {
  name: "Photo Finish",
  pitch: "Race three answers over the line before the clock runs out.",
  light: ["#e2ebf8", "#1E2639", "#EB4629", "#3271AA", "#FFBB36"],
  dark: ["#131D31", "#FFF0D6", "#FF6242", "#4E91DD", "#FFCA51"],
  mark,
  hero,
  avatars,
  backdrop: `<g opacity=".74">${corner}<g transform="translate(1440 900) rotate(180)">${corner}</g></g>`,
};
