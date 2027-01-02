import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { Choice, Choices } from '../../shared/ui/choice';
import { LongField } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import { roleNames } from '../auth/role-names';
import { Role } from '../auth/session';
import { DepartmentField } from '../users/department-field';
import { emailLines } from './email-lines';
import { invitationsKey, invite, MOST_AT_ONCE, type InviteResult } from './invitations-api';
import styles from './invitations.module.css';

const reasons: Record<Exclude<InviteResult['result'], 'INVITED'>, string> = {
  INVALID_EMAIL: 'không phải địa chỉ email',
  ALREADY_MEMBER: 'đã là nhân viên',
  ALREADY_INVITED: 'đang có lời mời còn hạn',
  RATE_LIMITED: 'đã mời 3 lần trong một giờ, vui lòng thử lại sau',
  QUOTA_REACHED: 'công ty đã hết chỗ',
};

export function InviteForm() {
  const client = useQueryClient();
  const { company } = useCompany();
  const input = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [roles, setRoles] = useState<Role[]>(['ORGANIZER']);
  const [departmentId, setDepartmentId] = useState('');
  const [isChecked, setChecked] = useState(false);
  const [results, setResults] = useState<InviteResult[] | null>(null);
  const emails = emailLines(text);

  const send = useSubmit({
    mutationFn: () => invite(company, { emails, roles, departmentId: departmentId || null }),
    onSuccess: ({ items }) => {
      setResults(items);
      setChecked(false);
      // What did not go out stays, to be put right.
      setText(
        items
          .filter(({ result }) => result !== 'INVITED')
          .map(({ email }) => email)
          .join('\n'),
      );
      return client.invalidateQueries({ queryKey: invitationsKey });
    },
  });

  const emailProblem =
    emails.length === 0
      ? 'Nhập ít nhất một email.'
      : emails.length > MOST_AT_ONCE
        ? `Mỗi lần mời tối đa ${MOST_AT_ONCE} người. Đang có ${emails.length}.`
        : undefined;

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    setResults(null);
    if (emailProblem) input.current?.focus();
    else if (roles.length > 0) send.submit();
  };

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <LongField
        label="Email người được mời, mỗi dòng một người"
        rows={4}
        inputMode="email"
        autoCapitalize="none"
        spellCheck={false}
        ref={input}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          send.reset();
        }}
        error={isChecked ? emailProblem : undefined}
      />
      <div className={styles.roles}>
        <p>Vai trò</p>
        <Choices label="Vai trò">
          {Role.options.map((role) => (
            <Choice
              key={role}
              type="checkbox"
              label={roleNames[role]}
              checked={roles.includes(role)}
              onChange={() =>
                setRoles(
                  roles.includes(role) ? roles.filter((one) => one !== role) : [...roles, role],
                )
              }
            />
          ))}
        </Choices>
      </div>
      {isChecked && roles.length === 0 && <Notice kind="error">Chọn ít nhất một vai trò.</Notice>}
      <DepartmentField value={departmentId} onChange={setDepartmentId} />
      {results && <Results results={results} />}
      {send.error && <Notice kind="error">{send.error.message}</Notice>}
      <div className={styles.actions}>
        <Button kind="primary" type="submit" sending={send.isSending}>
          {emails.length > 1 ? `Mời ${emails.length} người` : 'Gửi lời mời'}
        </Button>
      </div>
    </form>
  );
}

function Results({ results }: { results: InviteResult[] }) {
  const sent = results.filter(({ result }) => result === 'INVITED').length;
  const refused = results.flatMap(({ email, result }) =>
    result === 'INVITED' ? [] : [{ email, reason: reasons[result] }],
  );
  return (
    <>
      {sent > 0 && <Notice kind="done">Đã mời {sent} người.</Notice>}
      {refused.length > 0 && (
        <>
          <Notice kind="error">{refused.length} dòng chưa mời được, còn giữ ở ô trên.</Notice>
          <ul className={styles.refused} aria-label="Chưa mời được">
            {refused.map(({ email, reason }) => (
              <li key={email}>
                <b>{email}</b>: {reason}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
