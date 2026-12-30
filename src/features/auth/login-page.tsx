import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useRef, useState, type SyntheticEvent } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router';
import { ApiFailure, callApi } from '../../shared/api';
import { safeReturnPath } from '../../shared/return-path';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Logo } from '../../shared/ui/logo';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import styles from './auth.module.css';
import { NightBuilding } from './night-building';
import { MyCompanies, startSession, useAccount } from './session';

export function LoginPage() {
  const client = useQueryClient();
  const [search] = useSearchParams();
  const { hash } = useLocation();
  const { companies } = useAccount();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isShown, setShown] = useState(false);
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
    <main className={styles.login}>
      <div className={styles.night}>
        <NightBuilding />
        <p className={styles.brand}>
          <Logo />
          MeetDibs
        </p>
        <p className={styles.promise}>Phòng nào sáng đèn, phòng đó còn trống.</p>
      </div>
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
        <Field
          label="Mật khẩu"
          type={isShown ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          maxLength={256}
          ref={passwordInput}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={isChecked && !password ? 'Nhập mật khẩu.' : undefined}
          beside={
            <Button
              kind="icon"
              aria-label="Hiện mật khẩu"
              aria-pressed={isShown}
              onClick={() => setShown(!isShown)}
            >
              {isShown ? <EyeOff /> : <Eye />}
            </Button>
          }
        />
        {signIn.error && <SignInError error={signIn.error} />}
        <Button kind="primary" type="submit" sending={signIn.isSending}>
          Đăng nhập
        </Button>
        <p className={styles.muted}>
          Quên mật khẩu hoặc chưa có tài khoản? Liên hệ quản trị viên của bạn.
        </p>
      </form>
    </main>
  );
}

function SignInError({ error }: { error: Error }) {
  const seconds = error instanceof ApiFailure ? error.details.retryAfterSeconds : undefined;
  if (typeof seconds !== 'number') return <Notice kind="error">{error.message}</Notice>;
  return (
    <Notice kind="warning">
      Bạn đã nhập sai nhiều lần. Thử lại sau {Math.ceil(seconds / 60)} phút.
    </Notice>
  );
}
