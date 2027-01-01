import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type SyntheticEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { ApiFailure, callApi } from '../../shared/api';
import { companyPath } from '../../shared/company';
import { Button, ButtonLink } from '../../shared/ui/button';
import { Choice } from '../../shared/ui/choice';
import { Field } from '../../shared/ui/field';
import { Notice } from '../../shared/ui/notice';
import { LoadFailed, Loading, PageTitle } from '../../shared/ui/page';
import { useSubmit } from '../../shared/use-submit';
import { AttemptError } from '../auth/attempt-error';
import styles from '../auth/auth.module.css';
import { EntranceFrame } from '../auth/entrance-frame';
import { isTooShort, newPasswordProblem, PasswordField } from '../auth/password-field';
import { PRIVACY_VERSION } from '../auth/privacy-notice';
import { endSession, startSession, useAccount, type Company } from '../auth/session';
import {
  acceptAsNew,
  acceptSignedIn,
  viewInvitation,
  type InvitationView,
} from './invitations-api';

/** Opened from an email. Programs that check emails open links too, so only a button accepts. */
export function AcceptPage() {
  const token = useLocation().hash.slice(1);
  const account = useAccount();
  const invitation = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => viewInvitation(token),
    enabled: token !== '',
    staleTime: Infinity, // gone once accepted: asking again would say that it is dead
  });
  const failed = [invitation, account].find(({ error }) => error !== null);
  const isDead =
    !token || (invitation.error instanceof ApiFailure && invitation.error.code === 'INVALID_STATE');

  return (
    <EntranceFrame>
      {isDead ? (
        <Dead />
      ) : failed?.error ? (
        <LoadFailed error={failed.error} onRetry={() => void failed.refetch()} />
      ) : !invitation.data || account.isPending ? (
        <Loading />
      ) : (
        <Invited token={token} invitation={invitation.data} companies={account.companies} />
      )}
    </EntranceFrame>
  );
}

const Dead = () => (
  <div className={styles.form}>
    <PageTitle>Lời mời không dùng được</PageTitle>
    <Notice kind="error">Lời mời đã hết hạn, đã được nhận hoặc bị thu hồi.</Notice>
    <p className={styles.muted}>Hãy nhờ quản trị viên của công ty gửi lại.</p>
    <ButtonLink to="/login">Đăng nhập</ButtonLink>
  </div>
);

interface InvitedProps {
  token: string;
  invitation: InvitationView;
  /** `null` when nobody is signed in. */
  companies: Company[] | null;
}

function Invited({ token, invitation, companies }: InvitedProps) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const [isEntering, setEntering] = useState(false);

  const enter = async (next: Company[]) => {
    const open = (list: Company[]) => list.filter(({ unavailable }) => !unavailable);
    const before = new Set(open(companies ?? []).map(({ id }) => id));
    const joined = open(next).find(({ id }) => !before.has(id));
    setEntering(true); // being signed in from here on would show another page for a moment
    await startSession(client, next);
    await navigate(joined ? companyPath(joined.id, '/') : '/', { replace: true });
  };

  if (isEntering) return <Loading />;
  if (!invitation.hasAccount) {
    return companies ? (
      <OtherAccount email={invitation.email} />
    ) : (
      <NewPerson token={token} invitation={invitation} onDone={enter} />
    );
  }
  return companies ? (
    <Member token={token} invitation={invitation} onDone={enter} />
  ) : (
    <div className={styles.form}>
      <PageTitle>{`Vào ${invitation.company}`}</PageTitle>
      <p>Email được mời đã có tài khoản MeetDibs. Đăng nhập để nhận lời mời.</p>
      <ButtonLink kind="primary" to={`/login?next=%2Finvitation#${token}`}>
        Đăng nhập
      </ButtonLink>
    </div>
  );
}

/** Somebody else is signed in here. */
function OtherAccount({ email }: { email: string | null }) {
  const client = useQueryClient();
  const signOut = useSubmit({
    mutationFn: () => callApi('/auth/logout', z.void(), { method: 'POST' }),
    onSuccess: () => endSession(client),
  });
  return (
    <div className={styles.form}>
      <PageTitle>Lời mời dành cho người khác</PageTitle>
      <p className={styles.long}>
        {email ? `Lời mời này gửi tới ${email}.` : 'Lời mời này gửi tới một email khác.'} Trình
        duyệt đang đăng nhập bằng tài khoản khác.
      </p>
      {signOut.error && <Notice kind="error">{signOut.error.message}</Notice>}
      <Button kind="primary" sending={signOut.isSending} onClick={() => signOut.submit()}>
        Đăng xuất để nhận
      </Button>
      <ButtonLink to="/">Để sau</ButtonLink>
    </div>
  );
}

interface AcceptProps {
  token: string;
  invitation: InvitationView;
  onDone: (companies: Company[]) => Promise<void>;
}

const NO_CONSENT = 'Bạn cần đồng ý để dùng MeetDibs.';

function Member({ token, invitation: { company, mustConsent }, onDone }: AcceptProps) {
  const [hasAgreed, setAgreed] = useState(false);
  const [isChecked, setChecked] = useState(false);
  const accept = useSubmit({
    mutationFn: () =>
      acceptSignedIn({ token, ...(hasAgreed && { privacyVersion: PRIVACY_VERSION }) }),
    onSuccess: ({ items }) => onDone(items),
  });
  if (accept.error instanceof ApiFailure && accept.error.code === 'FORBIDDEN') {
    return <OtherAccount email={null} />;
  }
  const needsConsent = mustConsent && !hasAgreed;
  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!needsConsent) accept.submit();
  };
  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <PageTitle>{`Vào ${company}`}</PageTitle>
      <p>Bạn vào bằng tài khoản đang đăng nhập, mật khẩu giữ nguyên.</p>
      {mustConsent && <Consent hasAgreed={hasAgreed} onChange={setAgreed} />}
      {isChecked && needsConsent && <Notice kind="error">{NO_CONSENT}</Notice>}
      {accept.error && <Notice kind="error">{accept.error.message}</Notice>}
      <Button kind="primary" type="submit" sending={accept.isSending}>
        Nhận lời mời
      </Button>
      <ButtonLink to="/">Để sau</ButtonLink>
    </form>
  );
}

function NewPerson({ token, invitation: { company, email }, onDone }: AcceptProps) {
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [hasAgreed, setAgreed] = useState(false);
  const [isChecked, setChecked] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const join = useSubmit({
    mutationFn: () => acceptAsNew({ token, fullName, password, privacyVersion: PRIVACY_VERSION }),
    onSuccess: ({ items }) => onDone(items),
    onError: () => passwordInput.current?.focus(),
  });
  const passwordProblem = newPasswordProblem(password, join.error, 'password');

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    setChecked(true);
    if (!fullName.trim()) nameInput.current?.focus();
    else if (isTooShort(password)) passwordInput.current?.focus();
    else if (hasAgreed) join.submit();
  };

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <PageTitle>{`Vào ${company}`}</PageTitle>
      <Field label="Email" type="email" autoComplete="username" value={email ?? ''} readOnly />
      <Field
        label="Họ tên"
        name="name"
        autoComplete="name"
        maxLength={200}
        ref={nameInput}
        value={fullName}
        onChange={(event) => setFullName(event.target.value)}
        error={isChecked && !fullName.trim() ? 'Nhập họ tên.' : undefined}
      />
      <PasswordField
        label="Mật khẩu"
        name="new-password"
        autoComplete="new-password"
        ref={passwordInput}
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          join.reset();
        }}
        error={isChecked ? passwordProblem : undefined}
      />
      <Consent hasAgreed={hasAgreed} onChange={setAgreed} />
      {isChecked && !hasAgreed && <Notice kind="error">{NO_CONSENT}</Notice>}
      {join.error && !passwordProblem && (
        <AttemptError error={join.error} tooMany="Có quá nhiều yêu cầu từ mạng này." />
      )}
      <Button kind="primary" type="submit" sending={join.isSending}>
        Tạo tài khoản
      </Button>
    </form>
  );
}

interface ConsentProps {
  hasAgreed: boolean;
  onChange: (hasAgreed: boolean) => void;
}

/** Never ticked beforehand: agreeing has to be something people do. */
const Consent = ({ hasAgreed, onChange }: ConsentProps) => (
  <div className={styles.consent}>
    <p className={styles.muted}>
      MeetDibs lưu họ tên, email, lịch họp, câu trả lời mời họp và giờ check-in của bạn để đặt phòng
      cho công ty. Quản trị viên công ty xem được các thông tin này.
    </p>
    <a href="/privacy" target="_blank" rel="noopener">
      Đọc thông báo dữ liệu cá nhân
    </a>
    <Choice
      type="checkbox"
      label="Tôi đã đọc và đồng ý"
      checked={hasAgreed}
      onChange={(event) => onChange(event.target.checked)}
    />
  </div>
);
