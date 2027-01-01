import { Check, X } from 'lucide-react';
import { isNoAnswer } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import { respond, type MyMeeting } from '../booking/booking-api';
import { useRefresh } from '../booking/use-meeting';
import { isOver } from './states';
import styles from './meetings.module.css';

const says = {
  PENDING: 'Bạn có dự cuộc họp này không?',
  ACCEPTED: 'Bạn đã đồng ý dự.',
  DECLINED: 'Bạn đã từ chối.',
};

/** For who is invited. Opening the page answers nothing, only the buttons do. */
export function MyResponse({
  meeting,
  compact = false,
}: {
  meeting: MyMeeting;
  compact?: boolean;
}) {
  const { company } = useCompany();
  const refresh = useRefresh();
  const { id, myResponse, state, organizer } = meeting;
  const answer = useSubmit({
    mutationFn: (response: 'ACCEPTED' | 'DECLINED') => respond(company, id, response),
    onSuccess: (saved) => refresh(saved),
    onError: async (error) => {
      if (!isNoAnswer(error)) await refresh();
    },
  });
  if (myResponse === null || isOver(state)) return null;
  const isPending = myResponse === 'PENDING';
  return (
    <section
      className={compact ? styles.inlineResponse : styles.response}
      aria-label="Trả lời lời mời"
    >
      {!compact && (
        <p aria-live="polite">
          <b>{says[myResponse]}</b>{' '}
          {isPending && <span className={styles.quiet}>{organizer.fullName} mời bạn.</span>}
        </p>
      )}
      {answer.error && <Notice kind="error">{answer.error.message}</Notice>}
      <div className={styles.actions}>
        {myResponse !== 'ACCEPTED' && (
          <Button
            kind={isPending ? 'primary' : 'plain'}
            sending={answer.isSending}
            onClick={() => answer.submit('ACCEPTED')}
          >
            <Check />
            {isPending ? 'Đồng ý' : 'Đổi sang đồng ý'}
          </Button>
        )}
        {myResponse !== 'DECLINED' && (
          <Button sending={answer.isSending} onClick={() => answer.submit('DECLINED')}>
            <X />
            {isPending ? 'Từ chối' : 'Đổi sang từ chối'}
          </Button>
        )}
      </div>
    </section>
  );
}
