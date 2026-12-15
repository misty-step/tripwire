// Ink the whole title as one plate. The two Rs have different kicks, and the
// W dives below its neighbors. Keep the counters dark at small sizes.
const letters = [
  "M10 23 62 27 61 48 45 47 43 125 22 129 26 46 11 47Z",
  "M66 29 94 28Q113 27 112 47L111 62Q111 75 101 79L114 117 94 121 84 85 84 123 65 124Z",
  "M117 32 138 30 137 120 118 121Z",
  "M142 30 170 29Q190 28 190 47L189 67Q189 85 172 86L161 87 162 121 143 120Z",
  "M192 27 212 29 216 76 224 38 238 36 244 75 248 24 268 21 258 123 239 121 230 87 222 126 202 122Z",
  "M271 31 291 29 290 122 272 121Z",
  "M295 28 324 26Q342 25 342 45V60Q342 74 331 78L346 119 325 122 315 84 316 121 296 122Z",
  "M348 27 386 23 386 45 366 46 367 62 383 59 384 79 367 80 368 101 389 99 388 124 349 123Z",
].join("");

const counters = `
  M82 44 89 43Q97 43 97 51L96 60Q96 68 88 68L82 69Z
  M159 45 166 45Q174 44 174 52V63Q174 71 165 71L159 72Z
  M312 42 319 41Q327 41 327 49V58Q327 66 318 66L312 67Z`;

// Cut highlights into the upper edge and leave a few dry brush strokes below.
const glints = `
  M15 28 52 31 19 32 16 39Z M30 50 34 49 29 92Z
  M70 34 97 32 74 37 70 50Z M70 53 72 52 69 80Z
  M122 36 133 35 125 39 122 65Z
  M147 35 170 33 151 38 147 54Z
  M198 32 208 34 202 36 202 63Z M252 29 263 26 255 32 250 59Z
  M276 35 287 34 279 38 276 63Z
  M300 32 327 30 304 35 300 55Z
  M353 31 381 28 357 34 353 46Z M369 66 379 64 372 68Z`;
const hatches = `
  M39 96 39 105 30 110Z M39 107 39 114 30 119Z
  M104 101 106 106 97 111Z M133 94 133 101 124 107Z
  M158 99 158 106 149 111Z M158 108 158 114 149 118Z
  M219 103 218 110 209 115Z M244 103 246 110 254 114Z
  M286 95 286 102 278 108Z M335 99 337 104 328 110Z
  M384 105 384 110 374 116Z M384 112 384 118 378 119Z`;

export const blurtTitle = `
<g transform="translate(200 80) rotate(-4) skewX(-8) translate(-200 -80)" stroke-linejoin="round">
  <g stroke="#fff8e1" fill="#fff8e1" stroke-width="10">
    <path transform="translate(-3 8)" d="${letters}"/>
    <path d="${letters}"/>
  </g>
  <g stroke="#251926">
    <path transform="translate(-3 8)" d="${letters}" stroke-width="5" fill="var(--b, #ffcc35)"/>
    <path d="${letters}" stroke-width="4" fill="var(--a, #fa4138)"/>
  </g>
  <path d="${counters}" fill="#251926"/>
  <path d="${glints}" fill="#fff8e1"/>
  <path d="${hatches}" fill="#251926" opacity=".48"/>
</g>`;

// Simplify the cover illustration to three readable shapes at tab-icon size.
const lip =
  "M6 21C16 18 20 6 31 13C43 5 50 20 61 21C55 27 59 54 34 55C14 56 13 32 6 21Z";
export const blurtMark = `
<g transform="rotate(-13 32 32)" stroke-linejoin="round">
  <path d="${lip}" stroke="#fff8e1" stroke-width="6" fill="#fff8e1"/>
  <path d="${lip}" stroke="#251926" stroke-width="3" fill="var(--a, #fa4138)"/>
  <path fill="#251926" d="M11 22Q21 14 31 17Q40 14 56 22C51 28 54 49 34 50C17 50 19 29 11 22Z"/>
  <path fill="#fff8e1" d="M14 22Q22 16 31 19Q40 16 53 22L46 27 43 25 42 28 34 29 32 25 31 29 24 28 22 25 22 27Z"/>
  <path fill="#ff94af" d="M22 41Q26 34 34 38Q43 32 48 41Q35 55 22 41Z"/>
  <path fill="#fff8e1" d="M20 37Q26 45 34 44L35 46 36 44Q44 44 49 38Q45 48 35 48Q25 48 20 37Z M15 20Q23 11 28 14Z"/>
</g>`;
