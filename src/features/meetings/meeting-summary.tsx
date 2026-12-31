import { useQuery } from '@tanstack/react-query';
import { Video } from 'lucide-react';
import { useCompany } from '../../shared/company';
import { getRoom, roomKey } from '../../shared/rooms-api';
import { formatRange, formatWeekday, toVietnam } from '../../shared/time';
import { ButtonLink } from '../../shared/ui/button';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { Tag } from '../../shared/ui/tag';
import { useSession } from '../auth/session';
import type { Meeting } from '../booking/booking-api';
import { lookOf, stateText } from './states';
import styles from './meetings.module.css';

/** The room of a meeting with its people in it. The light is off once nobody needs it. */
export function MeetingRoom({ meeting }: { meeting: Meeting }) {
  const { company } = useCompany();
  const { id } = meeting.room;
  const room = useQuery({ queryKey: roomKey(id), queryFn: () => getRoom(company, id) });
  const isNeeded = lookOf(meeting) === undefined;
  return (
    <div className={styles.picture}>
      {!room.isPending && (
        <RoomPicture
          hue={hueOf(id)}
          // A room that is no longer in use cannot be asked about.
          capacity={room.data?.capacity ?? meeting.expectedAttendees}
          equipment={[
            ...(room.data?.equipment ?? []).map(({ type }) => type),
            ...meeting.equipment.map(({ type }) => type),
          ]}
          seated={isNeeded ? meeting.expectedAttendees : 0}
          lit={isNeeded}
        />
      )}
    </div>
  );
}

/** Everything about a meeting but its title, which names the page or the box it is in. */
export function MeetingSummary({ meeting }: { meeting: Meeting }) {
  const { user } = useSession();
  const { startAt, endAt, room, organizer, equipment, description, meetingUrl, checkIn } = meeting;
  const isMine = organizer.id === user?.id;
  const at = (moment: string) => toVietnam(new Date(moment)).time;
  return (
    <div className={styles.summary}>
      <div>
        <Tag kind={lookOf(meeting) ? 'flat' : 'good'}>{stateText(meeting)}</Tag>
      </div>
      <p>
        <strong>
          {formatWeekday(toVietnam(new Date(startAt)).date)}, {formatRange(startAt, endAt)}
        </strong>
        <br />
        {[room.name, room.location].filter(Boolean).join(', ')}
      </p>
      {description !== null && <p className={styles.description}>{description}</p>}
      <dl className={styles.facts}>
        <div>
          <dt>Người tổ chức</dt>
          <dd>{isMine ? 'Bạn' : organizer.fullName}</dd>
        </div>
        <div>
          <dt>Số người dự kiến</dt>
          <dd>{meeting.expectedAttendees} người</dd>
        </div>
        {(meeting.state === 'UPCOMING' || meeting.state === 'AWAITING_CHECK_IN') && (
          <div>
            <dt>Nhận phòng</dt>
            <dd>
              từ {at(checkIn.opensAt)} đến {at(checkIn.deadline)}
            </dd>
          </div>
        )}
        {equipment.length > 0 && (
          <div>
            <dt>{isMine ? 'Bạn tự lấy' : 'Người tổ chức tự lấy'}</dt>
            {equipment.map(({ assetCode, name }) => (
              <dd key={assetCode}>
                {name}, mã {assetCode}
              </dd>
            ))}
          </div>
        )}
      </dl>
      {meetingUrl !== null && meeting.state !== 'CANCELLED' && (
        <div>
          <ButtonLink to={meetingUrl} target="_blank" rel="noopener noreferrer">
            <Video />
            Vào họp online ({new URL(meetingUrl).host})
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
