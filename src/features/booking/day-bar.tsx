import type { ReactNode } from 'react';
import { clock, type DayRoom } from './need';
import styles from './room-card.module.css';

const hours = ({ start, end }: DayRoom['busy'][number]) =>
  `Bận ${clock(Math.max(start, 0))}–${clock(end)}`;

/** From when to when on the ruler, for `left` and `width`. */
export const spanOn =
  ([a, b]: readonly [number, number]) =>
  (left: number, right: number) => ({
    left: ((Math.max(left, a) - a) / (b - a)) * 100 + '%',
    width: ((Math.min(right, b) - Math.max(left, a)) / (b - a)) * 100 + '%',
  });

/** When a room is taken, on a thin line with three hours below it. */
export function DayBar({
  busy,
  window: [a, b],
  children,
}: {
  busy: DayRoom['busy'];
  /** The first and the last minute to show. */
  window: readonly [number, number];
  /** Drawn over it. */
  children?: ReactNode;
}) {
  const shown = busy.filter(({ start, end }) => start < b && end > a);
  const span = spanOn([a, b]);
  return (
    <div className={styles.day}>
      <div
        className={styles.mini}
        role="img"
        aria-label={shown.map(hours).join(', ') || 'Chưa có ai đặt'}
      >
        {shown.map((one) => (
          <span key={one.start} style={span(one.start, one.end)} title={hours(one)} />
        ))}
        {children}
      </div>
      <p className={styles.scale} aria-hidden="true">
        {[a, (a + b) / 2, b].map((t) => (
          <span key={t}>{t === 1440 && a === 0 ? '24:00' : clock(t)}</span>
        ))}
      </p>
    </div>
  );
}
