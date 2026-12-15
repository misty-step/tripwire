// Each seat gets a silhouette drawn at icon scale. The lip print and enamel
// stay the same colors on both papers, even in a custom playground palette.
const ink = "#261627",
  enamel = "#fff8e2",
  gum = "#ff729d",
  cherry = "#ed2946";
const path = (d, fill, stroke = "none", w = 1.2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
const shine = (d) => path(d, enamel);
const line = (d, stroke = ink, w = 1.2) => path(d, "none", stroke, w);
const star = (x, y, r) =>
  `<path transform="translate(${x} ${y}) scale(${r})" d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7Z" fill="#ffdf42" stroke="${ink}" stroke-width="1.3"/>`;
const paint = (rim, color, details) =>
  `<g stroke-linecap="round" stroke-linejoin="round">
    ${path(rim, ink, enamel, 5)}
    ${path(rim, color, ink, 2.8)}
    ${details}
  </g>`;

export const names = [
  "Ha!",
  "Ooh!",
  "Cheese!",
  "Bleh!",
  "Chomp!",
  "Mwah!",
  "Aah!",
  "Heh!",
];

const laugh = paint(
  "M3 23C14 20 19 8 29 15C37 5 49 15 60 14C56 21 61 40 48 49C35 59 20 52 14 41Q9 27 3 23Z",
  "#ff4236",
  path("M8 24Q21 16 30 19Q40 13 55 18C52 29 56 39 44 46Q25 55 8 24Z", ink) +
    path(
      "M10 24Q21 17 30 20Q41 14 54 18L50 24L44 25L42 22L41 26L32 28L30 25L30 29L20 29Z",
      enamel,
      ink,
      1.2,
    ) +
    path(
      "M22 41Q26 34 34 37Q41 29 49 36Q46 45 35 46Q27 46 22 41Z",
      gum,
      ink,
      1.3,
    ) +
    line("M31 36Q35 38 35 40", cherry, 1.9) +
    path(
      "M20 36Q29 45 39 42Q45 41 51 34Q47 45 38 47Q27 49 20 36Z",
      enamel,
      ink,
      1,
    ) +
    shine(
      "M13 20Q21 13 26 16L22 16L21 17ZM33 15Q38 10 46 15Q40 13 33 15M32 51Q40 52 45 48Q43 52 32 51",
    ) +
    line("M16 38l1-3m1 6 1-2m1 5 1-2", ink, 0.9),
);

const gasp = paint(
  "M15 17C22 5 33 5 36 10C50 5 58 24 51 42C46 56 35 62 23 56C7 48 8 28 15 17Z",
  "#27d6d0",
  path(
    "M21 22Q26 15 33 17Q47 11 46 30C45 43 40 51 30 50C19 49 14 32 21 22Z",
    ink,
  ) +
    path(
      "M23 21Q28 16 33 18Q41 15 44 20L40 24L35 23L34 20L33 24L26 25Z",
      enamel,
      ink,
    ) +
    path("M23 43Q26 37 31 39Q37 36 41 42C38 49 28 52 23 43Z", gum, ink) +
    shine(
      "M16 29Q16 13 30 11Q21 15 19 25ZM41 13Q50 16 49 26Q47 18 41 13M20 45Q25 52 34 54Q24 56 20 45",
    ) +
    line("M16 32l-1 4M45 45l4-2m-6 5 4-2m-7 5 3-1") +
    line("M9 15 5 12M14 10l-2-5M56 38l5 2", ink, 2.2),
);

const grin = paint(
  "M4 17Q12 14 28 20Q43 14 60 14Q55 47 32 51Q10 51 4 17Z",
  "#ffae19",
  path("M8 21Q31 28 56 18Q52 43 31 46Q13 44 8 21Z", enamel, ink, 2.8) +
    path("M10 23L16 25L15 33ZM47 22L55 19L51 32L46 33Z", "#ffd436", ink) +
    line(
      "M13 33Q31 37 51 31M22 25L23 34L24 43M31 25L32 34L32 45M40 24L40 33L39 43M18 35L19 39M45 34L44 39",
      ink,
      1.4,
    ) +
    path("M30 24L32 30L34 24ZM20 43L22 39L25 45Z", ink) +
    shine("M11 18L24 21L10 20ZM31 48Q41 46 45 43Q42 48 31 48") +
    star(48, 15, 1.25) +
    star(10, 42, 0.81),
);

const raspberry = paint(
  "M4 17C16 22 23 7 34 14Q38 8 46 11L60 18C54 23 55 38 39 41Q16 45 4 17Z",
  "#9b6af4",
  path("M10 20Q27 16 35 18Q46 15 55 20Q44 47 23 32Z", ink) +
    path(
      "M11 20Q24 16 36 18Q45 16 53 20L46 25L40 24L38 21L36 25L23 25L22 22L21 25Z",
      enamel,
      ink,
    ) +
    path(
      "M19 32Q25 24 34 29C49 24 56 49 45 56C35 64 20 51 24 39Q25 35 19 32Z",
      "#ff527e",
      ink,
      2.6,
    ) +
    path(
      "M24 32Q28 28 34 30Q42 29 46 35Q41 33 38 35L37 45Q33 39 34 35Q29 32 24 32Z",
      "#cb214f",
    ) +
    line("M34 29Q36 33 36 39", ink, 1.3) +
    line("M29 44Q28 51 38 54", enamel, 2.7) +
    shine("M13 18Q25 9 30 14Q24 13 19 17ZM40 14Q43 10 50 15Z") +
    line("M16 43l-6 5m8 0-2 5m-3-13-8 1", ink, 2),
);

const snap = paint(
  "M4 22L12 14L22 18L36 11L44 16L60 15L54 28L59 39L43 52L28 48L17 53L10 41Z",
  "#a7dd37",
  path(
    "M9 23L15 19L25 22L36 17L51 21L48 31L54 38L41 46L29 42L19 47L14 37Z",
    ink,
    ink,
    1.9,
  ) +
    path(
      "M10 23L16 19L24 22L36 17L52 21L44 31L38 21L33 33L27 23L21 33L17 23L14 32Z",
      enamel,
      ink,
      1.2,
    ) +
    path(
      "M14 36L20 41L25 30L30 39L37 30L41 40L48 30L54 38L41 46L29 42L19 47Z",
      enamel,
      ink,
      1.2,
    ) +
    shine(
      "M10 20L13 16L19 18L13 18ZM26 19L36 13L40 16L36 15ZM33 46L43 48L51 44L43 50Z",
    ) +
    line("M6 13l-3-4m9 1 1-6M55 47l4 4m-9 0 2 6", ink, 2),
);

const kiss = paint(
  "M10 19C12 8 25 3 33 15C41 7 55 17 49 29C59 40 48 58 32 54C22 61 8 54 11 42Q1 31 10 19Z",
  "#ff4797",
  path(
    "M7 29Q14 22 23 27L26 24L33 27Q39 22 50 27L40 31Q38 38 32 38Q26 38 23 33L9 40L19 32Z",
    "#c81558",
  ) +
    path(
      "M17 26L28 29Q31 23 36 29L47 26L38 32Q39 39 30 37L26 34L16 37L23 31Z",
      ink,
    ) +
    path("M30 30Q33 27 35 30L34 32Z", enamel) +
    line(
      "M11 24Q19 23 22 26M33 16L32 21M18 43L23 39M39 39L45 44M31 43L31 49M42 24L47 20",
      ink,
      1.35,
    ) +
    line("M15 18Q19 11 24 13M17 48Q19 52 24 51", enamel, 3) +
    shine("M37 17Q43 13 46 21Q40 17 37 17M38 51Q48 49 48 39Q51 49 38 51") +
    line("M54 23l5-5M55 29h6M55 35l4 4", ink, 2.4),
);

const yell = paint(
  "M5 16Q16 17 23 10L32 13Q41 7 51 17L60 15C55 41 45 58 29 57C15 56 12 37 5 16Z",
  "#6487ff",
  path("M10 19Q26 16 33 18Q46 15 55 19Q45 56 28 51C17 48 17 32 10 19Z", ink) +
    path(
      "M10 20Q25 15 33 18Q43 16 55 19L51 24L43 35L43 23L35 24L32 21L31 24L23 23L22 34L15 23Z",
      enamel,
      ink,
      1.25,
    ) +
    path("M20 41Q25 34 30 38Q37 33 43 41Q36 53 29 50Q23 49 20 41Z", gum, ink) +
    path(
      "M18 38L24 44L25 39L29 45L34 46L39 40L38 46L44 40Q30 64 18 38Z",
      enamel,
      ink,
      1.15,
    ) +
    shine(
      "M15 17L23 12L30 15L23 14ZM37 14Q42 11 47 16ZM30 54Q44 52 50 36Q46 53 30 54",
    ) +
    line("M13 32l3-1M14 35l2-1M16 38l1-1"),
);

const smirk = paint(
  "M4 34C13 38 17 24 29 27C34 20 42 26 55 9Q60 26 51 42Q37 60 19 49Z",
  "#ff7736",
  path("M7 35Q39 34 54 16Q53 40 36 45Q21 48 7 35Z", ink) +
    path("M15 36Q28 40 41 34Q49 30 53 19Q44 29 24 33Z", enamel, ink, 1.2) +
    path("M25 33L33 31L35 38L25 39Z", "#ffce23", ink, 1.4) +
    path("M30 43Q34 39 38 40Q42 36 45 38Q39 45 30 43Z", gum) +
    line("M39 28l2 6M46 24l2 4M46 13Q52 6 58 7M54 44l5-8", ink, 1.9) +
    shine("M17 32Q23 27 28 29ZM29 50Q39 50 47 42Q39 53 29 50") +
    star(12, 26, 0.88),
);

export const mouths = [laugh, gasp, grin, raspberry, snap, kiss, yell, smirk];
