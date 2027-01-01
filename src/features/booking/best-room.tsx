import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useCompany } from '../../shared/company';
import { roomKey } from '../../shared/rooms-api';
import { ButtonLink } from '../../shared/ui/button';
import { skyAt } from '../../shared/ui/room-look';
import { mayBook, useSession } from '../auth/session';
import type { Availability } from './booking-api';
import { asQuery, hoursOf } from './need';
import { RoomCard, type RoomCardProps } from './room-card';
import { whyFits } from './why-fits';
import styles from './room-card.module.css';

/** Tells the page of a room to start in the form. */
export interface BookState {
  toForm: true;
}

/** The first room that was found, large, with why it fits and the way to booking it. */
export function BestRoom({
  found,
  ...card
}: Omit<RoomCardProps, 'expanded'> & { found: Availability['rooms'][number] }) {
  const { inCompany } = useCompany();
  const { user } = useSession();
  const client = useQueryClient();
  const { room, need, reason } = card;
  const to = inCompany(`/book/${room.id}?${asQuery(need)}`);
  const keep = () => client.setQueryData(roomKey(room.id), (old) => old ?? room, { updatedAt: 1 });
  return (
    <RoomCard
      {...card}
      expanded={false}
      sky={skyAt(need.time)}
      more={
        // While dragging, the words may not fit the hour: they go, and their place stays.
        <ul className={styles.why} data-hidden={reason === undefined || undefined}>
          {whyFits(room, need, found).map((sentence) => (
            <li key={sentence}>
              <Check />
              {sentence}
            </li>
          ))}
        </ul>
      }
      actions={
        <div className={styles.actions}>
          {mayBook(user) && (
            <ButtonLink
              kind="lamp"
              to={to}
              state={{ toForm: true } satisfies BookState}
              preventScrollReset
              onClick={keep}
            >
              Đặt {hoursOf(need)}
            </ButtonLink>
          )}
          <ButtonLink to={to} onClick={keep}>
            Xem phòng
          </ButtonLink>
        </div>
      }
    />
  );
}
