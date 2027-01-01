import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useCompany } from '../../shared/company';
import { Avatar } from '../../shared/ui/avatar';
import { SearchField, useSearchText } from '../../shared/ui/search-field';
import { findPeople, type Person } from './booking-api';
import styles from './guest-picker.module.css';

const SHORTEST = 2;

interface GuestPickerProps {
  chosen: Person[];
  onChange: (chosen: Person[]) => void;
  /** Who cannot be chosen: the organizer, and who is invited already. */
  without: string[];
}

/** Finds colleagues by name or email. */
export function GuestPicker({ chosen, onChange, without }: GuestPickerProps) {
  const { company } = useCompany();
  const [q, setQ] = useState('');
  const text = useSearchText(q, () => setQ(text.read()));
  const isLongEnough = q.length >= SHORTEST;
  const people = useQuery({
    queryKey: ['people', q],
    queryFn: () => findPeople(company, q),
    enabled: isLongEnough,
    placeholderData: keepPreviousData,
  });
  const taken = new Set([...without, ...chosen.map(({ id }) => id)]);
  const found = (isLongEnough && people.data?.items) || [];
  const free = found.filter(({ id }) => !taken.has(id));

  return (
    <div className={styles.picker}>
      {chosen.length > 0 && (
        <ul className={styles.chosen} aria-label="Người sẽ mời">
          {chosen.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                aria-label={`Bỏ ${person.fullName}`}
                onClick={() => onChange(chosen.filter(({ id }) => id !== person.id))}
              >
                {person.fullName}
                <X />
              </button>
            </li>
          ))}
        </ul>
      )}
      <SearchField
        label="Mời đồng nghiệp"
        placeholder="Tên hoặc email"
        {...text.input}
        onKeyDown={(event) => {
          // It stands inside a form, which is not ready to be sent yet.
          if (event.key !== 'Enter') return;
          event.preventDefault();
          setQ(text.read());
        }}
      />
      {free.length > 0 && (
        <ul className={styles.found} aria-label="Người tìm thấy">
          {free.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                aria-label={`Mời ${person.fullName}, ${person.email}`}
                onClick={() => onChange([...chosen, person])}
              >
                <Avatar fullName={person.fullName} />
                <span>
                  <b>{person.fullName}</b>
                  <small>{[person.department, person.email].filter(Boolean).join(', ')}</small>
                </span>
                <Plus />
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className={styles.quiet}>
        {!isLongEnough
          ? q && 'Gõ ít nhất 2 chữ.'
          : people.error
            ? 'Chưa tìm được. Kiểm tra mạng rồi gõ lại.'
            : people.data &&
              free.length === 0 &&
              (found.length > 0 ? 'Những người khớp đều đã được mời.' : 'Không tìm thấy ai khớp.')}
      </p>
    </div>
  );
}
