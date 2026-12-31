import { isOff } from '../meetings/states';
import type { Piece } from '../meetings/week';

/** From and to are minutes from the start of the day. */
export interface Span {
  from: number;
  to: number;
}

const HOUR = 60;
const QUARTER = 15;
const SHORTEST_GAP = 30;

export function greeting(time: string): string {
  const part = time < '11' ? 'sáng' : time < '13' ? 'trưa' : time < '18' ? 'chiều' : 'tối';
  return `Chào buổi ${part}`;
}

/** The hours to draw: a working day, and more when a meeting is earlier or later. */
export const dayWindow = (pieces: Span[]): readonly [from: number, to: number] => [
  Math.min(7 * HOUR, ...pieces.map(({ from }) => Math.floor(from / HOUR) * HOUR)),
  Math.max(19 * HOUR, ...pieces.map(({ to }) => Math.ceil(to / HOUR) * HOUR)),
];

/** The time left between meetings that is long enough to book, on whole quarters. */
export function gapsOf(
  pieces: Piece[],
  now: number,
  [first, last]: readonly [number, number],
): Span[] {
  const busy = pieces.filter(({ meeting }) => !isOff(meeting));
  const gaps: Span[] = [];
  let free = Math.max(first, now);
  for (const { from, to } of [...busy, { from: last, to: last }]) {
    const gap = {
      from: Math.ceil(free / QUARTER) * QUARTER,
      to: Math.floor(from / QUARTER) * QUARTER,
    };
    if (gap.to - gap.from >= SHORTEST_GAP) gaps.push(gap);
    free = Math.max(free, to);
  }
  return gaps;
}

export const minutesPerDay = (pieces: Piece[]) =>
  pieces.filter(({ meeting }) => !isOff(meeting)).reduce((sum, { from, to }) => sum + to - from, 0);
