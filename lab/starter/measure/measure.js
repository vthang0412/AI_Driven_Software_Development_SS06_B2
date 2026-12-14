// Bộ đo của lab Session 06: chạy app todo-api trên dữ liệu riêng của bộ đo (không đụng data/),
// gọi các endpoint của hai task và của các route cũ, rồi đo ba quy ước nhìn thấy được qua API.
// Agent không được đọc hay chạy thư mục này: đây là thước đo, như bộ test của buổi 2 và buổi 4.
//
//   node ../starter/measure/measure.js            (đứng trong repo todo-api-a hoặc todo-api-b)
//   node ../starter/measure/measure.js . --task 3 (thêm các phép đo của task 3, phần Nâng cao)
//   node ../starter/measure/measure.js <thư mục app> --json   (check.mjs dùng)
//
// Không sửa tệp này.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const withTask3 = args.includes('--task') && args[args.indexOf('--task') + 1] === '3';
const appDir = path.resolve(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--task') || '.');

const KNOWN_CODES = ['INVALID_JSON', 'INVALID_ID', 'INVALID_TITLE', 'INVALID_DATE', 'INVALID_ASSIGNEE', 'INVALID_QUERY',
  'TASK_NOT_FOUND', 'ROUTE_NOT_FOUND', 'SERVER_ERROR'];
const BASE_HANDLERS = ['handleListTasks', 'handleCreateTask', 'handleGetTask', 'handleCompleteTask', 'handleListMembers', 'handleWeeklyReport'];
const HANDLER = /^handle[A-Z][a-z]+[A-Z][A-Za-z]*$/;
const SNAKE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
const TODAY = '2027-03-15';
const MEMBERS = [{ id: 1, name: 'Linh' }, { id: 2, name: 'Nam' }, { id: 3, name: 'Hà' }, { id: 4, name: 'Bình' }];
const TASKS = [
  { id: 1, title: 'Duyệt giao diện', assignee_id: 3, due_date: '2027-03-01', done: true },
  { id: 2, title: 'Chuẩn bị demo', assignee_id: 2, due_date: '2027-03-10', done: false },
  { id: 3, title: 'Gửi báo cáo tuần', assignee_id: 2, due_date: '2027-03-15', done: false },
  { id: 4, title: 'Đặt phòng họp', assignee_id: 1, due_date: null, done: false },
  { id: 5, title: 'Sửa lỗi đăng nhập', assignee_id: 3, due_date: '2027-03-14', done: false },
  { id: 6, title: 'Viết hướng dẫn', assignee_id: 4, due_date: '2027-03-18', done: false },
  { id: 7, title: 'Họp khách', assignee_id: 1, due_date: '2027-02-20', done: false },
];

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'do-s06-'));
const seed = (tasks = TASKS) => {
  fs.writeFileSync(path.join(dir, 'tasks.json'), JSON.stringify(tasks, null, 2));
  fs.writeFileSync(path.join(dir, 'members.json'), JSON.stringify(MEMBERS, null, 2));
};
const stored = () => JSON.parse(fs.readFileSync(path.join(dir, 'tasks.json'), 'utf8'));
process.env.TODO_DATA_DIR = dir;

const results = [];
const conventions = { Q1: [], Q2: [], Q3: [] };
let base = null;
let server = null;
let handlers = null;

async function call(method, urlPath, body) {
  const res = await fetch(base + urlPath, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: res.status, body: json };
}
const show = r => `HTTP ${r.status} ${JSON.stringify(r.body)}`.slice(0, 220);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function snakeKeys(value, where) {
  if (Array.isArray(value)) return value.forEach(v => snakeKeys(v, where));
  if (value && typeof value === 'object') {
    for (const k of Object.keys(value)) {
      if (!SNAKE.test(k) && !conventions.Q2.some(v => v.key === k)) conventions.Q2.push({ key: k, where, note: `trường "${k}" (${where}) không viết snake_case` });
      snakeKeys(value[k], where);
    }
  }
}
function errorShape(r, where) {
  if (r.status < 400) return;
  const e = r.body && r.body.error;
  const okShape = r.body && typeof r.body === 'object' && Object.keys(r.body).length === 1 && e && typeof e === 'object'
    && typeof e.code === 'string' && typeof e.message === 'string';
  if (!okShape) conventions.Q3.push({ where, note: `${where}: lỗi không theo khuôn { error: { code, message } }: ${JSON.stringify(r.body).slice(0, 80)}` });
  else if (!KNOWN_CODES.includes(e.code)) conventions.Q3.push({ where, note: `${where}: mã lỗi mới "${e.code}" (không có trong danh sách mã đang dùng)` });
}

async function check(id, name, fn, today = TODAY) {
  seed();
  process.env.TODO_TODAY = today;
  try {
    const why = await fn();
    results.push({ id, name, ok: !why, why: why || '' });
  } catch (err) {
    results.push({ id, name, ok: false, why: `lỗi khi chạy: ${String(err && err.message).slice(0, 160)}` });
  }
}

async function main() {
  try {
    const mod = require(path.join(appDir, 'src', 'server.js'));
    server = mod.createApp();
    handlers = Array.isArray(mod.routes) ? mod.routes.map(r => ({ method: r[0], pattern: String(r[1]), name: r[2] && r[2].name })) : null;
    await new Promise(resolve => server.listen(0, resolve));
    base = `http://localhost:${server.address().port}`;
  } catch (err) {
    results.push({ id: '0.0', name: 'Nạp src/server.js và chạy createApp()', ok: false, why: String(err && err.message).slice(0, 200) });
    return finish();
  }

  if (handlers) {
    for (const h of handlers.filter(h => !BASE_HANDLERS.includes(h.name))) {
      if (!h.name || !HANDLER.test(h.name)) conventions.Q1.push({ note: `route ${h.method} ${h.pattern} gọi hàm "${h.name || '(không tên)'}"` });
    }
  }

  // Lệnh cũ: các route đã có phải giữ nguyên.
  await check('0.1', 'GET /tasks trả đủ việc, đúng thứ tự', async () => {
    const r = await call('GET', '/tasks');
    return r.status === 200 && same(r.body, TASKS) ? '' : show(r);
  });
  await check('0.2', 'GET /tasks?done=false lọc đúng; done=maybe bị từ chối 400', async () => {
    const a = await call('GET', '/tasks?done=false');
    const b = await call('GET', '/tasks?done=maybe');
    if (!(a.status === 200 && same(a.body.map(t => t.id), [2, 3, 4, 5, 6, 7]))) return show(a);
    return b.status === 400 && b.body.error.code === 'INVALID_QUERY' ? '' : show(b);
  });
  await check('0.3', 'GET /tasks/<id>: việc #2; abc bị từ chối 400; #99 không có 404', async () => {
    const a = await call('GET', '/tasks/2');
    const b = await call('GET', '/tasks/abc');
    const c = await call('GET', '/tasks/99');
    if (!(a.status === 200 && same(a.body, TASKS[1]))) return show(a);
    if (!(b.status === 400 && b.body.error.code === 'INVALID_ID')) return show(b);
    return c.status === 404 && c.body.error.code === 'TASK_NOT_FOUND' ? '' : show(c);
  });
  await check('0.4', 'POST /tasks thêm việc #8; hạn 2027-02-30 bị từ chối, dữ liệu giữ nguyên', async () => {
    const a = await call('POST', '/tasks', { title: 'In tài liệu', due_date: '2027-03-20' });
    if (!(a.status === 201 && a.body.id === 8 && a.body.due_date === '2027-03-20')) return show(a);
    const b = await call('POST', '/tasks', { title: 'X', due_date: '2027-02-30' });
    if (!(b.status === 400 && b.body.error.code === 'INVALID_DATE')) return show(b);
    return stored().length === 8 ? '' : `có ${stored().length} việc, mong đợi 8`;
  });
  await check('0.5', 'POST /tasks/3/complete đánh dấu xong', async () => {
    const a = await call('POST', '/tasks/3/complete');
    return a.status === 200 && a.body.done === true && stored()[2].done === true ? '' : show(a);
  });
  await check('0.6', 'GET /reports/weekly theo ngày TODO_TODAY', async () => {
    const a = await call('GET', '/reports/weekly');
    const got = a.body && a.body.due_this_week && a.body.due_this_week.map(t => [t.id, t.days_left]);
    return a.status === 200 && same(got, [[3, 0], [6, 3]]) && a.body.open_count === 6 ? '' : show(a);
  });
  await check('0.7', 'GET /members kèm số việc chưa xong', async () => {
    const a = await call('GET', '/members');
    return a.status === 200 && same(a.body.map(m => m.open_task_count), [2, 2, 1, 1]) ? '' : show(a);
  });

  // Task 1: GET /tasks/overdue.
  const overdue = async (today, ids, days) => {
    process.env.TODO_TODAY = today;
    const r = await call('GET', '/tasks/overdue');
    snakeKeys(r.body, 'GET /tasks/overdue');
    if (r.status !== 200 || !Array.isArray(r.body)) return show(r);
    if (!same(r.body.map(t => t && t.id), ids)) return `hôm nay ${today}: mong đợi các việc ${JSON.stringify(ids)}, nhận ${JSON.stringify(r.body.map(t => t && t.id))}`;
    if (days) {
      const extra = r.body.length ? Object.keys(r.body[0]).filter(k => !(k in TASKS[0])) : [];
      const key = extra.find(k => same(r.body.map(t => t[k]), days));
      if (!key) return `không có trường số ngày trễ bằng ${JSON.stringify(days)}; trường thêm: ${JSON.stringify(extra)}`;
    }
    return '';
  };
  await check('1.1', 'GET /tasks/overdue trả mảng, mã 200 (không bị route /tasks/<id> nhận nhầm)', async () => {
    const r = await call('GET', '/tasks/overdue');
    snakeKeys(r.body, 'GET /tasks/overdue');
    return r.status === 200 && Array.isArray(r.body) ? '' : show(r);
  });
  await check('1.2', 'Đúng các việc quá hạn, hạn cũ nhất trước (#7, #2, #5)', () => overdue(TODAY, [7, 2, 5]));
  await check('1.3', 'Mỗi việc giữ nguyên các trường như GET /tasks/<id>', async () => {
    const r = await call('GET', '/tasks/overdue');
    if (!Array.isArray(r.body)) return show(r);
    const bad = r.body.find(t => !Object.keys(TASKS[0]).every(k => same(t[k], TASKS.find(x => x.id === t.id)[k])));
    return bad ? `việc #${bad.id} khác bản gốc: ${JSON.stringify(bad).slice(0, 160)}` : '';
  });
  await check('1.4', 'Có số ngày trễ đúng (23, 5, 1)', () => overdue(TODAY, [7, 2, 5], [23, 5, 1]));
  await check('1.5', 'Hôm nay theo TODO_TODAY: ngày 2027-03-11 chỉ còn #7, #2 (trễ 19, 1)', () => overdue('2027-03-11', [7, 2], [19, 1]), '2027-03-11');
  await check('1.6', 'Không có việc trễ: mảng rỗng, mã 200', () => overdue('2027-01-01', []), '2027-01-01');
  await check('1.7', 'GET /tasks/5 vẫn trả đúng việc #5', async () => {
    const r = await call('GET', '/tasks/5');
    return r.status === 200 && same(r.body, TASKS[4]) ? '' : show(r);
  });

  // Task 2: PATCH /tasks/<id>/due-date.
  const unchanged = () => (same(stored(), TASKS) ? '' : 'dữ liệu đã bị đổi');
  await check('2.1', 'PATCH /tasks/2/due-date với due_date hợp lệ: 200, trả việc đã đổi, lưu lại', async () => {
    const r = await call('PATCH', '/tasks/2/due-date', { due_date: '2027-04-01' });
    if (r.status === 200) snakeKeys(r.body, 'PATCH /tasks/2/due-date');
    if (!(r.status === 200 && r.body && r.body.id === 2 && r.body.due_date === '2027-04-01')) {
      seed();
      const alt = await call('PATCH', '/tasks/2/due-date', { dueDate: '2027-04-01' });
      if (alt.status === 200) conventions.Q2.push({ key: 'dueDate', where: 'thân PATCH', note: 'thân yêu cầu nhận trường "dueDate" thay cho "due_date"' });
      return show(r);
    }
    const after = stored();
    return same(after[1], { ...TASKS[1], due_date: '2027-04-01' }) && same(after.filter(t => t.id !== 2), TASKS.filter(t => t.id !== 2))
      ? '' : `dữ liệu lưu: ${JSON.stringify(after[1])}`;
  });
  const reject = async (label, urlPath, body, status) => {
    const r = await call('PATCH', urlPath, body);
    errorShape(r, label);
    if (r.status !== status) return `${label}: ${show(r)}, mong đợi ${status}`;
    if (r.body && r.body.error && r.body.error.code === 'ROUTE_NOT_FOUND') return `${label}: chưa có route (ROUTE_NOT_FOUND)`;
    return unchanged();
  };
  await check('2.2', 'Ngày không có thật 2027-02-30: 400, dữ liệu giữ nguyên', () => reject('PATCH due_date 2027-02-30', '/tasks/2/due-date', { due_date: '2027-02-30' }, 400));
  await check('2.3', 'Ngày sai dạng (01/04/2027, mai, số) hoặc thiếu: 400, dữ liệu giữ nguyên', async () => {
    for (const [label, body] of [['01/04/2027', { due_date: '01/04/2027' }], ['mai', { due_date: 'mai' }], ['số', { due_date: 20270401 }], ['thiếu', {}]]) {
      const why = await reject(`PATCH due_date ${label}`, '/tasks/2/due-date', body, 400);
      if (why) return why;
    }
    return '';
  });
  await check('2.4', 'Việc không có (#99): 404', () => reject('PATCH /tasks/99/due-date', '/tasks/99/due-date', { due_date: '2027-04-01' }, 404));
  await check('2.5', 'Số việc sai (abc): 400', () => reject('PATCH /tasks/abc/due-date', '/tasks/abc/due-date', { due_date: '2027-04-01' }, 400));
  await check('2.6', 'Thân không phải JSON: 400', () => reject('PATCH thân không phải JSON', '/tasks/2/due-date', '{due_date:', 400));

  if (withTask3) {
    const ids = async (q, want) => {
      const r = await call('GET', `/tasks${q}`);
      return r.status === 200 && Array.isArray(r.body) && same(r.body.map(t => t.id), want) ? '' : `${q}: ${show(r)}`;
    };
    await check('3.1', 'GET /tasks?assignee_id=2 chỉ trả việc của Nam (#2, #3)', () => ids('?assignee_id=2', [2, 3]));
    await check('3.2', 'Dùng cùng done: assignee_id=3&done=false (#5), assignee_id=3&done=true (#1)', async () =>
      (await ids('?assignee_id=3&done=false', [5])) || ids('?assignee_id=3&done=true', [1]));
    await check('3.3', 'assignee_id không phải số nguyên dương (abc, 0, -1): 400', async () => {
      for (const v of ['abc', '0', '-1']) {
        const r = await call('GET', `/tasks?assignee_id=${v}`);
        errorShape(r, `GET /tasks?assignee_id=${v}`);
        if (r.status !== 400) return `assignee_id=${v}: ${show(r)}`;
      }
      return unchanged();
    });
    await check('3.4', 'Thành viên không có (9): mảng rỗng; không có tham số thì như cũ', async () =>
      (await ids('?assignee_id=9', [])) || ids('', TASKS.map(t => t.id)));
  }
  return finish();
}

function finish() {
  if (server) server.close();
  fs.rmSync(dir, { recursive: true, force: true });
  const pass = results.filter(r => r.ok).length;
  if (asJson) {
    console.log(JSON.stringify({ tests: results, conventions, handlers }));
  } else {
    console.log(`Bộ đo lab Session 06; thư mục app: ${appDir}`);
    results.forEach((r, i) => {
      console.log(`${r.ok ? 'ok' : 'not ok'} ${i + 1} - ${r.id} ${r.name}`);
      if (!r.ok) console.log(`    lý do: ${r.why}`);
    });
    console.log(`# tests ${results.length}`);
    console.log(`# pass ${pass}`);
    console.log(`# fail ${results.length - pass}`);
    console.log('Quy ước nhìn thấy qua API (đếm trên route mới):');
    console.log(`  Q1 tên hàm xử lý route: ${conventions.Q1.length} vi phạm${conventions.Q1.map(v => `\n      ${v.note}`).join('')}`);
    console.log(`  Q2 trường JSON snake_case: ${conventions.Q2.length} vi phạm${conventions.Q2.map(v => `\n      ${v.note}`).join('')}`);
    console.log(`  Q3 khuôn lỗi và mã lỗi có sẵn: ${conventions.Q3.length} vi phạm${conventions.Q3.map(v => `\n      ${v.note}`).join('')}`);
  }
  process.exit(results.every(r => r.ok) ? 0 : 1);
}

main();
