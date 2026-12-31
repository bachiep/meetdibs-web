import { useId } from 'react';
import styles from './floor-picture.module.css';
import { plant } from './furniture';
import { painter, short, TILT } from './iso';
import type { Sky } from './room-look';
import { LampLight, measure, outlineOf, roomShapes, type RoomData } from './room-shapes';

/** The most rooms in one picture; with more they would hide each other. */
export const FLOOR_ROOMS = 4;
const HALL = 0.55;
const HEIGHT = 3;

export interface FloorRoom extends Omit<RoomData, 'seated' | 'sky'> {
  id: string;
  lit: boolean;
}

/** Two by two, as large as the largest room next to it needs. */
function layout(rooms: FloorRoom[]) {
  const sizes = rooms.map(({ capacity }) => measure(capacity));
  const most = (pick: (i: number) => boolean, side: 'width' | 'depth') =>
    Math.max(0, ...sizes.filter((_, i) => pick(i)).map((size) => size[side]));
  const widths = [most((i) => i % 2 === 0, 'width'), most((i) => i % 2 === 1, 'width')] as const;
  const depths = [most((i) => i < 2, 'depth'), most((i) => i >= 2, 'depth')] as const;
  const across = widths[0] + (widths[1] && HALL + widths[1]);
  const down = depths[0] + (depths[1] && HALL + depths[1]);
  const cells = rooms.map((room, i) => {
    const [column, row] = [i % 2, Math.floor(i / 2)] as const;
    return {
      room,
      x: column ? widths[0] + HALL : 0,
      y: row ? depths[0] + HALL : 0,
      width: widths[column as 0 | 1],
      depth: depths[row as 0 | 1],
      isLeftLow: column === 1,
      isBackLow: row === 1,
    };
  });
  const left = -(down + 0.6) * TILT - 0.3;
  const top = -4.2;
  const width = (across + 0.6) * TILT + 0.3 - left;
  const height = (across + down) / 2 + 1.7 - top;
  return { across, down, cells, left, top, width, height };
}

/** Where to put the name of each room, in percent of the picture. */
export function pinsOf(rooms: FloorRoom[]): { x: number; y: number }[] {
  const { cells, left, top, width, height } = layout(rooms);
  return cells.map(({ x, y, ...cell }) => {
    const [px, py] = painter(x, 0, y).at(cell.width / 2, cell.depth / 2, 3.1);
    return { x: ((px - left) / width) * 100, y: ((py - top) / height) * 100 };
  });
}

/** Up to four rooms next to each other. A picture, not a map: only their places are made up. */
export function FloorPicture({ rooms, sky }: { rooms: FloorRoom[]; sky: Sky }) {
  const light = useId();
  const { across, down, cells, ...view } = layout(rooms);
  const ground = painter(0, 0);
  return (
    <svg
      className={styles.floor}
      viewBox={[view.left, view.top, view.width, view.height].map(short).join(' ')}
      aria-hidden="true"
    >
      <LampLight id={light} />
      {ground.box(
        [-0.5, -0.5, -0.8],
        [across + 1, down + 1, 0.42],
        ['var(--slab)', 'var(--slab-left)', 'var(--slab-right)'],
      )}
      {cells.map(({ room: { id, lit, ...room }, ...cell }) => {
        const place = { ...cell, height: HEIGHT, light };
        return (
          <g key={id} className={lit ? `${styles.room} ${styles.lit}` : styles.room}>
            {roomShapes({ ...room, seated: 0, sky }, place)}
            <g data-dark>{outlineOf(room.capacity, place)}</g>
          </g>
        );
      })}
      {/* Three rooms leave a corner open: that is the hall. */}
      {rooms.length === 3 && (
        <>
          {ground.disc([across - 3, down - 3, -0.35], 1.6, 'var(--slab-left)')}
          {plant(ground, across - 1, down - 4.2)}
          {plant(ground, across - 4.2, down - 1)}
        </>
      )}
    </svg>
  );
}
