import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useCompany } from '../../shared/company';
import { roomKey, type Room } from '../../shared/rooms-api';
import { formatRange } from '../../shared/time';
import { ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import type { Meeting, MyMeeting } from './booking-api';
import { clock, type DayRoom } from './need';
import type { Problem } from './problem';
import styles from './room-booking.module.css';

interface BookingMessageProps {
  /** The meeting that is being moved, as it is now. */
  moving: Meeting | undefined;
  /** Somebody changed it after this page was opened. */
  isStale: boolean;
  isUnsure: boolean;
  problem: Problem | null;
  /** Who else has the room then: only the hours, not whose meeting it is. */
  busyAt: DayRoom['busy'][number] | undefined;
  /** Looked up, and nobody has the room at this time. */
  isFree: boolean;
  /** Rooms that do fit; `undefined` until they are known. */
  others: Room[] | undefined;
  /** What was asked for, to take along to another room. */
  query: string;
  error: Error | null;
  /** Another meeting of mine at the same time. */
  clash: MyMeeting | undefined;
}

/** The one thing to know before pressing the button right below it. */
export function BookingMessage(props: BookingMessageProps) {
  const { moving, isStale, isUnsure, problem, busyAt, isFree, others, query, error, clash } = props;
  if (isUnsure) {
    return (
      <Notice kind="error">
        <strong>Chưa biết đã {moving ? 'đổi' : 'đặt'} được chưa.</strong> Chưa nhận được trả lời của
        hệ thống. Bấm “Kiểm tra lại”, sẽ không {moving ? 'đổi hai lần' : 'tạo cuộc họp thứ hai'}.
      </Notice>
    );
  }
  if (problem) {
    return (
      <>
        <Notice kind="error">
          <strong>{problem.reason}.</strong>{' '}
          {busyAt && `Đã đặt ${clock(Math.max(busyAt.start, 0))}–${clock(busyAt.end)}. `}
          {moving && `Giờ và phòng cũ vẫn giữ cho bạn: ${placeOf(moving)}. `}
          {others &&
            (others.length > 0
              ? 'Nội dung bạn nhập vẫn còn. Đổi điều kiện, hoặc chuyển sang phòng khác vừa với bạn:'
              : 'Thử đổi giờ hoặc bớt điều kiện.')}
        </Notice>
        {others && others.length > 0 && <OtherRooms rooms={others} query={query} />}
      </>
    );
  }
  if (moving && isStale) {
    return (
      <Notice kind="warning">
        <strong>Cuộc họp vừa được người khác sửa.</strong> Hiện là {placeOf(moving)}, từ{' '}
        {moving.expectedAttendees} người. Phần bạn chọn vẫn còn; bấm nút bên dưới để đổi theo phần
        bạn chọn.
      </Notice>
    );
  }
  if (error) return <Notice kind="error">{error.message}</Notice>;
  if (clash) {
    return (
      <Notice kind="warning">
        <strong>Bạn có cuộc họp khác cùng giờ.</strong> {clash.title},{' '}
        {formatRange(clash.startAt, clash.endAt)}, {clash.room.name}. Bạn vẫn đặt được.
      </Notice>
    );
  }
  return isFree ? (
    <p className={styles.free}>
      <Check />
      Phòng trống giờ này
    </p>
  ) : null;
}

const placeOf = ({ startAt, endAt, room }: Meeting) =>
  `${formatRange(startAt, endAt)}, ${room.name}`;

function OtherRooms({ rooms, query }: { rooms: Room[]; query: string }) {
  const { inCompany } = useCompany();
  const client = useQueryClient();
  return (
    <div className={styles.others}>
      {rooms.map((room) => (
        <ButtonLink
          key={room.id}
          replace
          to={inCompany(`/book/${room.id}?${query}`)}
          aria-label={`Chuyển sang ${room.name}, ${room.capacity} chỗ`}
          onClick={() =>
            client.setQueryData(roomKey(room.id), (old) => old ?? room, { updatedAt: 1 })
          }
        >
          {room.name}, {room.capacity} chỗ
        </ButtonLink>
      ))}
    </div>
  );
}
