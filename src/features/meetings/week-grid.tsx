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
/** How many lines of words fit into a meeting. */
const linesIn = (minutes: number) => Math.floor(((minutes / 60) * HOUR - 15) / 17);

export interface WeekGridProps {
  days: Day[];
  /** The day and the time in Vietnam. */
  now: { date: string; minutes: number };
  /** The one that is open beside the week. Without a place for that, there is none. */
  chosen?: string | undefined;
  onChoose: (meeting: MyMeeting, trigger: HTMLButtonElement) => void;
}

/** A week on a wide screen: a column for each day, as many hours as the meetings need. */
export function WeekGrid({ days, now, chosen, onChoose }: WeekGridProps) {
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
        <h2 key={date} data-today={date === now.date || undefined}>
          {formatWeekday(date)}{' '}
          <span>
            {date.slice(8)}/{date.slice(5, 7)}
          </span>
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
        <ul
          key={date}
          className={styles.column}
          aria-label={`${formatWeekday(date)} ${dayText(date, now.date)}`}
        >
          {pieces.map(({ meeting, from, to, bottom, lane, lanes }) => (
            <li
              key={meeting.id}
              style={{
                top: top(from) + 1,
                height: ((bottom - from) / 60) * HOUR - 3,
                left: `${(lane / lanes) * 100}%`,
                width: `${100 / lanes}%`,
              }}
            >
              <button
                type="button"
                data-look={lookOf(meeting)}
                data-short={linesIn(bottom - from) < 3 || undefined}
                style={
                  {
                    '--hue': hueOf(meeting.room.id),
                    '--lines': linesIn(bottom - from),
                  } as CSSProperties
                }
                title={`${meeting.title}, ${clock(from)}–${clock(to)}, ${meeting.room.name}`}
                aria-pressed={chosen === undefined ? undefined : chosen === meeting.id}
                onClick={(event) => onChoose(meeting, event.currentTarget)}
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
