export type Sky = 'day' | 'dusk' | 'night';

/** What a window shows at a time in Vietnam, such as `16:30`. */
export function skyAt(time: string): Sky {
  if (time < '06:00' || time >= '18:15') return 'night';
  return time < '07:30' || time >= '16:30' ? 'dusk' : 'day';
}

/** Three sides of a thing: top, left, right. */
const OAK = ['#ecd3ae', '#c79f6d', '#b48a58'] as const;
const WALNUT = ['#b98a62', '#8a5f3e', '#744d31'] as const;
const CHALK = ['#fdfcfa', '#d9d6d0', '#c4c0b9'] as const;

/**
 * The furniture of a room. The walls take the colour of the room; `chair` and `rug` say how far
 * around the circle theirs are from it.
 */
export interface Look {
  chair: number;
  rug: number;
  floor: 'boards' | 'carpet' | 'stone';
  wall: 'slats' | 'half' | 'plain';
  table: readonly [string, string, string];
  extra: 'arch' | 'leaf' | 'shelf';
}

export const looks: readonly Look[] = [
  { chair: -65, rug: 105, floor: 'boards', wall: 'slats', table: WALNUT, extra: 'arch' },
  { chair: -140, rug: 15, floor: 'carpet', wall: 'half', table: OAK, extra: 'shelf' },
  { chair: -70, rug: -5, floor: 'boards', wall: 'plain', table: CHALK, extra: 'leaf' },
  { chair: -155, rug: 15, floor: 'stone', wall: 'half', table: OAK, extra: 'shelf' },
  { chair: 55, rug: 5, floor: 'carpet', wall: 'slats', table: CHALK, extra: 'arch' },
  { chair: 105, rug: 15, floor: 'stone', wall: 'plain', table: WALNUT, extra: 'shelf' },
];

/** The same colour always gives the same furniture, so nothing has to be stored. */
export const lookOf = (hue: number): Look => looks[Math.floor((hue / 360) * looks.length)]!;
