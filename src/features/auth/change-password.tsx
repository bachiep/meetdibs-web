import { KeyRound } from 'lucide-react';
import { useRef, useState, type SyntheticEvent } from 'react';
import { z } from 'zod';
import { callApi } from '../../shared/api';
import { hasProblem } from '../../shared/field-problem';
import { Button } from '../../shared/ui/button';
import { Dialog } from '../../shared/ui/dialog';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import { AttemptError } from './attempt-error';
import styles from './auth.module.css';
import { isTooShort, newPasswordProblem, PasswordField } from './password-field';

export function ChangePassword() {
  const [isOpen, setOpen] = useState(false);
  const [isSaved, setSaved] = useState(false);
  return (
    <section className={styles.look}>
      <div>
        <h3>Mật khẩu</h3>
        <p className={styles.muted}>Đổi xong, các máy khác phải đăng nhập lại</p>
      </div>
      {isSaved && <Notice kind="done">Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.</Notice>}
      <Button
        onClick={() => {
          setSaved(false);
          setOpen(true);
        }}
      >
        <KeyRound />
        Đổi mật khẩu
      </Button>
      {isOpen && (
        <ChangePasswordDialog onSaved={() => setSaved(true)} onClose={() => setOpen(false)} />
      )}
    </section>
  );
}

function ChangePasswordDialog({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const currentInput = useRef<HTMLInputElement>(null);
  const nextInput = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [isChecked, setChecked] = useState(false);
  const save = useSubmit({
    mutationFn: () =>
      callApi('/me/change-password', z.void(), {
        method: 'POST',
        body: { currentPassword: current, newPassword: next },
      }),
    onSuccess: () => {
      onSaved();
      dialog.current?.close();
    },
    onError: (error) =>
      (hasProblem(error, 'newPassword', 'common') ? nextInput : currentInput).current?.focus(),
  });
  const isWrong = hasProblem(save.error, 'currentPassword', 'wrong');
  const currentProblem = !current
    ? 'Nhập mật khẩu hiện tại.'
    : isWrong
      ? 'Mật khẩu hiện tại không đúng.'
      : undefined;
  const nextProblem = newPasswordProblem(next, save.error, 'newPassword');

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!current) currentInput.current?.focus();
    else if (isTooShort(next)) nextInput.current?.focus();
    else save.submit();
  };

  return (
    <Dialog ref={dialog} title="Đổi mật khẩu" onClose={onClose}>
      <form className={styles.passwords} onSubmit={onSubmit} noValidate>
        <PasswordField
          label="Mật khẩu hiện tại"
          name="password"
          autoComplete="current-password"
          ref={currentInput}
          value={current}
          onChange={(event) => {
            setCurrent(event.target.value);
            save.reset();
          }}
          error={isChecked ? currentProblem : undefined}
        />
        <PasswordField
          label="Mật khẩu mới"
          name="new-password"
          autoComplete="new-password"
          ref={nextInput}
          value={next}
          onChange={(event) => {
            setNext(event.target.value);
            save.reset();
          }}
          error={isChecked ? nextProblem : undefined}
        />
        {save.error && !currentProblem && !nextProblem && (
          <AttemptError error={save.error} tooMany="Bạn đã nhập sai nhiều lần." />
        )}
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
