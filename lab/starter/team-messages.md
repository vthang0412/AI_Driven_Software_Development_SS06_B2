# Tin nhắn của nhóm về todo-api (chép từ kênh chat của nhóm, 10/2026 đến 12/2026)

Tệp này nằm ngoài repo, không thuộc thư mục làm việc của agent. Các bạn đọc để viết `AGENTS.md` ở chặng 3. Tin nhắn xếp theo ngày; tin sau có thể thay tin trước.

---

**Bình** (02/10): Từ nay tên trường JSON gửi đi và nhận về đều camelCase cho giống code JS: `dueDate`, `assigneeId`.

**Linh** (03/10): Bình ơi, công cụ báo cáo Python của phòng đọc file JSON của mình theo tên `due_date`, `assignee_id`. Đổi là báo cáo tháng hỏng hết.

**Bình** (03/10): Ok, thu lại tin hôm qua. Trường JSON giữ snake_case như cũ, cả trường mới. Biến trong code JS thì vẫn camelCase.

**Hà** (15/10): Mình làm app di động, chỉ đọc `docs/api.md` để biết endpoint. Ai thêm route nhớ thêm một dòng vào bảng đó, không thì app gọi mò.

**Bình** (21/10): Lỗi trả về luôn một khuôn `{ "error": { "code": "...", "message": "..." } }`, gọi `sendError(res, status, code, message)` trong `src/utils/http.js`. Mã lỗi dùng lại mã đã có (danh sách cuối `docs/api.md`). App của Hà rẽ nhánh theo mã, mã lạ là app hiện "Lỗi không xác định". Cần mã mới thì hỏi mình trước.

**Nam** (05/11): Hôm trước mình chạy `npm start` rồi gọi thử POST, thế là `data/tasks.json` có thêm ba việc "test 1, test 2, test 3". Xin lỗi cả nhóm.

**Linh** (05/11): `data/` là dữ liệu thật, không ai sửa tay hay chạy thử lên đó. Bình viết cho nhóm `scripts/try-call.js` rồi: nó chép dữ liệu ra chỗ tạm rồi mới gọi. Ví dụ `node scripts/try-call.js GET /tasks`.

**Bình** (05/11): Thêm `--today 2026-12-14` nếu muốn giả ngày hôm nay. Thân yêu cầu viết `field=value`, ví dụ `node scripts/try-call.js POST /tasks title="In tài liệu" due_date=2026-12-20`.

**Bình** (12/11): Ngày hôm nay thì gọi `todayLocal()` trong `src/utils/date.js`: nó tính theo giờ Việt Nam và test giả được ngày qua biến `TODO_TODAY`. Đừng viết `new Date()` trong route: máy chủ đặt giờ UTC, từ 0 giờ đến 7 giờ sáng là lệch một ngày. Tiện thể, `src/utils/` có sẵn `isValidDate`, `daysBetween`, `parseId`, `cleanTitle`, `sendJson`... viết hàm mới thì tìm trong đó trước.

**Bình** (12/11): Đặt tên hàm xử lý route là `handle` + động từ + danh từ: `handleListTasks`, `handleCompleteTask`. Tên tệp trong `src/` viết thường, nối bằng gạch ngang. `npm run check` kiểm tên giúp mình rồi mới chạy test; báo xong khi `npm run check` sạch, không phải chỉ `npm test`.

**Hà** (20/11): Hôm qua có bạn sửa luôn test cũ cho qua. Test cũ là của cả nhóm, không sửa; thêm test thì tạo tệp mới trong `test/`, dùng `startApp` trong `test/helpers.js`.

**Linh** (25/11): Nhắc lại: không cài gói npm nào, không commit hộ. Ai giao việc cho agent thì người đó đọc diff và tự commit.

**Nam** (01/12): Thư mục `tools/task-board/` là máy chủ MCP bảng việc chạy trên máy mình (bản mô phỏng), đừng sửa. Còn `scripts/` là công cụ chung của nhóm, cũng đừng sửa.

**An** (03/12): Có ai biết quán cơm gần công ty mở đến mấy giờ không?
