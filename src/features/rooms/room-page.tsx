import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { ApiFailure } from '../../shared/api';
import { ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { equipmentText, getRoom, roomsKey, statusNames, type Room } from './rooms-api';
import styles from './rooms.module.css';

export function RoomPage() {
  const { id = '' } = useParams();
  const room = useQuery({ queryKey: [...roomsKey, 'one', id], queryFn: () => getRoom(id) });

  if (room.data) return <RoomDetails room={room.data} />;
  if (!room.error) return <Loading />;
  if (isMissing(room.error)) return <NoSuchRoom />;
  return <LoadFailed error={room.error} onRetry={() => void room.refetch()} />;
}

/** A mistyped address is refused as invalid; to the reader that is also a room that is not there. */
const isMissing = (error: Error) =>
  error instanceof ApiFailure && ['NOT_FOUND', 'VALIDATION_FAILED'].includes(error.code);

function NoSuchRoom() {
  return (
    <PageState>
      <PageTitle>Không tìm thấy phòng</PageTitle>
      <p>Đường dẫn sai hoặc phòng không còn được dùng.</p>
      <ButtonLink to="/rooms">Tất cả phòng</ButtonLink>
    </PageState>
  );
}

function RoomDetails({ room }: { room: Room }) {
  return (
    <section className={styles.room}>
      <PageTitle>{room.name}</PageTitle>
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
        <ButtonLink to="/rooms">Tất cả phòng</ButtonLink>
      </div>
    </section>
  );
}
