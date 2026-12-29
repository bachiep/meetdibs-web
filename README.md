# Task 1160: Hoàn thiện đăng nhập, phân quyền và khung giao diện

Ảnh chụp ngày 29/12/2026 từ bản đang có trên `develop`, dùng dữ liệu mẫu. Nhánh này chỉ chứa ảnh minh chứng, không có mã nguồn.

## Tiêu chí nghiệm thu

| Tiêu chí | Minh chứng |
|---|---|
| Gọi thẳng API sai vai trò bị từ chối | Ảnh 7; [kiểm thử quyền của mọi API](https://github.com/bachiep/meetdibs-api/blob/2007f63/test/identity/access.test.ts) |
| Luôn còn ít nhất một quản trị viên | Ảnh 6; [kiểm thử, gồm cả hai người gỡ nhau cùng lúc](https://github.com/bachiep/meetdibs-api/blob/2007f63/test/identity/users.test.ts) |
| Kiểm tra tự động đạt trên cả hai repo | [API](https://github.com/bachiep/meetdibs-api/actions/runs/52530104492), [web](https://github.com/bachiep/meetdibs-web/actions/runs/52528981787), web có kiểm thử trình duyệt ở cỡ điện thoại và máy tính |

Pull request: [kiểm thử trình duyệt tự động](https://github.com/bachiep/meetdibs-web/pull/13), [khung và đăng nhập giao diện mới](https://github.com/bachiep/meetdibs-web/pull/14).

## Ảnh

### 1. Đăng nhập
![Trang đăng nhập](1-dang-nhap.png)

### 2. Danh sách người dùng và vai trò
![Danh sách người dùng](2-nguoi-dung.png)

### 3. Đổi vai trò
![Hộp thoại đổi vai trò](3-doi-vai-tro.png)

### 4. Mở trang không đủ quyền thì bị chặn
![Bạn không có quyền xem trang này](4-khong-co-quyen.png)

### 5. Trên điện thoại
<img src="5-dien-thoai.png" alt="Danh sách người dùng trên điện thoại" width="390">

### 6. Gỡ quản trị viên cuối cùng thì bị từ chối
![Phải còn ít nhất một quản trị viên đang hoạt động](6-giu-quan-tri-vien-cuoi.png)

### 7. Người đặt lịch gọi thẳng `/api/v1/users`, API trả lỗi `FORBIDDEN`
![API trả lỗi FORBIDDEN](7-api-tu-choi.png)
