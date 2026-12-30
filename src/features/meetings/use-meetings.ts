import { useQuery } from '@tanstack/react-query';
import { useCompany } from '../../shared/company';
import { getMeeting, meetingsKey, myMeetings } from '../booking/booking-api';

/** Asked for again every minute, because the state of a meeting changes with the clock. */
const refetchInterval = 60_000;

export function useMyMeetings(from: string, to: string) {
  const { company } = useCompany();
  return useQuery({
    queryKey: [...meetingsKey, from, to],
    queryFn: () => myMeetings(company, from, to),
    refetchInterval,
  });
}

export function useMeeting(id: string) {
  const { company } = useCompany();
  return useQuery({
    queryKey: [...meetingsKey, 'one', id],
    queryFn: () => getMeeting(company, id),
    refetchInterval,
  });
}
