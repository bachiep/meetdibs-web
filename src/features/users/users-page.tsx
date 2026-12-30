import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useCompany } from '../../shared/company';
import { Avatar } from '../../shared/ui/avatar';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageHead, PageState } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import rows from '../../shared/ui/rows.module.css';
import { Table } from '../../shared/ui/table';
import { Tag } from '../../shared/ui/tag';
import { roleNames } from '../auth/role-names';
import { RolesForm } from './roles-form';
import { listUsers, PAGE_SIZE, usersKey, type User } from './users-api';
import styles from './users.module.css';

export function UsersPage() {
  const { company } = useCompany();
  const [search] = useSearchParams();
  const page = readPage(search.get('page'));
  const [edited, setEdited] = useState<User | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const users = useQuery({
    queryKey: [...usersKey, page],
    queryFn: () => listUsers(company, page),
  });

  return (
    <section className={styles.page}>
      <PageHead title="Người dùng" note={users.data && `${users.data.total} người`} />
      {savedName !== null && <Notice kind="done">Đã lưu vai trò của {savedName}.</Notice>}
      {users.data ? (
        <>
          <UserList
            users={users.data.items}
            onEdit={(user) => {
              setSavedName(null);
              setEdited(user);
            }}
          />
          <Pages page={page} total={users.data.total} pageSize={PAGE_SIZE} />
        </>
      ) : users.error ? (
        <LoadFailed error={users.error} onRetry={() => void users.refetch()} />
      ) : (
        <Loading />
      )}
      {edited && (
        <RolesForm
          key={edited.id}
          user={edited}
          onSaved={() => setSavedName(edited.fullName)}
          onClose={() => setEdited(null)}
        />
      )}
    </section>
  );
}

function UserList({ users, onEdit }: { users: User[]; onEdit: (user: User) => void }) {
  const { inCompany } = useCompany();
  if (users.length === 0) {
    return (
      <PageState picture="free">
        <p>Trang này không có người dùng nào.</p>
        <ButtonLink to={inCompany('/users')}>Về trang 1</ButtonLink>
      </PageState>
    );
  }
  return (
    <Table label="Người dùng" columns={['Họ tên', 'Vai trò', 'Thao tác']}>
      {users.map((user) => (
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
          <td>
            <div className={styles.roles}>
              {user.roles.map((role) => (
                <Tag key={role}>{roleNames[role]}</Tag>
              ))}
            </div>
          </td>
          <td>
            <Button aria-label={`Đổi vai trò của ${user.fullName}`} onClick={() => onEdit(user)}>
              Đổi vai trò
            </Button>
          </td>
        </tr>
      ))}
    </Table>
  );
}
