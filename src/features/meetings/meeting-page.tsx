import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useParams } from 'react-router';
import { ApiFailure } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { toVietnam } from '../../shared/time';
import { ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { useMeeting } from '../booking/use-meeting';
import { DeviceGuides } from '../rules/device-guides';
import { Guests } from './guests';
import { MyResponse } from './my-response';
import { MeetingActions } from './meeting-actions';
import { RoomClaim } from './room-claim';
import { MeetingRoom, MeetingSummary } from './meeting-summary';
import styles from './meetings.module.css';

export function MeetingPage() {
  const { id = '' } = useParams();
  const { inCompany } = useCompany();
  const { state } = useLocation() as { state: { isSaved?: boolean } | null };
  const [isSaved, setSaved] = useState(state?.isSaved ?? false);
  const { data: meeting, error, refetch } = useMeeting(id);
  if (!meeting) {
    if (!error) return <Loading />;
    // A mistyped address is refused as invalid; to the reader that is also not there.
    if (error instanceof ApiFailure && ['NOT_FOUND', 'VALIDATION_FAILED'].includes(error.code)) {
      return <NoSuchMeeting />;
    }
    return <LoadFailed error={error} onRetry={() => void refetch()} />;
  }
  const week = toVietnam(new Date(meeting.startAt)).date;
  return (
    <section>
      <ButtonLink to={inCompany(`/my-meetings?week=${week}`)}>
        <ArrowLeft />
        Lịch của tôi
      </ButtonLink>
      <div className={styles.columns}>
        <MeetingRoom meeting={meeting} />
        <div className={styles.side}>
          <PageTitle>{meeting.title}</PageTitle>
          {isSaved && <Notice kind="done">Đã lưu thay đổi.</Notice>}
          <MeetingSummary meeting={meeting} />
          <MyResponse meeting={meeting} />
          <RoomClaim meeting={meeting} />
          <MeetingActions meeting={meeting} onSaved={setSaved} />
          <Guests meeting={meeting} />
          <DeviceGuides types={meeting.equipment.map(({ type }) => type)} />
        </div>
      </div>
    </section>
  );
}

function NoSuchMeeting() {
  const { inCompany } = useCompany();
  return (
    <PageState picture="lost">
      <PageTitle>Không tìm thấy cuộc họp</PageTitle>
      <p>Đường dẫn sai hoặc bạn không thuộc cuộc họp này.</p>
      <ButtonLink to={inCompany('/my-meetings')}>Lịch của tôi</ButtonLink>
    </PageState>
  );
}
