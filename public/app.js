import { createTheme, THEME_MODES } from "./manaburn/src/theme.mjs";
const $ = (s) => document.querySelector(s),
  main = $("#main");
const theme = createTheme();
function reflect() {
  const i = THEME_MODES.indexOf(theme.preference);
  $("#theme").textContent = ["◐", "☼", "☾"][i];
  $("#theme").title =
    `Theme · ${theme.preference}. Switch to ${THEME_MODES[(i + 1) % 3]}`;
  $("#theme").setAttribute("aria-label", $("#theme").title);
}
reflect();
theme.subscribe(reflect);
$("#theme").onclick = () =>
  theme.set(THEME_MODES[(THEME_MODES.indexOf(theme.preference) + 1) % 3]);
$("#help").onclick = () => $("dialog").showModal();
const escape = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const button = (label, act, cls = "primary", extra = "") =>
  `<button type="button" class="${cls}" data-act="${act}" ${extra}>${label}</button>`;
let dismiss;
function say(text) {
  $("#message").textContent = text;
  clearTimeout(dismiss);
  dismiss = setTimeout(() => ($("#message").textContent = ""), 4000);
}
let state,
  timer,
  key,
  signature = "",
  offset = 0,
  busy = false;
const code =
  new URLSearchParams(location.search).get("room")?.toUpperCase() || "";
const stored = (c) => "tripwire." + c;
function home() {
  main.innerHTML = `<div class="intro"><div class="stack"><small>4–8 players &nbsp; / &nbsp; In the same room</small>
 <h1>Think fast.<br><em>Say three.</em></h1>
 <p>You have eight seconds. Your friends have already guessed what you’ll say. Surprise them to keep your points.</p>
 <div class="actions">${button("Create a room", "createForm")}${button("Join a room", "joinForm", "")}</div></div>
 <div class="poster" aria-hidden="true"><span class="pin">01 / 03</span>
 <svg viewBox="0 0 440 420"><circle cx="220" cy="210" r="150" fill="var(--a)"/>
 <g fill="none" stroke="var(--p)" stroke-width="1">${Array.from({ length: 60 }, (_, i) => `<path d="M220 69v${i % 5 ? 6 : 14}" transform="rotate(${i * 6} 220 210)"/>`).join("")}</g>
 <g stroke="var(--i)" stroke-width="3" fill="none" class="line">
 <path d="M-20 295 136 116 318 233 460 113M-20 310 118 192 312 283 460 127M-20 327 112 251 274 335 460 142"/></g>
 <text fill="var(--p)" x="220" y="295" text-anchor="middle" font-family="Instrument Serif" font-size="262">8</text>
 ${[
   [136, 116],
   [118, 192],
   [112, 251],
   [318, 233],
   [312, 283],
   [274, 335],
 ]
   .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="var(--i)"/>`)
   .join("")}</svg><span class="pin">08 SEC</span></div></div>`;
}
function entry(join) {
  main.innerHTML = `<form class="stage stack"><small>${join ? "Join a room" : "New room"} / 4–8 players</small><h1>${join ? "Take a seat." : "Gather friends."}</h1>
 <label>Your name<input required name="nickname" maxlength="24" autocomplete="nickname" placeholder="First name or nickname"></label>
 ${join ? `<label>Room code<input required name="code" minlength="4" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters" value="${escape(code.slice(0, 4))}"></label>` : ""}
 <button class="primary">${join ? "Join room" : "Create room"}</button>${button("Back", "home", "text")}</form>`;
  const form = $("main form");
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const c = String(data.get("code") || "")
      .trim()
      .toUpperCase();
    key = (join && localStorage.getItem(stored(c))) || crypto.randomUUID();
    send(join ? "join" : "create", { code: c, name: data.get("nickname") });
  };
}
async function send(type, fields = {}) {
  if (busy) return;
  busy = true;
  clearTimeout(timer);
  try {
    const start = Date.now();
    const res = await fetch("/api/table", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        key,
        type,
        code: state?.code || code,
        phase: state?.phase,
        cycle: state?.cycle,
        turn: state?.turn,
        ...fields,
      }),
      signal: AbortSignal.timeout(9000),
    });
    const { room, error } = await res.json();
    if (error) {
      if (type === "sync" && res.status === 409) {
        localStorage.removeItem(stored(state?.code || code));
        state = null;
        signature = "";
        $("#room").textContent = "";
        entry(true);
      }
      say(error);
      return;
    }
    if (type === "leave") {
      localStorage.removeItem(stored(state.code));
      location.replace("/");
      return;
    }
    if (!room) throw new Error();
    if (!state) {
      localStorage.setItem(stored(room.code), key);
      history.replaceState(null, "", "/?room=" + room.code);
    }
    offset = room.now - (start + Date.now()) / 2;
    const salt = JSON.stringify({ ...room, now: 0 });
    const changed = state?.phase !== room.phase || state?.turn !== room.turn;
    state = room;
    if (changed) say("");
    if (salt !== signature) {
      signature = salt;
      render(changed);
    }
  } catch {
    say(
      state
        ? "Connection interrupted. Retrying…"
        : "Could not connect. Please try again.",
    );
  } finally {
    busy = false;
    if (state)
      timer = setTimeout(
        () => send("sync"),
        state.phase === "ready" ? 320 : state.phase === "talk" ? 650 : 1300,
      );
  }
}
const who = (id) => escape(state.people.find((m) => m.id === id)?.name);
function render(changed) {
  const {
    people,
    host,
    me,
    code,
    lineup,
    phase,
    turn,
    prompt,
    pick,
    words,
    picks,
    result,
  } = state;
  $("#room").textContent = code;
  const boss = host === me,
    speaker = lineup[turn],
    talking = speaker === me;
  const waiting = (txt) =>
    `<p>${txt || "Waiting for " + who(host) + " to continue."}</p>`;
  const alive = people.filter((m) => m.here).length;
  const count = people.filter((m) => m.locked).length;
  const title = `<small>Turn ${turn + 1} of ${lineup.length} &nbsp; / &nbsp; ${talking ? "You speak" : who(speaker) + " speaks"}</small>`;
  const roster = () =>
    people
      .map(
        (m) =>
          `<div class="row"><span>${escape(m.name)}${m.id === me ? " · You" : ""}${m.id === host ? " · Host" : ""}</span><span class="sub">${m.here ? "Here" : "Away"}</span>${boss && m.id !== me ? button("Remove", "remove", "text", 'data-id="' + m.id + '"') : ""}</div>`,
      )
      .join("");
  const grid = (act) =>
    `<div class="grid">${words.map((w, i) => button(w, act, "", `data-id="${i}" ${act === "heard" ? 'aria-pressed="false"' : ""}`)).join("")}</div>`;
  const leaders = people
    .filter((m) => lineup.includes(m.id))
    .sort((a, b) => b.score - a.score);
  const board = () =>
    `<div class="people">${leaders.map((m) => `<div class="row"><span>${escape(m.name)}${m.id === me ? " · You" : ""}</span>${result?.delta[m.id] ? `<small>+${result.delta[m.id]}</small>` : ""}<b>${m.score} ${m.score === 1 ? "pt" : "pts"}</b></div>`).join("")}</div>`;
  let content = "";
  if (phase === "lobby") {
    content = `<small>Share this room code</small><div class="row"><h1 class="code">${code}</h1>${button("Copy link", "invite", "")}</div>
   <p>${alive} of 8 here. ${alive < 4 ? "Gather at least four people." : "Everybody ready?"}</p>
   <div class="people">${roster()}</div>
   ${boss ? button("Start game", "start", "primary", alive < 4 ? "disabled" : "") : waiting("Waiting for " + who(host) + " to start.")}
   ${button("Leave room", "leave", "text")}`;
  } else if (phase === "final") {
    const winners = leaders.filter((m) => m.score === leaders[0].score);
    content = `<small>Final scores</small><h1>${winners.map((m) => escape(m.name)).join(" & ")} <em>${winners.length > 1 ? "tie" : "wins"}!</em></h1>${board()}${boss ? button("Play again", "start", "primary", alive < 4 ? "disabled" : "") + button("Return to lobby", "reset", "") : waiting()}`;
  } else if (!lineup.includes(me)) {
    content = `<h2>You’re watching.</h2>${board()}<p>Join the next round from the lobby.</p>`;
  } else if (phase === "predict") {
    content = talking
      ? `<h1>Keep your eyes <em>here.</em></h1><p>Your friends are making predictions. You’ll see the topic when you start the clock.</p>`
      : pick === undefined
        ? `<h2>${prompt}</h2><p>What will ${who(speaker)} say? Tap once to lock in your secret pick.</p>${grid("pick")}`
        : `<h2>You picked <em>${words[pick]}.</em></h2><p>Keep it quiet. If anyone else picked it, neither of you can steal it.</p>`;
    content += `<small>${count} of ${lineup.length - 1} picks locked</small>`;
  } else if (phase === "ready") {
    content = talking
      ? `<h1>Ready to <em>speak?</em></h1><p>Say three different things that fit the topic. You have eight seconds.</p>${button("Start the clock", "speak")}`
      : `<h2>Listen closely.</h2>${waiting(who(speaker) + " starts the clock." + (pick !== undefined ? " Your pick is " + words[pick] + "." : ""))}`;
  } else if (phase === "talk") {
    content = `<h1>${prompt}</h1><div id="clock"></div><div class="track"><div id="wire"></div></div><p>${talking ? "Say three out loud!" : "Listen to " + who(speaker) + "."}</p>`;
  } else if (phase === "judge") {
    if (boss && !changed && $("#judge")) return;
    content = boss
      ? `<h2 id="judge">${prompt}</h2><p>How many answers counted, including words off the list?</p><div class="nums">${[0, 1, 2, 3].map((i) => button(i, "num", "", `data-id="${i}" aria-pressed="${i === 3}"`)).join("")}</div><p>Mark only the listed words you heard.</p>${grid("heard")}${button("Reveal predictions", "score")}`
      : `<h1>Time’s <em>up.</em></h1>${waiting(who(host) + " is marking the answers. Help settle any close calls.")}`;
  } else if (phase === "reveal") {
    const hits = Object.keys(picks).filter((id) => result.delta[id] > 0);
    content = `<h2>${result.skipped ? "Turn skipped" : hits.length ? hits.length + " stolen!" : "No steals!"}</h2>
  <p>${who(speaker)} keeps ${result.delta[speaker]} of ${result.count} points.</p>
  <div>${[...new Set(Object.values(picks))]
    .map((w) => {
      const ids = lineup.filter((id) => picks[id] === w);
      return `<div class="row"><span><b>${words[w]}</b><br><span class="sub">${ids.map(who).join(", ")}</span></span><small>${!result.heard.includes(w) ? "Miss" : ids.length > 1 ? "Canceled" : "Steal +1"}</small></div>`;
    })
    .join(
      "",
    )}</div>${board()}${boss ? button(turn === lineup.length - 1 ? "Final scores" : "Next speaker", "next") : waiting()}`;
  }
  const tools =
    boss && !["lobby", "final"].includes(phase)
      ? `<details><summary>Host controls</summary><div class="actions">${phase === "predict" && count ? button("Close picks early", "close", "") : ""}${["predict", "ready"].includes(phase) ? button("Skip speaker", "skip", "") : ""}${button("End game", "end", "")}</div></details>`
      : "";
  main.innerHTML = `<section class="stage stack">${["final", "lobby"].includes(phase) ? "" : title}${content}${tools}</section>`;
  if (changed) {
    scrollTo(0, 0);
    main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: true });
  }
  tick();
}
function tick() {
  const clock = $("#clock");
  if (!clock) return;
  const ms = Math.min(8000, Math.max(0, state.ends - Date.now() - offset));
  clock.textContent = Math.ceil(ms / 1000) || "Time!";
  $("#wire").style.transform = `scaleX(${ms / 8000})`;
}
setInterval(tick, 60);
main.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const act = b.dataset.act,
    i = Number(b.dataset.id);
  if (act === "createForm" || act === "joinForm")
    return entry(act === "joinForm");
  if (act === "home") return location.replace("/");
  if (act === "invite") {
    try {
      await navigator.clipboard.writeText(location.href);
      say("Invite link copied");
    } catch {
      say("Share this page’s address or the room code.");
    }
    return;
  }
  if (act === "num") {
    document
      .querySelectorAll(".nums button")
      .forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
    return;
  }
  if (act === "heard") {
    b.setAttribute(
      "aria-pressed",
      String(b.getAttribute("aria-pressed") !== "true"),
    );
    return;
  }
  if (act === "remove" && !confirm("Remove this player from the lobby?"))
    return;
  if (act === "end" && !confirm("End this game and reset scores?")) return;
  if (act === "skip" && !confirm("Skip this speaker with no points?")) return;
  const fields =
    act === "pick"
      ? { word: i }
      : act === "remove"
        ? { seat: i }
        : act === "score"
          ? {
              count: Number($(".nums [aria-pressed=true]").dataset.id),
              heard: [
                ...document.querySelectorAll(".grid [aria-pressed=true]"),
              ].map((el) => Number(el.dataset.id)),
            }
          : {};
  while (busy) await new Promise((done) => setTimeout(done, 60));
  if (!b.isConnected) return;
  await send(act === "end" ? "reset" : act, fields);
});
if (code && localStorage.getItem(stored(code))) {
  key = localStorage.getItem(stored(code));
  send("sync");
} else if (code) entry(true);
else home();
