import { Pencil } from 'lucide-react';
import { useState } from 'react';
import { useCompany } from '../../shared/company';
import { useMotion } from '../../shared/motion';
import { useTheme } from '../../shared/theme';
import { Avatar } from '../../shared/ui/avatar';
import { PageHead } from '../../shared/ui/page';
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
    <section className={styles.account} data-board>
      <PageHead title="Tài khoản" note="Thông tin của bạn và cách MeetDibs hiển thị" />
      <div className={styles.columns}>
        <section className={styles.person} aria-label="Hồ sơ">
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
          <Button onClick={() => setNaming(true)}>
            <Pencil />
            Đổi họ tên
          </Button>
        </section>
        {isNaming && <ChangeName fullName={user.fullName} onClose={() => setNaming(false)} />}
        <div className={styles.settings}>
          <section className={styles.card}>
            <h2>Hiển thị</h2>
            <div className={styles.look}>
              <div>
                <h3>Giao diện</h3>
                <p className={styles.muted}>Áp dụng trên máy này</p>
              </div>
              <Segmented
                label="Giao diện"
                options={[
                  ['light', 'Sáng'],
                  ['dark', 'Tối'],
                ]}
                value={theme}
                onChange={setTheme}
              />
            </div>
            <div className={styles.look}>
              <div>
                <h3>Hiệu ứng</h3>
                {motion !== 'device' && <p className={styles.muted}>Tắt bớt nếu thấy rối mắt</p>}
              </div>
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
            </div>
          </section>
          <section className={styles.card}>
            <h2>Công ty của tôi</h2>
            <CompanyList
              companies={companies ?? []}
              here={company}
              mark={<Tag kind="good">Đang mở</Tag>}
              isBare
            />
          </section>
          <section className={styles.card}>
            <h2>Bảo mật</h2>
            <ChangePassword />
            <div className={styles.look}>
              <div>
                <h3>Đăng xuất</h3>
                <p className={styles.muted}>Máy này hoặc mọi thiết bị</p>
              </div>
              <SignOutButtons everywhere />
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
