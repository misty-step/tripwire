// Crooked contours and an offset second impression give the cutouts a little
// registration error. Keep the enamel and the inside of the mouth on solid inks.
const black = "#251926";
const ivory = "#fff8e1";
const red = "var(--a)";
const gold = "var(--b)";
const pink = "var(--c)";

function screen(x, y, cols, rows, step, color, rotation) {
  const dots = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols - j * 0.64; i++) {
      const r = step * 0.42 * (1 - (j / rows + i / cols) * 0.59);
      dots.push(
        `<circle cx="${i * step}" cy="${j * step}" r="${r.toFixed(1)}"/>`,
      );
    }
  }
  return `<g fill="${color}" transform="translate(${x} ${y}) rotate(${rotation})">${dots.join("")}</g>`;
}

const burst =
  "M75 261 15 203 133 211 53 97 187 156 162 55 261 131 314 36 329 130 464 15 420 140 557 94 489 189 622 178 501 248 601 289 469 299 556 417 430 368 427 469 351 392 279 480 259 401 108 467 171 359 31 387 125 308 12 285Z";
const lip =
  "M92 180C133 162 164 112 213 105Q260 97 291 123C342 82 409 113 457 155Q485 175 526 182C484 218 501 299 440 358C371 425 230 401 172 345C116 292 131 219 92 180Z";
const shout =
  "M127 188C185 175 217 134 289 156C348 135 413 168 491 190C445 223 473 305 395 345C346 372 248 353 204 313C157 270 173 223 127 188Z";

const hero = `
<path fill="${gold}" stroke="${black}" stroke-width="4" stroke-linejoin="round" d="${burst}"/>
<path fill="var(--paper)" d="M45 223 154 236 100 135 219 196 205 116 276 170 304 107 318 162 420 77 382 188 508 128 450 212 554 197 430 267 520 287 423 288 503 380 376 333 404 425 331 365 291 445 251 357 151 431 216 306 74 362 169 287 79 278 180 266Z"/>
${screen(113, 229, 11, 7, 11, black, 160)}
${screen(401, 118, 9, 7, 10, red, -28)}
${screen(386, 337, 9, 8, 9, black, 21)}
<path fill="var(--ink)" d="M118 130 64 40 103 84 84 32 142 141ZM483 104 523 29 534 35ZM505 112 583 43 549 89 564 84ZM518 324 636 351 583 348 595 368ZM144 382 60 464 94 411 71 418ZM232 419 192 489 209 431Z"/>
<g transform="rotate(-13 310 250)">
  <g class="wobble" fill="${black}" stroke="${black}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${lip}" transform="translate(-6 13)" stroke-width="10"/>
    <path d="${lip}" stroke-width="8" fill="${red}"/>
    <path d="M115 184Q156 178 194 136Q222 109 261 121L242 121 257 128Q218 118 189 153Q158 181 115 184M327 123Q363 104 416 151L382 134 390 142Z" stroke="none" fill="${pink}"/>
    <path d="M181 322Q249 384 337 378Q273 398 181 322M392 359Q425 347 444 317L425 348Z" stroke="none" fill="${pink}"/>
    <path d="${shout}" stroke-width="7"/>
    <path d="M297 231Q307 248 308 275Q339 269 345 238Z" stroke="none" fill="${red}"/>
    <path d="M200 306Q228 242 299 281C342 240 411 257 427 306C407 347 348 364 287 350Q230 337 200 306Z" stroke-width="5" fill="${pink}"/>
    <path d="M223 287Q256 260 296 287L291 303Q259 271 223 287M292 304Q317 260 366 267Q320 262 291 279Z" fill="${red}" stroke="none"/>
    <path d="M257 283Q275 283 283 295M332 278Q354 268 372 278" stroke="${ivory}" stroke-width="6" fill="none"/>
    <path d="M146 189C193 179 225 142 289 158C358 140 406 174 477 191L442 217 422 210 420 222 381 224 372 213 367 230Q333 237 301 233L296 219 291 233Q249 233 228 224L222 205 220 219 186 211 183 200 175 207Z" fill="${ivory}" stroke-width="4"/>
    <path d="M191 272Q214 305 247 314L247 325 254 318Q281 328 299 327L305 337 309 328 348 326 354 333 358 323Q384 319 402 307L401 316 408 304Q421 297 433 282C419 349 364 364 305 355C248 348 207 320 191 272Z" fill="${ivory}" stroke-width="4"/>
    <path d="M149 191Q196 177 223 166L200 185 184 189 194 191 167 198M418 176 470 191 449 201Z" fill="${pink}" stroke="none"/>
    <path d="M107 222Q129 236 134 258L126 250 138 291M464 309Q466 301 475 297L494 235 477 258 484 237Z" stroke="none"/>
    <g fill="none" stroke-width="3">
      <path d="M215 136l7 8m-17 -4 7 8m-16 -2 8 8m-17 -2 7 7M348 371l-6 15m15 -16 -6 15m15 -16 -6 14m15 -17 -5 13m13 -16 -4 10"/>
    </g>
  </g>
</g>
<g transform="translate(501 117) rotate(19)" stroke="${black}" stroke-width="5" stroke-linejoin="round">
  <path fill="${ivory}" d="M-29 58C-91 13 -52 -105 48 -75C107 -58 116 59 17 63L-30 100 -16 60Z"/>
  <g transform="rotate(-10)">
    <path fill="${red}" d="M-25 -46 -1 -50 -5 6 -16 7ZM12 -48 39 -45 20 7 8 5Z"/>
    <path fill="${black}" d="M-8 24a8 8 0 1 1-16 0 8 8 0 1 1 16 0M18 23a8 8 0 1 1-16 0 8 8 0 1 1 16 0"/>
  </g>
</g>
<g fill="${red}" stroke="${black}" stroke-width="3" stroke-linejoin="round">
  <path d="M73 311 58 332 36 307 41 338 12 350 43 356 42 381 62 363 94 379 81 351 108 332 76 335Z"/>
  <path d="M569 252 622 212 611 233 636 232 592 262 600 248Z"/>
  <circle cx="135" cy="58" r="10"/><circle cx="259" cy="57" r="6"/><circle cx="487" cy="433" r="8"/>
</g>
<path fill="none" stroke="var(--ink)" stroke-width="4" stroke-linecap="round" d="M73 285Q45 274 36 250M68 276 49 258M433 416Q406 442 361 444M446 414Q419 447 392 451"/>
`;

const mark = `<g transform="rotate(-12 32 32)" stroke="${black}" stroke-linejoin="round" stroke-width="2.4">
<path fill="${red}" d="M2 22C14 19 19 8 31 15C44 7 53 22 62 22C54 28 57 53 35 54C15 54 17 35 2 22Z"/>
<path fill="${black}" d="M10 24Q23 18 32 21Q42 18 55 25Q51 48 36 48T10 24Z"/>
<path fill="${ivory}" d="M9 23Q20 18 32 20Q42 17 56 25L45 31 36 31 33 27 32 32 21 31Z"/>
<path fill="${pink}" d="M23 40Q26 33 34 38Q43 33 47 41Q38 53 23 40Z"/></g>`;

// Eight speech bubbles, eight reactions.
const heads = [
  "M32 4C51 3 62 15 60 30Q60 51 39 52L19 61 21 50Q4 46 4 29Q3 6 32 4Z",
  "M3 20 13 17 13 4 25 11 36 2 40 11 56 6 53 19 62 24 54 32 60 45 47 46 44 57 34 51 22 62 21 52 6 51 11 38 2 33 9 28Z",
  "M18 7H48Q58 7 58 19L60 38Q60 47 49 49L52 60 33 51H15Q5 51 5 39V20Q5 7 18 7Z",
  "M15 47C-2 46 0 21 12 21C8 3 30 0 35 10C43 -1 62 14 54 24C68 31 57 52 45 47Q30 61 15 47ZM22 56a3 3 0 1 0 .1 0Z",
  "M21 3 56 8 60 42 39 48 24 60 26 49 4 51 7 16Z",
  "M8 7Q31 14 54 3Q49 24 61 41Q49 44 46 59L31 49Q23 45 3 51Q15 28 8 7Z",
  "M9 18C18 -4 47 5 54 17Q65 30 52 44L58 59 42 51Q26 56 11 49C2 43 1 28 9 18Z",
  "M5 27 6 13 24 8 26 3 39 9 55 7 59 23 55 47 42 51 38 61 29 51 14 54 8 42Z",
];
const faces = [
  `<path d="M16 23q5 -8 10 0m10 0q5 -8 10 0"/><path fill="${ivory}" d="M16 30Q30 34 47 28Q34 55 16 30Z"/>`,
  `<path d="m15 20 10 5 -10 4m31 -10 -10 5 10 4"/><ellipse cx="31" cy="38" rx="8" ry="7" fill="${black}"/>`,
  `<path fill="${black}" d="M10 21H52L48 30 37 30 32 23 28 31H15Z"/><path d="M22 38Q33 44 42 35"/>`,
  `<path d="M15 26Q21 31 27 25M35 25Q42 30 48 23M26 39Q30 34 37 39"/>`,
  `<path fill="${ivory}" d="M13 22q6 -13 16 -1q-6 12 -16 1M34 20q9 -13 16 -1q-5 11 -16 1"/><path d="M22 19v5m21 -8v5M21 34l5 -2 5 4 5 -5 6 2"/>`,
  `<path d="M18 22l7 7m-7 0 7 -7m12 0 7 7m0 -7 -7 7M23 36h18"/>`,
  `<path d="M14 22l10 -4m13 -1 11 4M19 24v4m23 -4v4"/><ellipse cx="31" cy="37" rx="4" ry="6" fill="${ivory}"/>`,
  `<path d="M16 24h10m13 -4v7M20 33h24q-7 19 -24 0Z" fill="${ivory}"/><path d="M30 34v6"/>`,
];
const avatars = faces.map(
  (face, i) =>
    `<g stroke="${black}" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.8">
   <path fill="${[gold, pink, red, ivory, pink, gold, ivory, red][i]}" d="${heads[i]}"/>
   <g fill="none" stroke-width="3.4">${face}</g></g>`,
);

const backdrop = `
  <path fill="${gold}" opacity=".65" d="M0 0H225L85 44L284 221L69 113L110 243L0 183ZM1440 493L1250 756L1267 677L1068 900H1440Z"/>
  <path fill="${pink}" opacity=".55" d="M0 492L168 748L151 665L400 900H0ZM1440 0H1040L1348 123L1206 105L1440 235Z"/>
  <g opacity=".82">
    ${screen(0, 805, 19, 8, 13, red, 9)}
    ${screen(1440, 136, 15, 9, 14, red, 196)}
    <path fill="${gold}" d="M0 658 122 779 61 678 268 900H207L93 756 122 819 0 732ZM1440 701 1283 860 1373 821 1305 900H1250L1316 862 1211 900 1440 641Z"/>
  </g>
  <path opacity=".35" fill="var(--ink)" d="M0 359 96 227 51 317 78 301 0 407ZM1440 536 1356 488 1415 505 1370 462 1440 504Z"/>
`;

export default {
  name: "Blurt",
  pitch: "Three answers burst out before you can take one back.",
  light: ["#fff0d3", "#261924", "#fa4138", "#ffcc35", "#ff94af"],
  dark: ["#221826", "#fff0da", "#ff5948", "#ffc83f", "#ffa1c3"],
  mark,
  hero,
  avatars,
  backdrop,
};
