import { UserPlus, X } from 'lucide-react';
import { useRef, useState, type SyntheticEvent } from 'react';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { Avatar } from '../../shared/ui/avatar';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Notice } from '../../shared/ui/notice';
import { Tag } from '../../shared/ui/tag';
import { useSubmit } from '../../shared/use-submit';
import { useSession } from '../auth/session';
import { inviteToMeeting, uninvite, type Meeting, type Person } from '../booking/booking-api';
import { GuestPicker } from '../booking/guest-picker';
import { useRefresh } from '../booking/use-meeting';
import { isOver } from './states';
import styles from './meetings.module.css';

type Guest = Meeting['participants'][number];

const responses: Record<Guest['response'], { name: string; kind: 'good' | 'warn' | 'flat' }> = {
  ACCEPTED: { name: 'Đồng ý', kind: 'good' },
  PENDING: { name: 'Chưa trả lời', kind: 'flat' },
  DECLINED: { name: 'Từ chối', kind: 'warn' },
};

/** Who is invited and what they said. Who plans the meeting changes the list. */
export function Guests({ meeting }: { meeting: Meeting }) {
  const { user } = useSession();
  const { participants, organizer, state } = meeting;
  const [opened, setOpened] = useState<'invite' | Guest | null>(null);
  const isTheirs = organizer.id === user?.id || user?.roles.includes('ADMIN');
  const canChange = isTheirs && !isOver(state);
  if (participants.length === 0 && !canChange && !opened) return null;
  const close = () => setOpened(null);

  return (
    <section className={styles.guests} aria-labelledby="guests">
      <h2 id="guests">
        Người được mời{participants.length > 0 && <span> {participants.length}</span>}
      </h2>
      {participants.length === 0 ? (
        <p className={styles.quiet}>Chưa mời ai.</p>
      ) : (
        <ul>
          {participants.map((guest) => (
            <li key={guest.id}>
              <Avatar fullName={guest.fullName} />
              <div>
                <b>{guest.id === user?.id ? `${guest.fullName} (bạn)` : guest.fullName}</b>
                <div className={styles.tags}>
                  <Tag kind={responses[guest.response].kind}>{responses[guest.response].name}</Tag>
                  {guest.isBusy && guest.response !== 'DECLINED' && canChange && (
                    <Tag kind="warn">Bận giờ này</Tag>
                  )}
                </div>
              </div>
              {canChange && (
                <Button
                  kind="icon"
                  aria-label={`Bỏ mời ${guest.fullName}`}
                  onClick={() => setOpened(guest)}
                >
                  <X />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canChange && (
        <div>
          <Button onClick={() => setOpened('invite')}>
            <UserPlus />
            Mời thêm
          </Button>
        </div>
      )}
      {opened === 'invite' ? (
        <InviteDialog meeting={meeting} onClose={close} />
      ) : (
        opened && <UninviteDialog meeting={meeting} guest={opened} onClose={close} />
      )}
    </section>
  );
}

function InviteDialog({ meeting, onClose }: { meeting: Meeting; onClose: () => void }) {
  const { company } = useCompany();
  const refresh = useRefresh();
  const dialog = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState<Person[]>([]);
  const invite = useSubmit({
    mutationFn: () =>
      inviteToMeeting(
        company,
        meeting.id,
        chosen.map(({ id }) => id),
      ),
    onSuccess: (saved) => {
      void refresh(saved);
      dialog.current?.close();
    },
  });
  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (chosen.length > 0) invite.submit();
  };
  return (
    <Dialog ref={dialog} title="Mời thêm người" onClose={onClose}>
      <form onSubmit={onSubmit}>
        <GuestPicker
          chosen={chosen}
          onChange={(next) => {
            invite.reset();
            setChosen(next);
          }}
          // Who declined can be asked again.
          without={[
            meeting.organizer.id,
            ...meeting.participants
              .filter(({ response }) => response !== 'DECLINED')
              .map(({ id }) => id),
          ]}
        />
        {invite.error && <Notice kind="error">{invite.error.message}</Notice>}
        <div className={styles.actions}>
          <Button
            kind="primary"
            type="submit"
            disabled={chosen.length === 0}
            sending={invite.isSending}
          >
            {chosen.length > 1 ? `Mời ${chosen.length} người` : 'Mời'}
          </Button>
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </Dialog>
  );
}

interface UninviteDialogProps {
  meeting: Meeting;
  guest: Guest;
  onClose: () => void;
}

function UninviteDialog({ meeting, guest, onClose }: UninviteDialogProps) {
  const { company } = useCompany();
  const refresh = useRefresh();
  const dialog = useRef<HTMLDialogElement>(null);
  const remove = useSubmit({
    mutationFn: () => uninvite(company, meeting.id, guest.id),
    onSuccess: (saved) => {
      void refresh(saved);
      dialog.current?.close();
    },
    onError: async (error) => {
      if (!isNoAnswer(error)) await refresh();
    },
  });
  return (
    <Dialog ref={dialog} title={`Bỏ mời ${guest.fullName}?`} onClose={onClose}>
      <p>
        {guest.response === 'DECLINED'
          ? 'Người này đã từ chối nên không nhận thêm email.'
          : 'Người này sẽ nhận email báo và không còn thấy cuộc họp trong lịch.'}
      </p>
      {remove.error && <Notice kind="error">{remove.error.message}</Notice>}
      <div className={styles.actions}>
        <Button kind="primary" sending={remove.isSending} onClick={() => remove.submit()}>
          Bỏ mời
        </Button>
        <Button onClick={() => dialog.current?.close()}>Giữ lại</Button>
      </div>
    </Dialog>
  );
}
