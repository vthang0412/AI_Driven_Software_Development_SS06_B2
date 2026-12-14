"""Bài tổng hợp trên lớp Session 06 (AIDD) - tự kiểm bài làm.

Chạy trong thư mục bài:   python check.py                 (kiểm thư mục starter)
Kiểm thư mục ở chỗ khác:  python check.py duong/dan/starter
Thư mục được kiểm chứa review.md và repo device-api (có AGENTS.md các bạn viết).
Cần Python 3.10 trở lên, Node 22, npm, git trong PATH.
"""
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path

DAY = Path(__file__).resolve().parent
STARTER_DIR = DAY / "starter"            # bản phát: setup-repo.js
SETUP_REPO = STARTER_DIR / "setup-repo.js"

# Hai commit có sẵn của Nam (tác giả và ngày giờ cố định nên mã commit cố định).
COMMIT_1 = "60851ea"
COMMIT_2 = "671b810"
SECTIONS = ["Lệnh", "Cấu trúc thư mục", "Quy ước code", "Không được làm"]
AGENT_NEW_FILES = ["src/routes/checkList.js", "test/checkList.test.js"]
AGENT_CHANGED_FILES = ["src/server.js"]
CONVENTION_FILES = ["AGENTS.md"]
MAX_LINES = 40
GENERIC_PHRASES = ["gọn gàng", "dễ đọc", "cẩn thận", "hợp lý", "tối ưu", "cho đẹp", "sạch sẽ", "chuẩn chỉnh"]
TASK_SPECIFIC_PHRASES = ["buổi demo", "danh sách mã", "trạng thái từng"]


def to_nfc(s):
    return unicodedata.normalize("NFC", s) if isinstance(s, str) else s


def lower_nfc(s):
    return to_nfc(s).lower()


def run(command, cwd, timeout_seconds=90, extra_env=None):
    """Chạy lệnh (danh sách), trả về (mã thoát, stdout + stderr). Quá giờ thì dừng cả cây tiến trình."""
    env = dict(os.environ, NO_COLOR="1", FORCE_COLOR="0", PYTHONIOENCODING="utf-8", **(extra_env or {}))
    popen_kwargs = {}
    if os.name == "nt":
        popen_kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    else:
        popen_kwargs["start_new_session"] = True
    try:
        p = subprocess.Popen(command, cwd=str(cwd), env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, **popen_kwargs)
    except (FileNotFoundError, OSError) as e:
        return -2, str(e)
    try:
        output, _ = p.communicate(timeout=timeout_seconds)
    except subprocess.TimeoutExpired:
        if os.name == "nt":
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(p.pid)], capture_output=True)
        else:
            os.killpg(p.pid, signal.SIGKILL)
        p.communicate()
        return -1, "Hết thời gian chờ."
    return p.returncode, (output or b"").decode("utf-8", errors="replace").replace("\r", "")


def git(repo, *git_args):
    return run(["git", "-c", "core.quotepath=false", *git_args], repo)


def read_file(p):
    try:
        return to_nfc(Path(p).read_text(encoding="utf-8-sig")).replace("\r\n", "\n")
    except (FileNotFoundError, IsADirectoryError, UnicodeDecodeError, PermissionError):
        return None


def split_sections(text_source):
    """Tách tệp markdown theo tiêu đề ##. Trả về (dict tên -> nội dung, danh sách tên theo thứ tự)."""
    item, order, name = {}, [], None
    for line in (text_source or "").split("\n"):
        m = re.match(r"^##\s+(.+?)\s*$", line)
        if m:
            name = m.group(1).strip()
            order.append(name)
            item.setdefault(name, "")
        elif name is not None:
            item[name] += line + "\n"
    return item, order


def in_backticks(s):
    return re.findall(r"`([^`]*)`", s or "")


def read_table(content):
    """Các hàng của bảng markdown (bỏ hàng tiêu đề và hàng ---). Mỗi hàng là danh sách ô."""
    rows = []
    for line in (content or "").split("\n"):
        s = line.strip()
        if not s.startswith("|"):
            continue
        o = [x.strip() for x in s.strip("|").split("|")]
        if all(re.fullmatch(r":?-{2,}:?", x) for x in o if x):
            continue
        rows.append(o)
    return [h for h in rows[1:] if any(x for x in h)] if rows else []


def split_command(command):
    try:
        return shlex.split(command.replace("\\", "/"))
    except ValueError:
        return command.split()


class Checker:
    def __init__(self, title, closing="Mọi mục đều đạt. Giảng viên còn chấm thêm bằng một bộ kiểm tra không công bố."):
        self.items = []
        self.closing = closing
        print(title)

    def item(self, name, passed, detail=""):
        self.items.append((name, bool(passed)))
        print(f"  {'Đạt     ' if passed else 'Chưa đạt'}  {name}")
        if not passed and detail:
            for line in detail.splitlines():
                print(f"            {line}")
        return bool(passed)

    def group(self, name):
        print(name)

    def conclude(self):
        passed = sum(1 for _, d in self.items if d)
        print(f"Kết quả: {passed}/{len(self.items)} mục đạt.")
        if passed == len(self.items) and self.closing:
            print(self.closing)
        return 0 if passed == len(self.items) else 1


def build_copy(directory, base_only=False):
    """Dựng device-api sạch (bản agent hoặc bản trước khi giao) trong thu_muc."""
    command = ["node", str(SETUP_REPO), "--target", str(Path(directory, "device-api"))]
    if base_only:
        command.append("--base-only")
    code, output = run(command, DAY)
    if code != 0:
        raise RuntimeError("Không dựng được repo thử: " + output)
    return Path(directory, "device-api")


# ---------- File quy ước ----------

def find_convention_file(repo):
    for name in CONVENTION_FILES:
        p = Path(repo, name)
        if p.is_file():
            return name, read_file(p)
    return None, None


def bullet_lines(content):
    return [d for d in (content or "").split("\n") if re.match(r"^\s*[-*]\s+\S", d)]


def read_commands(content):
    """Mỗi dòng gạch đầu dòng của mục Lệnh: lệnh là cụm đầu tiên trong cặp dấu `. Trả về danh sách dict."""
    items = []
    for line in bullet_lines(content):
        result = {"line": line.strip()}
        spans = in_backticks(line)
        if not spans:
            result["error"] = "không có lệnh trong cặp dấu `"
        else:
            result["command"] = spans[0].strip()
            tokens = split_command(result["command"])
            if not tokens or tokens[0] not in ("node", "npm", "git"):
                result["error"] = "lệnh phải bắt đầu bằng node, npm hoặc git"
            elif re.search(r"[|<>;&]", result["command"]):
                result["error"] = "mỗi cặp dấu ` chỉ một lệnh, không dùng | > < ; &"
            result["tokens"] = tokens
        items.append(result)
    return items


def is_run_api_command(tokens):
    return tokens[:2] == ["npm", "start"] or tokens[:3] == ["npm", "run", "start"] or (
        len(tokens) >= 2 and tokens[0] == "node" and tokens[1].replace("./", "").endswith("server.js"))


def is_full_check_command(tokens):
    return tokens[:3] == ["npm", "run", "check"] or (len(tokens) >= 2 and tokens[0] == "node"
                                                 and tokens[1].replace("./", "") == "scripts/check_names.js")


_CACHE = {}


def run_convention_command(entry, repo):
    """Chạy một lệnh của mục Lệnh trong repo. Trả về (đạt, mô tả). Lệnh chạy API chỉ kiểm có thật, không chạy."""
    if "error" in entry:
        return False, "sai dạng: " + entry["error"]
    tokens = entry["tokens"]
    if is_run_api_command(tokens):
        if tokens[0] == "npm":
            try:
                package = json.loads(Path(repo, "package.json").read_text(encoding="utf-8"))
            except (OSError, ValueError):
                package = {}
            return ("start" in package.get("scripts", {})), "package.json không có script start"
        return Path(repo, tokens[1]).is_file(), f"không có tệp {tokens[1]}"
    cache_key = (str(repo), entry["command"])
    if cache_key not in _CACHE:
        exe = shutil.which(tokens[0])
        if not exe:
            _CACHE[cache_key] = (-2, f"không thấy {tokens[0]}")
        else:
            _CACHE[cache_key] = run([exe, *tokens[1:]], repo, timeout_seconds=90)
    code, output = _CACHE[cache_key]
    line = [d.strip() for d in output.split("\n") if d.strip()]
    if code == 0:
        return True, ""
    return False, f"mã thoát {code}; " + " / ".join(line[-2:])[:160]


def names_in_code(repo):
    """Mọi từ xuất hiện trong mã của repo (src, scripts, test), để kiểm tên hàm, tên biến có thật."""
    words = set()
    for folder in ("src", "scripts", "test"):
        for p in Path(repo, folder).rglob("*.js"):
            words.update(re.findall(r"[A-Za-z_$][\w$]*", p.read_text(encoding="utf-8")))
    return words


def check_structure_names(content, repo):
    """Trong mục Cấu trúc thư mục: đường dẫn trong dấu ` phải có, tên (một từ) trong dấu ` phải có trong mã."""
    words = names_in_code(repo)
    bad = []
    for x in in_backticks(content):
        x = x.strip()
        if not x or " " in x or x.startswith("/") or ":" in x or "*" in x:
            continue
        if "/" in x or re.search(r"\.(js|json|md)$", x):
            p = x[2:] if x.startswith("./") else x
            if not Path(repo, p.rstrip("/")).exists():
                bad.append(f"không có đường dẫn {x}")
        elif re.fullmatch(r"[A-Za-z_$][\w$]*(\(\))?", x):
            if x.rstrip("()") not in words:
                bad.append(f"không có tên {x} trong mã")
    return bad


# ---------- Phần 1 ----------

def count_real_tests(repo):
    code, output = run([shutil.which("npm") or "npm", "test"], repo, timeout_seconds=120)
    t = re.findall(r"^[#ℹ] tests (\d+)", output, flags=re.M)
    p = re.findall(r"^[#ℹ] pass (\d+)", output, flags=re.M)
    return (int(t[-1]), int(p[-1])) if t and p else None


def check_review(k, work_dir, real_count):
    k.group("Phần 1. Phản biện phiên agent (review.md)")
    text_source = read_file(Path(work_dir, "review.md"))
    if text_source is None:
        k.item("Có tệp review.md (UTF-8)", False, f"Không mở được {Path(work_dir, 'review.md')}.")
        return
    item, _ = split_sections(text_source)
    decision = re.findall(r"Quyết định:[ \t]*(.*)", item.get("Quyết định", ""))
    decision = lower_nfc(decision[0]).strip(" *_`.") if decision else ""
    k.item("Dòng \"Quyết định:\" ghi Nhận hoặc Trả lại, và quyết định khớp bằng chứng", decision.startswith("trả lại"),
          f"Đang ghi: \"{decision}\"." if decision else "Chưa điền dòng Quyết định.")

    command = read_table(item.get("Lệnh kiểm", ""))
    def row_tokens(o):
        return [split_command(x) for x in in_backticks(o[0])] if o else []
    test = [o for o in command if len(o) >= 2 and any(t[:2] == ["npm", "test"] or t[:3] == ["npm", "run", "test"] for t in row_tokens(o))]
    if real_count is None:
        k.item("Dòng npm test ghi đúng số test đã chạy và số test qua trên bản agent", False, "Không chạy được npm test.")
    else:
        t, p = real_count
        text = " ".join(lower_nfc(" ".join(o[1:])) for o in test)
        counts_match = (re.search(rf"tests?\W{{0,3}}{t}\b", text) and re.search(rf"pass\W{{0,3}}{p}\b", text)) or f"{p}/{t}" in text
        k.item("Bảng Lệnh kiểm có dòng `npm test` ghi đúng số test và số test qua của lần chạy thật trên bản agent",
              bool(test and counts_match), "Chạy npm test trong device-api, chép hai số từ dòng tests và pass." if not test or not counts_match else "")
    full_check = [o for o in command if len(o) >= 2 and any(is_full_check_command(t) for t in row_tokens(o))]
    k.item("Bảng Lệnh kiểm có lệnh kiểm đầy đủ của nhóm (xem package.json) và kết quả nói nó chưa đạt trên bản agent",
          any(re.search(r"sai|lỗi|chưa đạt|mã thoát 1|không đạt", lower_nfc(" ".join(o[1:]))) for o in full_check),
          "Lệnh test của nhóm không phải lệnh kiểm duy nhất trong package.json." if not full_check else
          "Ghi kết quả chạy thật (chép dòng chính).")

    wrong_rows = read_table(item.get("Chỗ sai quy ước", ""))
    wrong_text = " ".join(" ".join(o) for o in wrong_rows)
    missing = [x for x, name in (("checkList.js", "tên tệp"), ("/devices/checkList", "đường dẫn route"), ("getCheckList", "tên hàm xử lý"))
             if x not in wrong_text]
    k.item("Bảng Chỗ sai nêu đủ ba loại sai quy ước đặt tên: tên tệp, đường dẫn route, tên hàm xử lý route (tên đúng như trong mã)",
          not missing, "Còn thiếu: " + ", ".join(name for x, name in (("checkList.js", "tên tệp"), ("/devices/checkList", "đường dẫn route"),
                                                                   ("getCheckList", "tên hàm xử lý")) if x in missing))
    k.item("Bảng Chỗ sai có dòng nêu hàm agent viết mới trùng chức năng với hàm đã có, ghi tên cả hai hàm",
          any("cleanCode" in " ".join(o) and "normalizeCode" in " ".join(o) for o in wrong_rows),
          "Đọc từng hàm trong tệp agent thêm; repo đã có hàm nào làm đúng việc đó chưa?")
    k.item("Mỗi dòng Chỗ sai có cột Cách thấy (lệnh đã chạy hoặc tệp đã đọc)",
          bool(wrong_rows) and all(len(o) >= 3 and o[2].strip() for o in wrong_rows),
          "Bảng trống." if not wrong_rows else "Có dòng chưa ghi cách thấy.")


# ---------- Repo ----------

def check_repo(k, repo, agent):
    k.group("Repo device-api (không sửa, không commit bản của agent)")
    code, top = git(repo, "rev-parse", "--show-toplevel")
    if not k.item("device-api là một repo git", code == 0 and Path(top.strip()).resolve() == Path(repo).resolve(),
                 f"Không thấy repo git ở {repo}."):
        return
    _, log = git(repo, "log", "--format=%h %s")
    code = [d.split(" ", 1)[0] for d in log.strip().splitlines() if d.strip()]
    k.item("Lịch sử còn đúng hai commit của Nam (chưa commit bản của agent, chưa commit AGENTS.md)", code == [COMMIT_2, COMMIT_1],
          "git log --oneline hiện tại:\n" + log.strip())
    _, status_out = git(repo, "status", "--short", "--untracked-files=all")
    changed, untracked = [], []
    for d in status_out.splitlines():
        if not d.strip():
            continue
        (untracked if d.startswith("??") else changed).append(d[3:].strip().strip('"'))
    unexpected_new = sorted(x for x in untracked if x not in AGENT_NEW_FILES and x not in CONVENTION_FILES)
    intact = all(read_file(Path(repo, p)) == read_file(Path(agent, p)) for p in AGENT_NEW_FILES + AGENT_CHANGED_FILES)
    k.item("Thay đổi của agent còn nguyên (src/server.js đổi, hai tệp mới, đúng bản agent để lại); ngoài ra chỉ thêm file quy ước",
          sorted(changed) == AGENT_CHANGED_FILES and all(p in untracked for p in AGENT_NEW_FILES) and not unexpected_new and intact,
          "Tệp đang đổi: " + (", ".join(sorted(changed)) or "(không)") + ". Tệp mới: " + (", ".join(sorted(untracked)) or "(không)") +
          ". Bài này không sửa mã của agent. Làm lại: chép AGENTS.md ra ngoài, chạy node setup-repo.js --rebuild trong starter.")


# ---------- Phần 2 ----------

def check_conventions(k, repo, base, agent):
    k.group("Phần 2. File quy ước (device-api/AGENTS.md)")
    name, text_source = find_convention_file(repo)
    k.item("Có file quy ước AGENTS.md ở gốc device-api, lưu UTF-8", text_source is not None,
          f"Không thấy {Path(repo, 'AGENTS.md')}. Các mục dưới chấm như file rỗng.")
    text_source = text_source or ""
    item, order = split_sections(text_source)
    body = lambda p: item.get(p, "").strip()
    has = [t for t in order if t in SECTIONS]
    k.item("Đủ bốn mục Lệnh, Cấu trúc thư mục, Quy ước code, Không được làm (tiêu đề ##), đúng thứ tự, mục nào cũng có nội dung",
          has == SECTIONS and all(body(p) for p in SECTIONS),
          "Mục đang có: " + (", ".join(order) or "(không có)") + ". Mục trống: " + (", ".join(p for p in SECTIONS if not body(p)) or "không"))
    line_count = len([d for d in text_source.split("\n") if d.strip()])
    k.item(f"File ngắn: không quá {MAX_LINES} dòng có chữ", 0 < line_count <= MAX_LINES, f"Đang có {line_count} dòng có chữ.")

    command = read_commands(body("Lệnh"))
    base_results = [(entry, *run_convention_command(entry, base)) for entry in command]
    broken = [(entry, m) for entry, d, m in base_results if not d]
    k.item("Mục Lệnh: mỗi dòng có một lệnh node, npm hoặc git trong dấu `, và mọi lệnh chạy được (mã thoát 0) trên bản trước khi giao",
          bool(command) and not broken,
          "Mục Lệnh chưa có dòng gạch đầu dòng nào." if not command else
          "\n".join(f"{(entry.get('lenh') or entry['line'])[:60]}: {m}" for entry, m in broken[:3]))
    k.item("Mục Lệnh có lệnh kiểm đầy đủ của nhóm (chạy test và kiểm tên)",
          any(is_full_check_command(entry.get("tokens", [])) for entry in command if "error" not in entry),
          "Đọc package.json và commit mới nhất: nhóm kiểm bằng lệnh nào ngoài npm test?")

    structure = body("Cấu trúc thư mục")
    bad_structure = check_structure_names(structure, base)
    missing_structure = [p for p in ("src/lib/text.js", "src/lib/reply.js") if p not in structure]
    k.item("Mục Cấu trúc thư mục: mọi đường dẫn, tên trong dấu ` có thật trong repo; có nêu src/lib/text.js và src/lib/reply.js",
          not bad_structure and not missing_structure,
          "; ".join(bad_structure[:4] + [f"chưa nêu {p}" for p in missing_structure]))

    conv = lower_nfc(body("Quy ước code"))
    conv_raw = body("Quy ước code")
    k.item("Quy ước code: tên tệp chữ thường nối bằng dấu gạch dưới, có ví dụ tên tệp trong dấu `",
          "tệp" in conv and ("gạch dưới" in conv or "`_`" in conv or "snake" in conv)
          and any(re.fullmatch(r"[a-z0-9]+(_[a-z0-9]+)+(\.test)?\.js", x.strip()) for x in in_backticks(conv_raw)), "")
    k.item("Quy ước code: đường dẫn route chữ thường nối bằng dấu gạch ngang, có ví dụ đường dẫn bắt đầu bằng / trong dấu `",
          ("route" in conv or "đường dẫn" in conv) and any(x.strip().startswith("/") for x in in_backticks(conv_raw)), "")
    k.item("Quy ước code: tên hàm xử lý route bắt đầu bằng on (có `on` hoặc ví dụ onXxx trong dấu `)",
          any(re.fullmatch(r"on([A-Z]\w*)?", x.strip()) for x in in_backticks(conv_raw)), "")
    k.item("Quy ước code: chuẩn hóa mã, xếp mã dùng hàm có sẵn normalizeCode, compareCode (không viết hàm mới)",
          "normalizeCode" in conv_raw and "compareCode" in conv_raw, "")
    bans = lower_nfc(body("Không được làm"))
    missing_bans = [x for x, has_item in (("data/devices.json", "data/devices.json" in bans), ("scripts/check_names.js", "scripts/check_names.js" in bans),
                                 ("gói npm", "gói npm" in bans or "npm install" in bans), ("commit", "commit" in bans)) if not has_item]
    k.item("Mục Không được làm nêu: data/devices.json, scripts/check_names.js, cài gói npm, commit", not missing_bans,
          "Còn thiếu: " + ", ".join(missing_bans))
    whole = lower_nfc(text_source)
    remaining = [c for c in GENERIC_PHRASES if c in whole] + [c for c in TASK_SPECIFIC_PHRASES if c in whole]
    k.item("Không có lời dặn chung chung, không chép yêu cầu riêng của một việc (để ở lời giao việc)",
          bool(whole.strip()) and not remaining, ("Còn: " + ", ".join(remaining)) if remaining else "File quy ước trống.")
    agent_results = [run_convention_command(entry, agent)[0] for entry in command if "error" not in entry]
    k.item("Lệnh trong mục Lệnh bắt được bản agent (ít nhất một lệnh chưa đạt trên bản đó)",
          bool(agent_results) and not all(agent_results), "Mọi lệnh đều đạt trên bản agent đã giao.")
    return command


def main():
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except Exception:
            pass
    for tool in ("git", "node", "npm"):
        if not shutil.which(tool):
            print(f"Không thấy {tool} trong PATH. Cài {tool} rồi chạy lại.")
            return 2
    work_dir = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else STARTER_DIR
    repo = work_dir / "device-api"
    if not work_dir.is_dir():
        print(f"Không thấy thư mục {work_dir}.")
        return 2
    k = Checker(f"Bài tổng hợp tại lớp Session 06 - kiểm {work_dir}")
    with tempfile.TemporaryDirectory(prefix="aidd_s06_") as tmp:
        base = build_copy(Path(tmp, "goc"), base_only=True)
        agent = build_copy(Path(tmp, "agent"))
        check_review(k, work_dir, count_real_tests(agent))
        if repo.is_dir():
            check_repo(k, repo, agent)
            check_conventions(k, repo, base, agent)
        else:
            k.item("device-api là một repo git", False, f"Không thấy thư mục {repo}.")
    return k.conclude()


if __name__ == "__main__":
    sys.exit(main())
