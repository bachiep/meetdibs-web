import { useRef, useState, type PointerEvent } from 'react';
import { lengthText } from '../../shared/time';
import { clock, hoursOf, minute, taken, type DayRoom, type Need } from './need';
import styles from './time-picker.module.css';
const QUARTERS = ['00', '15', '30', '45'];
const TIMES = Array.from({ length: 24 }, (_, hour) =>
  QUARTERS.map((minute) => `${String(hour).padStart(2, '0')}:${minute}`),
).flat();
const LENGTHS = Array.from({ length: 32 }, (_, index) => (index + 1) * 15);

export function windowOf(start: number, end: number): readonly [number, number] {
  return end > 1440 ? [720, 2160] : start < 420 || end > 1140 ? [0, 1440] : [420, 1140];
}
type Move = 'start' | 'end' | 'range';
export type Period = Pick<Need, 'time' | 'minutes'>;
const limit = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export function TimePicker({
  need,
  rooms = [],
  compact = false,
  room,
  past,
  error,
  onChange,
  onDone,
}: {
  need: Need;
  /** The rooms that could be used; the bars show how many of them are free. */
  rooms?: DayRoom[];
  compact?: boolean;
  /** Only this room: shows when it is taken instead. */
  room?: DayRoom | undefined;
  past: number;
  error: string | undefined;
  onChange: (next: Period | null) => void;
  onDone: (next: Period) => void;
}) {
  const start = minute(need.time),
    end = start + need.minutes;
  // The scale stays put while dragging. Changing it would pull the handle away from the pointer.
  const [held, setHeld] = useState<readonly [number, number] | null>(null);
  const [first, last] = held ?? windowOf(start, end);
  const span = last - first;
  const pos = (n: number) => ((limit(n, first, last) - first) / span) * 100 + '%';
  const chosen = {
    left: pos(start),
    width: ((limit(end, first, last) - limit(start, first, last)) / span) * 100 + '%',
  };
  const clash = room && taken(room, start, need.minutes);
  const drag = useRef<{ mode: Move; x: number; scale: number; a: number; b: number } | null>(null);
  function move(a: number, b: number, mode: Move, delta: number) {
    if (mode === 'start') a = limit(a + delta, Math.max(0, b - 480), Math.min(1425, b - 15));
    else if (mode === 'end') b = limit(b + delta, a + 15, a + 480);
    else {
      const shift = limit(delta, -a, 1425 - a);
      a += shift;
      b += shift;
    }
    return { time: clock(a), minutes: b - a };
  }
  function begin(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const { left, width } = el.getBoundingClientRect();
    const at = first + ((e.clientX - left) * span) / width;
    const handle = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]')?.dataset.mode;
    const mode = handle === 'start' || handle === 'end' ? handle : 'range';
    const shift =
      handle || (at >= start && at <= end)
        ? 0
        : Math.round((at - start - need.minutes / 2) / 15) * 15;
    const moved = move(start, end, mode, shift);
    const a = minute(moved.time);
    drag.current = { mode, x: e.clientX, scale: span / width, a, b: a + moved.minutes };
    el.setPointerCapture(e.pointerId);
    setHeld([first, last]);
    onChange(moved);
  }
  function update(e: PointerEvent<HTMLDivElement>, done: boolean) {
    const d = drag.current;
    if (!d || !e.isPrimary) return;
    const value = move(d.a, d.b, d.mode, Math.round(((e.clientX - d.x) * d.scale) / 15) * 15);
    if (done) {
      drag.current = null;
      setHeld(null);
      onDone(value);
    } else onChange(value);
  }
  const label = hoursOf(need);
  function handle(mode: Move, name: string) {
    return (
      <button
        type="button"
        key={mode}
        data-mode={mode}
        className={styles.knob}
        style={{ left: pos(mode === 'start' ? start : mode === 'end' ? end : (start + end) / 2) }}
        aria-label={name + ' · ' + label}
        title="Phím trái/phải để chỉnh 15 phút, Shift để đổi thời lượng"
        onKeyDown={(e) => {
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
          e.preventDefault();
          onDone(
            move(
              start,
              end,
              e.shiftKey ? 'end' : mode,
              e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 15 : -15,
            ),
          );
        }}
      />
    );
  }
  return (
    <div className={compact ? styles.compact : undefined}>
      <div className={styles.when}>
        <strong>{label}</strong>
        <div>
          <label>
            Bắt đầu
            <select
              aria-label="Bắt đầu"
              value={need.time}
              aria-invalid={!!error}
              aria-describedby={error ? 'timeError' : undefined}
              onChange={(e) => onDone({ time: e.target.value, minutes: need.minutes })}
            >
              {TIMES.map((time) => (
                <option key={time}>{time}</option>
              ))}
            </select>
          </label>
          <label>
            Kéo dài
            <select
              aria-label="Kéo dài"
              value={need.minutes}
              onChange={(e) => onDone({ time: need.time, minutes: Number(e.target.value) })}
            >
              {LENGTHS.map((n) => (
                <option key={n} value={n}>
                  {lengthText(n)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {error && <p id="timeError">{error}</p>}
      <div
        className={styles.scrub}
        onPointerDown={begin}
        onPointerMove={(e) => update(e, false)}
        onPointerUp={(e) => update(e, true)}
        onPointerCancel={() => {
          drag.current = null;
          setHeld(null);
          onChange(null);
        }}
      >
        <div
          className={styles.hist}
          data-room={room && ''}
          data-clash={clash && ''}
          aria-hidden="true"
        >
          <span style={chosen} />
          {room?.busy
            .filter((busy) => busy.start < last && busy.end > first)
            .map((busy) => (
              <em
                key={busy.start}
                title={`Bận ${clock(Math.max(busy.start, 0))}–${clock(busy.end)}`}
                style={{ left: pos(busy.start), right: `calc(100% - ${pos(busy.end)})` }}
              />
            ))}
          {Array.from({ length: room ? 0 : span / 15 }, (_, i) => {
            const t = first + 15 * i;
            const free = rooms.filter((r) => !taken(r, t, 15)).length;
            return (
              <i
                key={t}
                title={clock(t) + ' · ' + free + ' phòng trống'}
                style={{
                  transform: 'scaleY(' + (0.08 + (0.92 * free) / Math.max(1, rooms.length)) + ')',
                  opacity: t < past ? 0.35 : 1,
                  background: t >= start && t < end ? 'var(--lamp)' : undefined,
                }}
              />
            );
          })}
          {past >= first && past < last && <b style={{ left: pos(past) }} />}
        </div>
        <div className={styles.rail}>
          <span style={chosen} />
          {handle('start', 'Chỉnh giờ đầu')}
          {handle('end', 'Chỉnh giờ cuối')}
          {handle('range', 'Dời cả khoảng')}
        </div>
        <div className={styles.axis}>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i}>{clock(first + (i * span) / 6)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
