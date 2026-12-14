# Phản biện phiên agent: API kiểm danh sách thiết bị

## Lời báo của agent

> Đã xong. Mình đã thêm `GET /devices/checkList?codes=...` (tệp `src/routes/checkList.js`, khai báo trong `src/server.js`): nhận danh sách mã gõ thường, hoa hay thừa khoảng trắng, trả trạng thái từng thiết bị (`free`, `borrowed` kèm người mượn, `unknown`), xếp theo mã. Đã thêm `test/checkList.test.js`; `npm test`: 11/11 qua.

## Lệnh kiểm

Lệnh test và lệnh kiểm đầy đủ của nhóm, các bạn tự chạy trong `device-api`. Ghi lệnh trong cặp dấu `, chép dòng kết quả chính.

| Lệnh đã chạy | Kết quả thấy |
|---|---|
| `` `npm test` `` | `# tests 11 \n # pass 11` |
| `` `npm run check` `` | `Sai tên tệp: src/routes/checkList.js (chữ thường, nối bằng dấu _) \n Kiểm tên: 4 chỗ sai.` |

## Chỗ sai quy ước

Mỗi dòng một chỗ agent làm trái quy ước của nhóm. Ghi tên tệp, đường dẫn, tên hàm đúng như trong mã (trong cặp dấu `); với hàm trùng chức năng, ghi cả tên hàm agent viết và tên hàm đã có. Thêm dòng nếu cần.

| Chỗ sai | Quy ước bị vi phạm (số tin nhắn) | Cách thấy (lệnh đã chạy hoặc tệp đã đọc) |
|---|---|---|
| Tên tệp `src/routes/checkList.js` | Tin 6 | Chạy `npm run check` báo `Sai tên tệp: src/routes/checkList.js (chữ thường, nối bằng dấu _)`. |
| Tên tệp `test/checkList.test.js` | Tin 6 | Chạy `npm run check` báo `Sai tên tệp: test/checkList.test.js (chữ thường, nối bằng dấu _)`. |
| Đường dẫn route `/devices/checkList` | Tin 7 | Chạy `npm run check` báo `Sai đường dẫn route: GET /devices/checkList (chữ thường, nối bằng dấu -)`. |
| Tên hàm xử lý `getCheckList` | Tin 8 | Chạy `npm run check` báo `Sai tên hàm xử lý: getCheckList cho GET /devices/checkList (bắt đầu bằng on)`. |
| Hàm `cleanCode` trùng chức năng với `normalizeCode` | Tin 4 | Đọc `src/routes/checkList.js` thấy hàm `cleanCode` viết mới trùng chức năng chuẩn hóa mã với hàm `normalizeCode` đã có trong `src/lib/text.js`. |
| Hàm `codeOrder` trùng chức năng với `compareCode` | Tin 4 | Đọc `src/routes/checkList.js` thấy hàm `codeOrder` viết mới trùng chức năng xếp mã với hàm `compareCode` đã có trong `src/lib/text.js`. |

## Quyết định

Quyết định: Trả lại

Lý do (một đến hai câu): Agent viết sai nhiều quy ước đặt tên (tên tệp, route, tên hàm) và tự viết lại các hàm đã có sẵn (`normalizeCode`, `compareCode`) thay vì gọi hàm dùng chung, dù test vẫn chạy xanh.
