export const maxPick = 36;
export function cleanPick(text) {
  if (typeof text !== "string" || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(text)) return "";
  const word = text.normalize("NFKC").trim().replace(/\s+/gu, " ");
  return word.length <= maxPick && /[\p{L}\p{N}]/u.test(word) ? word : "";
}

export function key(word) {
  return word
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’']/gu, "")
    .replace(/[\p{P}<>\s]+/gu, " ")
    .trim();
}

// Deterministic English irregular plurals (singular -> accepted plural forms).
// Used on whole words and the final token of multi-word answers.
const irregularForms = {
  knife: ["knives"],
  leaf: ["leaves"],
  life: ["lives"],
  loaf: ["loaves"],
  wolf: ["wolves"],
  werewolf: ["werewolves"],
  scarf: ["scarves", "scarfs"],
  shelf: ["shelves"],
  bookshelf: ["bookshelves"],
  half: ["halves"],
  calf: ["calves"],
  elf: ["elves"],
  wife: ["wives"],
  thief: ["thieves"],
  hoof: ["hooves", "hoofs"],
  dwarf: ["dwarves", "dwarfs"],
  wharf: ["wharves", "wharfs"],
  self: ["selves"],
  themself: ["themselves"],
  mouse: ["mice"],
  louse: ["lice"],
  tooth: ["teeth"],
  foot: ["feet"],
  goose: ["geese"],
  person: ["people", "persons"],
  child: ["children"],
  man: ["men"],
  woman: ["women"],
  doorman: ["doormen"],
  snowman: ["snowmen"],
  fisherman: ["fishermen"],
  fireman: ["firemen"],
  policeman: ["policemen"],
  mailman: ["mailmen"],
  gentleman: ["gentlemen"],
  caveman: ["cavemen"],
  chairman: ["chairmen"],
  salesman: ["salesmen"],
  businessman: ["businessmen"],
  spokesman: ["spokesmen"],
  workman: ["workmen"],
  watchman: ["watchmen"],
  policewoman: ["policewomen"],
  businesswoman: ["businesswomen"],
  chairwoman: ["chairwomen"],
  spokeswoman: ["spokeswomen"],
  ox: ["oxen"],
  die: ["dice"],
  cactus: ["cacti", "cactuses"],
  octopus: ["octopi", "octopuses"],
  fungus: ["fungi", "funguses"],
  alumnus: ["alumni"],
  focus: ["foci", "focuses"],
  nucleus: ["nuclei"],
  radius: ["radii", "radiuses"],
  bus: ["buses", "busses"],
  quiz: ["quizzes"],
  mango: ["mangoes", "mangos"],
  hero: ["heroes"],
  volcano: ["volcanoes", "volcanos"],
  echo: ["echoes"],
  torpedo: ["torpedoes"],
  mosquito: ["mosquitoes", "mosquitos"],
  tornado: ["tornadoes", "tornados"],
  buffalo: ["buffaloes", "buffalos"],
  domino: ["dominoes", "dominos"],
  flamingo: ["flamingoes", "flamingos"],
  halo: ["haloes", "halos"],
  zero: ["zeroes", "zeros"],
  avocado: ["avocadoes", "avocados"],
  potato: ["potatoes"],
  tomato: ["tomatoes"],
  antenna: ["antennae", "antennas"],
  larva: ["larvae"],
  crisis: ["crises"],
  oasis: ["oases"],
  thesis: ["theses"],
  analysis: ["analyses"],
  index: ["indices", "indexes"],
  appendix: ["appendices", "appendixes"],
  matrix: ["matrices", "matrixes"],
  phenomenon: ["phenomena"],
  criterion: ["criteria"],
  bacterium: ["bacteria"],
};
const irregularPlural = new Map();
const irregularSingular = new Map();
for (const [singular, plurals] of Object.entries(irregularForms)) {
  irregularPlural.set(singular, plurals[0]);
  for (const form of plurals) irregularSingular.set(form, singular);
}

function splitTail(word) {
  const i = word.lastIndexOf(" ");
  return i < 0 ? ["", word] : [word.slice(0, i + 1), word.slice(i + 1)];
}
function singularize(word) {
  const [head, tail] = splitTail(word);
  return head + (irregularSingular.get(tail) ?? tail);
}
function compact(word) {
  return word.replace(/\s+/g, "");
}

// Match common and irregular English plurals in either direction, plus
// spaced/closed compounds (e.g. "ice cream" vs "icecream"). Do not stem
// arbitrary words or fuzzy-match guesses with similar spellings.
export function plural(word) {
  const [head, tail] = splitTail(word);
  if (irregularPlural.has(tail)) return head + irregularPlural.get(tail);
  if (/[^aeiou]y$/.test(tail)) return head + tail.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh)$/.test(tail)) return head + tail + "es";
  return head + tail + "s";
}
function eqOrPlural(a, b) {
  return a === b || plural(a) === b || plural(b) === a;
}
export function sameAnswer(a, b) {
  const x = key(a),
    y = key(b);
  if (!x || !y) return x === y;
  if (eqOrPlural(x, y)) return true;
  const sx = singularize(x),
    sy = singularize(y);
  if (eqOrPlural(sx, sy)) return true;
  const cx = compact(sx),
    cy = compact(sy);
  if (eqOrPlural(cx, cy)) return true;
  return eqOrPlural(singularize(cx), singularize(cy));
}

// Keep the eight stable quick-pick IDs. Extra IDs depend only on the text,
// never the order in which people locked in.
export function ballot(quick, choices) {
  const words = [...quick];
  const picks = {};
  const entries = Object.entries(choices).sort((a, b) =>
    String(a[1]).localeCompare(String(b[1]), "en"),
  );
  for (const [id, choice] of entries) {
    if (typeof choice === "number") picks[id] = choice;
    else {
      const i = words.findIndex((word) => sameAnswer(word, choice));
      picks[id] = i < 0 ? words.push(choice) - 1 : i;
    }
  }
  return { words, picks };
}

// Keep IDs stable for marks already on the host's screen. Each group takes
// the first ID as its representative, including for older reveal clients.
export function combine({ words, picks }, groups = []) {
  if (!groups.length) return { words, picks };
  const labels = [...words],
    ids = { ...picks };
  for (const group of groups) {
    labels[group[0]] = group.map((i) => words[i]).join(" / ");
    for (const seat in ids) if (group.includes(ids[seat])) ids[seat] = group[0];
  }
  return { words: labels, picks: ids };
}

// Used by the authoritative table and by local rehearsal. One answer can
// transfer just one point. The tempo bonus is independent of those transfers.
export function settle(lineup, speaker, picks, heard, count, seconds) {
  const delta = Object.fromEntries(lineup.map((id) => [id, 0]));
  const bonus = seconds === 5 && count === 3 ? 1 : 0;
  delta[speaker] = count + bonus;
  for (const word of heard) {
    const hits = lineup.filter((id) => picks[id] === word);
    if (hits.length === 1) {
      delta[hits[0]]++;
      delta[speaker]--;
    }
  }
  return { heard, count, delta, bonus };
}

// Also explains old, already scored rounds with no bonus field.
export function awards({ result, lineup, picks }) {
  const { heard, count } = result;
  const rows = [...new Set([...heard, ...Object.values(picks)])].map((word) => {
    const ids = lineup.filter((id) => picks[id] === word);
    const kind = !heard.includes(word)
      ? "miss"
      : ids.length === 1
        ? "steal"
        : ids.length
          ? "split"
          : "safe";
    return { word, ids, kind, points: kind === "miss" ? 0 : 1 };
  });
  if (count > heard.length)
    rows.splice(heard.length, 0, {
      kind: "other",
      points: count - heard.length,
    });
  if (result.bonus) rows.push({ kind: "bonus", points: result.bonus });
  return rows;
}
