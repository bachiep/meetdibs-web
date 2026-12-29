import { skipToken, useQuery } from '@tanstack/react-query';
import { Search as SearchIcon } from 'lucide-react';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useSearchParams } from 'react-router';
import { hasProblem } from '../../shared/field-problem';
import { formatRange, formatWeekday, toVietnam } from '../../shared/time';
import { Button } from '../../shared/ui/button';
import { Field, SelectField } from '../../shared/ui/field';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { RoomCards } from '../rooms/room-cards';
import { EquipmentNeeds } from './equipment-needs';
import {
  findRooms,
  periodOf,
  reasonText,
  Search,
  searchIn,
  type Availability,
} from './find-room-api';
import styles from './find-room.module.css';

const QUARTERS = ['00', '15', '30', '45'];
const TIMES = Array.from({ length: 24 }, (_, hour) =>
  QUARTERS.map((minute) => `${String(hour).padStart(2, '0')}:${minute}`),
).flat();
const LENGTHS = Array.from({ length: 32 }, (_, index) => (index + 1) * 15);

function lengthText(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} giờ`, rest > 0 && `${rest} phút`].filter(Boolean).join(' ');
}

/** The quarter going on now can still be booked. */
function currentQuarter() {
  const quarter = 15 * 60_000;
  return toVietnam(new Date(Math.floor(Date.now() / quarter) * quarter));
}

export function FindRoomPage() {
  const [address, setAddress] = useSearchParams();
  const asked = searchIn(address);
  const result = useQuery({
    queryKey: ['availability', asked],
    queryFn: asked ? () => findRooms(asked) : skipToken,
  });
  const isPast = hasProblem(result.error, 'startAt', 'IN_PAST');
  const isTooFar = hasProblem(result.error, 'startAt', 'TOO_FAR');

  const [now] = useState(currentQuarter);
  const [date, setDate] = useState(asked?.date ?? now.date);
  const [time, setTime] = useState(asked?.time ?? now.time);
  const [minutes, setMinutes] = useState(asked?.minutes ?? 60);
  const [people, setPeople] = useState(asked ? String(asked.people) : '');
  const [equipment, setEquipment] = useState(asked?.equipment ?? []);
  const [isChecked, setChecked] = useState(false);
  const dateInput = useRef<HTMLInputElement>(null);
  const timeInput = useRef<HTMLSelectElement>(null);
  const peopleInput = useRef<HTMLInputElement>(null);

  // Each refused search counts, also when the same one is sent twice.
  useEffect(() => {
    if (isPast) timeInput.current?.focus();
    if (isTooFar) dateInput.current?.focus();
  }, [isPast, isTooFar, result.errorUpdatedAt]);

  const form = Search.safeParse({ date, time, minutes, people, equipment });
  // What the API refused no longer applies once the day or the time is changed.
  const isSameStart = date === asked?.date && time === asked.time;
  const isWrong = (field: keyof Search) =>
    form.error?.issues.some(({ path }) => path[0] === field) === true;

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!form.success) {
      if (isWrong('date')) dateInput.current?.focus();
      else peopleInput.current?.focus();
      return;
    }
    const next = new URLSearchParams({ date, time, minutes: String(minutes), people });
    for (const need of equipment) next.append('equipment', need);
    // The same search again: someone may have booked or cancelled meanwhile.
    if (next.toString() === address.toString()) void result.refetch();
    else setAddress(next, { replace: true });
  };

  return (
    <section className={styles.page}>
      <PageTitle>Tìm phòng trống</PageTitle>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <Field
          label="Ngày"
          type="date"
          ref={dateInput}
          value={date}
          error={
            isChecked && isWrong('date')
              ? 'Chọn ngày.'
              : isTooFar && isSameStart
                ? 'Chỉ đặt trước được tối đa 90 ngày.'
                : undefined
          }
          onChange={(event) => setDate(event.target.value)}
        />
        <SelectField
          label="Bắt đầu"
          ref={timeInput}
          value={time}
          error={isPast && isSameStart ? 'Giờ này đã qua.' : undefined}
          onChange={(event) => setTime(event.target.value)}
        >
          {TIMES.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </SelectField>
        <SelectField
          label="Kéo dài"
          value={minutes}
          onChange={(event) => setMinutes(Number(event.target.value))}
        >
          {LENGTHS.map((option) => (
            <option key={option} value={option}>
              {lengthText(option)}
            </option>
          ))}
        </SelectField>
        <Field
          label="Số người"
          inputMode="numeric"
          ref={peopleInput}
          value={people}
          error={isChecked && isWrong('people') ? 'Nhập từ 1 đến 1000.' : undefined}
          onChange={(event) => setPeople(event.target.value)}
        />
        <EquipmentNeeds value={equipment} onChange={setEquipment} />
        <div className={styles.send}>
          <Button kind="primary" type="submit" sending={result.isFetching}>
            <SearchIcon />
            Tìm phòng
          </Button>
          {/* A date field shows the day the way the device is set, which may be month first. */}
          {!isWrong('date') && <p>{describe({ date, time, minutes })}</p>}
        </div>
      </form>
      {asked && !isPast && !isTooFar && (
        <>
          {result.data ? (
            <Found search={asked} {...result.data} />
          ) : result.error && !result.isFetching ? (
            <LoadFailed error={result.error} onRetry={() => void result.refetch()} />
          ) : (
            <Loading />
          )}
        </>
      )}
    </section>
  );
}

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

function Found({ search, rooms, noneBecause }: Availability & { search: Search }) {
  if (noneBecause) {
    return (
      <PageState picture="full">
        <p role="status">{whyNone(noneBecause, search)}</p>
      </PageState>
    );
  }
  return (
    <>
      <p role="status" className={styles.summary}>
        {rooms.length} phòng trống: {describe(search)}
      </p>
      <RoomCards rooms={rooms} people={search.people} describe={reasonText} />
    </>
  );
}
