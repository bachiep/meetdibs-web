import { useQuery } from '@tanstack/react-query';
import { CalendarClock, Pencil, X } from 'lucide-react';
import { useState } from 'react';
import { useCompany } from '../../shared/company';
import { getRoom, roomKey } from '../../shared/rooms-api';
import { Button, ButtonLink } from '../../shared/ui/button';
import { useSession } from '../auth/session';
import type { Meeting } from '../booking/booking-api';
import { asQuery, needOf } from '../booking/need';
import { CancelDialog } from './cancel-dialog';
import { EditDialog } from './edit-dialog';
import { isOver } from './states';
import styles from './meetings.module.css';

interface MeetingActionsProps {
  meeting: Meeting;
  /** Called with `true` when something was saved, and with `false` when the next change begins. */
  onSaved: (isSaved: boolean) => void;
}

/** What its organizer, or an administrator, can still do. The API decides; this only shows it. */
export function MeetingActions({ meeting, onSaved }: MeetingActionsProps) {
  const { user } = useSession();
  const { company, inCompany } = useCompany();
  const { id } = meeting.room;
  const room = useQuery({ queryKey: roomKey(id), queryFn: () => getRoom(company, id) });
  const [open, setOpen] = useState<'edit' | 'cancel' | null>(null);
  const isTheirs = meeting.organizer.id === user?.id || user?.roles.includes('ADMIN');
  const { state } = meeting;
  // An open dialog stays: it says itself why it cannot go on, and keeps what was typed.
  if (!isTheirs || (isOver(state) && !open)) return null;

  const start = (dialog: 'edit' | 'cancel') => {
    onSaved(false);
    setOpen(dialog);
  };
  return (
    <div className={styles.actions}>
      {state === 'UPCOMING' && (
        <ButtonLink kind="primary" to={inCompany(`/book?${asQuery(needOf(meeting, room.data))}`)}>
          <CalendarClock />
          Đổi giờ, phòng
        </ButtonLink>
      )}
      <Button onClick={() => start('edit')}>
        <Pencil />
        Sửa nội dung
      </Button>
      {(state === 'UPCOMING' || state === 'AWAITING_CHECK_IN') && (
        <Button onClick={() => start('cancel')}>
          <X />
          Hủy cuộc họp
        </Button>
      )}
      {open === 'edit' && (
        <EditDialog meeting={meeting} onSaved={() => onSaved(true)} onClose={() => setOpen(null)} />
      )}
      {open === 'cancel' && <CancelDialog meeting={meeting} onClose={() => setOpen(null)} />}
    </div>
  );
}
