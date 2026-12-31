import type { CSSProperties } from 'react';
import { formatWeekday } from '../../shared/time';
import type { Day } from '../meetings/week';
import { minutesPerDay } from './day';
import { lengthText } from '../../shared/time';
import styles from './week-hours.module.css';

/** How long the meetings of each day are; a weekend without any is left out. */
export function WeekHours({ days, today }: { days: Day[]; today: string }) {
  const all = days.map(({ date, pieces }) => ({ date, minutes: minutesPerDay(pieces) }));
  const total = all.reduce((sum, { minutes }) => sum + minutes, 0);
  const longest = Math.max(120, ...all.map(({ minutes }) => minutes));
  return (
    <>
      <p className={styles.total}>
        {total > 0 ? `${lengthText(total)} họp` : 'Chưa có cuộc họp nào'}
      </p>
      <ul className={styles.bars} aria-labelledby="week">
        {all
          .filter(({ minutes }, i) => i < 5 || minutes > 0)
          .map(({ date, minutes }) => (
            <li key={date} data-today={date === today || undefined}>
              <span className={styles.hours}>{minutes > 0 ? lengthText(minutes) : '–'}</span>
              <i style={{ '--part': minutes / longest } as CSSProperties} aria-hidden="true" />
              <span>{formatWeekday(date).replace('Thứ ', '').replace('Chủ Nhật', 'CN')}</span>
            </li>
          ))}
      </ul>
    </>
  );
}
