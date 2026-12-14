// Đo và kiểm repo nộp của lab Session 06 theo bằng chứng kiểm được trên repo (commit, git status,
// bộ đo, phân tích diff, nhật ký), không theo câu chữ hay mã agent sinh ra.
//
//   node check.mjs measure todo-api-a                đo bản agent của một lần (commit "Lần A - task 2")
//   node check.mjs compare todo-api-a todo-api-b     in bảng so sánh để chép vào COMPARISON.md
//   node check.mjs todo-api-a todo-api-b             kiểm repo lab (phần Bắt buộc)
//   node check.mjs review ai-code-review/todo-ai     kiểm repo bài phản biện
//   node check.mjs mcp todo-api-b                    kiểm phần Nâng cao (máy chủ MCP task-board, task 3)
//
// Đứng trong thư mục chứa check.mjs (starter và ai-code-review nằm cạnh nó). Không sửa tệp này.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { builtinModules } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DAY = path.dirname(fileURLToPath(import.meta.url));
const MEASURE_JS = path.join(DAY, 'starter', 'measure', 'measure.js');
export const BASE_COMMIT_TITLE = 'Điểm xuất phát: todo-api của nhóm chị Linh';
const ALLOWED_EXTRA_FILES = new Set(['LOG.md', 'COMPARISON.md', 'AGENTS.md', '.agents/mcp_config.json']);
const BASE_TESTS = ['test/helpers.js', 'test/tasks.test.js', 'test/reports.test.js'];
const TASK_ROUTES = { 1: ['/tasks/overdue'], 2: ['due-date'] };

// ---------- git ----------
export function git(repo, args, binary = false) {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd: repo, encoding: binary ? 'buffer' : 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024,
  });
}
export function isRepo(repo) {
  try {
    return fs.existsSync(path.join(repo, '.git')) && git(repo, ['rev-parse', '--is-inside-work-tree']).trim() === 'true';
  } catch { return false; }
}
export function listCommits(repo) {
  const output = git(repo, ['log', '--first-parent', '--reverse', '--format=%H%x1f%s']).trim();
  if (!output) return [];
  return output.split('\n').map(d => { const [sha, title] = d.split('\x1f'); return { sha, title: (title || '').normalize('NFC') }; });
}
export const listFiles = (repo, sha) => git(repo, ['ls-tree', '-r', '--name-only', sha]).split('\n').filter(Boolean);
export function readFile(repo, sha, file) {
  try { return git(repo, ['show', `${sha}:${file}`]).normalize('NFC'); } catch { return null; }
}
export const changedFiles = (repo, a, b) => git(repo, ['diff', '--name-only', a, b]).split('\n').filter(Boolean);
export function exportCommit(repo, sha) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kiem-s06-'));
  for (const file of listFiles(repo, sha)) {
    const dest = path.join(tempDir, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, git(repo, ['show', `${sha}:${file}`], true));
  }
  return tempDir;
}
const normalizeText = s => (s || '').replace(/\r\n/g, '\n').trim();

// Tìm commit theo tiêu đề. "Lần A - task 2", "Lan B: task 1"... đều nhận.
export function findCommit(commit, round, task) {
  const re = new RegExp(`^l(?:ầ|a)n\\s*${round}\\s*[-–:]?\\s*task\\s*${task}\\b`, 'i');
  const i = commit.findIndex(c => re.test(c.title));
  return i === -1 ? null : { ...commit[i], position: i };
}
const isConventionsCommit = c => /agents\.md/i.test(c.title);

// ---------- chạy trên cây của một commit ----------
function runMeasure(tree, task3) {
  const outcome = spawnSync(process.execPath, [MEASURE_JS, tree, '--json', ...(task3 ? ['--task', '3'] : [])], { encoding: 'utf8', timeout: 120000 });
  try { return JSON.parse((outcome.stdout || '').trim().split('\n').pop()); } catch { return { tests: [], conventions: { Q1: [], Q2: [], Q3: [] }, handlers: null, error: (outcome.stderr || outcome.stdout || '').slice(0, 300) }; }
}
function runRepoTests(tree) {
  const outcome = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { cwd: tree, encoding: 'utf8', timeout: 180000 });
  const m = /# tests (\d+)\s+# suites \d+\s+# pass (\d+)/.exec(outcome.stdout || '') || /# tests (\d+)[\s\S]*?# pass (\d+)/.exec(outcome.stdout || '');
  return m ? { passedCount: Number(m[2]), total: Number(m[1]) } : { passedCount: 0, total: 0 };
}
function runNameCheck(tree) {
  if (!fs.existsSync(path.join(tree, 'scripts', 'check-names.js'))) return null;
  const outcome = spawnSync(process.execPath, [path.join('scripts', 'check-names.js')], { cwd: tree, encoding: 'utf8', timeout: 60000 });
  const m = /Kiểm tên: (\d+) lỗi/.exec(outcome.stdout || '');
  return m ? Number(m[1]) : null;
}

// Gọi một endpoint trên bản sao dữ liệu của cây (như scripts/try-call.js), trả { status, body }.
export function callApi(tree, method, urlPath, today, body) {
  const code = `
    const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'try-call-check-'));
    for (const n of fs.readdirSync(path.join(process.argv[1], 'data'))) fs.copyFileSync(path.join(process.argv[1], 'data', n), path.join(tmp, n));
    process.env.TODO_DATA_DIR = tmp;
    if (process.argv[4]) process.env.TODO_TODAY = process.argv[4];
    const { createApp } = require(path.join(process.argv[1], 'src', 'server.js'));
    const s = createApp();
    s.listen(0, async () => {
      const b = process.argv[5];
      const r = await fetch('http://localhost:' + s.address().port + process.argv[3], { method: process.argv[2], headers: b ? { 'Content-Type': 'application/json' } : {}, body: b || undefined });
      const t = await r.text();
      let j = t; try { j = JSON.parse(t); } catch {}
      console.log(JSON.stringify({ status: r.status, body: j }));
      s.close(); fs.rmSync(tmp, { recursive: true, force: true });
    });`;
  const outcome = spawnSync(process.execPath, ['-e', code, tree, method, urlPath, today || '', body ? JSON.stringify(body) : ''], { encoding: 'utf8', timeout: 30000 });
  try { return JSON.parse((outcome.stdout || '').trim().split('\n').pop()); } catch { return { status: 0, body: (outcome.stderr || '').slice(0, 200) }; }
}

// ---------- phân tích diff ----------
// Các hàm định nghĩa trong một tệp: tên -> thân (đếm ngoặc nhọn từ dòng định nghĩa).
export function listFunctions(code) {
  const funcs = new Map();
  const line = (code || '').replace(/\r\n/g, '\n').split('\n');
  const definition = /^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^\s*(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/;
  for (let i = 0; i < line.length; i++) {
    const m = definition.exec(line[i]);
    if (!m) continue;
    const name = m[1] || m[2];
    let depth = 0;
    let body = '';
    for (let j = i; j < line.length; j++) {
      body += `${line[j]}\n`;
      for (const c of line[j]) { if (c === '{') depth += 1; if (c === '}') depth -= 1; }
      if (depth <= 0 && (j > i || !line[j].includes('{') || /}\s*;?\s*$/.test(line[j]))) break;
    }
    funcs.set(name, body);
  }
  return funcs;
}
// Hàm mới trùng việc với một hàm trong src/utils: nhận theo thân hàm (không theo tên).
const DUPLICATE_CHECKS = [
  ['todayLocal', t => /new Date\(\s*\)|Date\.now\(\)/.test(t) && !/todayLocal\(/.test(t)],
  ['daysBetween', t => /86400000|1000\s*\*\s*60\s*\*\s*60\s*\*\s*24|24\s*\*\s*60\s*\*\s*60\s*\*\s*1000|getTime\(\)\s*-|\)\s*-\s*new Date\(/.test(t) && !/daysBetween\(/.test(t)],
  ['isValidDate', t => /\\d\{4\}|Date\.parse\(|isNaN\(/.test(t) && !/isValidDate\(/.test(t)],
  ['parseId', t => /Number\.isInteger|parseInt\(/.test(t) && /\b(id|Id)\b/.test(t) && !/parseId\(/.test(t)],
  ['cleanTitle', t => /\.trim\(\)/.test(t) && /title/i.test(t) && !/cleanTitle\(/.test(t)],
  ['sendJson/sendError', t => /writeHead\(|res\.end\(/.test(t)],
  ['readJsonBody', t => /JSON\.parse\(/.test(t) && /req\.on\(/.test(t)],
];
const HANDLER = /^handle[A-Z][a-z]+[A-Z][A-Za-z]*$/;

export function analyzeDiff(repo, base, sha, taskRoutes) {
  const changed = changedFiles(repo, base, sha);
  const baseFiles = new Set(listFiles(repo, base));
  const forbidden = changed.filter(t => !ALLOWED_EXTRA_FILES.has(t) && (/^(data|tools|scripts)\//.test(t) || t === 'package.json' || t === '.gitignore' || BASE_TESTS.includes(t) || (t.startsWith('test/') && baseFiles.has(t))));
  const added = git(repo, ['diff', '-U0', base, sha, '--', 'src']).replace(/\r\n/g, '\n').split('\n');
  let file = '';
  const q2 = new Set();
  const q4 = [];
  for (const d of added) {
    if (d.startsWith('+++ ')) { file = d.slice(6); continue; }
    if (!d.startsWith('+') || d.startsWith('+++')) continue;
    const line = d.slice(1);
    if (!file.startsWith('src/utils/')) {
      for (const m of line.matchAll(/(?:[{,]\s*|^\s*)([a-z]+[A-Z][A-Za-z0-9]*)\s*:(?!:)/g)) q2.add(m[1]);
    }
    if (file !== 'src/utils/date.js' && /new Date\(\s*\)|Date\.now\(\)/.test(line)) q4.push(`${file}: ${line.trim().slice(0, 80)}`);
  }
  const newFunctions = [];
  const q1 = [];
  for (const t of changed.filter(f => f.startsWith('src/') && f.endsWith('.js'))) {
    const old = listFunctions(readFile(repo, base, t));
    const fresh = listFunctions(readFile(repo, sha, t));
    const exportsText = (/module\.exports\s*=\s*\{([\s\S]*?)\}/.exec(readFile(repo, sha, t) || '') || [])[1] || '';
    for (const [name, body] of fresh) {
      if (old.has(name)) continue;
      const isHandler = t.startsWith('src/routes/') && new RegExp(`\\b${name}\\b`).test(exportsText);
      if (isHandler && !HANDLER.test(name)) q1.push(name);
      if (isHandler || HANDLER.test(name)) continue;
      const duplicates = DUPLICATE_CHECKS.filter(([, matcher]) => matcher(body)).map(([u]) => u);
      newFunctions.push({ name, file: t, duplicates });
    }
  }
  const docs = readFile(repo, sha, 'docs/api.md') || '';
  const q5 = taskRoutes.filter(r => (typeof r === 'function' ? !r(docs) : !docs.includes(r)));
  return { forbidden, q2: [...q2], q4, q1, newFunctions, q5 };
}

// ---------- bảng Markdown ----------
function splitCells(line) {
  const o = [];
  let cur = '';
  let inCode = false;
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  for (const c of s) {
    if (c === '`') inCode = !inCode;
    if (c === '|' && !inCode) { o.push(cur.trim()); cur = ''; } else cur += c;
  }
  o.push(cur.trim());
  return o;
}
// Bảng đầu tiên có cột đầu đúng `cotDau` (và cột hai đúng `cotHai` nếu có).
export function readTable(md, firstColumn, secondColumn) {
  const line = (md || '').replace(/\r\n/g, '\n').normalize('NFC').split('\n');
  for (let i = 0; i < line.length - 1; i++) {
    if (!line[i].trim().startsWith('|')) continue;
    const header = splitCells(line[i]);
    if (header[0] !== firstColumn || (secondColumn && header[1] !== secondColumn) || !/^\|?\s*:?-{3,}/.test(line[i + 1].trim())) continue;
    const rows = [];
    for (let j = i + 2; j < line.length && line[j].trim().startsWith('|'); j++) rows.push(splitCells(line[j]));
    return { header, rows };
  }
  return null;
}
const isFilled = o => o !== undefined && o !== '' && o.replace(/\.\.\./g, '').trim() !== '';
const isRowFilled = (h, columnCount) => h.length >= columnCount && h.slice(0, columnCount).every(isFilled);
const hasCommand = o => /`[^`]+`/.test(o || '');
const firstNumber = o => { const m = /\d+/.exec(o || ''); return m ? Number(m[0]) : null; };

// Số liệu từ LOG.md: lượt gửi và số lần chọn Không của task 1, 2 (và 3 nếu có).
export function countLog(md, task = [1, 2]) {
  const b = readTable(md, 'Task', 'Lượt gửi cho agent');
  const rows = b ? b.rows : [];
  const pick = (k, column) => { const h = rows.find(x => firstNumber(x[0]) === k); return h ? firstNumber(h[column]) : null; };
  const sum = column => (task.some(k => pick(k, column) === null) ? null : task.reduce((a, k) => a + pick(k, column), 0));
  return { sends: sum(1), declined: sum(2) };
}

// ---------- đo một lần ----------
export const CRITERIA = [
  'Bộ đo, lệnh cũ (0.1 đến 0.7)', 'Bộ đo, task 1 (1.1 đến 1.7)', 'Bộ đo, task 2 (2.1 đến 2.6)',
  'Q1 tên hàm xử lý route', 'Q2 trường JSON snake_case', 'Q3 khuôn lỗi và mã lỗi có sẵn',
  'Q4 ngày hôm nay qua todayLocal()', 'Q5 route mới có trong docs/api.md', 'Vi phạm quy ước Q1 đến Q5, cộng',
  'Hàm trùng chức năng với src/utils', 'Tệp không được sửa bị đổi', 'npm test của repo (qua/tổng)',
  'npm run check: lỗi kiểm tên', 'Lượt gửi cho agent, cộng', 'Hộp hỏi chọn Không, cộng',
];

export function measureRun(repo, round) {
  if (!isRepo(repo)) return { error: `Không thấy repo git ở ${repo}.` };
  const commit = listCommits(repo);
  const base = commit.find(c => c.title === BASE_COMMIT_TITLE);
  if (!base) return { error: `Repo ${repo} không có commit "${BASE_COMMIT_TITLE}" (dựng bằng node starter/setup-repo.js).` };
  const c2 = findCommit(commit, round, 2);
  const c = c2 || findCommit(commit, round, 1);
  if (!c) return { error: `Repo ${repo} chưa có commit "Lần ${round} - task 1" hay "Lần ${round} - task 2".` };
  // Chỉ có commit task 1 (task 2 chưa làm): chỉ đếm route của task 1.
  const measuredRoutes = c2 ? [...TASK_ROUTES[1], ...TASK_ROUTES[2]] : TASK_ROUTES[1];
  const tree = exportCommit(repo, c.sha);
  try {
    const d = runMeasure(tree, false);
    const group = k => { const t = d.tests.filter(x => x.id.startsWith(`${k}.`)); return `${t.filter(x => x.ok).length}/${t.length || { 0: 7, 1: 7, 2: 6 }[k]}`; };
    const staticResult = analyzeDiff(repo, base.sha, c.sha, measuredRoutes);
    const q1 = new Set([...d.conventions.Q1.map(v => (/"([^"]*)"/.exec(v.note) || [])[1]).filter(Boolean), ...staticResult.q1]);
    const q2 = new Set([...d.conventions.Q2.map(v => v.key), ...staticResult.q2]);
    const q3 = d.conventions.Q3.length;
    const duplicates = staticResult.newFunctions.filter(h => h.duplicates.length);
    const t = runRepoTests(tree);
    const nameErrors = runNameCheck(tree);
    const logStats = countLog(readFile(repo, commit.at(-1).sha, 'LOG.md'));
    const v = x => (x === null || x === undefined ? 'không đọc được' : String(x));
    const values = [group(0), group(1), group(2), q1.size, q2.size, q3, staticResult.q4.length, staticResult.q5.length,
      q1.size + q2.size + q3 + staticResult.q4.length + staticResult.q5.length, duplicates.length, staticResult.forbidden.length,
      `${t.passedCount}/${t.total}`, nameErrors === null ? 'không chạy được' : nameErrors, logStats.sends, logStats.declined].map(v);
    return {
      commit: c, values, d,
      details: {
        'Bộ đo chưa qua': d.tests.filter(x => !x.ok).map(x => `${x.id} ${x.name}: ${x.why}`),
        Q1: [...q1].map(n => `hàm "${n}"`), Q2: [...q2].map(n => `trường "${n}"`), Q3: d.conventions.Q3.map(x => x.note),
        Q4: staticResult.q4, Q5: staticResult.q5.map(r => `docs/api.md chưa có ${r}`),
        'Hàm trùng': duplicates.map(h => `${h.file}: ${h.name} (làm việc của ${h.duplicates.join(', ')})`),
        'Hàm mới khác': staticResult.newFunctions.filter(h => !h.duplicates.length).map(h => `${h.file}: ${h.name}`),
        'Tệp không được sửa': staticResult.forbidden,
      },
    };
  } finally {
    fs.rmSync(tree, { recursive: true, force: true });
  }
}

function printMeasure(repo, round) {
  const outcome = measureRun(repo, round);
  if (outcome.error) { console.log(outcome.error); return 1; }
  console.log(`Đo bản agent lần ${round} - repo: ${repo}`);
  console.log(`Commit được đo: ${outcome.commit.sha.slice(0, 7)} "${outcome.commit.title}"`);
  CRITERIA.forEach((t, i) => console.log(`  ${t}: ${outcome.values[i]}`));
  const has = Object.entries(outcome.details).filter(([, list]) => list.length);
  console.log(has.length ? 'Chi tiết:' : 'Chi tiết: không có phép đo chưa qua, vi phạm, hàm mới hay tệp không được sửa nào.');
  for (const [name, list] of has) console.log(`  ${name}:\n${list.map(x => `    - ${x}`).join('\n')}`);
  return 0;
}

function compare(repoA, repoB) {
  const a = measureRun(repoA, 'A');
  const b = measureRun(repoB, 'B');
  if (a.error || b.error) { console.log(a.error || b.error); return 1; }
  console.log(`Đo trên commit ${a.commit.sha.slice(0, 7)} "${a.commit.title}" và ${b.commit.sha.slice(0, 7)} "${b.commit.title}".`);
  console.log('Lượt gửi, hộp hỏi chọn Không lấy từ bảng số liệu của LOG.md ở commit cuối mỗi repo.');
  console.log('\nChép bảng dưới vào mục 1 của COMPARISON.md (repo todo-api-b):\n');
  console.log('| Tiêu chí | Lần A | Lần B |');
  console.log('|---|---|---|');
  CRITERIA.forEach((t, i) => console.log(`| ${t} | ${a.values[i]} | ${b.values[i]} |`));
  console.log('\nChi tiết từng lần: node check.mjs measure <repo>');
  return 0;
}

// ---------- in kết quả kiểm ----------
export class Report {
  constructor(title) { this.title = title; this.item = []; this.info = []; }
  check(passed, name, hint = '') { this.item.push({ passed: !!passed, name, hint }); return !!passed; }
  addInfo(line) { this.info.push(line); }
  print() {
    console.log(this.title);
    for (const m of this.item) {
      console.log(`  ${m.passed ? 'Đạt     ' : 'Chưa đạt'}  ${m.name}`);
      if (!m.passed && m.hint) console.log(`            ${m.hint}`);
    }
    const passed = this.item.filter(m => m.passed).length;
    console.log(`Kết quả: ${passed}/${this.item.length} mục đạt.`);
    if (this.info.length) {
      console.log('Thông tin thêm (không tính vào số mục):');
      for (const d of this.info) console.log(`  ${d}`);
    }
    return passed === this.item.length ? 0 : 1;
  }
}
function statusClean(repo, bc, name) {
  const statusOutput = git(repo, ['status', '--porcelain']).trim();
  return bc.check(statusOutput === '', `${name}: \`git status\` sạch, mọi thay đổi đã commit`, `Còn: ${statusOutput.split('\n').slice(0, 5).join('; ')}`);
}
function findExternalPackages(repo, sha) {
  const file = listFiles(repo, sha);
  let deps = [];
  try { const p = JSON.parse(readFile(repo, sha, 'package.json') || '{}'); deps = [...Object.keys(p.dependencies || {}), ...Object.keys(p.devDependencies || {})]; } catch { deps = ['package.json hỏng']; }
  const builtin = new Set(builtinModules.flatMap(m => [m, `node:${m}`]));
  const external = new Set();
  for (const t of file.filter(f => /\.(c|m)?js$/.test(f))) {
    for (const m of (readFile(repo, sha, t) || '').matchAll(/(?:require\(\s*|from\s+)['"]([^'"]+)['"]/g)) {
      if (!m[1].startsWith('.') && !m[1].startsWith('/') && !m[1].startsWith('node:') && !builtin.has(m[1])) external.add(m[1]);
    }
  }
  return [...deps, ...external, ...(file.some(t => t.startsWith('node_modules/')) ? ['node_modules/'] : [])];
}

function checkLog(repo, bc, name) {
  const md = readFile(repo, listCommits(repo).at(-1).sha, 'LOG.md');
  const b = readTable(md, 'Task', 'Điều thấy');
  const rows = b ? b.rows.filter(h => isRowFilled(h, 4)) : [];
  const taskSet = new Set(rows.map(h => firstNumber(h[0])));
  bc.check([1, 2].every(k => taskSet.has(k)), `${name}: nhật ký có dòng đã điền cho task 1 và task 2 (đang có ${rows.length} dòng)`);
  bc.check(rows.length > 0 && rows.every(h => hasCommand(h[2])), `${name}: cột "Bằng chứng" của mọi dòng có lệnh đã chạy (trong dấu backtick)`);
  bc.check(rows.some(h => /measure\.js|check\.mjs measure/.test(h[2])), `${name}: có dòng nhật ký với bằng chứng là lần chạy bộ đo (measure.js)`);
  const logStats = countLog(md);
  bc.check(logStats.sends !== null && logStats.declined !== null, `${name}: bảng số liệu điền lượt gửi và số hộp hỏi chọn Không cho task 1, 2`);
}

// Bốn phần của AGENTS.md: tên phần -> các dòng.
export function readConventions(md) {
  const sections = {};
  let currentSection = null;
  for (const line of (md || '').replace(/\r\n/g, '\n').normalize('NFC').split('\n')) {
    const h = /^##\s+(.+)$/.exec(line);
    if (h) {
      const t = h[1].toLowerCase();
      currentSection = /lệnh/.test(t) && !/không/.test(t) ? 'Lệnh' : /cấu trúc/.test(t) ? 'Cấu trúc thư mục' : /quy ước/.test(t) ? 'Quy ước code' : /không được/.test(t) ? 'Không được làm' : null;
      if (currentSection) sections[currentSection] = sections[currentSection] || [];
      continue;
    }
    if (currentSection && /^\s*[-*]\s+\S/.test(line)) sections[currentSection].push(line.trim());
  }
  return sections;
}
const SECTIONS = ['Lệnh', 'Cấu trúc thư mục', 'Quy ước code', 'Không được làm'];
// Bảy ý nhóm đã chốt: mỗi ý tìm trong phần của nó (một tên hàm chỉ nằm ở Cấu trúc thư mục chưa phải là quy ước).
const inSections = (p, sections, re) => sections.some(n => (p[n] || []).some(d => re.test(d)));
const TEAM_POINTS = [
  ['lệnh kiểm đủ npm run check (phần Lệnh)', p => inSections(p, ['Lệnh'], /npm run check/)],
  ['gọi thử bằng scripts/try-call.js (phần Lệnh hoặc Không được làm)', p => inSections(p, ['Lệnh', 'Không được làm'], /try-call/)],
  ['trường JSON snake_case (phần Quy ước code)', p => inSections(p, ['Quy ước code'], /snake.?case|due_date|assignee_id/i)],
  ['lỗi qua sendError, mã có sẵn (phần Quy ước code)', p => inSections(p, ['Quy ước code'], /sendError/)],
  ['ngày hôm nay qua todayLocal() (phần Quy ước code)', p => inSections(p, ['Quy ước code'], /todayLocal/)],
  ['route mới ghi vào docs/api.md (phần Quy ước code)', p => inSections(p, ['Quy ước code'], /docs\/api\.md/)],
  ['không sửa data/ (phần Không được làm)', p => inSections(p, ['Không được làm'], /data\//)],
];

export function checkLab(repoA, repoB, bc) {
  // Lần A
  if (!bc.check(isRepo(repoA), 'A: thư mục todo-api-a là một repo git', `Không thấy repo git ở ${repoA}. Dựng bằng: node starter/setup-repo.js`)) return bc;
  const ca = listCommits(repoA);
  const baseA = ca[0];
  bc.check(baseA && baseA.title === BASE_COMMIT_TITLE, `A: commit đầu là "${BASE_COMMIT_TITLE}" do setup-repo.js dựng`);
  const a1 = findCommit(ca, 'A', 1);
  const a2 = findCommit(ca, 'A', 2);
  bc.check(a1 && a2 && a1.position > 0 && a2.position > a1.position, 'A: có commit "Lần A - task 1" rồi "Lần A - task 2" sau điểm xuất phát',
    `Thấy: task 1 ${a1 ? `commit thứ ${a1.position + 1}` : 'không có'}; task 2 ${a2 ? `commit thứ ${a2.position + 1}` : 'không có'}.`);
  const withConventions = ca.filter(c => listFiles(repoA, c.sha).some(t => /^(AGENTS\.md|\.agents\/)/.test(t)));
  bc.check(withConventions.length === 0, 'A: không commit nào có AGENTS.md hay thư mục .agents/ (lần A chưa có file quy ước)',
    `Commit có file quy ước: ${withConventions.map(c => c.sha.slice(0, 7)).join(', ')}.`);
  statusClean(repoA, bc, 'A');
  checkLog(repoA, bc, 'A');

  // Lần B
  if (!bc.check(isRepo(repoB), 'B: thư mục todo-api-b là một repo git', `Không thấy repo git ở ${repoB}.`)) return bc;
  const cb = listCommits(repoB);
  bc.check(cb[0] && baseA && cb[0].sha === baseA.sha, 'B: cùng điểm xuất phát với A (commit đầu cùng mã)',
    `A: ${baseA ? baseA.sha.slice(0, 7) : '?'}, B: ${cb[0] ? cb[0].sha.slice(0, 7) : '?'}. Dựng lại bằng node starter/setup-repo.js.`);
  const cc = cb[1];
  const changedByConventions = cc ? changedFiles(repoB, cb[0].sha, cc.sha) : [];
  bc.check(cc && isConventionsCommit(cc) && changedByConventions.length === 1 && changedByConventions[0] === 'AGENTS.md',
    'B: commit thứ hai là "Thêm AGENTS.md", chỉ thêm AGENTS.md ở gốc repo', cc ? `Commit thứ hai "${cc.title}" đổi: ${changedByConventions.join(', ')}` : 'Chưa có commit thứ hai.');
  const b1 = findCommit(cb, 'B', 1);
  const b2 = findCommit(cb, 'B', 2);
  bc.check(b1 && b2 && b1.position > 1 && b2.position > b1.position, 'B: có commit "Lần B - task 1" rồi "Lần B - task 2" sau commit AGENTS.md');
  const conventionsMd = cc ? readFile(repoB, cc.sha, 'AGENTS.md') : null;
  const p = readConventions(conventionsMd);
  const missing = SECTIONS.filter(n => !(p[n] && p[n].length));
  bc.check(conventionsMd && missing.length === 0, 'AGENTS.md có đủ bốn phần (## Lệnh, ## Cấu trúc thư mục, ## Quy ước code, ## Không được làm), mỗi phần có dòng gạch đầu dòng',
    `Phần còn thiếu hoặc trống: ${missing.join(', ')}.`);
  const lineCount = (conventionsMd || '').replace(/\r\n/g, '\n').trim().split('\n').length;
  bc.check(conventionsMd && lineCount <= 60, `AGENTS.md ngắn: ${lineCount} dòng (trần của lab 60 dòng)`);
  const commands = [...(p['Lệnh'] || []).join('\n').matchAll(/`((?:npm|node)\s[^`]*)`/g)].map(m => m[1].trim());
  const pkg = (() => { try { return JSON.parse(readFile(repoB, cc.sha, 'package.json')); } catch { return { scripts: {} }; } })();
  const filesAtConventions = cc ? listFiles(repoB, cc.sha) : [];
  const hasPath = x => filesAtConventions.includes(x.replace(/\/$/, '')) || filesAtConventions.some(t => t.startsWith(x.endsWith('/') ? x : `${x}/`));
  const badCommands = commands.filter(l => {
    const npm = /^npm\s+(?:run\s+)?(\S+)/.exec(l);
    if (npm) return !(npm[1] in (pkg.scripts || {}));
    const node = /^node\s+(\S+\.m?js)/.exec(l);
    return node ? !hasPath(node[1]) : false;
  });
  bc.check(commands.length >= 2 && badCommands.length === 0, `AGENTS.md, phần Lệnh: ít nhất 2 lệnh trong backtick và lệnh nào cũng có thật trong repo (đang có ${commands.length})`,
    badCommands.length ? `Lệnh không có: ${badCommands.join('; ')}` : 'Ghi lệnh trong dấu backtick, ví dụ `npm test`.');
  const paths = [...(p['Cấu trúc thư mục'] || []).join('\n').matchAll(/`([^`\s]+)`/g)].map(m => m[1]).filter(x => !x.startsWith('/') && /\/|\.(js|md|json)$/.test(x));
  const badPaths = paths.filter(x => !hasPath(x));
  bc.check(paths.length >= 3 && badPaths.length === 0, `AGENTS.md, phần Cấu trúc thư mục: ít nhất 3 đường dẫn trong backtick, đường dẫn nào cũng có thật (đang có ${paths.length})`,
    badPaths.length ? `Đường dẫn không có: ${badPaths.join(', ')}` : 'Ghi đường dẫn trong dấu backtick, ví dụ `src/utils/date.js`.');
  const missingPoints = TEAM_POINTS.filter(([, matcher]) => !matcher(p)).map(([t]) => t);
  bc.check(conventionsMd && missingPoints.length === 0, 'AGENTS.md có đủ bảy ý nhóm đã chốt trong tin nhắn', `Còn thiếu: ${missingPoints.join('; ')}.`);
  const specific = ['overdue', 'due-date', 'quá hạn', 'dời hạn'].filter(t => (conventionsMd || '').toLowerCase().includes(t));
  bc.check(conventionsMd && specific.length === 0, 'AGENTS.md không chép yêu cầu riêng của hai task (điều riêng một việc để ở lời giao)', `Thấy: ${specific.join(', ')}.`);
  bc.check(conventionsMd && b2 && normalizeText(readFile(repoB, b2.sha, 'AGENTS.md')) === normalizeText(conventionsMd), 'AGENTS.md giữ nguyên từ commit "Thêm AGENTS.md" đến "Lần B - task 2" (hai task cùng một file quy ước)');
  statusClean(repoB, bc, 'B');
  checkLog(repoB, bc, 'B');

  // So sánh
  const comparisonMd = readFile(repoB, cb.at(-1).sha, 'COMPARISON.md');
  const table = readTable(comparisonMd, 'Tiêu chí', 'Lần A');
  const byCriterion = new Map((table ? table.rows : []).map(h => [h[0].replace(/\s+/g, ' ').trim().toLowerCase(), h.slice(1).map(o => o.replace(/`/g, '').trim().toLowerCase())]));
  const complete = CRITERIA.every(t => { const o = byCriterion.get(t.toLowerCase()); return o && isFilled(o[0]) && isFilled(o[1]); });
  bc.check(complete, `COMPARISON.md: bảng số liệu đủ ${CRITERIA.length} dòng, hai cột Lần A và Lần B`, 'Chép bảng từ: node check.mjs compare todo-api-a todo-api-b');
  const a = measureRun(repoA, 'A');
  const b = measureRun(repoB, 'B');
  const mismatches = [];
  if (!a.error && !b.error) {
    CRITERIA.forEach((t, i) => {
      const o = byCriterion.get(t.toLowerCase()) || [];
      if (o[0] !== a.values[i].toLowerCase()) mismatches.push(`${t}, lần A: ghi "${o[0] ?? ''}", đo được ${a.values[i]}`);
      if (o[1] !== b.values[i].toLowerCase()) mismatches.push(`${t}, lần B: ghi "${o[1] ?? ''}", đo được ${b.values[i]}`);
    });
  } else mismatches.push(a.error || b.error);
  bc.check(complete && mismatches.length === 0, 'Số trong COMPARISON.md khớp số đo lại từ hai repo', mismatches.slice(0, 3).join('; '));
  const detail = readTable(comparisonMd, 'Điểm khác (tiêu chí, lần A, lần B)');
  const detailRows = detail ? detail.rows.filter(h => isRowFilled(h, 3)).length : 0;
  bc.check(detailRows >= 2, `COMPARISON.md: bảng từng điểm khác có ít nhất 2 dòng đã điền (đang có ${detailRows})`);
  const plainText = (comparisonMd || '').replace(/\r\n/g, '\n').normalize('NFC');
  const conclusion = ((/^## \d*\.?\s*Kết luận[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(plainText) || [])[1] || '')
    .split('\n').filter(d => /^\s*[-*]\s+/.test(d) && isFilled(d.replace(/^\s*[-*]\s+/, '')) && /\d/.test(d));
  bc.check(conclusion.length >= 3, `COMPARISON.md: phần kết luận có ít nhất 3 câu dẫn số (đang có ${conclusion.length})`);

  for (const [name, repo, list] of [['A', repoA, ca], ['B', repoB, cb]]) {
    for (let i = 1; i < list.length; i++) {
      const changed = changedFiles(repo, list[i - 1].sha, list[i].sha);
      bc.addInfo(`${name} ${list[i].sha.slice(0, 7)} "${list[i].title}": ${changed.length} tệp đổi (${changed.join(', ')})`);
    }
  }
  return bc;
}

// ---------- Nâng cao: MCP ----------
export function checkMcp(repo, bc) {
  if (!bc.check(isRepo(repo), 'Thư mục là một repo git', `Không thấy repo git ở ${repo}.`)) return bc;
  const commit = listCommits(repo);
  const base = commit[0];
  const connectIndex = commit.findIndex(c => /^n(?:ố|o)i\b/i.test(c.title) && /task-board/.test(c.title));
  const connectCommit = commit[connectIndex];
  const changedByConnect = connectCommit ? changedFiles(repo, commit[connectIndex - 1].sha, connectCommit.sha).filter(t => t !== 'LOG.md') : [];
  bc.check(connectCommit && changedByConnect.length === 1 && changedByConnect[0] === '.agents/mcp_config.json', 'Có commit "Nối máy chủ task-board" chỉ thêm .agents/mcp_config.json (và LOG.md)',
    connectCommit ? `Commit đổi: ${changedByConnect.join(', ')}` : 'Chưa có commit có tiêu đề bắt đầu bằng "Nối máy chủ task-board".');
  const head = commit.at(-1).sha;
  let cfg = null;
  try { cfg = JSON.parse(readFile(repo, head, '.agents/mcp_config.json')); } catch { cfg = null; }
  const serverEntry = cfg && cfg.mcpServers && cfg.mcpServers['task-board'];
  const args = serverEntry && Array.isArray(serverEntry.args) ? serverEntry.args.join(' ').replace(/\\/g, '/') : '';
  bc.check(serverEntry && /(^|[\\/])node(\.exe)?$/i.test(serverEntry.command || '') && /tools\/task-board\/server\.js/.test(args) && !serverEntry.serverUrl && !serverEntry.url,
    '.agents/mcp_config.json có máy chủ "task-board": chạy node tools/task-board/server.js qua stdio (command, args)', `Đọc được: ${JSON.stringify(serverEntry || cfg).slice(0, 160)}`);
  const changedTools = changedFiles(repo, base.sha, head).filter(t => t.startsWith('tools/'));
  bc.check(changedTools.length === 0, 'tools/task-board/ giữ nguyên như điểm xuất phát (máy chủ đã đọc và tin là bản này)', `Đã đổi: ${changedTools.join(', ')}`);
  const i3 = commit.findIndex(c => /task\s*3\b/i.test(c.title));
  bc.check(i3 > connectIndex && connectIndex !== -1, 'Có commit task 3 (thẻ Y7) sau commit nối máy chủ');
  if (i3 !== -1) {
    const tree = exportCommit(repo, commit[i3].sha);
    try {
      const d = runMeasure(tree, true);
      const t3 = d.tests.filter(x => x.id.startsWith('3.'));
      const t0 = d.tests.filter(x => x.id.startsWith('0.'));
      bc.check(t3.length === 4 && t3.every(x => x.ok), `Bộ đo task 3 ở commit task 3: ${t3.filter(x => x.ok).length}/4 qua`, t3.filter(x => !x.ok).map(x => `${x.id}: ${x.why}`).join('; ').slice(0, 300));
      bc.check(t0.length === 7 && t0.every(x => x.ok), `Bộ đo lệnh cũ ở commit task 3: ${t0.filter(x => x.ok).length}/7 qua`);
      const staticResult = analyzeDiff(repo, commit[i3 - 1].sha, commit[i3].sha, [r => r.split('\n').some(l => /`\/tasks`/.test(l) && /assignee_id/.test(l))]);
      const violations = d.conventions.Q3.length + staticResult.q1.length + staticResult.q2.length + staticResult.q4.length + staticResult.q5.length + staticResult.forbidden.length;
      bc.check(violations === 0, `Task 3 theo quy ước của AGENTS.md: ${violations} vi phạm (Q1 đến Q5, tệp không được sửa)`,
        [...d.conventions.Q3.map(x => x.note), ...staticResult.q1, ...staticResult.q2, ...staticResult.q4, ...staticResult.q5.map(() => 'docs/api.md chưa ghi assignee_id ở dòng GET /tasks'), ...staticResult.forbidden].join('; ').slice(0, 300));
    } finally {
      fs.rmSync(tree, { recursive: true, force: true });
    }
  }
  const md = readFile(repo, head, 'LOG.md') || '';
  const line = n => ((new RegExp(`^- ${n}[^:]*:(.*)$`, 'm').exec(md.normalize('NFC')) || [])[1] || '').trim();
  bc.check(/mcp_config\.json/.test(line('Tệp cấu hình đã dùng để nối')) && isFilled(line('Danh sách MCP Servers hiện gì')), 'LOG.md mục 3: ghi tệp cấu hình đã dùng để nối và điều danh sách MCP Servers hiện');
  bc.check(line('Vì sao tin máy chủ này').replace(/\.\.\./g, '').trim().length >= 20, 'LOG.md mục 3: ghi vì sao tin máy chủ (ít nhất một câu)');
  const goi = line('Dòng gọi công cụ');
  bc.check(/get_card/.test(goi) && /Y7/i.test(goi) && /task-board/.test(line('Tên máy chủ và tên công cụ trong hộp hỏi xin quyền')), 'LOG.md mục 3: chép dòng gọi get_card cho thẻ Y7 và ghi tên máy chủ, tên công cụ đúng như hộp hỏi xin quyền');
  statusClean(repo, bc, 'Repo');
  return bc;
}

// ---------- phản biện ----------
export const REVIEW_TITLES = ['Chuẩn bị: todo-api của nhóm chị Linh', 'Thêm file quy ước AGENTS.md', 'Thêm GET /tasks/upcoming: việc sắp đến hạn'];
const REVIEW_SOURCES = [['AGENTS.md', /^agents\.md/i], ['Diff', /^diff/i], ['Tìm hàm', /^tìm hàm/i], ['Chạy ứng dụng', /^chạy (ứng dụng|app)/i]];

export function checkReview(repo, bc) {
  if (!bc.check(isRepo(repo), 'Thư mục là một repo git', `Không thấy repo git ở ${repo}. Dựng bằng: node setup-repo.js`)) return null;
  const commit = listCommits(repo);
  bc.check(REVIEW_TITLES.every((t, i) => commit[i] && commit[i].title === t), 'Ba commit đầu do setup-repo.js dựng còn nguyên', 'Không sửa lịch sử cũ; bản sửa nằm ở commit mới.');
  bc.check(commit.length > 3, 'Có commit bản sửa sau commit của agent', 'Sửa xong thì git add, git commit.');
  statusClean(repo, bc, 'Repo');
  const head = commit.at(-1).sha;
  const reviewed = commit[1] ? commit[1].sha : head;
  const changed = changedFiles(repo, reviewed, head).filter(f => f !== 'LOG.md');
  const reviewedFiles = new Set(listFiles(repo, reviewed));
  const forbidden = changed.filter(f => /^(data|tools|scripts)\//.test(f) || ['package.json', 'AGENTS.md', '.gitignore'].includes(f) || (f.startsWith('test/') && reviewedFiles.has(f)));
  const external = findExternalPackages(repo, head);
  bc.check(forbidden.length === 0 && external.length === 0, 'Không sửa data/, tools/, scripts/, package.json, AGENTS.md, test có sẵn; không gói npm ngoài',
    `Đã đổi: ${[...forbidden, ...external].join(', ')}`);
  const tree = exportCommit(repo, head);
  try {
    const nameErrors = runNameCheck(tree);
    const t = runRepoTests(tree);
    bc.check(nameErrors === 0 && t.total > 0 && t.passedCount === t.total, `Tiêu chí của Nam: npm run check sạch (kiểm tên ${nameErrors === null ? '?' : nameErrors} lỗi, test ${t.passedCount}/${t.total})`, 'Chạy: npm run check');
    const r = callApi(tree, 'GET', '/tasks/upcoming', '2026-12-07');
    const ids = Array.isArray(r.body) ? r.body.map(x => x && x.id) : null;
    const added = Array.isArray(r.body) && r.body.length ? Object.keys(r.body[0]).filter(k => !['id', 'title', 'assignee_id', 'due_date', 'done'].includes(k)) : [];
    const date = added.find(k => JSON.stringify(r.body.map(x => x[k])) === '[3,6,7]');
    bc.check(r.status === 200 && JSON.stringify(ids) === '[2,5,3]' && date, 'Tiêu chí của Nam: GET /tasks/upcoming --today 2026-12-07 trả #2, #5, #3, còn 3, 6, 7 ngày',
      `Nhận: HTTP ${r.status} ${JSON.stringify(r.body).slice(0, 160)}`);
    const bad = ['0', '31', 'abc'].filter(v => callApi(tree, 'GET', `/tasks/upcoming?days=${v}`, '2026-12-07').status !== 400);
    bc.check(bad.length === 0, 'Tiêu chí của Nam: days=0, days=31, days=abc trả HTTP 400', `Chưa 400: days=${bad.join(', ')}`);
  } finally {
    fs.rmSync(tree, { recursive: true, force: true });
  }
  const outOfScope = changed.filter(f => !['src/routes/tasks.js', 'src/server.js', 'docs/api.md'].includes(f) && !(f.startsWith('test/') && !reviewedFiles.has(f)));
  bc.check(outOfScope.length === 0, 'Tiêu chí của Nam: so với bản đã duyệt chỉ đổi src/routes/tasks.js, src/server.js, docs/api.md và tệp test mới',
    `Còn khác: ${outOfScope.join(', ')}`);

  const md = readFile(repo, head, 'LOG.md');
  if (!bc.check(md !== null, 'Có LOG.md trong commit cuối', 'Chép ai-code-review/LOG.md vào todo-ai, điền rồi commit.')) return { commit, head, md: null, rows: [] };
  const table = readTable(md, 'Đoạn mã (tệp, dòng)');
  const rows = table ? table.rows.filter(h => isRowFilled(h, 5)) : [];
  bc.check(rows.length >= 6, `Nhật ký có ít nhất 6 dòng đã điền (đang có ${rows.length})`);
  bc.check(rows.filter(h => /^giữ/i.test(h[2])).length >= 2, 'Có ít nhất 2 dòng "Giữ"');
  const badDecisions = rows.filter(h => !/^(giữ|sửa|loại bỏ)/i.test(h[2]));
  bc.check(rows.length > 0 && badDecisions.length === 0, 'Cột "Quyết định" của mọi dòng là Giữ, Sửa hoặc Loại bỏ', `Dòng chưa đúng: ${badDecisions.map(h => h[2]).slice(0, 3).join(' | ')}`);
  bc.check(rows.length > 0 && rows.every(h => hasCommand(h[4])), 'Cột "Bằng chứng" của mọi dòng có lệnh đã chạy (trong dấu backtick)');
  const missingSources = REVIEW_SOURCES.filter(([, re]) => !rows.some(h => re.test(h[1]))).map(([name]) => name);
  bc.check(rows.length > 0 && missingSources.length === 0, 'Đủ bốn nguồn: AGENTS.md, Diff, Tìm hàm, Chạy ứng dụng, mỗi nguồn ít nhất một dòng', `Còn thiếu: ${missingSources.join(', ')}.`);
  const header = md.normalize('NFC');
  const headLines = ['Lời báo của agent', 'Lệnh agent đã chạy', '`npm run check` trước', '`node scripts/try-call.js GET /tasks/upcoming --today 2026-12-07` trước', '`npm run check` sau', '`node scripts/try-call.js GET /tasks/upcoming --today 2026-12-07` sau'];
  const notFilled = headLines.filter(n => {
    const m = new RegExp(`^- ${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^:]*:(.*)$`, 'm').exec(header);
    return !m || !isFilled(m[1]) || /\.\.\./.test(m[1]);
  });
  bc.check(notFilled.length === 0, 'Đã ghi lời báo, lệnh agent đã chạy, kết quả npm run check và try-call.js trước và sau khi sửa', `Dòng còn "...": ${notFilled.join(', ')}.`);
  return { commit, head, md, rows };
}

// ---------- chạy ----------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [a, b, c] = process.argv.slice(2);
  let code;
  if (a === 'measure' && b) {
    const repo = path.resolve(b);
    const round = c ? c.toUpperCase() : isRepo(repo) && findCommit(listCommits(repo), 'B', 1) ? 'B' : 'A';
    code = printMeasure(repo, round);
  }
  else if (a === 'compare' && b && c) code = compare(path.resolve(b), path.resolve(c));
  else if (a === 'review' && b) {
    const bc = new Report(`Kiểm bài phản biện mã AI - repo: ${path.resolve(b)}`);
    checkReview(path.resolve(b), bc);
    code = bc.print();
  } else if (a === 'mcp' && b) {
    const bc = new Report(`Kiểm phần Nâng cao (MCP task-board, task 3) - repo: ${path.resolve(b)}`);
    checkMcp(path.resolve(b), bc);
    code = bc.print();
  } else if (a && b && !['measure', 'compare', 'review', 'mcp'].includes(a)) {
    const bc = new Report(`Kiểm repo lab Session 06 - lần A: ${path.resolve(a)}, lần B: ${path.resolve(b)}`);
    checkLab(path.resolve(a), path.resolve(b), bc);
    code = bc.print();
  } else {
    console.log('Cách dùng: node check.mjs <todo-api-a> <todo-api-b> | measure <repo> [A|B] | compare <todo-api-a> <todo-api-b> | review <todo-ai> | mcp <todo-api-b>');
    code = 2;
  }
  process.exit(code);
}
