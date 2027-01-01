import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useCompany } from '../../shared/company';
import { ApiFailure } from '../../shared/api';
import { Button } from '../../shared/ui/button';
import { Choice, Choices } from '../../shared/ui/choice';
import { Dialog } from '../../shared/ui/dialog';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import { roleNames } from '../auth/role-names';
import { Role, profileKey } from '../auth/session';
import { replaceRoles, usersKey, type User } from './users-api';
import styles from './users.module.css';

interface RolesFormProps {
  user: User;
  onSaved: () => void;
  onClose: () => void;
}

export function RolesForm({ user, onSaved, onClose }: RolesFormProps) {
  const client = useQueryClient();
  const { company } = useCompany();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = `Vai trò của ${user.fullName}`;
  const [roles, setRoles] = useState<Role[]>(user.roles);
  const [isEmptyRefused, setEmptyRefused] = useState(false);

  const save = useSubmit({
    mutationFn: (next: Role[]) => replaceRoles(company, user.id, next),
    onSuccess: async () => {
      onSaved();
      dialog.current?.close();
      // The profile too: people may change their own roles.
      await client.invalidateQueries({ queryKey: profileKey });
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
    <Dialog ref={dialog} title={title} onClose={onClose}>
      <form onSubmit={onSubmit}>
        <Choices label={title}>
          {Role.options.map((role) => (
            <Choice
              key={role}
              type="checkbox"
              label={roleNames[role]}
              checked={roles.includes(role)}
              disabled={save.isSending || (user.isOwner && role === 'ADMIN')}
              onChange={() => toggle(role)}
            />
          ))}
        </Choices>
        {user.isOwner && (
          <p className={styles.effect}>Chủ công ty luôn giữ vai trò quản trị viên.</p>
        )}
        {isEmptyRefused && <Notice kind="error">Chọn ít nhất một vai trò.</Notice>}
        {save.error && <Notice kind="error">{save.error.message}</Notice>}
        <div className={styles.actions}>
          <Button kind="primary" type="submit" sending={save.isSending}>
            Lưu
          </Button>
          <Button onClick={() => dialog.current?.close()}>Đóng</Button>
        </div>
      </form>
    </Dialog>
  );
}
