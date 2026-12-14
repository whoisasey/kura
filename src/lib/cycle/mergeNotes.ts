type NoteDay = { day: number; symptoms: string[]; flow?: string };

const parse = (notes?: string | null): NoteDay[] => {
  try {
    const parsed: unknown = JSON.parse(notes ?? "[]");
    return Array.isArray(parsed) ? (parsed as NoteDay[]) : [];
  } catch {
    return [];
  }
};

// Combines two sets of daily notes for one period: symptoms are pooled, the newer flow wins.
export const mergeNotes = (older: string | null, newer: string): string => {
  const days = new Map<number, NoteDay>();
  for (const entry of [...parse(older), ...parse(newer)]) {
    const prev = days.get(entry.day);
    days.set(entry.day, {
      ...prev,
      ...entry,
      symptoms: [...new Set([...(prev?.symptoms ?? []), ...entry.symptoms])],
    });
  }
  return JSON.stringify([...days.values()].sort((a, b) => a.day - b.day));
};
