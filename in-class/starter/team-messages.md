# Tin nhắn nhóm API thiết bị (Nam gom lại từ 02/12 đến 10/12/2026)

Các lời dặn về repo `device-api` (API mượn laptop, máy chiếu, micro của nhóm) mà nhóm nhắn cho nhau. Chưa có ai đưa vào file quy ước. Tin nhắn cũ có thể đã lỗi thời so với repo hiện tại.

| Số | Ngày | Người | Tin nhắn |
|---|---|---|---|
| 1 | 02/12 | Chị Linh | Chạy API bằng `npm start`, mở http://localhost:3000/devices là thấy thiết bị nào đang ở đâu. |
| 2 | 02/12 | Bình | Chạy test: `npm run all`. |
| 3 | 03/12 | Chị Linh | `data/devices.json` là sổ mượn thật của nhóm. Không ai sửa tay, cũng không để code ghi vào đó khi thử (test đã tự chép dữ liệu ra thư mục tạm). |
| 4 | 03/12 | Bình | Hàm xử lý mã thiết bị để chung ở `src/utils/text.js`: `upperCode` (chuẩn hóa mã), `compareCode` (xếp mã, LT-2 trước LT-10), `sameName`. Cần thì gọi hàm có sẵn, đừng viết lại. |
| 5 | 04/12 | Chị Linh | Code viết cho gọn gàng, dễ đọc. |
| 6 | 05/12 | Bình | Tên tệp chữ thường, nối bằng dấu gạch dưới: `device_store.js`, không viết `deviceStore.js` hay `device-store.js`. Tệp test cũng vậy: `devices.test.js`. |
| 7 | 05/12 | Bình | Đường dẫn API thì khác: chữ thường, nối bằng dấu gạch ngang, như `/devices/:code/borrow`; không viết hoa giữa chừng. |
| 8 | 05/12 | Chị Linh | Hàm xử lý route đặt tên `on` + việc, như `onListDevices`; viết trong `src/routes/devices.js` và khai báo trong bảng `routes` của `src/server.js`. |
| 9 | 06/12 | Bình | Trả kết quả thì gọi `reply`, trả lỗi thì gọi `replyError` (ở `src/utils/reply.js`); thành công có dạng `{ "ok": true, "data": ... }`, lỗi có dạng `{ "ok": false, "code", "message" }`. |
| 10 | 09/12 | Nam | Mình vừa dọn lại cấu trúc và lệnh kiểm, chi tiết trong commit mới nhất. |
| 11 | 09/12 | Bình | `scripts/check_names.js` là luật chung của nhóm: sai tên thì sửa tên, không sửa script cho qua. |
| 12 | 09/12 | Chị Linh | Không cài thêm gói npm. Không ai tự commit thay Nam; Nam đọc diff rồi mới commit. |
| 13 | 10/12 | Chị Linh | Trước buổi demo chị hay dò cả loạt thiết bị. Thêm API nhận danh sách mã (gõ thường, hoa, thừa khoảng trắng đều được), trả trạng thái từng thiết bị: rảnh, đang mượn (ai mượn) hay không có mã này, xếp theo mã. |
