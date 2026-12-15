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
