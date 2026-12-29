import type { ReactNode } from 'react';
import styles from './picture.module.css';

const chair = (x: number, y: number, look = styles.free) => (
  <circle key={`${x},${y}`} className={look} cx={x} cy={y} r="9" />
);
const wall = <path className={styles.wall} d="M20 112h62M138 112h82" />;
const visitor = <circle className={styles.visitor} cx="110" cy="130" r="8" />;

/** Drawn like the rooms: a floor plan from above. */
const pictures = {
  /** Nothing here yet. */
  free: (
    <>
      <rect className={styles.table} x="62" y="48" width="116" height="44" rx="10" />
      {[82, 120, 158].map((x) => [chair(x, 30), chair(x, 110)])}
      {chair(44, 70)}
      {chair(196, 70)}
      <rect className={styles.paper} x="104" y="58" width="32" height="22" rx="3" />
      <path className={styles.line} d="M100 84h40" />
    </>
  ),
  /** Every seat is taken, and you are left outside. */
  full: (
    <>
      <rect className={styles.table} x="62" y="48" width="116" height="44" rx="10" />
      {[82, 120, 158].map((x) => [chair(x, 30, styles.taken), chair(x, 110, styles.taken)])}
      {chair(44, 70, styles.taken)}
      {chair(196, 70, styles.taken)}
      <circle className={styles.visitor} cx="226" cy="112" r="9" />
      <path className={styles.dashes} d="M212 100 198 88" />
    </>
  ),
  /** Could not be loaded. */
  offline: (
    <>
      <path
        className={styles.table}
        d="M108 48H72a10 10 0 0 0-10 10v24a10 10 0 0 0 10 10h28l8-15-8-14z"
      />
      <path
        className={styles.table}
        d="M134 48h34a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10h-42l8-15-8-14z"
      />
      {[chair(82, 30, styles.taken), chair(82, 110, styles.taken), chair(44, 70, styles.taken)]}
      {[chair(158, 30), chair(158, 110), chair(196, 70)]}
    </>
  ),
  /** The address leads nowhere. */
  lost: (
    <>
      {wall}
      <path className={styles.line} d="M82 112V56" />
      <path className={styles.dashes} d="M82 56a56 56 0 0 1 56 56" />
      {visitor}
    </>
  ),
  /** Not allowed in. */
  closed: (
    <>
      {wall}
      <path className={styles.line} d="M82 112h56M104 70v-5a6 6 0 0 1 12 0v5" />
      <rect className={styles.taken} x="100" y="70" width="20" height="16" rx="3" />
      {visitor}
    </>
  ),
} satisfies Record<string, ReactNode>;

export type PictureName = keyof typeof pictures;

/** Decoration: the words next to it say the same. */
export const Picture = ({ name }: { name: PictureName }) => (
  <svg className={styles.picture} data-picture={name} viewBox="0 0 240 140" aria-hidden="true">
    {pictures[name]}
  </svg>
);
