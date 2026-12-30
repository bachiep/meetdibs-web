import { useQuery } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useCompany } from '../../shared/company';
import { ApiFailure } from '../../shared/api';
import { Button } from '../../shared/ui/button';
import { Choice, Choices } from '../../shared/ui/choice';
import { Dialog } from '../../shared/ui/dialog';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { statusNames, type Status } from '../../shared/rooms-api';
import { listUpcoming, type Upcoming } from './upcoming-api';
import { UpcomingList } from './upcoming-list';
import styles from './upcoming.module.css';

interface StatusDialogProps<Saved> {
  kind: 'rooms' | 'equipment';
  target: { id: string; name: string; status: Status };
  /** A built-in device has no schedule of its own: the meetings are those of its room. */
  isBuiltIn?: boolean;
  save: (status: Status) => Promise<Saved>;
  onSaved: (saved: Saved) => void;
  onClose: () => void;
}

/** Shows which meetings are affected before anything is saved. */
export function StatusDialog<Saved>({
  kind,
  target,
  isBuiltIn = false,
  save,
  onSaved,
  onClose,
}: StatusDialogProps<Saved>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState(target.status);
  const { company } = useCompany();
  const upcoming = useQuery({
    queryKey: ['upcoming', kind, target.id],
    queryFn: () => listUpcoming(company, kind, target.id),
  });
  const saving = useSubmit({
    mutationFn: save,
    onSuccess: (saved) => {
      onSaved(saved);
      dialog.current?.close();
    },
    // Someone booked it meanwhile: load the list again and show that instead.
    onError: (error) => (isBooked(error) ? upcoming.refetch() : undefined),
  });

  const title = `Trạng thái của ${target.name}`;
  const isClosing = status !== target.status && status !== 'ACTIVE';
  const affected = isClosing && upcoming.data?.total ? upcoming.data : null;
  const isBlocked = affected !== null && status === 'INACTIVE' && !isBuiltIn;
  const canSave = !isBlocked && (!isClosing || upcoming.data !== undefined);

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (canSave) saving.submit(status);
  };

  return (
    <Dialog ref={dialog} title={title} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <Choices label={title}>
          {(Object.keys(statusNames) as Status[]).map((option) => (
            <Choice
              key={option}
              type="radio"
              name="status"
              label={statusNames[option]}
              checked={status === option}
              disabled={saving.isSending}
              onChange={() => {
                saving.reset();
                setStatus(option);
              }}
            />
          ))}
        </Choices>
        {affected && (
          <UpcomingList
            upcoming={affected}
            kind={isBlocked ? 'error' : 'warning'}
            message={explain(affected, isBlocked, isBuiltIn)}
          />
        )}
        {isClosing && !upcoming.data && (
          <>
            {upcoming.error ? (
              <LoadFailed error={upcoming.error} onRetry={() => void upcoming.refetch()} />
            ) : (
              <Loading />
            )}
          </>
        )}
        {saving.error && !affected && <Notice kind="error">{saving.error.message}</Notice>}
        <div className={styles.actions}>
          {canSave && (
            <Button kind="primary" type="submit" sending={saving.isSending}>
              Lưu
            </Button>
          )}
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </Dialog>
  );
}

function explain({ total }: Upcoming, isBlocked: boolean, isBuiltIn: boolean): string {
  if (isBlocked) return `Còn ${total} cuộc họp chưa kết thúc nên chưa ngừng dùng được.`;
  if (isBuiltIn) return `${total} cuộc họp trong phòng này sẽ không có thiết bị này.`;
  return `${total} cuộc họp đã đặt vẫn giữ nguyên. Hãy báo cho người tổ chức.`;
}

export const isBooked = (error: Error) =>
  error instanceof ApiFailure && error.code === 'HAS_UPCOMING_BOOKINGS';
