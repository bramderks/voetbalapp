export type MatchPlayer = { id: number; name: string; strengths?: string[]; developmentPoints?: string[]; isStarPlayer?: boolean; skillRating?: number };
export type MatchSettings = { halves: number; minutesPerHalf: number; onField: number; intervalMinutes: number; priority: "balanced" | "strongest" | "development"; rotateKeeper: boolean; keeperRotationMinutes: number; keeperIds: number[]; fixedPairs?: Array<{ incoming: number; outgoing: number }> };
export type MatchSlot = { minute: number; outgoing: number[]; incoming: number[]; onField: number[]; keeperId: number | null };
