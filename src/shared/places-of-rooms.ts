export interface PlaceGroup<R> {
  /** Null for the rooms without a place. */
  name: string | null;
  rooms: R[];
}

const order = new Intl.Collator('vi', { numeric: true });

/** Rooms by the words typed as their place, in the order of the floors; the rest comes last. */
export function groupByPlace<R extends { location: string | null }>(rooms: R[]): PlaceGroup<R>[] {
  const groups = new Map<string, PlaceGroup<R>>();
  for (const room of rooms) {
    const words = room.location?.trim().replace(/\s+/g, ' ') ?? '';
    const key = words.toLocaleLowerCase('vi');
    const name = words ? words[0]!.toLocaleUpperCase('vi') + words.slice(1) : null;
    const group = groups.get(key) ?? { name, rooms: [] };
    group.rooms.push(room);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) =>
    a.name === null ? 1 : b.name === null ? -1 : order.compare(a.name, b.name),
  );
}
