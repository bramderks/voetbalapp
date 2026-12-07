import type { MatchPlayer, MatchSettings, MatchSlot } from "./match-schedule-types";

export function buildFairMatchSchedule(players: MatchPlayer[], starters: number[], settings: MatchSettings): MatchSlot[] {
  const total = settings.halves * settings.minutesPerHalf;
  const interval = Math.max(1, settings.intervalMinutes);
  const count = Math.min(settings.onField, players.length);
  const ids = new Set(players.map(player => player.id));
  const minutes = new Map(players.map(player => [player.id, 0]));
  const played = new Set<number>();
  const rested = new Set<number>();
  const result: MatchSlot[] = [];
  let previous: number[] = [];

  const keeperAt = (minute: number) => settings.rotateKeeper && settings.keeperIds.length
    ? settings.keeperIds[Math.floor(minute / Math.max(1, settings.keeperRotationMinutes)) % settings.keeperIds.length]
    : settings.keeperIds[0] ?? null;

  for (let minute = 0; minute < total; minute += interval) {
    const rawKeeper = keeperAt(minute);
    const keeperId = rawKeeper && ids.has(rawKeeper) ? rawKeeper : null;
    const outfieldCount = Math.max(0, count - (keeperId ? 1 : 0));
    const ordered = players.filter(player => player.id !== keeperId).sort((a, b) => {
      const am = minutes.get(a.id) ?? 0;
      const bm = minutes.get(b.id) ?? 0;
      const aUnplayed = played.has(a.id) ? 0 : 1;
      const bUnplayed = played.has(b.id) ? 0 : 1;
      if (aUnplayed !== bUnplayed) return bUnplayed - aUnplayed;
      const aNeedsRest = previous.includes(a.id) && !rested.has(a.id) ? 1 : 0;
      const bNeedsRest = previous.includes(b.id) && !rested.has(b.id) ? 1 : 0;
      if (aNeedsRest !== bNeedsRest) return aNeedsRest - bNeedsRest;
      // Speeltijd blijft leidend; bij een klein verschil krijgt de sterspeler voorrang.
      if (Math.abs(am - bm) > interval) return am - bm;
      if (Boolean(a.isStarPlayer) !== Boolean(b.isStarPlayer)) return Number(Boolean(b.isStarPlayer)) - Number(Boolean(a.isStarPlayer));
      const skill = (b.skillRating ?? 3) - (a.skillRating ?? 3);
      if (settings.priority === "development") return (b.developmentPoints?.length ?? 0) - (a.developmentPoints?.length ?? 0) || am - bm || skill;
      if (settings.priority === "strongest") return skill || am - bm;
      return am - bm || skill;
    });

    let outfield = ordered.slice(0, outfieldCount).map(player => player.id);
    if (minute === 0) {
      const preferred = starters.filter(id => ids.has(id) && id !== keeperId);
      outfield = [...new Set(preferred)].slice(0, outfieldCount);
      for (const player of ordered) {
        if (outfield.length >= outfieldCount) break;
        if (!outfield.includes(player.id)) outfield.push(player.id);
      }
    }
    for (const pair of settings.fixedPairs ?? []) {
      if (previous.includes(pair.outgoing) && ids.has(pair.incoming) && !outfield.includes(pair.incoming)) {
        const replaceIndex = outfield.indexOf(pair.outgoing) >= 0 ? outfield.indexOf(pair.outgoing) : outfield.findIndex(id => previous.includes(id));
        if (replaceIndex >= 0) outfield[replaceIndex] = pair.incoming;
      }
    }
    const onField = keeperId ? [keeperId, ...outfield] : outfield;
    const outgoing = previous.filter(id => !onField.includes(id));
    outgoing.forEach(id => rested.add(id));
    const incoming = onField.filter(id => !previous.includes(id));
    result.push({ minute, outgoing, incoming, onField, keeperId });
    const duration = Math.min(interval, total - minute);
    for (const id of onField) {
      minutes.set(id, (minutes.get(id) ?? 0) + duration);
      played.add(id);
    }
    previous = onField;
  }
  return result;
}
