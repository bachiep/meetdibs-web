# MeetDibs Web

Giao diện của MeetDibs, nền tảng đặt phòng họp nội bộ. API, database và phần giới thiệu dự án ở repo [meetdibs-api](https://github.com/bachiep/meetdibs-api).

**Trạng thái:** mới có khung, chưa có màn hình nào.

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

### Kiểm tra

```sh
npm run lint
npm run typecheck
npm run build
./docker/smoke-test.sh http://localhost:8080   # khi cả hệ thống đang chạy
```

CI không cần tới repo API: `docker/fake-api.mjs` đứng thay để kiểm tra Nginx.

### Khi API thay đổi

`api/openapi.json` là bản chép từ repo `meetdibs-api`. Chép bản mới vào rồi chạy `npm run api:types` để sinh lại kiểu dữ liệu; chỗ nào dùng sai API sẽ không biên dịch được.

## Đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md).
