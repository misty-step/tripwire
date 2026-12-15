// Short, inharmonic string partials. Nothing runs between gestures and cues.
let context, bus;
export let muted = false;
try {
  muted = localStorage.getItem("tripwire.mute") === "yes";
} catch {}

export function unlock() {
  if (muted || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      bus = context.createGain();
      bus.gain.value = 0.56;
      bus.connect(context.destination);
    }
    if (context.state !== "running") context.resume().catch(() => {});
  } catch {
    /* The visual game always works without audio. */
  }
}

export function toggle() {
  muted = !muted;
  try {
    localStorage.setItem("tripwire.mute", muted ? "yes" : "no");
  } catch {}
  if (muted) {
    if (bus) bus.gain.setTargetAtTime(0, context.currentTime, 0.007);
  } else {
    unlock();
    if (bus) bus.gain.setTargetAtTime(0.56, context.currentTime, 0.007);
    cue("wake");
  }
}
function strike(frequency, delay, duration, volume, bend = 1) {
  const start = context.currentTime + delay;
  for (const [ratio, level, decay] of [
    [1, 1, 1],
    [2.01, 0.35, 0.55],
    [3.02, 0.16, 0.38],
    [5.15, 0.09, 0.13],
  ]) {
    const tone = context.createOscillator(),
      envelope = context.createGain();
    const end = start + duration * decay;
    tone.frequency.setValueAtTime(frequency * ratio * bend, start);
    tone.frequency.exponentialRampToValueAtTime(
      frequency * ratio,
      start + Math.min(0.08, duration * 0.4),
    );
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(volume * level, start + 0.003);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    tone.connect(envelope).connect(bus);
    tone.start(start);
    tone.stop(end + 0.01);
  }
}
const calls = {
  press: [[170, 0, 0.082, 0.14, 1.9]],
  select: [
    [554, 0, 0.18, 0.11],
    [831, 0.022, 0.12, 0.04],
  ],
  lift: [[370, 0, 0.115, 0.11, 1.18]],
  lock: [
    [370, 0, 0.19, 0.15],
    [554, 0.05, 0.32, 0.14],
  ],
  wake: [
    [494, 0, 0.25, 0.15],
    [740, 0.08, 0.36, 0.13],
  ],
  pluck: [
    [247, 0, 0.8, 0.18, 1.07],
    [370, 0.06, 0.68, 0.15],
    [554, 0.12, 0.62, 0.11],
  ],
  ready: [
    [659, 0, 0.32, 0.18, 0.76],
    [988, 0.13, 0.48, 0.15, 0.78],
  ],
  start: [
    [247, 0, 0.28, 0.21, 1.42],
    [494, 0, 0.38, 0.11],
  ],
  tick: [[740, 0, 0.11, 0.105, 1.24]],
  stop: [
    [370, 0, 0.29, 0.21],
    [185, 0.055, 0.48, 0.21],
  ],
  reveal: [
    [330, 0, 0.48, 0.17],
    [415, 0.08, 0.4, 0.14],
    [554, 0.16, 0.6, 0.13],
    [831, 0.25, 0.7, 0.11],
  ],
  finish: [
    [247, 0, 0.55, 0.17],
    [370, 0.09, 0.48, 0.16],
    [494, 0.18, 0.6, 0.14],
    [622, 0.27, 0.58, 0.13],
    [740, 0.39, 0.94, 0.15],
  ],
};
export function cue(name) {
  if (muted || !bus || context.state !== "running" || document.hidden) return;
  for (const note of calls[name]) strike(...note);
}
