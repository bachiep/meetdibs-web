import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCompany } from '../../shared/company';
import { WithRoom } from '../../shared/with-room';
import { Booked } from './booked';
import { BookingForm, type BookedMeeting, type Draft } from './booking-form';
import { WithMove } from './with-move';

/** Books one room. What was typed stays here, so that it survives moving to another room. */
export function RoomBookingPage() {
  const [draft, setDraft] = useState<Draft>(() => ({
    requestKey: crypto.randomUUID(),
    title: '',
    link: '',
    guests: [],
    isUnsure: false,
  }));
  const [booked, setBooked] = useState<BookedMeeting | null>(null);
  const navigate = useNavigate();
  const { inCompany } = useCompany();
  return (
    <WithRoom>
      {(room) =>
        booked ? (
          <Booked {...booked} room={room} />
        ) : (
          <WithMove>
            {(moving) => (
              <BookingForm
                key={room.id}
                room={room}
                moving={moving}
                draft={draft}
                edit={(patch) => setDraft((old) => ({ ...old, ...patch }))}
                onBooked={(done) => {
                  if (!moving) setBooked(done);
                  else
                    void navigate(inCompany(`/meetings/${moving.id}`), {
                      state: { isSaved: true },
                      viewTransition: true,
                    });
                }}
              />
            )}
          </WithMove>
        )
      }
    </WithRoom>
  );
}
