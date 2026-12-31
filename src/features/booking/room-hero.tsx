import type { ReactNode } from 'react';
import type { Room } from '../../shared/rooms-api';
import type { Sky } from '../../shared/ui/room-look';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import styles from './room-booking.module.css';

/** The room as it will be: with the people expected and the devices brought to it. */
export function RoomHero({
  room,
  brought,
  people,
  lit,
  sky,
  children,
}: {
  room: Room;
  brought: string[];
  people: number;
  lit: boolean;
  sky: Sky;
  children?: ReactNode;
}) {
  return (
    <div className={`${styles.card} ${styles.hero}`}>
      <div
        className={styles.picture}
        style={{ viewTransitionName: 'var(--room-transition, selected-room)' }}
      >
        <RoomPicture
          hue={hueOf(room.id)}
          capacity={room.capacity}
          equipment={[...room.equipment.map(({ type }) => type), ...brought]}
          seated={lit ? people : 0}
          sky={sky}
          lit={lit}
        />
        <p>
          <strong>{people}</strong> trên {room.capacity} chỗ
        </p>
      </div>
      {children}
    </div>
  );
}
