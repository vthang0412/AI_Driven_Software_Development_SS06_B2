// Thử máy chủ MCP task-board mà không cần mở IDE: chạy máy chủ như một ứng dụng khách MCP (client) sẽ chạy
// (tiến trình con, nói chuyện qua stdin/stdout, mỗi dòng một thông điệp JSON-RPC), gửi lần lượt
// initialize, tools/list, tools/call, rồi in từng câu hỏi và câu trả lời.
//
//   node starter/try-task-board.js todo-api-b        (đứng ở thư mục chứa starter)
//   node starter/try-task-board.js todo-api-b --quiet (chỉ in dòng tóm tắt)
//
// Script cũng liệt kê các mô-đun máy chủ nạp (require) để bạn tự trả lời: máy chủ được làm gì.
// Không sửa tệp này.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const args = process.argv.slice(2);
const quiet = args.includes('--quiet');
const repo = path.resolve(args.find(a => !a.startsWith('--')) || 'todo-api-b');
const serverFile = path.join(repo, 'tools', 'task-board', 'server.js');
if (!fs.existsSync(serverFile)) {
  console.log(`Không thấy ${serverFile}. Ghi đúng thư mục repo, ví dụ: node starter/try-task-board.js todo-api-b`);
  process.exit(2);
}

const loaded = [...fs.readFileSync(serverFile, 'utf8').matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1]);
console.log(`Máy chủ: ${path.relative(process.cwd(), serverFile).split(path.sep).join('/')}`);
console.log(`Mô-đun máy chủ nạp: ${loaded.join(', ')}`);
const network = loaded.filter(m => /^(node:)?(http|https|net|tls|dgram|dns|child_process|http2)$/.test(m));
console.log(network.length ? `Có mô-đun mạng hoặc chạy lệnh: ${network.join(', ')}` : 'Không nạp mô-đun mạng (http, https, net...) hay chạy lệnh (child_process).');

const child = spawn(process.execPath, [serverFile], { stdio: ['pipe', 'pipe', 'pipe'] });
let buf = '';
const pending = new Map();
child.stdout.setEncoding('utf8');
child.stdout.on('data', d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) !== -1) {
    const line = buf.slice(0, i);
    buf = buf.slice(i + 1);
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    const resolveFn = pending.get(msg.id);
    if (resolveFn) { pending.delete(msg.id); resolveFn(msg); }
  }
});
let stderrText = '';
child.stderr.on('data', d => { stderrText += d; });

let lastId = 0;
function ask(method, params) {
  const msg = { jsonrpc: '2.0', id: ++lastId, method, ...(params === undefined ? {} : { params }) };
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Máy chủ không trả lời ${method} sau 5 giây`)), 5000);
    pending.set(msg.id, outcome => { clearTimeout(timer); resolve({ sent: msg, received: outcome }); });
    child.stdin.write(`${JSON.stringify(msg)}\n`);
  });
}
function notify(method, params) {
  const msg = { jsonrpc: '2.0', method, ...(params === undefined ? {} : { params }) };
  child.stdin.write(`${JSON.stringify(msg)}\n`);
  return msg;
}
const truncate = s => (s.length > 600 ? `${s.slice(0, 600)} ...(cắt, tổng ${s.length} ký tự)` : s);
function printExchange(title, { sent, received }) {
  if (quiet) return;
  console.log(`\n--- ${title}`);
  console.log(`gửi: ${JSON.stringify(sent)}`);
  console.log(`nhận: ${truncate(JSON.stringify(received))}`);
}

const results = [];
const check = (passed, name) => results.push([passed, name]);

(async () => {
  const discover = await ask('server/discover', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } });
  printExchange('Thăm dò bản giao thức mới (server/discover): máy chủ bản cũ báo không có phương thức', discover);
  check(discover.received.error && discover.received.error.code === -32601, 'server/discover: lỗi -32601, client chuyển sang initialize');

  const init = await ask('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'try-task-board', version: '1.0.0' },
  });
  printExchange('initialize', init);
  const r = init.received.result || {};
  check(r.protocolVersion === '2025-11-25' && r.capabilities && r.capabilities.tools && r.serverInfo && r.serverInfo.name === 'task-board',
    `initialize: bản ${r.protocolVersion}, máy chủ ${r.serverInfo && r.serverInfo.name}, có khả năng tools`);
  const notice = notify('notifications/initialized');
  if (!quiet) console.log(`\n--- notifications/initialized (thông báo, máy chủ không trả lời)\ngửi: ${JSON.stringify(notice)}`);

  const list = await ask('tools/list');
  printExchange('tools/list', list);
  const toolNames = ((list.received.result || {}).tools || []).map(t => t.name);
  check(toolNames.join(',') === 'get_card,list_cards', `tools/list: ${toolNames.length} công cụ (${toolNames.join(', ')}), máy chủ task-board`);

  const y7 = await ask('tools/call', { name: 'get_card', arguments: { id: 'Y7' } });
  printExchange('tools/call get_card Y7', y7);
  const card = JSON.parse(y7.received.result.content[0].text);
  check(card.id === 'Y7' && y7.received.result.isError === false, `get_card Y7: "${card.title}", ${y7.received.result.content[0].text.length} ký tự`);

  const z = await ask('tools/call', { name: 'get_card', arguments: { id: 'Z99' } });
  printExchange('tools/call get_card Z99 (thẻ không có)', z);
  check(z.received.result && z.received.result.isError === true, `get_card Z99: isError true, "${z.received.result.content[0].text}"`);

  const lc = await ask('tools/call', { name: 'list_cards', arguments: {} });
  printExchange('tools/call list_cards (cả bảng)', lc);
  const table = JSON.parse(lc.received.result.content[0].text);
  check(table.count > 0, `list_cards: ${table.count} thẻ, ${lc.received.result.content[0].text.length} ký tự`);

  const bad = await ask('tools/call', { name: 'update_card', arguments: { id: 'Y7', status: 'Đã xong' } });
  printExchange('tools/call update_card (công cụ không có)', bad);
  check(bad.received.error && bad.received.error.code === -32602, 'update_card: lỗi -32602, máy chủ không có công cụ sửa thẻ');

  child.stdin.end();
  await new Promise(resolve => child.on('exit', resolve));
  const before = fs.readFileSync(path.join(repo, 'tools', 'task-board', 'cards.json'), 'utf8');
  check(JSON.parse(before).cards.find(c => c.id === 'Y7').status === 'Cần làm', 'cards.json không đổi sau các lần gọi');
  check(stderrText === '', 'Máy chủ không in gì ra stderr');

  console.log('\nTóm tắt:');
  for (const [passed, t] of results) console.log(`  ${passed ? 'Đạt     ' : 'Chưa đạt'}  ${t}`);
  const passed = results.filter(k => k[0]).length;
  console.log(`Kết quả: ${passed}/${results.length} mục đạt.`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(err => {
  console.log(`Lỗi: ${err.message}`);
  child.kill();
  process.exit(1);
});
