import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { useLocation, useParams } from 'react-router';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { getRoom, roomKey } from '../../shared/rooms-api';
import { formatRange, toVietnam } from '../../shared/time';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Loading, PageTitle } from '../../shared/ui/page';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { useNow } from '../../shared/use-now';
import { mayBook, useSession } from '../auth/session';
import { meetingsKey, myMeetings } from '../booking/booking-api';
import { asQuery, rightNow } from '../booking/need';
import { useMeeting, useRefresh } from '../booking/use-meeting';
import { checkIn, refusalOf, type Refusal } from './check-in-api';
import styles from './check-in.module.css';

const timeOf = (moment: string) => toVietnam(new Date(moment)).time;

/** Where the code at the door leads. Opening it is the check-in: there is nothing more to press. */
export function CheckInPage() {
  const { id = '' } = useParams();
  const { hash } = useLocation();
  const { company, inCompany } = useCompany();
  const refresh = useRefresh();
  const [meetingId, setMeeting] = useState<string>();
  const code = hash.slice(1);
  // A query and not a mutation, though it writes: it belongs to opening the page, runs once for
  // each code, and asking twice does no harm.
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ['check-in', id, code, meetingId],
    queryFn: async () => {
      const answer = await checkIn(company, id, { code, ...(meetingId && { meetingId }) });
      void refresh(answer.meeting);
      return answer;
    },
    enabled: code !== '',
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const again = () => void refetch();

  if (data) {
    const { meeting, already } = data;
    return (
      <Result
        title={already ? 'Phòng đã được nhận' : 'Đã nhận phòng'}
        isGood
        actions={<ButtonLink to={inCompany('/')}>Về Hôm nay</ButtonLink>}
      >
        <strong>{meeting.title}</strong>
        <br />
        {already ? 'Vào họp được luôn. ' : ''}
        {meeting.room.name} giữ cho bạn đến {timeOf(meeting.endAt)}.
      </Result>
    );
  }
  if (isFetching) return <Loading />;
  if (!error)
    return <Refused refusal={{ reason: 'WRONG_CODE' }} choose={setMeeting} again={again} />;
  const refusal = refusalOf(error);
  if (refusal) return <Refused refusal={refusal} choose={setMeeting} again={again} />;
  if (isNoAnswer(error)) return <NoAnswer onRetry={again} />;
  return (
    <Result
      title="Chưa nhận được phòng"
      actions={<ButtonLink to={inCompany('/')}>Về Hôm nay</ButtonLink>}
    >
      {error.message}
    </Result>
  );
}

interface RefusedProps {
  refusal: Refusal;
  choose: (meetingId: string) => void;
  again: () => void;
}

function Refused({ refusal, choose, again }: RefusedProps) {
  const { inCompany } = useCompany();
  const room = useThisRoom();
  const calendar = <ButtonLink to={inCompany('/my-meetings')}>Lịch của tôi</ButtonLink>;
  switch (refusal.reason) {
    case 'WRONG_CODE':
      return (
        <Result
          title="Mã này không còn dùng được"
          actions={<ButtonLink to={inCompany('/')}>Về Hôm nay</ButtonLink>}
        >
          Mã ở cửa đã được thay. Báo quản trị viên để họ in lại.
        </Result>
      );
    case 'NOT_IN_MEETING':
      return (
        <Result title="Bạn không có cuộc họp ở phòng này lúc này" actions={calendar}>
          Chỉ người trong cuộc họp mới nhận được phòng.
        </Result>
      );
    case 'TOO_EARLY':
      return (
        <Result title="Chưa tới giờ nhận phòng" actions={calendar}>
          Bạn nhận được từ <strong>{timeOf(refusal.opensAt)}</strong>. Tới giờ thì quét lại mã.
        </Result>
      );
    case 'TOO_LATE':
      return (
        <Result
          title="Đã quá hạn nhận phòng"
          actions={
            <>
              <Button kind="primary" onClick={again}>
                Kiểm tra lại
              </Button>
              {calendar}
            </>
          }
        >
          Hạn là {timeOf(refusal.deadline)}. Phòng đang được trả lại; chừng nửa phút nữa bạn kiểm
          tra lại để đặt nếu còn trống.
        </Result>
      );
    case 'WRONG_ROOM':
      return (
        <Result
          title="Nhầm phòng rồi"
          actions={
            <ButtonLink kind="primary" to={inCompany(`/meetings/${refusal.meetingId}`)}>
              Xem cuộc họp
            </ButtonLink>
          }
        >
          {room && `Đây là ${room.name}. `}Cuộc họp của bạn ở <strong>{refusal.room}</strong>, lúc{' '}
          {timeOf(refusal.startAt)}.
        </Result>
      );
    case 'CHOOSE_MEETING':
      return (
        <Result
          title="Bạn nhận phòng cho cuộc họp nào?"
          actions={refusal.meetings.map(({ id, title, startAt, endAt }) => (
            <Button key={id} onClick={() => choose(id)}>
              {title}, {timeOf(startAt)}–{timeOf(endAt)}
            </Button>
          ))}
        >
          Bạn có hai cuộc họp sát giờ nhau ở phòng này.
        </Result>
      );
    case 'RELEASED':
      return <Released {...refusal} />;
  }
}

function Released({ meetingId, releasedAt, isFree }: Extract<Refusal, { reason: 'RELEASED' }>) {
  const { id = '' } = useParams();
  const { inCompany } = useCompany();
  const { user } = useSession();
  const now = useNow();
  const { data: lost } = useMeeting(meetingId);
  // The rest of the hour that was lost, in quarters.
  const start = rightNow(now, 15, lost?.expectedAttendees ?? 2);
  const left = lost ? (Date.parse(lost.endAt) - now.getTime()) / 60_000 : 30;
  const need = { ...start, minutes: Math.min(480, Math.max(15, Math.ceil(left / 15) * 15)) };
  return (
    <Result
      title="Phòng đã được trả lại"
      actions={
        <>
          {mayBook(user) &&
            (isFree ? (
              <ButtonLink kind="lamp" to={inCompany(`/book/${id}?${asQuery(need)}`)}>
                Đặt lại phòng này
              </ButtonLink>
            ) : (
              <ButtonLink kind="lamp" to={inCompany(`/book?${asQuery(need)}`)}>
                Tìm phòng khác
              </ButtonLink>
            ))}
          <ButtonLink to={inCompany('/my-meetings')}>Lịch của tôi</ButtonLink>
        </>
      }
    >
      Không ai nhận phòng đúng hạn nên phòng được trả lại lúc <strong>{timeOf(releasedAt)}</strong>.{' '}
      {isFree ? 'Phòng vẫn còn trống.' : 'Phòng đã có người khác đặt.'}
    </Result>
  );
}

/** Nothing was confirmed. How long there is left is said when that is known. */
function NoAnswer({ onRetry }: { onRetry: () => void }) {
  const { id = '' } = useParams();
  const { company } = useCompany();
  const { date: today } = toVietnam(useNow());
  const mine = useQuery({
    queryKey: [...meetingsKey, today, today],
    queryFn: () => myMeetings(company, today, today),
  });
  const waiting = mine.data?.items.find(
    ({ room, state }) => room.id === id && (state === 'UPCOMING' || state === 'AWAITING_CHECK_IN'),
  );
  return (
    <Result
      title="Chưa ghi nhận được"
      actions={
        <Button kind="primary" onClick={onRetry}>
          Thử lại
        </Button>
      }
    >
      Chưa nhận được trả lời của hệ thống. Kiểm tra mạng rồi thử lại.
      {waiting && (
        <>
          {' '}
          {formatRange(waiting.startAt, waiting.endAt)}: còn nhận được đến{' '}
          <strong>{timeOf(waiting.checkIn.deadline)}</strong>.
        </>
      )}
    </Result>
  );
}

function useThisRoom() {
  const { id = '' } = useParams();
  const { company } = useCompany();
  return useQuery({ queryKey: roomKey(id), queryFn: () => getRoom(company, id) }).data;
}

interface ResultProps {
  title: string;
  /** The room is theirs: its light is on. */
  isGood?: boolean;
  actions: ReactNode;
  children: ReactNode;
}

/** One answer in large words, readable at arm's length at the door. */
function Result({ title, isGood = false, actions, children }: ResultProps) {
  const { id = '' } = useParams();
  const room = useThisRoom();
  return (
    <section className={styles.result}>
      <div className={styles.door}>
        <RoomPicture
          hue={hueOf(id)}
          capacity={room?.capacity ?? 6}
          equipment={room?.equipment.map(({ type }) => type) ?? []}
          seated={isGood ? 2 : 0}
          lit={isGood}
        />
      </div>
      <PageTitle>{title}</PageTitle>
      <p>{children}</p>
      <div className={styles.actions}>{actions}</div>
    </section>
  );
}
