import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { callApi } from '../../shared/api';
import { useCompany } from '../../shared/company';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import styles from './auth.module.css';
import { CurrentUser, profileKey } from './session';

interface ChangeNameProps {
  fullName: string;
  onClose: () => void;
}

/** The name is kept by each company, so only the one that is open sees the new one. */
export function ChangeName({ fullName, onClose }: ChangeNameProps) {
  const client = useQueryClient();
  const { company } = useCompany();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(fullName);
  const [isChecked, setChecked] = useState(false);
  const save = useSubmit({
    mutationFn: () =>
      callApi('/auth/me', CurrentUser, { company, method: 'PATCH', body: { fullName: name } }),
    onSuccess: async (user) => {
      client.setQueryData(profileKey, user);
      dialog.current?.close();
      await client.invalidateQueries(); // the name stands in lists and meetings too
    },
  });

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (name.trim()) save.submit();
    else input.current?.focus();
  };

  return (
    <Dialog ref={dialog} title="Đổi họ tên" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate>
        <Field
          label="Họ tên"
          name="name"
          autoComplete="name"
          maxLength={200}
          ref={input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={isChecked && !name.trim() ? 'Nhập họ tên.' : undefined}
        />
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
