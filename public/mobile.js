// Share only deliberately composed public links, never the address bar.
export async function share(payload, copyOnly = false) {
  if (!copyOnly && navigator.share) {
    try {
      if (!navigator.canShare || navigator.canShare(payload)) {
        await navigator.share(payload);
        return "shared";
      }
    } catch (error) {
      // Dismissing a sheet must not overwrite the player's clipboard.
      return error.name === "AbortError" ? "cancelled" : "manual";
    }
  }
  try {
    await navigator.clipboard.writeText(
      payload.text ? payload.text + " " + payload.url : payload.url,
    );
    return "copied";
  } catch {
    return "manual";
  }
}

// The seat key stays in its existing per-room slot. Only remember the latest
// room, and use its remaining lifetime so a skewed phone clock is harmless.
const recent = "tripwire.recentRoom";
export function rememberSeat({ code, now, expires }) {
  if (expires > now)
    localStorage.setItem(
      recent,
      JSON.stringify({ code, until: Date.now() + expires - now }),
    );
}
export function forgetSeat(code) {
  if (JSON.parse(localStorage.getItem(recent))?.code === code)
    localStorage.removeItem(recent);
}
export function savedSeat() {
  try {
    const item = JSON.parse(localStorage.getItem(recent));
    if (!item) return;
    if (
      item.until > Date.now() &&
      /^[2-9A-HJ-NP-Z]{4}$/.test(item.code) &&
      localStorage.getItem("tripwire." + item.code)
    )
      return item;
    localStorage.removeItem(recent);
  } catch {}
}

export function recentSeat() {
  return savedSeat()?.code;
}

export function installation() {
  let prompt;
  const display = matchMedia("(display-mode: standalone)");
  let installed = navigator.standalone || display.matches;
  const update = () => {
    document
      .querySelectorAll("[data-act=install]")
      .forEach((b) => (b.hidden = !!installed));
  };
  display.addEventListener("change", () => {
    installed = display.matches;
    update();
  });
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    prompt = e;
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    prompt = null;
    update();
  });
  update();
  return {
    get available() {
      return !installed;
    },
    async request(showHelp) {
      if (prompt) {
        const event = prompt;
        prompt = null;
        try {
          await event.prompt();
          return;
        } catch {}
      }
      const ios =
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      showHelp(
        ios
          ? "ios"
          : /Android/.test(navigator.userAgent)
            ? "android"
            : "desktop",
      );
    },
  };
}

// A screen lock during a handoff can cost someone a turn. The browser may
// decline or revoke this at any time. Gameplay never depends on a lock.
export function screenAwake() {
  let lock, requesting, active;
  return async function update(playing) {
    active = playing && !document.hidden;
    if (!active) {
      const old = lock;
      lock = null;
      await old?.release().catch(() => {});
    } else if (navigator.wakeLock && !requesting && !lock) {
      requesting = true;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (!active) await next.release();
        else {
          lock = next;
          next.addEventListener("release", () => {
            if (lock === next) lock = null;
          });
        }
      } catch {
      } finally {
        requesting = false;
      }
    }
  };
}
