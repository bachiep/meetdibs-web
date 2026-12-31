import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useCompany } from '../../shared/company';
import { groupByPlace } from '../../shared/places-of-rooms';
import { statusNames } from '../../shared/rooms-api';
import { Button } from '../../shared/ui/button';
import { FLOOR_ROOMS, FloorPicture, pinsOf } from '../../shared/ui/floor-picture';
import type { Sky } from '../../shared/ui/room-look';
import { hueOf } from '../../shared/ui/room-picture';
import { asQuery, clock, minute, taken, type DayRoom, type Need } from '../booking/need';
import styles from './floor-plan.module.css';

/** Whether a room can be used for as long as `need` says, and until when that stays so. */
export function roomNow(room: DayRoom, need: Need): { isFree: boolean; text: string } {
  if (room.status !== 'ACTIVE') return { isFree: false, text: statusNames[room.status] };
  const start = minute(need.time);
  const busy = taken(room, start, need.minutes);
  if (busy) {
    const text = busy.start <= start ? `Bận tới ${clock(busy.end)}` : null;
    return { isFree: false, text: text ?? `Có người đặt ${clock(busy.start)}` };
  }
  const next = room.busy.find((one) => one.start >= start + need.minutes && one.start < 1440);
  return { isFree: true, text: next ? `Trống tới ${clock(next.start)}` : 'Trống tới hết ngày' };
}

/** The rooms of one place at a time, lit while they are free; each leads to its own page. */
export function FloorPlan({ rooms, need, sky }: { rooms: DayRoom[]; need: Need; sky: Sky }) {
  const { inCompany } = useCompany();
  const [chosen, setChosen] = useState<string | null>();
  const [from, setFrom] = useState(0);
  const places = groupByPlace(rooms);
  const place = places.find(({ name }) => name === chosen) ?? places[0]!;
  const first = from < place.rooms.length ? from : 0;
  const shown = place.rooms.slice(first, first + FLOOR_ROOMS);
  const pictured = shown.map((room) => ({
    id: room.id,
    hue: hueOf(room.id),
    capacity: room.capacity,
    equipment: room.equipment.map(({ type }) => type),
    lit: roomNow(room, need).isFree,
  }));
  const pins = pinsOf(pictured);
  const query = asQuery(need);

  return (
    <>
      {places.length > 1 && (
        <div className={styles.places} role="group" aria-label="Vị trí">
          {places.map(({ name }) => (
            <button
              key={name ?? ''}
              type="button"
              aria-pressed={name === place.name}
              onClick={() => {
                setChosen(name);
                setFrom(0);
              }}
            >
              {name ?? 'Chưa ghi vị trí'}
            </button>
          ))}
        </div>
      )}
      <div className={styles.plan}>
        <FloorPicture rooms={pictured} sky={sky} />
        {/* On a phone the names are too close together to tap, so the list stands below. */}
        {shown.map(({ id, name }, i) => (
          <span key={id} className={styles.name} style={at(pins[i]!)} aria-hidden="true">
            {name}
          </span>
        ))}
        <ul aria-labelledby="floor">
          {shown.map((room, i) => {
            const { isFree, text } = roomNow(room, need);
            return (
              <li key={room.id} style={at(pins[i]!)}>
                <Link viewTransition to={inCompany(`/book/${room.id}?${query}`)} title={room.name}>
                  <b>{room.name}</b>
                  <small data-free={isFree || undefined}>{text}</small>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <footer className={styles.foot}>
        <p>Vị trí trong hình chỉ để minh họa.</p>
        {place.rooms.length > FLOOR_ROOMS && (
          <div>
            <Button
              kind="icon"
              aria-label="Các phòng trước"
              disabled={first === 0}
              onClick={() => setFrom(first - FLOOR_ROOMS)}
            >
              <ChevronLeft />
            </Button>
            <span aria-live="polite">
              {first + 1}–{first + shown.length} trên {place.rooms.length} phòng
            </span>
            <Button
              kind="icon"
              aria-label="Các phòng sau"
              disabled={first + FLOOR_ROOMS >= place.rooms.length}
              onClick={() => setFrom(first + FLOOR_ROOMS)}
            >
              <ChevronRight />
            </Button>
          </div>
        )}
      </footer>
    </>
  );
}

const at = ({ x, y }: { x: number; y: number }) =>
  ({ '--x': `${x.toFixed(2)}%`, '--y': `${y.toFixed(2)}%` }) as CSSProperties;
