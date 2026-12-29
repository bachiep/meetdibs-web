# MeetDibs Web

Giao diện của MeetDibs, nền tảng đặt phòng họp nội bộ. API, database và phần giới thiệu dự án ở repo [meetdibs-api](https://github.com/bachiep/meetdibs-api).

**Trạng thái:** có đăng nhập, tài khoản, danh sách người dùng, đổi vai trò, quản lý phòng và thiết bị, tìm phòng trống. Chưa có đặt phòng.

React + Vite. Nginx phục vụ trang web và chuyển `/api` sang API, nên trình duyệt chỉ thấy một địa chỉ: cookie đăng nhập hoạt động bình thường, không cần CORS.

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
