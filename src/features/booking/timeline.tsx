import { useState, type PointerEvent } from 'react';
import { DayBar, spanOn } from './day-bar';
import { clock, dayAfter, minute, type DayRoom, type Need } from './need';
import { windowOf } from './time-picker';
import styles from './room-card.module.css';
export function Timeline({
  room,
  need,
  expanded,
  choose,
}: {
  room: DayRoom;
  need: Need;
  expanded: boolean;
  choose: (patch: Partial<Need>) => void;
}) {
  const start = minute(need.time);
  const [a, b] = windowOf(start, start + need.minutes);
  const box = spanOn([a, b]);
  const [selection, setSelection] = useState<{ anchor: number; from: number; to: number } | null>(
    null,
  );
  function at(e: PointerEvent<HTMLButtonElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return Math.max(
      a,
      Math.min(
        b - 15,
        a + 15 * Math.floor((((e.clientX - rect.left) / rect.width) * (b - a)) / 15),
      ),
    );
  }
  function draw(anchor: number, t: number) {
    const from = Math.min(anchor, t),
      to = Math.min(from + 480, t === anchor ? anchor + need.minutes : Math.max(t, anchor));
    return { anchor, from, to };
  }
  function select(from: number, to: number) {
    choose({
      time: clock(from),
      date: from >= 1440 ? dayAfter(need.date) : need.date,
      minutes: to - from,
    });
  }
  const chosen = (
    <b style={selection ? box(selection.from, selection.to) : box(start, start + need.minutes)} />
  );
  return expanded ? (
    <button
      type="button"
      aria-label={'Chọn giờ cho ' + room.name}
      aria-description={room.busy
        .map((t) => 'Bận ' + clock(Math.max(t.start, 0)) + '–' + clock(t.end))
        .join(', ')}
      className={styles.line}
      disabled={room.status !== 'ACTIVE'}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setSelection(draw(at(e), at(e)));
      }}
      onPointerMove={(e) => {
        if (selection && e.isPrimary) setSelection(draw(selection.anchor, at(e)));
      }}
      onPointerUp={(e) => {
        if (!selection || !e.isPrimary) return;
        const { from, to } = draw(selection.anchor, at(e));
        setSelection(null);
        select(from, to);
      }}
      onPointerCancel={() => setSelection(null)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const t = Math.max(
            a,
            Math.min(b - 15, (selection?.from ?? start) + (e.key === 'ArrowLeft' ? -15 : 15)),
          );
          setSelection(draw(t, t));
        }
      }}
      onBlur={() => setSelection(null)}
      onClick={(e) => {
        if (!e.detail && selection) {
          select(selection.from, selection.to);
          setSelection(null);
        }
      }}
    >
      {room.busy
        .filter((t) => t.start < b && t.end > a)
        .map((t) => {
          const hours = clock(Math.max(t.start, 0)) + '–' + clock(t.end);
          return (
            <span key={t.start} style={box(t.start, t.end)} title={'Bận ' + hours}>
              <em>Bận</em>
              <small>{hours}</small>
            </span>
          );
        })}
      {chosen}
    </button>
  ) : (
    <DayBar busy={room.busy} window={[a, b]}>
      {chosen}
    </DayBar>
  );
}
