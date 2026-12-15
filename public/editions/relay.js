// All the patch leads start and end on one eight-column jack field.
const ink = "var(--ink)",
  paper = "var(--paper)",
  red = "var(--a)",
  jade = "var(--b)",
  brass = "var(--c)";
const repeat = (n, draw) =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");
const circle = (x, y, r, color, stroke = "none", width = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="${width}"/>`;
const line = (d, color, width) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const screw = (x, y) => `<g transform="translate(${x} ${y})">
  ${circle(0, 0, 5, paper, ink, 1.7)}${line("M-2 2 2 -2", ink, 1.6)}
</g>`;

const jack = (x, y) => `<g transform="translate(${x} ${y})">
  ${circle(1, 2, 17.5, ink)}
  ${circle(0, 0, 17, paper, ink, 2)}
  ${circle(0, 0, 13, ink)}
  ${circle(0, 0, 9.5, paper)}
  ${circle(0, 0, 7.2, ink)}
  ${line("M-6 -3Q-4 -7 0 -6", paper, 1)}
</g>`;
function lead(x, end, low, color, sway) {
  const d = `M${x + 3} 105 C${x + sway} ${low} ${end + sway} ${low + 29} ${end + 4} 187`;
  const plug = (
    px,
    py,
  ) => `<g transform="translate(${px} ${py}) rotate(-8)" stroke="${ink}" stroke-width="2.8">
    <rect x="-8" y="-4" width="16" height="26" rx="5" fill="${paper}"/>
    <path d="M-9 5H9L11 21L7 31H-7L-11 21Z" fill="${color}"/>
    <path d="M-10 11H10M-10 16H10M-10 21H10M-6 26H6" stroke-width="1.6"/>
    ${line("M-6 8V19", paper, 1.8)}
    </g>`;
  return `<g>${line(d, ink, 16)}${line(d, color, 10)}
    <g opacity=".58" transform="translate(-2 -2)">${line(d, paper, 1.45)}</g>
    ${plug(x, 75)}${plug(end, 157)}</g>`;
}

const panel = `<g transform="matrix(1 -.135 .18 .92 77 184)" stroke="${ink}" stroke-linejoin="round">
  <rect x="-12" y="27" width="432" height="211" rx="20" fill="${ink}" stroke-width="6"/>
  <path d="M-13 215V52Q-13 29 5 9L25 32H423L431 192Q430 210 415 230Q410 239 393 239H6Z" stroke-width="5" fill="${jade}"/>
  ${repeat(73, (i) => `<path d="M${10 + 5.3 * i} 211l-7 23" stroke-width="2"/>`)}
  <rect x="0" y="0" width="432" height="212" rx="18" fill="${paper}" stroke-width="5.5"/>
  <rect x="8" y="8" width="416" height="196" rx="13" fill="none" stroke-width="1.4"/>
  <rect x="27" y="21" width="378" height="23" rx="10" fill="${ink}"/>
  ${repeat(8, (i) => {
    const x = 48 + i * 48;
    return `${circle(x, 32.5, 6.4, i === 0 || i === 3 || i === 6 ? brass : paper)}
      ${circle(x, 32.5, 3, i === 0 || i === 3 || i === 6 ? red : ink)}
      ${jack(x, 75)}${jack(x, 157)}
      <rect x="${x - 18}" y="103" width="36" height="22" fill="${paper}" stroke-width="1.2" rx="3"/>
      <text x="${x}" y="120" fill="${ink}" stroke="none" text-anchor="middle" font-size="16" font-family="IBM Plex Mono,monospace" font-weight="500">0${i + 1}</text>
      ${line(`M${x - 8} 188h16`, ink, 2)}
      ${i < 7 ? line(`M${x + 24} 57v124`, ink, 0.55) : ""}`;
  })}
  ${screw(17, 17)}${screw(415, 17)}${screw(17, 195)}${screw(415, 195)}
  ${lead(336, 96, 358, brass, -47)}
  ${lead(48, 240, 281, red, -30)}
  ${lead(192, 384, 377, jade, 59)}
</g>`;

// The mouthpiece and earpiece share a fluted cap, mirrored about the grip.
const cap = `<g transform="translate(-108 24) rotate(24)">
  <rect x="-34" y="-15" width="68" height="44" rx="14" fill="${red}" stroke="${ink}" stroke-width="5"/>
  ${line("M-23 -5V14", paper, 3)}
  <rect x="-42" y="10" width="84" height="23" rx="9" fill="${red}" stroke="${ink}" stroke-width="5"/>
  ${repeat(13, (i) => line(`M${-33 + i * 5.5} 15v11`, ink, 1.9))}
  <ellipse cy="30" rx="41" ry="11" fill="${ink}"/>
  <ellipse cy="31" rx="27" ry="6.4" fill="${paper}"/>
  ${repeat(7, (i) => circle(-19 + i * 6.3, 31, 1.65, ink))}
</g>`;
const handset = `<g transform="translate(302 72) rotate(-9)">
  <g class="wobble">
    <path d="M-144 36Q-150 8 -130 -7Q-111 -22 -94 -14Q-77 -27 -10 -27Q71 -27 94 -14Q115 -23 135 -1Q150 12 144 36L98 55Q84 54 78 22Q68 12 0 12T-78 22Q-86 49 -98 55Z" fill="${red}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>
    ${line("M-87 -8C-49 -22 40 -21 80 -9M-134 17Q-130 -3 -112 -6", paper, 4)}
    ${line("M-96 29Q-96 2 -72 0Q-16 -6 57 -1Q86 -1 91 21", ink, 2)}
    ${cap}<g transform="scale(-1 1)">${cap}</g>
  </g>
</g>`;
const cable =
  "M184 129Q156 145 109 118Q62 90 56 158" +
  repeat(12, () => `c-36 -6 -18 21 7 9c25 -11 8 -23 -7 3`) +
  "C43 344 80 341 95 344";
const flare = `
  <path d="M459 81l34 -38 -5 23 42 -16 -28 29 12 4 -53 11Z" fill="${brass}" stroke="${ink}" stroke-width="3.5"/>
  ${line("M540 131l31 -8M535 113l28 -19M543 151l39 9", red, 6)}`;
const hero = `
  <g fill="${ink}" opacity=".2">
    ${repeat(19, (j) => `<path d="M364 ${170 + j * 8}h220" stroke="${ink}" stroke-width="${2 + Math.sin((j / 19) * Math.PI) * 1.4}" stroke-dasharray=".01 7.99" stroke-linecap="round"/>`)}
  </g>
  ${flare}${line(cable, ink, 6.7)}${line(cable, jade, 2.1)}
  ${panel}${handset}
`;

// Small enamel station badges. Distinct silhouettes inside a common bezel.
const icons = [
  line("M15 34v-3a17 17 0 0 1 34 0v3", ink, 5) +
    '<rect x="12" y="30" width="12" height="18" rx="5"/><rect x="40" y="30" width="12" height="18" rx="5"/>',
  '<path d="M37 10 14 35H29L23 54 50 26H35Z"/>',
  line(
    "M24 22a14 14 0 0 0 0 20M40 22a14 14 0 0 1 0 20M17 16a23 23 0 0 0 0 32M47 16a23 23 0 0 1 0 32",
    ink,
    4,
  ) + circle(32, 32, 6, ink),
  '<path d="M13 23h12l18-11v40L25 41H13Z"/>' + line("M49 24q6 8 0 16", ink, 4),
  line("M11 32h7l5 -12 7 28 7 -33 6 17h10", ink, 4.5),
  '<rect x="12" y="17" width="40" height="27" rx="11"/><path d="M23 42 17 53 35 41Z"/>' +
    line("M21 31h22", paper, 4),
  line("M20 16v32M32 16v32M44 16v32", ink, 3) +
    circle(20, 34, 5.6, ink) +
    circle(32, 23, 5.6, ink) +
    circle(44, 39, 5.6, ink),
  '<path d="M17 26h30v8c0 8-7 15-15 15s-15-7-15-15Z"/>' +
    line("M25 17v10M39 17v10M32 43v9", ink, 5),
];
const avatars = icons.map(
  (icon, i) => `<g fill="${ink}">
  ${circle(32, 33, 29, ink)}
  ${circle(32, 31, 27, [brass, jade, red, paper][i % 4], ink, 2.5)}
  ${icon}</g>`,
);
const mark = `<g transform="rotate(-32 32 32)">
  <path d="M5 32Q2 17 12 15Q32 8 52 15Q61 17 59 32L45 35 41 25H23L19 35Z" fill="${red}" stroke="${ink}" stroke-width="3.8"/>
  ${line("M6 36l14 -1M44 35l14 1M32 24v22h9", ink, 5.5)}
  ${circle(45, 46, 5, brass, ink, 3)}</g>`;
const traces = `<path d="M0 580H142L290 728V785H479L594 900H0Z" fill="${jade}" opacity=".3"/><g opacity=".66">${repeat(
  10,
  (i) => {
    const x = 74 + i * 38,
      y = 832 - i * 19;
    return (
      line(`M-20 ${y}h${x}l48 48v270`, i % 3 === 0 ? red : ink, 3) +
      circle(x - 20, y, 7, paper, ink, 3)
    );
  },
)}</g>`;
export default {
  name: "Switchboard",
  pitch: "Two friends on the same line cancel the steal.",
  light: ["#d8eee6", "#143330", "#E6512E", "#49A998", "#F5BC48"],
  dark: ["#102829", "#F7E8CB", "#FB7144", "#52BCAE", "#F0BF53"],
  mark,
  hero,
  avatars,
  backdrop: `${traces}<g transform="translate(1440 900) rotate(180)">${traces}</g>`,
};
