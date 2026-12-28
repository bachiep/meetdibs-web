import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageState, PageTitle } from '../../shared/ui/page';
import { roleNames } from '../auth/role-names';
import { RolesForm } from './roles-form';
import { listUsers, PAGE_SIZE, usersKey, type User } from './users-api';
import styles from './users.module.css';

const MAX_PAGE = 10_000;

function readPage(value: string | null): number {
  const page = Number(value ?? 1);
  return Number.isInteger(page) && page >= 1 && page <= MAX_PAGE ? page : 1;
}

export function UsersPage() {
  const [search] = useSearchParams();
  const page = readPage(search.get('page'));
  const [edited, setEdited] = useState<User | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const users = useQuery({ queryKey: [...usersKey, page], queryFn: () => listUsers(page) });

  return (
    <section className={styles.page}>
      <PageTitle>Người dùng</PageTitle>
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
          <Pages page={page} last={Math.max(1, Math.ceil(users.data.total / PAGE_SIZE))} />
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
          onSaved={() => {
            setSavedName(edited.fullName);
            setEdited(null);
          }}
          onClose={() => setEdited(null)}
        />
      )}
    </section>
  );
}

function UserList({ users, onEdit }: { users: User[]; onEdit: (user: User) => void }) {
  if (users.length === 0) {
    return (
      <PageState>
        <p>Trang này không có người dùng nào.</p>
        <ButtonLink to="/users">Về trang 1</ButtonLink>
      </PageState>
    );
  }
  return (
    <ul className={styles.list}>
      {users.map((user) => (
        <li key={user.id}>
          <div>
            <p className={styles.name}>{user.fullName}</p>
            <p className={styles.muted}>{user.email}</p>
          </div>
          <p>{user.roles.map((role) => roleNames[role]).join(', ')}</p>
          <Button aria-label={`Đổi vai trò của ${user.fullName}`} onClick={() => onEdit(user)}>
            Đổi vai trò
          </Button>
        </li>
      ))}
    </ul>
  );
}

function Pages({ page, last }: { page: number; last: number }) {
  if (last === 1 || page > last) return null;
  return (
    <nav aria-label="Phân trang" className={styles.pages}>
      {page > 1 && <ButtonLink to={`/users?page=${page - 1}`}>Trang trước</ButtonLink>}
      <span>
        Trang {page}/{last}
      </span>
      {page < last && <ButtonLink to={`/users?page=${page + 1}`}>Trang sau</ButtonLink>}
    </nav>
  );
}
