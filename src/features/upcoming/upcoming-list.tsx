import { formatRange } from '../../shared/time';
import { Notice } from '../../shared/ui/notice';
import type { Upcoming } from './upcoming-api';
import styles from './upcoming.module.css';

interface UpcomingListProps {
  upcoming: Upcoming;
  kind: 'warning' | 'error';
  /** What these meetings mean for the change being made. */
  message: string;
}

export function UpcomingList({ upcoming: { total, items }, kind, message }: UpcomingListProps) {
  return (
    <>
      <Notice kind={kind}>{message}</Notice>
      <ul className={styles.list}>
        {items.map((meeting) => (
          <li key={meeting.meetingId}>
            <p className={styles.title}>{meeting.title}</p>
            <p>{formatRange(meeting.startAt, meeting.endAt)}</p>
            <p className={styles.muted}>
              {meeting.roomName}, {meeting.organizerName}, {meeting.attendees} người
            </p>
          </li>
        ))}
      </ul>
      {total > items.length && (
        <p className={styles.muted}>Chỉ hiện {items.length} cuộc họp gần nhất.</p>
      )}
    </>
  );
}
