import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { useCompany } from '../../shared/company';
import { ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageHead, PageState } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import { useSession } from '../auth/session';
import { RoomRows } from './room-rows';
import { listRooms, PAGE_SIZE, roomsKey, type Room } from '../../shared/rooms-api';
import styles from './rooms.module.css';

export function RoomsPage() {
  const { user } = useSession();
  const { company, inCompany } = useCompany();
  const [search] = useSearchParams();
  const page = readPage(search.get('page'));
  const rooms = useQuery({
    queryKey: [...roomsKey, page],
    queryFn: () => listRooms(company, page),
  });

  return (
    <section className={styles.page}>
      <PageHead title="Phòng họp" note={rooms.data && `${rooms.data.total} phòng`}>
        {user?.roles.includes('ADMIN') && (
          <ButtonLink to={inCompany('/rooms/new')}>
            <Plus />
            Thêm phòng
          </ButtonLink>
        )}
        <ButtonLink kind="primary" to={inCompany('/book')}>
          Tìm phòng trống
        </ButtonLink>
      </PageHead>
      {rooms.data ? (
        <>
          <RoomsOnPage rooms={rooms.data.items} page={page} />
          <Pages page={page} total={rooms.data.total} pageSize={PAGE_SIZE} />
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
  const { inCompany } = useCompany();
  if (rooms.length === 0) {
    return (
      <PageState picture="free">
        <p>{page === 1 ? 'Chưa có phòng nào.' : 'Trang này không có phòng nào.'}</p>
        {page > 1 && <ButtonLink to={inCompany('/rooms')}>Về trang 1</ButtonLink>}
      </PageState>
    );
  }
  return <RoomRows rooms={rooms} />;
}
