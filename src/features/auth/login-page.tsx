import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { callApi } from '../../shared/api';
import { safeReturnPath } from '../../shared/return-path';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { PageTitle } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { AttemptError } from './attempt-error';
import styles from './auth.module.css';
import { EntranceFrame } from './entrance-frame';
import { PasswordField } from './password-field';
import { MyCompanies, startSession, useAccount } from './session';

export function LoginPage() {
  const client = useQueryClient();
  const [search] = useSearchParams();
  const { hash } = useLocation();
  const { companies } = useAccount();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isChecked, setChecked] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  const signIn = useSubmit({
    mutationFn: (body: { email: string; password: string }) =>
      callApi('/auth/login', MyCompanies, { method: 'POST', body }),
    meta: { signIn: true },
    onSuccess: ({ items }) => startSession(client, items),
    onError: () => {
      setPassword('');
      setChecked(false);
      passwordInput.current?.focus();
    },
  });

  if (companies) return <Navigate to={safeReturnPath((search.get('next') ?? '') + hash)} replace />;

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!email.trim()) emailInput.current?.focus();
    else if (!password) passwordInput.current?.focus();
    else signIn.submit({ email, password });
  };

  return (
    <EntranceFrame>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <PageTitle>Đăng nhập</PageTitle>
        <Field
          label="Email"
          type="email"
          name="email"
          autoComplete="username"
          maxLength={254}
          ref={emailInput}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={isChecked && !email.trim() ? 'Nhập email.' : undefined}
        />
        <PasswordField
          label="Mật khẩu"
          name="password"
          autoComplete="current-password"
          ref={passwordInput}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={isChecked && !password ? 'Nhập mật khẩu.' : undefined}
        />
        {signIn.error && <AttemptError error={signIn.error} tooMany="Bạn đã nhập sai nhiều lần." />}
        <Button kind="primary" type="submit" sending={signIn.isSending}>
          Đăng nhập
        </Button>
        <ButtonLink to="/forgot-password">Quên mật khẩu</ButtonLink>
        <p className={styles.muted}>Chưa có tài khoản? Liên hệ quản trị viên của bạn.</p>
      </form>
    </EntranceFrame>
  );
}
