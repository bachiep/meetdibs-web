import { useCompany } from '../shared/company';
import { ButtonLink } from '../shared/ui/button';
import { PageState, PageTitle } from '../shared/ui/page';

export function NoAccess() {
  const { inCompany } = useCompany();
  return (
    <PageState picture="closed">
      <PageTitle>Bạn không có quyền xem trang này</PageTitle>
      <p>Cần quyền thì liên hệ quản trị viên của bạn.</p>
      <ButtonLink to={inCompany('/')}>Về trang đầu</ButtonLink>
    </PageState>
  );
}

export function NotFound() {
  const { inCompany } = useCompany();
  return (
    <PageState picture="lost">
      <PageTitle>Không tìm thấy trang</PageTitle>
      <p>Đường dẫn sai hoặc trang đã được chuyển đi.</p>
      <ButtonLink to={inCompany('/')}>Về trang đầu</ButtonLink>
    </PageState>
  );
}

export function Broken() {
  return (
    <PageState picture="offline">
      <PageTitle>Trang gặp lỗi</PageTitle>
      <p>Tải lại trang để thử tiếp.</p>
      <a href="/">Về trang đầu</a>
    </PageState>
  );
}
