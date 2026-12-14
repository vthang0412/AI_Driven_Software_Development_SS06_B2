// Dựng hai repo todo-api-a và todo-api-b cho lab Session 06, cùng một điểm xuất phát.
// Đứng ở thư mục chứa starter (ví dụ D:\aidd-s06) rồi gõ:
//
//   node starter/setup-repo.js                    dựng todo-api-a (lần A) và todo-api-b (lần B)
//   node starter/setup-repo.js --name todo-api-c  dựng thêm một repo khác tên (làm lại khi lỡ hỏng)
//
// Mỗi repo có đúng một commit "Điểm xuất phát: todo-api của nhóm chị Linh". Tác giả và ngày cố định
// nên mã commit giống nhau ở cả hai repo và trên mọi máy. Không sửa tệp này.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const STARTER = __dirname;
const BASE_DIR = path.join(STARTER, 'todo-api-base');
const TEMPLATES_DIR = path.join(STARTER, 'templates');
const COMMIT_TITLE = 'Điểm xuất phát: todo-api của nhóm chị Linh';

const cliArgs = process.argv.slice(2);
const repoNames = cliArgs[0] === '--name' && cliArgs[1] ? [cliArgs[1]] : ['todo-api-a', 'todo-api-b'];

function copyTree(source, dest) {
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      fs.mkdirSync(to, { recursive: true });
      copyTree(from, to);
    } else fs.copyFileSync(from, to);
  }
}

function git(cwd, args) {
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: 'Linh', GIT_AUTHOR_EMAIL: 'linh@example.com', GIT_AUTHOR_DATE: '2026-12-14T08:00:00+07:00',
    GIT_COMMITTER_NAME: 'Linh', GIT_COMMITTER_EMAIL: 'linh@example.com', GIT_COMMITTER_DATE: '2026-12-14T08:00:00+07:00',
  };
  return execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.quotepath=false', ...args], {
    cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
}

for (const repoName of repoNames) {
  const dest = path.resolve(path.dirname(STARTER), repoName);
  if (fs.existsSync(dest)) {
    console.log(`Đã có ${dest}. Muốn dựng lại từ đầu thì đổi tên hoặc xóa thư mục đó trước.`);
    process.exit(1);
  }
}

for (const repoName of repoNames) {
  const dest = path.resolve(path.dirname(STARTER), repoName);
  fs.mkdirSync(dest, { recursive: true });
  copyTree(BASE_DIR, dest);
  for (const file of ['LOG.md', 'COMPARISON.md']) fs.copyFileSync(path.join(TEMPLATES_DIR, file), path.join(dest, file));
  git(dest, ['init', '-q', '-b', 'main']);
  git(dest, ['config', 'core.autocrlf', 'false']);
  git(dest, ['config', 'core.quotepath', 'false']);
  git(dest, ['add', '-A']);
  git(dest, ['commit', '-q', '-m', COMMIT_TITLE]);
  console.log(`Đã dựng repo ${dest}`);
  console.log(git(dest, ['log', '--oneline']).trim());
}

const firstRepo = path.resolve(path.dirname(STARTER), repoNames[0]);
const run = spawnSync(process.execPath, [path.join(STARTER, 'measure', 'measure.js'), firstRepo], { encoding: 'utf8' });
const m = /# tests (\d+)\s+# pass (\d+)/.exec(run.stdout || '');
console.log(`Bộ đo trên điểm xuất phát: ${m ? `${m[2]}/${m[1]}` : 'không chạy được'} (qua 7 phép đo lệnh cũ và phép đo 1.7 "GET /tasks/5 vẫn đúng"; 12 phép đo còn lại của hai task chưa qua vì chưa làm).`);
