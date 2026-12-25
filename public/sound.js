// Short, inharmonic string partials. Nothing runs between gestures and cues.
let context, bus, queued, resuming;
const STALE_MS = 600;
export let muted = false;
try {
  muted = localStorage.getItem("tripwire.mute") === "yes";
} catch {}

function canPlay() {
  return !muted && Boolean(bus) && context?.state === "running" && !document.hidden;
}

function flush() {
  const next = queued;
  queued = null;
  if (!next || !canPlay() || Date.now() - next.at > STALE_MS) return;
  next.play();
}

function resume() {
  if (!context || context.state === "running" || resuming) return;
  try {
    const p = context.resume();
    if (p && typeof p.then === "function") {
      resuming = p.then(
        () => {
          resuming = null;
          flush();
        },
        () => {
          resuming = null;
          queued = null;
        },
      );
    } else {
      flush();
    }
  } catch {
    resuming = null;
    queued = null;
  }
}

function scheduleSound(play) {
  if (muted || !bus || document.hidden) return;
  if (context.state === "running") {
    queued = null;
    play();
    return;
  }
  queued = { play, at: Date.now() };
  resume();
}

export function unlock() {
  if (muted || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      bus = context.createGain();
      bus.gain.value = 0.56;
      bus.connect(context.destination);
    }
    if (context.state !== "running") resume();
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
    queued = null;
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
  if (!calls[name]) return;
  scheduleSound(() => {
    if (!canPlay()) return;
    for (const note of calls[name]) strike(...note);
  });
}

// A little vocal register for the cover and cast only. Each vowel has its
// own balance of harmonics, from a rounded whistle to a brassy open laugh.
const ah = [1, 0.74, 0.49, 0.16, 0.08];
const oo = [1, 0.13, 0.03];
const ee = [1, 0.2, 0.09, 0.29, 0.13, 0.07];
const eh = [0.64, 1, 0.42, 0.12, 0.15];
// Each syllable gives a vowel, onset and length in ms, then a pitch gesture.
const mouths = [
  [
    [ah, 0, 109, 340, 440, 290],
    [ah, 119, 131, 294, 370, 196],
  ], // HA!
  [[oo, 0, 254, 392, 740, 784, 815]], // OOH!
  [
    [ee, 0, 169, 415, 494, 494],
    [oo, 72, 175, 720, 740],
    [oo, 129, 109, 988, 990],
  ], // CHEESE!
  [[eh, 0, 253, 246, 182, 148, 111]], // BLEH!
  [
    [oo, 0, 98, 164, 330, 370],
    [ah, 90, 66, 494, 113, 92],
    [ee, 98, 32, 830, 547],
  ], // CHOMP!
  [
    [oo, 0, 122, 262, 277, 392],
    [oo, 117, 82, 480, 990, 659],
  ], // MWAH!
  [[ah, 0, 310, 294, 554, 659, 622, 554]], // AAH!
  [
    [eh, 0, 84, 248, 208, 165],
    [eh, 104, 158, 176, 247, 220, 139],
  ], // HEH!
];
let lastVoice,
  lastTap = -1;
function playBlurt(index) {
  if (!canPlay()) return;
  const now = context.currentTime;
  if (now - lastTap < 0.06) return;
  lastTap = now;
  // Release the previous phrase, even if its second syllable hasn't fired.
  lastVoice?.gain.setTargetAtTime(0, now, 0.005);
  const voice = context.createGain();
  voice.connect(bus);
  lastVoice = voice;
  for (const [vowel, delay, length, ...pitch] of mouths[index]) {
    const start = now + delay / 1000,
      duration = length / 1000;
    const tone = context.createOscillator(),
      envelope = context.createGain();
    const harmonics = Float32Array.of(0, ...vowel);
    tone.setPeriodicWave(
      context.createPeriodicWave(new Float32Array(harmonics.length), harmonics),
    );
    tone.frequency.setValueAtTime(pitch[0], start);
    for (let i = 1; i < pitch.length; i++) {
      tone.frequency.exponentialRampToValueAtTime(
        pitch[i],
        start + (duration * i) / (pitch.length - 1),
      );
    }
    tone.connect(envelope);
    if (index === 3) {
      // A fluttering lip interrupts the falling note.
      const flutter = context.createOscillator(),
        depth = context.createGain();
      const lip = context.createGain();
      flutter.frequency.value = 26;
      depth.gain.value = 0.65;
      flutter.connect(depth).connect(lip.gain);
      envelope.connect(lip).connect(voice);
      flutter.start(start);
      flutter.stop(start + duration);
    } else envelope.connect(voice);
    const level = index === 3 ? 0.09 : delay && index === 2 ? 0.05 : 0.13;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(
      level,
      start + Math.min(0.011, duration * 0.12),
    );
    envelope.gain.linearRampToValueAtTime(level * 0.8, start + duration * 0.6);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    tone.start(start);
    tone.stop(start + duration + 0.001);
  }
}
export function blurt(index) {
  if (!Number.isInteger(index) || !mouths[index]) return;
  scheduleSound(() => playBlurt(index));
}
