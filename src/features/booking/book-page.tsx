import { skipToken, useQuery } from '@tanstack/react-query';
import { useMemo, useState, useEffect } from 'react';
import { useCompany } from '../../shared/company';
import { hasProblem } from '../../shared/field-problem';
import { formatRange, formatWeekday } from '../../shared/time';
import { LoadFailed, PageTitle } from '../../shared/ui/page';
import { Slider } from '../../shared/ui/slider';
import {
  findRooms,
  periodOf,
  reasonText,
  scheduleOn,
  type Availability,
  type Search,
} from './booking-api';
import {
  useNeed,
  nowAtQuarter,
  dayAfter,
  minute,
  asSearch,
  onDay,
  freeRooms,
  nextFree,
  taken,
  clock,
  type Need,
  type DayRoom,
} from './need';
import { NeedFields } from './need-fields';
import { RoomCard } from './room-card';
import { TimePicker, type Period, windowOf } from './time-picker';
import styles from './booking.module.css';

function describe(search: Pick<Search, 'date' | 'time' | 'minutes'>): string {
  const { startAt, endAt } = periodOf(search);
  return `${formatWeekday(search.date)}, ${formatRange(startAt, endAt)}`;
}

function whyNone(reason: NonNullable<Availability['noneBecause']>, search: Search): string {
  const { people } = search;
  switch (reason) {
    case 'TOO_SMALL':
      return `Không có phòng nào đủ ${people} chỗ. Thử ít người hơn.`;
    case 'BUSY':
      return `Các phòng đủ ${people} chỗ đều đã có người đặt: ${describe(search)}. Thử giờ khác.`;
    case 'NO_EQUIPMENT':
      return `Có phòng trống đủ ${people} chỗ nhưng không đủ thiết bị: ${describe(search)}. Thử bớt thiết bị hoặc chọn giờ khác.`;
  }
}

function useDay(date: string, enabled: boolean) {
  const { company } = useCompany();
  return useQuery({
    queryKey: ['rooms', 'schedule', date],
    queryFn: () => scheduleOn(company, date),
    enabled,
    refetchInterval: 60000,
  });
}
export function BookPage() {
  const { company } = useCompany();
  const [saved, save] = useNeed();
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState<Period | null>(null);
  const [invalidPeople, setInvalidPeople] = useState<string | null>(null);
  const [invalidDate, setInvalidDate] = useState<string | null>(null);
  const [now, setNow] = useState(nowAtQuarter);
  useEffect(() => {
    const timer = setInterval(() => setNow(nowAtQuarter()), 60000);
    return () => clearInterval(timer);
  }, []);
  const today = now.today.date;
  const need = { ...saved, ...preview };
  const raw = invalidPeople ?? String(need.people);
  const date = invalidDate ?? need.date;
  const past = date === today ? minute(now.today.time) : 0;
  const early = date !== '' && (date < today || minute(need.time) + 15 <= past);
  const canSearch = invalidPeople === null && invalidDate === null && !early;
  const asked = asSearch(saved);
  const result = useQuery({
    queryKey: ['availability', asked],
    queryFn: canSearch && !preview ? () => findRooms(company, asked) : skipToken,
    refetchInterval: 60000,
  });
  const tooFar = hasProblem(result.error, 'startAt', 'TOO_FAR');
  const timeError =
    early || (!preview && hasProblem(result.error, 'startAt', 'IN_PAST'))
      ? 'Giờ này đã qua.'
      : undefined;
  const dateError = !date
    ? 'Chọn ngày.'
    : date > dayAfter(today, 90) || tooFar
      ? 'Chỉ đặt trước được tối đa 90 ngày.'
      : undefined;
  function change(patch: Partial<Need>) {
    setNow(nowAtQuarter());
    setPreview(null);
    if (patch.date !== undefined) {
      const bad = !patch.date || patch.date < today || patch.date > dayAfter(today, 90);
      setInvalidDate(bad ? patch.date : null);
      if (bad) return;
    }
    save(patch);
  }
  const day = useDay(saved.date, invalidDate === null);
  const after = useDay(
    dayAfter(saved.date),
    invalidDate === null &&
      (minute(need.time) + need.minutes > 1440 || result.data?.noneBecause === 'BUSY'),
  );
  const rooms = useMemo(
    () => onDay(saved.date, day.data?.rooms ?? [], after.data?.rooms ?? []),
    [saved.date, day.data, after.data],
  );
  const data = canSearch && !timeError && !dateError && !result.error ? result.data : undefined;
  const complete = day.isSuccess && (minute(need.time) + need.minutes <= 1440 || after.isSuccess);
  const local = preview && canSearch && complete ? freeRooms(rooms, need) : [];
  const count = preview
    ? canSearch && complete
      ? need.equipment.length
        ? 'Đang kiểm tra thiết bị'
        : local.length + ' phòng trống'
      : 'Đặt phòng'
    : data
      ? data.rooms.length + ' phòng trống'
      : 'Đặt phòng';
  const [first, last] = windowOf(minute(need.time), minute(need.time) + need.minutes);
  const suggest = !preview && data?.noneBecause === 'BUSY' && day.isSuccess && after.isSuccess;
  const suggestion = suggest ? nextFree(rooms, need) : null;
  const map = new Map(rooms.map((r) => [r.id, r]));
  // Keep positions stable under the pointer. Only a completed search may rank rooms.
  const ranked = data?.rooms ?? [];
  const ids = new Set(ranked.map((r) => r.id));
  const lit = new Set(local.map((r) => r.id));
  const cards: { room: DayRoom; reason: string | undefined }[] = [];
  if (preview ? complete && canSearch : data) {
    for (const r of ranked) {
      cards.push({
        room: map.get(r.id) ?? { ...r, busy: [] },
        reason: preview ? (lit.has(r.id) ? r.capacity + ' chỗ' : undefined) : reasonText(r),
      });
    }
    for (const room of rooms) {
      if (ids.has(room.id)) continue;
      if (
        room.status === 'MAINTENANCE' ||
        (room.capacity >= need.people && (preview || taken(room, minute(need.time), need.minutes)))
      ) {
        cards.push({ room, reason: lit.has(room.id) ? room.capacity + ' chỗ' : undefined });
      }
    }
  }
  const failure = [result, day, ...(after.isEnabled ? [after] : [])].find(
    (q) => q.error && !q.isFetching,
  );
  return (
    <section className={styles.page}>
      <header className={styles.head}>
        <div>
          <div className={styles.sr}>
            <PageTitle>Đặt phòng</PageTitle>
          </div>
          <h2 key={count}>{count}</h2>
          <p role="status">
            {!preview && data?.noneBecause ? (
              whyNone(data.noneBecause, asked)
            ) : canSearch ? (
              <>
                <span className={styles.sr}>{describe(need)}</span>
                <span aria-hidden="true">
                  {need.date === today
                    ? 'Hôm nay'
                    : need.date.slice(8) + '/' + need.date.slice(5, 7)}
                  , {need.time} – {clock(minute(need.time) + need.minutes)}
                  {minute(need.time) + need.minutes >= 1440 ? ' hôm sau' : ''}, từ {need.people}{' '}
                  người
                </span>
              </>
            ) : (
              'Kiểm tra lại điều kiện tìm phòng.'
            )}
          </p>
        </div>
        <div className={styles.mode}>
          <Slider className={styles.pill} />
          {['Phòng', 'Dòng thời gian'].map((name, i) => (
            <button key={name} aria-pressed={expanded === !!i} onClick={() => setExpanded(!!i)}>
              {name}
            </button>
          ))}
        </div>
      </header>
      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          e.currentTarget.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
        }}
      >
        <button type="submit" hidden>
          Tìm phòng
        </button>
        <NeedFields
          need={{ ...need, date }}
          change={change}
          today={today}
          dateError={dateError}
          raw={raw}
          peopleError={invalidPeople !== null ? 'Nhập từ 1 đến 1000.' : undefined}
          setRaw={(v) => {
            if (!/^[1-9]\d{0,3}$/.test(v) || Number(v) > 1000) {
              setInvalidPeople(v);
              return;
            }
            setInvalidPeople(null);
            change({ people: Number(v) });
          }}
        />
        <TimePicker
          need={need}
          rooms={canSearch ? rooms : []}
          past={past}
          error={timeError}
          onChange={setPreview}
          onDone={change}
        />
      </form>
      {failure?.error && !timeError && !dateError && (
        <LoadFailed error={failure.error} onRetry={() => void failure.refetch()} />
      )}
      {suggest &&
        (suggestion ? (
          <button className={styles.suggest} onClick={() => change({ time: suggestion.time })}>
            {suggestion.time} thì {suggestion.room.name} trống
          </button>
        ) : (
          <p>Hãy đổi ngày để tìm phòng trống.</p>
        ))}
      {expanded && (
        <div className={styles.axis}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i}>{clock(first + (i * (last - first)) / 6)}</span>
          ))}
        </div>
      )}
      <ul className={expanded ? styles.timeline : styles.grid}>
        {cards.map(({ room, reason }, i) => (
          <RoomCard
            key={room.id}
            room={room}
            reason={reason}
            checking={!!preview && need.equipment.length > 0}
            best={!preview && !!reason && i === 0}
            need={need}
            expanded={expanded}
            choose={change}
          />
        ))}
      </ul>
    </section>
  );
}
