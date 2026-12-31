import { useId, useMemo, type CSSProperties } from 'react';
import styles from './room-picture.module.css';
import { frameOf, LampLight, outlineOf, roomShapes, type RoomData } from './room-shapes';

/** A colour from 0 to 359 that belongs to this room; rooms made one after another look different. */
export function hueOf(id: string): number {
  let sum = 0;
  for (const char of id) sum = (Math.imul(sum, 31) + char.charCodeAt(0)) >>> 0;
  // Steps of the golden ratio spread neighbouring numbers around the circle.
  return Math.floor(((sum * 0.618034) % 1) * 360);
}

interface RoomPictureProps extends Omit<RoomData, 'seated'> {
  /** The light is on: the room can be used. The words next to the picture say it too. */
  lit: boolean;
  seated?: number;
}

/** A room as it is: its number of seats (60 at most), its equipment, and who sits there. */
export function RoomPicture({
  lit,
  seated = 0,
  hue,
  capacity,
  equipment,
  sky = 'day',
}: RoomPictureProps) {
  const light = useId();
  const types = equipment.join('|');
  // The light is only a class, so switching it on or off never draws the room again.
  const drawing = useMemo(
    () => (
      <svg viewBox={frameOf(capacity)}>
        <LampLight id={light} />
        {roomShapes({ hue, capacity, equipment: types.split('|'), seated, sky }, { light })}
        <g data-dark>{outlineOf(capacity)}</g>
      </svg>
    ),
    [light, hue, capacity, types, seated, sky],
  );
  return (
    <div
      className={lit ? `${styles.stage} ${styles.lit}` : styles.stage}
      style={{ '--hue': hue } as CSSProperties}
      aria-hidden="true"
    >
      {drawing}
    </div>
  );
}
