import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { formatWeekday } from '../../shared/time';
import { hueOf } from '../../shared/ui/room-picture';
import type { MyMeeting } from '../booking/booking-api';
import { clock } from '../booking/need';
import { isOff, lookOf, stateText } from './states';
import { dayText, type Day } from './week';
import styles from './meetings.module.css';

/** Pixels for one hour, and the hours that are always there. */
const HOUR = 55;
const [OPENS, CLOSES] = [7, 19];

/** A week on a wide screen: a column for each day, as many hours as the meetings need. */
export function WeekGrid({
  days,
  now,
  onOpen,
}: {
  days: Day[];
  /** The day and the time in Vietnam. */
  now: { date: string; minutes: number };
  onOpen: (meeting: MyMeeting) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const pieces = days.flatMap((day) => day.pieces);
  const first = Math.min(OPENS, ...pieces.map(({ from }) => Math.floor(from / 60)));
  const last = Math.max(CLOSES, ...pieces.map(({ to }) => Math.ceil(to / 60)));
  const top = (minutes: number) => (minutes / 60 - first) * HOUR;
  // A meeting at night must not hide the working day.
  useLayoutEffect(() => {
    if (first < OPENS) box.current!.scrollTop = (OPENS - 0.5 - first) * HOUR;
  }, [first]);

  return (
    <div ref={box} className={styles.week}>
      <div className={styles.corner} />
      {days.map(({ date }) => (
        <h2 key={date} id={`day-${date}`} data-today={date === now.date || undefined}>
          {formatWeekday(date)} <span>{dayText(date, now.date)}</span>
        </h2>
      ))}
      <div className={styles.hours} style={{ height: (last - first) * HOUR }}>
        {Array.from({ length: last - first - 1 }, (_, i) => first + 1 + i).map((hour) => (
          <span key={hour} style={{ top: top(hour * 60) }}>
            {clock(hour * 60)}
          </span>
        ))}
      </div>
      {days.map(({ date, pieces }) => (
        <ul key={date} className={styles.column} aria-labelledby={`day-${date}`}>
          {pieces.map(({ meeting, from, to, lane, lanes }) => (
            <li
              key={meeting.id}
              style={{
                top: top(from) + 1,
                height: ((to - from) / 60) * HOUR - 3,
                left: `${(lane / lanes) * 100}%`,
                width: `${100 / lanes}%`,
              }}
            >
              <button
                type="button"
                data-look={lookOf(meeting)}
                data-short={to - from < 60 || undefined}
                style={{ '--hue': hueOf(meeting.room.id) } as CSSProperties}
                onClick={() => onOpen(meeting)}
              >
                <b>
                  {isOff(meeting) && `${stateText(meeting)}: `}
                  {meeting.title}
                </b>
                <span>
                  {clock(from)}, {meeting.room.name}
                </span>
              </button>
            </li>
          ))}
          {date === now.date && now.minutes >= first * 60 && now.minutes <= last * 60 && (
            <li className={styles.now} style={{ top: top(now.minutes) }} aria-hidden="true" />
          )}
        </ul>
      ))}
    </div>
  );
}
