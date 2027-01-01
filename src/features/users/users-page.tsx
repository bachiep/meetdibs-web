import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CircleDot, Pencil, ShieldCheck, UserPlus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useCompany } from '../../shared/company';
import { Avatar } from '../../shared/ui/avatar';
import { ButtonLink } from '../../shared/ui/button';
import { SelectField } from '../../shared/ui/field';
import { Menu } from '../../shared/ui/menu';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageHead, PageState } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import rows from '../../shared/ui/rows.module.css';
import { LONGEST_SEARCH, SearchField, useSearchText } from '../../shared/ui/search-field';
import { Table } from '../../shared/ui/table';
import { Tag } from '../../shared/ui/tag';
import { roleNames } from '../auth/role-names';
import { useSession } from '../auth/session';
import { PersonDialog } from './person-dialog';
import { PersonStatusDialog } from './person-status-dialog';
import { RolesForm } from './roles-form';
import {
  listUsers,
  PAGE_SIZE,
  PersonStatus,
  personStatusNames,
  usersKey,
  type User,
  type UserSearch,
} from './users-api';
import styles from './users.module.css';

interface Opened {
  form: 'edit' | 'roles' | 'status';
  user: User;
}

/** What the address asks for; anything unusable is left out. */
const readSearch = (address: URLSearchParams): UserSearch => ({
  q: (address.get('q') ?? '').trim().slice(0, LONGEST_SEARCH),
  status: PersonStatus.safeParse(address.get('status')).data ?? '',
  page: readPage(address.get('page')),
});

export function UsersPage({ children }: { children: ReactNode }) {
  const { company, inCompany } = useCompany();
  const [address, setAddress] = useSearchParams();
  const search = readSearch(address);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const users = useQuery({
    queryKey: [...usersKey, search],
    queryFn: () => listUsers(company, search),
    placeholderData: keepPreviousData, // the list stays while the next one is on its way
  });
  const close = () => setOpened(null);

  return (
    <section className={styles.page} data-board>
      <PageHead title="Người dùng" note={users.data && `${users.data.total} người`}>
        <ButtonLink kind="primary" to={inCompany('/users/invitations')}>
          <UserPlus />
          Mời nhân viên
        </ButtonLink>
      </PageHead>
      {saved !== null && <Notice kind="done">{saved}</Notice>}
      {users.data ? (
        <div className={styles.panel}>
          <div className={styles.toolbar}>
            {children}
            <Filter
              {...search}
              // Without a page number: another list starts at its first page.
              onChange={({ q, status }) =>
                setAddress({ ...(q && { q }), ...(status && { status }) }, { replace: true })
              }
            />
          </div>
          <div className={styles.found} aria-busy={users.isPlaceholderData}>
            <UserList
              users={users.data.items}
              search={search}
              onOpen={(next) => {
                setSaved(null);
                setOpened(next);
              }}
            />
            <Pages page={search.page} total={users.data.total} pageSize={PAGE_SIZE} />
          </div>
        </div>
      ) : users.error ? (
        <LoadFailed error={users.error} onRetry={() => void users.refetch()} />
      ) : (
        <Loading />
      )}
      {opened?.form === 'edit' && (
        <PersonDialog
          user={opened.user}
          onSaved={({ fullName }) => setSaved(`Đã lưu ${fullName}.`)}
          onClose={close}
        />
      )}
      {opened?.form === 'roles' && (
        <RolesForm
          user={opened.user}
          onSaved={() => setSaved(`Đã lưu vai trò của ${opened.user.fullName}.`)}
          onClose={close}
        />
      )}
      {opened?.form === 'status' && (
        <PersonStatusDialog
          user={opened.user}
          onSaved={({ fullName, status }) =>
            setSaved(`${fullName}: ${personStatusNames[status].toLowerCase()}.`)
          }
          onClose={close}
        />
      )}
    </section>
  );
}

type Sought = Pick<UserSearch, 'q' | 'status'>;

function Filter({ q, status, onChange }: Sought & { onChange: (next: Sought) => void }) {
  const text = useSearchText(q, () => show(status));
  const show = (next: Sought['status']) => onChange({ q: text.read(), status: next });
  return (
    <form
      role="search"
      className={styles.filter}
      onSubmit={(event) => {
        event.preventDefault();
        show(status);
      }}
    >
      <SearchField label="Tìm người" placeholder="Tên, email" {...text.input} />
      <SelectField
        label="Trạng thái"
        value={status}
        onChange={(event) => show(event.target.value as Sought['status'])}
      >
        <option value="">Tất cả</option>
        {PersonStatus.options.map((option) => (
          <option key={option} value={option}>
            {option === 'ACTIVE' ? 'Đang dùng' : personStatusNames[option]}
          </option>
        ))}
      </SelectField>
    </form>
  );
}

interface UserListProps {
  users: User[];
  search: UserSearch;
  onOpen: (next: Opened) => void;
}

function UserList({ users, search, onOpen }: UserListProps) {
  const { inCompany } = useCompany();
  const me = useSession().user;
  if (users.length === 0) {
    return (
      <PageState picture="free">
        {search.page > 1 ? (
          <>
            <p>Trang này không có người dùng nào.</p>
            <ButtonLink to={inCompany('/users')}>Về trang 1</ButtonLink>
          </>
        ) : (
          <>
            <p>Không tìm thấy ai khớp.</p>
            <ButtonLink to={inCompany('/users')}>Xóa bộ lọc</ButtonLink>
          </>
        )}
      </PageState>
    );
  }
  return (
    <Table label="Người dùng" columns={['Họ tên', 'Phòng ban', 'Vai trò', 'Thao tác']}>
      {users.map((user) => {
        // Who left or never came in gets in with an invitation, not by a change of status.
        const canChangeStatus =
          !user.isOwner &&
          user.id !== me?.id &&
          (user.status === 'ACTIVE' || user.status === 'LOCKED');
        return (
          <tr key={user.id} className={rows.row}>
            <td>
              <div className={styles.person}>
                <Avatar fullName={user.fullName} />
                <div>
                  <p className={rows.name}>{user.fullName}</p>
                  <p className={rows.muted}>{user.email}</p>
                </div>
              </div>
            </td>
            <td>{user.department?.name ?? '—'}</td>
            <td>
              <div className={styles.roles}>
                {user.status !== 'ACTIVE' && (
                  <Tag kind="warn">{personStatusNames[user.status]}</Tag>
                )}
                {user.isOwner && <Tag kind="good">Chủ công ty</Tag>}
                {user.roles.map((role) => (
                  <Tag key={role}>{roleNames[role]}</Tag>
                ))}
              </div>
            </td>
            <td>
              <Menu
                label={`Thao tác với ${user.fullName}`}
                items={[
                  { name: 'Sửa', Icon: Pencil, onSelect: () => onOpen({ form: 'edit', user }) },
                  {
                    name: 'Đổi vai trò',
                    Icon: ShieldCheck,
                    onSelect: () => onOpen({ form: 'roles', user }),
                  },
                  ...(canChangeStatus
                    ? [
                        {
                          name: 'Khóa hoặc ngừng dùng',
                          Icon: CircleDot,
                          onSelect: () => onOpen({ form: 'status', user }),
                        },
                      ]
                    : []),
                ]}
              />
            </td>
          </tr>
        );
      })}
    </Table>
  );
}
