import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Printer, RefreshCw } from 'lucide-react';
import { useRef, useState } from 'react';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import type { Room } from '../../shared/rooms-api';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Logo } from '../../shared/ui/logo';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageTitle } from '../../shared/ui/page';
import { hueOf, RoomPicture } from '../../shared/ui/room-picture';
import { useSubmit } from '../../shared/use-submit';
import { WithRoom } from '../../shared/with-room';
import { changeRoomCode, checkInAddress, codeKey, roomCode } from './check-in-api';
import { QrCode } from './qr-code';
import styles from './check-in.module.css';

export const CodePage = () => (
  <WithRoom>{(room) => <RoomCode key={room.id} room={room} />}</WithRoom>
);

/** The code to put up at the door, as a sheet of A5 to print. */
function RoomCode({ room }: { room: Room }) {
  const { company, inCompany } = useCompany();
  const [isAsking, setAsking] = useState(false);
  const [isChanged, setChanged] = useState(false);
  const { data, error, refetch } = useQuery({
    queryKey: codeKey(room.id),
    queryFn: () => roomCode(company, room.id),
  });
  return (
    <section className={styles.page}>
      <ButtonLink to={inCompany(`/rooms/${room.id}`)}>
        <ArrowLeft />
        {room.name}
      </ButtonLink>
      <PageTitle>{`Mã nhận phòng ${room.name}`}</PageTitle>
      {isChanged && (
        <Notice kind="done">Đã đổi mã. In lại và thay tờ đang dán ở cửa, tờ cũ hết dùng.</Notice>
      )}
      {data ? (
        <>
          <div className={styles.actions}>
            <Button kind="primary" onClick={() => window.print()}>
              <Printer />
              In mã
            </Button>
            <Button onClick={() => setAsking(true)}>
              <RefreshCw />
              Đổi mã
            </Button>
          </div>
          <p className={styles.quiet}>
            In khổ A5 rồi dán ở cửa, ngang tầm mắt. Ai có mã này cũng cần ở trong cuộc họp mới nhận
            được phòng.
          </p>
          <article className={styles.sheet} aria-label={`Tờ in của ${room.name}`}>
            <p className={styles.brand}>
              <Logo />
              MeetDibs
            </p>
            <div className={styles.picture}>
              <RoomPicture
                hue={hueOf(room.id)}
                capacity={room.capacity}
                equipment={room.equipment.map(({ type }) => type)}
                lit
              />
            </div>
            <h2>{room.name}</h2>
            {room.location !== null && <p>{room.location}</p>}
            <QrCode
              text={checkInAddress(company, room.id, data.code)}
              label={`Mã QR nhận phòng ${room.name}`}
            />
            <ol>
              <li>Mở máy ảnh trên điện thoại.</li>
              <li>Hướng vào mã, bấm vào đường dẫn hiện ra.</li>
              <li>Thấy “Đã nhận phòng” là vào họp được.</li>
            </ol>
          </article>
        </>
      ) : error ? (
        <LoadFailed error={error} onRetry={() => void refetch()} />
      ) : (
        <Loading />
      )}
      {isAsking && (
        <ChangeDialog
          room={room}
          onChanged={() => setChanged(true)}
          onClose={() => setAsking(false)}
        />
      )}
    </section>
  );
}

interface ChangeDialogProps {
  room: Room;
  onChanged: () => void;
  onClose: () => void;
}

function ChangeDialog({ room, onChanged, onClose }: ChangeDialogProps) {
  const { company } = useCompany();
  const client = useQueryClient();
  const dialog = useRef<HTMLDialogElement>(null);
  const change = useSubmit({
    mutationFn: () => changeRoomCode(company, room.id),
    onSuccess: (code) => {
      client.setQueryData(codeKey(room.id), code);
      onChanged();
      dialog.current?.close();
    },
    // It may have changed all the same, and an old code must not be printed.
    onError: () => client.invalidateQueries({ queryKey: codeKey(room.id) }),
  });
  return (
    <Dialog ref={dialog} title={`Đổi mã của ${room.name}?`} onClose={onClose}>
      <p>
        Tờ đang dán ở cửa hết dùng ngay, không ai nhận phòng bằng tờ đó được nữa. Bạn cần in lại và
        thay luôn.
      </p>
      {change.error && (
        <Notice kind="error">
          {isNoAnswer(change.error)
            ? 'Chưa biết đã đổi được chưa. Có mạng lại thì đổi lần nữa rồi in.'
            : change.error.message}
        </Notice>
      )}
      <div className={styles.actions}>
        <Button kind="primary" sending={change.isSending} onClick={() => change.submit()}>
          {change.isSending ? 'Đang đổi…' : 'Đổi mã'}
        </Button>
        <Button onClick={() => dialog.current?.close()}>Giữ mã cũ</Button>
      </div>
    </Dialog>
  );
}
