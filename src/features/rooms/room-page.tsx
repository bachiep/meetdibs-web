import { useLocation } from 'react-router';
import { ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { useSession } from '../auth/session';
import { equipmentText, statusNames, type Room } from './rooms-api';
import styles from './rooms.module.css';
import { WithRoom } from './with-room';

export const RoomPage = () => <WithRoom>{(room) => <RoomDetails room={room} />}</WithRoom>;

function RoomDetails({ room }: { room: Room }) {
  const { user } = useSession();
  const { isSaved } = (useLocation().state ?? {}) as { isSaved?: boolean };
  return (
    <section className={styles.room}>
      <PageTitle>{room.name}</PageTitle>
      {isSaved && <Notice kind="done">Đã lưu phòng.</Notice>}
      <dl className={styles.details}>
        <div>
          <dt>Trạng thái</dt>
          <dd className={room.status === 'ACTIVE' ? undefined : styles.closed}>
            {statusNames[room.status]}
          </dd>
        </div>
        <div>
          <dt>Vị trí</dt>
          <dd>{room.location ?? 'Chưa có'}</dd>
        </div>
        <div>
          <dt>Sức chứa</dt>
          <dd>{room.capacity} người</dd>
        </div>
        <div>
          <dt>Thiết bị trong phòng</dt>
          <dd>{equipmentText(room.equipment) || 'Không có'}</dd>
        </div>
        {room.description !== null && (
          <div>
            <dt>Mô tả</dt>
            <dd className={styles.description}>{room.description}</dd>
          </div>
        )}
      </dl>
      <div className={styles.actions}>
        {user?.roles.includes('ADMIN') && (
          <ButtonLink to={`/rooms/${room.id}/edit`}>Sửa phòng</ButtonLink>
        )}
        <ButtonLink to="/rooms">Tất cả phòng</ButtonLink>
      </div>
    </section>
  );
}
