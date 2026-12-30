import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useCompany } from '../../shared/company';
import { formatWeekday, toVietnam } from '../../shared/time';
import { useNow } from '../../shared/use-now';
import { Button, ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageTitle } from '../../shared/ui/page';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { mayBook, useSession } from '../auth/session';
import {
  availabilityKey,
  checkInWindow,
  findRooms,
  reasonText,
  type MyMeeting,
} from '../booking/booking-api';
import {
  asQuery,
  asSearch,
  clock,
  hoursOf,
  minute,
  type DayRoom,
  type Need,
} from '../booking/need';
import { RoomCard } from '../booking/room-card';
import { useSchedule } from '../booking/use-need-form';
import { MeetingRows } from '../meetings/day-list';
import { isOff, isOver } from '../meetings/states';
import { useMyMeetings } from '../meetings/use-meetings';
import { piecesOn } from '../meetings/week';
import { untilText } from './until';
import styles from './today.module.css';

/** Half an hour for two, from the quarter of an hour that is running. */
function rightNow({ date, time }: { date: string; time: string }): Need {
  const start = clock(Math.floor(minute(time) / 15) * 15);
  return { date, time: start, minutes: 30, people: 2, equipment: [] };
}

/** The first page: where to be next, and which rooms can be used at once. */
export function TodayPage() {
  const { company, inCompany } = useCompany();
  const { user } = useSession();
  const now = useNow();
  const { date: today, time } = toVietnam(now);
  const meetings = useMyMeetings(today, today);
  const need = rightNow({ date: today, time });
  const search = asSearch(need);
  const free = useQuery({
    queryKey: [...availabilityKey, search],
    queryFn: () => findRooms(company, search),
    refetchInterval: 60_000,
  });
  const { rooms } = useSchedule(today, true, minute(need.time) + need.minutes > 1440);

  const items = meetings.data?.items ?? [];
  const mine = items.filter((meeting) => !isOff(meeting));
  const next = mine.find(({ state, endAt }) => !isOver(state) && Date.parse(endAt) > now.getTime());
  const canBook = mayBook(user);
  const [, month, day] = today.split('-').map(Number);

  return (
    <section>
      <header className={styles.head}>
        <div>
          <div className={styles.sr}>
            <PageTitle>Hôm nay</PageTitle>
          </div>
          <p className={styles.hello}>
            Chào {user?.fullName.trim().split(/\s+/).slice(-2).join(' ')}
          </p>
          <p className={styles.quiet}>
            {formatWeekday(today)}, {day} tháng {month}.
            {meetings.data &&
              (mine.length > 0 ? ` Hôm nay bạn có ${mine.length} cuộc họp.` : ' Hôm nay bạn rảnh.')}
          </p>
        </div>
        {canBook && next && (
          <ButtonLink kind="lamp" to={inCompany('/book')}>
            <Plus />
            Đặt phòng
          </ButtonLink>
        )}
      </header>

      {!meetings.data ? (
        meetings.error ? (
          <LoadFailed
            error={meetings.error}
            onRetry={() => void Promise.all([meetings.refetch(), free.refetch()])}
          />
        ) : (
          <Loading />
        )
      ) : next ? (
        <Next meeting={next} now={now} room={rooms.find(({ id }) => id === next.room.id)} />
      ) : (
        <Hero
          title={mine.length > 0 ? 'Hôm nay bạn đã họp xong' : 'Hôm nay bạn không có cuộc họp'}
          hue={85}
          capacity={10}
          equipment={['Máy chiếu']}
        >
          {free.data && (
            <p>
              {free.data.rooms.length > 0
                ? `${free.data.rooms.length} phòng đang trống nếu bạn cần dùng ngay.`
                : 'Lúc này các phòng đều đã có người đặt.'}
            </p>
          )}
          {canBook && (
            <ButtonLink kind="lamp" to={inCompany('/book')}>
              Đặt phòng
            </ButtonLink>
          )}
        </Hero>
      )}

      <div className={styles.two}>
        <section>
          <header className={styles.head}>
            <div>
              <h2 id="free-now">Trống ngay bây giờ</h2>
              <p className={styles.quiet}>
                {hoursOf(need)}, từ {need.people} người
              </p>
            </div>
            {free.data && free.data.rooms.length > 0 && (
              <ButtonLink to={inCompany(`/book?${asQuery(need)}`)}>
                Xem cả {free.data.rooms.length} phòng
              </ButtonLink>
            )}
          </header>
          {free.data ? (
            free.data.rooms.length > 0 ? (
              <ul className={styles.rooms} aria-labelledby="free-now">
                {free.data.rooms.slice(0, 3).map((room) => (
                  <RoomCard
                    key={room.id}
                    room={rooms.find(({ id }) => id === room.id) ?? { ...room, busy: [] }}
                    reason={reasonText(room)}
                    need={need}
                    checking={false}
                    best={false}
                    expanded={false}
                    choose={() => undefined}
                  />
                ))}
              </ul>
            ) : (
              <p className={styles.quiet}>Không có phòng nào trống lúc này.</p>
            )
          ) : free.error ? (
            // Without a network the page has said so already.
            !meetings.error && (
              <div className={styles.failed}>
                <p>Chưa tải được phòng trống.</p>
                <Button onClick={() => void free.refetch()}>Thử lại</Button>
              </div>
            )
          ) : (
            <Loading />
          )}
        </section>
        {meetings.data && (
          <section>
            <h2 id="agenda">Lịch hôm nay</h2>
            {items.length > 0 ? (
              <MeetingRows pieces={piecesOn(today, items)} labelledBy="agenda" />
            ) : (
              <p className={styles.quiet}>
                Chưa có gì. Cuộc họp bạn đặt hoặc được mời sẽ hiện ở đây.
              </p>
            )}
          </section>
        )}
      </div>
    </section>
  );
}

function Next({
  meeting,
  room,
  now,
}: {
  meeting: MyMeeting;
  room: DayRoom | undefined;
  now: Date;
}) {
  const { inCompany } = useCompany();
  const { startAt, endAt, state } = meeting;
  const { from } = checkInWindow(meeting, new Date(startAt));
  const at = (moment: string | Date) => toVietnam(new Date(moment)).time;
  const isIn = state === 'CHECKED_IN' || state === 'IN_PROGRESS';
  return (
    <Hero
      title={meeting.title}
      hue={hueOf(meeting.room.id)}
      capacity={room?.capacity ?? 6}
      equipment={room?.equipment.map(({ type }) => type) ?? []}
      above={
        <p className={styles.count} data-in={isIn || undefined}>
          {isIn ? 'Đã nhận phòng' : untilText(Date.parse(startAt) - now.getTime())}
        </p>
      }
    >
      <p>
        {at(startAt)} – {at(endAt)},{' '}
        {[meeting.room.name, meeting.room.location].filter(Boolean).join(', ')}
      </p>
      {!isIn && now < from && <p>Nhận phòng được từ {at(from)}</p>}
      <ButtonLink kind="primary" to={inCompany(`/meetings/${meeting.id}`)}>
        Xem cuộc họp
      </ButtonLink>
    </Hero>
  );
}

/** The one thing to know now, next to its room. */
const Hero = ({
  title,
  hue,
  capacity,
  equipment,
  above,
  children,
}: {
  title: string;
  hue: number;
  capacity: number;
  equipment: string[];
  above?: ReactNode;
  children: ReactNode;
}) => (
  <section className={styles.hero} style={{ '--hue': hue } as CSSProperties} aria-labelledby="hero">
    <div className={styles.words}>
      {above}
      <h2 id="hero">{title}</h2>
      {children}
    </div>
    <div className={styles.picture}>
      <RoomPicture hue={hue} capacity={capacity} equipment={equipment} lit />
    </div>
  </section>
);
