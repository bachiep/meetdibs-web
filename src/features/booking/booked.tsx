import { Check } from 'lucide-react';
import { useCompany } from '../../shared/company';
import type { Room } from '../../shared/rooms-api';
import { formatRange, formatWeekday, toVietnam } from '../../shared/time';
import { ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { skyAt } from '../../shared/ui/room-look';
import { DeviceGuides } from '../rules/device-guides';
import type { BookedMeeting } from './booking-form';
import { RoomHero } from './room-hero';
import styles from './room-booking.module.css';

/** The room is booked: when to come, and what to fetch on the way. */
export function Booked({ meeting, isEarlier, people, room }: BookedMeeting & { room: Room }) {
  const { inCompany } = useCompany();
  const { title, startAt, endAt, equipment } = meeting;
  const { date } = toVietnam(new Date(startAt));
  const at = (moment: string) => toVietnam(new Date(moment)).time;
  const busy = meeting.participants.filter(({ isBusy }) => isBusy);
  const brought = equipment.map(({ type }) => type);
  return (
    <section data-board className={styles.columns}>
      <RoomHero room={room} brought={brought} people={people} sky={skyAt(at(startAt))} lit />
      <div className={`${styles.card} ${styles.side}`}>
        <span className={styles.tick} aria-hidden="true">
          <Check />
        </span>
        <header className={styles.head}>
          <PageTitle>{`${meeting.room.name} là của bạn`}</PageTitle>
          <p className={styles.name}>{title}</p>
          <p>
            {formatWeekday(date)}, {formatRange(startAt, endAt)}
          </p>
          {meeting.room.location !== null && <p>{meeting.room.location}</p>}
        </header>
        {isEarlier && (
          <Notice kind="warning">
            Cuộc họp này đã được đặt từ lần bấm trước. Phần bạn sửa sau đó chưa được lưu.
          </Notice>
        )}
        {busy.length > 0 && (
          <Notice kind="warning">
            {busy.map(({ fullName }) => fullName).join(', ')} đang có cuộc họp khác vào giờ này. Lời
            mời vẫn được gửi.
          </Notice>
        )}
        <dl className={styles.facts}>
          <div>
            <dt>Nhận phòng</dt>
            <dd>
              từ {at(meeting.checkIn.opensAt)} đến {at(meeting.checkIn.deadline)}
            </dd>
          </div>
          {meeting.participants.length > 0 && (
            <div>
              <dt>Đã mời</dt>
              <dd>{meeting.participants.map(({ fullName }) => fullName).join(', ')}</dd>
            </div>
          )}
          {equipment.length > 0 && (
            <div>
              <dt>Bạn tự lấy</dt>
              {equipment.map(({ assetCode, name }) => (
                <dd key={assetCode}>
                  {name}, mã {assetCode}
                </dd>
              ))}
            </div>
          )}
        </dl>
        <DeviceGuides types={[...brought, ...room.equipment.map(({ type }) => type)]} />
        <div className={styles.actions}>
          <ButtonLink kind="primary" to={inCompany(`/my-meetings?week=${date}`)}>
            Xem lịch của tôi
          </ButtonLink>
          <ButtonLink to={inCompany('/book')}>Đặt phòng khác</ButtonLink>
        </div>
      </div>
    </section>
  );
}
