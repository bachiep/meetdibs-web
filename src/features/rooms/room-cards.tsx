import { Link } from 'react-router';
import { equipmentText, statusNames, type Room } from './rooms-api';
import styles from './rooms.module.css';

interface Props<T extends Room> {
  rooms: T[];
  /** Says more than the number of seats, for example why the room was suggested. */
  describe?: (room: T) => string;
}

export function RoomCards<T extends Room>({
  rooms,
  describe = (room) => `${room.capacity} chỗ`,
}: Props<T>) {
  return (
    <ul className={styles.list}>
      {rooms.map((room) => (
        <li key={room.id}>
          <Link to={`/rooms/${room.id}`} className={styles.name}>
            {room.name}
          </Link>
          {room.status !== 'ACTIVE' && <p className={styles.closed}>{statusNames[room.status]}</p>}
          <p>{[room.location, describe(room)].filter(Boolean).join(', ')}</p>
          {room.equipment.length > 0 && (
            <p className={styles.muted}>{equipmentText(room.equipment)}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
