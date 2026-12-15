// The two court portraits share a waistline and read upright from opposite seats.
const paper = "var(--paper)",
  ink = "var(--ink)",
  red = "var(--a)",
  teal = "var(--b)",
  gold = "var(--c)";
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const shapes = [
  "M0 20C-3 12-21 4-21-8C-21-19-7-24 0-12C7-24 21-19 21-8C21 4 3 12 0 20Z",
  "M0-22C-3-16-20-5-20 4C-20 14-8 18-2 8L-3 13L-8 21H8L3 13L2 8C8 18 20 14 20 4C20-5 3-16 0-22Z",
  "M0-23Q6-10 17 0Q6 11 0 23Q-5 12-17 0Q-6-10 0-23Z",
  "M-4-3C-16-8-10-22 0-22C10-22 16-8 4-3C14-9 21-3 21 5C21 16 5 18 2 8L3 13L8 21H-8L-3 13L-2 8C-5 18-21 16-21 5C-21-3-14-9-4-3Z",
  "M-20-12L-9-5L0-18L9-5L20-12L14 9H-14ZM-14 12H14V17H-14Z",
  "M-14-20H14V-16H-14ZM-12-14H12Q11-3 3 0Q11 4 12 14H-12Q-11 4-3 0Q-11-3-12-14ZM-14 16H14V20H-14Z",
  "M0-22L5-8L17-16L10-3L22 0L10 4L17 16L5 8L0 22L-5 8L-17 16L-10 4L-22 0L-10-3L-17-16L-5-8Z",
  "M0-22A12 12 0 0 1 3 2V5H11V11H3V14H9V20H-3V2A12 12 0 0 1 0-22ZM0-16A6 6 0 1 0 0-4A6 6 0 1 0 0-16Z",
];
const suits = [red, ink, red, teal, gold, teal, red, ink];
const pip = (i, x, y, k = 1, fill = suits[i]) =>
  `<path transform="translate(${x} ${y}) scale(${k})" d="${shapes[i]}" fill-rule="evenodd" fill="${fill}"/>`;
const star = (x, y, r, fill = gold) =>
  `<path transform="translate(${x} ${y}) scale(${r})" fill="${fill}" d="M0-1Q.08-.08 .72 0Q.08.08 0 1Q-.08.08-.72 0Q-.08-.08 0-1Z"/>`;
const mirror = (art) => art + `<g transform="rotate(180 116 168)">${art}</g>`;
const avatars = shapes.map(
  (_, i) => `
  <rect x="9" y="3" width="46" height="58" rx="7" fill="${paper}" stroke="${ink}" stroke-width="2.5"/>
  <path d="M15 20V9H26M49 44V55H38" stroke="${suits[i]}" stroke-width="2" fill="none"/>
  ${pip(i, 32, 32, 0.86)}${star(46, 13, 5)}${star(18, 51, 5)}`,
);
const mark = `<g transform="rotate(-21 32 51)"><rect x="14" y="10" width="33" height="44" rx="5" fill="${teal}" stroke="${ink}" stroke-width="2"/><path d="M19 14V50" stroke="${paper}" stroke-width="2"/></g>
  <g transform="rotate(12 32 32)"><rect x="20" y="7" width="36" height="50" rx="5" fill="${paper}" stroke="${ink}" stroke-width="3"/>${pip(0, 38, 32, 0.64)}${star(27, 15, 4)}${star(49, 49, 4)}</g>`;
function card(x, y, angle, face) {
  return `<g transform="translate(${x} ${y}) rotate(${angle}) translate(-116 -168)" stroke-linejoin="round" stroke-linecap="round">
    <rect x="2" y="6" width="232" height="336" rx="15" fill="${ink}"/>
    <rect y="3" width="232" height="336" rx="14" fill="${gold}" stroke="${ink}"/>
    <rect width="232" height="336" rx="14" fill="${paper}" stroke="${ink}" stroke-width="2.8"/>
    <rect x="7" y="7" width="218" height="322" rx="9" fill="none" stroke="${gold}" stroke-width="1.2"/>
    ${face}
  </g>`;
}
function rosette(x, y, k) {
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke="${gold}">
    ${repeat(24, (i) => `<ellipse rx="87" ry="39" transform="rotate(${i * 7.5})" stroke-width=".84"/>`)}
    <circle r="65" stroke-dasharray="1 4" stroke-width="3"/>
    <path d="M-54 0Q0-61 54 0Q0 61-54 0Z" stroke-width="2" fill="${teal}"/>
    <circle r="23" fill="${gold}"/><circle r="16" fill="${ink}"/>${star(2, -4, 10, paper)}
  </g>`;
}
const back = `
  <rect x="11" y="11" width="210" height="314" rx="7" fill="${ink}"/>
  <rect x="17" y="17" width="198" height="302" rx="4" fill="none" stroke="${gold}" stroke-width="2"/>
  <rect x="23" y="23" width="186" height="290" fill="none" stroke="${paper}" stroke-dasharray=".5 4" stroke-width="1.5"/>
  ${repeat(13, (i) => `<path transform="translate(0 ${i * 4})" d="M29 40Q116 163 203 40M29 248Q116 125 203 248" fill="none" stroke="${teal}" stroke-width="1.2"/>`)}
  ${mirror(`${rosette(116, 70, 0.45)}${pip(2, 48, 47, 0.7, gold)}${pip(2, 184, 47, 0.7, gold)}${star(53, 99, 16, paper)}${star(179, 99, 16, paper)}`)}
  ${rosette(116, 168, 1)}`;
const eight = mirror(`
  <g fill="none" stroke="${teal}" stroke-width="3.6">
    <ellipse cx="25" cy="23" rx="7" ry="6.7"/><ellipse cx="25" cy="38" rx="8.5" ry="8"/>
  </g>
  ${pip(3, 25, 64, 0.5)}
  <path d="M43 152V27H189V152M48 151V32H184V151" fill="none" stroke="${gold}"/>
  ${pip(3, 79, 68, 1.1)}${pip(3, 153, 68, 1.1)}${pip(3, 116, 111, 1.1)}${pip(3, 79, 139, 1.1)}`);
const rank = `
  <ellipse cx="24" cy="30" rx="9" ry="13" fill="none" stroke="${red}" stroke-width="3.7"/>
  <path d="M21 34Q28 47 37 46" fill="none" stroke="${red}" stroke-width="2.8"/>
  ${pip(0, 24, 60, 0.52)}`;
const queen = `
  <rect x="41" y="25" width="150" height="143" fill="${teal}"/>
  ${repeat(15, (i) => `<path d="M${48 + i * 10} 28L117 128" stroke="${paper}" stroke-width=".75" opacity=".56"/>`)}
  <path d="M150 69Q121 28 78 63C48 81 81 100 49 112Q47 128 69 130L118 113L123 74Z" fill="${ink}"/>
  ${repeat(6, (i) => `<path transform="translate(${i * 3} ${i * 2})" d="M91 66C55 80 89 99 56 114" fill="none" stroke="${gold}" stroke-width="1.2"/>`)}
  <g stroke="${ink}" stroke-width="2" fill="${paper}">
    <path d="M90 118Q101 106 96 91C87 86 92 77 99 80L105 62L133 61L136 82L146 92L138 94L135 108Q134 115 116 111L119 124L112 141Z"/>
    <path d="M117 76Q129 71 133 77M118 83L132 81L127 86Z" fill="${ink}" stroke-width="1.5"/>
    <path d="M137 98L125 99L135 104Z" stroke="none" fill="${red}"/>
    <path d="M117 111L104 105L118 119Z" fill="${ink}"/>
    <path d="M77 70L64 36L88 49L100 31L116 49L141 35L133 65Z" fill="${gold}"/>
    <path d="M74 62L136 57L134 65L77 70Z" fill="${red}"/>
    <path d="M99 41L106 52L100 58L93 52Z" fill="${paper}"/>
  </g>
  <circle cx="95" cy="91" r="4" fill="${gold}"/><path d="M95 94Q84 109 95 109Q106 109 95 94" fill="${red}" stroke="${gold}"/>
  <path d="M41 151L66 121L89 113L116 134L141 125L176 136L191 153V168H41Z" fill="${red}" stroke="${ink}" stroke-width="2"/>
  <path d="M43 160Q63 109 95 127L129 168H41Z" fill="${ink}"/>
  ${repeat(7, (i) => `<path transform="translate(${i * 3} ${i * 1.6})" d="M46 151Q70 117 87 130L108 155" stroke="${gold}" fill="none" stroke-width="1.05"/>`)}
  <path d="M82 115L113 141L122 123" stroke="${paper}" stroke-width="5" fill="none"/>
  ${repeat(5, (i) => `<circle cx="${85 + i * 6.4}" cy="${117 + i * 5.5}" r="2" fill="${gold}"/>`)}
  <path d="M145 132L146 118L140 102Q139 96 144 97L152 110L161 108L169 116L161 135Z" stroke="${ink}" stroke-width="2" fill="${paper}"/>
  <path d="M152 110L156 117M158 109L162 115" stroke="${ink}" fill="none"/>
  <path d="M134 168L141 126L170 132L187 168" fill="${teal}" stroke="${ink}" stroke-width="2"/>
  <path d="M141 131L170 138M141 136L172 143" fill="none" stroke="${gold}" stroke-width="2"/>
  ${star(168, 61, 16, paper)}${star(179, 76, 6, gold)}${star(52, 79, 8, gold)}
  <path d="M43 162H189" stroke="${gold}" stroke-width="3"/>`;
const face = `${mirror(rank + queen)}
  <rect x="40" y="24" width="152" height="288" stroke="${ink}" fill="none" stroke-width="2"/>
  <rect x="45" y="29" width="142" height="278" stroke="${gold}" fill="none"/>
  <path d="M116 145L141 168L116 191L91 168Z" fill="${gold}" stroke="${ink}" stroke-width="2"/>
  ${pip(0, 116, 169, 0.59, red)}`;
const hero = `
  ${star(88, 62, 26)}${star(53, 80, 10, teal)}${star(561, 69, 26, red)}
  ${star(589, 98, 10)}${star(569, 425, 18)}${star(306, 455, 17, teal)}
  <g class="wobble">
    ${card(188, 257, -21, back)}
    ${card(311, 209, -6, eight)}
    ${card(437, 260, 19, face)}
  </g>`;
const corner = `<path fill="var(--b)" opacity=".23" d="M0 0H450Q240 46 195 141T0 300Z"/>
  <path d="M0 331C246 245 126 118 469 0M0 339C258 245 139 118 482 0" fill="none" stroke="${gold}" stroke-width="2"/>
  <g opacity=".86" stroke="${gold}" fill="none">
  ${repeat(16, (i) => `<path d="M-4 ${43 + 6 * i}Q${40 + i * 9} ${163 + i * 4} ${182 + i * 7} -6" stroke-width="2"/>`)}
  <path d="M20 181V21H276M27 172V28H258" stroke-width="1.3"/>
  ${star(20, 197, 8)}${star(292, 21, 9)}</g>`;
const backdrop = corner + `<g transform="rotate(180 720 450)">${corner}</g>`;

export default {
  name: "Sleight",
  pitch:
    "Hold your guess close, then turn over the cards to see who stole a point.",
  light: ["#f4efdc", "#202522", "#B02739", "#176454", "#BE903A"],
  dark: ["#111F20", "#F8EBCE", "#FC6C63", "#4FA599", "#E6B860"],
  mark,
  hero,
  avatars,
  backdrop,
};
