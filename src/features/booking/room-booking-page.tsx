import { useState } from 'react';
import { WithRoom } from '../rooms/with-room';
import { Booked } from './booked';
import { BookingForm, type BookedMeeting, type Draft } from './booking-form';

/** Books one room. What was typed stays here, so that it survives moving to another room. */
export function RoomBookingPage() {
  const [draft, setDraft] = useState<Draft>(() => ({
    requestKey: crypto.randomUUID(),
    title: '',
    link: '',
    isUnsure: false,
  }));
  const [booked, setBooked] = useState<BookedMeeting | null>(null);
  return (
    <WithRoom>
      {(room) =>
        booked ? (
          <Booked {...booked} room={room} />
        ) : (
          <BookingForm
            key={room.id}
            room={room}
            draft={draft}
            edit={(patch) => setDraft((old) => ({ ...old, ...patch }))}
            onBooked={setBooked}
          />
        )
      }
    </WithRoom>
  );
}
