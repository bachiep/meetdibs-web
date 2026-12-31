/** Metres: x along the right-hand wall, y along the left-hand wall, z up. */
export type Point = readonly [x: number, y: number, z: number];
type Tones = readonly [top: string, left: string, right: string];

export const TILT = 0.866;
export const colour = (l: number, c: number, h: number) => `oklch(${l} ${c} ${h})`;
export const short = (n: number) => n.toFixed(2);

/** Draws in space, seen from above at an angle, with the room's corner at x, z, y. */
export function painter(ox: number, oz: number, oy = 0) {
  const at = (x: number, y: number, z: number) =>
    [(x + ox - y - oy) * TILT, (x + ox + y + oy) * 0.5 - z - oz] as const;
  const corner = (point: Point) =>
    at(...point)
      .map(short)
      .join();
  const flat = (points: readonly Point[], fill: string) => (
    <polygon points={points.map(corner).join(' ')} fill={fill} />
  );
  /** Any number of faces of one colour, as one element: a page can show a hundred rooms. */
  const flats = (faces: readonly (readonly Point[])[], fill: string, opacity?: number) => (
    <path
      d={faces.map((points) => `M${points.map(corner).join('L')}Z`).join('')}
      fill={fill}
      opacity={opacity}
    />
  );
  const box = ([x, y, z]: Point, [w, d, h]: Point, [top, left, right]: Tones) => (
    <>
      {flat(onBack(x, x + w, z, z + h, y + d), left)}
      {flat(onLeft(y, y + d, z, z + h, x + w), right)}
      {flat(onFloor(x, x + w, y, y + d, z + h), top)}
    </>
  );
  /** A circle lying down. */
  const disc = ([x, y, z]: Point, r: number, fill: string) => {
    const [cx, cy] = at(x, y, z);
    return (
      <ellipse
        cx={short(cx)}
        cy={short(cy)}
        rx={short(r * 1.2247)}
        ry={short(r * 0.7071)}
        fill={fill}
      />
    );
  };
  const drum = ([x, y, z]: Point, r: number, h: number, [top, side]: readonly [string, string]) => {
    const [cx, cy] = at(x, y, z);
    const [rx, ry] = [r * 1.2247, r * 0.7071];
    return (
      <>
        <path
          d={`M${short(cx - rx)} ${short(cy - h)}v${short(h)}a${short(rx)} ${short(ry)} 0 0 0 ${short(2 * rx)} 0v${short(-h)}z`}
          fill={side}
        />
        {disc([x, y, z + h], r, top)}
      </>
    );
  };
  return { at, flat, flats, box, disc, drum };
}
export type Painter = ReturnType<typeof painter>;

type Face = readonly Point[];
/** Upright and facing the front, as on the back wall: from a to b along it. */
export const onBack = (a: number, b: number, low: number, high: number, y = 0): Face => [
  [a, y, low],
  [b, y, low],
  [b, y, high],
  [a, y, high],
];
/** Upright and facing right, as on the left-hand wall: from a to b along it. */
export const onLeft = (a: number, b: number, low: number, high: number, x = 0): Face => [
  [x, a, low],
  [x, b, low],
  [x, b, high],
  [x, a, high],
];
export const onFloor = (x1: number, x2: number, y1: number, y2: number, z = 0): Face => [
  [x1, y1, z],
  [x2, y1, z],
  [x2, y2, z],
  [x1, y2, z],
];
