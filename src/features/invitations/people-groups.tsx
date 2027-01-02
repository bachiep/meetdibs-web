import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import { useCompany } from '../../shared/company';
import { SelectField } from '../../shared/ui/field';
import { readPage } from '../../shared/ui/pages';
import { listUsers, PersonStatus, usersKey } from '../users/users-api';
import { invitationsKey, listInvitations } from './invitations-api';

function useCount(company: string, status: 'ACTIVE' | 'LOCKED') {
  const search = { status, page: 1, q: '' };
  return useQuery({ queryKey: [...usersKey, search], queryFn: () => listUsers(company, search) })
    .data?.total;
}

interface PeopleGroupsProps {
  group: PersonStatus | '' | 'invitations';
  readLiveSearch?: () => string;
}

export function PeopleGroups({ group, readLiveSearch }: PeopleGroupsProps) {
  const { company, inCompany } = useCompany();
  const [address] = useSearchParams();
  const navigate = useNavigate();
  const active = useCount(company, 'ACTIVE');
  const locked = useCount(company, 'LOCKED');
  const page = group === 'invitations' ? readPage(address.get('page')) : 1;
  const invites = useQuery({
    queryKey: [...invitationsKey, page],
    queryFn: () => listInvitations(company, page),
  });

  const show = (next: string) => {
    const invited = next === 'invitations';
    const status = PersonStatus.safeParse(next).data;
    const q = readLiveSearch?.() ?? address.get('q');
    const search = new URLSearchParams({ ...(q && { q }), ...(status && { status }) });
    void navigate(
      { pathname: inCompany(invited ? '/users/invitations' : '/users'), search: search.toString() },
      { replace: !invited && group !== 'invitations' },
    );
  };

  return (
    <SelectField
      label="Nhóm người dùng"
      value={group}
      onChange={(event) => show(event.target.value)}
    >
      <option value="">Tất cả</option>
      <option value="ACTIVE">Đang dùng {active ?? '–'}</option>
      <option value="LOCKED">Đang khóa {locked ?? '–'}</option>
      <option value="PENDING">Chưa kích hoạt</option>
      <option value="INACTIVE">Ngừng dùng</option>
      <option value="invitations">Lời mời {invites.data?.total ?? '–'}</option>
    </SelectField>
  );
}
