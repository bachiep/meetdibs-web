import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import { ApiFailure } from '../../shared/api';
import { Button } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import { roleNames } from '../auth/role-names';
import { Role, sessionKey } from '../auth/session';
import { replaceRoles, usersKey, type User } from './users-api';
import styles from './users.module.css';

interface RolesFormProps {
  user: User;
  onSaved: () => void;
  onClose: () => void;
}

export function RolesForm({ user, onSaved, onClose }: RolesFormProps) {
  const client = useQueryClient();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [roles, setRoles] = useState<Role[]>(user.roles);
  const [isEmptyRefused, setEmptyRefused] = useState(false);

  // The browser's own dialog keeps focus inside, closes on Esc and gives focus back.
  // No close() on cleanup: in development React runs effects twice, which would close it at once.
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const save = useSubmit({
    mutationFn: (next: Role[]) => replaceRoles(user.id, next),
    onSuccess: async () => {
      onSaved();
      dialog.current?.close();
      // The session too: people may change their own roles.
      await client.invalidateQueries({ queryKey: sessionKey });
      await client.invalidateQueries({ queryKey: usersKey });
    },
    onError: (error) => {
      // Refused by a rule: show what is still in force. After a lost connection, keep the choice.
      if (error instanceof ApiFailure && error.code === 'INVALID_STATE') setRoles(user.roles);
    },
  });

  const toggle = (role: Role) => {
    save.reset();
    setEmptyRefused(false);
    setRoles(roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role]);
  };

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (roles.length === 0) setEmptyRefused(true);
    else save.submit(roles);
  };

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <h2 id={titleId}>Vai trò của {user.fullName}</h2>
        <fieldset aria-labelledby={titleId}>
          {Role.options.map((role) => (
            <label key={role} className={styles.choice}>
              <input
                type="checkbox"
                checked={roles.includes(role)}
                disabled={save.isSending}
                onChange={() => toggle(role)}
              />
              {roleNames[role]}
            </label>
          ))}
        </fieldset>
        {isEmptyRefused && <Notice kind="error">Chọn ít nhất một vai trò.</Notice>}
        {save.error && <Notice kind="error">{save.error.message}</Notice>}
        <div className={styles.actions}>
          <Button kind="primary" type="submit" sending={save.isSending}>
            Lưu
          </Button>
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </dialog>
  );
}
