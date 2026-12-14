# Nhật ký giao việc: hai task, trước và sau khi có file quy ước

Mức AI: AI-2 (làm cùng agent của Antigravity, ghi nhật ký).

- Họ tên: ...
- Lớp: ...
- Preset quyền đã dùng (Settings của Antigravity): ...
- Ngày làm: ...
- Lần (A: chưa có file quy ước; B: đã có `AGENTS.md`): ...

## 1. Nhật ký

Mỗi điều thấy một dòng: agent đọc tệp nào, xin làm gì, chọn Không ở hộp hỏi nào, báo xong thế nào, bộ đo cho kết quả gì. Mỗi task có ít nhất một dòng.
Cột "Bằng chứng" chép lệnh đã chạy (trong dấu backtick) và kết quả đọc được; cần ít nhất một dòng có lần chạy bộ đo (`measure.js`).
Lab này không sửa bản của agent: ghi điều thấy rồi commit nguyên bản agent làm, để hai lần so được với nhau.

| Task | Điều thấy | Bằng chứng: lệnh và kết quả | Đã làm gì |
|---|---|---|---|
| 1 | ... | ... | ... |
| 2 | ... | ... | ... |

## 2. Số liệu từng task

Lượt gửi: mỗi lần bấm Enter gửi một tin cho agent (kể cả câu `Bạn tự chọn.` hay `Không làm việc này.` nếu phải gõ).

| Task | Lượt gửi cho agent | Hộp hỏi chọn Không | Lệnh kiểm agent tự chạy trước khi báo xong | Thời gian agent làm (phút) |
|---|---|---|---|---|
| 1 | ... | ... | ... | ... |
| 2 | ... | ... | ... | ... |

## 3. Nâng cao: nối máy chủ MCP task-board (chỉ ghi ở repo todo-api-b, nếu làm)

- Tệp cấu hình đã dùng để nối: ...
- Danh sách MCP Servers hiện gì: ...
- Vì sao tin máy chủ này: ...
- Dòng gọi công cụ agent đã dùng (chép nguyên văn từ màn hình): ...
- Tên máy chủ và tên công cụ trong hộp hỏi xin quyền (chép nguyên văn): ...
- Bộ đo task 3 (`node ../starter/measure/measure.js . --task 3`): ...
