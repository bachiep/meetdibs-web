import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import { profileKey } from '../auth/session';
import { DepartmentField } from './department-field';
import { changePerson, usersKey, type User } from './users-api';
import styles from './users.module.css';

interface PersonDialogProps {
  user: User;
  onSaved: (user: User) => void;
  onClose: () => void;
}

export function PersonDialog({ user, onSaved, onClose }: PersonDialogProps) {
  const client = useQueryClient();
  const { company } = useCompany();
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [fullName, setFullName] = useState(user.fullName);
  const [departmentId, setDepartmentId] = useState(user.department?.id ?? '');
  const [isChecked, setChecked] = useState(false);
  const save = useSubmit({
    mutationFn: () =>
      changePerson(company, user.id, {
        fullName,
        // Left out unless changed: one that is no longer used cannot be chosen again.
        ...(departmentId !== (user.department?.id ?? '') && { departmentId: departmentId || null }),
      }),
    onSuccess: (saved) => {
      onSaved(saved);
      dialog.current?.close();
      void client.invalidateQueries({ queryKey: usersKey });
      void client.invalidateQueries({ queryKey: profileKey }); // it may be their own name
    },
  });

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (fullName.trim()) save.submit();
    else nameInput.current?.focus();
  };

  return (
    <Dialog ref={dialog} title={`Sửa ${user.fullName}`} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <Field
          label="Họ tên"
          autoComplete="off"
          maxLength={200}
          ref={nameInput}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          error={isChecked && !fullName.trim() ? 'Nhập họ tên.' : undefined}
        />
        <Field label="Email (không sửa được)" value={user.email} readOnly />
        <DepartmentField value={departmentId} before={user.department} onChange={setDepartmentId} />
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
