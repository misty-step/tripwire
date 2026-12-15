// A cut-paper solo, built around the three valve stems and three answers.
const ink = "var(--ink)",
  paper = "var(--paper)",
  blue = "var(--a)",
  coral = "var(--b)",
  brass = "var(--c)";
const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const cut = (d, color = ink) => `<path d="${d}" fill="${color}"/>`;
const pen = (d, color = ink, w = 3) =>
  `<path d="${d}" stroke="${color}" stroke-width="${w}" fill="none"/>`;
const dot = (x, y, r, c = ink) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const group = (transform, art) => `<g transform="${transform}">${art}</g>`;
const note = (x, y, angle, k, c = ink) =>
  group(
    `translate(${x} ${y}) rotate(${angle}) scale(${k})`,
    cut("M-2-1V-39Q20-23 10-11Q12-23 2-25V4C1 14-21 14-18 5Q-15-2-2-1Z", c),
  );
const flash = (x, y, k, c = brass) =>
  group(
    `translate(${x} ${y}) rotate(-14) scale(${k})`,
    cut(
      "M0-31L5-7L19-14L9-2L30 2L6 7L9 24L-1 9L-14 25L-9 6L-31 3L-7-2L-22-21L-4-9Z",
      c,
    ),
  );
const hats = [
  "M5 22L16 18L20 3L44 5L48 18L60 25Z",
  "M10 24Q2 13 20 10Q23-2 33 5Q51-1 51 11Q65 22 47 25L28 18L22 26Z",
  "M10 23L7 17L42 3L55 10L57 20L46 26L24 17Z",
  "M12 23Q28-13 53 19L60 22L39 25L30 18Z",
  "M9 25L7 6L20 14L27 2L33 11L47 2L45 12L56 10L54 25L33 18Z",
  "M12 24Q17 7 29 10Q20-1 34 2Q45 4 37 10Q52 9 56 19L52 25L35 18Z",
  "M3 21L18 16L14 4L51 2L45 17L62 20L44 24Z",
  "M11 25L3 11L22 4L47 4L56 10L46 18L56 30L34 18Z",
];
const avatars = hats.map((hat, i) => {
  const face = [coral, brass, blue, coral, brass, blue, coral, brass][i];
  const hair = [ink, ink, ink, blue, ink, ink, blue, ink][i];
  const cheek =
    i % 2
      ? "M11 19L47 13Q60 54 32 56Q12 55 11 19Z"
      : "M10 19L52 14L46 49L21 56Z";
  const eyes =
    i % 3 === 0
      ? cut("M12 25L53 24Q46 44 33 29Q22 44 12 25Z")
      : i % 3 === 1
        ? pen("M17 31L25 27M38 27L46 30", ink, 3.8)
        : dot(23, 29, 5, paper) +
          dot(42, 28, 5, paper) +
          dot(25, 29, 2.6) +
          dot(44, 28, 2.6);
  const mouth = [
    "M23 42Q34 52 43 40Z",
    "M27 44Q31 36 38 45Q32 54 27 44",
    "M26 45L39 41L36 47Z",
    "M20 44L31 39L46 43L34 45Z",
  ][i % 4];
  return (
    cut(cheek, face) +
    cut(hat, hair) +
    eyes +
    cut("M30 27L29 39L38 36Z", i % 3 === 2 ? brass : ink) +
    cut(mouth) +
    cut(
      i % 2
        ? "M20 51L34 56L46 51L45 63L33 58L18 62Z"
        : "M14 54L33 59L50 52L56 62L11 61Z",
      i % 2 ? blue : ink,
    )
  );
});
const mark = group(
  "translate(4 34) rotate(-16)",
  cut("M0-4L24-4Q37-7 44-16V17Q35 7 24 5L0 4Z", blue) +
    pen(
      "M10 2V8Q10 16 19 16H27Q32 16 32 6M11-3V-11M18-3V-12M25-3V-13",
      ink,
      4,
    ) +
    cut("M47-4L57-10L56-3ZM48 0L57 2L56 9Z", coral),
);
const soloist = `
  ${cut("M45 442L59 363Q63 282 148 254L174 243L251 272L324 420L293 460Z")}
  ${cut("M92 447L99 293L166 246L151 313L184 301L229 459Z", blue)}
  ${cut("M125 274L88 333L100 447L47 441L54 339Z", coral)}
  ${cut("M146 236L199 228L222 288L180 272L157 294Z", paper)}
  ${cut("M179 274L157 254L150 280L184 278L202 292L210 264Z", brass)}
  ${dot(179, 275, 6, coral)}
  ${pen("M118 357L135 338L144 365M234 397L225 381L216 402", paper, 3)}
  ${cut("M95 133L201 103L221 151L248 167L224 179L239 200L229 210L229 227L181 239L164 256L136 235L130 201L109 195Z", coral)}
  ${cut("M110 145L131 190L156 178L145 153L188 153L187 123Z")}
  ${cut("M142 199L173 215L228 225L225 234L179 242L154 227Z")}
  ${dot(127, 185, 18, brass)}
  ${pen("M118 189Q123 171 133 185L126 193", ink, 3)}
  ${cut("M167 169Q188 183 208 150L192 161Z")}
  ${pen("M204 142Q187 138 173 152", ink, 5)}
  ${cut("M194 191L224 181L232 189L209 198Z")}
  ${cut("M220 202L248 197L245 207L221 210Z", ink)}
  ${cut("M28 173L89 133L71 74L146 53L179 60L201 114L264 120L201 133L132 151Z")}
  ${cut("M84 116L193 94L201 114L89 135Z", blue)}
  ${pen("M83 84L138 73L163 77", paper, 3)}
  ${cut("M86 136L38 119L90 124L56 96L99 125Z", brass)}
  ${times(6, (i) => pen(`M${71 + i * 3} ${364 + i * 6}l-32 17`, paper, 2))}
`;
const horn = `
  ${pen("M61 23L33 28C-9 34-11 97 45 96H142C197 95 206 35 164 29L41 29", ink, 25)}
  ${pen("M61 23L33 28C-9 34-11 97 45 96H142C197 95 206 35 164 29L41 29", brass, 16)}
  ${pen("M24 88Q35 95 53 93H137", paper, 3)}
  ${cut("M-4-7L7-8L8 10L-4 7Z", brass)}
  ${cut("M5-4L128-11Q229-15 262-80L275 80Q193 15 127 12L6 4Z", brass)}
  ${cut("M9 2L127 4Q195 4 247 36L266 72Q168 10 125 13L9 5Z")}
  ${pen("M21-1L140-6L194-16", paper, 3)}
  <ellipse cx="269" cy="0" rx="31" ry="83" transform="rotate(-5 269 0)" fill="${ink}" stroke="${brass}" stroke-width="6"/>
  ${cut("M256-55Q275-16 272 57Q250 11 256-55Z", coral)}
  ${[58, 85, 112]
    .map((x, i) =>
      group(
        `translate(${x} ${i === 1 ? 3 : -3})`,
        cut("M-4-23H4V9H10L8 81L-11 80L-10 8H-4Z", ink) +
          cut("M-8 5L5 4L3 77L-8 75Z", brass) +
          pen("M-10-23H10", ink, 6) +
          pen("M-5 12V65", paper, 2),
      ),
    )
    .join("")}
  ${cut("M56 53L116 61L146 39L159 48L141 76L104 90L71 81Z", coral)}
  ${pen("M71 58L102 62M65 66L102 70M70 75L100 78", ink, 2.4)}
  ${cut("M54-23L46-38L57-49L70-48L83-57L95-51L110-57L133-45L169-14L153-8L124-26L104-38L112-21L105-19L86-35L88-20L80-18L63-34L61-24Z", coral)}
  ${pen("M60-38L71-43L81-34M86-41L96-43L104-37", ink, 2)}
`;
// Three staccato syllables fan out of the bell.
function syllable(x, y, k, angle, count, color) {
  return group(
    `translate(${x} ${y}) rotate(${angle}) scale(${k})`,
    cut("M-32 7C-49-29 31-39 36-9C43 23 7 24-14 19L-48 30Z", color) +
      times(count, (i) => dot((i - (count - 1) / 2) * 15, -3, 5, paper)),
  );
}
const hero = `
  ${cut("M95 288L311 56L357 113L540 265L383 453L35 387Z", blue)}
  ${cut("M94 225L385 353L110 415Z", brass)}
  ${times(5, (i) => pen(`M18 ${271 + i * 13}C173 ${460 - i * 8} 410 ${210 + 15 * i} 595 ${323 + i * 19}`, ink, 1.8))}
  ${note(39, 248, -6, 0.96, coral)}${note(575, 366, 14, 1.9)}
  ${note(321, 105, 21, 1.4, paper)}${note(344, 117, 24, 0.7, paper)}
  ${flash(509, 386, 0.94, coral)}${flash(255, 65, 0.73)}
  ${cut("M198 332L366 325L389 162L406 154L475 360L427 407L265 408Z")}
  ${cut("M393 183L441 351L424 361L398 328Z", coral)}
  ${pen("M385 180L417 173M384 188L420 181", paper, 4)}
  ${soloist}
  <g class="wobble">
    ${group("translate(244 204) rotate(-13)", horn)}
    ${syllable(534, 42, 0.83, -17, 1, blue)}
    ${syllable(593, 122, 1.03, 3, 2, coral)}
    ${syllable(587, 221, 0.95, 39, 3, blue)}
    ${cut("M547 78L568 55L571 67ZM556 170L607 164L604 179Z", brass)}
    ${flash(419, 67, 0.74, coral)}
  </g>
  ${cut("M111 340L182 393L346 269L372 287L282 433L231 462L145 452L86 421Z", blue)}
  ${cut("M167 391L335 273L315 318L177 426L106 393Z")}
  ${cut("M326 283L355 254L381 277L361 302Z", paper)}
  ${pen("M329 293L356 311", ink, 6)}
  ${dot(301, 345, 5, brass)}${dot(313, 332, 5, brass)}
  ${pen("M114 398L177 435L268 364", paper, 2.3)}
  ${flash(389, 429, 1.05)}${note(459, 457, 23, 1.22, blue)}
  ${times(8, (i) => cut(`M${477 + i * 12} ${272 + i * 2}l10 -11l-6 34l-9 12Z`, i % 3 ? brass : ink))}
`;
const backdrop = `<g opacity=".6">
  ${cut("M0 558L391 900H0ZM1440 0H1293L1440 475Z", brass)}
  ${cut("M0 671L208 900H0ZM1440 0H1155L1440 197Z", coral)}
  ${cut("M0 811L341 900H0ZM1192 0H1440V72Z", blue)}
</g><g fill="none" opacity=".82">
  ${times(5, (i) => pen(`M-50 ${580 + i * 24}C175 ${830 + i * 13} 460 ${702 + i * 19} 640 ${944 + i * 12}M970 ${-80 + i * 10}C1145 ${217 + i * 7} 1320 ${71 + i * 22} 1470 ${306 + i * 30}`, blue, 2.8))}
  ${note(92, 753, 13, 1.2, coral)}${note(212, 796, 22, 0.86)}${note(1295, 177, 8, 0.95)}
  ${flash(1372, 279, 0.67)}${flash(346, 857, 0.68, blue)}
</g>`;
export default {
  name: "Crescendo",
  pitch:
    "The speaker solos for eight beats while the band tries to guess the tune.",
  light: ["#ffebbc", "#211E2B", "#2745B7", "#E8563B", "#F5B82E"],
  dark: ["#17182D", "#F7EDD3", "#7999FF", "#FF715B", "#FFD05D"],
  mark,
  hero,
  avatars,
  backdrop,
};
