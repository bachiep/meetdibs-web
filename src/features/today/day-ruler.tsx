import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { useCompany } from '../../shared/company';
import { hueOf } from '../../shared/ui/room-picture';
import { asQuery, clock } from '../booking/need';
import { lookOf, stateText } from '../meetings/states';
import type { Piece } from '../meetings/week';
import { dayWindow, gapsOf } from './day';
import styles from './day-ruler.module.css';

/** The end of a day is "24:00", not the "00:00" it starts with. */
const endOf = (minutes: number) => (minutes === 1440 ? '24:00' : clock(minutes));

/** The meetings of today on a line of hours, and the time between them to book in. */
export function DayRuler({
  date,
  now,
  pieces,
  canBook,
}: {
  date: string;
  /** In minutes from the start of the day. */
  now: number;
  pieces: Piece[];
  canBook: boolean;
}) {
  const { inCompany } = useCompany();
  const [first, last] = dayWindow(pieces);
  const part = (minutes: number) => `${((minutes - first) / (last - first)) * 100}%`;
  const place = (from: number, to: number) =>
    ({
      '--from': part(from),
      '--long': `${((to - from) / (last - first)) * 100}%`,
    }) as CSSProperties;
  // At most a dozen numbers, or they run into each other.
  const step = Math.ceil((last - first) / 720) * 60;
  const hours = Array.from(
    { length: Math.floor((last - first) / step) + 1 },
    (_, i) => first + i * step,
  );
  const entries = [
    ...pieces.map((piece) => ({ ...piece, isGap: false as const })),
    ...(canBook ? gapsOf(pieces, now, [first, last]) : []).map((gap) => ({
      ...gap,
      isGap: true as const,
    })),
  ].sort((a, b) => a.from - b.from);
  const lanes = Math.max(1, ...pieces.map((piece) => piece.lanes));

  return (
    <div className={styles.ruler} style={{ '--lanes': lanes } as CSSProperties}>
      <div className={styles.hours} aria-hidden="true">
        {hours.map((hour) => (
          <span key={hour} style={{ left: part(hour) }}>
            {endOf(hour)}
          </span>
        ))}
      </div>
      {entries.length > 0 && (
        <ul aria-labelledby="agenda">
          {entries.map((entry) => {
            const { from, to } = entry;
            const hours = `${clock(from)} – ${endOf(to)}`;
            if (entry.isGap) {
              const query = asQuery({
                date,
                time: clock(from),
                minutes: Math.min(60, to - from),
                people: 2,
                equipment: [],
              });
              return (
                <li
                  key={from}
                  className={styles.gap}
                  data-short={to - from < 90 || undefined}
                  style={place(from, to)}
                >
                  <Link viewTransition to={inCompany(`/book?${query}`)} title={`Trống ${hours}`}>
                    <span>Trống</span> <span>{hours}</span>
                  </Link>
                </li>
              );
            }
            const { meeting, lane, lanes: own } = entry;
            const { room } = meeting;
            const where = [room.name, room.location].filter(Boolean).join(', ');
            return (
              <li
                key={meeting.id}
                className={styles.meeting}
                data-short={to - from < 60 || undefined}
                style={
                  {
                    ...place(from, to),
                    '--lane': lane,
                    '--own': own,
                    '--hue': hueOf(room.id),
                  } as CSSProperties
                }
              >
                <Link
                  viewTransition
                  to={inCompany(`/meetings/${meeting.id}`)}
                  data-look={lookOf(meeting)}
                  title={`${hours}, ${meeting.title}, ${where}, ${stateText(meeting)}`}
                >
                  <b>{meeting.title}</b>
                  <small>{hours}</small>
                  <small>{where}</small>
                  <small>{stateText(meeting)}</small>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {first <= now && now <= last && (
        <i className={styles.now} style={{ left: part(now) }} aria-hidden="true" />
      )}
    </div>
  );
}
