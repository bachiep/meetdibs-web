import { Fragment, type ReactNode } from 'react';

/** Metres: x along the right-hand wall, y along the left-hand wall, z up. */
type Point = readonly [x: number, y: number, z: number];
type Side = 'n' | 's' | 'w' | 'e';

export interface RoomLook {
  hue: number;
  capacity: number;
  /** Names of the types, as the API gives them; ones without a drawing are left out. */
  equipment: string[];
  /** People on the chairs, at most one on each. */
  seated: number;
}

interface Place {
  x?: number;
  z?: number;
  /** A room in a building takes the size it is given; otherwise the seats decide. */
  width?: number;
  depth?: number;
  height?: number;
  /** The id of the gradient for the light, defined once in the drawing. */
  light: string;
}

const MOST_SEATS = 60;
const LARGEST_TABLE = 16;
const TILT = 0.866;
const SHIRTS = [25, 250, 150, 60, 310, 200, 95, 275, 5, 175, 130, 225];
const SKINS = ['#f0c8a4', '#e3b18a', '#f4d4b6', '#d9a27a'];

export const TV = 'Màn hình TV';
export const PROJECTOR = 'Máy chiếu';
export const SPEAKER = 'Loa hội nghị';
export const WEBCAM = 'Webcam';
export const WHITEBOARD = 'Bảng trắng';

export const colour = (l: number, c: number, h: number) => `oklch(${l} ${c} ${h})`;
const short = (n: number) => n.toFixed(2);

/** Draws in space, seen from above at an angle, with the room's corner at x, z. */
export function painter(ox: number, oz: number) {
  const at = (x: number, y: number, z: number) =>
    [(x + ox - y) * TILT, (x + ox + y) * 0.5 - z - oz] as const;
  const flat = (points: readonly Point[], fill: string, stroke?: string) => (
    <polygon
      points={points
        .map((point) =>
          at(...point)
            .map(short)
            .join(),
        )
        .join(' ')}
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke && 0.09}
    />
  );
  const box = (
    [x, y, z]: Point,
    [w, d, h]: Point,
    [top, left, right]: readonly [string, string, string],
  ) => (
    <>
      {flat(
        [
          [x, y + d, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ],
        left,
      )}
      {flat(
        [
          [x + w, y, z],
          [x + w, y + d, z],
          [x + w, y + d, z + h],
          [x + w, y, z + h],
        ],
        right,
      )}
      {flat(
        [
          [x, y, z + h],
          [x + w, y, z + h],
          [x + w, y + d, z + h],
          [x, y + d, z + h],
        ],
        top,
      )}
    </>
  );
  return { at, flat, box };
}
type Painter = ReturnType<typeof painter>;

function person({ at }: Painter, x: number, y: number, index: number) {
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
        fill="#2b2420"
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

function chair(paint: Painter, side: Side, x: number, y: number, hue: number, sitting: ReactNode) {
  const cloth = [colour(0.7, 0.13, hue), colour(0.58, 0.13, hue), colour(0.5, 0.12, hue)] as const;
  const [bx, by, bw, bd] = BACKS[side];
  const back = paint.box([x + bx, y + by, 0.4], [bw, bd, 0.85], cloth);
  const isBackBehind = side === 'n' || side === 'w';
  return (
    <g data-seat={sitting ? 'taken' : 'free'}>
      {paint.box([x - 0.07, y - 0.07, 0], [0.14, 0.14, 0.36], ['#777', '#666', '#555'])}
      {isBackBehind && back}
      {paint.box([x - 0.36, y - 0.36, 0.36], [0.72, 0.72, 0.14], cloth)}
      {sitting}
      {!isBackBehind && back}
    </g>
  );
}

const METAL = ['#4a5059', '#2c3037', '#1c1f24'] as const;
const LEGS = ['#ddd', '#b9b2a8', '#a49d92'] as const;
const WOOD = [colour(0.93, 0.03, 70), colour(0.78, 0.06, 65), colour(0.7, 0.06, 60)] as const;

/** Up to 16 seats go around one table, more in rows towards the front. */
function measure(capacity: number) {
  const seats = Math.min(capacity, MOST_SEATS);
  const isTable = seats <= LARGEST_TABLE;
  // From 5 seats, one at each end of the table.
  const ends = isTable && seats > 4 ? 2 : 0;
  const perSide = Math.ceil((seats - ends) / 2);
  const table = perSide * 1.12 + 0.5;
  const columns = seats > 30 ? 12 : 10;
  const rows = Math.ceil(seats / columns);
  return {
    seats,
    isTable,
    ends,
    perSide,
    table,
    columns,
    rows,
    width: isTable ? table + (ends ? 4.6 : 3.6) : rows * 1.35 + 4,
    depth: isTable ? 6.2 : columns * 0.95 + 2,
  };
}

/** The corners of the drawing for a room that decides its own size. */
export function frameOf(capacity: number, height = 3.5) {
  const { width, depth } = measure(capacity);
  const left = -depth * TILT - 0.3;
  const right = width * TILT + 0.3;
  const top = -height - 1.1;
  const bottom = (width + depth) / 2 + 0.6;
  // Small rooms look smaller than large ones.
  const w = Math.max(right - left, 13.4);
  const h = Math.max(bottom - top, 11.4);
  return [(left + right - w) / 2, (top + bottom - h) / 2, w, h].map(short).join(' ');
}

/** A room cut open: two walls, its seats and its equipment. No image files, only its own data. */
export function roomShapes(look: RoomLook, place: Place) {
  const { hue, equipment, seated } = look;
  const size = measure(look.capacity);
  const { seats, isTable, ends, perSide, table, columns, rows } = size;
  const {
    x: ox = 0,
    z: oz = 0,
    width: W = size.width,
    depth: D = size.depth,
    height: H = 3.5,
  } = place;
  const isAlone = place.width === undefined;
  const paint = painter(ox, oz);
  const { at, flat, box } = paint;
  const middle = D / 2;
  const k = (l: number, c: number) => colour(l, c, hue);
  const device = (type: string, drawing: ReactNode) =>
    equipment.includes(type) && <g data-device={type}>{drawing}</g>;
  const seat = (side: Side, x: number, y: number, index: number) => (
    <Fragment key={index}>
      {chair(paint, side, x, y, hue, index < seated && person(paint, x, y, index))}
    </Fragment>
  );
  const glow = (x: number, y: number, rx: number, ry: number) => (
    <ellipse
      data-glow
      cx={short(x)}
      cy={short(y)}
      rx={short(rx)}
      ry={short(ry)}
      fill={`url(#${place.light})`}
      opacity=".6"
    />
  );

  const windowCount = Math.max(1, Math.floor((W - 1.6) / 2.3));
  const windowGap = (W - windowCount * 1.55) / (windowCount + 1);
  const windows = Array.from({ length: windowCount }, (_, i) => {
    const x = windowGap + i * (1.55 + windowGap);
    return (
      <Fragment key={i}>
        {flat(
          [
            [x, 0, 1.2],
            [x + 1.55, 0, 1.2],
            [x + 1.55, 0, 2.8],
            [x, 0, 2.8],
          ],
          colour(0.97, 0.03, 230),
          '#fff',
        )}
        {flat(
          [
            [x + 0.2, 0, 1.3],
            [x + 0.6, 0, 1.3],
            [x + 1.3, 0, 2.7],
            [x + 0.9, 0, 2.7],
          ],
          'rgb(180 215 245 / 55%)',
        )}
      </Fragment>
    );
  });

  // The screen on the left-hand wall: a wide white one for a projector, otherwise the TV.
  const isBeam = equipment.includes(PROJECTOR);
  const screenWidth = isBeam ? Math.min(D - 1.6, 4.4) : 2.7;
  const [low, high] = isBeam ? [1, 3.05] : [1.25, 2.75];
  const onWall = (a: number, b: number, z1: number, z2: number, x: number, fill: string) =>
    flat(
      [
        [x, middle + a, z1],
        [x, middle + b, z1],
        [x, middle + b, z2],
        [x, middle + a, z2],
      ],
      fill,
    );
  const half = screenWidth / 2;
  const screen = device(
    isBeam ? PROJECTOR : TV,
    <>
      {onWall(
        -half - 0.12,
        half + 0.12,
        low - 0.12,
        high + 0.12,
        0.05,
        isBeam ? '#fff' : '#15181d',
      )}
      {onWall(-half, half, low, high, 0.07, '#23272e')}
      <g data-glow>
        {onWall(-half, half, low, high, 0.07, k(0.94, 0.04))}
        {onWall(-half + 0.3, 0.1, high - 0.45, high - 0.31, 0.08, k(0.55, 0.15))}
        {onWall(-half + 0.3, half - 0.5, high - 0.8, high - 0.68, 0.08, k(0.8, 0.06))}
        {onWall(-half + 0.3, half - 1, high - 1.08, high - 0.96, 0.08, k(0.8, 0.06))}
      </g>
    </>,
  );

  const board = W - 2.3;
  const plantAt = at(0.75, 0.75, 0.62);
  const leaf = (dx: number, turn: number, l: number) => (
    <ellipse
      cx={short(plantAt[0] + dx)}
      cy={short(plantAt[1] - 0.45)}
      rx=".18"
      ry=".6"
      fill={colour(l, 0.12, 150)}
      transform={`rotate(${turn} ${short(plantAt[0] + dx)} ${short(plantAt[1] - 0.1)})`}
    />
  );

  return (
    <>
      {box([0, 0, -0.35], [W, D, 0.35], [k(0.86, 0.05), k(0.7, 0.07), k(0.62, 0.07)])}
      {flat(
        [
          [0, 0, 0],
          [0, D, 0],
          [0, D, H],
          [0, 0, H],
        ],
        k(0.9, 0.055),
      )}
      {flat(
        [
          [0, 0, 0],
          [W, 0, 0],
          [W, 0, H],
          [0, 0, H],
        ],
        k(0.95, 0.035),
      )}
      {flat(
        [
          [0, 0, H],
          [0, D, H],
          [-0.18, D, H],
          [-0.18, -0.18, H],
          [W, -0.18, H],
          [W, 0, H],
        ],
        k(0.8, 0.07),
      )}
      {windows}
      {isTable &&
        flat(
          [
            [1.5, 1, 0],
            [W - 1, 1, 0],
            [W - 1, D - 1, 0],
            [1.5, D - 1, 0],
          ],
          k(0.8, 0.085),
        )}
      {screen}
      {device(WEBCAM, box([0.05, middle - 0.28, high + 0.12], [0.3, 0.56, 0.24], METAL))}
      {device(
        WHITEBOARD,
        <>
          {box([board, 0.5, 0.1], [1.9, 0.1, 2.3], ['#cfd4da', '#9aa1ab', '#aeb4bd'])}
          {flat(
            [
              [board + 0.1, 0.61, 0.5],
              [board + 1.8, 0.61, 0.5],
              [board + 1.8, 0.61, 2.3],
              [board + 0.1, 0.61, 2.3],
            ],
            '#fff',
          )}
          {flat(
            [
              [board + 0.35, 0.62, 1.8],
              [board + 1.3, 0.62, 1.8],
              [board + 1.3, 0.62, 1.92],
              [board + 0.35, 0.62, 1.92],
            ],
            k(0.6, 0.15),
          )}
        </>,
      )}
      {isAlone && (
        <>
          {box([0.51, 0.5, 0], [0.48, 0.48, 0.55], ['#fff', '#e3e3e3', '#cfcfcf'])}
          {leaf(0, 0, 0.5)}
          {leaf(-0.12, -34, 0.56)}
          {leaf(0.12, 34, 0.64)}
        </>
      )}
      {isTable ? aroundTable() : inRows()}
    </>
  );

  function aroundTable() {
    const tx = (W - table) / 2 + (ends ? 0.2 : 0.35);
    const ty = middle - 0.95;
    const centre = tx + table / 2;
    const step = table / perSide;
    // People take turns on both sides, so that a few of them face each other.
    const far: [Side, number, number, number][] = [];
    const near: [Side, number, number, number][] = [];
    let next = 0;
    for (let i = 0; i < perSide; i++) {
      far.push(['n', tx + step * (i + 0.5), ty - 0.55, next++]);
      if (next < seats - ends) near.push(['s', tx + step * (i + 0.5), ty + 2.45, next++]);
    }
    if (ends) {
      far.push(['w', tx - 0.6, middle, next++]);
      near.push(['e', tx + table + 0.6, middle, next++]);
    }
    // What is further away is painted first.
    const chairs = (list: typeof far) =>
      list.toSorted((a, b) => a[1] + a[2] - b[1] - b[2]).map((one) => seat(...one));
    const [lx, ly] = at(centre, middle, H + 0.1);
    return (
      <>
        {chairs(far)}
        {box([tx + 0.25, middle - 0.3, 0], [0.4, 0.6, 0.85], LEGS)}
        {box([tx + table - 0.65, middle - 0.3, 0], [0.4, 0.6, 0.85], LEGS)}
        {box([tx, ty, 0.85], [table, 1.9, 0.16], WOOD)}
        {glow(lx, at(centre, middle, 1)[1], table * 0.5 + 0.7, table * 0.27 + 0.4)}
        {device(SPEAKER, box([centre - 0.75, middle - 0.25, 1.01], [0.5, 0.5, 0.18], METAL))}
        {device(
          PROJECTOR,
          box(
            [centre + 0.15, middle - 0.35, 1.01],
            [0.75, 0.65, 0.3],
            ['#fff', '#d7dbe0', '#c2c7ce'],
          ),
        )}
        {chairs(near)}
        <path
          d={`M${short(lx)} ${short(ly - 1.5)}V${short(ly - 0.35)}`}
          stroke="#6b7078"
          strokeWidth=".07"
        />
        <path d={`M${short(lx - 0.75)} ${short(ly)}q.75 -.85 1.5 0z`} fill="#3b3f46" />
        <ellipse data-glow cx={short(lx)} cy={short(ly)} rx=".75" ry=".17" fill="#ffe08a" />
      </>
    );
  }

  function inRows() {
    const step = (D - 1.4) / columns;
    const [lx, ly] = at(W / 2, middle, 0);
    return (
      <>
        {box([0.7, middle - 1.9, 0], [1.3, 3.8, 0.3], WOOD)}
        {device(SPEAKER, box([0.9, middle - 1.6, 0.3], [0.5, 0.5, 1.2], METAL))}
        {box(
          [1.1, middle + 0.9, 0.3],
          [0.5, 0.6, 1.1],
          [k(0.7, 0.13), k(0.58, 0.13), k(0.5, 0.12)],
        )}
        {glow(lx, ly, (W + D) * 0.38, (W + D) * 0.21)}
        {Array.from({ length: seats }, (_, i) =>
          seat(
            'e',
            3.2 + Math.floor(i / columns) * ((W - 4.2) / (rows - 1)),
            0.7 + step * ((i % columns) + 0.5),
            i,
          ),
        )}
      </>
    );
  }
}

/** The light of a lamp; `roomShapes` refers to it by `id`. */
export const LampLight = ({ id }: { id: string }) => (
  <defs>
    <radialGradient id={id}>
      <stop stopColor="#fff3c9" stopOpacity=".95" />
      <stop offset="1" stopColor="#ffd97a" stopOpacity="0" />
    </radialGradient>
  </defs>
);
