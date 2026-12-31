import { Fragment, type ReactNode } from 'react';
import { bookshelf, chair, lamp, person, plant, windows, type Side } from './furniture';
import { colour, onBack, onFloor, onLeft, painter, short, TILT, type Point } from './iso';
import { lookOf, type Sky } from './room-look';

export interface RoomData {
  hue: number;
  capacity: number;
  /** Names of the types, as the API gives them; ones without a drawing are left out. */
  equipment: string[];
  /** People on the chairs, at most one on each. */
  seated: number;
  /** What the windows show; by day when left out. */
  sky?: Sky;
}

export interface Place {
  x?: number;
  y?: number;
  z?: number;
  /** A room in a building takes the size it is given; otherwise the seats decide. */
  width?: number;
  depth?: number;
  height?: number;
  /** Between two rooms on a floor there is only a low wall, to look over. */
  isLeftLow?: boolean;
  isBackLow?: boolean;
  /** The id of the gradient for the light, defined once in the drawing. */
  light: string;
}

const MOST_SEATS = 60;
const LARGEST_TABLE = 16;
const ROUND_TABLE = 4;

export const TV = 'Màn hình TV';
export const PROJECTOR = 'Máy chiếu';
export const SPEAKER = 'Loa hội nghị';
export const WEBCAM = 'Webcam';
export const WHITEBOARD = 'Bảng trắng';

const METAL = ['#4a5059', '#2c3037', '#1c1f24'] as const;
const PAPER = '#fff';

/** Up to 16 seats go around one table, more in rows towards the front. */
export function measure(capacity: number) {
  const seats = Math.min(capacity, MOST_SEATS);
  const isTable = seats <= LARGEST_TABLE;
  // From 5 seats, one at each end of the table.
  const ends = isTable && seats > 4 ? 2 : 0;
  const perSide = Math.ceil((seats - ends) / 2);
  const isRound = seats <= ROUND_TABLE;
  const table = isRound ? 2.3 : perSide * 1.12 + 0.5;
  const columns = seats > 30 ? 12 : 10;
  const rows = Math.ceil(seats / columns);
  return {
    seats,
    isTable,
    isRound,
    ends,
    perSide,
    table,
    columns,
    rows,
    width: isTable ? table + (isRound ? 4 : 4.6) : rows * 1.35 + 4,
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

const LOW_WALL = 1.15;

/** The room and how high each of its two walls is. */
function sizeOf(capacity: number, place: Partial<Place>) {
  const size = measure(capacity);
  const { width = size.width, depth = size.depth, height = 3.5 } = place;
  return {
    size,
    W: width,
    D: depth,
    left: place.isLeftLow ? LOW_WALL : height,
    back: place.isBackLow ? LOW_WALL : height,
  };
}

/** Everything the light is taken from while a room is dark. */
export function outlineOf(capacity: number, place: Partial<Place> = {}) {
  const { W, D, left, back } = sizeOf(capacity, place);
  const { flats } = painter(place.x ?? 0, place.z ?? 0, place.y);
  return flats(
    [
      [
        [-0.18, D, left],
        [-0.18, -0.18, left],
        [-0.18, -0.18, back],
        [W, -0.18, back],
        [W, 0, -0.35],
        [W, D, -0.35],
        [0, D, -0.35],
      ],
    ],
    'var(--dark-room)',
  );
}

/** A room cut open: two walls, its seats and its equipment. No image files, only its own data. */
export function roomShapes(room: RoomData, place: Place) {
  const { hue, equipment, seated, sky = 'day' } = room;
  const { size, W, D, left: leftWall, back: backWall } = sizeOf(room.capacity, place);
  const { seats, isTable, isRound, ends, perSide, table, columns, rows } = size;
  const isAlone = place.width === undefined;
  const look = lookOf(hue);
  const paint = painter(place.x ?? 0, place.z ?? 0, place.y);
  const { at, flat, flats, box, disc, drum } = paint;
  const middle = D / 2;
  const around = (turn: number) => (hue + turn + 360) % 360;
  const k = (l: number, c: number) => colour(l, c, hue);
  const cloth = around(look.chair);
  const rug = (l: number, c: number) => colour(l, c, around(look.rug));
  const device = (type: string, drawing: ReactNode) =>
    equipment.includes(type) && <g data-device={type}>{drawing}</g>;
  const seat = (side: Side, x: number, y: number, index: number) => (
    <Fragment key={index}>
      {chair(paint, side, x, y, cloth, index < seated && person(paint, x, y, index))}
    </Fragment>
  );
  const glow = ([x, y, z]: Point, rx: number, ry: number) => {
    const [cx, cy] = at(x, y, z);
    return (
      <ellipse
        data-glow
        cx={short(cx)}
        cy={short(cy)}
        rx={short(rx)}
        ry={short(ry)}
        fill={`url(#${place.light})`}
        opacity=".6"
      />
    );
  };

  // The screen on the left-hand wall: a wide white one for a projector, otherwise the TV.
  const isBeam = equipment.includes(PROJECTOR);
  const half = (isBeam ? Math.min(D - 2.4, 4.2) : 2.7) / 2;
  const [low, high] = isBeam ? [1, 3.05] : [1.25, 2.8];
  const onWall = (a: number, b: number, z1: number, z2: number, x: number, fill: string) =>
    flat(onLeft(middle + a, middle + b, z1, z2, x), fill);
  const screen = device(
    isBeam ? PROJECTOR : TV,
    <>
      {onWall(-half - 0.1, half + 0.1, low - 0.1, high + 0.1, 0.05, isBeam ? '#fff' : '#15181d')}
      {onWall(-half, half, low, high, 0.07, '#23272e')}
      <g data-glow>
        {onWall(-half, half, low, high, 0.07, colour(0.95, 0.03, cloth))}
        {flats(
          [
            onLeft(middle - half + 0.25, middle + 0.1, high - 0.5, high - 0.34, 0.08),
            ...[0.5, 0.75, 0.35, 0.9].map((up, i) => {
              const from = middle - half + 0.3 + i * 0.5;
              return onLeft(from, from + 0.32, low + 0.2, low + 0.2 + up * 0.8, 0.08);
            }),
          ],
          colour(0.6, 0.13, cloth),
        )}
      </g>
    </>,
  );
  const hasBoard = equipment.includes(WHITEBOARD);
  const board = W - 2.4;

  return (
    <>
      {box([0, 0, -0.35], [W, D, 0.35], [floorColour(), '#b9a78f', '#a39079'])}
      {floorPattern()}
      {flat(onLeft(0, D, 0, leftWall), k(0.88, 0.045))}
      {flat(onBack(0, W, 0, backWall), k(0.945, 0.028))}
      {look.wall === 'slats' &&
        !place.isLeftLow &&
        flats(
          Array.from({ length: Math.floor((D - 0.2) / 0.34) }, (_, i) =>
            onLeft(0.18 + i * 0.34, 0.35 + i * 0.34, 0.1, leftWall - 0.12, 0.02),
          ),
          '#c08f5f',
          0.8,
        )}
      {look.wall === 'half' && (
        <>
          {flat(onLeft(0, D, 0, 1.1), k(0.68, 0.075))}
          {flat(onBack(0, W, 0, 1.1), k(0.76, 0.07))}
        </>
      )}
      {flats(
        [
          [
            [0, 0, leftWall],
            [0, D, leftWall],
            [-0.18, D, leftWall],
            [-0.18, -0.18, leftWall],
          ],
          [
            [0, 0, backWall],
            [W, 0, backWall],
            [W, -0.18, backWall],
            [-0.18, -0.18, backWall],
          ],
        ],
        k(0.76, 0.06),
      )}
      {!place.isBackLow &&
        windows(paint, look.extra === 'shelf' && isAlone ? 2.4 : 0.5, W - 0.2, W, sky)}
      {isAlone && extra()}
      {!place.isLeftLow && screen}
      {!place.isLeftLow &&
        device(WEBCAM, box([0.05, middle - 0.28, high + 0.12], [0.3, 0.56, 0.24], METAL))}
      {device(
        WHITEBOARD,
        <>
          {box([board, 0.5, 0.1], [1.9, 0.1, 2.3], ['#cfd4da', '#9aa1ab', '#aeb4bd'])}
          {flat(onBack(board + 0.1, board + 1.8, 0.5, 2.3, 0.61), '#fff')}
          {flats(
            [
              onBack(board + 0.3, board + 1.3, 1.9, 2.02, 0.62),
              onBack(board + 0.3, board + 1.55, 1.6, 1.68, 0.62),
              onBack(board + 0.3, board + 0.9, 1.3, 1.38, 0.62),
            ],
            colour(0.6, 0.15, 260),
          )}
        </>,
      )}
      {isAlone && !hasBoard && plant(paint, W - 0.6, 0.95)}
      {isTable ? aroundTable() : inRows()}
      {/* The whiteboard takes its corner, so it moves to the front. */}
      {isAlone && hasBoard && plant(paint, 0.55, D - 0.55)}
    </>
  );

  function floorColour() {
    return { boards: '#e6c89f', carpet: rug(0.8, 0.035), stone: '#e6e2da' }[look.floor];
  }

  function floorPattern() {
    if (look.floor === 'boards') {
      const boards = Array.from({ length: Math.ceil(D / 0.7) - 1 }, (_, i) => (i + 1) * 0.7);
      return flats(
        boards.map((y) => onFloor(0, W, y, y + 0.04)),
        '#d0ab7e',
      );
    }
    const tiles: ReturnType<typeof onFloor>[] = [];
    for (let i = 0; i * 1.3 < W; i++) {
      for (let j = i % 2; j * 1.3 < D; j += 2) {
        const [x, y] = [i * 1.3, j * 1.3];
        tiles.push(onFloor(x, Math.min(W, x + 1.3), y, Math.min(D, y + 1.3)));
      }
    }
    return flats(tiles, look.floor === 'carpet' ? rug(0.76, 0.04) : '#d8d3c9', 0.55);
  }

  /** Only decoration; none of it looks like equipment. */
  function extra() {
    if (look.extra === 'shelf') return bookshelf(paint, 0.4);
    if (look.extra === 'arch') {
      return (
        <>
          {onWall(-middle + 0.4, -middle + 1.2, 1.5, 2.8, 0.05, PAPER)}
          {onWall(-middle + 0.48, -middle + 1.12, 1.6, 2.1, 0.06, colour(0.7, 0.13, cloth))}
          {onWall(-middle + 0.48, -middle + 0.8, 2.1, 2.6, 0.06, colour(0.82, 0.1, 80))}
        </>
      );
    }
    return (
      <>
        {onWall(-middle + 0.4, -middle + 1.2, 1.5, 2.8, 0.05, PAPER)}
        {flats(
          [
            onLeft(0.76, 0.84, 1.65, 2.6, 0.06),
            onLeft(0.56, 1.04, 2.1, 2.2, 0.06),
            onLeft(0.62, 0.98, 2.35, 2.45, 0.06),
          ],
          colour(0.55, 0.1, 150),
        )}
      </>
    );
  }

  function aroundTable() {
    const tx = (W - table) / 2 + (ends ? 0.2 : 0.3);
    const centre = tx + table / 2;
    const top = isRound ? 0.98 : 1.01;
    // People take turns on both sides, so that a few of them face each other.
    const far: [Side, number, number, number][] = [];
    const near: [Side, number, number, number][] = [];
    if (isRound) {
      far.push(['n', centre, middle - 1.6, 0], ['w', centre - 1.6, middle, 2]);
      near.push(['s', centre, middle + 1.6, 1], ['e', centre + 1.6, middle, 3]);
    } else {
      const step = table / perSide;
      let next = 0;
      for (let i = 0; i < perSide; i++) {
        far.push(['n', tx + step * (i + 0.5), middle - 1.5, next++]);
        if (next < seats - ends) near.push(['s', tx + step * (i + 0.5), middle + 1.5, next++]);
      }
      far.push(['w', tx - 0.6, middle, next++]);
      near.push(['e', tx + table + 0.6, middle, next++]);
    }
    // What is further away is painted first.
    const chairs = (list: typeof far) =>
      list
        .filter(([, , , index]) => index < seats)
        .toSorted((a, b) => a[1] + a[2] - b[1] - b[2])
        .map((one) => seat(...one));
    const [light, , shade] = look.table;
    return (
      <>
        {isRound ? (
          disc([centre, middle, 0], 2.2, rug(0.82, 0.06))
        ) : (
          <>
            {flat(onFloor(tx - 0.9, tx + table + 0.9, 1.05, D - 1.05), rug(0.76, 0.075))}
            {flat(onFloor(tx - 0.7, tx + table + 0.7, 1.22, D - 1.22), rug(0.82, 0.06))}
          </>
        )}
        {chairs(far)}
        {isRound ? (
          <>
            {drum([centre, middle, 0], 0.28, 0.85, ['#888', '#8d8379'])}
            {drum([centre, middle, 0.85], 1.12, 0.13, [light, look.table[1]])}
          </>
        ) : (
          <>
            {flats(
              [tx + 0.3, tx + table - 0.65].map((x) => onBack(x, x + 0.35, 0, 0.85, middle + 0.3)),
              shade,
            )}
            {box([tx, middle - 0.95, 0.85], [table, 1.9, 0.16], look.table)}
          </>
        )}
        {glow([centre, middle, top], isRound ? 1.3 : table * 0.45, isRound ? 0.7 : 0.95)}
        {flats([onFloor(centre - 0.75, centre - 0.33, middle - 0.6, middle - 0.3, top)], PAPER)}
        {drum([centre - 0.1, middle + 0.45, top], 0.09, 0.16, ['#6b4a32', '#f4f1ec'])}
        {device(SPEAKER, drum([centre - 0.5, middle, top], 0.28, 0.12, ['#4a5059', '#2c3037']))}
        {device(
          PROJECTOR,
          box([centre + 0.2, middle - 0.3, top], [0.7, 0.6, 0.28], ['#fff', '#d7dbe0', '#c2c7ce']),
        )}
        {chairs(near)}
        {!place.isLeftLow && !place.isBackLow && lamp(paint, centre, middle, leftWall + 0.1)}
      </>
    );
  }

  function inRows() {
    const step = (D - 1.4) / columns;
    return (
      <>
        {box([0.7, middle - 1.9, 0], [1.3, 3.8, 0.3], look.table)}
        {device(SPEAKER, box([0.9, middle - 1.6, 0.3], [0.5, 0.5, 1.2], METAL))}
        {box(
          [1.1, middle + 0.9, 0.3],
          [0.5, 0.6, 1.1],
          [colour(0.7, 0.13, cloth), colour(0.58, 0.13, cloth), colour(0.5, 0.12, cloth)],
        )}
        {glow([W / 2, middle, 0], (W + D) * 0.38, (W + D) * 0.21)}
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
