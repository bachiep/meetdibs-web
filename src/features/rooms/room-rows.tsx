import { Link } from 'react-router';
import { useCompany } from '../../shared/company';
import { statusNames, type Room } from '../../shared/rooms-api';
import { EquipmentList } from '../../shared/ui/equipment-list';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { WhenNear } from '../../shared/ui/when-near';
import { DayBar } from '../booking/day-bar';
import { roomNow, type DayRoom } from '../booking/need';
import rows from '../../shared/ui/rows.module.css';
import styles from './room-rows.module.css';

const [OPENS, CLOSES, DAY] = [7 * 60, 19 * 60, 24 * 60];

interface RoomRowsProps {
  rooms: Room[];
  /** When each is taken today. Undefined while that is not known. */
  today: Map<string, DayRoom> | undefined;
  time: string;
  labelledBy: string;
}

/** Rooms one below the other. The light is on in those that are free right now. */
export function RoomRows({ rooms, today, time, labelledBy }: RoomRowsProps) {
  const { inCompany } = useCompany();
  const isLate = [...(today?.values() ?? [])].some(({ busy }) =>
    busy.some(({ start, end }) => start < OPENS || end > CLOSES),
  );
  return (
    <ul className={`${rows.rows} ${styles.rows}`} aria-labelledby={labelledBy}>
      {rooms.map((room) => {
        const day = today?.get(room.id);
        const now = day && roomNow(day, { time, minutes: 1 });
        return (
          <li key={room.id} className={`${rows.row} ${styles.room}`}>
            <WhenNear className={styles.picture}>
              <RoomPicture
                hue={hueOf(room.id)}
                capacity={room.capacity}
                equipment={room.equipment.map(({ type }) => type)}
                lit={now ? now.isFree : room.status === 'ACTIVE'}
              />
            </WhenNear>
            <div>
              <Link viewTransition to={inCompany(`/rooms/${room.id}`)} className={styles.name}>
                {room.name}
              </Link>
              <p className={rows.muted}>
                {[room.status === 'INACTIVE' && room.location, `${room.capacity} chỗ`]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
            <div className={styles.equipment}>
              <EquipmentList items={room.equipment} />
            </div>
            {day && (
              <div className={styles.day}>
                <DayBar busy={day.busy} window={isLate ? [0, DAY] : [OPENS, CLOSES]} />
              </div>
            )}
            <p className={styles.status} data-free={now?.isFree || undefined}>
              {now?.text ?? (room.status !== 'ACTIVE' && statusNames[room.status])}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
