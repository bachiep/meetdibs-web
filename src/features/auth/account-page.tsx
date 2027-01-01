import { useState } from 'react';
import { useCompany } from '../../shared/company';
import { useMotion } from '../../shared/motion';
import { useTheme } from '../../shared/theme';
import { Avatar } from '../../shared/ui/avatar';
import { PageTitle } from '../../shared/ui/page';
import { Button } from '../../shared/ui/button';
import { Tag } from '../../shared/ui/tag';
import { Segmented } from '../../shared/ui/segmented';
import styles from './auth.module.css';
import { ChangeName } from './change-name';
import { ChangePassword } from './change-password';
import { CompanyList } from './company-list';
import { roleNames } from './role-names';
import { useAccount, useSession } from './session';
import { SignOutButtons } from './sign-out-buttons';

export function AccountPage() {
  const { user } = useSession();
  const { companies } = useAccount();
  const { company } = useCompany();
  const [theme, setTheme] = useTheme();
  const [motion, setMotion] = useMotion();
  const [isNaming, setNaming] = useState(false);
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
            <dd className={styles.change}>
              <Button onClick={() => setNaming(true)}>Đổi họ tên</Button>
            </dd>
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
      {isNaming && <ChangeName fullName={user.fullName} onClose={() => setNaming(false)} />}
      <section className={styles.companies}>
        <h2>Công ty của tôi</h2>
        <CompanyList companies={companies ?? []} here={company} mark={<span>Đang mở</span>} />
      </section>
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
      <ChangePassword />
      <SignOutButtons everywhere />
    </section>
  );
}
