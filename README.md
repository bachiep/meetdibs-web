# MeetDibs Web

Giao diện của MeetDibs, nền tảng đặt phòng họp nội bộ. API, database và phần giới thiệu dự án ở repo [meetdibs-api](https://github.com/bachiep/meetdibs-api).

**Trạng thái:** có đăng nhập, chọn và đổi công ty, tài khoản, danh sách người dùng, đổi vai trò, quản lý phòng, thiết bị và nội quy, tìm phòng trống, đặt phòng, trang Hôm nay, Lịch của tôi và chi tiết cuộc họp. Chưa có sửa, hủy cuộc họp và nhận phòng.

React + Vite. Nginx phục vụ trang web và chuyển `/api` sang API, nên trình duyệt chỉ thấy một địa chỉ: cookie đăng nhập hoạt động bình thường, không cần CORS.

## Cấu trúc mã nguồn

```text
src/
  main.tsx          Khởi động
  app/              Đường dẫn, khung trang, menu, chặn theo vai trò
  features/         Mỗi chức năng một thư mục: auth, today, booking, meetings, rooms, equipment,
                    rules, users, upcoming (cuộc họp bị ảnh hưởng)
  shared/           Phần từ hai chức năng trở lên cùng dùng: gọi API, giờ, giao diện sáng tối
    ui/             Thành phần giao diện: nút, ô nhập, bảng, hộp thoại
api/openapi.json    Bản chép mô tả API, dùng để sinh kiểu dữ liệu
test/               Test hàm
e2e/                Test trên trình duyệt thật, cỡ điện thoại và máy tính
docker/             Cấu hình Nginx và kiểm tra nhanh sau khi chạy
```

- Mọi trang trong công ty nằm dưới `/c/<mã công ty>/`, nên hai tab mở được hai công ty. Hàm gọi API của công ty nhận mã công ty ở tham số đầu và gửi kèm header `Company-Id`.
- Mỗi công ty có một `QueryClient` riêng, bỏ đi khi rời công ty (`src/app/in-company.tsx`). Dữ liệu của tài khoản, gồm phiên và danh sách công ty, nằm ở `QueryClient` ngoài cùng.
- Chỉ gọi một chiều: `app` → `features` → `shared`.
- Chức năng muốn dùng chức năng khác thì phải khai báo ở `featureUses` trong `eslint.config.js`, và không được gọi vòng. Không khai báo thì ESLint báo lỗi.

## Cách chạy

### Chạy cả hệ thống

Cần Docker. Chạy `meetdibs-api` trước theo README của repo đó, rồi ở repo này:

```sh
docker compose up -d --build --wait
```

Mở http://localhost:8080.

Tắt thì theo thứ tự ngược lại: `docker compose down` ở repo này trước, rồi ở `meetdibs-api`, vì mạng Docker của API không xóa được khi còn web nối vào.

### Phát triển

Cần Node 24 (từ 24.7).

```sh
npm ci
npm run dev
```

Mở http://localhost:5173. Các yêu cầu `/api` được chuyển sang API ở cổng 3000, nên cần chạy API trước bằng `npm run dev` ở repo `meetdibs-api`.

### Kiểm tra

```sh
npm run lint
npm run typecheck
npm test
npm run build
./docker/smoke-test.sh http://localhost:8080   # khi cả hệ thống đang chạy
```

Test trình duyệt cần cả hệ thống đang chạy và có dữ liệu mẫu (README của `meetdibs-api`). Test có đổi vai trò của tài khoản mẫu rồi trả lại như cũ, nên chỉ chạy trên dữ liệu mẫu:

```sh
npx playwright install chromium   # lần đầu
npm run test:e2e
```

CI cũng chạy test này, với nhánh `develop` của repo `meetdibs-api`, nên phần API phải được merge trước. Riêng bước kiểm tra Nginx dùng `docker/fake-api.mjs` thay cho API.

### Khi API thay đổi

`api/openapi.json` là bản chép từ repo `meetdibs-api`. Chép bản mới vào rồi chạy `npm run api:types` để sinh lại kiểu dữ liệu; chỗ nào dùng sai API sẽ không biên dịch được.

## Đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md).
