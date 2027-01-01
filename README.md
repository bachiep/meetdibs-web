# Task 1162: Phòng, thiết bị và tìm phòng

Ảnh chụp ngày 31/12/2026 từ bản đang có trên `develop`, dùng dữ liệu mẫu. Nhánh này chỉ chứa ảnh minh chứng, không có mã nguồn.

## Tiêu chí nghiệm thu

| Tiêu chí | Minh chứng |
|---|---|
| Phòng còn lịch thì không ngừng dùng được | Ảnh 3; [kiểm thử API, gồm cả lúc vừa đặt vừa ngừng dùng](https://github.com/bachiep/meetdibs-api/blob/15e1ea4/test/booking/resource-status.test.ts); [kiểm thử trên trình duyệt](https://github.com/bachiep/meetdibs-web/blob/a46274c/e2e/status.spec.ts) |
| Không có phòng thì nói rõ lý do | Ảnh 5, 6; [kiểm thử API](https://github.com/bachiep/meetdibs-api/blob/15e1ea4/test/booking/availability.test.ts); [kiểm thử trên trình duyệt](https://github.com/bachiep/meetdibs-web/blob/a46274c/e2e/find-room.spec.ts) |

Kiểm tra tự động trên `develop` đều đạt: [API](https://github.com/bachiep/meetdibs-api/actions/runs/52800415691), [web](https://github.com/bachiep/meetdibs-web/actions/runs/52901081637).

Pull request: API [2](https://github.com/bachiep/meetdibs-api/pull/2), [3](https://github.com/bachiep/meetdibs-api/pull/3), [4](https://github.com/bachiep/meetdibs-api/pull/4), [5](https://github.com/bachiep/meetdibs-api/pull/5), [6](https://github.com/bachiep/meetdibs-api/pull/6), [7](https://github.com/bachiep/meetdibs-api/pull/7), [12](https://github.com/bachiep/meetdibs-api/pull/12), [13](https://github.com/bachiep/meetdibs-api/pull/13), [15](https://github.com/bachiep/meetdibs-api/pull/15), [16](https://github.com/bachiep/meetdibs-api/pull/16), [17](https://github.com/bachiep/meetdibs-api/pull/17), [18](https://github.com/bachiep/meetdibs-api/pull/18); web [5](https://github.com/bachiep/meetdibs-web/pull/5), [6](https://github.com/bachiep/meetdibs-web/pull/6), [7](https://github.com/bachiep/meetdibs-web/pull/7), [8](https://github.com/bachiep/meetdibs-web/pull/8), [9](https://github.com/bachiep/meetdibs-web/pull/9), [10](https://github.com/bachiep/meetdibs-web/pull/10), [15](https://github.com/bachiep/meetdibs-web/pull/15), [16](https://github.com/bachiep/meetdibs-web/pull/16), [18](https://github.com/bachiep/meetdibs-web/pull/18), [19](https://github.com/bachiep/meetdibs-web/pull/19), [26](https://github.com/bachiep/meetdibs-web/pull/26), [30](https://github.com/bachiep/meetdibs-web/pull/30).

## Chưa có

Báo qua email cho người tổ chức khi phòng của họ vào bảo trì (AC-US11-08) thuộc phần email, task 1167.

## Ảnh

### 1. Danh sách phòng theo tầng, phòng nào đang trống, đang bận
![Danh sách phòng theo tầng, phòng nào đang trống, đang bận](1-phong.png)

### 2. Danh sách thiết bị theo loại, có mã và số sê-ri
![Danh sách thiết bị theo loại, có mã và số sê-ri](2-thiet-bi.png)

### 3. Phòng còn 5 cuộc họp nên chưa ngừng dùng được
![Phòng còn 5 cuộc họp nên chưa ngừng dùng được](3-khong-ngung-dung-duoc.png)

### 4. Tìm phòng cho 6 người, phòng vừa nhất đứng đầu và có lý do
![Tìm phòng cho 6 người, phòng vừa nhất đứng đầu và có lý do](4-goi-y-phong.png)

### 5. Không có phòng nào đủ 1000 chỗ
![Không có phòng nào đủ 1000 chỗ](5-khong-du-cho.png)

### 6. Còn phòng trống nhưng không đủ thiết bị
![Còn phòng trống nhưng không đủ thiết bị](6-thieu-thiet-bi.png)

### 7. Trên điện thoại
<img src="7-dien-thoai.png" alt="Trên điện thoại" width="390">
