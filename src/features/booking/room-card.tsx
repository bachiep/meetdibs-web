import { memo, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { MapPin, Users } from 'lucide-react';
import { Link, useViewTransitionState } from 'react-router';
import { useCompany } from '../../shared/company';
import { statusNames, roomKey } from '../../shared/rooms-api';
import { EquipmentIcon } from '../../shared/ui/equipment-list';
import type { Sky } from '../../shared/ui/room-look';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { asQuery, clock, minute, taken, type Need, type DayRoom } from './need';
import { Timeline } from './timeline';
import styles from './room-card.module.css';

const Picture = memo(function Picture(props: { room: DayRoom; lit: boolean; sky?: Sky }) {
  const { room, ...rest } = props;
  return (
    <RoomPicture
      hue={hueOf(room.id)}
      capacity={room.capacity}
      equipment={room.equipment.map((e) => e.type)}
      {...rest}
    />
  );
});

/** Where it is, how many seats, and what is in it that the reason has not said yet. */
const Facts = memo(function Facts({ room, reason }: { room: DayRoom; reason: string | undefined }) {
  const said = reason?.toLowerCase() ?? '';
  return (
    <p className={styles.facts}>
      {room.location && (
        <span>
          <MapPin />
          {room.location}
        </span>
      )}
      <span>
        <Users />
        {reason ?? `${room.capacity} chỗ`}
      </span>
      {room.equipment
        .filter(({ type }) => !said.includes(type.toLowerCase()))
        .map(({ type }) => (
          <span key={type}>
            <EquipmentIcon type={type} />
            {type}
          </span>
        ))}
    </p>
  );
});

export interface RoomCardProps {
  room: DayRoom;
  need: Need;
  /** Why it fits. Without it the room cannot be used and its light is off. */
  reason: string | undefined;
  checking: boolean;
  best: boolean;
  expanded: boolean;
  choose: (patch: Partial<Need>) => void;
}

/** One room in the list. `more` and `actions` are for the large one at the top. */
export function RoomCard({
  room,
  need,
  reason,
  checking,
  best,
  expanded,
  choose,
  compactRow = false,
  sky = 'day',
  more,
  actions,
}: RoomCardProps & { compactRow?: boolean; sky?: Sky; more?: ReactNode; actions?: ReactNode }) {
  const to = useCompany().inCompany(`/book/${room.id}?${asQuery(need)}`);
  const moving = useViewTransitionState(to);
  const client = useQueryClient();
  const start = minute(need.time);
  const busy = taken(room, start, need.minutes);
  const next = room.busy.find((t) => t.start >= start + need.minutes && t.start < 1440);
  const lit = reason !== undefined;
  const status =
    lit && checking
      ? 'Chờ kiểm tra thiết bị'
      : lit
        ? next
          ? 'Trống tới ' + clock(next.start)
          : 'Trống'
        : room.status !== 'ACTIVE'
          ? statusNames[room.status]
          : busy
            ? 'Bận tới ' + clock(busy.end)
            : 'Không khả dụng';
  if (compactRow)
    return (
      <li className={styles.row}>
        <Link to={to}>{room.name}</Link>
        <span>{room.capacity} chỗ</span>
        <span className={lit ? styles.free : undefined}>{status}</span>
      </li>
    );
  const bar = <Timeline room={room} need={need} expanded={expanded} choose={choose} />;
  return (
    <li className={styles.card} data-large={actions ? '' : undefined}>
      {!expanded && (
        <div
          className={styles.picture}
          style={{ viewTransitionName: moving ? 'selected-room' : undefined }}
        >
          <Picture room={room} lit={lit} sky={sky} />
          {best && !actions && <strong>Vừa nhất</strong>}
        </div>
      )}
      <div className={styles.text}>
        <div className={styles.title}>
          <Link
            viewTransition
            to={to}
            onClick={() =>
              client.setQueryData(roomKey(room.id), (old) => old ?? room, { updatedAt: 1 })
            }
          >
            {room.name}
          </Link>
          {best && actions && <strong>Vừa nhất</strong>}
          <span className={lit ? styles.free : undefined}>{status}</span>
        </div>
        {expanded ? (
          <p>
            {[
              room.location,
              reason ?? room.capacity + ' chỗ',
              ...room.equipment
                .filter((e) => !reason?.toLowerCase().includes(e.type.toLowerCase()))
                .map((e) => e.type),
            ]
              .filter(Boolean)
              .join(', ')}
          </p>
        ) : (
          <Facts room={room} reason={reason} />
        )}
        {expanded && best && <strong>Vừa nhất</strong>}
        {more}
        {!expanded && bar}
      </div>
      {actions}
      {expanded && bar}
    </li>
  );
}
