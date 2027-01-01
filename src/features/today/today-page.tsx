import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Plus } from 'lucide-react';
import { useCompany } from '../../shared/company';
import { formatWeekday, toVietnam } from '../../shared/time';
import { useNow } from '../../shared/use-now';
import { Button, ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageTitle } from '../../shared/ui/page';
import { skyAt } from '../../shared/ui/room-look';
import { RoomPicture } from '../../shared/ui/room-picture';
import { mayBook, useSession } from '../auth/session';
import { availabilityKey, findRooms, reasonText } from '../booking/booking-api';
import { asQuery, asSearch, dayAfter, hoursOf, minute, rightNow, roomNow } from '../booking/need';
import { RoomCard } from '../booking/room-card';
import { useSchedule } from '../booking/use-need-form';
import { isOff, isOver } from '../meetings/states';
import { useMyMeetings } from '../meetings/use-meetings';
import { mondayOf, weekOf } from '../meetings/week';
import { greeting } from './day';
import { DayRuler } from './day-ruler';
import { Unanswered } from '../meetings/unanswered';
import { FloorPlan } from './floor-plan';
import { NextCard, NextMeeting } from './next-meeting';
import { WeekHours } from './week-hours';
import styles from './today.module.css';

/** The first page: where to be next, which rooms can be used at once, and the day around it. */
export function TodayPage() {
  const { company, inCompany } = useCompany();
  const { user } = useSession();
  const now = useNow();
  const { date: today, time } = toVietnam(now);
  const sky = skyAt(time);
  const monday = mondayOf(today);
  const meetings = useMyMeetings(monday, dayAfter(monday, 6));
  // One stretch of time for the floor, the free rooms and the way to the booking page.
  const need = rightNow(now, 30, 2);
  const search = asSearch(need);
  const free = useQuery({
    queryKey: [...availabilityKey, search],
    queryFn: () => findRooms(company, search),
    refetchInterval: 60_000,
  });
  const { day: schedule, rooms } = useSchedule(
    today,
    true,
    minute(need.time) + need.minutes > 1440,
  );

  const week = weekOf(monday, meetings.data?.items ?? []);
  const pieces = week.find(({ date }) => date === today)!.pieces;
  const mine = pieces.map(({ meeting }) => meeting).filter((meeting) => !isOff(meeting));
  const next = mine.find(({ state, endAt }) => !isOver(state) && Date.parse(endAt) > now.getTime());
  const canBook = mayBook(user);
  const [, month, day] = today.split('-').map(Number);

  return (
    <section data-board>
      <header className={styles.head}>
        <div>
          <div className={styles.sr}>
            <PageTitle>Hôm nay</PageTitle>
          </div>
          <p className={styles.hello}>
            {greeting(time)}, {user?.fullName.trim().split(/\s+/).slice(-2).join(' ')}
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

      <Unanswered />

      <div className={styles.top}>
        {!meetings.data ? (
          meetings.error ? (
            <LoadFailed
              error={meetings.error}
              onRetry={() =>
                void Promise.all([meetings.refetch(), free.refetch(), schedule.refetch()])
              }
            />
          ) : (
            <Loading />
          )
        ) : next ? (
          <NextMeeting
            meeting={next}
            now={now}
            sky={sky}
            room={rooms.find(({ id }) => id === next.room.id)}
          />
        ) : (
          <NextCard
            title={mine.length > 0 ? 'Hôm nay bạn đã họp xong' : 'Hôm nay bạn không có cuộc họp'}
            picture={<RoomPicture hue={85} capacity={10} equipment={['Máy chiếu']} sky={sky} lit />}
          >
            {free.data && (
              <p>
                {free.data.rooms.length > 0
                  ? `${free.data.rooms.length} phòng đang trống nếu bạn cần dùng ngay.`
                  : 'Lúc này không có phòng nào trống.'}
              </p>
            )}
            {canBook && (
              <div className={styles.book}>
                <ButtonLink kind="lamp" to={inCompany('/book')}>
                  Đặt phòng
                </ButtonLink>
              </div>
            )}
          </NextCard>
        )}

        {/* Without a network the page has said so already. */}
        {!(schedule.error && meetings.error) && (
          <section className={`${styles.card} ${styles.floor}`}>
            <h2 id="floor">Phòng ngay lúc này</h2>
            {schedule.data ? (
              rooms.length > 0 ? (
                <>
                  <p className={styles.quiet}>
                    {rooms.filter((room) => roomNow(room, need).isFree).length} trên {rooms.length}{' '}
                    phòng đang sáng đèn, dùng được ngay
                  </p>
                  <FloorPlan rooms={rooms} need={need} sky={sky} />
                </>
              ) : (
                <>
                  <p className={styles.quiet}>Chưa có phòng nào.</p>
                  {user?.roles.includes('ADMIN') && (
                    <ButtonLink to={inCompany('/rooms/new')}>
                      <Plus />
                      Thêm phòng
                    </ButtonLink>
                  )}
                </>
              )
            ) : schedule.error ? (
              <div className={styles.failed}>
                <p>Chưa tải được tình trạng phòng.</p>
                <Button onClick={() => void schedule.refetch()}>Thử lại</Button>
              </div>
            ) : (
              <Loading />
            )}
          </section>
        )}
      </div>

      {meetings.data && (
        <section className={styles.card}>
          <h2 id="agenda">Lịch hôm nay</h2>
          <p className={styles.quiet}>
            {pieces.length === 0
              ? 'Chưa có gì. Cuộc họp bạn đặt hoặc được mời sẽ hiện ở đây.'
              : canBook && 'Bấm vào khoảng trống để đặt phòng.'}
          </p>
          <DayRuler date={today} now={minute(time)} pieces={pieces} canBook={canBook} />
        </section>
      )}

      <div className={styles.low}>
        <section className={styles.card}>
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
                <ArrowRight />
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
          <section className={`${styles.card} ${styles.week}`}>
            <h2 id="week">Tuần này</h2>
            <WeekHours days={week} today={today} />
          </section>
        )}
      </div>
    </section>
  );
}
