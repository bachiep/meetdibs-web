import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CircleDot, Layers, Pencil, QrCode, Users } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'react-router';
import { useCompany } from '../../shared/company';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { useRoomAgenda } from './room-agenda';
import { mayBook, useSession } from '../auth/session';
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
  const { link, state, agenda } = useRoomAgenda(room, mayBook(user));
  const client = useQueryClient();
  const [isChanging, setChanging] = useState(false);
  const [isChanged, setChanged] = useState(false);
  return (
    <section data-board className={styles.detailPage}>
      <ButtonLink to={inCompany('/rooms')}>
        <ArrowLeft /> Tất cả phòng
      </ButtonLink>
      {isChanged ? (
        <Notice kind="done">Đã đổi trạng thái.</Notice>
      ) : (
        isSaved && <Notice kind="done">Đã lưu phòng.</Notice>
      )}
      <div className={styles.facts}>
        <article className={styles.summary}>
          <div
            className={styles.plan}
            style={{ viewTransitionName: 'var(--room-transition, selected-room)' }}
          >
            <RoomPicture
              hue={hueOf(room.id)}
              capacity={room.capacity}
              equipment={room.equipment.map(({ type }) => type)}
              lit={state?.isFree ?? room.status === 'ACTIVE'}
            />
          </div>
          <div className={styles.info}>
            <header>
              <PageTitle>{room.name}</PageTitle>
              {state && <span>{state.text}</span>}
            </header>
            <dl className={styles.details}>
              <div>
                <dt>Trạng thái</dt>
                <dd>
                  <StatusTag status={room.status} />
                </dd>
              </div>
              <div>
                <dt>Vị trí</dt>
                <dd>
                  <Layers />
                  {room.location ?? 'Chưa có'}
                </dd>
              </div>
              <div>
                <dt>Sức chứa</dt>
                <dd>
                  <Users />
                  {room.capacity} người
                </dd>
              </div>
              <div className={styles.kit}>
                <dt>Thiết bị trong phòng</dt>
                <dd>
                  {room.equipment.length > 0 ? (
                    <EquipmentList items={room.equipment} />
                  ) : (
                    'Không có'
                  )}
                </dd>
              </div>
              {room.description !== null && (
                <div className={styles.description}>
                  <dt>Mô tả</dt>
                  <dd>{room.description}</dd>
                </div>
              )}
            </dl>
            {link && (
              <ButtonLink kind="lamp" to={link}>
                Đặt phòng này
              </ButtonLink>
            )}
          </div>
        </article>
        <div className={styles.side}>
          {agenda}
          {user?.roles.includes('ADMIN') && (
            <section className={styles.panel}>
              <h2>Quản lý phòng</h2>
              <div className={styles.actions}>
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
              </div>
            </section>
          )}
        </div>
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
