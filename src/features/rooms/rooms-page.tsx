import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import { useSession } from '../auth/session';
import { RoomCards } from './room-cards';
import { listRooms, PAGE_SIZE, roomsKey, type Room } from './rooms-api';
import styles from './rooms.module.css';

export function RoomsPage() {
  const { user } = useSession();
  const [search] = useSearchParams();
  const page = readPage(search.get('page'));
  const rooms = useQuery({ queryKey: [...roomsKey, page], queryFn: () => listRooms(page) });

  return (
    <section className={styles.page}>
      <div className={styles.head}>
        <PageTitle>Phòng họp</PageTitle>
        <div className={styles.actions}>
          <ButtonLink kind="primary" to="/rooms/find">
            Tìm phòng trống
          </ButtonLink>
          {user?.roles.includes('ADMIN') && (
            <ButtonLink to="/rooms/new">
              <Plus />
              Thêm phòng
            </ButtonLink>
          )}
        </div>
      </div>
      {rooms.data ? (
        <>
          <RoomsOnPage rooms={rooms.data.items} page={page} />
          <Pages path="/rooms" page={page} total={rooms.data.total} pageSize={PAGE_SIZE} />
        </>
      ) : rooms.error ? (
        <LoadFailed error={rooms.error} onRetry={() => void rooms.refetch()} />
      ) : (
        <Loading />
      )}
    </section>
  );
}

function RoomsOnPage({ rooms, page }: { rooms: Room[]; page: number }) {
  if (rooms.length === 0) {
    return (
      <PageState picture="free">
        <p>{page === 1 ? 'Chưa có phòng nào.' : 'Trang này không có phòng nào.'}</p>
        {page > 1 && <ButtonLink to="/rooms">Về trang 1</ButtonLink>}
      </PageState>
    );
  }
  return <RoomCards rooms={rooms} />;
}
