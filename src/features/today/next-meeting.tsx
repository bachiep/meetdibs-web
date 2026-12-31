import { CalendarDays, Clock, MapPin, Users } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useCompany } from '../../shared/company';
import { toVietnam } from '../../shared/time';
import { ButtonLink } from '../../shared/ui/button';
import type { Sky } from '../../shared/ui/room-look';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import type { MyMeeting } from '../booking/booking-api';
import type { DayRoom } from '../booking/need';
import { useMeeting } from '../booking/use-meeting';
import { RoomClaim } from '../meetings/room-claim';
import { lengthText, untilText } from './until';
import styles from './next-meeting.module.css';

const MINUTE = 60_000;
const at = (moment: string) => toVietnam(new Date(moment)).time;

/** The meeting to be in next, or the one that is going on, with what to do about it now. */
export function NextMeeting({
  meeting,
  room,
  now,
  sky,
}: {
  meeting: MyMeeting;
  room: DayRoom | undefined;
  now: Date;
  sky: Sky;
}) {
  const { inCompany } = useCompany();
  const people = useMeeting(meeting.id).data?.expectedAttendees;
  const { startAt, endAt, state, checkIn } = meeting;
  const time = now.getTime();
  const [start, end] = [Date.parse(startAt), Date.parse(endAt)];
  const isIn = state === 'CHECKED_IN' || state === 'IN_PROGRESS';
  const hasStarted = isIn && start <= time;
  // The last hour before it starts, then the meeting itself.
  const left = hasStarted ? (end - time) / (end - start) : (start - time) / (60 * MINUTE);
  return (
    <NextCard
      title={meeting.title}
      above={
        <div className={styles.count} data-in={isIn || undefined}>
          <Ring part={Math.max(0, Math.min(1, left))} />
          <div>
            <b>{isIn ? 'Đã nhận phòng' : untilText(start - time)}</b>
            {claimTime()}
          </div>
        </div>
      }
      picture={
        <RoomPicture
          hue={hueOf(meeting.room.id)}
          capacity={room?.capacity ?? people ?? 6}
          equipment={room?.equipment.map(({ type }) => type) ?? []}
          seated={people ?? 0}
          sky={sky}
          lit
        />
      }
    >
      <ul className={styles.facts}>
        <li>
          <CalendarDays />
          {at(startAt)} – {at(endAt)}
        </li>
        <li>
          <MapPin />
          {[meeting.room.name, meeting.room.location].filter(Boolean).join(', ')}
        </li>
        {people !== undefined && (
          <li>
            <Users />
            {people} người dự kiến
          </li>
        )}
      </ul>
      <div className={styles.actions}>
        <RoomClaim meeting={meeting} />
        <ButtonLink to={inCompany(`/meetings/${meeting.id}`)}>Xem cuộc họp</ButtonLink>
      </div>
    </NextCard>
  );

  function claimTime() {
    const minutesTo = (moment: number) => lengthText(Math.ceil((moment - time) / MINUTE));
    const [opens, closes] = [Date.parse(checkIn.opensAt), Date.parse(checkIn.deadline)];
    if (hasStarted) return <p>Còn {minutesTo(end)} là hết giờ</p>;
    if (isIn) return <p>Bắt đầu lúc {at(startAt)}</p>;
    if (time < opens) return <p>Nhận phòng được từ {at(checkIn.opensAt)}</p>;
    if (time < closes) {
      return (
        <p>
          Nhận phòng trước {at(checkIn.deadline)}, còn {minutesTo(closes)}
        </p>
      );
    }
    return null;
  }
}

/** The one thing to know now, on a dark card next to the rooms. */
export const NextCard = ({
  title,
  above,
  picture,
  children,
}: {
  title: string;
  above?: ReactNode;
  picture: ReactNode;
  children: ReactNode;
}) => (
  <section className={styles.card} aria-labelledby="hero">
    {above}
    <h2 id="hero">{title}</h2>
    {children}
    <div className={styles.picture}>{picture}</div>
  </section>
);

const Ring = ({ part }: { part: number }) => (
  <svg className={styles.ring} viewBox="0 0 84 84" aria-hidden="true">
    <circle cx="42" cy="42" r="37" />
    <circle cx="42" cy="42" r="37" pathLength="1" style={{ '--part': part } as CSSProperties} />
    <Clock x="30" y="30" width="24" height="24" />
  </svg>
);
