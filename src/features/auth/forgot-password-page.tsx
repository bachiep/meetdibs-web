import { useRef, useState, type SyntheticEvent } from 'react';
import { z } from 'zod';
import { callApi } from '../../shared/api';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { AttemptError } from './attempt-error';
import styles from './auth.module.css';
import { EntranceFrame } from './entrance-frame';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isChecked, setChecked] = useState(false);
  const [isAsked, setAsked] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ask = useSubmit({
    mutationFn: () =>
      callApi('/auth/forgot-password', z.void(), { method: 'POST', body: { email } }),
    onSuccess: () => setAsked(true),
  });

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!email.trim()) input.current?.focus();
    else ask.submit();
  };

  return (
    <EntranceFrame>
      <form className={styles.form} onSubmit={onSubmit} noValidate>
        <PageTitle>Quên mật khẩu</PageTitle>
        {isAsked ? (
          <>
            <Notice kind="done">
              Nếu {email.trim()} có tài khoản, liên kết đặt lại mật khẩu sẽ tới trong vài phút.
            </Notice>
            <p className={styles.muted}>
              Không thấy thư? Xem mục thư rác, hoặc hỏi quản trị viên của bạn.
            </p>
          </>
        ) : (
          <>
            <p className={styles.muted}>Nhập email bạn dùng để đăng nhập.</p>
            <Field
              label="Email"
              type="email"
              name="email"
              autoComplete="username"
              maxLength={254}
              ref={input}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={isChecked && !email.trim() ? 'Nhập email.' : undefined}
            />
            {ask.error && (
              <AttemptError error={ask.error} tooMany="Có quá nhiều yêu cầu từ mạng này." />
            )}
            <Button kind="primary" type="submit" sending={ask.isSending}>
              Gửi liên kết
            </Button>
          </>
        )}
        <ButtonLink to="/login">Về trang đăng nhập</ButtonLink>
      </form>
    </EntranceFrame>
  );
}
