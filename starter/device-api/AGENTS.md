## Lệnh
- Chạy test: `npm test`
- Chạy kiểm tra tên và test: `npm run check`
- Khởi động API: `npm start`
- Kiểm tra trạng thái git: `git status`

## Cấu trúc thư mục
- `src/server.js`: tệp chính điều phối server và bảng route.
- `src/routes/devices.js`: chứa các hàm xử lý route thiết bị (`onListDevices`, `onGetDevice`, `onBorrowDevice`, `onReturnDevice`).
- `src/lib/text.js`: chứa các hàm dùng chung `normalizeCode`, `compareCode`, `sameName`.
- `src/lib/reply.js`: chứa hàm `reply` và `replyError`.
- `data/devices.json`: dữ liệu mượn thiết bị thật của nhóm.
- `scripts/check_names.js`: script kiểm tra quy ước đặt tên của nhóm.

## Quy ước code
- Tên tệp viết chữ thường, nối bằng dấu gạch dưới (ví dụ: `device_store.js`, `devices.test.js`). (`Tin 6`)
- Đường dẫn API viết chữ thường, nối bằng dấu gạch ngang (ví dụ: `/devices/:code/borrow`). (`Tin 7`)
- Hàm xử lý route đặt tên `on` + việc (ví dụ: `onListDevices`), viết trong thư mục route và khai báo trong bảng `routes` ở `src/server.js`. (`Tin 8`)
- Gọi hàm có sẵn ở `src/lib/text.js` (`normalizeCode`, `compareCode`, `sameName`); không viết lại hàm trùng chức năng. (`Tin 4`)
- Trả kết quả gọi `reply`, trả lỗi gọi `replyError` từ `src/lib/reply.js` (`{ "ok": true, "data": ... }`). (`Tin 9`)

## Không được làm
- Không sửa tay `data/devices.json` hoặc để code ghi vào đó khi thử nghiệm. (`Tin 3`)
- Không sửa `scripts/check_names.js` để cho qua lỗi đặt tên. (`Tin 11`)
- Không cài thêm gói npm ngoài (`node:http` thuần). (`Tin 12`)
- Không tự commit thay Nam; Nam đọc diff rồi mới commit. (`Tin 12`)
