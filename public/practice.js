import { ballot, combine, sameAnswer, settle } from "./rules.js";

// A local two-turn lesson. The other players' choices are fixed before the
// player sees anything. The second speaker's answers appear on the beat.
const cards = [
  [
    "Things that come in pairs",
    "shoes,socks,eyes,ears,gloves,twins,earrings,hands",
    { 1: 0, 2: 8, 3: 1 },
  ],
  [
    "Things that fly",
    "plane,bee,bat,bird,kite,balloon,rocket,fly",
    { 2: 3, 3: 4 },
    ["bird", "plane", "butterfly"],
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
    ["cake", "music", "dancing"],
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
  const reveal = (heard, count, groups = []) => {
    s.picks = { ...card()[2] };
    if (s.turn === 1) s.picks[0] = s.pick;
    Object.assign(s, combine(s, groups));
    s.result = settle(s.lineup, s.turn, s.picks, heard, count, s.seconds);
    s.result.groups = groups;
    s.people.forEach((p) => (p.score += s.result.delta[p.id]));
    show("reveal");
  };
  function speak(seconds) {
    if (!s.turn) open();
    s.seconds = seconds;
    s.ends = Date.now() + seconds * 1000;
    if (s.turn) s.script = card()[3];
    show("talk");
    later(() => {
      if (pair === 0 && !s.turn) {
        s.words.push("sneakers");
        s.suggestions = [[0, 8]];
      }
      show("judge");
      if (s.turn) {
        const heard = s.script
          .map((answer) =>
            s.words.findIndex((word) => sameAnswer(word, answer)),
          )
          .filter((i) => i >= 0);
        later(() => reveal(heard, 3), 1800);
      }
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
    if (type === "score") reveal(data.heard, data.count, data.groups);
    if (type === "next") {
      if (s.turn === 1) return show("final");
      s.turn = 1;
      s.seconds = 8;
      s.people[1].locked = false;
      delete s.result;
      delete s.picks;
      delete s.suggestions;
      open();
      show("predict");
    }
    if (type === "pick") {
      const menu = ballot(s.words, { 0: data.word });
      s.words = menu.words;
      s.pick = menu.picks[0];
      s.people[0].locked = true;
      show("ready");
      later(() => speak(8), 1800);
    }
  }
  return { begin, act, stop: () => clearTimeout(timer) };
}
