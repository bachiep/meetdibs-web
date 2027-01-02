import { useQueries, useQuery } from '@tanstack/react-query';
import {
  CalendarDays,
  ChevronRight,
  Lightbulb,
  Mail,
  Projector,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { spanOn } from '../features/booking/day-bar';
import { clock, minute, roomNow, type DayRoom } from '../features/booking/need';
import { useSchedule } from '../features/booking/use-need-form';
import { listUsers, usersKey } from '../features/users/users-api';
import { listInvitations, invitationsKey } from '../features/invitations/invitations-api';
import { listUpcoming } from '../features/upcoming/upcoming-api';
import { equipmentKey, listDevices } from '../shared/equipment-api';
import { Button } from '../shared/ui/button';
import { useCompany } from '../shared/company';
import { formatWeekday, toVietnam } from '../shared/time';
import { useNow } from '../shared/use-now';
import { Loading, LoadFailed, PageHead } from '../shared/ui/page';
import styles from './manage-page.module.css';
import { manage, managed } from './places';

export function ManagePage() {
  const { company, inCompany } = useCompany();
  const { date, time } = toVietnam(useNow());
  const { day, rooms } = useSchedule(date, true, false);
  const active = { q: '', page: 1, status: 'ACTIVE' } as const;
  const users = useQuery({
    queryKey: [...usersKey, active],
    queryFn: () => listUsers(company, active),
  });
  const note = [
    time + ', ' + formatWeekday(date) + ' ' + date.slice(5).split('-').reverse().join('/'),
    day.isSuccess && rooms.length + ' phòng',
    users.error
      ? 'chưa tải được số người dùng'
      : users.data && users.data.total + ' người đang dùng',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <section data-board className={styles.page}>
      <PageHead title={manage.label} note={note} />
      {day.isSuccess && <Counts rooms={rooms} time={time} />}
      <div className={styles.columns}>
        <section className={styles.board} aria-labelledby="room-day">
          <header>
            <h2 id="room-day">Hôm nay, theo phòng</h2>
            <div className={styles.legend}>
              <span>Đã đặt</span>
              <span>Trống</span>
            </div>
          </header>
          {!day.isSuccess ? (
            day.error ? (
              <LoadFailed error={day.error} onRetry={() => void day.refetch()} />
            ) : (
              <Loading />
            )
          ) : rooms.length === 0 ? (
            <p>Chưa có phòng nào.</p>
          ) : (
            <Tracks rooms={rooms} now={minute(time)} />
          )}
        </section>
        <div className={styles.side}>
          <Tasks rooms={rooms} schedule={day.status} />
          <nav aria-label="Quản lý" className={styles.links}>
            {managed.map(({ to, label, Icon }) => (
              <Link key={to} viewTransition to={inCompany(to)}>
                <Icon />
                {label}
                <ChevronRight />
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </section>
  );
}

function Counts({ rooms, time }: { rooms: DayRoom[]; time: string }) {
  const { inCompany } = useCompany();
  const free = rooms.filter((room) => roomNow(room, { time, minutes: 1 }).isFree).length;
  const fixing = rooms.filter((r) => r.status === 'MAINTENANCE').length;
  const booked = rooms.reduce((sum, r) => sum + r.busy.length, 0);
  const tile = (Icon: LucideIcon, hue: number, count: number, label: string) => (
    <Link viewTransition to={inCompany('/rooms')}>
      <i style={{ '--hue': hue } as React.CSSProperties}>
        <Icon />
      </i>
      <span>
        <b>{count}</b> {label}
      </span>
    </Link>
  );
  return (
    <div role="group" aria-label="Số liệu hôm nay" className={styles.tiles}>
      {tile(Users, 250, rooms.length - free - fixing, 'phòng đang có lịch')}
      {tile(Lightbulb, 85, free, 'phòng đang trống')}
      {tile(Wrench, 30, fixing, 'đang bảo trì')}
      {tile(CalendarDays, 150, booked, 'lượt đặt hôm nay')}
    </div>
  );
}

const hour = (m: number) => (m === 1440 ? '24:00' : clock(m));

function Tracks({ rooms, now }: { rooms: DayRoom[]; now: number }) {
  const { inCompany } = useCompany();
  const late = rooms.some((r) => r.busy.some((b) => b.start < 480 || b.end > 1080));
  const [start, end] = late ? ([0, 1440] as const) : ([480, 1080] as const);
  const span = spanOn([start, end]);
  return (
    <>
      <div className={styles.axis} aria-hidden="true">
        {[0, 1, 2, 3, 4].map((n) => (
          <span key={n}>{hour(start + ((end - start) * n) / 4)}</span>
        ))}
      </div>
      {rooms.map(({ id, name, capacity, status, busy }) => {
        const fixing = status === 'MAINTENANCE';
        const hours = busy
          .map((b) => 'Bận ' + hour(Math.max(0, b.start)) + '–' + hour(Math.min(1440, b.end)))
          .join(', ');
        return (
          <Link
            key={id}
            viewTransition
            className={styles.lane}
            title={name}
            to={inCompany('/rooms/' + id)}
          >
            <span className={styles.room}>
              <b>{name}</b>
              <small>{capacity} chỗ</small>
            </span>
            <span
              className={styles.track}
              role="img"
              aria-label={fixing ? 'Bảo trì' : hours || 'Trống'}
              data-fixing={fixing || undefined}
            >
              {fixing
                ? 'Bảo trì'
                : busy.map((b) => <i key={b.start} style={span(b.start, b.end)} />)}
              {now >= start && now < end && <em style={{ left: span(now, now).left }} />}
            </span>
          </Link>
        );
      })}
    </>
  );
}

function Tasks({
  rooms,
  schedule,
}: {
  rooms: DayRoom[];
  schedule: 'pending' | 'error' | 'success';
}) {
  const { company, inCompany } = useCompany();
  const fixing = rooms.filter((room) => room.status === 'MAINTENANCE');
  const upcoming = useQueries({
    queries: fixing.map((room) => ({
      queryKey: ['upcoming', 'rooms', room.id],
      queryFn: () => listUpcoming(company, 'rooms', room.id),
    })),
  });
  const invites = useQuery({
    queryKey: [...invitationsKey, 1],
    queryFn: () => listInvitations(company, 1),
  });
  const search = { q: '', typeId: '', page: 1, status: 'MAINTENANCE' } as const;
  const equipment = useQuery({
    queryKey: [...equipmentKey, search],
    queryFn: () => listDevices(company, search),
  });
  const entries = [
    ...fixing.map((room, i) => ({
      query: upcoming[i]!,
      name: 'lịch của ' + room.name,
      to: '/rooms/' + room.id,
      Icon: Wrench,
      hue: 30,
      title: room.name + ' đang bảo trì',
      note: upcoming[i]!.data?.total + ' cuộc họp sắp tới bị ảnh hưởng',
    })),
    {
      query: invites,
      name: 'lời mời',
      to: '/users/invitations',
      Icon: Mail,
      hue: 250,
      title: invites.data?.total + ' lời mời chưa nhận',
      note: '',
    },
    {
      query: equipment,
      name: 'thiết bị',
      to: '/equipment',
      Icon: Projector,
      hue: 85,
      title: equipment.data?.total + ' thiết bị đang bảo trì',
      note: '',
    },
  ];
  return (
    <section aria-labelledby="tasks" className={styles.tasks}>
      <h2 id="tasks">Cần xử lý</h2>
      {entries.map(({ query, name, to, Icon, hue, title, note }) =>
        query.error ? (
          <div key={to} role="alert">
            Chưa tải được {name}. <Button onClick={() => void query.refetch()}>Thử lại</Button>
          </div>
        ) : query.data?.total ? (
          <Link key={to} viewTransition to={inCompany(to)}>
            <i style={{ '--hue': hue } as React.CSSProperties}>
              <Icon />
            </i>
            <span>
              {title}
              {note && <small>{note}</small>}
            </span>
            <b>Xem</b>
          </Link>
        ) : null,
      )}
      {(schedule === 'pending' || entries.some(({ query }) => query.isPending)) && <Loading />}
      {schedule === 'error' && <p>Chưa tải được lịch phòng.</p>}
      {schedule === 'success' &&
        entries.every(({ query }) => query.isSuccess && query.data.total === 0) && (
          <p>Không có việc cần xử lý.</p>
        )}
    </section>
  );
}
