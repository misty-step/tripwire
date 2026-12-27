import { share } from "./mobile.js";
import { createTheme, THEME_MODES } from "./manaburn/src/theme.mjs";
import {
  editions,
  ids,
  parseLook,
  code,
  parts,
  palette,
  background,
  illustration,
  seat,
  emblem,
  wordmark,
  gameURL,
  dial,
  pluck,
} from "./print.js";
import { icon, table } from "./views.js";
import { blurt, muted, unlock, cue, toggle } from "./sound.js";
import { settle } from "./rules.js";

const $ = (s) => document.querySelector(s);
const main = $("#main");
const theme = createTheme();
const assets = {
  covers: "Covers",
  logos: "Logos",
  players: "Avatars",
  backgrounds: "Backgrounds",
  palettes: "Palettes",
  clocks: "Clocks",
};
const steps = {
  covers: "Cover",
  players: "Players",
  pick: "Predict",
  clock: "Clock",
  score: "Reveal",
};
const labels = {
  art: "Cover art",
  logo: "Logo",
  players: "Avatars",
  background: "Backdrop",
  color: "Palette",
  clock: "Clock",
};
const shapes = {
  back: "M20 12H4M11 5l-7 7 7 7",
  prev: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  heart: "M12 21 3 12C-3 4 7 0 12 7 17 0 27 4 21 12Z",
  compare: "M3 4h18v16H3ZM12 2v20",
  link: "M9 15l6-6M10 7l3-3c5-5 12 2 7 7l-3 3M14 17l-3 3C6 25-1 18 4 13l3-3",
  shuffle:
    "M3 7h3c5 0 6 10 11 10h4m-3-3 3 3-3 3M3 17h3q2 0 4-3m4-5q1-2 3-2h4m-3-3 3 3-3 3",
};
const glyph = (k) =>
  `<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" fill="none" aria-hidden="true"><path d="${shapes[k]}"/></svg>`;
const key = "tripwire.playground.saved.v1";
let saved = [];
try {
  saved = JSON.parse(localStorage.getItem(key) || "[]").filter(
    (x) => typeof x === "string" && code(parseLook(x)) === x,
  );
} catch {
  saved = [];
}
let selected,
  second,
  step,
  tab,
  filter,
  mix,
  choice,
  locked,
  savedScroll = 0,
  frame,
  deadline,
  seconds,
  lastTick;
function read() {
  const q = new URLSearchParams(location.search);
  selected = q.has("look") ? parseLook(q.get("look")) : null;
  second = selected && q.has("with") ? parseLook(q.get("with")) : null;
  tab = Object.hasOwn(assets, q.get("tab")) ? q.get("tab") : "covers";
  step = Object.hasOwn(steps, q.get("view")) ? q.get("view") : "covers";
  filter = q.has("saved");
  mix = !!selected && (q.has("mix") || code(selected).includes("."));
  resetTurn();
}
function url() {
  const q = new URLSearchParams();
  if (selected) q.set("look", code(selected));
  if (second) q.set("with", code(second));
  if (selected && step !== "covers") q.set("view", step);
  if (!selected && tab !== "covers") q.set("tab", tab);
  if (!selected && filter) q.set("saved", "1");
  if (selected && mix) q.set("mix", "1");
  return "/playground" + (q.size ? "?" + q : "");
}
function update(push = false, scroll = false) {
  if (push) history.pushState(null, "", url());
  else history.replaceState(null, "", url());
  render();
  if (scroll) {
    main.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
}
window.onpopstate = () => {
  read();
  render();
  scrollTo(0, selected ? 0 : savedScroll);
};
const title = (style) =>
  editions[style.art].name + (code(style).includes(".") ? " mix" : "");
const num = (style) => String(ids.indexOf(style.art) + 1).padStart(2, "0");
const btn = (action, content, cls = "bare", attrs = "") =>
  `<button data-do="${action}" class="${cls}" ${attrs}>${content}</button>`;
const describe = (s) => `aria-label="${s}" title="${s}"`;
const heart = (style) => {
  const k = code(style),
    on = saved.includes(k);
  return btn(
    "save",
    glyph("heart"),
    "bare save",
    `data-code="${k}" aria-pressed="${on}" ${describe((on ? "Unsave " : "Save ") + title(style))}`,
  );
};
const group = (options, chosen, what) =>
  `<div class="tabs">${Object.entries(options)
    .map(([id, name]) =>
      btn(
        what,
        name,
        "bare",
        `data-id="${id}" aria-pressed="${id === chosen}"`,
      ),
    )
    .join("")}</div>`;
const bench = (style) =>
  `<div class="samples">${Array.from({ length: 8 }, (_, i) => seat(style, i)).join("")}</div>`;
const colors = ["paper", "ink", "a", "b", "c"].map((k) => `<span style="background:var(--${k})"></span>`).join("");
function swatch(style) {
  if (tab === "palettes") return `<span class="swatches">${colors}</span>`;
  if (tab === "logos")
    return `<div class="specimen">${emblem(style)}${wordmark(style)}</div>`;
  if (tab === "players") return bench(style);
  if (tab === "backgrounds") return background(style);
  if (tab === "clocks") return dial(8, style, "class");
  return (
    background(style) +
    `<div class="poster">${wordmark(style)}${illustration(style)}</div>`
  );
}
function gallery() {
  const entries = filter ? saved.map(parseLook) : ids.map(parseLook);
  return `<section class="overview">
    <div class="intro"><div><h1>Design <em>playground</em></h1>
    <p>Eight takes on Tripwire. Open one to play, compare or mix its parts.</p></div>
    ${btn("filter", glyph("heart") + "Saved · " + saved.length, "bare collection", `aria-pressed="${filter}"`)}</div>
    ${group(assets, tab, "tab")}
    <div class="collection-grid">${entries
      .map(
        (style) => `<article>
      <button class="sample" data-do="open" data-code="${code(style)}" aria-label="Explore ${title(style)}">
      <span class="tile edition" style="${palette(style)}">${swatch(style)}</span>
      <span class="caption"><small>${num(style)}</small>${title(style)}</span></button>${heart(style)}</article>`,
      )
      .join("")}</div>
      ${entries.length ? "" : `<div class="empty"><p>Save any design with the heart. Your collection stays on this device.</p>${btn("filter", "See all eight", "outline")}</div>`}
    </section>`;
}

const names = ["Kit", "Bea", "Pip", "Ash", "June", "Bo", "Max", "Rue"];
const words = [
  "ice",
  "chocolate",
  "cheese",
  "butter",
  "wax",
  "snow",
  "ice cream",
  "plastic",
];
function resetTurn() {
  choice = undefined;
  locked = false;
  deadline = 0;
  seconds = 8;
  lastTick = null;
  cancelAnimationFrame(frame);
}
// Use the actual game views and scoring. Only these four invented seats exist.
function example(style) {
  const s = {
    preview: true,
    lineup: [0, 1, 2, 3],
    host: 3,
    me: 1,
    turn: 0,
    words,
    prompt: "Things that melt",
    people: names
      .slice(0, 4)
      .map((name, id) => ({ id, name, score: 0, locked: id === 2 })),
  };
  if (step === "pick") {
    s.phase = "predict";
    if (locked) {
      s.pick = choice;
      s.people[1].locked = true;
    }
    return (
      table(s, { pick: choice }, style) +
      (locked
        ? `<div class="mini-actions">${btn("redo", "Pick again")}${btn("step", "See reveal", "outline", 'data-id="score"')}</div>`
        : "")
    );
  }
  if (step === "score") {
    s.phase = "reveal";
    s.picks = { 1: choice ?? 1, 2: 0, 3: 0 };
    s.result = settle(s.lineup, 0, s.picks, [0, 1], 3, seconds);
    s.people.forEach((p) => (p.score = s.result.delta[p.id]));
    return table(s, {}, style).replace(/<p class="wait">.*?<\/p>/, "");
  }
  if (step === "clock")
    return `<div class="timer-demo">${dial(seconds, style, "class")}
    <div class="mini-actions">${[8, 5].map((n) => btn("start", `Start · ${n}s`, seconds === n ? "primary" : "outline", `data-seconds="${n}"`)).join("")}</div></div>`;
  if (step === "players")
    return `<div class="cast">${names.map((name, i) => `<div>${seat(style, i)}${name}</div>`).join("")}</div>`;
  return `<div class="front">${wordmark(style)}${btn("pluck", illustration(style), "art-button", describe(style.art === "blurt" ? "Make the mouth laugh" : "Pluck the wire"))}</div>`;
}
function preview(style, other = false) {
  return `<section class="board edition ${style.art === "blurt" ? "comic" : ""}" style="${palette(style)}">
    ${background(style)}
    <div class="folio">${emblem(style)}${second ? chooser(other ? "second" : "first", code(style), other ? "Second design" : "First design", true) : `<span>${title(style)}</span>`}${heart(style)}</div>
    <div class="exhibit">${example(style)}</div>
  </section>`;
}
function chooser(field, current, label, compact = false) {
  const list = compact ? [...new Set([...ids, ...saved, current])] : ids;
  return `<label class="chooser ${compact ? "compact" : ""}">${compact ? `<span>${title(parseLook(current))}</span>` + glyph("next") : label}
    <select data-part="${field}" aria-label="${label}">${list.map((id) => `<option value="${id}" ${current === id ? "selected" : ""}>${title(parseLook(id))}${id.includes(".") && saved.includes(id) ? " · Saved " + (saved.indexOf(id) + 1) : ""}</option>`).join("")}</select></label>`;
}
function inspector() {
  const order = ids.indexOf(selected.art);
  const custom = code(selected).includes(".");
  const side = `<aside>
    <div class="pager">${btn("prev", glyph("prev"), "bare", describe("Previous design"))}
      <span>${String(order + 1).padStart(2, "0")} / 08</span>${btn("next", glyph("next"), "bare", describe("Next design"))}</div>
    <h1>${title(selected)}</h1>
    <p>${editions[selected.art].pitch}</p>
    <div class="swatches edition" style="${palette(selected)}">${colors}</div>
    <div class="tools">${btn("mix", "Mix parts", "bare", `aria-expanded="${mix}"`)}
    ${btn("shuffle", glyph("shuffle") + "Shuffle", "bare", describe("Shuffle parts"))}</div>
    ${mix ? `<div class="controls">${parts.map((k) => chooser(k, selected[k], labels[k])).join("")}${custom ? btn("reset", "Reset to " + editions[selected.art].name) : ""}</div>` : ""}
    <div class="launch"><a class="primary" href="${gameURL(selected, "practice")}">Try a turn</a><a class="outline" href="${gameURL(selected)}">Play with friends</a></div>
    </aside>`;
  return `<section class="editor">
    <div class="edit-bar">${btn("back", glyph("back") + "All designs")}
    ${group(steps, step, "step")}<div class="tools">${btn("compare", glyph("compare") + "Compare", "bare", `aria-pressed="${!!second}"`)}
    ${btn("share", glyph("link") + "Share", "bare")}</div></div>
    <div class="workspace ${second ? "comparing" : ""}"><div class="artboards">${preview(selected)}${second ? preview(second, true) : ""}</div>${side}</div>
    </section>`;
}
function render() {
  const was = document.activeElement;
  const focus = was?.dataset;
  $(".toolbar a").href = selected ? gameURL(selected) : "/";
  main.innerHTML = selected ? inspector() : gallery();
  if (focus?.part)
    main
      .querySelector('[data-part="' + focus.part + '"]')
      ?.focus({ preventScroll: true });
  else if (focus?.do) {
    const key = focus.id ? "id" : focus.code ? "code" : null;
    main
      .querySelector(
        `[data-do="${focus.do}"]${key ? `[data-${key}="${focus[key]}"]` : ""}`,
      )
      ?.focus({ preventScroll: true });
  }
  cancelAnimationFrame(frame);
  if (step === "clock" && selected && deadline) tick();
}
let notice;
function say(message) {
  $("#message").textContent = message;
  clearTimeout(notice);
  notice = setTimeout(() => ($("#message").textContent = ""), 2600);
}
function tick() {
  const time = Math.max(0, (deadline - performance.now()) / 1000);
  const n = Math.ceil(time);
  for (const d of document.querySelectorAll(".board .dial")) {
    d.querySelector(".sweep").style.strokeDashoffset = 1 - time / seconds;
    d.querySelector(".clock").textContent = n || "Time!";
    d.classList.toggle("over", !n);
  }
  if (n !== lastTick && n <= 3) cue(n ? "tick" : "stop");
  lastTick = n;
  if (n) frame = requestAnimationFrame(tick);
}
function reflect() {
  $('meta[name="theme-color"]').content =
    theme.resolved === "dark" ? "#221826" : "#fff0d3";
  const next = THEME_MODES[(THEME_MODES.indexOf(theme.preference) + 1) % 3];
  for (const [el, name, label] of [
    [
      $("#theme"),
      theme.preference,
      `Theme · ${theme.preference}. Switch to ${next}`,
    ],
    [
      $("#sound"),
      muted ? "silent" : "sound",
      muted ? "Turn sound on" : "Mute sound",
    ],
  ]) {
    el.title = label;
    el.setAttribute("aria-label", label);
    el.innerHTML = icon(name);
  }
}
reflect();
theme.subscribe(reflect);
$("#theme").onclick = () => {
  theme.set(THEME_MODES[(THEME_MODES.indexOf(theme.preference) + 1) % 3]);
  say("Theme · " + theme.preference);
};
$("#sound").onclick = () => {
  toggle();
  reflect();
  say(muted ? "Sound off" : "Sound on");
};
function cycle(dir) {
  selected = parseLook(
    ids[(ids.indexOf(selected.art) + dir + ids.length) % ids.length],
  );
  update();
}
document.addEventListener("pointerdown", (e) => {
  unlock();
  if (
    e.target.closest("button:enabled,a,summary") &&
    !e.target.closest("#sound")
  )
    cue("press");
});
document.addEventListener("keydown", (e) => {
  unlock();
  if (
    !selected ||
    e.target.matches("input,select") ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    $("dialog").open
  )
    return;
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    cycle(e.key === "ArrowRight" ? 1 : -1);
  }
});
main.onchange = (e) => {
  const {
    value,
    dataset: { part },
  } = e.target;
  if (code(parseLook(value)) !== value) return;
  if (part === "second") second = parseLook(value);
  else if (part === "first") selected = parseLook(value);
  else if (parts.includes(part) && ids.includes(value)) selected[part] = value;
  cue("select");
  update();
};
main.onclick = async (e) => {
  const button = e.target.closest("button:enabled");
  if (!button) return;
  const { do: action, act, id, code: k, seconds: duration } = button.dataset;
  if (act === "select") {
    choice = +id;
    cue("select");
    document
      .querySelectorAll('[data-act="select"]')
      .forEach((el) =>
        el.setAttribute("aria-pressed", String(el.dataset.id === id)),
      );
    document
      .querySelectorAll('[data-act="pick"]')
      .forEach((el) => (el.disabled = false));
    return;
  }
  if (act === "pick") {
    locked = true;
    cue("lock");
    return render();
  }
  if (action === "pluck") {
    if (button.closest(".comic")) blurt(0);
    else cue("pluck");
    pluck(button);
    return;
  }
  if (action === "share") {
    const link = new URL(url(), location.origin).href;
    const result = await share({ title: "Tripwire design", url: link });
    if (result === "copied") say("Design link copied");
    if (result === "manual") {
      const d = $("dialog");
      d.innerHTML =
        '<form method="dialog"><label>Copy this link<input readonly></label><button class="primary">Close</button></form>';
      d.querySelector("input").value = link;
      d.showModal();
      d.querySelector("input").select();
    }
    return;
  }
  if (action === "save") {
    const index = saved.indexOf(k);
    if (index === -1) saved.unshift(k);
    else saved.splice(index, 1);
    try {
      localStorage.setItem(key, JSON.stringify(saved));
      say(index === -1 ? "Saved on this device" : "Removed from saved designs");
    } catch {
      say("Changes will last only in this tab");
    }
    cue("select");
    return render();
  }
  if (action === "open") {
    savedScroll = scrollY;
    selected = parseLook(k);
    mix = k.includes(".");
    step =
      tab === "players" ? "players" : tab === "clocks" ? "clock" : "covers";
    resetTurn();
    return update(true, true);
  }
  if (action === "back") {
    selected = second = null;
    mix = false;
    resetTurn();
    update(false);
    scrollTo(0, savedScroll);
    return;
  }
  if (action === "next" || action === "prev")
    return cycle(action === "next" ? 1 : -1);
  if (action === "tab") tab = id;
  if (action === "filter") filter = !filter;
  if (action === "step") {
    step = id;
    deadline = 0;
    if (id === "score") cue("reveal");
  }
  if (action === "redo") resetTurn();
  if (action === "start") {
    seconds = +duration;
    lastTick = null;
    deadline = performance.now() + seconds * 1000;
    cue("start");
  }
  if (action === "mix") mix = !mix;
  if (action === "reset") selected = parseLook(selected.art);
  if (action === "shuffle") {
    mix = true;
    for (const k of parts)
      selected[k] = ids[Math.floor(Math.random() * ids.length)];
    cue("pluck");
  }
  if (action === "compare")
    second = second
      ? null
      : parseLook(
          saved.find((k) => k !== code(selected)) ||
            ids[(ids.indexOf(selected.art) + 1) % ids.length],
        );
  update();
};
read();
render();
