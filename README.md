# Gói sinh viên Session 06: file quy ước (lab và bài tổng hợp trên lớp)

Gói này có hai phần, mỗi phần là một thư mục độc lập:

| Thư mục | Dùng cho | Đề bài |
|---|---|---|
| `lab/` | Lab 90 phút: giao cùng hai task cho agent trước và sau khi có `AGENTS.md`, so sánh, phản biện một commit của agent; phần Nâng cao: nối máy chủ MCP | `lab-guide.md` |
| `in-class/` | Bài tổng hợp 30 phút cuối buổi: phản biện một phiên agent và viết `AGENTS.md` cho một API khác | `in-class-assignment.md` |

Cách dùng:

- `lab/`: chép nội dung thư mục này vào `D:\aidd-s06` (hoặc thư mục khác, đường ngắn, không dấu cách), rồi làm theo `lab-guide.md`. Chặng 1 dựng hai repo bằng `node starter/setup-repo.js`.
- `in-class/`: chép ra một thư mục riêng (ví dụ `D:\aidd-s06-inclass`), vào `starter`, chạy `node setup-repo.js` để dựng repo `device-api`, rồi làm theo `in-class-assignment.md`. Tự kiểm bằng `python check.py` (ở thư mục chứa `check.py`).

Gói không có tài liệu giảng viên, bài mẫu hay bộ đo ẩn. Cần Node 22, Git, Python 3.10 trở lên (chỉ cho bài trên lớp) và Antigravity IDE.
