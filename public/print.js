import {
  runSprings,
  stepSpring,
  springFromRatio,
} from "./manaburn/src/springs.mjs";

// Each bird is drawn about the point where its feet meet the wire.
export function bird({
  x = 0,
  y = 0,
  size = 1,
  face = 1,
  tilt = 0,
  ink = "currentColor",
} = {}) {
  return `<g transform="translate(${x} ${y}) scale(${size * face} ${size})" fill="${ink}">
    <path d="M-7 -12l5 11 -5 2 9 -1 -5 -12 M3 -12l4 11 -5 1 11 1 -4 -3 -3 -10"/>
    <g transform="rotate(${tilt} 0 -12)">
      <path d="M-27 5L-51 28 -23 -10Q-9 -37 0 -41C5 -55 19 -56 24 -45L35 -41 24 -39C21 -34 24 -21 14 -12Q5 -2 -18 -3L-38 31Z"/>
      <path fill="var(--feather)" d="M21 -37Q18 -16 6 -12L-9 -9Q6 -18 9 -34Q16 -31 21 -37M-23 -4Q-8 -23 3 -25Q-7 -19 -23 -4"/>
      <circle cx="16" cy="-45" r="1.45" fill="var(--feather)"/>
      <path d="M-21 -8Q-12 -24 -5 -27M-15 -9Q-3 -14 0 -18M-8 -8L0 -12" stroke="var(--feather)" opacity=".66" fill="none" stroke-width=".8"/>
    </g></g>`;
}

// A barn swallow banking to the left, with the near wing open to the sun.
const flight = `<g class="swallow" fill="var(--bird)">
  <path d="M-17 11Q-36 -41 -68 -87Q-14 -69 18 -25L22 7Z"/>
  <path d="M-16 4C-41 -24 -57 -11 -67 0L-88 8 -65 9Q-38 43 24 28L154 69Q109 40 61 14Q105 13 164 -6Q85 3 39 -7Z"/>
  <path d="M-57 11Q-41 11 -24 5Q-13 25 38 19Q-21 40 -57 11" fill="var(--feather)"/>
  <path d="M-65 5Q-60 14 -43 14L-33 6Q-50 8 -58 0Z" fill="#b73b1e"/>
  <circle cx="-52" cy="-2" r="3.2" fill="var(--feather)"/><circle cx="-51" cy="-2" r="1.9"/>
  <path d="M-26 2C-19 -58 36 -117 128 -150Q71 -110 51 -75L64 -87 40 -55 51 -64 32 -33 43 -43 30 -17 38 -25Q24 19 -26 2"/>
  <g fill="var(--feather)">
    <path d="M-14 -13Q-5 -48 29 -71Q1 -46 -14 -13M1 -20Q17 -60 67 -102Q19 -57 1 -20M16 -35Q30 -71 104 -135Q41 -77 16 -35M-4 -45Q16 -89 85 -127Q19 -86 -4 -45"/>
    <path d="M1 -6l13 -30Q9 -16 1 -6M10 -7L25 -38Q15 -12 10 -7M17 -5L30 -28Q22 -8 17 -5M23 -3L31 -15 24 -2"/>
    <path d="M-26 -26L-57 -78 -20 -28M-7 -29L-41 -67 -5 -33M49 21L113 50 73 28M65 9L118 4 87 10"/>
  </g></g>`;

export function cover() {
  return `<button type="button" class="print" data-act="pluck" aria-label="Pluck the wire">
  <svg viewBox="0 0 800 620" aria-hidden="true">
    <defs>
      <pattern id="screen" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(25)"><circle cx="2" cy="2" r="1.35" fill="var(--paper)"/></pattern>
      <linearGradient id="fade" x2="0" y2="1"><stop offset=".45" stop-color="white"/><stop offset=".95" stop-color="white" stop-opacity=".15"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
      <mask id="fog"><rect width="800" height="620" fill="url(#fade)"/></mask>
      <linearGradient id="wash" x2="0" y2="1"><stop stop-color="#ee592f"/><stop offset=".68" stop-color="var(--sun)"/><stop offset="1" stop-color="#de612e"/></linearGradient>
    </defs>
    <g mask="url(#fog)">
      <circle cx="424" cy="316" r="209" fill="url(#wash)"/>
      <circle cx="424" cy="316" r="209" fill="url(#screen)" opacity=".22"/>
      <path d="M145 396q93 -10 237 -2l-50 4 -40 2 48 5 -180 10M410 457l117 -11 -21 -6 171 -10 17 25M493 312l133 -4 -35 -2 81 -6v11" fill="var(--paper)" opacity=".42"/>
    </g>
    <g class="flock" fill="var(--bird)">${[
      [170, 245, 0.34, 12],
      [129, 215, 0.19, -17],
      [99, 267, 0.23, -9],
      [696, 207, 0.32, -17],
      [736, 174, 0.2, 4],
    ]
      .map(
        ([x, y, k, r]) =>
          `<path transform="translate(${x} ${y}) scale(${k}) rotate(${r})" d="M-47 -31Q-13 -19 0 -2Q24 -33 61 -30Q14 -18 3 10L9 17 -3 11Q-22 -16 -47 -31"/>`,
      )
      .join("")}</g>
    <g transform="translate(320 204) rotate(-11) scale(1.16)">${flight}</g>
    <g class="strings" fill="none" stroke="var(--bird)">
      <path stroke-width="2.6" d="M-160 332 Q348 531 1100 100"/>
      <path stroke-width="1.55" d="M-160 350 Q414 578 1100 102"/>
      <path stroke-width="1" d="M-160 361 Q345 617 1100 144"/>
    </g>
    <g class="perch">${bird({ x: 256, y: 393, size: 1.08, tilt: 17, ink: "var(--bird)" })}${bird({ x: 465, y: 362, size: 1.52, face: -1, tilt: -13, ink: "var(--bird)" })}${bird({ x: 558, y: 337, size: 1.25, face: -1, tilt: 5, ink: "var(--bird)" })}</g>
  </svg></button>`;
}

export function pluck(button) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const wire = button.querySelector(".strings");
  const birds = button.querySelector(".perch");
  const s = springFromRatio(680, 0.16);
  s.v = 360;
  runSprings((dt) => {
    if (!wire.isConnected) return true;
    const done = stepSpring(s, dt);
    wire.style.transform = `translateY(${s.x}px)`;
    birds.style.transform = `translateY(${Math.min(s.x, 0)}px)`;
    return done;
  });
}

export function roost(players) {
  const spread = Math.min(84, 302 / Math.max(1, players.length - 1));
  return `<svg class="roost" viewBox="0 0 360 114" aria-hidden="true">
    <circle cx="180" cy="55" r="52" fill="var(--sun)" opacity=".95"/>
    <path d="M0 61Q180 101 360 61" stroke="currentColor" fill="none" stroke-width="1.6"/>
    ${players
      .map(({ locked, id }, i) => {
        const x = 180 + (i - (players.length - 1) / 2) * spread;
        const y = 81 - 20 * ((x - 180) / 180) ** 2;
        return locked
          ? bird({
              x,
              y,
              face: x > 180 ? -1 : 1,
              size: Math.min(1, spread / 76) * (0.83 + (id % 3) * 0.07),
              tilt: ((id % 4) - 1) * 12,
            })
          : `<circle cx="${x}" cy="${y}" r="4" fill="var(--paper)" stroke="currentColor" stroke-width="1.5"/>`;
      })
      .join("")}</svg>`;
}

// A seeded block print. Sample the ridgeline again at each depth, cut fine
// striations down the slope, then dissolve the foot of each face into mist.
export function landscape(dark) {
  const canvas = document.querySelector("#hills");
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const c = canvas.getContext("2d");
  c.scale(dpr, dpr);
  let seed = 131;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ink = dark ? "111,144,165" : "40,61,62";
  const color = (a) => `rgba(${ink},${a})`;
  const profiles = [
    [
      0.4, 0.36, 0.52, 0.54, 0.45, 0.51, 0.39, 0.34, 0.21, 0.31, 0.19, 0.07,
      0.24, 0.14,
    ],
    [
      0.47, 0.53, 0.58, 0.64, 0.62, 0.55, 0.5, 0.42, 0.54, 0.42, 0.33, 0.26,
      0.35, 0.31,
    ],
    [
      0.53, 0.6, 0.69, 0.75, 0.71, 0.62, 0.56, 0.63, 0.59, 0.55, 0.47, 0.5,
      0.39, 0.35,
    ],
    [
      0.65, 0.72, 0.81, 0.84, 0.79, 0.72, 0.77, 0.74, 0.69, 0.56, 0.55, 0.58,
      0.47, 0.4,
    ],
    [
      0.77, 0.82, 0.89, 0.95, 0.93, 0.94, 0.9, 0.84, 0.78, 0.81, 0.76, 0.65,
      0.53, 0.52,
    ],
    [0.88, 0.96, 1, 1, 1, 1, 1, 0.98, 0.94, 0.91, 0.82, 0.76, 0.71, 0.62],
  ];
  const line = (x, y, a, b) => {
    c.moveTo(x, y);
    c.lineTo(a, b);
  };
  for (const [i, p] of profiles.entries()) {
    const ridge = [];
    let jitter = 0;
    for (let x = 0; x <= w; x++) {
      const t = (x / w) * (p.length - 1),
        k = Math.floor(t),
        u = t - k;
      const base = p[k] * (1 - u) + (p[k + 1] || 0) * u;
      jitter = jitter * 0.955 + (rand() - 0.5) * 2.6;
      ridge.push(
        base * h +
          jitter +
          Math.sin(x * 0.07 + i) * 2 +
          Math.sin(x * 0.03 - i) * 4,
      );
    }
    const weight = [0.22, 0.28, 0.34, 0.46, 0.62, 0.91][i];
    c.beginPath();
    c.moveTo(0, h);
    ridge.forEach((y, x) => c.lineTo(x, y));
    c.lineTo(w, h);
    c.closePath();
    c.save();
    c.clip();
    const wash = c.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, color(weight));
    wash.addColorStop(0.4 + i * 0.09, color(weight * 0.83));
    wash.addColorStop(1, color(0.06 + i * 0.025));
    c.fillStyle = wash;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = color(weight * 0.47);
    c.lineWidth = 0.65;
    c.beginPath();
    for (let x = 0; x < w; x += 2) {
      const tilt = Math.sin(x * 0.024 + i) * 0.5 - 0.4;
      const len = rand() * (0.19 * h);
      line(x, ridge[x], x + len * tilt, ridge[x] + len);
    }
    c.stroke();
    c.restore();
    if (i < 2) continue;
    c.beginPath();
    for (let x = 0; x < w; x += 1 + rand() * 4) {
      const y = ridge[Math.floor(x)] + 2;
      const size = (i - 1) ** 2 * (0.13 + rand() ** 3) * (w < 600 ? 0.7 : 1.17);
      line(x, y, x, y - size);
      for (let j = 1; j < 14; j++) {
        const dy = (size * j) / 14;
        line(
          x - dy * 0.2 * rand(),
          y - size + dy,
          x + dy * 0.2 * rand(),
          y - size + dy - 1,
        );
      }
    }
    c.strokeStyle = color(weight);
    c.lineWidth = 1;
    c.stroke();
  }
  c.fillStyle = color(0.25);
  for (let x = 0; x < w; x += 4)
    for (let y = 0; y < h; y += 4) {
      const k = y / h - 0.3;
      if (rand() > k) continue;
      c.beginPath();
      c.arc(x, y, k * 1.6, 0, Math.PI * 2);
      c.fill();
    }
}
