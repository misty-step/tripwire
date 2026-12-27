// Optional passwordless player accounts: local guest storage, email sign-in
// links, WebAuthn passkeys, and asynchronous D1 profile/history sync.
// Completely off the /api/table turn hot-path.

const HANDLE_KEY = "tripwire.handle";
const HISTORY_KEY = "tripwire.history";
const TOPICS_KEY = "tripwire.topics";
const HISTORY_LIMIT = 100;
const TOPICS_LIMIT = 1024;

let webauthnModule;
async function webauthn() {
  if (!webauthnModule) {
    webauthnModule = await import("./webauthn/browser.mjs");
  }
  return webauthnModule;
}

export function passkeysSupported() {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    Boolean(navigator.credentials?.create && navigator.credentials?.get)
  );
}

export function recentTopics() {
  try {
    const ids = JSON.parse(localStorage.getItem(TOPICS_KEY));
    if (Array.isArray(ids)) {
      return ids
        .filter((id) => Number.isInteger(id) && id >= 0 && id < TOPICS_LIMIT)
        .slice(0, TOPICS_LIMIT);
    }
  } catch {}
  return [];
}

export function rememberTopic(id) {
  if (!Number.isInteger(id) || id < 0 || id >= TOPICS_LIMIT) return;
  const ids = recentTopics();
  if (ids[0] === id) return;
  try {
    localStorage.setItem(
      TOPICS_KEY,
      JSON.stringify(
        [id, ...ids.filter((item) => item !== id)].slice(0, TOPICS_LIMIT),
      ),
    );
  } catch {}
}

function mergeLocalTopics(serverTopics) {
  if (!Array.isArray(serverTopics) || !serverTopics.length) return;
  const seen = new Set();
  const merged = [];
  for (const id of [...recentTopics(), ...serverTopics]) {
    if (Number.isInteger(id) && id >= 0 && id < TOPICS_LIMIT && !seen.has(id)) {
      seen.add(id);
      merged.push(id);
      if (merged.length >= TOPICS_LIMIT) break;
    }
  }
  try {
    localStorage.setItem(TOPICS_KEY, JSON.stringify(merged));
  } catch {}
}

export function localHandle() {
  try {
    return (localStorage.getItem(HANDLE_KEY) || "").trim().slice(0, 24);
  } catch {
    return "";
  }
}

export function rememberHandle(name) {
  const clean = String(name || "")
    .trim()
    .slice(0, 24);
  if (!clean) return;
  try {
    localStorage.setItem(HANDLE_KEY, clean);
  } catch {}
}

function clearLocalGuestSession() {
  try {
    localStorage.removeItem(HANDLE_KEY);
    localStorage.removeItem(HISTORY_KEY);
  } catch {}
}

export function localHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (Array.isArray(list)) {
      return list
        .filter(
          (g) =>
            g &&
            typeof g.id === "string" &&
            typeof g.code === "string" &&
            Array.isArray(g.players),
        )
        .slice(0, HISTORY_LIMIT);
    }
  } catch {}
  return [];
}

function writeLocalHistory(games) {
  try {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(games.slice(0, HISTORY_LIMIT)),
    );
  } catch {}
}

export function computeStats(games) {
  let wins = 0;
  let ties = 0;
  let bestScore = 0;
  let totalPoints = 0;
  for (const g of games) {
    if (g.won) {
      if (g.tied) ties++;
      else wins++;
    }
    if (g.score > bestScore) bestScore = g.score;
    totalPoints += g.score;
  }
  return {
    games: games.length,
    wins,
    ties,
    bestScore,
    totalPoints,
  };
}

/** Build a clean completed game summary from a final Tripwire table view. */
export function summarizeCompletedRoom(room) {
  if (!room || room.practice || room.phase !== "final") return null;
  if (!Array.isArray(room.lineup) || !room.lineup.includes(room.me)) return null;
  const players = room.lineup
    .map((id) => room.people.find((p) => p.id === id))
    .filter(Boolean)
    .map((p) => ({ seat: p.id, name: p.name, score: p.score }))
    .sort((a, b) => b.score - a.score || a.seat - b.seat);
  if (players.length < 4) return null;
  const me = players.find((p) => p.seat === room.me);
  if (!me) return null;
  const topScore = players[0].score;
  const rank = players.filter((p) => p.score > me.score).length + 1;
  const winners = players.filter((p) => p.score === topScore);
  const won = me.score === topScore;
  const tied = won && winners.length > 1;
  const expiryKey = Math.trunc(room.expires || Date.now());
  return {
    id: `${room.code}-${expiryKey}-${room.cycle || 1}`,
    code: room.code,
    cycle: room.cycle || 1,
    finishedAt: Math.trunc(room.now || Date.now()),
    seat: me.seat,
    handle: me.name,
    score: me.score,
    rank,
    won,
    tied,
    players,
  };
}

function defaultDeviceName() {
  const ua = navigator.userAgent || "";
  if (/iPhone/.test(ua)) return "iPhone";
  if (/iPad/.test(ua)) return "iPad";
  if (/Android/.test(ua)) return "Android";
  if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "This device";
}

function humanAuthError(status, message, fallback) {
  if (status === 429) return "Too many tries. Wait a minute, then try again.";
  if (message && typeof message === "string" && message.length <= 140)
    return message;
  return fallback;
}

export function createAccountStore() {
  const listeners = new Set();
  const state = {
    loaded: false,
    signIn: { on: false, email: false },
    user: null,
    profile: null,
    games: localHistory(),
    stats: computeStats(localHistory()),
    handle: localHandle(),
    busy: false,
    mailedTo: "",
    notice: "",
    error: "",
  };

  function emit() {
    for (const fn of listeners) fn(state);
  }

  function applyGuest() {
    const games = localHistory();
    state.user = null;
    state.profile = null;
    state.games = games;
    state.stats = computeStats(games);
    state.handle = localHandle();
  }

  function applySignedIn(data) {
    state.user = data.user;
    state.profile = data.profile || { handle: "", recentTopics: [] };
    state.games = Array.isArray(data.games) ? data.games : [];
    state.stats = data.stats || computeStats(state.games);
    if (state.profile.handle) {
      rememberHandle(state.profile.handle);
      state.handle = state.profile.handle;
    } else {
      state.handle = localHandle();
    }
    if (state.profile.recentTopics?.length) {
      mergeLocalTopics(state.profile.recentTopics);
    }
  }

  function hasPendingLocalSync(serverData) {
    const guestGames = localHistory();
    const serverIds = new Set((serverData.games || []).map((g) => g.id));
    if (guestGames.some((g) => !serverIds.has(g.id))) return true;
    const savedHandle = localHandle();
    if (savedHandle && !serverData.profile?.handle) return true;
    const serverTopics = new Set(serverData.profile?.recentTopics || []);
    if (recentTopics().some((id) => !serverTopics.has(id))) return true;
    return false;
  }

  async function sync() {
    const guestGames = localHistory();
    const res = await fetch("/api/account/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        handle: localHandle() || undefined,
        games: guestGames,
        recentTopics: recentTopics(),
      }),
      signal: AbortSignal.timeout(10000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        humanAuthError(
          res.status,
          data.error,
          "Couldn’t sync your account right now.",
        ),
      );
    }
    applySignedIn(data);
    // Clear guest-only queue once persisted in D1 so a later sign-out cannot
    // leak one account's games into another person's account on this browser.
    writeLocalHistory([]);
    emit();
    return {
      adoptedHandle: Boolean(data.adoptedHandle),
      addedGames: Number(data.addedGames) || 0,
    };
  }

  async function load({ syncIfNeeded = true } = {}) {
    try {
      const res = await fetch("/api/account", {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error("Account unavailable");
      const data = await res.json();
      state.loaded = true;
      state.signIn = data.signIn || { on: false, email: false };
      if (data.user) {
        applySignedIn(data);
        emit();
        if (syncIfNeeded && hasPendingLocalSync(data)) {
          return await sync();
        }
        return { adoptedHandle: false, addedGames: 0 };
      }
      applyGuest();
      emit();
    } catch {
      state.loaded = true;
      if (!state.user) applyGuest();
      emit();
    }
    return { adoptedHandle: false, addedGames: 0 };
  }

  function recordCompletedRoom(room) {
    const summary = summarizeCompletedRoom(room);
    if (!summary) return null;
    rememberHandle(summary.handle);
    state.handle = state.profile?.handle || summary.handle;

    if (state.user) {
      if (state.games.some((g) => g.id === summary.id)) return summary;
      // Queue locally until D1 confirms receipt so network drops never lose a game.
      const queued = [
        summary,
        ...localHistory().filter((g) => g.id !== summary.id),
      ];
      writeLocalHistory(queued);
      state.games = [summary, ...state.games].slice(0, HISTORY_LIMIT);
      state.stats = computeStats(state.games);
      emit();
      sync().catch(() => {
        // Remains in local queue and retries on next page load / focus.
      });
      return summary;
    }

    const existing = localHistory();
    if (existing.some((g) => g.id === summary.id)) return summary;
    const next = [summary, ...existing].slice(0, HISTORY_LIMIT);
    writeLocalHistory(next);
    state.games = next;
    state.stats = computeStats(next);
    emit();
    return summary;
  }

  async function sendEmailLink(email, callbackURL, errorCallbackURL) {
    const clean = String(email || "").trim();
    if (!clean) throw new Error("Enter your email address.");
    const res = await fetch("/api/auth/sign-in/magic-link", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: clean,
        callbackURL,
        errorCallbackURL,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        humanAuthError(
          res.status,
          data.message || data.error,
          "Couldn’t send the sign-in link. Check the email address and try again.",
        ),
      );
    }
    state.mailedTo = clean;
    state.error = "";
    emit();
  }

  async function registerPasskey({ createSession = false, name = "" } = {}) {
    if (!passkeysSupported()) {
      throw new Error(
        "This browser doesn’t support passkeys. Try an email sign-in link instead.",
      );
    }
    const label = String(name || "").trim() || defaultDeviceName();
    const { startRegistration, WebAuthnError } = await webauthn();
    const optRes = await fetch(
      `/api/auth/passkey/generate-register-options?name=${encodeURIComponent(label)}`,
      { cache: "no-store" },
    );
    const options = await optRes.json().catch(() => null);
    if (!optRes.ok || !options) {
      throw new Error(
        humanAuthError(
          optRes.status,
          options?.message || options?.error,
          "Couldn’t start passkey setup. Try again.",
        ),
      );
    }

    let credential;
    try {
      credential = await startRegistration({ optionsJSON: options });
    } catch (err) {
      if (
        err instanceof WebAuthnError &&
        err.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"
      ) {
        throw new Error("This device already has a passkey for your account.");
      }
      throw new Error("Passkey setup was cancelled.");
    }

    const { clientExtensionResults: _ext, ...responseBody } = credential;
    const verifyRes = await fetch("/api/auth/passkey/verify-registration", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        response: responseBody,
        name: label,
        ...(createSession ? { createSession: true } : {}),
      }),
    });
    const verified = await verifyRes.json().catch(() => null);
    if (!verifyRes.ok) {
      throw new Error(
        humanAuthError(
          verifyRes.status,
          verified?.message || verified?.error,
          "Couldn’t save that passkey. Try again.",
        ),
      );
    }

    if (createSession) {
      return await sync();
    }
    await load({ syncIfNeeded: false });
    return { adoptedHandle: false, addedGames: 0 };
  }

  async function signInWithPasskey() {
    if (!passkeysSupported()) {
      throw new Error(
        "This browser doesn’t support passkeys. Try an email sign-in link instead.",
      );
    }
    const { startAuthentication } = await webauthn();
    const optRes = await fetch("/api/auth/passkey/generate-authenticate-options", {
      cache: "no-store",
    });
    const options = await optRes.json().catch(() => null);
    if (!optRes.ok || !options) {
      throw new Error(
        humanAuthError(
          optRes.status,
          options?.message || options?.error,
          "Couldn’t start passkey sign-in. Try again.",
        ),
      );
    }

    let credential;
    try {
      credential = await startAuthentication({ optionsJSON: options });
    } catch {
      throw new Error(
        "Passkey sign-in was cancelled. Try again or use an email link.",
      );
    }

    const { clientExtensionResults: _ext, ...responseBody } = credential;
    const verifyRes = await fetch("/api/auth/passkey/verify-authentication", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ response: responseBody }),
    });
    const verified = await verifyRes.json().catch(() => null);
    if (!verifyRes.ok) {
      throw new Error(
        humanAuthError(
          verifyRes.status,
          verified?.message || verified?.error,
          "That passkey wasn’t recognized. Try again or use an email link.",
        ),
      );
    }

    return await load({ syncIfNeeded: true });
  }

  async function updateHandle(handle) {
    const clean = String(handle || "").trim();
    if (!clean) throw new Error("Enter a display name between 1 and 24 characters.");
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ handle: clean }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        humanAuthError(
          res.status,
          data.error,
          "Couldn’t update your display name.",
        ),
      );
    }
    state.profile = data.profile;
    state.handle = data.profile.handle;
    rememberHandle(data.profile.handle);
    emit();
    return data.profile;
  }

  async function removePasskey(id) {
    const res = await fetch(`/api/account/passkeys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        humanAuthError(res.status, data.error, "Couldn’t remove that passkey."),
      );
    }
    if (state.user) state.user.passkeys = data.passkeys;
    emit();
  }

  async function signOut() {
    const response = await fetch("/api/account/sign-out", { method: "POST" })
      .catch(() => null);
    if (!response?.ok || !(await response.json().catch(() => null))?.ok)
      throw new Error("Couldn’t sign out. Check your connection and try again.");
    clearLocalGuestSession();
    state.mailedTo = "";
    state.notice = "";
    state.error = "";
    applyGuest();
    emit();
  }

  return {
    state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setFeedback({ notice = "", error = "", mailedTo } = {}) {
      state.notice = notice;
      state.error = error;
      if (mailedTo !== undefined) state.mailedTo = mailedTo;
      emit();
    },
    setBusy(flag) {
      state.busy = Boolean(flag);
      emit();
    },
    load,
    sync,
    recordCompletedRoom,
    sendEmailLink,
    registerPasskey,
    signInWithPasskey,
    updateHandle,
    removePasskey,
    signOut,
  };
}
