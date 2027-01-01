import { skipToken, useQuery } from '@tanstack/react-query';
import { ChartNoAxesGantt, LayoutGrid } from 'lucide-react';
import { useState } from 'react';
import { useCompany } from '../../shared/company';
import { hasProblem } from '../../shared/field-problem';
import { formatRange, formatWeekday } from '../../shared/time';
import { LoadFailed, PageTitle } from '../../shared/ui/page';
import { Slider } from '../../shared/ui/slider';
import {
  availabilityKey,
  findRooms,
  periodOf,
  reasonText,
  type Availability,
  type Search,
} from './booking-api';
import { BestRoom } from './best-room';
import { hoursOf, minute, asSearch, freeRooms, nextFree, taken, clock, type DayRoom } from './need';
import { NeedFields } from './need-fields';
import { RoomCard } from './room-card';
import { TimePicker, windowOf } from './time-picker';
import { TOO_FAR, useNeedForm, useSchedule } from './use-need-form';
import { WithMove } from './with-move';
import styles from './book.module.css';
import fields from './need.module.css';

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

interface Card {
  room: DayRoom;
  reason: string | undefined;
}

export const BookPage = () => <WithMove>{(moving) => <FindRoom isMove={!!moving} />}</WithMove>;

function FindRoom({ isMove }: { isMove: boolean }) {
  const { company } = useCompany();
  const form = useNeedForm();
  const { saved, need, preview, change, past, isValid: canSearch } = form;
  const { today, dateError: badDate } = form.fields;
  const [expanded, setExpanded] = useState(false);
  const asked = asSearch(saved);
  const result = useQuery({
    queryKey: [...availabilityKey, asked],
    queryFn: canSearch && !preview ? () => findRooms(company, asked) : skipToken,
    refetchInterval: 60000,
  });
  const timeError =
    form.isEarly || (!preview && hasProblem(result.error, 'startAt', 'IN_PAST'))
      ? 'Giờ này đã qua.'
      : undefined;
  const dateError =
    badDate ?? (hasProblem(result.error, 'startAt', 'TOO_FAR') ? TOO_FAR : undefined);
  const { day, after, rooms } = useSchedule(
    saved.date,
    form.hasDate,
    minute(need.time) + need.minutes > 1440 || result.data?.noneBecause === 'BUSY',
    saved.meeting,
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
  const fitting: Card[] = [];
  const others: Card[] = [];
  if (preview ? complete && canSearch : data) {
    for (const r of ranked) {
      fitting.push({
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
        others.push({ room, reason: lit.has(room.id) ? room.capacity + ' chỗ' : undefined });
      }
    }
  }
  const best = ranked[0];
  const compact = !expanded && !isMove;
  const listOf = (cards: Card[]) =>
    cards.map(({ room, reason }) => {
      const card = {
        room,
        reason,
        need,
        choose: change,
        checking: !!preview && need.equipment.length > 0,
        best: !preview && !!reason && room.id === best?.id,
      };
      return best?.id === room.id && compact ? (
        <BestRoom key={room.id} {...card} found={best} />
      ) : (
        <RoomCard
          compactRow={compact && !ids.has(room.id)}
          key={room.id}
          {...card}
          expanded={expanded}
        />
      );
    });
  const failure = [result, day, ...(after.isEnabled ? [after] : [])].find(
    (q) => q.error && !q.isFetching,
  );
  return (
    <section data-board className={fields.plain}>
      <header className={styles.head}>
        <div>
          <div className={styles.sr}>
            <PageTitle>{isMove ? 'Đổi giờ, phòng' : 'Đặt phòng'}</PageTitle>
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
                  , {hoursOf(need)}, từ {need.people} người
                </span>
              </>
            ) : (
              'Kiểm tra lại điều kiện tìm phòng.'
            )}
          </p>
        </div>
        <div className={styles.mode}>
          <Slider className={fields.pill} />
          <button aria-pressed={!expanded} onClick={() => setExpanded(false)}>
            <LayoutGrid />
            <span>Phòng</span>
          </button>
          <button aria-pressed={expanded} onClick={() => setExpanded(true)}>
            <ChartNoAxesGantt />
            <span>Dòng thời gian</span>
          </button>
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
        <NeedFields compact={compact} {...form.fields} dateError={dateError} />
        <TimePicker
          compact={compact}
          need={need}
          rooms={
            canSearch ? rooms.filter((r) => r.status === 'ACTIVE' && r.capacity >= need.people) : []
          }
          past={past}
          error={timeError}
          onChange={form.setPreview}
          onDone={change}
        />
        <p className={styles.hint}>
          Cột càng cao càng nhiều phòng trống. Kéo khoảng vàng để đổi giờ.
        </p>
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
      {expanded ? (
        <ul className={styles.timeline}>{listOf([...fitting, ...others])}</ul>
      ) : (
        <>
          {fitting.length > 0 && (
            <ul className={styles.grid} data-compact={compact || undefined}>
              {listOf(fitting)}
            </ul>
          )}
          {others.length > 0 && (
            <>
              {/* While dragging, some of them may light up. */}
              <h2 className={styles.busy}>{preview ? 'Các phòng khác' : 'Đang bận giờ này'}</h2>
              <ul className={compact ? styles.rows : styles.grid}>{listOf(others)}</ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
