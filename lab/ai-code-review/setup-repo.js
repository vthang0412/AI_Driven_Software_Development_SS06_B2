// Dựng repo todo-ai cho bài phản biện mã AI. Đứng trong thư mục ai-code-review rồi gõ:  node setup-repo.js
// Repo có 3 commit: todo-api của nhóm, file quy ước AGENTS.md của nhóm, và phần agent làm theo
// yêu cầu của Nam (nam-request.txt, agent-session.txt). Tác giả và ngày cố định nên mã commit
// giống nhau trên mọi máy. Không sửa tệp này.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const dir = __dirname;
const base = path.join(dir, '..', 'starter', 'todo-api-base');
const dest = path.resolve(process.argv[2] || path.join(dir, 'todo-ai'));
if (fs.existsSync(dest)) {
  console.log(`Đã có ${dest}. Muốn dựng lại từ đầu thì đổi tên hoặc xóa thư mục đó trước.`);
  process.exit(1);
}

function copyTree(source, target) {
  for (const item of fs.readdirSync(source, { withFileTypes: true })) {
    const a = path.join(source, item.name);
    const b = path.join(target, item.name);
    if (item.isDirectory()) {
      fs.mkdirSync(b, { recursive: true });
      copyTree(a, b);
    } else fs.copyFileSync(a, b);
  }
}

function git(args, author, email, date) {
  const env = { ...process.env };
  if (author) {
    Object.assign(env, {
      GIT_AUTHOR_NAME: author, GIT_AUTHOR_EMAIL: email, GIT_AUTHOR_DATE: date,
      GIT_COMMITTER_NAME: author, GIT_COMMITTER_EMAIL: email, GIT_COMMITTER_DATE: date,
    });
  }
  return execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.quotepath=false', ...args], {
    cwd: dest, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
}

fs.mkdirSync(dest, { recursive: true });
git(['init', '-q', '-b', 'main']);
git(['config', 'core.autocrlf', 'false']);
git(['config', 'core.quotepath', 'false']);

copyTree(base, dest);
git(['add', '-A']);
git(['commit', '-q', '-m', 'Chuẩn bị: todo-api của nhóm chị Linh'], 'Linh', 'linh@example.com', '2026-12-14T08:00:00+07:00');

fs.copyFileSync(path.join(dir, 'source', 'AGENTS.md'), path.join(dest, 'AGENTS.md'));
git(['add', '-A']);
git(['commit', '-q', '-m', 'Thêm file quy ước AGENTS.md'], 'Bình', 'binh@example.com', '2026-12-14T09:00:00+07:00');

copyTree(path.join(dir, 'source', 'agent-version'), dest);
git(['add', '-A']);
git(['commit', '-q', '-m', 'Thêm GET /tasks/upcoming: việc sắp đến hạn', '-m',
  'Endpoint mới trả việc chưa xong đến hạn trong days ngày tới, mỗi việc kèm số ngày còn lại.\nnpm test qua hết. Đã làm theo AGENTS.md.'],
'Nam', 'nam@example.com', '2026-12-14T09:40:00+07:00');

console.log(`Đã dựng repo ${dest}`);
console.log(git(['log', '--oneline']).trim());
