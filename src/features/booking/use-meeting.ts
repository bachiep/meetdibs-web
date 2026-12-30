import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCompany } from '../../shared/company';
import { equipmentKey } from '../../shared/equipment-api';
import { roomsKey } from '../../shared/rooms-api';
import { availabilityKey, getMeeting, meetingsKey, type Meeting } from './booking-api';

const meetingKey = (id: string) => [...meetingsKey, 'one', id];

/** Asked for again every minute, because the state of a meeting changes with the clock. */
export function useMeeting(id: string) {
  const { company } = useCompany();
  return useQuery({
    queryKey: meetingKey(id),
    queryFn: () => getMeeting(company, id),
    refetchInterval: 60_000,
  });
}

/** After a room was taken or given back: everything that shows who has what. */
export function useRefresh() {
  const client = useQueryClient();
  return (saved?: Meeting) => {
    if (saved) client.setQueryData(meetingKey(saved.id), saved);
    return Promise.all(
      [roomsKey, availabilityKey, [...equipmentKey, 'availability'], meetingsKey].map((queryKey) =>
        client.invalidateQueries({ queryKey }),
      ),
    );
  };
}
