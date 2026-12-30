import { Link } from 'react-router';
import { useCompany } from '../../shared/company';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { Tag } from '../../shared/ui/tag';
import { EquipmentList } from '../../shared/ui/equipment-list';
import type { Room } from '../../shared/rooms-api';
import styles from './rooms.module.css';
import { StatusTag } from '../../shared/ui/status-tag';

interface Props<T extends Room> {
  rooms: T[];
  /** Given when rooms were looked for: how many people come. The best fit is then first. */
  people?: number;
  /** Says more than the number of seats, for example why the room was suggested. */
  describe?: (room: T) => string;
}

export function RoomCards<T extends Room>({
  rooms,
  people,
  describe = (room) => `${room.capacity} chỗ`,
}: Props<T>) {
  const { inCompany } = useCompany();
  return (
    <ul className={styles.list}>
      {rooms.map((room, index) => (
        <li key={room.id}>
          <div className={styles.picture}>
            <RoomPicture
              hue={hueOf(room.id)}
              capacity={room.capacity}
              equipment={room.equipment.map(({ type }) => type)}
              lit={room.status === 'ACTIVE'}
              seated={people ?? 0}
            />
          </div>
          <div className={styles.about}>
            <div className={styles.title}>
              <Link viewTransition to={inCompany(`/rooms/${room.id}`)} className={styles.name}>
                {room.name}
              </Link>
              {people !== undefined && index === 0 && <Tag kind="good">Vừa nhất</Tag>}
              {room.status !== 'ACTIVE' && <StatusTag status={room.status} />}
            </div>
            <p>{[room.location, describe(room)].filter(Boolean).join(', ')}</p>
            {room.equipment.length > 0 && <EquipmentList items={room.equipment} />}
          </div>
        </li>
      ))}
    </ul>
  );
}
