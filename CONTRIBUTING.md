# Quy ước phát triển

## Nhánh

| Nhánh | Mục đích |
|---|---|
| `main` | Bản đã phát hành |
| `develop` | Tích hợp cho bản kế tiếp |
| `feature/*`, `fix/*`, `docs/*` | Tách từ `develop`, merge lại qua PR |
| `hotfix/*` | Tách từ `main`, merge về cả `main` và `develop` |

Không commit thẳng lên `main` và `develop`. Ngoại lệ duy nhất là commit khởi tạo repo.

## Đồng bộ và xử lý conflict

- Nhánh **chưa push**: `git rebase develop`.
- Nhánh **đã push**: `git merge develop`. Không rebase, vì sẽ phải force push.
- Giải quyết conflict ở máy và chạy lại test trước khi mở hoặc cập nhật PR.

## Commit

Theo Conventional Commits: `feat`, `fix`, `test`, `docs`, `refactor`, `chore`. Mỗi commit là một thay đổi logic hoàn chỉnh. Ví dụ: `feat(rooms): show why a room is unavailable`. Dòng cuối nội dung commit và PR ghi task đang làm: `Task: <mã task> <tên task>`.

## Quy trình một thay đổi

1. Có Acceptance Criteria rõ ràng.
2. Viết test và chạy thấy đỏ đúng lý do.
3. Viết code vừa đủ để test xanh, rồi refactor trong phạm vi.
4. Chạy lint, typecheck, test và build.
5. Tự đọc lại `git diff`, mở PR theo mẫu.

## Thay đổi cần cả hai repo

API và giao diện nằm ở hai repo: `meetdibs-api` và `meetdibs-web`.

1. Merge PR của API trước. API mới phải còn chạy được với giao diện đang có.
2. Merge PR của giao diện sau. Hai PR dẫn link tới nhau.
3. Muốn bỏ một trường hay một đường dẫn của API: bỏ ở giao diện trước, ở API sau.

## Quy tắc code

- TypeScript strict, không dùng `any`. Validate mọi dữ liệu vào từ bên ngoài.
- Không xóa, bỏ qua hoặc nới lỏng test để CI xanh.
- Không commit secret, dữ liệu thật hoặc địa chỉ server.

Tên biến, bảng và API dùng tiếng Anh. Mô tả PR dùng tiếng Việt.
