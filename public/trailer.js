import { emblem, illustration, look, seat, wordmark } from "./print.js";
import { icon } from "./views.js";
import { muted } from "./sound.js";
import { share } from "./mobile.js";

// A single print built from the cast. Even a cold offline launch needs no
// movie file, still or third-party player to paint the cover.
export function poster() {
  return `<button type="button" class="marquee" aria-label="Watch trailer, 30 seconds" aria-haspopup="dialog">
    <span class="panels" aria-hidden="true">
      <span class="frame"><span class="wing"></span><span class="wing"></span></span>
      ${illustration(look)}
      ${seat(look, 1)}${seat(look, 3)}
    </span>
    <span class="ticket">
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="var(--pop)"/><path d="M15 10.5 30 20 15 29.5Z" fill="var(--key)" stroke="var(--key)" stroke-width="2.5" stroke-linejoin="round"/></svg>
      Watch trailer <span>0:30</span>
    </span>
  </button>`;
}

export function showTrailer(trigger, playNow) {
  const theater = document.createElement("dialog");
  theater.className = "theater";
  theater.setAttribute("aria-label", "Tripwire trailer");
  theater.innerHTML = `
    <div class="film-bar">
      <span>${emblem(look)}Tripwire</span>
      <button type="button" class="captions" aria-pressed="false" aria-label="English captions" title="English captions" hidden><b>CC</b></button>
      <button type="button" class="share-film" aria-label="Share trailer">${icon("share")}<span>Share trailer</span></button>
      <button type="button" autofocus aria-label="Close trailer">${icon("close")}</button>
    </div>
    <div class="screen">
      <video controls playsinline preload="none" aria-label="Tripwire launch trailer"></video>
      <div class="slate"></div>
    </div>
    <div class="receipt" role="status"></div>`;
  const video = theater.querySelector("video");
  const slate = theater.querySelector(".slate");
  const receipt = theater.querySelector(".receipt");
  const shareButton = theater.querySelector(".share-film");
  const close = theater.querySelector("[autofocus]");
  const captions = theater.querySelector(".captions");
  let timer, replayCaptions;
  document.body.append(theater);

  function play() {
    if (!video.hasAttribute("src") || video.error) {
      replayCaptions = undefined;
      // Commit to one edit for the whole showing, even through a rotation.
      const tall = matchMedia("(orientation: portrait)").matches;
      video.muted = muted;
      video.innerHTML =
        '<track kind="captions" src="/film/english.vtt" srclang="en" label="English">';
      video.src = tall ? "/film/tall.mp4" : "/film/wide.mp4";
      video.querySelector("track").onerror = () => {
        captions.hidden = true;
        notice("Captions unavailable");
      };
    } else {
      // Rewind through load(). Seeking across "ended" can reopen the
      // resource asynchronously in WebKit and lose the viewer’s mute.
      const silent = video.muted;
      replayCaptions = video.textTracks[0].mode;
      video.load();
      video.muted = silent;
    }
    slate.hidden = true;
    video.hidden = false;
    video.focus({ preventScroll: true });
    // Keep native play available if the device requires a second gesture.
    video.play().catch(() => {
      if (video.error && theater.open) finish(true);
    });
  }
  function finish(failed) {
    captions.hidden = true;
    video.hidden = true;
    slate.innerHTML = `<button type="button" class="encore" aria-label="Make the mouth laugh" data-act="pluck">${illustration(look)}</button>
      <div class="play-next">
      ${wordmark(look)}
      ${failed ? '<p role="alert">Couldn’t load the trailer. Check your connection or try a practice round.</p>' : "<h2>Your turn!</h2>"}
      <div class="rooms"><a class="primary" href="/?create">Create room</a><a class="outline" href="/?join">Join room</a></div>
      <a class="bare" href="/?practice">Try a practice round</a>
      <button type="button">${icon("play")}${failed ? "Retry trailer" : "Watch again"}</button></div>`;
    slate.hidden = false;
    const retry = slate.querySelector(".play-next button");
    retry.onclick = play;
    (failed ? retry : slate.querySelector("a")).focus({ preventScroll: true });
  }

  video.textTracks.onchange = () => {
    captions.setAttribute(
      "aria-pressed",
      video.textTracks[0]?.mode === "showing",
    );
  };
  captions.onclick = () => {
    const track = video.textTracks[0];
    track.mode = track.mode === "showing" ? "disabled" : "showing";
  };
  function notice(message) {
    clearTimeout(timer);
    receipt.textContent = message;
    timer = setTimeout(() => receipt.replaceChildren(), 2400);
  }
  shareButton.onclick = async () => {
    video.pause();
    const url = location.origin + "/?trailer";
    const outcome = await share({ title: "Tripwire · Watch your mouth!", url });
    if (!theater.open) return;
    clearTimeout(timer);
    receipt.replaceChildren();
    if (outcome === "copied") {
      notice("Trailer link copied");
    } else if (outcome === "manual") {
      receipt.innerHTML =
        '<label>Copy trailer link<input readonly></label><button type="button">Done</button>';
      const input = receipt.querySelector("input");
      input.value = url;
      input.focus();
      input.select();
      receipt.querySelector("button").onclick = () => {
        receipt.replaceChildren();
        shareButton.focus();
      };
    }
  };
  close.onclick = () => theater.close();
  theater.onclick = (e) => {
    if (e.target === theater) theater.close();
  };
  const pause = () => video.pause();
  window.addEventListener("pagehide", pause);
  theater.onclose = () => {
    clearTimeout(timer);
    window.removeEventListener("pagehide", pause);
    video.onended = video.onerror = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    theater.remove();
    if (new URLSearchParams(location.search).has("trailer"))
      history.replaceState(null, "", "/");
    trigger.focus({ preventScroll: true });
  };
  video.onerror = () => finish(true);
  video.onloadedmetadata = () => {
    if (replayCaptions) video.textTracks[0].mode = replayCaptions;
    else if (muted) video.textTracks[0].mode = "showing";
    captions.hidden =
      video.querySelector("track").readyState === HTMLTrackElement.ERROR;
  };
  video.onended = () => {
    if (video.ended) finish(false);
  };
  theater.showModal();
  if (playNow) play();
  else {
    video.hidden = true;
    slate.innerHTML =
      `<div class="teaser">${wordmark(look)}<p>Three answers. Eight seconds.</p></div>` +
      poster();
    const start = slate.querySelector("button");
    start.removeAttribute("aria-haspopup");
    start.onclick = play;
    start.focus({ preventScroll: true });
  }
}
