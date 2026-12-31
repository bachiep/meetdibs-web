import type { ReactNode } from 'react';
import { colour, painter } from './iso';
import styles from './device-picture.module.css';
import { PROJECTOR, SPEAKER, TV, WEBCAM, WHITEBOARD } from './room-shapes';

const { at, box, flat } = painter(0, 0);
const BODY = ['#7a8490', '#535c67', '#3a4048'] as const;
const STAND = ['#aab0b8', '#8b919b', '#7b828c'] as const;
const WHITE = ['#fff', '#d5dae0', '#bcc2ca'] as const;
const CARD = [colour(0.82, 0.08, 75), colour(0.72, 0.09, 70), colour(0.64, 0.09, 65)] as const;

/** An upright rectangle seen from the front, from a to b along the wall. */
const front = (x: number, [a, b]: [number, number], [low, high]: [number, number], fill: string) =>
  flat(
    [
      [x, a, low],
      [x, b, low],
      [x, b, high],
      [x, a, high],
    ],
    fill,
  );

const [lampX, lampY] = at(1.02, -0.35, 0.44);
const [lensX, lensY] = at(0.56, 0.1, 1.1);

/** The part of the drawing to show, and the drawing. */
const drawings: Record<string, readonly [frame: string, drawing: ReactNode]> = {
  [TV]: [
    '-2.6 -3.4 5.2 4.7',
    <>
      {box([-0.5, -0.35, 0], [0.9, 0.7, 0.1], STAND)}
      {box([-0.15, -0.1, 0.1], [0.2, 0.2, 0.5], STAND)}
      {box([-0.2, -1.7, 0.55], [0.18, 3.2, 1.9], BODY)}
      {front(0, [-1.58, 1.38], [0.68, 2.33], colour(0.72, 0.13, 235))}
      {flat(
        [
          [0.01, -1.58, 1.6],
          [0.01, -0.2, 0.68],
          [0.01, -1.58, 0.68],
        ],
        colour(0.84, 0.09, 235),
      )}
    </>,
  ],
  [PROJECTOR]: [
    '-2.4 -2.3 4.8 3.9',
    <>
      {box([-1.1, -1, 0], [2.1, 1.9, 0.85], WHITE)}
      {front(1.01, [-0.75, 0.05], [0.18, 0.7], '#3a4048')}
      <ellipse cx={lampX} cy={lampY} rx=".2" ry=".25" fill="#ffc23a" />
      {box([-0.7, 0.2, 0.85], [0.7, 0.3, 0.03], STAND)}
    </>,
  ],
  [SPEAKER]: [
    '-2.4 -2.3 4.8 3.9',
    <>
      <ellipse cy=".35" rx="1.65" ry=".95" fill="#3a4048" />
      <ellipse rx="1.65" ry=".95" fill="#7a8490" />
      <ellipse rx="1.35" ry=".76" fill="none" stroke="#58e0a0" strokeWidth=".08" />
      <ellipse rx=".62" ry=".35" fill="#535c67" />
    </>,
  ],
  [WEBCAM]: [
    '-2.4 -2.3 4.8 3.9',
    <>
      {box([-0.4, -0.5, 0], [0.9, 1, 0.12], BODY)}
      {box([-0.05, -0.1, 0.12], [0.2, 0.2, 0.45], BODY)}
      {box([-0.35, -1, 0.55], [0.9, 2.2, 1], BODY)}
      <ellipse cx={lensX} cy={lensY} rx=".36" ry=".42" fill="#66707c" />
      <ellipse cx={lensX} cy={lensY} rx=".22" ry=".27" fill="#8fd0ff" />
    </>,
  ],
  [WHITEBOARD]: [
    '-2.6 -3.5 5.2 4.8',
    <>
      {box([-0.2, -1.5, 0], [0.5, 0.12, 0.12], STAND)}
      {box([-0.2, 1.2, 0], [0.5, 0.12, 0.12], STAND)}
      {box([-0.05, -1.7, 0.12], [0.14, 3.2, 2.5], ['#c2c8cf', '#9aa1ab', '#8b919b'])}
      {front(0.1, [-1.55, 1.35], [0.4, 2.5], '#fff')}
      {front(0.11, [-1.2, 0.2], [1.9, 2.02], colour(0.6, 0.18, 25))}
      {front(0.11, [-1.2, 0.8], [1.5, 1.62], colour(0.6, 0.15, 250))}
    </>,
  ],
};

/** A type added later has no drawing of its own yet. */
const parcel = [
  '-2.4 -2.3 4.8 3.9',
  <>
    {box([-1, -1, 0], [2, 2, 1.3], CARD)}
    {front(1.01, [-0.2, 0.2], [0, 1.3], colour(0.9, 0.05, 80))}
  </>,
] as const;

/** One device, drawn like those in the pictures of the rooms. */
export function DevicePicture({ type }: { type: string }) {
  const [frame, drawing] = drawings[type] ?? parcel;
  return (
    <svg viewBox={frame} aria-hidden="true">
      {drawing}
    </svg>
  );
}

/** What a room has, each with its picture. */
export const DeviceTiles = ({ items }: { items: { type: string; count: number }[] }) => (
  <ul className={styles.tiles}>
    {items.map(({ type, count }) => (
      <li key={type}>
        <DevicePicture type={type} />
        {count > 1 ? `${type} (${count})` : type}
      </li>
    ))}
  </ul>
);
