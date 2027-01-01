import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useCompany } from '../../shared/company';
import { formatWeekday } from '../../shared/time';
import { hueOf } from '../../shared/ui/room-picture';
import { clock } from '../booking/need';
import { lookOf, stateText } from './states';
import { dayText, type Day, type Piece } from './week';
import styles from './meetings.module.css';

/** The meetings of one day, each leading to its own page. */
export function MeetingRows({ pieces, labelledBy }: { pieces: Piece[]; labelledBy: string }) {
  const { inCompany } = useCompany();
  return (
    <ul className={styles.rows} aria-labelledby={labelledBy}>
      {pieces.map(({ meeting, from, to }) => (
        <li key={meeting.id}>
          <Link
            viewTransition
            to={inCompany(`/meetings/${meeting.id}`)}
            data-look={lookOf(meeting)}
            style={{ '--hue': hueOf(meeting.room.id) } as CSSProperties}
          >
            <span>
              {clock(from)}
              <small>{clock(to)}</small>
            </span>
            <i aria-hidden="true" />
            <span>
              <b>{meeting.title}</b>
              <small>{[meeting.room.name, meeting.room.location].filter(Boolean).join(', ')}</small>
              <small>{stateText(meeting)}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A week on a narrow screen: only the days with something, and today. */
export function DayList({ days, today }: { days: Day[]; today: string }) {
  const todayElement = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = todayElement.current;
    // The part of a screen that the menu leaves free.
    if (
      element?.previousElementSibling &&
      element.getBoundingClientRect().bottom > innerHeight * 0.85
    )
      element.scrollIntoView();
    // Only when the list appears, not while somebody reads it.
  }, []);
  return (
    <div className={styles.days}>
      {days
        .filter(({ date, pieces }) => pieces.length > 0 || date === today)
        .map(({ date, pieces }) => (
          <section key={date} ref={date === today ? todayElement : undefined}>
            {date === today && <p className={styles.today}>Hôm nay</p>}
            <h2 id={`day-${date}`}>
              {formatWeekday(date)} <span>{dayText(date, today)}</span>
            </h2>
            {pieces.length > 0 ? (
              <MeetingRows pieces={pieces} labelledBy={`day-${date}`} />
            ) : (
              <p className={styles.quiet}>Không có cuộc họp</p>
            )}
          </section>
        ))}
    </div>
  );
}
