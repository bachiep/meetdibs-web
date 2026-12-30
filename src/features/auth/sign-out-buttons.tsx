import { LogOut } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { callApi } from '../../shared/api';
import { Button } from '../../shared/ui/button';
import { Notice } from '../../shared/ui/notice';
import { useSubmit } from '../../shared/use-submit';
import styles from './auth.module.css';
import { endSession, useAccountClient } from './session';

export function SignOutButtons({ everywhere = false }: { everywhere?: boolean }) {
  const account = useAccountClient();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const signOut = useSubmit({
    mutationFn: (path: '/auth/logout' | '/auth/logout-all') =>
      callApi(path, z.void(), { method: 'POST' }),
    onSuccess: async () => {
      // Left on purpose: the next person to sign in should not land on this page.
      await navigate(pathname, { replace: true, state: { isLeaving: true } });
      endSession(account);
    },
  });
  return (
    <>
      {signOut.error && <Notice kind="error">{signOut.error.message}</Notice>}
      <div className={styles.actions}>
        <Button sending={signOut.isSending} onClick={() => signOut.submit('/auth/logout')}>
          <LogOut />
          Đăng xuất
        </Button>
        {everywhere && (
          <Button sending={signOut.isSending} onClick={() => signOut.submit('/auth/logout-all')}>
            Đăng xuất mọi thiết bị
          </Button>
        )}
      </div>
    </>
  );
}
