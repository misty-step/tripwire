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

// Match common English plurals in either direction. Do not stem arbitrary
// words or fuzzy-match guesses with similar spellings.
export function plural(word) {
  if (/[^aeiou]y$/.test(word)) return word.slice(0, -1) + "ies";
  if (/(s|x|z|ch|sh|tomato|potato)$/.test(word)) return word + "es";
  return word + "s";
}
export function sameAnswer(a, b) {
  const x = key(a),
    y = key(b);
  return x === y || plural(x) === y || plural(y) === x;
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
