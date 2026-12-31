import { useQueryClient } from '@tanstack/react-query';
import { CircleDot, Pencil, QrCode } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { useCompany } from '../../shared/company';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { useSession } from '../auth/session';
import { EquipmentList } from '../../shared/ui/equipment-list';
import { DeviceGuides } from '../rules/device-guides';
import { HouseRules } from '../rules/house-rules';
import { StatusDialog } from '../upcoming/status-dialog';
import { roomKey, roomsKey, setRoomStatus, type Room, type Status } from '../../shared/rooms-api';
import styles from './rooms.module.css';
import { StatusTag } from '../../shared/ui/status-tag';
import { WithRoom } from '../../shared/with-room';

export const RoomPage = () => <WithRoom>{(room) => <RoomDetails room={room} />}</WithRoom>;

function RoomDetails({ room }: { room: Room }) {
  const { user } = useSession();
  const { company, inCompany } = useCompany();
  const { isSaved } = (useLocation().state ?? {}) as { isSaved?: boolean };
  const client = useQueryClient();
  const [isChanging, setChanging] = useState(false);
  const [isChanged, setChanged] = useState(false);
  return (
    <section className={styles.page}>
      <PageTitle>{room.name}</PageTitle>
      {isChanged ? (
        <Notice kind="done">Đã đổi trạng thái.</Notice>
      ) : (
        isSaved && <Notice kind="done">Đã lưu phòng.</Notice>
      )}
      <div className={styles.facts}>
        <div
          className={styles.plan}
          style={{ viewTransitionName: 'var(--room-transition, selected-room)' }}
        >
          <RoomPicture
            hue={hueOf(room.id)}
            capacity={room.capacity}
            equipment={room.equipment.map(({ type }) => type)}
            lit={room.status === 'ACTIVE'}
          />
        </div>
        <dl className={styles.details}>
          <div>
            <dt>Trạng thái</dt>
            <dd>
              <StatusTag status={room.status} />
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
            <dd>
              {room.equipment.length > 0 ? <EquipmentList items={room.equipment} /> : 'Không có'}
            </dd>
          </div>
          {room.description !== null && (
            <div>
              <dt>Mô tả</dt>
              <dd className={styles.description}>{room.description}</dd>
            </div>
          )}
        </dl>
      </div>
      <div className={styles.actions}>
        {user?.roles.includes('ADMIN') && (
          <>
            <ButtonLink to={inCompany(`/rooms/${room.id}/edit`)}>
              <Pencil />
              Sửa phòng
            </ButtonLink>
            <Button
              onClick={() => {
                setChanged(false);
                setChanging(true);
              }}
            >
              <CircleDot />
              Đổi trạng thái
            </Button>
            <ButtonLink to={inCompany(`/rooms/${room.id}/check-in-code`)}>
              <QrCode />
              Mã nhận phòng
            </ButtonLink>
          </>
        )}
        <ButtonLink to={inCompany('/rooms')}>Tất cả phòng</ButtonLink>
      </div>
      <div className={styles.advice}>
        <DeviceGuides types={room.equipment.map(({ type }) => type)} />
        <HouseRules />
      </div>
      {isChanging && (
        <StatusDialog
          kind="rooms"
          target={room}
          save={(status: Status) => setRoomStatus(company, room.id, status)}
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
