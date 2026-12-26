import { names as voices } from "./editions/mouths.js";
import { look, seat, cover, locks, wordmark, gameURL, dial } from "./print.js";
import { awards, combine, maxPick } from "./rules.js";

const paths = {
  share: '<path d="M12 15V2m-5 5 5-5 5 5M7 10H4v12h16V10h-3"/>',
  install:
    '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8m-4-4v8"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8c-1 .45-1 1-1 2M12 17v.1"/>',
  sound: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12"/>',
  silent: '<path d="M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5"/>',
  system:
    '<circle cx="12" cy="12" r="8.5"/><path fill="currentColor" d="M12 3.5a8.5 8.5 0 0 1 0 17Z"/>',
  light:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m-14 0 1.5-1.5m11-11L19 5"/>',
  dark: '<path d="M20 14A9 9 0 0 1 10 4a8.5 8.5 0 1 0 10 10Z"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l2-2"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/>',
  practice: '<path d="M5 6a9 9 0 1 1-1.5 9M5 2v5h5"/><path d="M12 10v3l3 2"/>',
  group:
    '<circle cx="9" cy="8" r="3.3"/><path d="M2 19q1-6 7-6t7 6M16 5a3 3 0 0 1 0 6m1 2q4 1 5 6"/>',
  phone:
    '<rect x="6" y="2.5" width="12" height="19" rx="2"/><path d="M11 18.5h2"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V3H4v13h1"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  pencil: '<path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5Zm10-10 4 4"/>',
  crown: '<path d="M3 6l5 5 4-7 4 7 5-5-2 11H5zm3 14h12"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
  userCheck: '<circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 12-4.8M15 17l2 2 4-4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3M19 4l2 2"/>',
  back: '<path d="M15 6 9 12l6 6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};
export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${paths[name]}</svg>`;
export const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const btn = (act, label, cls = "primary", attrs = "") =>
  `<button type="button" class="${cls}" data-act="${act}" ${attrs}>${label}</button>`;
const ink = (n, word = "point") => `${n} ${word}${n === 1 ? "" : "s"}`;

export const home = (poster) => `<div class="cover">
  <div class="pitch">
    <div class="facts"><span>${icon("group")}4–8 players</span><span>${icon("phone")}One phone each</span></div>
    <h1 aria-label="Tripwire">${wordmark(look)}</h1>
    <p>Say three things in <em>eight seconds.</em><br>Your friends lock in their guesses first.<br>A lone correct guess steals a point.</p>
    <a class="resume outline" hidden></a>
    <div class="actions">${btn("createForm", "Create room")}${btn("joinForm", "Join room", "outline")}</div>
    <a class="practice bare" href="${gameURL(look, "practice")}">${icon("practice")}Try a practice round</a>
  </div>
  ${poster ?? cover(look)}
  </div>`;

export const cast = (muted = false) => `<section class="troupe">
  <h1>Meet the <em>mouths!</em></h1>
  <p>One for each seat. <span id="voice-hint">${muted ? "Sound is off." : "Tap to hear them."}</span></p>
  <div class="lineup">${voices.map((label, i) => btn("voice", seat(look, i) + `<span>${label}</span>`, "solo", `data-id="${i}" aria-label="Seat ${i + 1} · ${label}"`)).join("")}</div>
  <a class="primary" href="${gameURL(look)}">Play Tripwire</a>
  </section>`;

export const entry = (join, code, savedHandle = "") => `<form id="entry" class="stage">
  <div class="eyebrow">${join ? "Join a room" : "Create a room"}</div>
  <h1>${join ? "Take a seat" : "Who’s hosting?"}</h1>
  ${join ? `<label>Room code<input required name="code" autocorrect="off" enterkeyhint="next" minlength="4" maxlength="4" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="ABCD" value="${esc(code.slice(0, 4))}"></label>` : "<p>Invite 3–7 friends once you have a code.</p>"}
  <label>Your name<input required name="nickname" enterkeyhint="go" maxlength="24" autocomplete="nickname" placeholder="Name or nickname" value="${esc(savedHandle)}"></label>
  <button class="primary">${join ? "Join room" : "Create room"}</button>${btn("home", "Back", "bare")}
</form>`;

export const rules = `<h2 id="dialog-title">How to play</h2>
  <p>Gather 4–8 people with a phone each. Everyone speaks once. Most points wins. Ties share the win.</p>
  <ol class="rules">
    <li><b>Predict in secret</b><p>Everyone except the speaker sees the topic. Tap a suggestion or write your own answer. Lock in one prediction and keep it quiet.</p></li>
    <li><b>Say three things</b><p>Start the clock to see your topic. Say three different answers in eight seconds. Any answer that fits counts. For a challenge, take five seconds and get a bonus point if you name all three.</p></li>
    <li><b>Steal a point</b><p>The host marks what the table heard. Each answer is worth one point to the speaker unless exactly one friend predicted it. That friend steals it. Matching picks cancel each other out.</p></li>
  </ol>
  <p class="example">The host can count “shoes” and “sneakers” as one answer. If Kit picked one and Pip picked the other, they cancel and the speaker scores.</p>
  <p class="note">The game can use Cloudflare AI to suggest matches from the topic and words alone. The host decides.</p>
  ${btn("dismiss", "Got it")}<a class="credit" href="https://parlor.mistystep.io">Powered by Parlor</a>`;

function lobby({ code, people, host, me }, name, style) {
  const alive = people.filter((p) => p.here).length;
  return `<div class="invite"><div><div class="eyebrow">Room code</div>
    <h1>${code}</h1></div>
    <div id="qr" role="img" aria-label="Scan to join this room"></div></div>
    <div class="invite-actions">${btn("shareRoom", icon("share") + "Share invite", "primary")}${btn("invite", icon("copy") + "Copy link", "outline")}</div>
    <p>Scan the QR or enter <strong>${code}</strong> at <strong>${esc(location.host)}</strong>.</p>
    <div class="roster"><div class="line"><b>At the table</b><span>${alive} of 8 here</span></div>
    ${people
      .map(
        (
          p,
        ) => `<div class="line">${seat(style, p.id)}<span class="grow">${name(p.id)}${p.id === me ? " (you)" : ""}</span>
    ${p.id === host ? "<small>Host</small>" : ""}${p.here ? "" : "<small>Away</small>"}
    ${host === me && p.id !== me ? btn("remove", icon("close"), "bare", `data-id="${p.id}" aria-label="Remove ${esc(p.name)}"`) : ""}</div>`,
      )
      .join("")}</div>
    ${host === me ? btn("start", alive >= 4 ? "Start game" : `Waiting for ${alive < 3 ? 4 - alive + " more players" : "1 more player"}`, "primary", alive < 4 ? "disabled" : "") : `<p>${name(host)} will start the game.</p>`}
    ${btn("leave", "Leave room", "bare")}`;
}

function board(s, leaders, name, style) {
  return `<div class="scores"><div class="line"><b>Standings</b>${s.phase === "reveal" ? "<small>Turn</small>" : ""}<small>Total</small></div>
    ${leaders
      .map(
        (
          p,
        ) => `<div class="line">${seat(style, p.id)}<span class="grow">${name(p.id)}${!s.practice && s.me === p.id ? " (you)" : ""}</span>
    ${s.phase === "reveal" ? `<span class="delta">+${s.result.delta[p.id]}</span>` : ""}<b class="total">${p.score}</b></div>`,
      )
      .join("")}</div>`;
}

function grid(words, act, draft) {
  const groups = draft.groups ?? [];
  const labels = combine({ words, picks: {} }, groups).words;
  const compact =
    act === "heard" && !groups.length && labels.every((w) => w.length <= 8);
  return `<div class="grid${compact ? " compact" : ""}">${labels
    .map((word, i) => {
      const group = groups.find((g) => g.includes(i));
      if (group && i !== group[0]) return "";
      const pressed =
        act === "select"
          ? draft.pick === i
          : act === "choose"
            ? false
            : draft.heard.has(i);
      const tile = btn(
        act,
        `<span dir="auto">${esc(word)}</span>${icon("check")}`,
        "word",
        `data-id="${i}" aria-pressed="${pressed}"`,
      );
      if (!group || act !== "heard") return tile;
      return `<div class="joined">${tile}${btn("split", "Split", "bare", `data-id="${i}" aria-label="Split ${esc(word)}"`)}</div>`;
    })
    .join("")}</div>`;
}

export function grouping(s, draft) {
  return `<h2 id="dialog-title">Same answer?</h2>
    <p>Choose two or more wordings for one answer you heard. Their predictions will count together.</p>
    ${grid(s.words, "choose", draft)}
    <div class="group-footer"><p id="effect" aria-live="polite">Select at least two.</p>
    ${btn("combine", "Count as one", "primary", "disabled")}
    ${btn("dismiss", "Cancel", "bare")}</div>`;
}

export function judgeOffers(s, draft = {}) {
  const groups = draft.groups ?? [];
  const folded = groups.flat();
  return (s.suggestions ?? [])
    .map(([a, b], i) =>
      folded.includes(a) || folded.includes(b)
        ? ""
        : `<div class="offer"><div><strong>Same answer?</strong>
      <div><bdi>${esc(s.words[a])}</bdi> + <bdi>${esc(s.words[b])}</bdi></div></div>
      ${btn("suggest", "Count as one", "outline", `data-id="${i}" aria-label="Count as one, ${esc(s.words[a])} and ${esc(s.words[b])}"`)}
    </div>`,
    )
    .filter(Boolean)
    .slice(0, 2)
    .join("");
}

function judge(s, draft) {
  const count = draft.heard.size + draft.other;
  const offers = judgeOffers(s, draft);
  return `<h1>What counted?</h1><p class="topic">${esc(s.prompt)}</p>
    <p>Tap what you heard. Add any others below.</p>
    <div class="offers" aria-live="polite">${offers}</div>
    ${grid(s.words, "heard", draft)}
    ${btn("group", icon("link") + "Group words", "bare group-link")}
    <div class="counter"><label for="extra">Off-list answers</label>${btn("less", icon("minus"), "outline", 'aria-label="Remove off-list answer"')}
      <output id="extra">${draft.other}</output>${btn("more", icon("plus"), "outline", 'aria-label="Add off-list answer"')}</div>
    <div class="verdict"><p id="tally" aria-live="polite">${count} of 3 answers</p>
    ${btn("score", "Reveal predictions")}</div>
    <p class="note">Plurals count. Settle close calls together.</p>`;
}

function result(s, speaker, name) {
  const self = s.me === speaker;
  const { count, delta, bonus = 0, skipped } = s.result;
  const kept = delta[speaker] - bonus;
  const verb = self ? "You keep" : name(speaker) + " keeps";
  const who = self ? "You" : name(speaker);
  const headline = skipped
    ? "<h1>Turn skipped</h1><p>No points awarded.</p>"
    : `<h1>${verb} <em>${kept} of ${count}</em></h1>
      <p>${esc(s.prompt)}${bonus ? " · +1 for speed" : ""}</p>`;
  return `${headline}
    <div class="awards">${awards(s)
      .map(({ word, ids, kind, points }, i) => {
        const label =
          kind === "other"
            ? ink(points, "off-list answer")
            : kind === "bonus"
              ? "Five-second bonus"
              : esc(s.words[word]);
        const reason =
          kind === "bonus"
            ? "All three in time"
            : kind === "other"
              ? "Outside the list"
              : kind === "safe"
                ? "No one picked it"
                : kind === "split"
                  ? "Picks cancel"
                  : kind === "miss"
                    ? skipped
                      ? "Skipped"
                      : "Not said"
                    : "Stolen";
        return `<div class="line award ${kind}" style="--n:${i}"><div class="grow"><b>${label}</b>${s.result.groups?.some((g) => g[0] === word) ? "<span>Counted as one</span>" : ""}${ids?.length ? `<span>${ids.map(name).join(" & ")}</span>` : ""}</div>
        <div>${points ? `<b>${kind === "steal" ? name(ids[0]) : who} +${points}</b>` : ""}<span>${reason}</span></div></div>`;
      })
      .join("")}</div>`;
}

export function table(s, draft, style = look, account = null) {
  const lockLine = (people) => locks(people, style);
  const {
    phase,
    me,
    host,
    turn,
    lineup,
    people,
    pick,
    words,
    prompt,
    practice,
  } = s;
  const name = (id) =>
    `<bdi>${esc(people.find((p) => p.id === id)?.name)}</bdi>`;
  const boss = me === host,
    speaker = lineup[turn],
    mine = speaker === me;
  const players = lineup.map((id) => people.find((p) => p.id === id));
  const leaders = [...players].sort((a, b) => b.score - a.score);
  const listeners = players.filter((p) => p.id !== speaker);
  const locked = listeners.filter((p) => p.locked).length;
  const done = phase === "final";
  const last = turn === (practice ? 1 : lineup.length - 1);
  const wait = (text) => `<p class="wait">${text}</p>`;
  const turnLabel = `Turn ${turn + 1} of ${practice ? 2 : lineup.length}`;
  const past = ["judge", "reveal"].includes(phase);
  const role = mine
    ? past
      ? "You spoke"
      : "You speak"
    : name(speaker) + (past ? " spoke" : " speaks");
  const status = `<div class="eyebrow">${style.players === "blurt" && speaker !== undefined ? seat(style, speaker) : ""}${turnLabel} <i></i> <span>${role}</span></div>`;
  const seats = `<p class="seals" aria-live="polite">${icon("lock")} <span><span class="sealed-count">${locked}</span> of ${listeners.length} locked in</span></p>`;
  const myWord =
    words && pick !== undefined
      ? words[pick]
      : typeof s.pickWord === "string"
        ? s.pickWord
        : undefined;
  const secret =
    myWord === undefined
      ? ""
      : `<details class="secret"><summary><span>Check my pick</span><span>Hide my pick</span></summary><strong dir="auto">${esc(myWord)}</strong></details>`;
  const speed =
    s.seconds === 5 ? "Five seconds · +1 for all three" : "Eight seconds";
  const controls =
    !practice && boss && !["final", "lobby", "talk"].includes(phase)
      ? btn("controls", "Host controls", "bare host")
      : "";
  const stage = (content) =>
    `<section class="stage ${phase}">${practice ? `<div class="practice-tag">Practice · Simulated friends</div>` : ""}${content}${controls}</section>`;
  const title = `<h1>${esc(prompt)}</h1>`;

  if (phase === "lobby") return stage(lobby(s, name, style));
  if (done) {
    const winners = leaders.filter((p) => p.score === leaders[0].score);
    const tie = winners.length > 1;
    const allTied = winners.length === players.length;
    const headline = practice
      ? "Practice complete"
      : (allTied ? "Everyone" : winners.map((p) => name(p.id)).join(" & ")) +
        (tie
          ? allTied
            ? " <em>ties!</em>"
            : " <em>tie!</em>"
          : " <em>wins!</em>");
    const canPlay = people.filter((p) => p.here).length >= 4;
    return stage(`${lockLine(winners.map((p) => ({ ...p, locked: true })))}<div class="eyebrow">${practice ? "Both sides played" : "Final scores"}</div>
      <h1>${headline}</h1>${board(s, leaders, name, style)}
      ${
        practice
          ? btn("createForm", "Create a real room") +
            btn("start", "Practice again", "outline")
          : boss
            ? btn("start", "Play again", "primary", canPlay ? "" : "disabled") +
              (!canPlay ? "<p>Four connected players needed.</p>" : "") +
              btn("reset", "Return to lobby", "outline")
            : wait(`${name(host)} can deal again or reopen the lobby.`)
      }
      ${!practice && players.some((p) => p.id === me) ? btn("shareScore", icon("share") + "Share my score", "bare") : ""}
      ${
        !practice && players.some((p) => p.id === me) && account?.signIn?.on
          ? account.user
            ? `<p class="saved-note">Saved to your account · ${btn("openAccount", "View history", "bare")}</p>`
            : `<div class="upgrade-card"><div><strong>Save your games &amp; handle</strong><p>Carry your name and history across devices.</p></div>${btn("openAccount", "Save my games", "outline")}</div>`
          : ""
      }`);
  }
  if (!lineup.includes(me) && phase !== "reveal")
    return stage(
      `<h1>You’re watching</h1><p>${name(speaker)} is up. Join the next game from the lobby.</p>${board({ ...s, phase: "watch" }, leaders, name, style)}`,
    );
  if (phase === "predict") {
    if (mine)
      return stage(`${status}${lockLine(listeners)}<h1>You’re <em>${turn === 0 ? "up first." : "up next."}</em></h1>
      <p>${practice ? "Three simulated friends are" : "Your friends are"} predicting your answers. You’ll see the topic when you start the clock.</p>${seats}`);
    if (pick !== undefined)
      return stage(`${status}${lockLine(listeners)}<h1>Pick <em>sealed.</em></h1>
      <p>Keep your pick quiet. Wait for ${name(speaker)} to start.</p>${seats}${secret}`);
    if (draft.cover) {
      const message =
        draft.cover === "sending"
          ? '<h1 role="status">Sealing your pick…</h1>'
          : `<h1>Pick unconfirmed</h1><p>Your draft is still private.</p>${btn("reviewPick", "Review pick")}`;
      return stage(`${status}${lockLine(listeners)}${message}${seats}`);
    }
    return stage(`${status}${title}
      <p>What will ${name(speaker)} say? Pick in secret.</p>
      ${grid(words, "select", draft)}
      ${
        s.preview
          ? ""
          : `<label class="write-in ${typeof draft.pick === "string" ? "chosen" : ""}">
        ${icon("pencil")}<input id="write-in" type="text" aria-label="Write your own prediction" aria-describedby="pick-error" placeholder="Or write your own…" maxlength="${maxPick}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" value="${esc(draft.text ?? "")}">${icon("check")}</label>
        <p class="note" id="pick-error" role="status" hidden>Use a word or phrase with letters or numbers, up to ${maxPick} characters.</p>`
      }
      ${btn("pick", icon("lock") + "Lock in pick", "primary", draft.pick === undefined ? "disabled" : "")}
      <p class="note">Predict it alone to steal a point. Matching picks cancel.</p>${seats}`);
  }
  if (phase === "ready")
    return stage(`${status}${lockLine(listeners)}
    ${
      mine
        ? `<h1>Say <em>three</em> things</h1><p>Start to see your topic. Say three different answers out loud. Surprise your friends to keep your points.</p>
      ${btn("speak", "Start · 8 seconds")}
      ${s.allowRush ? btn("rush", "Risk it · 5 seconds", "outline") + '<p class="note">In 5 seconds, get all three for a bonus point.</p>' : ""}`
        : `<h1>Listen <em>closely.</em></h1>${wait(`${name(speaker)} starts the clock. ${pick === undefined ? "Picks closed before you locked in." : "Your pick is sealed."}`)}${secret}`
    }`);
  if (phase === "talk")
    return stage(`${status}${title}${dial(s.seconds, style)}
    ${s.script ? '<p id="script" aria-live="polite"></p>' : `<p>${mine ? "Say three out loud!" : "Listen for three answers."}</p>`}
    <p class="note">${speed}</p>${mine ? "" : secret}`);
  if (phase === "judge") {
    if (boss && !s.script) return stage(`${status}${judge(s, draft)}`);
    return stage(`${status}<h1>Time’s <em>up.</em></h1>
      ${s.script ? `<p>Wren said ${s.script.join(", ")}.</p>` : `<h2>${esc(prompt)}</h2>`}
      ${wait(s.script ? "Marking Wren’s answers…" : `${name(host)} is marking the answers. Help settle close calls.`)}`);
  }
  const next = last
    ? "Final scores"
    : `Next speaker · ${name(lineup[turn + 1])}`;
  return stage(`${status}${result(s, speaker, name)}
    ${boss ? btn("next", next) : wait(last ? `${name(host)} will show the final scores.` : `Up next, ${name(lineup[turn + 1])}. ${name(host)} passes the turn.`)}
    ${board(s, leaders, name, style)}`);
}

function formatDate(ts) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year:
        new Date(ts).getFullYear() === new Date().getFullYear()
          ? undefined
          : "numeric",
    });
  } catch {
    return "";
  }
}

function gameHistoryList(games, style) {
  return `<div class="history-list">${games
    .map((g) => {
      const place = g.won
        ? g.tied
          ? "Tied for 1st"
          : "Won!"
        : `#${g.rank} of ${g.players.length}`;
      const when = formatDate(g.finishedAt);
      return `<details class="history-item">
        <summary>
          ${seat(style, g.seat)}
          <div class="history-main">
            <div class="history-title">
              <span class="${g.won ? "win-tag" : ""}">${place}</span>
              <span>as <bdi>${esc(g.handle)}</bdi></span>
            </div>
            <div class="history-sub">Room ${esc(g.code)}${when ? ` · ${esc(when)}` : ""} · ${g.players.length} players</div>
          </div>
          <div class="history-score">${g.score}<small>${g.score === 1 ? "pt" : "pts"}</small></div>
        </summary>
        <div class="history-standings">
          ${g.players
            .map(
              (p) =>
                `<div class="line">${seat(style, p.seat)}<span class="grow"><bdi>${esc(p.name)}</bdi>${p.seat === g.seat ? " (you)" : ""}</span><b class="total">${p.score}</b></div>`,
            )
            .join("")}
        </div>
      </details>`;
    })
    .join("")}</div>`;
}

export function accountView(
  account,
  { recentRoom = "", offline = false, passkeysOk = false } = {},
  style = look,
) {
  const busy = account.busy ? "disabled" : "";
  const backHref = recentRoom
    ? gameURL(style, "room=" + recentRoom)
    : gameURL(style);
  const backLabel = recentRoom
    ? `Back to room ${esc(recentRoom)}`
    : "Back to Tripwire";
  const banners = `${
    account.error
      ? `<p class="account-banner warn" role="alert">${esc(account.error)}</p>`
      : ""
  }${
    account.notice
      ? `<p class="account-banner ok" role="status">${esc(account.notice)}</p>`
      : ""
  }`;

  if (account.user) {
    const { user, games, stats, handle } = account;
    const totalWins = (stats?.wins || 0) + (stats?.ties || 0);
    const avatarSeat = games[0]?.seat ?? 0;
    const joined = formatDate(user.createdAt);
    const hasEmail = Boolean(user.email);
    const keys = user.passkeys || [];
    const canRemoveKey = hasEmail || keys.length > 1;
    const identitySub = hasEmail
      ? esc(user.email)
      : "Signed in with a passkey";

    return `<section class="stage account-stage">
      <div class="account-head">
        <a class="bare account-back" href="${backHref}">${icon("back")}${backLabel}</a>
        <div class="account-identity">
          ${seat(style, avatarSeat)}
          <div>
            <h1>${handle ? `<bdi>${esc(handle)}</bdi>` : "Your <em>account</em>"}</h1>
            <div class="account-meta">${identitySub}${joined ? ` · Joined ${esc(joined)}` : ""}</div>
          </div>
        </div>
      </div>
      ${banners}
      <dl class="account-stats" aria-label="Lifetime stats">
        <div><dt>Games</dt><dd>${stats?.games ?? 0}</dd></div>
        <div><dt>Wins</dt><dd>${totalWins}</dd></div>
        <div><dt>Best</dt><dd>${stats?.bestScore ?? 0}</dd></div>
      </dl>
      <div class="account-card">
        <h2>Display name</h2>
        <p>Pre-filled whenever you start or join a table on any device.</p>
        <form id="handle-form" class="account-form">
          <div class="handle-row">
            <input name="handle" required maxlength="24" autocomplete="nickname" aria-label="Display name" placeholder="Your player name" value="${esc(handle || "")}">
            <button type="submit" class="primary" ${busy}>Save</button>
          </div>
        </form>
      </div>
      <div class="account-card">
        <h2>Game history</h2>
        ${
          games.length
            ? `<p>Tap any game to see the full table standings.</p>${gameHistoryList(games, style)}`
            : `<p>No completed games saved yet. Finish a game with friends and your final scores will appear here.</p>`
        }
      </div>
      <div class="account-card">
        <h2>Passkeys</h2>
        <p>${
          keys.length
            ? "Sign in with one tap using Face ID, Touch ID, or your device PIN."
            : "Add a passkey on this device to sign in without waiting for an email."
        }</p>
        ${
          keys.length
            ? `<div class="passkey-list">${keys
                .map(
                  (k) => `<div class="passkey-row">
                    ${icon("key")}
                    <div class="grow">
                      <b>${esc(k.name)}</b>
                      <small>${k.createdAt ? `Added ${esc(formatDate(k.createdAt))}` : "Active passkey"}</small>
                    </div>
                    ${
                      canRemoveKey
                        ? btn(
                            "removePasskey",
                            "Remove",
                            "bare",
                            `data-key-id="${esc(k.id)}" aria-label="Remove ${esc(k.name)}" ${busy}`,
                          )
                        : ""
                    }
                  </div>`,
                )
                .join("")}</div>`
            : ""
        }
        ${
          passkeysOk
            ? btn(
                "addPasskey",
                icon("key") +
                  (keys.length ? "Add another passkey" : "Add a passkey"),
                "outline",
                busy,
              )
            : `<p>Passkeys aren’t available in this browser.</p>`
        }
      </div>
      <div class="account-footer-actions">
        <a class="primary" href="${backHref}">${recentRoom ? `Back to room ${esc(recentRoom)}` : "Play Tripwire"}</a>
        ${btn("signOut", icon("logout") + "Sign out", "outline", busy)}
      </div>
      <p class="note">Signing out clears this browser. Your name and game history stay safe in your account.</p>
    </section>`;
  }

  const carryParts = [];
  if (account.handle) carryParts.push(`handle “${esc(account.handle)}”`);
  if (account.games.length)
    carryParts.push(
      `${account.games.length} recent ${account.games.length === 1 ? "game" : "games"}`,
    );
  const carryBanner = carryParts.length
    ? `<div class="account-banner ok"><strong>Ready to carry over</strong>Your ${carryParts.join(" and ")} from this browser will join your account when you sign in.</div>`
    : "";

  let signInBody = "";
  if (offline) {
    signInBody = `<div class="account-card"><h2>You’re offline</h2><p>Reconnect to sign in or sync your account. Guest practice still works offline.</p></div>`;
  } else if (!account.loaded) {
    signInBody = `<p role="status">Checking account status…</p>`;
  } else if (!account.signIn.on) {
    signInBody = `<div class="account-card"><h2>Sign-in unavailable</h2><p>Optional accounts aren’t configured on this server. Instant guest tables work as usual.</p></div>`;
  } else if (account.mailedTo) {
    signInBody = `<div class="account-card" role="status">
      <h2>Check your email</h2>
      <p>We sent a one-time sign-in link to <strong>${esc(account.mailedTo)}</strong>. Open it within ten minutes on this device to finish signing in.</p>
      ${btn("resetEmail", "Use a different email", "outline", busy)}
    </div>`;
  } else {
    const emailCard = account.signIn.email
      ? `<div class="account-card">
          <h2>Sign in by email</h2>
          <form id="email-signin" class="account-form">
            <label>Email address<input required type="email" name="email" autocomplete="email" inputmode="email" placeholder="you@example.com"></label>
            <button type="submit" class="primary" ${busy}>${icon("mail")}Email me a sign-in link</button>
          </form>
          <p>No password needed. Works for both new and returning players.</p>
        </div>`
      : "";
    const passkeyCard = passkeysOk
      ? `<div class="account-card">
          <h2>${account.signIn.email ? "Or use a passkey" : "Use a passkey"}</h2>
          <p>Sign in with Face ID, Touch ID, or your device PIN—no email required.</p>
          <div class="passkey-actions">
            ${btn("passkeySignIn", icon("key") + "Sign in with a passkey", "outline", busy)}
            ${btn("passkeyCreate", icon("userCheck") + "Create account with passkey", "outline", busy)}
          </div>
        </div>`
      : "";
    signInBody = emailCard + passkeyCard;
  }

  return `<section class="stage account-stage">
    <div class="account-head">
      <a class="bare account-back" href="${backHref}">${icon("back")}${backLabel}</a>
      <h1>Save your <em>games</em></h1>
      <p class="account-meta">Instant guest tables never need an account. Sign in to keep your player name and completed game history across devices.</p>
    </div>
    ${banners}
    ${carryBanner}
    ${signInBody}
    ${
      account.games.length
        ? `<div class="account-card"><h2>Recent games here</h2><p>Saved on this browser until you sign in.</p>${gameHistoryList(account.games, style)}</div>`
        : ""
    }
  </section>`;
}
