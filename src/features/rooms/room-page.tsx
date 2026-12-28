import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { useSession } from '../auth/session';
import { StatusDialog } from '../upcoming/status-dialog';
import {
  equipmentText,
  roomKey,
  roomsKey,
  setRoomStatus,
  statusNames,
  type Room,
  type Status,
} from './rooms-api';
import styles from './rooms.module.css';
import { WithRoom } from './with-room';

export const RoomPage = () => <WithRoom>{(room) => <RoomDetails room={room} />}</WithRoom>;

function RoomDetails({ room }: { room: Room }) {
  const { user } = useSession();
  const { isSaved } = (useLocation().state ?? {}) as { isSaved?: boolean };
  const client = useQueryClient();
  const [isChanging, setChanging] = useState(false);
  const [isChanged, setChanged] = useState(false);
  return (
    <section className={styles.room}>
      <PageTitle>{room.name}</PageTitle>
      {isChanged ? (
        <Notice kind="done">Đã đổi trạng thái.</Notice>
      ) : (
        isSaved && <Notice kind="done">Đã lưu phòng.</Notice>
      )}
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
          <>
            <ButtonLink to={`/rooms/${room.id}/edit`}>Sửa phòng</ButtonLink>
            <Button
              onClick={() => {
                setChanged(false);
                setChanging(true);
              }}
            >
              Đổi trạng thái
            </Button>
          </>
        )}
        <ButtonLink to="/rooms">Tất cả phòng</ButtonLink>
      </div>
      {isChanging && (
        <StatusDialog
          kind="rooms"
          target={room}
          save={(status: Status) => setRoomStatus(room.id, status)}
          onSaved={(saved) => {
            client.setQueryData(roomKey(saved.id), saved);
            void client.invalidateQueries({ queryKey: roomsKey });
            setChanged(true);
          }}
          onClose={() => setChanging(false)}
        />
      )}
    </section>
  );
}
