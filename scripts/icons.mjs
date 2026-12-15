// Regenerate with Node, headless Playwright Chrome and ImageMagick on Boat.
// All shapes and type come from the game. Export with bleed for system masks.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import blurt, { shoutingMouth } from "../public/editions/blurt.js";
import { blurtTitle } from "../public/editions/lettering.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const font = readFileSync("public/bangers/Bangers-Regular.ttf").toString(
  "base64",
);
const [paper, ink, a, b, c] = blurt.light;
const dots = `<defs><pattern id="dots" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
  <circle cx="8" cy="8" r="4" fill="${a}"/></pattern></defs>`;

function icon(scale) {
  return `${dots}
    <rect width="512" height="512" fill="${b}"/>
    <path fill="url(#dots)" opacity=".68" d="M0 0H410L0 268ZM512 212V512H125Z"/>
    <path fill="#fff5cd" d="M0 162 159 219 33 0 225 154 251 0 318 148 488 0 418 185 512 163 433 243 512 273 415 302 512 481 354 368 333 512 258 395 94 512 132 359 0 377 88 277Z"/>
    <path fill="${ink}" d="M84 86 146 152 89 121 102 120ZM127 49 168 141 127 90 139 94ZM410 317 495 348 458 345 466 360ZM380 364 429 419 438 451ZM99 416 114 380 69 410 145 341Z"/>
    <g transform="translate(256 256) scale(${scale}) translate(-298 -241)">${shoutingMouth}</g>`;
}

const preview = `${dots}
  <rect width="1200" height="630" fill="${paper}"/>
  <path d="M0 0H565L0 158ZM1200 324V630H280Z" fill="${b}"/>
  <path d="M0 0H372L0 122ZM1200 404V630H614Z" fill="url(#dots)"/>
  <g transform="translate(42 152) scale(1.36)">${blurtTitle}</g>
  <g transform="rotate(-4 324 399)">
    <rect x="84" y="398" width="484" height="66" fill="${ink}"/>
    <text text-anchor="middle" x="326" y="447" font-family="Bangers" font-size="40" fill="#fff8e1">Three answers. Eight seconds.</text>
  </g>
  <g transform="translate(596 73) scale(.91)">${blurt.hero}</g>`;

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  async function exportArt(width, height, drawing, output) {
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 3,
    });
    await page.setContent(`<style>
      @font-face{font-family:Bangers;src:url(data:font/ttf;base64,${font})}
      body{margin:0;--paper:${paper};--ink:${ink};--a:${a};--b:${b};--c:${c}}
      svg{display:block}
      </style><svg viewBox="0 0 ${width} ${height}">${drawing}</svg>`);
    await page.evaluate(() => document.fonts.ready);
    const png = await page.screenshot({ omitBackground: true });
    await page.close();
    for (const [file, options] of Object.entries(output)) {
      execFileSync(
        "convert",
        ["png:-", ...options, "-strip", "public/" + file],
        { input: png },
      );
    }
  }
  const rgb = (size) => [
    "-resize",
    String(size),
    "-alpha",
    "off",
    "-define",
    "png:color-type=2",
  ];
  await exportArt(512, 512, icon(0.99), {
    "apple-touch-icon.png": rgb(180),
    "icon-192.png": rgb(192),
    "icon-512.png": rgb(512),
  });
  await exportArt(512, 512, icon(0.825), { "maskable-512.png": rgb(512) });
  await exportArt(64, 64, blurt.mark, {
    "favicon.ico": ["-define", "icon:auto-resize=48,32,16"],
  });
  await exportArt(1200, 630, preview, { "share.png": rgb(1200) });
} finally {
  await browser.close();
}
