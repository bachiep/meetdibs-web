import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { formatRange } from '../../shared/time';
import { Button } from '../../shared/ui/button';
import { Choice, Choices } from '../../shared/ui/choice';
import { Dialog } from '../../shared/ui/dialog';
import { LongField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { cancelMeeting, cancelReasons, type Meeting } from '../booking/booking-api';
import { useRefresh } from '../booking/use-meeting';
import styles from './meetings.module.css';

/** Asks why before anything is given back. */
export function CancelDialog({ meeting, onClose }: { meeting: Meeting; onClose: () => void }) {
  const { company } = useCompany();
  const refresh = useRefresh();
  const dialog = useRef<HTMLDialogElement>(null);
  const reasons = useQuery({
    queryKey: ['cancel-reasons'],
    queryFn: () => cancelReasons(company),
  });
  const [reasonId, setReason] = useState('');
  const [note, setNote] = useState('');
  const cancel = useSubmit({
    mutationFn: () => cancelMeeting(company, meeting.id, { reasonId, note: note.trim() || null }),
    onSuccess: (saved) => {
      void refresh(saved);
      dialog.current?.close();
    },
    onError: async (error) => {
      if (!isNoAnswer(error)) await refresh();
    },
  });
  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (reasonId) cancel.submit();
  };

  return (
    <Dialog ref={dialog} title="Hủy cuộc họp này?" onClose={onClose}>
      <form onSubmit={onSubmit}>
        <p>
          <strong>{meeting.title}</strong>, {formatRange(meeting.startAt, meeting.endAt)},{' '}
          {meeting.room.name}. Phòng và thiết bị được trả lại ngay, người khác đặt được.
        </p>
        {reasons.data ? (
          <Choices label="Lý do hủy">
            {reasons.data.items.map(({ id, name }) => (
              <Choice
                key={id}
                type="radio"
                name="reason"
                label={name}
                checked={id === reasonId}
                onChange={() => setReason(id)}
              />
            ))}
          </Choices>
        ) : reasons.error ? (
          <LoadFailed error={reasons.error} onRetry={() => void reasons.refetch()} />
        ) : (
          <Loading />
        )}
        <LongField
          label="Ghi chú, nếu cần"
          rows={2}
          maxLength={500}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        {cancel.error && (
          <Notice kind="error">
            {isNoAnswer(cancel.error)
              ? 'Chưa biết đã hủy được chưa. Bấm “Hủy cuộc họp” lần nữa, sẽ không hủy hai lần.'
              : cancel.error.message}
          </Notice>
        )}
        <div className={styles.actions}>
          <Button kind="primary" type="submit" disabled={!reasonId} sending={cancel.isSending}>
            {cancel.isSending ? 'Đang hủy…' : 'Hủy cuộc họp'}
          </Button>
          <Button onClick={() => dialog.current?.close()}>Không hủy</Button>
        </div>
      </form>
    </Dialog>
  );
}
