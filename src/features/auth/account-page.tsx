import { useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { callApi } from '../../shared/api';
import { useMotion } from '../../shared/motion';
import { useTheme } from '../../shared/theme';
import { Avatar } from '../../shared/ui/avatar';
import { Button } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { PageTitle } from '../../shared/ui/page';
import { Tag } from '../../shared/ui/tag';
import { Segmented } from '../../shared/ui/segmented';
import { useSubmit } from '../../shared/use-submit';
import styles from './auth.module.css';
import { roleNames } from './role-names';
import { endSession, useSession } from './session';

export function AccountPage() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { user } = useSession();
  const [theme, setTheme] = useTheme();
  const [motion, setMotion] = useMotion();
  const signOut = useSubmit({
    mutationFn: (path: '/auth/logout' | '/auth/logout-all') =>
      callApi(path, z.void(), { method: 'POST' }),
    onSuccess: async () => {
      // Left on purpose: the next person to sign in should not land on this page.
      await navigate('.', { replace: true, state: { isLeaving: true } });
      endSession(client);
    },
  });
  if (!user) return null;

  return (
    <section className={styles.account}>
      <PageTitle>Tài khoản</PageTitle>
      <div className={styles.person}>
        <Avatar fullName={user.fullName} />
        <dl className={styles.details}>
          <div>
            <dt>Họ tên</dt>
            <dd>{user.fullName}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>Vai trò</dt>
            <dd className={styles.actions}>
              {user.roles.map((role) => (
                <Tag key={role}>{roleNames[role]}</Tag>
              ))}
            </dd>
          </div>
        </dl>
      </div>
      <section className={styles.look}>
        <h2>Giao diện</h2>
        <Segmented
          label="Giao diện"
          options={[
            ['light', 'Sáng'],
            ['dark', 'Tối'],
          ]}
          value={theme}
          onChange={setTheme}
        />
      </section>
      <section className={styles.look}>
        <h2>Hiệu ứng</h2>
        {motion === 'device' ? (
          <p className={styles.muted}>
            Máy của bạn đang đặt giảm chuyển động nên hiệu ứng luôn được tắt bớt.
          </p>
        ) : (
          <Segmented
            label="Hiệu ứng"
            options={[
              ['full', 'Đầy đủ'],
              ['calm', 'Tắt bớt'],
            ]}
            value={motion}
            onChange={setMotion}
          />
        )}
      </section>
      {signOut.error && <Notice kind="error">{signOut.error.message}</Notice>}
      <div className={styles.actions}>
        <Button sending={signOut.isSending} onClick={() => signOut.submit('/auth/logout')}>
          <LogOut />
          Đăng xuất
        </Button>
        <Button sending={signOut.isSending} onClick={() => signOut.submit('/auth/logout-all')}>
          Đăng xuất mọi thiết bị
        </Button>
      </div>
    </section>
  );
}
