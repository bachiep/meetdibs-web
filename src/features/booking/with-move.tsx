import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { ApiFailure } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { formatRange } from '../../shared/time';
import { ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import type { Meeting } from './booking-api';
import { useMeeting } from './use-meeting';
import styles from './booking.module.css';

type Show = (moving?: Meeting) => ReactNode;

/** Looking for a room is also how a meeting moves: then the address names the meeting. */
export function WithMove({ children }: { children: Show }) {
  const [params] = useSearchParams();
  const id = params.get('meeting');
  return id === null ? children() : <Move id={id}>{children}</Move>;
}

function Move({ id, children }: { id: string; children: Show }) {
  const { inCompany } = useCompany();
  const { data: meeting, error, refetch } = useMeeting(id);
  const isMissing =
    error instanceof ApiFailure && ['NOT_FOUND', 'VALIDATION_FAILED'].includes(error.code);
  if (!meeting && !isMissing) {
    return error ? <LoadFailed error={error} onRetry={() => void refetch()} /> : <Loading />;
  }
  if (!meeting) {
    return (
      <PageState picture="lost">
        <PageTitle>Không tìm thấy cuộc họp</PageTitle>
        <p>Đường dẫn sai hoặc bạn không thuộc cuộc họp này.</p>
        <ButtonLink to={inCompany('/my-meetings')}>Lịch của tôi</ButtonLink>
      </PageState>
    );
  }
  const back = inCompany(`/meetings/${meeting.id}`);
  if (meeting.state !== 'UPCOMING') {
    return (
      <PageState picture="closed">
        <PageTitle>Không đổi giờ, phòng được nữa</PageTitle>
        <p>Cuộc họp đã tới giờ, đã nhận phòng hoặc đã hủy.</p>
        <ButtonLink to={back}>Xem cuộc họp</ButtonLink>
      </PageState>
    );
  }
  return (
    <>
      <div className={styles.moving}>
        <p>
          <strong>Đang đổi: {meeting.title}</strong>
          <br />
          Hiện là {formatRange(meeting.startAt, meeting.endAt)}, {meeting.room.name}. Chỗ này vẫn
          giữ cho tới khi bạn lưu.
        </p>
        <ButtonLink to={back}>
          <X />
          Giữ như cũ
        </ButtonLink>
      </div>
      {children(meeting)}
    </>
  );
}
