import { createTheme, THEME_MODES } from "./manaburn/src/theme.mjs";
import {
  look,
  code,
  emblem,
  pluck,
  palette,
  background,
  gameURL,
  editions,
} from "./print.js";
import {
  accountView,
  btn,
  cast,
  entry,
  esc,
  grouping,
  home,
  icon,
  judgeOffers,
  rules,
  table,
} from "./views.js";
import {
  createAccountStore,
  passkeysSupported,
  recentTopics,
  rememberHandle,
  rememberTopic,
} from "./account.js";
import { rehearsal } from "./practice.js";
import { cleanPick } from "./rules.js";
import { blurt, muted, unlock, cue, toggle } from "./sound.js";
import { poster, showTrailer } from "./trailer.js";

import {
  share,
  installation,
  recentSeat,
  savedSeat,
  rememberSeat,
  forgetSeat,
  screenAwake,
} from "./mobile.js";

const install = installation();
const awake = screenAwake();
if ("serviceWorker" in navigator) {
  window.addEventListener(
    "load",
    () => {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {
          // Private browsing or storage constraints can disable offline play.
        });
    },
    { once: true },
  );
}

const $ = (s) => document.querySelector(s);
const main = $("#main"),
  modal = $("dialog");
let initialCode = "",
  visit = 0;
const stored = (code) => "tripwire." + code;
const account = createAccountStore();
const theme = createTheme();
let key, state, practice, timer, messageTimer, frame, lastBeat, draft;
let skew = 0,
  signature = "",
  pending = false,
  rateBackoff = 0,
  syncing = Promise.resolve();

function say(text) {
  $("#message").textContent = text;
  clearTimeout(messageTimer);
  if (text) messageTimer = setTimeout(() => say(""), 3700);
}
function control(el, label, svg) {
  el.title = label;
  el.setAttribute("aria-label", label);
  el.innerHTML = icon(svg);
}
document.body.style.cssText = palette(look);
document.body.classList.add("edition");
const comic = look.art === "blurt";
document.body.classList.toggle("comic", comic);
$(".logo").innerHTML = emblem(look) + "<span>Tripwire</span>";
$(".logo").href = gameURL(look);
$("#scene").innerHTML = background(look);
if (comic && look.players === "blurt") {
  $(".gallery-link").href = gameURL(look, "cast");
  $(".gallery-link").textContent = "Meet the mouths";
} else if (new URLSearchParams(location.search).has("look"))
  $(".gallery-link").href = "/playground?look=" + code(look);
const inviteURL = (code) => location.origin + gameURL(look, "room=" + code);
function toolbar() {
  $('meta[name="theme-color"]').content =
    editions[look.color][theme.resolved][0];
  control(
    $("#sound"),
    muted ? "Turn sound on" : "Mute sound",
    muted ? "silent" : "sound",
  );
  const hint = $("#voice-hint");
  if (hint) hint.textContent = muted ? "Sound is off." : "Tap to hear them.";
  const mode = theme.preference;
  const toggleTheme = $("#theme");
  if (toggleTheme) {
    const next = THEME_MODES[(THEME_MODES.indexOf(mode) + 1) % 3];
    toggleTheme.innerHTML = icon(mode) + "Theme · " + mode;
    toggleTheme.title = "Switch to " + next;
    $("#audio-pref").innerHTML =
      icon(muted ? "silent" : "sound") + (muted ? "Sound off" : "Sound on");
  }
}
function inActiveTurn() {
  return Boolean(
    document.body.dataset.view === "table" &&
      state &&
      !practice &&
      !["lobby", "final"].includes(state.phase),
  );
}
function updateAccountNav() {
  const el = $("#account");
  if (!el) return;
  const { user, handle } = account.state;
  const label = user ? handle || "Account" : "Sign in";
  el.innerHTML = icon(user ? "userCheck" : "user") + `<span>${esc(label)}</span>`;
  el.classList.toggle("signed-in", Boolean(user));
  el.setAttribute(
    "aria-label",
    user ? `Account · ${handle || user.email || "Signed in"}` : "Account · Sign in",
  );
  el.title = user ? `Account (${handle || user.email || "Signed in"})` : "Account";
  el.hidden = inActiveTurn();
}
function bindAccountForms() {
  const emailForm = $("#email-signin");
  if (emailForm) {
    emailForm.onsubmit = (e) => {
      e.preventDefault();
      const email = String(new FormData(emailForm).get("email") || "").trim();
      const okUrl = gameURL(look, "account&signed-in");
      const errUrl = gameURL(look, "account&sign-in-failed");
      void runAccountAction(
        () => account.sendEmailLink(email, okUrl, errUrl),
        "",
      );
    };
  }
  const handleForm = $("#handle-form");
  if (handleForm) {
    handleForm.onsubmit = (e) => {
      e.preventDefault();
      const handle = String(new FormData(handleForm).get("handle") || "").trim();
      void runAccountAction(
        () => account.updateHandle(handle),
        "Display name saved.",
      );
    };
  }
}
let accountRoom;
function renderAccount(animate = false) {
  const activeInput =
    document.activeElement &&
    main.contains(document.activeElement) &&
    document.activeElement.tagName === "INPUT"
      ? {
          name: document.activeElement.name,
          value: document.activeElement.value,
          start: document.activeElement.selectionStart,
          end: document.activeElement.selectionEnd,
        }
      : null;
  accountRoom = recentSeat();
  const html = accountView(
    account.state,
    {
      recentRoom: accountRoom,
      offline,
      passkeysOk: passkeysSupported(),
    },
    look,
  );
  if (animate) go("account", html);
  else {
    document.body.dataset.view = "account";
    $("#play").hidden = false;
    $("#room").hidden = true;
    main.classList.remove("enter");
    main.innerHTML = html;
    connectivity();
    updateAccountNav();
  }
  bindAccountForms();
  if (activeInput) {
    const field = main.querySelector(`input[name="${activeInput.name}"]`);
    if (field && !field.value) field.value = activeInput.value;
    if (field) {
      field.focus({ preventScroll: true });
      try {
        field.setSelectionRange(activeInput.start, activeInput.end);
      } catch {}
    }
  }
}
// A new screen may resume the very same key. Retire the old poll and
// practice clock before rendering, even when the URL came from Back.
function detach() {
  visit++;
  modal.close();
  $(".theater")?.close();
  practice?.stop();
  clearTimeout(timer);
  cancelAnimationFrame(frame);
  practice = key = state = draft = undefined;
  signature = initialCode = "";
  skew = rateBackoff = 0;
  pending = polling = false;
  syncing = Promise.resolve();
  main.removeAttribute("aria-busy");
  $("#room").hidden = true;
  $(".gallery-link").hidden = false;
  $(".logo").href = gameURL(look);
  say("");
}
function openAccount() {
  detach();
  history.replaceState(null, "", gameURL(look, "account"));
  account.setFeedback({ notice: "", error: "" });
  renderAccount(true);
  if (!account.state.loaded) void account.load({ syncIfNeeded: true });
}
async function runAccountAction(task, successNotice = "") {
  if (account.state.busy) return;
  account.setFeedback({ notice: "", error: "" });
  account.setBusy(true);
  try {
    const result = await task();
    const message =
      typeof successNotice === "function"
        ? successNotice(result)
        : successNotice;
    if (message) account.setFeedback({ notice: message, error: "" });
  } catch (err) {
    account.setFeedback({
      notice: "",
      error: err?.message || "Something went wrong. Please try again.",
    });
  } finally {
    account.setBusy(false);
  }
}
$("#help").insertAdjacentHTML("afterbegin", icon("help"));
toolbar();
updateAccountNav();
account.subscribe(() => {
  updateAccountNav();
  if (document.body.dataset.view === "account") {
    renderAccount(false);
    return;
  }
  if (document.body.dataset.view === "entry") {
    const input = $("#entry input[name=nickname]");
    if (input && !input.value && account.state.handle) {
      input.value = account.state.handle;
    }
  }
  if (
    document.body.dataset.view === "table" &&
    state &&
    !practice &&
    state.phase === "final"
  ) {
    main.classList.remove("enter");
    main.innerHTML = table(state, draft, look, account.state);
  }
});
theme.subscribe(toolbar);
$("#settings").onclick = () => {
  const { user, handle } = account.state;
  const accountLabel = user
    ? `Account · ${esc(handle || "Signed in")}`
    : "Account · Sign in";
  const liveTurn = inActiveTurn();
  dialog(`<h2 id="dialog-title">Settings</h2>
    <p>${code(look).includes(".") ? "Custom mix" : editions[look.art].name}${state && !practice ? "" : ` · <a href="/playground?look=${code(look)}">Design playground</a>`}</p>
    ${liveTurn ? "" : btn("openAccount", icon(user ? "userCheck" : "user") + accountLabel, "outline")}
    <button id="theme" class="outline"></button>
    <button id="audio-pref" class="outline"></button>
    ${btn("shareGame", icon("share") + "Share Tripwire", "outline")}
    ${install.available ? btn("install", icon("install") + "Get the app", "outline") : ""}
    ${btn("dismiss", "Done")}`);
  toolbar();
  $("#theme").onclick = () => {
    theme.set(THEME_MODES[(THEME_MODES.indexOf(theme.preference) + 1) % 3]);
    cue("select");
  };
  $("#audio-pref").onclick = () => {
    toggle();
    toolbar();
  };
};
$("#sound").onclick = () => {
  toggle();
  toolbar();
  say(muted ? "Sound off" : "Sound on");
};
document.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  unlock();
  const b = e.target.closest("button:enabled, a, summary");
  if (b && b.id !== "sound") cue("press");
});
document.addEventListener("keydown", (e) => {
  unlock();
  if (
    !e.repeat &&
    ["Enter", " "].includes(e.key) &&
    e.target.closest("button:enabled, a, summary")
  )
    cue("press");
});
function dialog(content) {
  modal.innerHTML =
    btn("dismiss", icon("close"), "bare close", 'aria-label="Close"') + content;
  modal.showModal();
  modal.scrollTop = 0;
}
$("#help").onclick = () => dialog(rules);
$("#play").onclick = () =>
  dialog(`<h2 id="dialog-title">Play Tripwire</h2>
  <a class="primary" href="${gameURL(look, "create")}">Create room</a>
  <a class="outline" href="${gameURL(look, "join")}">Join room</a>
  <a class="bare" href="${gameURL(look, "practice")}">Try a practice round</a>`);
modal.onclick = (e) => {
  if (e.target !== modal) return;
  const b = modal.getBoundingClientRect();
  if (
    e.clientX < b.left ||
    e.clientX > b.right ||
    e.clientY < b.top ||
    e.clientY > b.bottom
  )
    modal.close();
};
function hostControls() {
  const { phase, people, lineup, turn } = state;
  const waiting = people.filter(
    (p) => lineup.includes(p.id) && p.id !== lineup[turn] && !p.locked,
  );
  const waitingOn = waiting
    .map((p) => esc(p.name) + (p.here ? "" : " (away)"))
    .join(", ");
  dialog(`<h2 id="dialog-title">Host controls</h2>
    ${phase === "predict" && waitingOn ? `<p>Waiting for ${waitingOn}</p>` : ""}
    ${phase === "predict" && people.some((p) => p.locked) ? btn("close", "Close picks early", "outline") : ""}
    ${["predict", "ready"].includes(phase) ? btn("skip", "Skip speaker", "outline") : ""}
    ${btn("end", "End game", "outline")}${btn("dismiss", "Keep playing")}`);
}
function updateWakeLock() {
  awake(!!state && !["final", "lobby"].includes(state.phase));
}
let offline = false,
  seatTimer;
function connectivity() {
  document.body.classList.toggle("offline", offline);
  const banner = $("#connection");
  banner.hidden = !offline || !!practice;
  if (!banner.hidden) {
    const home = document.body.dataset.view === "home";
    const waiting = state || (initialCode && key);
    banner.innerHTML = home
      ? "Offline · Practice is available"
      : (waiting
          ? "Offline · Waiting to reconnect"
          : "Offline · Rooms need a connection") +
        ` <a href="${gameURL(look, "practice")}">Practice</a>`;
  }
  clearTimeout(seatTimer);
  const resume = $(".resume");
  const onAccount = document.body.dataset.view === "account";
  if (!resume && !onAccount) return;
  const seat = savedSeat();
  const code = seat?.code;
  if (seat) seatTimer = setTimeout(connectivity, seat.until - Date.now());
  if (onAccount && code !== accountRoom) renderAccount();
  if (resume) {
    resume.hidden = !code || offline;
    if (code) {
      resume.href = gameURL(look, "room=" + code);
      resume.textContent = "Return to room " + code;
    } else {
      resume.removeAttribute("href");
      resume.textContent = "";
    }
  }
}
function reconnect() {
  connectivity();
  updateWakeLock();
  if (
    !document.hidden &&
    !practice &&
    (state || (key && initialCode && !$("#entry")))
  ) {
    clearTimeout(timer);
    sync();
  }
}
// WebKit may report "offline" with a working route to the game. Check our
// own origin before changing the home screen. Never block a real request.
let probe = 0;
async function checkSignal() {
  const attempt = ++probe;
  if (
    !practice &&
    (offline ||
      !navigator.onLine ||
      (["home", "entry"].includes(document.body.dataset.view) &&
        !key &&
        navigator.serviceWorker?.controller))
  ) {
    const connected = await fetch("/api/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    }).then(
      () => true,
      () => false,
    );
    if (attempt !== probe) return;
    offline = !connected;
  } else offline = false;
  reconnect();
}
window.addEventListener("online", checkSignal);
window.addEventListener("offline", checkSignal);
window.addEventListener("storage", connectivity);
window.addEventListener("pageshow", (e) => {
  if (e.persisted) checkSignal();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) updateWakeLock();
  else checkSignal();
});
window.addEventListener("pagehide", () => awake(false));

function go(view, html) {
  document.body.dataset.view = view;
  $("#play").hidden = view === "table";
  if (view === "table" && !practice) $(".logo").removeAttribute("href");
  main.classList.add("enter");
  main.innerHTML = html;
  connectivity();
  updateWakeLock();
  updateAccountNav();
  main.focus({ preventScroll: true });
}
function showEntry(join, code = "") {
  $("#room").hidden = true;
  go("entry", entry(join, code, account.state.handle));
  const form = $("#entry");
  const codeInput = form.elements.code;
  codeInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing && codeInput.validity.valid) {
      e.preventDefault();
      form.elements.nickname.focus();
    }
  });
  form.onsubmit = (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const c = String(data.get("code") || "")
      .trim()
      .toUpperCase();
    const name = String(data.get("nickname")).trim();
    if (!name) return say("Enter a name to play.");
    rememberHandle(name);
    if (!account.state.user) account.state.handle = name;
    try {
      key = (join && localStorage.getItem(stored(c))) || crypto.randomUUID();
    } catch {
      key = crypto.randomUUID();
    }
    act(join ? "join" : "create", { name, code: c, recent: recentTopics() });
  };
  if (!initialCode)
    form
      .querySelector(join && !code ? "[name=code]" : "[name=nickname]")
      .focus({ preventScroll: true });
}

function schedule() {
  if (practice || pending) return;
  clearTimeout(timer);
  // A throttled first restore has a key but no room projection yet.
  if (!state) {
    if (key && initialCode && !$("#entry"))
      timer = setTimeout(sync, rateBackoff || 2000);
    return;
  }
  const judgingExtra =
    state.phase === "judge" &&
    state.host === state.me &&
    (state.words?.length ?? 0) > 8;
  const base = offline
    ? 3500
    : ({
        talk: 900,
        ready: 650,
        predict: 950,
        judge: judgingExtra ? 850 : 1200,
        final: 1500,
      }[state.phase] ?? 1200);
  let delay = document.hidden ? Math.max(base, 3000) : base;
  if (rateBackoff > 0) delay = Math.max(delay, rateBackoff);
  const left = state.ends - Date.now() - skew;
  timer = setTimeout(
    sync,
    !offline && !rateBackoff && state.phase === "talk"
      ? Math.max(80, Math.min(delay, left + 24))
      : delay,
  );
}
let polling = false;
function sync() {
  if (pending || practice || polling) return;
  const current = visit;
  polling = true;
  syncing = send("sync").finally(() => {
    if (visit !== current) return;
    polling = false;
    schedule();
  });
}
async function act(type, fields = {}) {
  if (pending) return;
  if (practice) return practice.act(type, fields);
  const origin = [state?.phase, state?.turn, state?.cycle, state?.host].join();
  const current = visit;
  pending = true;
  clearTimeout(timer);
  main.setAttribute("aria-busy", "true");
  // Cover the choice before waiting for an in-flight poll or the server.
  if (type === "pick") coverPick("sending");
  try {
    await syncing;
    if (visit !== current) return;
    if (
      origin !== [state?.phase, state?.turn, state?.cycle, state?.host].join()
    )
      return;
    await send(type, fields);
  } finally {
    if (visit === current) finishAction(type);
  }
}
function finishAction(type) {
  pending = false;
  main.removeAttribute("aria-busy");
  if (
    type === "pick" &&
    state?.phase === "predict" &&
    state.pick === undefined &&
    draft.cover === "sending"
  )
    coverPick("unconfirmed");
  schedule();
}
function coverPick(status) {
  draft.cover = status;
  main.classList.remove("enter");
  main.innerHTML = table(state, draft, look, account.state);
  main.focus({ preventScroll: true });
}
async function send(type, fields = {}) {
  const current = visit;
  const code = state?.code || initialCode;
  let received;
  try {
    const start = Date.now();
    const res = await fetch("/api/table", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        key,
        type,
        code,
        phase: state?.phase,
        cycle: state?.cycle,
        turn: state?.turn,
        version: 2,
        ...fields,
      }),
      signal: AbortSignal.timeout(8500),
    });
    const { room, error } = await res.json().catch(() => ({}));
    // Opening Account detaches from the table even if a poll is in flight.
    if (current !== visit) return;
    if (offline) {
      offline = false;
      connectivity();
      say("");
    }
    if (res.status === 429) {
      const retryAfterSec = Number(res.headers.get("retry-after"));
      const retryAfterMs =
        Number.isFinite(retryAfterSec) && retryAfterSec > 0
          ? retryAfterSec * 1000
          : 0;
      const firstBackoff = rateBackoff === 0;
      const nextBase = Math.min(
        12000,
        Math.max(retryAfterMs, rateBackoff ? rateBackoff * 2 : 1500),
      );
      rateBackoff = nextBase + Math.floor(Math.random() * 500);
      if (type !== "sync" || firstBackoff)
        say(error || "Too many requests. Please wait.");
      return;
    }
    if (res.ok) rateBackoff = 0;
    if (error) {
      if (type === "sync" && res.status === 409) {
        key = undefined;
        cancelAnimationFrame(frame);
        try {
          localStorage.removeItem(stored(code));
          forgetSeat(code);
        } catch {}
        state = undefined;
        signature = "";
        modal.close();
        showEntry(true, code);
      }
      say(error);
      return;
    }
    if (type === "leave") {
      try {
        localStorage.removeItem(stored(code));
        forgetSeat(code);
      } catch {}
      navigate(gameURL(look), true);
      return;
    }
    if (!res.ok || !room) throw new Error("No table");
    skew = room.now - (start + Date.now()) / 2;
    if (!state) {
      history.replaceState(null, "", gameURL(look, "room=" + room.code));
      try {
        localStorage.setItem(stored(room.code), key);
        rememberSeat(room);
      } catch {
        say("Storage is unavailable. Keep this tab open to hold your seat.");
      }
    }
    received = room;
  } catch {
    if (current !== visit) return;
    if (state) {
      if (!offline) {
        offline = true;
        connectivity();
      }
    } else if (type === "sync") {
      say("Reconnecting to your room…");
    } else
      say(
        offline
          ? "Reconnect to play with friends."
          : "Couldn’t reach the table. Try again.",
      );
  }
  if (received) {
    accept(received);
    if (type === "pick") cue("lock");
  }
}

let qrCode, qrSVG;
async function qr(code) {
  if (qrCode !== code) {
    try {
      const { default: generate } = await import("./qr/qrcode.mjs");
      const image = generate(0, "M");
      image.addData(inviteURL(code));
      image.make();
      qrSVG = image.createSvgTag({ scalable: true });
      qrCode = code;
    } catch {
      return;
    }
  }
  if ($("#qr") && state?.code === code) $("#qr").innerHTML = qrSVG;
}
function accept(room) {
  const hash = JSON.stringify({ ...room, now: 0 });
  if (hash === signature) return;
  signature = hash;
  if (room.topicId !== undefined && room.topicId !== state?.topicId)
    rememberTopic(room.topicId);
  const changed =
    state?.phase !== room.phase ||
    state?.turn !== room.turn ||
    state?.cycle !== room.cycle;
  const newHost = state && room.host !== state.host;
  const justSealed = state?.pick === undefined && room.pick !== undefined;
  const newSuggestions =
    !changed &&
    room.phase === "judge" &&
    room.host === room.me &&
    JSON.stringify(room.suggestions ?? []) !==
      JSON.stringify(state?.suggestions ?? []);
  const rang = state?.phase === "talk" && lastBeat === 0;
  state = room;
  // A heartbeat must never pull a choice out from under someone's thumb.
  if (!changed && !newHost && !justSealed && room.lineup.includes(room.me)) {
    if (room.phase === "judge" && newSuggestions) {
      const offersEl = $(".offers");
      if (offersEl) {
        offersEl.innerHTML = judgeOffers(room, draft);
        if ($("#tally")) updateTally();
        return;
      }
    } else if (["talk", "judge", "ready", "reveal"].includes(room.phase)) {
      return;
    }
    if (room.phase === "predict" && $("[data-act=pick]")) {
      $(".sealed-count").textContent = room.people.filter(
        (p) => p.locked,
      ).length;
      return;
    }
  }
  if (changed || newHost) {
    if (changed) {
      draft = {
        pick: undefined,
        text: "",
        heard: new Set(),
        other: 0,
        groups: [],
        prior: new Set(),
      };
      lastBeat = undefined;
    }
    modal.close();
    say("");
  }
  if (newHost && room.host === room.me) say("You’re the new host.");
  const tag = $("#room");
  tag.hidden = false;
  tag.textContent = practice ? "Exit" : room.code;
  tag.setAttribute(
    "aria-label",
    practice ? "Exit practice" : "Room " + room.code + " · Share invite",
  );
  const previous = document.activeElement;
  const active = main.contains(previous) ? previous.dataset.act : undefined;
  const peek = !changed && $(".secret")?.open;
  const html = table(room, draft, look, account.state);
  if (changed || justSealed) go("table", html);
  else {
    main.classList.remove("enter");
    main.innerHTML = html;
    updateAccountNav();
    if (previous.id === "write-in" && $("#write-in")) {
      $("#write-in").focus({ preventScroll: true });
      $("#write-in").setSelectionRange(
        previous.selectionStart,
        previous.selectionEnd,
      );
    }
    if (peek && $(".secret")) $(".secret").open = true;
    if (active) {
      const selector =
        `[data-act="${active}"]` +
        (previous.dataset.id ? `[data-id="${previous.dataset.id}"]` : "");
      main.querySelector(selector)?.focus({ preventScroll: true });
    }
  }
  if (room.phase === "final" && !practice) {
    account.recordCompletedRoom(room);
  }
  if (room.phase === "lobby") qr(room.code);
  if ($("#tally")) updateTally();
  const speaking = room.lineup[room.turn] === room.me;
  if (changed) {
    if (room.phase === "ready" && speaking) cue("ready");
    if (room.phase === "talk" && speaking) cue("start");
    if (room.phase === "reveal") cue("reveal");
    if (room.phase === "final") cue("finish");
    if (room.phase === "judge" && !rang && speaking) cue("stop");
    if (room.phase === "predict") cue("wake");
  }
  cancelAnimationFrame(frame);
  if (room.phase === "talk" && room.lineup.includes(room.me)) tick();
}

function tick() {
  const { ends, seconds, script, lineup, turn, me } = state;
  const left = Math.min(
    seconds,
    Math.max(0, (ends - Date.now() - skew) / 1000),
  );
  const beat = Math.ceil(left);
  $("#sweep").style.strokeDashoffset = 1 - left / seconds;
  if (beat !== lastBeat) {
    $("#clock").textContent = beat || "Time!";
    $("#dial").classList.toggle("over", !beat);
    $("#dial").classList.toggle("urgent", beat <= 3);
    if (lineup[turn] === me && beat <= 3) cue(beat ? "tick" : "stop");
    if (script)
      $("#script").textContent =
        script.slice(0, Math.floor((seconds - left + 1) / 2)).join(" · ") ||
        "Listening…";
    lastBeat = beat;
  }
  if (left > 0) frame = requestAnimationFrame(tick);
}
function afterGrouping(ids) {
  return (
    draft.heard.size +
    draft.other +
    1 -
    ids.filter((i) => draft.heard.has(i)).length
  );
}
function redrawJudge(focus) {
  main.classList.remove("enter");
  main.innerHTML = table(state, draft);
  updateTally();
  const word = main.querySelector(
    '[data-act="heard"][data-id="' + focus + '"]',
  );
  word.focus({ preventScroll: true });
}
function groupWords(ids) {
  if (ids.length < 2 || afterGrouping(ids) > 3) return;
  for (const id of ids) {
    if (draft.heard.has(id) && !draft.groups.some((g) => g[0] === id))
      draft.prior.add(id);
  }
  const group = ids
    .flatMap((i) => draft.groups.find((g) => g[0] === i) ?? [i])
    .sort((a, b) => a - b);
  draft.groups = draft.groups.filter((g) => !ids.includes(g[0]));
  draft.groups.push(group);
  for (const id of ids) draft.heard.delete(id);
  draft.heard.add(group[0]);
  modal.close();
  redrawJudge(group[0]);
  cue("lock");
}
function chosenWords() {
  return [
    ...modal.querySelectorAll("[data-act=choose][aria-pressed=true]"),
  ].map((b) => Number(b.dataset.id));
}
function updateTally() {
  const count = draft.heard.size + draft.other;
  for (const b of main.querySelectorAll(".word")) {
    const marked = draft.heard.has(+b.dataset.id);
    b.setAttribute("aria-pressed", String(marked));
    b.disabled = !marked && count === 3;
  }
  for (const b of main.querySelectorAll("[data-act=suggest]")) {
    b.disabled = afterGrouping(state.suggestions[Number(b.dataset.id)]) > 3;
  }
  $("[data-act=less]").disabled = !draft.other;
  $("[data-act=more]").disabled = count === 3;
  $("#extra").textContent = draft.other;
  $("#tally").textContent =
    `${count} of 3 answers${state.seconds === 5 && count === 3 ? " · +1 speed bonus" : ""}`;
}

async function sendLink(action) {
  const room = action === "shareRoom" || action === "invite";
  const payload = {
    title: room ? "Join Tripwire · " + state.code : "Tripwire",
    url: room ? inviteURL(state.code) : location.origin + gameURL(look),
  };
  if (action === "shareScore") {
    const score = state.people.find((p) => p.id === state.me).score;
    payload.text = `I scored ${score} ${score === 1 ? "point" : "points"} in Tripwire!`;
  }
  const outcome = await share(payload, action === "invite");
  if (outcome === "copied") {
    say(
      payload.text
        ? "Score and link copied"
        : room
          ? "Room link copied"
          : "Game link copied",
    );
    cue("select");
  } else if (outcome === "manual") {
    dialog(`<h2 id="dialog-title">Copy ${payload.text ? "your score" : "the link"}</h2>
      <label class="manual">Touch and hold to copy<input readonly></label>
      ${btn("dismiss", "Done")}`);
    const input = $(".manual input");
    input.value = payload.text ? payload.text + " " + payload.url : payload.url;
    input.focus();
    input.select();
  }
}
$("#room").onclick = () =>
  practice ? navigate(gameURL(look)) : sendLink("shareRoom");

function installHelp(platform) {
  const directions = {
    ios: `<li>Open Tripwire in <b>Safari</b>. Tap ${icon("share")} <b>Share</b> in the toolbar or page menu.</li>
      <li>Choose <b>Add to Home Screen</b>.</li>
      <li>Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>.</li>`,
    android:
      "<li>Open Tripwire in <b>Chrome</b>.</li><li>Open the menu and choose <b>Add to Home screen</b> or <b>Install app</b>.</li><li>Tap <b>Install</b> or <b>Add</b>.</li>",
    desktop:
      "<li>Choose <b>Install Tripwire</b> from your browser’s address bar or menu if available.</li><li>On iPhone, open Tripwire in Safari and choose <b>Share → Add to Home Screen</b>.</li>",
  };
  dialog(`<img class="app-icon" src="/apple-touch-icon.png" width="68" height="68" alt="">
    <h2 id="dialog-title">Get Tripwire</h2>
    <ol class="rules steps">${directions[platform]}</ol>
    <p>Practice offline after your first visit. Connect to play with friends.</p>
    ${btn("dismiss", "Got it")}`);
}
const confirmText = {
  skip: ["Skip this speaker?", "Nobody scores this turn.", "Skip turn"],
  close: [
    "Close picks early?",
    "Anyone still choosing will miss this turn.",
    "Close picks",
  ],
  end: [
    "End this game?",
    "Clear scores and take everyone back to the lobby.",
    "End game",
  ],
  leave: ["Leave the room?", "You’ll give up your seat.", "Leave room"],
  zero: [
    "No answers?",
    "Reveal the picks with no points this turn.",
    "Reveal for zero",
  ],
  openAccount: [
    "Leave this turn for Account?",
    "You’ll step away from the live turn while it’s running.",
    "Open Account",
  ],
};
main.addEventListener("input", (e) => {
  if (e.target.id !== "write-in") return;
  draft.text = e.target.value;
  draft.pick = cleanPick(draft.text) || undefined;
  main
    .querySelectorAll(".word")
    .forEach((el) => el.setAttribute("aria-pressed", "false"));
  e.target.closest("label").classList.toggle("chosen", !!draft.pick);
  $("#pick-error").hidden = !draft.text.trim() || !!draft.pick;
  $("[data-act=pick]").disabled = !draft.pick;
});
main.addEventListener("keydown", (e) => {
  if (
    e.target.id === "write-in" &&
    e.key === "Enter" &&
    !e.isComposing &&
    !e.repeat
  ) {
    e.preventDefault();
    $("[data-act=pick]").click();
  }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b || b.disabled) return;
  const action = b.dataset.act,
    i = Number(b.dataset.id);
  if (action === "dismiss") {
    modal.close();
    return;
  }
  if (action === "voice" || (action === "pluck" && comic)) {
    blurt(action === "voice" ? i : 0);
    const part = b.querySelector(".wobble") || b.querySelector(".avatar");
    if (part && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      part.getAnimations().forEach((a) => a.cancel());
      part.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.12,.8) rotate(-4deg)", offset: 0.16 },
          { transform: "scale(.97,1.19) rotate(5deg)", offset: 0.38 },
          { transform: "scale(1.07,.95) rotate(-2deg)", offset: 0.66 },
          { transform: "scale(1)" },
        ],
        { duration: 400, easing: "ease-out" },
      );
    }
    return;
  }
  if (action === "pluck") {
    pluck(b);
    cue("pluck");
    return;
  }
  if (action === "home") return navigate(gameURL(look), true);
  if (action === "openAccount") {
    if (!b.dataset.confirm && inActiveTurn()) {
      const [question, body, label] = confirmText.openAccount;
      dialog(
        `<h2 id="dialog-title">${question}</h2><p>${body}</p>${btn("openAccount", label, "primary", 'data-confirm="true"')}${btn("dismiss", "Keep playing", "bare")}`,
      );
      return;
    }
    return openAccount();
  }
  if (action === "resetEmail") {
    account.setFeedback({ notice: "", error: "", mailedTo: "" });
    return;
  }
  if (action === "passkeyCreate") {
    return void runAccountAction(
      () => account.registerPasskey({ createSession: true }),
      (r) =>
        r?.adoptedHandle || r?.addedGames
          ? "Account created! Your player name and recent games are saved."
          : "Account created with your passkey.",
    );
  }
  if (action === "passkeySignIn") {
    return void runAccountAction(
      () => account.signInWithPasskey(),
      (r) =>
        r?.addedGames
          ? "Signed in! Your recent games have been merged into your account."
          : "Signed in with your passkey.",
    );
  }
  if (action === "addPasskey") {
    return void runAccountAction(
      () => account.registerPasskey({ createSession: false }),
      "Passkey added to this device.",
    );
  }
  if (action === "removePasskey") {
    const id = b.dataset.keyId;
    if (!id) return;
    return void runAccountAction(
      () => account.removePasskey(id),
      "Passkey removed.",
    );
  }
  if (action === "signOut") {
    return void runAccountAction(
      () => account.signOut(),
      "Signed out. You can keep playing as a guest anytime.",
    );
  }
  if (action === "createForm" || action === "joinForm") {
    cue("wake");
    return navigate(gameURL(look, action === "joinForm" ? "join" : "create"));
  }
  if (["invite", "shareRoom", "shareScore", "shareGame"].includes(action)) {
    if (modal.open) modal.close();
    return sendLink(action);
  }
  if (action === "install") {
    if (modal.open) modal.close();
    return install.request(installHelp);
  }
  if (action === "controls") return hostControls();
  if (pending) return;
  if (action === "group") return dialog(grouping(state, draft));
  if (action === "choose") {
    const enabled = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(enabled));
    const ids = chosenWords(),
      count = afterGrouping(ids);
    $("#effect").textContent =
      ids.length < 2
        ? "Select at least two."
        : count > 3
          ? "Unmark an answer first."
          : `${ids.length} selections → 1 answer · ${count} of 3 total`;
    $("[data-act=combine]").disabled = ids.length < 2 || count > 3;
    cue(enabled ? "select" : "lift");
    return;
  }
  if (action === "combine") return groupWords(chosenWords());
  if (action === "suggest") return groupWords(state.suggestions[i]);
  if (action === "split") {
    const group = draft.groups.find((g) => g[0] === i);
    draft.groups = draft.groups.filter((g) => g[0] !== i);
    const marked = draft.heard.delete(i);
    for (const id of group) {
      if (
        draft.prior.delete(id) &&
        marked &&
        draft.heard.size + draft.other < 3
      )
        draft.heard.add(id);
    }
    redrawJudge(i);
    cue("lift");
    return;
  }
  if (action === "reviewPick") return coverPick(null);
  if (action === "select") {
    draft.pick = i;
    draft.text = "";
    $("#write-in").value = "";
    $("#pick-error").hidden = true;
    $("#write-in").closest("label").classList.remove("chosen");
    main
      .querySelectorAll(".word")
      .forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
    $("[data-act=pick]").disabled = false;
    cue("select");
    return;
  }
  if (["heard", "less", "more"].includes(action)) {
    const remove =
      action === "less" || (action === "heard" && draft.heard.has(i));
    if (action === "heard") remove ? draft.heard.delete(i) : draft.heard.add(i);
    else draft.other += remove ? -1 : 1;
    updateTally();
    cue(remove ? "lift" : "select");
    return;
  }
  const count = draft?.heard.size + draft?.other;
  const check = action === "score" && !count ? "zero" : action;
  if (!b.dataset.confirm && (confirmText[check] || check === "remove")) {
    const [question, body, label] = confirmText[check] ?? [
      `Remove ${esc(state.people.find((p) => p.id === i).name)}?`,
      "They can rejoin from the lobby.",
      "Remove",
    ];
    dialog(
      `<h2 id="dialog-title">${question}</h2><p>${body}</p>${btn(action, label, "primary", `data-confirm="true" data-id="${i}"`)}${btn("dismiss", "Cancel", "bare")}`,
    );
    return;
  }
  modal.close();
  if (action === "pick") {
    if (practice) cue("lock");
    return act("pick", { word: draft.pick });
  }
  if (action === "score")
    return act("score", {
      count,
      heard: [...draft.heard],
      groups: draft.groups,
    });
  if (action === "remove") return act("remove", { seat: i });
  if (action === "rush") return act("speak", { rush: true });
  act(action === "end" ? "reset" : action);
});

// Keep real links for sharing, modified clicks and opening a second tab.
// Only handle this edition's game screens. Legal pages and the playground
// remain independent documents.
document.addEventListener("click", (event) => {
  const link = event.target.closest("a[href]");
  if (
    !link || link.target || link.hasAttribute("download") ||
    event.defaultPrevented || event.button || event.altKey || event.ctrlKey ||
    event.metaKey || event.shiftKey
  ) return;
  const url = new URL(link.href);
  if (
    url.origin !== location.origin || url.pathname !== "/" || url.hash ||
    (url.searchParams.get("look") || "blurt") !== code(look)
  ) return;
  event.preventDefault();
  navigate(url);
});
function navigate(url, replace = false) {
  if (replace) history.replaceState(null, "", url);
  else history.pushState(null, "", url);
  showPage();
}
window.addEventListener("popstate", showPage);
const accountReady = account.load({ syncIfNeeded: true });
function showPage() {
  detach();
  const params = new URLSearchParams(location.search);
  initialCode = params.get("room")?.trim().toUpperCase() || "";
  const arrivedSignedIn = params.has("signed-in");
  const arrivedSignInFailed = params.has("sign-in-failed") || params.has("error");
  const wantsAccount =
    params.has("account") || arrivedSignedIn || arrivedSignInFailed;
  if (arrivedSignedIn || arrivedSignInFailed) {
    history.replaceState(null, "", gameURL(look, "account"));
  }
  try {
    if (initialCode) key = localStorage.getItem(stored(initialCode));
  } catch {}
  if (key) {
    go("entry", '<p role="status">Finding your seat…</p>');
    sync();
  } else if (initialCode) showEntry(true, initialCode);
  else if (wantsAccount) {
    renderAccount(true);
    if (arrivedSignInFailed) {
      account.setFeedback({
        error:
          "That sign-in link has expired or was already used. Ask for a fresh link below.",
      });
    } else if (arrivedSignedIn) {
      accountReady.then((synced) => {
        if (account.state.user) {
          account.setFeedback({
            notice:
              synced?.adoptedHandle || synced?.addedGames
                ? "You’re signed in! Your player name and recent games are saved to your account."
                : "You’re signed in!",
          });
        } else {
          account.setFeedback({
            error:
              "That sign-in link has expired or was already used. Ask for a fresh link below.",
          });
        }
      });
    }
  } else if (params.has("cast") && comic && look.players === "blurt") {
    go("cast", cast(muted));
    $(".gallery-link").hidden = true;
  } else if (params.has("practice")) {
    practice = rehearsal(accept);
    practice.begin();
  } else if (params.has("create") || params.has("join"))
    showEntry(params.has("join"));
  else if (code(look) === "blurt") {
    go("home", home(poster()));
    const watch = $(".marquee");
    watch.onclick = () => showTrailer(watch, true);
    if (params.has("trailer") && !recentSeat()) showTrailer(watch, false);
  } else go("home", home());
}
showPage();
if (!navigator.onLine || navigator.serviceWorker?.controller) checkSignal();
