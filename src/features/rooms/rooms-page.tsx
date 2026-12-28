import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { ButtonLink } from '../../shared/ui/button';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import { useSession } from '../auth/session';
import { equipmentText, listRooms, PAGE_SIZE, roomsKey, statusNames, type Room } from './rooms-api';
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
        {user?.roles.includes('ADMIN') && (
          <ButtonLink kind="primary" to="/rooms/new">
            Thêm phòng
          </ButtonLink>
        )}
      </div>
      {rooms.data ? (
        <>
          <RoomCards rooms={rooms.data.items} page={page} />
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

function RoomCards({ rooms, page }: { rooms: Room[]; page: number }) {
  if (rooms.length === 0) {
    return (
      <PageState>
        <p>{page === 1 ? 'Chưa có phòng nào.' : 'Trang này không có phòng nào.'}</p>
        {page > 1 && <ButtonLink to="/rooms">Về trang 1</ButtonLink>}
      </PageState>
    );
  }
  return (
    <ul className={styles.list}>
      {rooms.map((room) => (
        <li key={room.id}>
          <Link to={`/rooms/${room.id}`} className={styles.name}>
            {room.name}
          </Link>
          {room.status !== 'ACTIVE' && <p className={styles.closed}>{statusNames[room.status]}</p>}
          <p>{[room.location, `${room.capacity} chỗ`].filter(Boolean).join(', ')}</p>
          {room.equipment.length > 0 && (
            <p className={styles.muted}>{equipmentText(room.equipment)}</p>
          )}
        </li>
      ))}
    </ul>
  );
}
