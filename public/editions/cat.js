// A thief balanced on a thread. Every glint costs the speaker a point.
const diamond = (x, y, r) => `<g transform="translate(${x} ${y}) scale(${r})">
  <path fill="var(--b)" d="M-26-6-14-19H14L26-6 0 23Z"/>
  <path fill="var(--c)" d="M-14-19H14L0-6Z M-26-6H-10L0 23Z"/>
  <path fill="var(--ink)" d="M-26-6-10-7-14-19 0-7 14-19 10-7 26-6 10-4 0 23-10-4Z" opacity=".35"/>
  <path fill="#fff7d0" d="M-14-19 0-7-10-7-26-6Z M10-7 14-19 26-6Z"/></g>`;
const eyes = (look, pupil = 4) => `<g fill="var(--c)">
  <path d="M-28 -7Q-7 -9 -3 4Q-22 17 -28 -7 M28 -7Q7 -9 3 4Q22 17 28 -7"/>
  <g fill="#191324"><ellipse cx="${-15 + look}" cy="0" rx="${pupil}" ry="9"/><ellipse cx="${15 + look}" cy="0" rx="${pupil}" ry="9"/></g></g>`;
const face = (i) => `<g transform="translate(32 33)">
  <path stroke="var(--ink)" stroke-width="1.4" fill="${["#191324", "var(--a)", "var(--b)", "var(--c)"][i % 4]}" d="M-25-8-27-29-8-18Q0-20 8-18L${i % 2 ? 22 : 27}-29 25-8Q37 20 0 26Q-37 20-25-8"/>
  <path fill="#191324" d="M-26-10Q0-5 26-10L27 7Q0 13-27 7Z"/>
  <g transform="scale(.85)">${eyes(((i % 3) - 1) * 3, i < 4 ? 4 : 6)}</g>
  <path fill="var(--c)" d="M-4 9H4L0 13Z"/>
  <path stroke="var(--ink)" stroke-width="2" d="M-30 5l14 4M-30 13l13-2M30 5 16 9M30 13l-13-2" />
  ${i >= 4 ? `<g transform="rotate(${(i - 6) * 12})"><path fill="${i % 2 ? "#191324" : "var(--b)"}" d="M-19-16H19L11-22 9-32H-9L-13-21Z"/><path stroke="var(--c)" stroke-width="3" d="M-12-23H11"/></g>` : ""}
</g>`;
const star = (x, y, r) =>
  `<path transform="translate(${x} ${y}) scale(${r})" d="M0-20Q1-1 15 0Q1 1 0 20Q-1 1-15 0Q-1-1 0-20" fill="var(--ink)"/>`;
const hero = `<path d="M63 368 226 44 592 361 118 412Z" fill="var(--a)" opacity=".34"/>
 <path d="M112 348 550 101 518 427Z" fill="var(--c)"/>
 <path d="M23 335Q262 414 621 339" stroke="var(--ink)" stroke-width="4" fill="none"/>
 <g class="wobble"><g fill="#191324">
 <path stroke="var(--a)" stroke-width="3" d="M230 240C64 322 10 130 124 88C194 62 228 141 166 162C191 111 115 108 102 167C90 222 165 242 209 179Z"/>
 <path d="M125 290Q180 86 376 183L413 215 378 312Q303 267 235 258L160 356Q159 372 133 364Q108 359 129 337Z"/>
 <path d="M205 225L292 243 247 350Q266 353 267 375Q259 380 212 375Q200 371 205 356Z"/>
 <path d="M305 246C365 243 369 332 431 361Q451 359 449 376H399L309 290Z"/>
 <path d="M331 254Q390 333 501 276Q526 262 542 292Q538 310 521 304L503 307Q365 412 322 309Z" stroke="var(--c)" stroke-width="3"/>
 </g>
 <path fill="var(--b)" d="M320 207Q288 304 338 324L363 296Z M334 304Q295 292 241 337L264 318 248 300Q274 272 324 280Z"/>
 <g transform="translate(393 221) rotate(14) scale(2.42)">
 <path d="M-34-12-38-41-12-28Q-4-30 10-29L34-44 33-11Q49 20 0 32Q-43 29-34-12Z" fill="#191324"/>
 <path d="M-33-33-22-25-32-20M30-35 20-24 29-20" fill="var(--b)"/>
 ${eyes(4, 4.3)}
 <path d="M-4 10H4L0 14Z" fill="var(--b)"/>
 <path d="M0 14q-3 9-12 2M0 14q3 9 12 2M-18 11-48 7M-18 14-45 18M19 11 46 6M18 14 43 19" fill="none" stroke="var(--c)" stroke-width="1.45"/>
 </g>
 <path d="M514 305l-2-9M527 304l-4-11M139 365l2-7M235 375l1-9M250 375v-7" stroke="var(--c)" stroke-width="3"/>
 ${diamond(563, 245, 1.43)}${diamond(498, 146, 0.76)}${diamond(570, 388, 0.9)}
 </g>${star(286, 80, 1.4)}${star(64, 282, 0.85)}${star(581, 188, 0.85)}${star(443, 78, 0.74)}${star(300, 429, 0.8)}`;
const backdrop = `<g opacity=".52" fill="var(--a)"><path d="M0 70 226 900H0ZM1440 220 1110 900H1440Z"/><path fill="var(--c)" d="M0 410 527 900H0ZM1440 26 1269 900H1440Z"/></g>${star(142, 494, 0.85)}${star(1323, 687, 1.2)}${star(340, 832, 0.89)}${star(1195, 809, 0.65)}`;
export default {
  name: "Cat Burglar",
  pitch: "A velvet paw steals a point when one listener guesses right.",
  light: ["#f8e5c1", "#251939", "#8770ce", "#ee452b", "#ffc449"],
  dark: ["#392955", "#faf1db", "#9979ed", "#ff6951", "#ffd65b"],
  mark: face(0),
  hero,
  avatars: Array.from({ length: 8 }, (_, i) => face(i)),
  backdrop,
};
