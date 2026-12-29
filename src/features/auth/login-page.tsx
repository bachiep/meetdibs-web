import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useRef, useState, type SyntheticEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { ApiFailure, callApi } from '../../shared/api';
import { safeReturnPath } from '../../shared/return-path';
import { Button } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Logo } from '../../shared/ui/logo';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { Seats } from '../../shared/ui/seats';
import { useSubmit } from '../../shared/use-submit';
import styles from './auth.module.css';
import { CurrentUser, startSession, useSession } from './session';

/** Rooms on the welcome side: seats, and how many of them are taken. */
const FLOOR = [
  [6, 5],
  [4, 0],
  [10, 8],
  [8, 0],
  [12, 0],
  [8, 6],
  [4, 3],
  [16, 12],
  [6, 0],
  [16, 0],
  [6, 6],
  [10, 4],
] as const;

export function LoginPage() {
  const client = useQueryClient();
  const [search] = useSearchParams();
  const { user } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isShown, setShown] = useState(false);
  const [isChecked, setChecked] = useState(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  const signIn = useSubmit({
    mutationFn: (body: { email: string; password: string }) =>
      callApi('/auth/login', CurrentUser, { method: 'POST', body }),
    meta: { signIn: true },
    onSuccess: (signedIn) => startSession(client, signedIn),
    onError: () => {
      setPassword('');
      setChecked(false);
      passwordInput.current?.focus();
    },
  });

  if (user) return <Navigate to={safeReturnPath(search.get('next'))} replace />;

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!email.trim()) emailInput.current?.focus();
    else if (!password) passwordInput.current?.focus();
    else signIn.submit({ email, password });
  };

  return (
    <main className={styles.login}>
      <div className={styles.welcome}>
        <p className={styles.brand}>
          <Logo />
          MeetDibs
        </p>
        <div className={styles.floor}>
          {FLOOR.map(([capacity, used], i) => (
            <Seats key={i} capacity={capacity} used={used} />
          ))}
        </div>
        <div>
          <p className={styles.promise}>Có phòng, có thiết&nbsp;bị, không ai giành.</p>
          <p>Xem phòng nào còn trống trước khi hẹn mọi người.</p>
        </div>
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
              aria-label="Hiện mật khẩu"
              aria-pressed={isShown}
              onClick={() => setShown(!isShown)}
            >
              {isShown ? <EyeOff /> : <Eye />}
              {isShown ? 'Ẩn' : 'Hiện'}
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
