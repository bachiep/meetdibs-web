import { useId, type CSSProperties } from 'react';
import styles from './room-picture.module.css';
import { frameOf, LampLight, roomShapes, type RoomLook } from './room-shapes';

/** A colour from 0 to 359 that belongs to this room; rooms made one after another look different. */
export function hueOf(id: string): number {
  let sum = 0;
  for (const char of id) sum = (Math.imul(sum, 31) + char.charCodeAt(0)) >>> 0;
  // Steps of the golden ratio spread neighbouring numbers around the circle.
  return Math.floor(((sum * 0.618034) % 1) * 360);
}

interface RoomPictureProps extends Omit<RoomLook, 'seated'> {
  /** The light is on: the room can be used. The words next to the picture say it too. */
  lit: boolean;
  seated?: number;
}

/** A room as it is: its number of seats (60 at most), its equipment, and who sits there. */
export function RoomPicture({ lit, seated = 0, ...look }: RoomPictureProps) {
  const light = useId();
  return (
    <div
      className={lit ? `${styles.stage} ${styles.lit}` : styles.stage}
      style={{ '--hue': look.hue } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox={frameOf(look.capacity)}>
        <LampLight id={light} />
        {roomShapes({ ...look, seated }, { light })}
      </svg>
    </div>
  );
}
