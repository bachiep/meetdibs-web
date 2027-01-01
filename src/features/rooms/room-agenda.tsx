import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import { useCompany } from '../../shared/company';
import { lengthText, formatWeekday } from '../../shared/time';
import type { Room } from '../../shared/rooms-api';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { clock, dayAfter, minute, nowAtQuarter, roomNow, type DayRoom } from '../booking/need';
import { useSchedule } from '../booking/use-need-form';
import styles from './rooms.module.css';

type Slot = { start: number; end: number; busy: boolean };

// Show every reservation, including those outside the 08:00–18:00 suggestions.
function roomSlots(busy: DayRoom['busy'], from: number) {
  const result: Slot[] = [];
  const untilClose = from >= 1080 ? 1440 : 1080;
  let cursor = Math.max(480, from);
  function gap(until: number) {
    const end = Math.min(untilClose, Math.floor(until / 15) * 15);
    if (end - cursor >= 15) result.push({ start: cursor, end, busy: false });
  }
  for (const period of busy) {
    gap(period.start);
    result.push({ start: Math.max(period.start, 0), end: Math.min(period.end, 1440), busy: true });
    cursor = Math.max(cursor, Math.ceil(period.end / 15) * 15);
  }
  gap(untilClose);
  return result;
}

export function useRoomAgenda(room: Room, allowed: boolean) {
  const { inCompany } = useCompany();
  const [now, setNow] = useState(nowAtQuarter);
  useEffect(() => {
    const timer = setInterval(() => setNow(nowAtQuarter()), 60000);
    return () => clearInterval(timer);
  }, []);
  const [selected, setSelected] = useState('');
  const today = now.today.date;
  const date = selected < today ? today : selected;
  const active = room.status === 'ACTIVE';
  const { day, rooms } = useSchedule(date, active, false);
  const scheduled = rooms.find((r) => r.id === room.id);
  const ready = active && day.isSuccess && scheduled?.status === 'ACTIVE';
  const current = date === today ? minute(now.today.time) : -1;
  const from = date !== today ? 0 : now.next.date === today ? minute(now.next.time) : 1440;
  const slots = ready ? roomSlots(scheduled.busy, from) : [];
  const path = inCompany('/book/' + room.id);
  function book(slot: Slot) {
    const query = new URLSearchParams({
      date,
      time: clock(slot.start),
      minutes: String(Math.min(slot.end - slot.start, 60)),
      people: String(Math.min(room.capacity, 2)),
    });
    return path + '?' + query.toString();
  }
  const first = slots.find((s) => !s.busy);
  const state =
    ready && date === today ? roomNow(scheduled, { time: now.today.time, minutes: 1 }) : null;
  const link =
    allowed && ready
      ? first
        ? book(first)
        : path + '?date=' + (from === 1440 ? dayAfter(date) : date)
      : null;
  return {
    link,
    state,
    agenda: (
      <section className={styles.panel} aria-label="Lịch phòng">
        <header className={styles.agendaHead}>
          <h2>Lịch phòng</h2>
          <div className={styles.days}>
            {[0, 1, 2, 3].map((i) => {
              const d = dayAfter(today, i);
              const w = new Date(d).getUTCDay();
              return (
                <button
                  type="button"
                  key={d}
                  aria-pressed={date === d}
                  aria-label={i ? formatWeekday(d) : 'Hôm nay'}
                  onClick={() => setSelected(d)}
                >
                  <small>{i ? (w ? 'T' + (w + 1) : 'CN') : 'Hôm nay'}</small>
                  {d.slice(-2)}
                </button>
              );
            })}
          </div>
        </header>
        {!active ? (
          <p>
            {room.status === 'MAINTENANCE'
              ? 'Đang bảo trì, chưa thể đặt phòng.'
              : 'Phòng đã ngừng dùng.'}
          </p>
        ) : day.isError ? (
          <LoadFailed error={day.error} onRetry={() => void day.refetch()} />
        ) : day.isPending ? (
          <Loading />
        ) : !ready ? (
          <p>Phòng không còn khả dụng.</p>
        ) : (
          <>
            <ol className={styles.slots}>
              {slots.map((slot) => {
                const start = clock(slot.start);
                const end = slot.end === 1440 ? '24:00' : clock(slot.end);
                const label =
                  slot.end <= current ? 'Đã xong' : slot.start <= current ? 'Đang dùng' : 'Đã đặt';
                return (
                  <li key={slot.start}>
                    <time>{start}</time>
                    {slot.busy ? (
                      <div className={styles.occupied}>
                        <b>{label}</b>
                        <span>tới {end}</span>
                      </div>
                    ) : allowed ? (
                      <Link to={book(slot)} aria-label={'Đặt ' + start + ' – ' + end}>
                        <b>Trống {lengthText(slot.end - slot.start)}</b>
                        <span>
                          <Plus size={16} /> Đặt
                        </span>
                      </Link>
                    ) : (
                      <div>Trống tới {end}</div>
                    )}
                  </li>
                );
              })}
            </ol>
            {!first && (
              <p>
                Không còn khoảng trống trong khung gợi ý. Hãy chọn ngày khác hoặc đổi giờ khi đặt.
              </p>
            )}
          </>
        )}
      </section>
    ),
  };
}
