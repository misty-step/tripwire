// Two closed eyes, one open secret. Every line is a separate foil impression.
const pool = "var(--a)";
const foil = "var(--b)";
const lilac = "var(--c)";
const night = "#191936";
const milk = "#fff4d9";
const repeat = (n, draw) =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");

function glint(x, y, r, fill = foil) {
  return `<path transform="translate(${x} ${y}) scale(${r})" fill="${fill}" d="M0 -1.35Q.12 -.1 1 0Q.12 .1 0 1.35Q-.12 .1 -1 0Q-.12 -.1 0 -1.35Z"/>`;
}
function sight(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="${night}" stroke="${foil}" stroke-width="2" d="M-103 0Q0 -110 103 0Q0 110 -103 0Z"/>
    <path fill="${milk}" d="M-82 0Q0 -87 82 0Q0 87 -82 0Z"/>
    <circle r="43" fill="${pool}" stroke="${night}" stroke-width="3"/>
    <circle r="28" fill="${night}"/>
    ${glint(0, 0, 16, milk)}
    <circle cx="19" cy="-16" r="6" fill="${milk}"/>
    <path fill="${night}" d="M-78 0Q-49 -40 0 -44Q48 -43 78 0Q42 -29 0 -33Q-48 -31 -78 0Z"/>
  </g>`;
}

// The locks are drawn in lifts, advancing their control points as they fall.
const hair = `<g fill="none" stroke-linecap="round">
  ${repeat(19, (i) => `<path stroke="${i % 5 === 0 ? foil : lilac}" stroke-width="${i % 5 === 0 ? 1.6 : 1.05}" d="M${158 - i * 3} ${87 + i * 1.3} C${87 - i * 2} ${109 + i * 3} ${148 - i * 4} ${205 + i * 1.8} ${95 - i * 3.5} ${246 - i * 1.3} S${49 - i * 2} ${353 - i * 2} ${88 - i * 0.6} ${383 - i * 1.15}"/> `)}
  ${repeat(11, (i) => `<path stroke="${i % 4 === 0 ? foil : pool}" stroke-width="1.15" d="M${145 - i * 5} ${218 + i * 4} C${46 - i * 2} ${310 + i * 3} ${96 + i * 4} ${365 - i * 2} ${145 + i * 4} ${411 - i * 1.9}"/> `)}
  <path stroke="${foil}" stroke-width="2" d="M92 112C11 141 74 207 23 260S30 354 44 361M101 117C18 158 79 207 28 262S38 360 66 370"/>
</g>`;
const portrait = `<g>
  <path fill="${night}" stroke="${foil}" stroke-width="1.7" d="M40 337C-7 273 37 258 52 212C64 168 29 107 119 80C163 67 201 81 205 126Q208 138 200 158L199 163Q203 189 219 205Q221 211 201 213Q198 221 203 225L209 230 202 235 206 240Q205 246 197 248Q190 251 196 264C204 286 185 288 166 285Q147 282 145 305C142 341 182 349 228 364Q244 369 254 395L266 421C204 471 55 421 40 337Z"/>
  <path fill="${lilac}" d="M128 93C169 67 198 98 198 126C193 101 170 95 159 133Q146 173 114 161C140 145 110 113 128 93Z"/>
  <path fill="${pool}" d="M206 196L217 206 202 209 208 205ZM197 249Q191 258 194 265Q168 262 155 240Q174 252 197 249Z" opacity=".52"/>
  <path fill="${foil}" d="M201 222Q180 227 169 224Q186 233 202 234L208 230ZM203 236Q189 234 177 230Q199 250 205 241Z"/>
  <path fill="${milk}" d="M150 157Q165 128 195 148Q170 140 150 157M139 163Q171 186 193 165Q177 194 139 163Z"/>
  <path d="M160 175l-7 7M167 177l-4 9M175 176l-2 9M181 174l2 9M188 170l5 6" fill="none" stroke="${milk}" stroke-width="1.8"/>
  <path fill="${pool}" d="M153 188Q157 203 161 207A8 8 0 1 1 146 207Z"/>
  <path fill="none" stroke="${foil}" stroke-width="1.35" d="M138 183C101 161 111 222 136 216Q132 225 127 224M132 190C117 179 118 207 128 204L131 198M116 245C140 319 189 347 213 355"/>
  ${hair}
  <path fill="${pool}" stroke="${foil}" stroke-width="1.2" d="M129 208Q134 226 147 238Q135 249 130 275Q125 248 113 238Q125 224 129 208Z"/>
  ${glint(130, 238, 9, milk)}
  <path fill="none" stroke="${foil}" stroke-width="1.7" d="M130 280C133 369 213 352 243 383M132 294C146 378 234 348 252 410M126 302C159 394 218 351 249 423"/>
  ${glint(204, 393, 13, milk)}${glint(227, 413, 6, foil)}
  ${glint(89, 165, 7, milk)}${glint(60, 292, 9, milk)}
</g>`;

const hero = `
  <g fill="none" stroke="${foil}">
    <path d="M63 320C43 152 179 30 320 30S597 152 577 320M51 254C117 -35 523 -35 589 254" stroke-width="1.2"/>
    <path d="M93 287Q320 630 547 287" stroke-width="1.8"/>
    <path d="M109 314Q320 643 531 314" stroke-dasharray="1 6" stroke-width="2.5" stroke-linecap="round"/>
  </g>
  ${glint(320, 28, 16)}${glint(47, 112, 11, pool)}${glint(603, 125, 9, lilac)}
  ${glint(75, 71, 5)}${glint(555, 47, 5)}${glint(35, 172, 4)}
  <g transform="translate(-7 4)">${portrait}</g>
  <g transform="translate(647 4) scale(-1 1)">${portrait}</g>
  <g fill="none" stroke="${foil}" stroke-width="1.8">
    <path d="M200 234C272 228 325 346 431 234M440 234C349 226 319 345 207 234"/>
    <path d="M203 235Q284 305 317 422Q360 290 437 235" stroke-dasharray="2 5"/>
    <path d="M320 235V415M272 265V323M368 265V323"/>
  </g>
  <g class="wobble">
    ${repeat(15, (i) => `<path transform="rotate(${(i - 7) * 8} 320 170)" fill="${i % 2 ? foil : pool}" d="M317.8 111L320 ${i % 2 ? 69 : 86} 322.2 111Z"/>`)}
    ${repeat(8, (i) => `<circle transform="rotate(${(i - 3.5) * 16} 320 170)" fill="${foil}" cx="320" cy="61" r="3.6"/>`)}
    <path d="M219 186Q320 49 421 186M219 186Q320 327 421 186" stroke="${foil}" stroke-width="1.4" fill="none"/>
    ${sight(320, 186, 1)}
    <g stroke="${night}" stroke-width="1.2" fill="${foil}">
      <path d="M272 308 281 326 272 344 263 326ZM368 308 377 326 368 344 359 326Z"/>
      <path fill="${pool}" d="M320 333Q326 360 340 376Q324 391 320 419Q316 392 300 376Q314 359 320 333Z"/>
    </g>
    ${glint(320, 376, 10, milk)}
  </g>
  ${glint(320, 468, 14)}${glint(255, 91, 6, lilac)}${glint(406, 312, 9, foil)}
  ${glint(259, 371, 6, pool)}${glint(353, 432, 4, lilac)}
`;

// Small-scale versions favor fewer facets and wider openings.
const mark = `
  <path fill="${foil}" d="M29 14 32 1 35 14ZM16 19 9 7 22 16ZM42 16 55 7 48 19ZM29 50 32 63 35 50ZM16 45 9 57 22 48ZM42 48 55 57 48 45Z"/>
  ${sight(32, 32, 0.297)}`;
const charms = [
  `<path d="M4 32Q32 1 60 32Q32 63 4 32Z" fill="${pool}"/><circle cx="32" cy="32" r="11" fill="${night}"/>${glint(32, 32, 7, milk)}`,
  `<path d="M37 8C14 36 44 50 56 31C55 64 2 63 10 27Q16 8 37 8Z"/>${glint(42, 21, 9, lilac)}`,
  `<path d="M28 28Q13 24 19 12Q33 -2 45 14Q49 26 36 28V54H28ZM35 41H48V48H35Z" fill="${lilac}"/><circle cx="32" cy="17" r="6" fill="${night}"/>`,
  `<path d="M32 5C30 18 11 32 15 42C20 61 46 60 49 41C50 30 35 19 32 5Z" fill="${pool}"/>${glint(30, 38, 11, milk)}`,
  `<path d="M13 12H51C50 25 41 29 36 32C45 35 50 43 51 52H13C15 41 19 37 28 32Q14 27 13 12Z"/><path d="M21 18H43L32 28ZM20 47 32 39 44 47Z" fill="${night}"/>`,
  `<path d="M6 31Q22 13 32 21Q41 11 58 31Q34 66 6 31Z" fill="${lilac}"/><path d="M10 31Q32 27 54 31Q33 40 10 31Z" fill="${night}"/>`,
  `<path d="M32 6 40 24 57 32 40 40 32 58 24 40 7 32 24 24Z"/>${glint(32, 32, 14, night)}`,
  `<path fill="${pool}" d="M29 8H35V15Q46 19 46 29Q45 38 53 43H11Q19 38 18 28Q18 18 29 15ZM26 47H38A6 6 0 0 1 26 47Z"/>${glint(29, 27, 6, milk)}`,
];
const avatars = charms.map(
  (shape) =>
    `<circle cx="32" cy="32" r="30" fill="${night}" stroke="${foil}" stroke-width="2.4"/><g fill="${foil}">${shape}</g>`,
);

const backdrop = `
  <path fill="${lilac}" opacity=".23" d="M0 0H223Q-90 472 460 900H0ZM1440 0H1100Q1500 496 952 900H1440Z"/>
  <g stroke="${lilac}" opacity=".78" stroke-width="2.3" fill="none">
    ${repeat(14, (i) => `<path d="M${25 + i * 9} 0C${-260 + i * 12} 290 ${208 - i * 6} 558 ${-60 + i * 40} 901 M${1395 - i * 8} 0C${1510 - i * 6} 293 ${1180 + i * 14} 745 ${1400 - i * 26} 900"/>`)}
  </g>
  <g opacity=".92">
   ${glint(68, 243, 10)}${glint(102, 297, 5, pool)}${glint(1332, 573, 7)}
   ${glint(1289, 801, 14)}${glint(255, 852, 5, lilac)}${glint(1307, 746, 5, pool)}
  </g>`;
export default {
  name: "Whisper",
  pitch: "Two listeners close their eyes and see the same answer coming.",
  light: ["#eae4fc", "#211f40", "#339e98", "#b27a36", "#9683d4"],
  dark: ["#101025", "#f3ede8", "#50caba", "#eac27c", "#a599ee"],
  mark,
  hero,
  avatars,
  backdrop,
};
