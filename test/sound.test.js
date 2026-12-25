import test from "node:test";
import assert from "node:assert/strict";

function createFakeAudioEnv() {
  const oscillators = [];
  let resolveResume;
  let resumeCalls = 0;

  class FakeAudioContext {
    constructor() {
      this.state = "suspended";
      this.currentTime = 0;
      this.destination = {};
    }
    createGain() {
      return {
        gain: {
          value: 1,
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {},
          setTargetAtTime() {},
        },
        connect(target) {
          return target;
        },
      };
    }
    createOscillator() {
      const osc = {
        started: false,
        stopped: false,
        frequency: {
          value: 0,
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
        },
        setPeriodicWave() {},
        connect(target) {
          return target;
        },
        start() {
          osc.started = true;
          oscillators.push(osc);
        },
        stop() {
          osc.stopped = true;
        },
      };
      return osc;
    }
    createPeriodicWave() {
      return {};
    }
    resume() {
      resumeCalls++;
      return new Promise((resolve) => {
        resolveResume = () => {
          this.state = "running";
          resolve();
        };
      });
    }
  }

  return {
    FakeAudioContext,
    oscillators,
    getResumeCalls: () => resumeCalls,
    finishResume: async () => {
      assert.ok(resolveResume, "expected context.resume() to have been called");
      const fn = resolveResume;
      resolveResume = null;
      fn();
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

test("first-gesture cue and blurt replay once AudioContext.resume() resolves", async () => {
  const env = createFakeAudioEnv();
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevAudio = globalThis.AudioContext;
  const prevStorage = globalThis.localStorage;
  try {
    globalThis.window = { AudioContext: env.FakeAudioContext };
    globalThis.AudioContext = env.FakeAudioContext;
    globalThis.document = { hidden: false };
    globalThis.localStorage = { getItem: () => null, setItem() {} };

    const sound = await import("../public/sound.js?t=" + Date.now());

    // First gesture unlocks and triggers cue while AudioContext is still suspended.
    sound.unlock();
    sound.cue("press");
    assert.equal(env.oscillators.length, 0);
    assert.equal(env.getResumeCalls(), 1);

    await env.finishResume();
    assert.ok(
      env.oscillators.length > 0,
      "queued press cue should play once resume() resolves",
    );
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.AudioContext = prevAudio;
    globalThis.localStorage = prevStorage;
  }
});

test("first-gesture blurt replays on resume and muting cancels pending queued audio", async () => {
  const env = createFakeAudioEnv();
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const prevAudio = globalThis.AudioContext;
  const prevStorage = globalThis.localStorage;
  try {
    globalThis.window = { AudioContext: env.FakeAudioContext };
    globalThis.AudioContext = env.FakeAudioContext;
    globalThis.document = { hidden: false };
    globalThis.localStorage = { getItem: () => null, setItem() {} };

    const sound = await import("../public/sound.js?t=" + (Date.now() + 1));

    // Queue press then blurt before resume resolves: blurt should play.
    sound.unlock();
    sound.cue("press");
    sound.blurt(0);
    assert.equal(env.oscillators.length, 0);

    await env.finishResume();
    // Mouth 0 (HA!) has 2 syllables = 2 oscillators (press has 4 partials).
    assert.equal(env.oscillators.length, 2);

    // Muting cancels any queued sound on a fresh instance.
    const env2 = createFakeAudioEnv();
    globalThis.window = { AudioContext: env2.FakeAudioContext };
    globalThis.AudioContext = env2.FakeAudioContext;
    const sound2 = await import("../public/sound.js?t=" + (Date.now() + 2));
    sound2.unlock();
    sound2.cue("wake");
    sound2.toggle(); // mute before resume finishes
    await env2.finishResume();
    assert.equal(env2.oscillators.length, 0);
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDocument;
    globalThis.AudioContext = prevAudio;
    globalThis.localStorage = prevStorage;
  }
});
