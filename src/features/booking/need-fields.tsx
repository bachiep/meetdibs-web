import { useRef, useState } from 'react';
import { CalendarDays, Minus, Plus, SlidersHorizontal, Users } from 'lucide-react';
import { Slider } from '../../shared/ui/slider';
import { EquipmentNeeds } from './equipment-needs';
import { dayAfter, type Need } from './need';
import styles from './need.module.css';

interface DayFieldProps {
  need: Need;
  change: (patch: Partial<Need>) => void;
  today: string;
  dateError: string | undefined;
}
interface PeopleFieldProps {
  peopleError: string | undefined;
  raw: string;
  setRaw: (s: string) => void;
}

export function NeedFields(props: DayFieldProps & PeopleFieldProps & { compact: boolean }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { need, change, dateError, peopleError } = props;
  return (
    <div
      className={styles.fields}
      data-compact={props.compact || undefined}
      onKeyDown={(e) => {
        if (props.compact && open && e.key === 'Escape') {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <div className={styles.row}>
        <DayField {...props} />
        <PeopleField {...props} />
        {props.compact && (
          <button
            type="button"
            className={styles.toggle}
            ref={trigger}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <SlidersHorizontal size={17} /> Thiết bị
            {need.equipment.length > 0 && ` (${need.equipment.length})`}
          </button>
        )}
        <p className={styles.hint}>
          Cột cao có nhiều phòng trống. <span>Kéo để đổi giờ.</span>
        </p>
      </div>
      {dateError && <p id="dateError">{dateError}</p>}
      {peopleError && <p id="peopleError">{peopleError}</p>}
      {(!props.compact || open) && (
        <EquipmentNeeds value={need.equipment} onChange={(equipment) => change({ equipment })} />
      )}
    </div>
  );
}

/** Whoever shows it says `dateError` in an element with that id. */
export function DayField({ need, change, today, dateError }: DayFieldProps) {
  const days = Array.from({ length: 4 }, (_, i) => dayAfter(today, i));
  const short = (day: string) => day.slice(8) + '/' + day.slice(5, 7);
  const custom = need.date && !days.includes(need.date);
  return (
    <div className={styles.days}>
      <Slider className={styles.pill} />
      {days.map((day, i) => {
        const weekday = new Date(day).getUTCDay();
        return (
          <button
            key={day}
            type="button"
            aria-pressed={day === need.date}
            onClick={() => change({ date: day })}
          >
            <small>{i === 0 ? 'Hôm nay' : weekday ? 'T' + (weekday + 1) : 'CN'}</small>
            {short(day)}
          </button>
        );
      })}
      <label aria-current={custom ? 'true' : undefined}>
        <small>Khác</small>
        {custom ? short(need.date) : <CalendarDays size={17} />}
        <input
          aria-label="Ngày"
          type="date"
          value={need.date}
          min={today}
          max={dayAfter(today, 90)}
          aria-invalid={!!dateError}
          aria-describedby={dateError ? 'dateError' : undefined}
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => change({ date: e.target.value })}
        />
      </label>
    </div>
  );
}

/** Whoever shows it says `peopleError` in an element with that id. */
export function PeopleField({ peopleError, raw, setRaw }: PeopleFieldProps) {
  return (
    <div className={styles.people}>
      <label htmlFor="people">
        <Users aria-hidden="true" />
        <span>Số người</span>
      </label>
      <div>
        <button
          type="button"
          aria-label="Bớt một người"
          disabled={Number(raw) <= 1}
          onClick={() => setRaw(String(Number(raw) - 1))}
        >
          <Minus />
        </button>
        <input
          id="people"
          inputMode="numeric"
          value={raw}
          aria-invalid={!!peopleError}
          aria-describedby={peopleError ? 'peopleError' : undefined}
          onChange={(e) => setRaw(e.target.value)}
        />
        <button
          type="button"
          aria-label="Thêm một người"
          disabled={Number(raw) >= 1000}
          onClick={() => setRaw(String((Number(raw) || 0) + 1))}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}
