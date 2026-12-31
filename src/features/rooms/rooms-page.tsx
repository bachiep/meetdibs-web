import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Lightbulb, Plus, Users, Wrench, type LucideIcon } from 'lucide-react';
import { useCompany } from '../../shared/company';
import { groupByPlace } from '../../shared/places-of-rooms';
import { listAllRooms, roomsKey } from '../../shared/rooms-api';
import { toVietnam } from '../../shared/time';
import { useNow } from '../../shared/use-now';
import { Button, ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageHead, PageState } from '../../shared/ui/page';
import { roomNow, type DayRoom } from '../booking/need';
import { useSchedule } from '../booking/use-need-form';
import { RoomRows } from './room-rows';
import styles from './rooms-page.module.css';

/** Every room for the administrators, floor by floor, and how each stands right now. */
export function RoomsPage() {
  const { company, inCompany } = useCompany();
  const { date, time } = toVietnam(useNow());
  const list = useQuery({ queryKey: [...roomsKey, 'all'], queryFn: () => listAllRooms(company) });
  const { day, rooms: today } = useSchedule(date, true, false);

  const rooms = list.data ?? [];
  const inUse = rooms.filter(({ status }) => status !== 'INACTIVE');
  const closed = rooms.filter(({ status }) => status === 'INACTIVE');
  // Without the schedule nothing is said about now, rather than that every room is free.
  const known = day.data && new Map(today.map((room) => [room.id, room]));
  const groups = [
    ...groupByPlace(inUse).map(({ name, rooms }) => ({ name: name ?? 'Chưa ghi vị trí', rooms })),
    ...(closed.length > 0 ? [{ name: 'Đã ngừng dùng', rooms: closed }] : []),
  ];

  return (
    <section data-board className={styles.page}>
      <PageHead title="Phòng họp" note={list.data && `${rooms.length} phòng`}>
        <ButtonLink to={inCompany('/book')}>Tìm phòng trống</ButtonLink>
        <ButtonLink kind="primary" to={inCompany('/rooms/new')}>
          <Plus />
          Thêm phòng
        </ButtonLink>
      </PageHead>
      {!list.data ? (
        list.error ? (
          <LoadFailed error={list.error} onRetry={() => void list.refetch()} />
        ) : (
          <Loading />
        )
      ) : rooms.length === 0 ? (
        <PageState picture="free">
          <p>Chưa có phòng nào.</p>
        </PageState>
      ) : (
        <>
          {known ? (
            <Numbers rooms={inUse.flatMap(({ id }) => known.get(id) ?? [])} time={time} />
          ) : (
            day.error && (
              <div className={styles.failed}>
                <p>Chưa tải được lịch hôm nay.</p>
                <Button onClick={() => void day.refetch()}>Thử lại</Button>
              </div>
            )
          )}
          {groups.map(({ name, rooms }, i) => (
            <div key={name}>
              <h2 id={`place-${i}`}>{name}</h2>
              <RoomRows rooms={rooms} today={known} time={time} labelledBy={`place-${i}`} />
            </div>
          ))}
        </>
      )}
    </section>
  );
}

/** The first three are rooms, each counted once. The last one is bookings, so it stands apart. */
function Numbers({ rooms, time }: { rooms: DayRoom[]; time: string }) {
  const free = rooms.filter((room) => roomNow(room, { time, minutes: 1 }).isFree).length;
  const repaired = rooms.filter(({ status }) => status === 'MAINTENANCE').length;
  const booked = rooms.flatMap(({ busy }) => busy).filter(({ start }) => start >= 0).length;
  return (
    <div role="group" aria-label="Số liệu hôm nay" className={styles.numbers}>
      <Number Icon={Lightbulb} hue={85} count={free} name="đang trống" />
      <Number Icon={Users} hue={250} count={rooms.length - free - repaired} name="đang có lịch" />
      <Number Icon={Wrench} hue={25} count={repaired} name="bảo trì" />
      <Number Icon={CalendarDays} hue={150} count={booked} name="lượt đặt hôm nay" />
    </div>
  );
}

const Number = (props: { Icon: LucideIcon; hue: number; count: number; name: string }) => (
  <p>
    <i style={{ '--hue': props.hue } as React.CSSProperties}>
      <props.Icon />
    </i>
    <span>
      <b>{props.count}</b> {props.name}
    </span>
  </p>
);
