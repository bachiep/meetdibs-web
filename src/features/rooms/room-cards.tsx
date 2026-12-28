import { Link } from 'react-router';
import { equipmentText, statusNames, type Room } from './rooms-api';
import styles from './rooms.module.css';

export function RoomCards({ rooms }: { rooms: Room[] }) {
  return (
    <ul className={styles.list}>
      {rooms.map((room) => (
        <li key={room.id}>
          <Link to={`/rooms/${room.id}`} className={styles.name}>
            {room.name}
          </Link>
          {room.status !== 'ACTIVE' && <p className={styles.closed}>{statusNames[room.status]}</p>}
          <p>{[room.location, `${room.capacity} chỗ`].filter(Boolean).join(', ')}</p>
          {room.equipment.length > 0 && (
            <p className={styles.muted}>{equipmentText(room.equipment)}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
