import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Mail } from 'lucide-react';
import { Link } from 'react-router';
import { useCompany } from '../../shared/company';
import { formatRange } from '../../shared/time';
import { unansweredMeetings, meetingsKey } from '../booking/booking-api';
import { LoadFailed } from '../../shared/ui/page';
import { MyResponse } from './my-response';
import styles from './unanswered.module.css';

const SHOWN = 2;

/** Invitations that wait for an answer. Nothing at all when there are none, or none could be read. */
export function Unanswered({ calendar = false }: { calendar?: boolean }) {
  const { company, inCompany } = useCompany();
  const { data, error, refetch } = useQuery({
    queryKey: [...meetingsKey, 'unanswered'],
    queryFn: () => unansweredMeetings(company),
    refetchInterval: 60_000,
  });
  if (calendar && error && !data)
    return <LoadFailed error={error} onRetry={() => void refetch()} />;
  if (!data || data.items.length === 0) return null;
  const { items } = data;
  return (
    <section
      className={styles.card}
      data-calendar={calendar || undefined}
      aria-labelledby="unanswered"
    >
      <h2 id="unanswered">
        {calendar ? (
          <>
            Chờ bạn trả lời <span aria-hidden="true">{items.length}</span>
          </>
        ) : (
          <>
            <Mail />
            {items.length} lời mời họp chưa trả lời
          </>
        )}
      </h2>
      <ul>
        {items.slice(0, SHOWN).map((meeting) => {
          const { id, title, startAt, endAt, organizer } = meeting;
          return (
            <li key={id}>
              <Link to={inCompany(`/meetings/${id}`)} viewTransition>
                <span>
                  <b>{title}</b>
                  <small>
                    {formatRange(startAt, endAt)}, {organizer.fullName} mời
                  </small>
                </span>
                <ChevronRight />
              </Link>
              {calendar && <MyResponse meeting={meeting} compact />}
            </li>
          );
        })}
      </ul>
      {items.length > SHOWN && <p>Trả lời xong, các lời mời còn lại sẽ hiện tiếp.</p>}
    </section>
  );
}
