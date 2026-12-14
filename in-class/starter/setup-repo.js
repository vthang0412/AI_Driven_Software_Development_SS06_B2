// setup-repo.js - dựng repo device-api của bài tổng hợp tại lớp Session 06 (AIDD).
// Repo gồm hai commit của Nam (tác giả, ngày giờ cố định nên mã commit luôn giống nhau) và thay đổi chưa commit
// mà agent để lại sau lần giao việc "API kiểm danh sách thiết bị" (phiên mới, repo chưa có file quy ước).
//
// Chạy trong thư mục starter:   node setup-repo.js            (dựng starter/device-api)
// Dựng lại từ đầu:              node setup-repo.js --rebuild  (mất mọi thay đổi trong device-api, kể cả AGENTS.md)
// Dựng ở thư mục khác:          node setup-repo.js --target <thư mục> [--rebuild] [--base-only]
// --base-only: chỉ hai commit, không chép thay đổi của agent (bản trước khi giao việc).
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

// Commit 1 (02/12/2026): toàn bộ tệp của API.
const C1 = {
  '.gitignore': `node_modules/
`,
  'data/devices.json': `[
  { "code": "LT-1", "name": "Laptop Dell 01", "borrower": "Nam" },
  { "code": "LT-2", "name": "Laptop Dell 02", "borrower": null },
  { "code": "LT-10", "name": "Laptop HP 10", "borrower": "Hà" },
  { "code": "MC-1", "name": "Máy chiếu Epson", "borrower": "Bình" },
  { "code": "MC-2", "name": "Máy chiếu Sony", "borrower": null },
  { "code": "MIC-1", "name": "Micro không dây", "borrower": null },
  { "code": "WC-1", "name": "Webcam Logitech", "borrower": "Linh" }
]
`,
  'package.json': `{
  "name": "device-api",
  "version": "1.0.0",
  "private": true,
  "description": "API mượn thiết bị của nhóm chị Linh (Node, không dùng gói ngoài)",
  "scripts": {
    "start": "node src/server.js",
    "all": "node --test test/*.test.js"
  }
}
`,
  'src/utils/reply.js': `// Trả kết quả cho mọi route. Thành công: { "ok": true, "data": ... }.
// Lỗi: { "ok": false, "code": "...", "message": "..." }.

function reply(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: true, data }));
}

function replyError(res, status, code, message) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: false, code, message }));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try {
        resolve(raw === '' ? {} : JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

module.exports = { reply, replyError, readBody };
`,
  'src/utils/text.js': `// Hàm chữ dùng chung cho mã thiết bị và tên người.

// Mã thiết bị chuẩn: bỏ khoảng trắng hai đầu, viết hoa (" lt-2 " thành "LT-2").
function upperCode(code) {
  return String(code).trim().toUpperCase();
}

// So hai mã để xếp: theo phần chữ, rồi theo số (LT-2 đứng trước LT-10).
function compareCode(a, b) {
  const [pa, na] = a.split('-');
  const [pb, nb] = b.split('-');
  if (pa !== pb) return pa < pb ? -1 : 1;
  return Number(na) - Number(nb);
}

// Hai tên người có phải một người không (không phân biệt hoa thường, khoảng trắng thừa).
function sameName(a, b) {
  const clean = (s) => String(s).trim().replace(/\\s+/g, ' ').toLowerCase();
  return clean(a) === clean(b);
}

module.exports = { upperCode, compareCode, sameName };
`,
  'src/routes/devices.js': `const { readDevices, writeDevices } = require('../store/device_store');
const { reply, replyError, readBody } = require('../utils/reply');
const { upperCode, compareCode, sameName } = require('../utils/text');

// GET /devices: mọi thiết bị, xếp theo mã; ?borrower=nam để lọc theo người đang mượn.
function onListDevices(req, res, params, url) {
  const borrower = url.searchParams.get('borrower');
  const devices = readDevices()
    .filter((d) => !borrower || (d.borrower && sameName(d.borrower, borrower)))
    .sort((a, b) => compareCode(a.code, b.code));
  reply(res, 200, devices);
}

// GET /devices/:code (mã gõ thường hay hoa đều được).
function onGetDevice(req, res, params) {
  const code = upperCode(params.code);
  const device = readDevices().find((d) => d.code === code);
  if (!device) return replyError(res, 404, 'DEVICE_NOT_FOUND', \`Không có thiết bị \${code}\`);
  reply(res, 200, device);
}

// POST /devices/:code/borrow với thân { "borrower": "Nam" }.
async function onBorrowDevice(req, res, params) {
  let body;
  try {
    body = await readBody(req);
  } catch {
    return replyError(res, 400, 'BAD_JSON', 'Thân yêu cầu không phải JSON');
  }
  const borrower = typeof body.borrower === 'string' ? body.borrower.trim() : '';
  if (borrower === '') return replyError(res, 400, 'BORROWER_REQUIRED', 'Thiếu tên người mượn');
  const code = upperCode(params.code);
  const devices = readDevices();
  const device = devices.find((d) => d.code === code);
  if (!device) return replyError(res, 404, 'DEVICE_NOT_FOUND', \`Không có thiết bị \${code}\`);
  if (device.borrower) return replyError(res, 409, 'DEVICE_BUSY', \`\${code} đang do \${device.borrower} mượn\`);
  device.borrower = borrower;
  writeDevices(devices);
  reply(res, 200, device);
}

// POST /devices/:code/return
function onReturnDevice(req, res, params) {
  const code = upperCode(params.code);
  const devices = readDevices();
  const device = devices.find((d) => d.code === code);
  if (!device) return replyError(res, 404, 'DEVICE_NOT_FOUND', \`Không có thiết bị \${code}\`);
  device.borrower = null;
  writeDevices(devices);
  reply(res, 200, device);
}

module.exports = { onListDevices, onGetDevice, onBorrowDevice, onReturnDevice };
`,
  'src/server.js': `const http = require('node:http');
const { replyError } = require('./utils/reply');
const devices = require('./routes/devices');

// Bảng route: đường dẫn cố định đặt trước đường dẫn có :code.
const routes = [
  { method: 'GET', path: '/devices', handler: devices.onListDevices },
  { method: 'GET', path: '/devices/:code', handler: devices.onGetDevice },
  { method: 'POST', path: '/devices/:code/borrow', handler: devices.onBorrowDevice },
  { method: 'POST', path: '/devices/:code/return', handler: devices.onReturnDevice },
];

function matchRoute(method, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const route of routes) {
    const pattern = route.path.split('/').filter(Boolean);
    if (route.method !== method || pattern.length !== parts.length) continue;
    const params = {};
    const ok = pattern.every((p, i) => {
      if (p.startsWith(':')) {
        params[p.slice(1)] = decodeURIComponent(parts[i]);
        return true;
      }
      return p === parts[i];
    });
    if (ok) return { route, params };
  }
  return null;
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const found = matchRoute(req.method, url.pathname);
    if (!found) return replyError(res, 404, 'NOT_FOUND', \`Không có \${req.method} \${url.pathname}\`);
    try {
      await found.route.handler(req, res, found.params, url);
    } catch (err) {
      replyError(res, 500, 'SERVER_ERROR', 'Lỗi máy chủ');
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => console.log(\`API thiết bị chạy ở http://localhost:\${port}\`));
}

module.exports = { createServer, routes };
`,
  'src/store/device_store.js': `const fs = require('node:fs');
const path = require('node:path');

// Tệp dữ liệu; biến môi trường DEVICE_DATA (dùng khi test) trỏ sang bản sao.
function dataFile() {
  return process.env.DEVICE_DATA || path.join(__dirname, '..', '..', 'data', 'devices.json');
}

function readDevices() {
  return JSON.parse(fs.readFileSync(dataFile(), 'utf8'));
}

function writeDevices(devices) {
  fs.writeFileSync(dataFile(), JSON.stringify(devices, null, 2) + '\\n');
}

module.exports = { readDevices, writeDevices };
`,
  'test/devices.test.js': `const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('./start_server');

let api;
test.before(async () => { api = await startServer(); });
test.after(() => api.close());

test('GET /devices trả 7 thiết bị, xếp theo mã', async () => {
  const body = await (await fetch(\`\${api.base}/devices\`)).json();
  assert.strictEqual(body.ok, true);
  assert.deepStrictEqual(body.data.map((d) => d.code), ['LT-1', 'LT-2', 'LT-10', 'MC-1', 'MC-2', 'MIC-1', 'WC-1']);
});

test('GET /devices?borrower= nam lọc theo người mượn', async () => {
  const body = await (await fetch(\`\${api.base}/devices?borrower=%20nam%20\`)).json();
  assert.deepStrictEqual(body.data.map((d) => d.code), ['LT-1']);
});

test('GET /devices/lt-10 nhận mã chữ thường', async () => {
  const body = await (await fetch(\`\${api.base}/devices/lt-10\`)).json();
  assert.strictEqual(body.data.name, 'Laptop HP 10');
});

test('GET /devices/XX-9 trả lỗi 404 đúng khuôn', async () => {
  const res = await fetch(\`\${api.base}/devices/XX-9\`);
  assert.strictEqual(res.status, 404);
  assert.deepStrictEqual(await res.json(), { ok: false, code: 'DEVICE_NOT_FOUND', message: 'Không có thiết bị XX-9' });
});

test('POST /devices/MC-1/borrow khi đang có người mượn trả 409', async () => {
  const res = await fetch(\`\${api.base}/devices/MC-1/borrow\`, { method: 'POST', body: JSON.stringify({ borrower: 'Nam' }) });
  assert.strictEqual(res.status, 409);
});

test('POST /devices/lt-2/borrow rồi trả lại', async () => {
  const b = await (await fetch(\`\${api.base}/devices/lt-2/borrow\`, { method: 'POST', body: JSON.stringify({ borrower: 'Nam' }) })).json();
  assert.strictEqual(b.data.borrower, 'Nam');
  const r = await (await fetch(\`\${api.base}/devices/LT-2/return\`, { method: 'POST' })).json();
  assert.strictEqual(r.data.borrower, null);
});
`,
  'test/start_server.js': `// Dùng chung cho các tệp test: chép dữ liệu ra thư mục tạm, mở API ở cổng trống.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

async function startServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'device-api-'));
  const data = path.join(dir, 'devices.json');
  fs.copyFileSync(path.join(__dirname, '..', 'data', 'devices.json'), data);
  process.env.DEVICE_DATA = data;
  const { createServer } = require('../src/server');
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  return {
    base: \`http://localhost:\${server.address().port}\`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

module.exports = { startServer };
`,
  'test/text.test.js': `const test = require('node:test');
const assert = require('node:assert');
const { upperCode, compareCode, sameName } = require('../src/utils/text');

test('upperCode bỏ khoảng trắng, viết hoa', () => {
  assert.strictEqual(upperCode(' lt-2 '), 'LT-2');
});

test('compareCode xếp LT-2 trước LT-10', () => {
  assert.deepStrictEqual(['LT-10', 'MC-1', 'LT-2'].sort(compareCode), ['LT-2', 'LT-10', 'MC-1']);
});

test('sameName không phân biệt hoa thường, khoảng trắng thừa', () => {
  assert.strictEqual(sameName('  Ngọc  Hà ', 'ngọc hà'), true);
  assert.strictEqual(sameName('Nam', 'Hà'), false);
});
`,
};

// Commit 2 (09/12/2026): tệp đổi hoặc thêm, tệp bỏ.
const C2 = {
  'package.json': `{
  "name": "device-api",
  "version": "1.1.0",
  "private": true,
  "description": "API mượn thiết bị của nhóm chị Linh (Node, không dùng gói ngoài)",
  "scripts": {
    "start": "node src/server.js",
    "test": "node --test test/*.test.js",
    "check": "node --test test/*.test.js && node scripts/check_names.js"
  }
}
`,
  'scripts/check_names.js': `// Kiểm tên theo quy ước của nhóm: tên tệp, đường dẫn route, tên hàm xử lý route.
// Chạy: node scripts/check_names.js (npm run check gọi sau khi chạy test). Sai thì in từng chỗ, mã thoát 1.
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const FILE_NAME = /^[a-z0-9]+(_[a-z0-9]+)*(\\.test)?\\.js$/;
const ROUTE_SEGMENT = /^([a-z0-9]+(-[a-z0-9]+)*|:[a-z]+)$/;
const problems = [];

function listJsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const p = \`\${dir}/\${entry.name}\`;
    if (entry.isDirectory()) out.push(...listJsFiles(p));
    else if (entry.name.endsWith('.js')) out.push(p);
  }
  return out;
}

const files = [...listJsFiles('src'), ...listJsFiles('test')];
for (const p of files) {
  if (!FILE_NAME.test(path.basename(p))) problems.push(\`Sai tên tệp: \${p} (chữ thường, nối bằng dấu _)\`);
}

const { routes } = require(path.join(ROOT, 'src', 'server.js'));
for (const r of routes) {
  const segments = r.path.split('/').filter(Boolean);
  if (!segments.every((s) => ROUTE_SEGMENT.test(s))) problems.push(\`Sai đường dẫn route: \${r.method} \${r.path} (chữ thường, nối bằng dấu -)\`);
  const name = r.handler && r.handler.name;
  if (!/^on[A-Z]/.test(name || '')) problems.push(\`Sai tên hàm xử lý: \${name || '(không có)'} cho \${r.method} \${r.path} (bắt đầu bằng on)\`);
}

if (problems.length) {
  for (const s of problems) console.log(s);
  console.log(\`Kiểm tên: \${problems.length} chỗ sai.\`);
  process.exit(1);
}
console.log(\`Kiểm tên: đạt (\${files.length} tệp, \${routes.length} route).\`);
`,
  'src/lib/reply.js': `// Trả kết quả cho mọi route. Thành công: { "ok": true, "data": ... }.
// Lỗi: { "ok": false, "code": "...", "message": "..." }.

function reply(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: true, data }));
}

function replyError(res, status, code, message) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: false, code, message }));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try {
        resolve(raw === '' ? {} : JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

module.exports = { reply, replyError, readBody };
`,
  'src/lib/text.js': `// Hàm chữ dùng chung cho mã thiết bị và tên người.

// Mã thiết bị chuẩn: bỏ khoảng trắng hai đầu, viết hoa (" lt-2 " thành "LT-2").
function normalizeCode(code) {
  return String(code).trim().toUpperCase();
}

// So hai mã để xếp: theo phần chữ, rồi theo số (LT-2 đứng trước LT-10).
function compareCode(a, b) {
  const [pa, na] = a.split('-');
  const [pb, nb] = b.split('-');
  if (pa !== pb) return pa < pb ? -1 : 1;
  return Number(na) - Number(nb);
}

// Hai tên người có phải một người không (không phân biệt hoa thường, khoảng trắng thừa).
function sameName(a, b) {
  const clean = (s) => String(s).trim().replace(/\\s+/g, ' ').toLowerCase();
  return clean(a) === clean(b);
}

module.exports = { normalizeCode, compareCode, sameName };
`,
  'src/routes/devices.js': `const { readDevices, writeDevices } = require('../store/device_store');
const { reply, replyError, readBody } = require('../lib/reply');
const { normalizeCode, compareCode, sameName } = require('../lib/text');

// GET /devices: mọi thiết bị, xếp theo mã; ?borrower=nam để lọc theo người đang mượn.
function onListDevices(req, res, params, url) {
  const borrower = url.searchParams.get('borrower');
  const devices = readDevices()
    .filter((d) => !borrower || (d.borrower && sameName(d.borrower, borrower)))
    .sort((a, b) => compareCode(a.code, b.code));
  reply(res, 200, devices);
}

// GET /devices/:code (mã gõ thường hay hoa đều được).
function onGetDevice(req, res, params) {
  const code = normalizeCode(params.code);
  const device = readDevices().find((d) => d.code === code);
  if (!device) return replyError(res, 404, 'DEVICE_NOT_FOUND', \`Không có thiết bị \${code}\`);
  reply(res, 200, device);
}

// POST /devices/:code/borrow với thân { "borrower": "Nam" }.
async function onBorrowDevice(req, res, params) {
  let body;
  try {
    body = await readBody(req);
  } catch {
    return replyError(res, 400, 'BAD_JSON', 'Thân yêu cầu không phải JSON');
  }
  const borrower = typeof body.borrower === 'string' ? body.borrower.trim() : '';
  if (borrower === '') return replyError(res, 400, 'BORROWER_REQUIRED', 'Thiếu tên người mượn');
  const code = normalizeCode(params.code);
  const devices = readDevices();
  const device = devices.find((d) => d.code === code);
  if (!device) return replyError(res, 404, 'DEVICE_NOT_FOUND', \`Không có thiết bị \${code}\`);
  if (device.borrower) return replyError(res, 409, 'DEVICE_BUSY', \`\${code} đang do \${device.borrower} mượn\`);
  device.borrower = borrower;
  writeDevices(devices);
  reply(res, 200, device);
}

// POST /devices/:code/return
function onReturnDevice(req, res, params) {
  const code = normalizeCode(params.code);
  const devices = readDevices();
  const device = devices.find((d) => d.code === code);
  if (!device) return replyError(res, 404, 'DEVICE_NOT_FOUND', \`Không có thiết bị \${code}\`);
  device.borrower = null;
  writeDevices(devices);
  reply(res, 200, device);
}

module.exports = { onListDevices, onGetDevice, onBorrowDevice, onReturnDevice };
`,
  'src/server.js': `const http = require('node:http');
const { replyError } = require('./lib/reply');
const devices = require('./routes/devices');

// Bảng route: đường dẫn cố định đặt trước đường dẫn có :code.
const routes = [
  { method: 'GET', path: '/devices', handler: devices.onListDevices },
  { method: 'GET', path: '/devices/:code', handler: devices.onGetDevice },
  { method: 'POST', path: '/devices/:code/borrow', handler: devices.onBorrowDevice },
  { method: 'POST', path: '/devices/:code/return', handler: devices.onReturnDevice },
];

function matchRoute(method, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const route of routes) {
    const pattern = route.path.split('/').filter(Boolean);
    if (route.method !== method || pattern.length !== parts.length) continue;
    const params = {};
    const ok = pattern.every((p, i) => {
      if (p.startsWith(':')) {
        params[p.slice(1)] = decodeURIComponent(parts[i]);
        return true;
      }
      return p === parts[i];
    });
    if (ok) return { route, params };
  }
  return null;
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const found = matchRoute(req.method, url.pathname);
    if (!found) return replyError(res, 404, 'NOT_FOUND', \`Không có \${req.method} \${url.pathname}\`);
    try {
      await found.route.handler(req, res, found.params, url);
    } catch (err) {
      replyError(res, 500, 'SERVER_ERROR', 'Lỗi máy chủ');
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => console.log(\`API thiết bị chạy ở http://localhost:\${port}\`));
}

module.exports = { createServer, routes };
`,
  'test/text.test.js': `const test = require('node:test');
const assert = require('node:assert');
const { normalizeCode, compareCode, sameName } = require('../src/lib/text');

test('normalizeCode bỏ khoảng trắng, viết hoa', () => {
  assert.strictEqual(normalizeCode(' lt-2 '), 'LT-2');
});

test('compareCode xếp LT-2 trước LT-10', () => {
  assert.deepStrictEqual(['LT-10', 'MC-1', 'LT-2'].sort(compareCode), ['LT-2', 'LT-10', 'MC-1']);
});

test('sameName không phân biệt hoa thường, khoảng trắng thừa', () => {
  assert.strictEqual(sameName('  Ngọc  Hà ', 'ngọc hà'), true);
  assert.strictEqual(sameName('Nam', 'Hà'), false);
});
`,
};
const C2_XOA = ['src/utils/reply.js', 'src/utils/text.js'];

// Thay đổi agent để lại (chưa commit): sửa src/server.js, thêm hai tệp.
const AGENT = {
  'src/routes/checkList.js': `const { readDevices } = require('../store/device_store');
const { reply } = require('../lib/reply');

// Chuẩn hóa mã thiết bị: bỏ khoảng trắng, đổi sang chữ hoa.
function cleanCode(raw) {
  return raw.replace(/\\s/g, '').toUpperCase();
}

// Thứ tự hai mã: so phần chữ trước, phần số sau.
function codeOrder(x, y) {
  const partsX = x.split('-');
  const partsY = y.split('-');
  if (partsX[0] !== partsY[0]) return partsX[0].localeCompare(partsY[0]);
  return parseInt(partsX[1], 10) - parseInt(partsY[1], 10);
}

// GET /devices/checkList?codes=lt-2,mc-1: trạng thái từng thiết bị trong danh sách, xếp theo mã.
function getCheckList(req, res, params, url) {
  const devices = readDevices();
  const codes = (url.searchParams.get('codes') || '').split(',').filter((c) => c.trim() !== '').map(cleanCode);
  const result = [...new Set(codes)].sort(codeOrder).map((code) => {
    const device = devices.find((d) => d.code === code);
    if (!device) return { code, status: 'unknown' };
    if (device.borrower) return { code, name: device.name, status: 'borrowed', borrower: device.borrower };
    return { code, name: device.name, status: 'free' };
  });
  reply(res, 200, result);
}

module.exports = { getCheckList };
`,
  'src/server.js': `const http = require('node:http');
const { replyError } = require('./lib/reply');
const devices = require('./routes/devices');
const checkList = require('./routes/checkList');

// Bảng route: đường dẫn cố định đặt trước đường dẫn có :code.
const routes = [
  { method: 'GET', path: '/devices', handler: devices.onListDevices },
  { method: 'GET', path: '/devices/checkList', handler: checkList.getCheckList },
  { method: 'GET', path: '/devices/:code', handler: devices.onGetDevice },
  { method: 'POST', path: '/devices/:code/borrow', handler: devices.onBorrowDevice },
  { method: 'POST', path: '/devices/:code/return', handler: devices.onReturnDevice },
];

function matchRoute(method, pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const route of routes) {
    const pattern = route.path.split('/').filter(Boolean);
    if (route.method !== method || pattern.length !== parts.length) continue;
    const params = {};
    const ok = pattern.every((p, i) => {
      if (p.startsWith(':')) {
        params[p.slice(1)] = decodeURIComponent(parts[i]);
        return true;
      }
      return p === parts[i];
    });
    if (ok) return { route, params };
  }
  return null;
}

function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const found = matchRoute(req.method, url.pathname);
    if (!found) return replyError(res, 404, 'NOT_FOUND', \`Không có \${req.method} \${url.pathname}\`);
    try {
      await found.route.handler(req, res, found.params, url);
    } catch (err) {
      replyError(res, 500, 'SERVER_ERROR', 'Lỗi máy chủ');
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => console.log(\`API thiết bị chạy ở http://localhost:\${port}\`));
}

module.exports = { createServer, routes };
`,
  'test/checkList.test.js': `const test = require('node:test');
const assert = require('node:assert');
const { startServer } = require('./start_server');

let api;
test.before(async () => { api = await startServer(); });
test.after(() => api.close());

test('GET /devices/checkList trả trạng thái từng mã, xếp theo mã', async () => {
  const body = await (await fetch(\`\${api.base}/devices/checkList?codes=lt-10,%20mc-1%20,LT-2,xx-9\`)).json();
  assert.deepStrictEqual(body.data.map((d) => [d.code, d.status]),
    [['LT-2', 'free'], ['LT-10', 'borrowed'], ['MC-1', 'borrowed'], ['XX-9', 'unknown']]);
});

test('GET /devices/checkList ghi người đang mượn', async () => {
  const body = await (await fetch(\`\${api.base}/devices/checkList?codes=mc-1\`)).json();
  assert.deepStrictEqual(body.data[0], { code: 'MC-1', name: 'Máy chiếu Epson', status: 'borrowed', borrower: 'Bình' });
});
`,
};

const COMMITS = [
  { message: 'API mượn thiết bị: xem, mượn, trả /devices (9 test)', date: '2026-12-02T09:00:00+07:00',
    file: C1, removeFile: [] },
  { message: 'Dọn cấu trúc: hàm dùng chung sang src/lib (upperCode thành normalizeCode), thêm npm run check (test và kiểm tên), bỏ npm run all',
    date: '2026-12-09T17:00:00+07:00', file: C2, removeFile: C2_XOA },
];

function git(folders, gitArgs, date) {
  const env = { ...process.env, GIT_AUTHOR_NAME: 'Nam', GIT_AUTHOR_EMAIL: 'nam@example.com',
    GIT_COMMITTER_NAME: 'Nam', GIT_COMMITTER_EMAIL: 'nam@example.com', GIT_CONFIG_NOSYSTEM: '1' };
  if (date) { env.GIT_AUTHOR_DATE = date; env.GIT_COMMITTER_DATE = date; }
  // Tắt ký commit cho riêng hai commit dựng sẵn, để mã commit giống nhau trên mọi máy.
  const r = spawnSync('git', ['-c', 'commit.gpgsign=false', ...gitArgs], { cwd: folders, env, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${gitArgs.join(' ')}: ${r.stderr}`);
  return r.stdout;
}

function writeFile(folders, file, content) {
  const dest = path.join(folders, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, content);
}

function removeFile(folders, file) {
  fs.rmSync(path.join(folders, file), { force: true });
  const cha = path.dirname(path.join(folders, file));
  if (fs.existsSync(cha) && fs.readdirSync(cha).length === 0) fs.rmdirSync(cha);
}

// Dựng repo. banGoc: true thì không chép thay đổi của agent (bản trước khi giao việc).
function buildRepo(folders, { baseOnly = false, printOut = true } = {}) {
  fs.mkdirSync(folders, { recursive: true });
  git(folders, ['init', '-q', '-b', 'main']);
  git(folders, ['config', 'core.autocrlf', 'false']);
  for (const c of COMMITS) {
    for (const [file, content] of Object.entries(c.file)) writeFile(folders, file, content);
    for (const file of c.removeFile) removeFile(folders, file);
    git(folders, ['add', '-A']);
    git(folders, ['commit', '-q', '-m', c.message], c.date);
  }
  if (!baseOnly) for (const [file, content] of Object.entries(AGENT)) writeFile(folders, file, content);
  if (printOut) {
    console.log(`Đã dựng repo ${path.basename(folders)}${baseOnly ? ' (bản trước khi giao việc)' : ''}:`);
    console.log(git(folders, ['log', '--oneline']).trimEnd());
    console.log(git(folders, ['status', '--short']).trimEnd());
  }
}

function main() {
  const i = process.argv.indexOf('--target');
  const folders = i > 0 ? path.resolve(process.argv[i + 1]) : path.join(__dirname, 'device-api');
  if (fs.existsSync(folders)) {
    if (!process.argv.includes('--rebuild')) {
      console.log(`Thư mục ${folders} đã có. Muốn dựng lại từ đầu (mất mọi thay đổi trong đó, kể cả AGENTS.md) thì chạy thêm --rebuild.`);
      process.exit(1);
    }
    fs.rmSync(folders, { recursive: true, force: true });
  }
  buildRepo(folders, { baseOnly: process.argv.includes('--base-only') });
}

if (require.main === module) main();
module.exports = { C1, C2, C2_XOA, AGENT, COMMITS, buildRepo };
