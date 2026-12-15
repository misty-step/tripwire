import { settle } from "./rules.js";

// A local two-turn lesson. The other players' choices are fixed before the
// player sees anything. The second speaker's answers appear on the beat.
const cards = [
  [
    "Things that melt",
    "ice,chocolate,cheese,butter,wax,snow,ice cream,plastic",
    { 1: 0, 2: 0, 3: 1 },
  ],
  [
    "Things that fly",
    "plane,bee,bat,bird,kite,balloon,rocket,fly",
    { 2: 3, 3: 4 },
    [3, 0, 1],
  ],
  [
    "Things in a pocket",
    "keys,phone,receipt,coins,gum,lint,wallet,tissue",
    { 1: 1, 2: 0, 3: 1 },
  ],
  [
    "Things at a party",
    "cake,balloons,guests,music,snacks,presents,drinks,candles",
    { 2: 0, 3: 1 },
    [0, 3, 6],
  ],
];

export function rehearsal(render) {
  let timer,
    pair = 0,
    s;
  const show = (phase) => {
    s.phase = phase;
    s.now = Date.now();
    render(structuredClone(s));
  };
  const later = (fn, ms) => {
    timer = setTimeout(fn, ms);
  };
  const card = () => cards[pair + s.turn];
  const open = () => {
    s.prompt = card()[0];
    s.words = card()[1].split(",");
  };
  const reveal = (heard, count) => {
    s.picks = { ...card()[2] };
    if (s.turn === 1) s.picks[0] = s.pick;
    s.result = settle(s.lineup, s.turn, s.picks, heard, count, s.seconds);
    s.people.forEach((p) => (p.score += s.result.delta[p.id]));
    show("reveal");
  };
  function speak(seconds) {
    open();
    s.seconds = seconds;
    s.ends = Date.now() + seconds * 1000;
    if (s.turn) s.script = card()[3].map((i) => s.words[i]);
    show("talk");
    later(() => {
      show("judge");
      if (s.turn) later(() => reveal(card()[3], 3), 1800);
    }, seconds * 1000);
  }
  function begin() {
    s = {
      practice: true,
      me: 0,
      host: 0,
      turn: 0,
      cycle: 1,
      allowRush: true,
      seconds: 8,
      lineup: [0, 1, 2, 3],
      people: ["You", "Wren", "Kit", "Pip"].map((name, id) => ({
        id,
        name,
        score: 0,
        here: true,
        locked: false,
      })),
    };
    show("predict");
    function lock(id) {
      s.people[id].locked = true;
      show(id === 3 ? "ready" : "predict");
      if (id < 3) later(() => lock(id + 1), 600);
    }
    later(() => lock(1), 620);
  }
  function act(type, data) {
    if (type === "start") {
      pair = pair === 0 ? 2 : 0;
      begin();
    }
    if (type === "speak") speak(data.rush ? 5 : 8);
    if (type === "score") reveal(data.heard, data.count);
    if (type === "next") {
      if (s.turn === 1) return show("final");
      s.turn = 1;
      s.seconds = 8;
      s.people[1].locked = false;
      delete s.result;
      delete s.picks;
      open();
      show("predict");
    }
    if (type === "pick") {
      s.pick = data.word;
      s.people[0].locked = true;
      show("ready");
      later(() => speak(8), 1800);
    }
  }
  return { begin, act, stop: () => clearTimeout(timer) };
}
