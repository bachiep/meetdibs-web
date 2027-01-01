import { useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCw, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useCompany } from '../../shared/company';
import { formatMoment } from '../../shared/time';
import { ButtonLink } from '../../shared/ui/button';
import { Menu } from '../../shared/ui/menu';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageHead } from '../../shared/ui/page';
import { Pages, readPage } from '../../shared/ui/pages';
import rows from '../../shared/ui/rows.module.css';
import { Slider } from '../../shared/ui/slider';
import { Table } from '../../shared/ui/table';
import { Tag } from '../../shared/ui/tag';
import { useSubmit } from '../../shared/use-submit';
import { AttemptError } from '../auth/attempt-error';
import { roleNames } from '../auth/role-names';
import {
  invitationsKey,
  listInvitations,
  PAGE_SIZE,
  resend,
  withdraw,
  type Invitation,
} from './invitations-api';
import styles from './invitations.module.css';
import { listUsers, usersKey } from '../users/users-api';
import { InviteForm } from './invite-form';

const states: Record<Invitation['state'], { name: string; kind: 'good' | 'warn' | 'flat' }> = {
  SENDING: { name: 'Đang gửi', kind: 'flat' },
  SENT: { name: 'Đã gửi', kind: 'good' },
  FAILED: { name: 'Chưa gửi được', kind: 'warn' },
  EXPIRED: { name: 'Hết hạn', kind: 'warn' },
};
const SENDING_MS = 4000;

function useCount(company: string, status: 'ACTIVE' | 'LOCKED') {
  const search = { status, page: 1, q: '' };
  return useQuery({ queryKey: [...usersKey, search], queryFn: () => listUsers(company, search) })
    .data?.total;
}

export function PeopleTabs({ invited = false }: { invited?: boolean }) {
  const { company, inCompany } = useCompany();
  const [address] = useSearchParams();
  const active = useCount(company, 'ACTIVE');
  const locked = useCount(company, 'LOCKED');
  const page = invited ? readPage(address.get('page')) : 1;
  const invites = useQuery({
    queryKey: [...invitationsKey, page],
    queryFn: () => listInvitations(company, page),
  });
  const q = address.get('q');
  return (
    <nav aria-label="Nhóm người dùng" className={styles.groups}>
      <Slider className={styles.thumb} />
      {(
        [
          ['ACTIVE', 'Đang dùng', active],
          ['LOCKED', 'Đang khóa', locked],
        ] as const
      ).map(([status, label, count]) => (
        <Link
          key={status}
          aria-current={!invited && address.get('status') === status ? 'page' : undefined}
          to={
            inCompany('/users') + '?' + new URLSearchParams({ status, ...(q && { q }) }).toString()
          }
        >
          {label} <span>{count ?? '–'}</span>
        </Link>
      ))}
      <Link aria-current={invited ? 'page' : undefined} to={inCompany('/users/invitations')}>
        Lời mời <span>{invites.data?.total ?? '–'}</span>
      </Link>
    </nav>
  );
}

export function InvitationsPage() {
  const { company, inCompany } = useCompany();
  const client = useQueryClient();
  const [address] = useSearchParams();
  const page = readPage(address.get('page'));
  const [done, setDone] = useState<string | null>(null);
  const invitations = useQuery({
    queryKey: [...invitationsKey, page],
    queryFn: () => listInvitations(company, page),
    refetchInterval: ({ state }) =>
      state.data?.items.some((one) => one.state === 'SENDING') ? SENDING_MS : false,
  });
  const act = useSubmit({
    mutationFn: async ({ call, says }: { call: () => Promise<void>; says: string }) => {
      await call();
      return says;
    },
    onSuccess: setDone,
    onSettled: () => client.invalidateQueries({ queryKey: invitationsKey }),
  });
  const run = (call: () => Promise<void>, says: string) => {
    setDone(null);
    act.submit({ call, says });
  };
  const { quota, total, items } = invitations.data ?? {};

  return (
    <section className={styles.page}>
      <PageHead
        title="Mời nhân viên"
        note={quota && `Đã dùng ${quota.used}/${quota.max} chỗ, tính cả lời mời còn hạn`}
      >
        <ButtonLink to={inCompany('/users')}>Về danh sách</ButtonLink>
      </PageHead>
      <PeopleTabs invited />
      <InviteForm />
      <section className={styles.sent}>
        <h2>Lời mời chưa nhận</h2>
        {done && <Notice kind="done">{done}</Notice>}
        {act.error && <AttemptError error={act.error} tooMany={act.error.message} />}
        {items ? (
          <>
            {items.length === 0 && <p className={rows.muted}>Không có lời mời nào đang chờ.</p>}
            {items.length > 0 && (
              <Table label="Lời mời chưa nhận" columns={['Email', 'Trạng thái', 'Thao tác']}>
                {items.map((one) => (
                  <tr key={one.id} className={rows.row}>
                    <td>
                      <p className={rows.name}>{one.email}</p>
                      <p className={rows.muted}>
                        {[...one.roles.map((role) => roleNames[role]), one.department]
                          .filter(Boolean)
                          .join(', ')}
                      </p>
                      <p className={rows.muted}>{one.invitedBy} mời</p>
                    </td>
                    <td>
                      <Tag kind={states[one.state].kind}>{states[one.state].name}</Tag>
                      {one.state !== 'EXPIRED' && (
                        <p className={rows.muted}>Hạn {formatMoment(one.expiresAt)}</p>
                      )}
                    </td>
                    <td>
                      <Menu
                        label={`Thao tác với lời mời ${one.email}`}
                        items={[
                          {
                            name: 'Gửi lại',
                            Icon: RotateCw,
                            onSelect: () =>
                              run(
                                () => resend(company, one.id),
                                `Đang gửi lại cho ${one.email}. Liên kết cũ không dùng được nữa.`,
                              ),
                          },
                          {
                            name: 'Thu hồi',
                            Icon: Undo2,
                            onSelect: () =>
                              run(
                                () => withdraw(company, one.id),
                                `Đã thu hồi lời mời ${one.email}.`,
                              ),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </Table>
            )}
            <Pages page={page} total={total ?? 0} pageSize={PAGE_SIZE} />
          </>
        ) : invitations.error ? (
          <LoadFailed error={invitations.error} onRetry={() => void invitations.refetch()} />
        ) : (
          <Loading />
        )}
      </section>
    </section>
  );
}
