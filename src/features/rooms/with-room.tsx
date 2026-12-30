import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { ApiFailure } from '../../shared/api';
import { ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { getRoom, roomKey, type Room } from '../../shared/rooms-api';

/** Loads the room named in the address, or says why it cannot be shown. */
export function WithRoom({ children }: { children: (room: Room) => ReactNode }) {
  const { id = '' } = useParams();
  const room = useQuery({ queryKey: roomKey(id), queryFn: () => getRoom(id) });

  if (room.data) return children(room.data);
  if (!room.error) return <Loading />;
  if (isMissing(room.error)) return <NoSuchRoom />;
  return <LoadFailed error={room.error} onRetry={() => void room.refetch()} />;
}

/** A mistyped address is refused as invalid; to the reader that is also a room that is not there. */
const isMissing = (error: Error) =>
  error instanceof ApiFailure && ['NOT_FOUND', 'VALIDATION_FAILED'].includes(error.code);

function NoSuchRoom() {
  return (
    <PageState picture="lost">
      <PageTitle>Không tìm thấy phòng</PageTitle>
      <p>Đường dẫn sai hoặc phòng không còn được dùng.</p>
      <ButtonLink to="/rooms">Tất cả phòng</ButtonLink>
    </PageState>
  );
}
