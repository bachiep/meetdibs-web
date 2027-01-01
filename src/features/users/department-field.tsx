import { useQuery } from '@tanstack/react-query';
import { useCompany } from '../../shared/company';
import { SelectField } from '../../shared/ui/field';
import { departmentsKey, listDepartments, type User } from './users-api';

interface DepartmentFieldProps {
  /** Empty for none. */
  value: string;
  /** The department now: it stays in the list even when nobody can choose it any more. */
  before?: User['department'];
  onChange: (id: string) => void;
}

export function DepartmentField({ value, before, onChange }: DepartmentFieldProps) {
  const { company } = useCompany();
  const { data, error } = useQuery({
    queryKey: departmentsKey,
    queryFn: () => listDepartments(company),
  });
  const departments = data?.items ?? [];
  const isGone = before && !departments.some(({ id }) => id === before.id);
  return (
    <SelectField
      label="Phòng ban"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      error={error ? 'Chưa tải được danh sách phòng ban.' : undefined}
    >
      <option value="">Chưa có</option>
      {[...(isGone ? [before] : []), ...departments].map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}
