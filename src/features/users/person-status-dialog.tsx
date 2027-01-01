import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { Choice, Choices } from '../../shared/ui/choice';
import { Dialog } from '../../shared/ui/dialog';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { listUpcoming } from '../upcoming/upcoming-api';
import { UpcomingList } from '../upcoming/upcoming-list';
import { personStatusNames, setPersonStatus, usersKey, type User } from './users-api';
import styles from './users.module.css';

const OPTIONS = ['ACTIVE', 'LOCKED', 'INACTIVE'] as const;
type Option = (typeof OPTIONS)[number];

const effects: Record<Option, string> = {
  ACTIVE: 'Người này vào lại được ngay.',
  LOCKED: 'Người này không vào được công ty cho tới khi bạn mở khóa.',
  INACTIVE: 'Dành cho người nghỉ hẳn. Muốn quay lại, họ phải nhận một lời mời mới.',
};

interface PersonStatusDialogProps {
  user: User;
  onSaved: (user: User) => void;
  onClose: () => void;
}

/** Shows the meetings somebody organizes before they lose access. */
export function PersonStatusDialog({ user, onSaved, onClose }: PersonStatusDialogProps) {
  const client = useQueryClient();
  const { company } = useCompany();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = `Trạng thái của ${user.fullName}`;
  const [status, setStatus] = useState<Option>(user.status === 'LOCKED' ? 'LOCKED' : 'ACTIVE');
  const upcoming = useQuery({
    queryKey: ['upcoming', 'users', user.id],
    queryFn: () => listUpcoming(company, 'users', user.id),
  });
  const save = useSubmit({
    mutationFn: (next: Option) => setPersonStatus(company, user.id, next),
    onSuccess: (saved) => {
      onSaved(saved);
      dialog.current?.close();
      void client.invalidateQueries({ queryKey: usersKey });
    },
  });
  const isNew = status !== user.status;
  const losesAccess = isNew && status !== 'ACTIVE';
  const canSave = !losesAccess || upcoming.data !== undefined;

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!isNew) dialog.current?.close();
    else if (canSave) save.submit(status);
  };

  return (
    <Dialog ref={dialog} title={title} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <Choices label={title}>
          {OPTIONS.map((option) => (
            <Choice
              key={option}
              type="radio"
              name="status"
              label={personStatusNames[option]}
              checked={status === option}
              disabled={save.isSending}
              onChange={() => {
                save.reset();
                setStatus(option);
              }}
            />
          ))}
        </Choices>
        {isNew && <p className={styles.effect}>{effects[status]}</p>}
        {losesAccess &&
          (upcoming.data ? (
            upcoming.data.total > 0 && (
              <UpcomingList
                upcoming={upcoming.data}
                kind="warning"
                message={`${upcoming.data.total} cuộc họp sắp tới do người này tổ chức vẫn giữ nguyên. Hãy giao cho người khác hoặc hủy.`}
              />
            )
          ) : upcoming.error ? (
            <LoadFailed error={upcoming.error} onRetry={() => void upcoming.refetch()} />
          ) : (
            <Loading />
          ))}
        {save.error && <Notice kind="error">{save.error.message}</Notice>}
        <div className={styles.actions}>
          {canSave && (
            <Button kind="primary" type="submit" sending={save.isSending}>
              Lưu
            </Button>
          )}
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </Dialog>
  );
}
