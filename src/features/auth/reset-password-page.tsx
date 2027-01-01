import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useLocation } from 'react-router';
import { z } from 'zod';
import { ApiFailure, callApi } from '../../shared/api';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import styles from './auth.module.css';
import { EntranceFrame } from './entrance-frame';
import { isTooShort, newPasswordProblem, PasswordField } from './password-field';
import { endSession } from './session';

/** Opened from an email. Programs that check emails open links too, so only the button does it. */
export function ResetPasswordPage() {
  const account = useQueryClient();
  const token = useLocation().hash.slice(1);
  const [password, setPassword] = useState('');
  const [isChecked, setChecked] = useState(false);
  const [isDone, setDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const save = useSubmit({
    mutationFn: () =>
      callApi('/auth/reset-password', z.void(), { method: 'POST', body: { token, password } }),
    onSuccess: () => {
      setDone(true);
      endSession(account); // this browser may have been signed in too
    },
    onError: () => input.current?.focus(),
  });
  const isDead =
    !token || (save.error instanceof ApiFailure && save.error.code === 'INVALID_STATE');
  const problem = newPasswordProblem(password, save.error, 'password');

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (isTooShort(password)) input.current?.focus();
    else save.submit();
  };

  if (isDone) {
    return (
      <EntranceFrame>
        <div className={styles.form}>
          <PageTitle>Đã đổi mật khẩu</PageTitle>
          <Notice kind="done">Bạn đã được đăng xuất khỏi mọi thiết bị.</Notice>
          <ButtonLink kind="primary" to="/login">
            Đăng nhập
          </ButtonLink>
        </div>
      </EntranceFrame>
    );
  }
  if (isDead) {
    return (
      <EntranceFrame>
        <div className={styles.form}>
          <PageTitle>Liên kết không dùng được</PageTitle>
          <Notice kind="error">Liên kết đã hết hạn, đã được dùng hoặc bị thiếu.</Notice>
          <ButtonLink kind="primary" to="/forgot-password">
            Xin liên kết mới
          </ButtonLink>
        </div>
      </EntranceFrame>
    );
  }
  return (
    <EntranceFrame>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <PageTitle>Đặt mật khẩu mới</PageTitle>
        <PasswordField
          label="Mật khẩu mới"
          name="new-password"
          autoComplete="new-password"
          ref={input}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            save.reset();
          }}
          error={isChecked ? problem : undefined}
        />
        <p className={styles.muted}>Lưu xong, mọi thiết bị đang đăng nhập sẽ bị đăng xuất.</p>
        {save.error && !problem && <Notice kind="error">{save.error.message}</Notice>}
        <Button kind="primary" type="submit" sending={save.isSending}>
          Lưu mật khẩu
        </Button>
      </form>
    </EntranceFrame>
  );
}
