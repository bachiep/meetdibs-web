import { Link } from 'react-router';
import { useCompany } from '../../shared/company';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import rows from '../../shared/ui/rows.module.css';
import { EquipmentList } from '../../shared/ui/equipment-list';
import type { Room } from '../../shared/rooms-api';
import styles from './room-rows.module.css';
import { StatusTag } from '../../shared/ui/status-tag';

/** Every room, one below the other, to look one up. A room with its light off is not in use. */
export function RoomRows({ rooms }: { rooms: Room[] }) {
  const { inCompany } = useCompany();
  return (
    <ul className={rows.rows}>
      {rooms.map((room) => (
        <li key={room.id} className={`${rows.row} ${styles.room}`}>
          <div className={styles.picture}>
            <RoomPicture
              hue={hueOf(room.id)}
              capacity={room.capacity}
              equipment={room.equipment.map(({ type }) => type)}
              lit={room.status === 'ACTIVE'}
            />
          </div>
          <div>
            <Link viewTransition to={inCompany(`/rooms/${room.id}`)} className={styles.name}>
              {room.name}
            </Link>
            <p className={rows.muted}>
              {[room.location, `${room.capacity} chỗ`].filter(Boolean).join(', ')}
            </p>
          </div>
          <div className={styles.equipment}>
            <EquipmentList items={room.equipment} />
          </div>
          <div className={styles.status}>
            <StatusTag status={room.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}
