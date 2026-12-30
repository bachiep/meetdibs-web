import { DoorOpen, LogOut } from 'lucide-react';
import { useRef, useState } from 'react';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { toVietnam } from '../../shared/time';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Notice } from '../../shared/ui/notice';
import { useNow } from '../../shared/use-now';
import { useSubmit } from '../../shared/use-submit';
import { useSession } from '../auth/session';
import { checkOut, type MyMeeting } from '../booking/booking-api';
import { useRefresh } from '../booking/use-meeting';
import styles from './meetings.module.css';

/** For the people in a meeting: how to check in while that is possible, then giving the room back. */
export function RoomClaim({ meeting }: { meeting: MyMeeting }) {
  const { user } = useSession();
  const now = useNow().getTime();
  const [isOpen, setOpen] = useState(false);
  const { state, organizer, myResponse, checkIn } = meeting;
  const isIn = organizer.id === user?.id || myResponse === 'ACCEPTED' || myResponse === 'PENDING';
  if (!isIn) return null;
  const close = () => setOpen(false);

  if (state === 'CHECKED_IN' || state === 'IN_PROGRESS') {
    return (
      <div>
        <Button kind="primary" onClick={() => setOpen(true)}>
          <LogOut />
          Trả phòng
        </Button>
        {isOpen && <LeaveDialog meeting={meeting} onClose={close} />}
      </div>
    );
  }
  const isWaiting = state === 'UPCOMING' || state === 'AWAITING_CHECK_IN';
  const isInTime = Date.parse(checkIn.opensAt) <= now && now < Date.parse(checkIn.deadline);
  if (!isWaiting || !isInTime) return null;
  return (
    <div>
      <Button kind="primary" onClick={() => setOpen(true)}>
        <DoorOpen />
        Nhận phòng
      </Button>
      {isOpen && <ScanDialog meeting={meeting} onClose={close} />}
    </div>
  );
}

interface ClaimDialogProps {
  meeting: MyMeeting;
  onClose: () => void;
}

/** Only being at the door counts, so this explains and does not check in. */
function ScanDialog({ meeting, onClose }: ClaimDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <Dialog ref={dialog} title="Quét mã ở cửa phòng" onClose={onClose}>
      <ol className={styles.steps}>
        <li>Tới cửa {meeting.room.name}, mở máy ảnh trên điện thoại.</li>
        <li>Hướng vào mã QR dán ở cửa rồi bấm vào đường dẫn hiện ra.</li>
        <li>Trang mở ra báo “Đã nhận phòng” là xong.</li>
      </ol>
      <p>
        Nhận trước <strong>{toVietnam(new Date(meeting.checkIn.deadline)).time}</strong>, sau đó
        phòng được trả lại cho người khác.
      </p>
      <div className={styles.actions}>
        <Button onClick={() => dialog.current?.close()}>Đã hiểu</Button>
      </div>
    </Dialog>
  );
}

function LeaveDialog({ meeting, onClose }: ClaimDialogProps) {
  const { company } = useCompany();
  const refresh = useRefresh();
  const dialog = useRef<HTMLDialogElement>(null);
  const leave = useSubmit({
    mutationFn: () => checkOut(company, meeting.id),
    onSuccess: (saved) => {
      void refresh(saved);
      dialog.current?.close();
    },
    onError: async (error) => {
      if (!isNoAnswer(error)) await refresh();
    },
  });
  return (
    <Dialog ref={dialog} title={`Trả ${meeting.room.name}?`} onClose={onClose}>
      <p>Cuộc họp kết thúc tại đây và người khác đặt được phòng ngay. Mang theo đồ của bạn nhé.</p>
      {leave.error && (
        <Notice kind="error">
          {isNoAnswer(leave.error)
            ? 'Chưa biết đã trả được chưa. Bấm “Trả phòng” lần nữa, không sao cả.'
            : leave.error.message}
        </Notice>
      )}
      <div className={styles.actions}>
        <Button kind="primary" sending={leave.isSending} onClick={() => leave.submit()}>
          {leave.isSending ? 'Đang trả…' : 'Trả phòng'}
        </Button>
        <Button onClick={() => dialog.current?.close()}>Giữ phòng</Button>
      </div>
    </Dialog>
  );
}
