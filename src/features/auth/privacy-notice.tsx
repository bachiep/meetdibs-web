import { Link } from 'react-router';
import { Logo } from '../../shared/ui/logo';
import { PageTitle } from '../../shared/ui/page';
import styles from './privacy.module.css';

/** The API keeps which text somebody agreed to, so a changed text needs a new version there too. */
export const PRIVACY_VERSION = '2027-01-01';

export const PrivacyPage = () => (
  <main className={styles.page}>
    <p className={styles.brand}>
      <Logo />
      <Link to="/">MeetDibs</Link>
    </p>
    <PageTitle>Thông báo dữ liệu cá nhân</PageTitle>
    <p className={styles.muted}>Phiên bản 01/01/2027</p>

    <h2>MeetDibs lưu gì về bạn</h2>
    <ul>
      <li>Họ tên, email công ty, phòng ban, vai trò.</li>
      <li>Cuộc họp bạn tổ chức hoặc được mời, và câu trả lời của bạn.</li>
      <li>Giờ bạn check-in và trả phòng.</li>
      <li>Giờ đăng nhập và nhật ký các thao tác quan trọng, như đổi vai trò hay hủy cuộc họp.</li>
      <li>Mật khẩu ở dạng đã băm, không ai đọc lại được.</li>
    </ul>
    <p>MeetDibs không lưu vị trí, số điện thoại, ngày sinh hay ảnh của bạn.</p>

    <h2>Dùng để làm gì</h2>
    <p>
      Để đặt phòng họp, mời người dự, nhắc lịch và giữ an toàn cho tài khoản. Không dùng để quảng
      cáo và không bán cho ai.
    </p>

    <h2>Ai xem được</h2>
    <ul>
      <li>Người cùng công ty thấy tên bạn trong cuộc họp mà họ xem được.</li>
      <li>
        Người đặt lịch tìm được tên, email, phòng ban của bạn để mời họp, và thấy bạn có bận vào giờ
        họp hay không, không thấy bạn bận việc gì.
      </li>
      <li>Quản trị viên của công ty quản lý tài khoản và các cuộc họp.</li>
      <li>Người vận hành MeetDibs có thể đọc dữ liệu khi bảo trì hệ thống.</li>
      <li>Dịch vụ gửi thư nhận email của bạn và nội dung thư để chuyển thư tới bạn.</li>
    </ul>

    <h2>Giữ bao lâu</h2>
    <p>
      Trong lúc bạn còn dùng MeetDibs ở công ty. Khi bạn nghỉ, quản trị viên ngừng dùng tài khoản
      của bạn. Bản sao lưu cũ còn giữ dữ liệu cho tới khi hết hạn lưu.
    </p>

    <h2>Quyền của bạn</h2>
    <p>
      Bạn tự xem được lịch của mình và tự sửa họ tên ở trang Tài khoản. Muốn sửa thông tin khác, xóa
      dữ liệu hoặc rút lại sự đồng ý, hãy báo quản trị viên của công ty. Khi bạn rút lại sự đồng ý,
      tài khoản sẽ ngừng dùng.
    </p>
  </main>
);
