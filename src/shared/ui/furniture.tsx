import type { ReactNode } from 'react';
import { colour, onBack, onFloor, onLeft, short, type Painter } from './iso';
import type { Sky } from './room-look';

export type Side = 'n' | 's' | 'w' | 'e';

const SHIRTS = [25, 250, 150, 60, 310, 200, 95, 275, 5, 175, 130, 225];
const SKINS = ['#f0c8a4', '#e3b18a', '#f4d4b6', '#c98f68'];
const HAIR = ['#2b2420', '#4a3226', '#1d1a1a'];

export function person({ at }: Painter, x: number, y: number, index: number) {
  const [a, b] = at(x, y, 0.5);
  return (
    // Everyone sits down a moment after the one before.
    <g data-person style={{ animationDelay: `${Math.min(index, 24) * 28}ms` }}>
      <path
        d={`M${short(a - 0.36)} ${short(b)}v-.72a.36 .36 0 0 1 .72 0v.72a.36 .17 0 0 1 -.72 0z`}
        fill={colour(0.62, 0.13, SHIRTS[index % SHIRTS.length]!)}
      />
      <circle cx={short(a)} cy={short(b - 1.32)} r=".3" fill={SKINS[index % SKINS.length]} />
      <path
        d={`M${short(a - 0.31)} ${short(b - 1.32)}a.31 .33 0 0 1 .62 -.03q-.32 -.16 -.62 .03z`}
        fill={HAIR[index % HAIR.length]}
      />
    </g>
  );
}

const BACKS: Record<Side, readonly [x: number, y: number, w: number, d: number]> = {
  n: [-0.36, -0.44, 0.72, 0.12],
  s: [-0.36, 0.32, 0.72, 0.12],
  w: [-0.44, -0.36, 0.12, 0.72],
  e: [0.32, -0.36, 0.12, 0.72],
};

export function chair(
  { flats }: Painter,
  side: Side,
  x: number,
  y: number,
  hue: number,
  sitting: ReactNode,
) {
  const [bx, by, bw, bd] = BACKS[side];
  // Seat and back, each with a top, a left and a right face. The seat stands on one leg.
  const seat = [x - 0.36, x + 0.36, y - 0.36, y + 0.36] as const;
  const back = [x + bx, x + bx + bw, y + by, y + by + bd] as const;
  const faces = ([x1, x2, y1, y2]: typeof seat, low: number, high: number) =>
    [
      onFloor(x1, x2, y1, y2, high),
      onBack(x1, x2, low, high, y2),
      onLeft(y1, y2, low, high, x2),
    ] as const;
  const [seatTop, seatLeft, seatRight] = faces(seat, 0.36, 0.5);
  const [backTop, backLeft, backRight] = faces(back, 0.5, 1.25);
  const [top, left, right] = [
    colour(0.7, 0.13, hue),
    colour(0.58, 0.13, hue),
    colour(0.5, 0.12, hue),
  ];
  const leg = flats([onBack(x - 0.07, x + 0.07, 0, 0.36, y)], '#666');
  const isBackBehind = side === 'n' || side === 'w';
  return (
    <g data-seat={sitting ? 'taken' : 'free'}>
      {leg}
      {isBackBehind ? (
        <>
          {flats([seatLeft, backLeft], left)}
          {flats([seatRight, backRight], right)}
          {flats([seatTop, backTop], top)}
          {sitting}
        </>
      ) : (
        <>
          {flats([seatTop], top)}
          {sitting}
          {flats([seatLeft, backLeft], left)}
          {flats([seatRight, backRight], right)}
          {flats([backTop], top)}
        </>
      )}
    </g>
  );
}

const LEAVES: readonly [lean: number, light: number, up: number][] = [
  [-48, 0.5, 0.75],
  [48, 0.56, 0.75],
  [-22, 0.58, 0.95],
  [24, 0.64, 0.95],
  [0, 0.52, 1.05],
];
export function plant({ at, drum }: Painter, x: number, y: number) {
  const [a, b] = at(x, y, 0.6);
  return (
    <>
      {drum([x, y, 0], 0.3, 0.6, ['#6b4a32', '#e9e4dc'])}
      {LEAVES.map(([lean, light, up]) => (
        <ellipse
          key={lean}
          cx={short(a)}
          cy={short(b - up * 0.8)}
          rx=".18"
          ry=".62"
          fill={colour(light, 0.11, 148)}
          transform={`rotate(${lean} ${short(a)} ${short(b)})`}
        />
      ))}
    </>
  );
}

export function lamp({ at }: Painter, x: number, y: number, z: number) {
  const [a, b] = at(x, y, z);
  return (
    <>
      <path
        d={`M${short(a)} ${short(b - 1)}V${short(b - 0.35)}`}
        stroke="#6b7078"
        strokeWidth=".07"
      />
      <path d={`M${short(a - 0.75)} ${short(b)}q.75 -.85 1.5 0z`} fill="#3b3f46" />
      <ellipse data-glow cx={short(a)} cy={short(b)} rx=".75" ry=".17" fill="#ffe08a" />
    </>
  );
}

const BOOKS = [30, 200, 85, 150, 340];
/** Against the back wall, 1.8 metres wide. */
export function bookshelf({ box, flats }: Painter, x: number) {
  const books = BOOKS.map((): ReturnType<typeof onBack>[] => []);
  const holes = [0, 1, 2, 3].map((shelf) => {
    const z = 0.15 + shelf * 0.62;
    let from = x + 0.14;
    for (let i = 0; from < x + 1.55; i++) {
      const width = 0.12 + ((i * 7 + shelf * 5) % 4) * 0.035;
      const kind = (i + shelf) % 5;
      // A gap now and then: nobody fills every shelf.
      if (kind !== 3) {
        const height = 0.3 + ((i * 5 + shelf * 3) % 4) * 0.055;
        books[kind]!.push(onBack(from, from + width, z, z + height, 0.52));
      }
      from += width + 0.03;
    }
    return onBack(x + 0.09, x + 1.71, z, z + 0.52, 0.51);
  });
  return (
    <>
      {box([x, 0.02, 0], [1.8, 0.48, 2.65], ['#d9b98f', '#a97f52', '#94693f'])}
      {flats(holes, '#6d4a2c')}
      {books.map(
        (faces, i) =>
          faces.length > 0 && <g key={BOOKS[i]}>{flats(faces, colour(0.72, 0.1, BOOKS[i]!))}</g>,
      )}
    </>
  );
}

const SKIES: Record<Sky, readonly [sky: string, town: string, onFloor: string]> = {
  day: ['#cfe8fb', '#a9cbe6', '#fffbe8'],
  dusk: ['#ffd3a1', '#e2a27c', '#ffc47d'],
  night: ['#26345c', '#17203d', ''],
};
const TOWN = [
  [0, 0.42, 0.7],
  [0.3, 0.55, 1.1],
  [0.62, 0.9, 0.55],
] as const;
/** Windows between two points of the back wall, and the light they let in. */
export function windows({ flats }: Painter, from: number, to: number, end: number, sky: Sky) {
  const [low, high] = [1.25, 2.9];
  const count = Math.max(1, Math.floor((to - from) / 2.5));
  const room = (to - from) / count;
  const width = Math.min(1.8, room - 0.4);
  const all = Array.from({ length: count }, (_, i) => from + room * i + (room - width) / 2);
  const [air, town, light] = SKIES[sky];
  const houses = all.flatMap((a) =>
    TOWN.map(([b, c, up]) => onBack(a + width * b, a + width * c, low, low + up)),
  );
  return (
    <>
      {light &&
        flats(
          all.map((a) => {
            const [near, far] = [Math.min(end, a + 1.5), Math.min(end, a + width + 1.5)];
            return [
              [a, 0.4, 0],
              [a + width, 0.4, 0],
              [far, 3, 0],
              [near, 3, 0],
            ];
          }),
          light,
          0.5,
        )}
      {flats(
        all.map((a) => onBack(a - 0.1, a + width + 0.1, low - 0.1, high + 0.1)),
        '#fff',
      )}
      {flats(
        all.map((a) => onBack(a, a + width, low, high)),
        air,
      )}
      {flats(houses, town)}
      {sky === 'night' &&
        flats(
          all.flatMap((a) =>
            TOWN.map(([b, , up]) => {
              const [x, z] = [a + width * (b + 0.09), low + up * 0.5];
              return onBack(x, x + width * 0.08, z, z + 0.14);
            }),
          ),
          '#ffd77a',
        )}
      {flats(
        all.map((a) => onBack(a + width / 2 - 0.035, a + width / 2 + 0.035, low, high)),
        '#fff',
      )}
    </>
  );
}
