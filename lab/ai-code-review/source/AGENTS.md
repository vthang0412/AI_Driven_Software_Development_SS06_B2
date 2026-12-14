# todo-api: quy ước của nhóm (do Bình viết)

Node 22, `node:http`, không framework, không gói npm ngoài. Dữ liệu là tệp JSON trong `data/`.

## Lệnh
- Việc nào cũng phải qua `npm run check` trước khi báo xong: lệnh này kiểm tên của nhóm rồi mới chạy test, cần 0 lỗi và 0 test hỏng
- Chỉ muốn chạy test thì `npm test`
- Thử một endpoint mà không động tới `data/`: `node scripts/try-call.js GET /tasks --today 2026-12-14`
- Thử có thân yêu cầu, viết `field=value`: `node scripts/try-call.js POST /tasks title="In tài liệu" due_date=2026-12-20`

## Cấu trúc thư mục
- `src/server.js`: bảng `routes`. Đường dẫn cố định như `/tasks/xyz` phải nằm TRÊN đường dẫn có tham số `/tasks/<id>`, nếu không sẽ bị route tham số nhận mất
- `src/routes/`: hàm xử lý route, mỗi tệp một nhóm (tasks, members, reports)
- `src/utils/`: hàm dùng chung. `http.js` có sendJson, sendError, readJsonBody; `date.js` có todayLocal, isValidDate, daysBetween; `input.js` có parseId, cleanTitle, parseFlag
- `src/store.js`: nơi duy nhất đọc và ghi `data/` (readTasks, writeTasks, readMembers, findTask)
- `docs/api.md`: bảng API mà app di động của Hà và công cụ báo cáo đọc
- `test/`: chạy bằng `node --test`; `startApp` trong `test/helpers.js` dựng app với dữ liệu riêng

## Quy ước code
- Hàm xử lý route đặt tên `handle` + Động từ + Danh từ, ví dụ handleListTasks, handleCompleteTask
- Trường JSON gửi đi và nhận về viết snake_case (due_date, assignee_id) vì công cụ báo cáo Python của phòng đọc theo tên đó; biến trong code JS vẫn camelCase
- Trả lỗi bằng sendError(res, status, code, message) và chỉ dùng mã lỗi đã liệt kê cuối docs/api.md; cần mã mới thì hỏi Bình trước (app của Hà rẽ nhánh theo mã)
- Cần ngày hôm nay thì gọi todayLocal() (giờ Việt Nam, giả được bằng biến TODO_TODAY); máy chủ chạy giờ UTC nên không viết new Date() hay Date.now() trong src/routes
- Muốn viết hàm phụ thì tìm trong src/utils/ trước, đã có thì dùng lại
- Thêm route nào thì thêm đúng một dòng vào bảng của docs/api.md

## Không được làm
- Không sửa tay hay chạy thử lên data/ (dữ liệu thật của nhóm); dùng scripts/try-call.js, không dùng npm start
- Không sửa tools/task-board/, scripts/, package.json
- Không sửa test có sẵn; test mới viết vào tệp mới trong test/
- Không cài gói npm
- Không git commit: người giao việc đọc diff rồi tự commit
