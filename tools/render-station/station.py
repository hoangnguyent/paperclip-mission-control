"""Trạm render: công cụ MCP (HTTP) để agent trong container nhờ Windows chạy Blender và Remotion.

    python -I station.py <station.json>

Agent chỉ chọn tên phim, tên composition và vài tham số; mọi lệnh thật do trạm ghép. Một việc nặng mỗi lúc.
Chỉ dùng thư viện chuẩn. Thiết kế và giới hạn: README.md cùng thư mục.
"""
import hmac
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lowbox  # noqa: E402
import scene_check  # noqa: E402

NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]{0,59}$")
SCRIPT = re.compile(r"^[a-z][a-z0-9_]{0,39}\.py$")
MODE = re.compile(r"^[a-z][a-z0-9_]{0,19}$")
TIMES = re.compile(r"^\d{1,4}(\.\d{1,3})?(,\d{1,4}(\.\d{1,3})?){1,4}$")
CHANGED = 24  # lệch độ sáng (0-255) lớn hơn mức này mới tính là khác; nhỏ hơn là nhiễu nén
FRAMES = re.compile(r"^\d{1,5}(,\d{1,5}){0,63}$")
REL = re.compile(r"^[A-Za-z0-9_][A-Za-z0-9_.-]*(/[A-Za-z0-9_][A-Za-z0-9_.-]*){0,7}$")
MEDIA = {".png", ".jpg", ".jpeg", ".webp", ".mp4", ".webm", ".mov", ".glb", ".json", ".exr", ".wav", ".mp3"}
PICTURES = {".png": b"\x89PNG\r\n\x1a\n", ".jpg": b"\xff\xd8\xff", ".jpeg": b"\xff\xd8\xff"}
MAX_PICTURES, MAX_PICTURE_BYTES = 40, 16_000_000
SOURCE = {".ts", ".tsx", ".py", ".md"}
COPY_PAIRS = {("out", "public"), ("skills", "src"), ("skills", "blender"), ("src", "src"), ("blender", "blender")}
VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26")
MAX_BODY = 64 * 1024
NO_WINDOW = 0x08000000
NOISE = re.compile(r"^\s+at |^(Bundling|Rendering|Rendered|Encoded|Stitching)\b.*\d")


class Refused(Exception):
    """Yêu cầu không hợp lệ; thông điệp trả thẳng cho agent."""


def text(v, pattern, what):
    if not isinstance(v, str) or not pattern.match(v) or ".." in v:
        raise Refused(f"{what} is not valid")
    return v


def number(v, lo, hi, what):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not lo <= v <= hi:
        raise Refused(f"{what} must be between {lo} and {hi}")
    return v


def inside(root, *parts, must_exist=True):
    """Đường dẫn dưới root, không đi qua symlink hay junction (agent ghi được vào các thư mục này)."""
    p = Path(root)
    for part in "/".join(parts).split("/"):
        p = p / part
        if p.is_symlink() or p.is_junction():
            raise Refused("links are not allowed in paths")
    if not p.resolve().is_relative_to(Path(root).resolve()):
        raise Refused("path leaves the studio folder")
    if must_exist and not p.exists():
        raise Refused(f"not found: {'/'.join(parts)}")
    return p


def frame_diff(a, b, width):
    """Hai khung xám cùng cỡ: phần trăm điểm ảnh khác nhau, và khung bao vùng khác theo % khung hình."""
    if len(a) != len(b) or not a or len(a) % width:
        raise Refused("frames do not have the same size")
    height, count, left, right, top, bottom = len(a) // width, 0, width, -1, -1, -1
    for y in range(height):
        ra, rb = a[y * width:(y + 1) * width], b[y * width:(y + 1) * width]
        if ra == rb:
            continue
        xs = [x for x, (p, q) in enumerate(zip(ra, rb)) if abs(p - q) > CHANGED]
        if xs:
            count, left, right = count + len(xs), min(left, xs[0]), max(right, xs[-1])
            top, bottom = (y if top < 0 else top), y
    out = {"changed_percent": round(100 * count / len(a), 4), "changed_pixels": count}
    if count:
        out["area_percent"] = {"left": round(100 * left / width, 1), "right": round(100 * (right + 1) / width, 1),
                               "top": round(100 * top / height, 1), "bottom": round(100 * (bottom + 1) / height, 1)}
    return out


class Job:
    def __init__(self, jid, kind, label, run):
        self.id, self.kind, self.label, self.run = jid, kind, label, run
        self.status, self.note, self.outputs = "queued", "", []
        self.created, self.started, self.ended = time.time(), None, None
        self.cancel = threading.Event()
        self.log = None

    def view(self, tail=0):
        d = {"job_id": self.id, "kind": self.kind, "label": self.label, "status": self.status}
        if self.started:
            d["seconds"] = round((self.ended or time.time()) - self.started, 1)
        if self.note:
            d["note"] = self.note
        if self.outputs:
            d["outputs"] = self.outputs[:80]
            d["output_count"] = len(self.outputs)
        if tail and self.log and self.log.exists():
            with open(self.log, "rb") as f:
                f.seek(max(0, self.log.stat().st_size - 16000))
                lines = f.read().decode("utf-8", "replace").replace("\r", "\n").splitlines()
            # Bỏ dòng ngăn xếp và tiến độ: chúng che mất lỗi thật.
            d["log_tail"] = [x[:400] for x in lines if x.strip() and not NOISE.match(x)][-tail:]
        return d


class Station:
    def __init__(self, cfg):
        self.cfg = cfg
        self.studio = Path(cfg["studio"]).resolve(strict=True)
        self.state = Path(cfg["state"]).resolve(strict=True)
        self.vendor = Path(cfg["vendor"]).resolve(strict=True)
        # Thư mục tài nguyên chung của dự án (${AMC_DATA}/sources): chỉ đọc, không chép vào studio.
        self.sources = Path(cfg["sources"]).resolve(strict=True) if cfg.get("sources") else None
        self.token = Path(cfg["token_file"]).read_text(encoding="ascii").strip()
        if len(self.token) < 32:
            raise SystemExit("token must have at least 32 characters")
        for d in ("run", "logs"):
            (self.state / d).mkdir(exist_ok=True)
        self.vendor_modules = {p.stem for p in self.vendor.rglob("*.py")}
        self.jobs, self.queue, self.cv = {}, [], threading.Condition()
        self.seq = 0

    # ---------- hàng đợi ----------
    def submit(self, kind, label, run):
        with self.cv:
            if len(self.queue) >= 10:
                raise Refused("queue is full (10 jobs); wait or cancel one")
            self.seq += 1
            job = Job(f"{time.strftime('%Y%m%d-%H%M%S')}-{self.seq}", kind, label, run)
            job.log = self.state / "logs" / f"{job.id}.log"
            self.jobs[job.id] = job
            self.queue.append(job)
            self.cv.notify()
        return job.view()

    def work(self):
        while True:
            with self.cv:
                while not self.queue:
                    self.cv.wait()
                job = self.queue.pop(0)
                if job.cancel.is_set():
                    continue
                job.status = "waiting"
            try:
                self.wait_for_room(job)
                job.status, job.started = "running", time.time()
                job.run(job)
                job.status = "done"
            except Refused as e:
                job.status, job.note = "cancelled" if job.cancel.is_set() else "failed", str(e)
            except Exception as e:  # noqa: BLE001 - một việc hỏng không được làm chết trạm
                job.status, job.note = "failed", f"station error: {type(e).__name__}"
                print(f"[station] {job.id} {type(e).__name__}: {e}", flush=True)
            job.ended = time.time()
            print(f"[station] {job.id} {job.kind} {job.label} {job.status}", flush=True)

    def wait_for_room(self, job):
        need, until = self.cfg["min_free_ram_mb"], time.time() + self.cfg["wait_for_room_s"]
        while True:
            if job.cancel.is_set():
                raise Refused("cancelled")
            free, busy = lowbox.free_ram_mb(), self.other_blender()
            if free >= need and not busy:
                return
            job.note = "another Blender is running" if busy else f"only {free} MB RAM free, need {need}"
            if time.time() > until:
                raise Refused(f"gave up waiting: {job.note}")
            job.cancel.wait(5)

    @staticmethod
    def other_blender():
        r = subprocess.run(["tasklist", "/FI", "IMAGENAME eq blender.exe", "/NH"], capture_output=True,
                           creationflags=NO_WINDOW)
        return b"blender.exe" in r.stdout.lower()

    # ---------- Blender ----------
    def pictures(self, listed):
        """Ảnh dưới public/ hoặc sources/ mà cảnh được đọc: {tên file: nội dung}. Blender chỉ nhận bản chép, không thấy studio."""
        found = {}
        names = [n.strip() for n in text(listed, re.compile(r"^[^\r\n]{1,6000}$"), "images").split(",")]
        if len(names) > MAX_PICTURES:
            raise Refused(f"at most {MAX_PICTURES} images")
        for n in names:
            text(n, REL, "image path")
            if n.startswith("sources/") and self.sources:
                p = inside(self.sources, n.removeprefix("sources/"))
            else:
                p = inside(self.studio, "public", n)
            magic = PICTURES.get(p.suffix.lower())
            if not magic or not p.is_file():
                raise Refused(f"{n}: images must be .png or .jpg files under public/ or sources/")
            if p.stat().st_size > MAX_PICTURE_BYTES:
                raise Refused(f"{n} is too large")
            if p.name in found:
                raise Refused(f"two images are named {p.name}")
            found[p.name] = p.read_bytes()
            if not found[p.name].startswith(magic):
                raise Refused(f"{n} is not a real {p.suffix} picture")
        return found

    def blender_render(self, film, mode="still", script="scene.py", frames="", images=""):
        text(film, NAME, "film"), text(script, SCRIPT, "script"), text(mode, MODE, "mode")
        if frames:
            text(frames, FRAMES, "frames")
        src = inside(self.studio, "blender", film)
        inside(self.studio, "blender", film, script)
        sources = {}
        for p in src.glob("*.py"):
            inside(self.studio, "blender", film, p.name)
            if p.stat().st_size > 400_000:
                raise Refused(f"{p.name} is too large")
            sources[p.name] = p.read_text(encoding="utf-8")
        local = {Path(n).stem for n in sources}
        if local & (scene_check.MODULES | self.vendor_modules):
            raise Refused("a scene file has the name of a built-in module")
        problems = [f"{n} {x}" for n, s in sources.items() for x in scene_check.check(s, self.vendor_modules | local)]
        if problems:
            raise Refused("script rejected: " + "; ".join(problems[:12]))
        pictures = self.pictures(images) if images else {}
        # Từ đây chỉ dùng bản đã kiểm trong bộ nhớ: agent có sửa file sau đó cũng không lọt vào lượt chạy.
        return self.submit("blender", f"{film}/{script} {mode}",
                           lambda job: self.run_blender(job, film, script, mode, frames, sources, pictures))

    def run_blender(self, job, film, script, mode, frames, sources, pictures):
        box = self.state / "run" / job.id
        repo, low = box / "repo", box / "low"
        try:
            (repo / "blender" / film).mkdir(parents=True)
            for n, s in sources.items():
                (repo / "blender" / film / n).write_text(s, encoding="utf-8", newline="\n")
            (repo / "images").mkdir()
            for n, data in pictures.items():
                (repo / "images" / n).write_bytes(data)
            shutil.copytree(self.vendor, repo / "skills" / "blender-3d" / "vendor")
            for d in ("out", "tmp", "home"):
                (low / d).mkdir(parents=True)
            lowbox.allow_low_writes(low)
            root = os.environ["SystemRoot"]
            env = {"SystemRoot": root, "windir": root, "SystemDrive": os.environ.get("SystemDrive", "C:"),
                   "PATH": rf"{root}\System32;{root}", "TEMP": str(low / "tmp"), "TMP": str(low / "tmp"),
                   "USERPROFILE": str(low / "home"), "APPDATA": str(low / "home"), "LOCALAPPDATA": str(low / "home"),
                   "BLENDER_USER_RESOURCES": str(low / "home"), "PYTHONDONTWRITEBYTECODE": "1",
                   "SCENE_FRAMES": frames, "SCENE_IMAGES": str(repo / "images")}
            argv = [self.cfg["blender"], "-b", "--factory-startup", "--offline-mode", "-Y", "-t",
                    str(self.cfg["blender_threads"]), "--python-exit-code", "1", "-P",
                    str(repo / "blender" / film / script), "--", str(low / "out"), mode]
            with open(job.log, "wb") as log:
                proc = lowbox.LowProcess(argv, low, env, log, self.cfg["blender_memory_mb"])
                try:
                    self.watch(job, proc, self.cfg["blender_timeout_s"])
                    job.note = f"peak memory {proc.peak_mb()} MB"
                finally:
                    proc.close()
            job.outputs = self.collect(low / "out" / "blender" / film, film)
            if proc.returncode:
                raise Refused(f"Blender ended with code {proc.returncode}; read log_tail")
        finally:
            shutil.rmtree(box, ignore_errors=True)

    def collect(self, src, film):
        """Chép kết quả về studio/out/blender/<film>: chỉ file media thường."""
        done = []
        if not src.is_dir():
            return done
        for p in sorted(src.rglob("*")):
            rel = p.relative_to(src).as_posix()
            if p.is_symlink() or not p.is_file() or p.suffix.lower() not in MEDIA or not REL.match(rel):
                continue
            dst = inside(self.studio, "out", "blender", film, rel, must_exist=False)
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(p, dst)
            done.append(f"out/blender/{film}/{rel}")
        return done

    def watch(self, job, proc, timeout):
        until = time.time() + timeout
        while not proc.wait_step(0.5):
            if job.cancel.is_set() or time.time() > until:
                proc.kill()
                raise Refused("cancelled" if job.cancel.is_set() else f"stopped: over {timeout} s")

    # ---------- Remotion, trong container không mạng ----------
    def docker(self, job, args, timeout, capture=False):
        name = f"{self.cfg['name']}-render-{job.id}"
        (self.studio / "out").mkdir(exist_ok=True)
        shared = []
        if self.sources:
            # Chỗ gắn có sẵn trên máy thì Docker không phải tạo nó trong public/ (gắn chỉ đọc).
            (self.studio / "public" / "sources").mkdir(parents=True, exist_ok=True)
            shared = ["-v", f"{self.sources}:/app/public/sources:ro"]
        cmd = ["docker", "run", "--rm", "--name", name, "--network", "none", "--cap-drop", "ALL",
               "--security-opt", "no-new-privileges", "--memory", self.cfg["remotion_memory"], "--cpus",
               str(self.cfg["remotion_cpus"]), "--pids-limit", "1024", "--shm-size", "1g", "--init",
               "-v", f"{self.studio / 'src'}:/app/src:ro", "-v", f"{self.studio / 'public'}:/app/public:ro", *shared,
               "-v", f"{self.studio / 'out'}:/app/out", self.cfg["remotion_image"], *args]
        with open(job.log, "wb") as log:
            p = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE if capture else log,
                                 stderr=log, creationflags=NO_WINDOW)
            until = time.time() + timeout
            while True:
                try:
                    data, _ = p.communicate(timeout=0.5)
                    break
                except subprocess.TimeoutExpired:
                    if job.cancel.is_set() or time.time() > until:
                        subprocess.run(["docker", "kill", name], capture_output=True, creationflags=NO_WINDOW)
                        p.wait(30)
                        raise Refused("cancelled" if job.cancel.is_set() else f"stopped: over {timeout} s") from None
        if p.returncode:
            raise Refused(f"command ended with code {p.returncode}; read log_tail")
        return data

    def out_file(self, name, suffixes):
        text(name, REL, "output")
        if Path(name).suffix.lower() not in suffixes:
            raise Refused(f"output must end with {' or '.join(suffixes)}")
        inside(self.studio, "out", name, must_exist=False)
        return f"out/{name}"

    def video(self, path):
        text(path, REL, "path")
        if not path.startswith("out/") or Path(path).suffix.lower() not in MEDIA:
            raise Refused("path must be a media file under out/")
        inside(self.studio, path)
        return path

    def remotion_render(self, composition, output):
        text(composition, NAME, "composition")
        out = self.out_file(output, (".mp4",))

        def run(job):
            self.docker(job, ["npx", "remotion", "render", composition, out,
                              f"--concurrency={self.cfg['remotion_concurrency']}"], self.cfg["remotion_timeout_s"])
            job.outputs = [out]
        return self.submit("remotion", composition, run)

    def remotion_still(self, composition, frame, output):
        text(composition, NAME, "composition")
        number(frame, 0, 100_000, "frame")
        out = self.out_file(output, (".png", ".jpeg", ".jpg"))
        extra = [] if out.lower().endswith(".png") else ["--image-format=jpeg"]

        def run(job):
            self.docker(job, ["npx", "remotion", "still", composition, out, f"--frame={int(frame)}", *extra], 300)
            job.outputs = [out]
        return self.submit("still", f"{composition} f{int(frame)}", run)

    def typecheck(self):
        return self.submit("typecheck", "tsc", lambda job: self.docker(job, ["npx", "tsc", "--noEmit"], 300))

    def probe(self, path, compare=""):
        src = self.video(path)
        if compare:
            text(compare, TIMES, "compare")

        def run(job):
            data = self.docker(job, ["npx", "remotion", "ffprobe", "-v", "error", "-count_frames", "-show_format",
                                     "-show_streams", "-of", "json", src], 300, capture=True)
            out = str(Path(src).with_suffix(".probe.json").as_posix())
            inside(self.studio, out, must_exist=False).write_bytes(data)
            job.outputs = [out]
            if compare:
                out = str(Path(src).with_suffix(".compare.json").as_posix())
                result = self.compare(job, src, compare.split(","), json.loads(data))
                inside(self.studio, out, must_exist=False).write_text(json.dumps(result, indent=1), encoding="utf-8")
                job.outputs.append(out)
                job.note = "; ".join(f"{r['from']}s -> {r['to']}s: {r['changed_percent']}% of pixels changed" for r in result)
        return self.submit("probe", path, run)

    def compare(self, job, src, times, info):
        width = next((s["width"] for s in info.get("streams", []) if s.get("codec_type") == "video"), None)
        if not width:
            raise Refused("no video stream to compare")
        frames = []
        for t in times:
            raw = self.docker(job, ["npx", "remotion", "ffmpeg", "-v", "error", "-ss", t, "-i", src, "-frames:v", "1",
                                    "-pix_fmt", "gray", "-c:v", "rawvideo", "-f", "image2pipe", "pipe:1"], 120, capture=True)
            if not raw:
                raise Refused(f"no frame at {t} s")
            frames.append(raw)
        return [{"from": a, "to": b, **frame_diff(x, y, width)}
                for a, b, x, y in zip(times, times[1:], frames, frames[1:])]

    def video_frames(self, path, fps=1, start=0, seconds=30):
        src = self.video(path)
        number(fps, 0.2, 30, "fps"), number(start, 0, 3600, "start"), number(seconds, 0.1, 600, "seconds")
        if fps * seconds > 120:
            raise Refused("at most 120 frames per call; lower fps or seconds")
        folder = str(Path(src).with_suffix("").as_posix()) + f"-frames-{fps:g}fps-{start:g}s"

        def run(job):
            d = inside(self.studio, folder, must_exist=False)
            d.mkdir(parents=True, exist_ok=True)
            self.docker(job, ["npx", "remotion", "ffmpeg", "-y", "-ss", f"{start:g}", "-t", f"{seconds:g}", "-i", src,
                              "-r", f"{fps:g}", f"{folder}/f%04d.png"], 300)
            job.outputs = sorted(f"{folder}/{p.name}" for p in d.glob("*.png"))
        return self.submit("frames", path, run)

    # ---------- việc nhẹ, trả lời ngay ----------
    def copy_file(self, source, target):
        text(source, REL, "source"), text(target, REL, "target")
        pair = (source.split("/")[0], target.split("/")[0])
        if pair not in COPY_PAIRS:
            raise Refused("allowed copies: " + ", ".join(f"{a}/ to {b}/" for a, b in sorted(COPY_PAIRS)))
        ext = Path(source).suffix.lower()
        if Path(target).suffix.lower() != ext or ext not in MEDIA | SOURCE:
            raise Refused("source and target must have the same, known file type")
        src = inside(self.studio, source)
        dst = inside(self.studio, target, must_exist=False)
        if not src.is_file():
            raise Refused("source is not a file")
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        return {"copied": target, "bytes": dst.stat().st_size}

    def job_status(self, job_id, tail=15, wait_seconds=0):
        number(tail, 0, 60, "tail"), number(wait_seconds, 0, 240, "wait_seconds")
        job = self.jobs.get(job_id)
        if not job:
            raise Refused("unknown job_id")
        until = time.time() + wait_seconds
        while job.ended is None and not job.cancel.is_set() and time.time() < until:
            time.sleep(0.25)
        return job.view(int(tail))

    def job_cancel(self, job_id):
        job = self.jobs.get(job_id)
        if not job:
            raise Refused("unknown job_id")
        with self.cv:
            job.cancel.set()
            if job in self.queue:
                self.queue.remove(job)
                job.status, job.ended = "cancelled", time.time()
        return job.view()

    def list_jobs(self):
        return {"jobs": [j.view() for j in list(self.jobs.values())[-20:]], "free_ram_mb": lowbox.free_ram_mb()}


def tool(description, required=(), **props):
    return {"description": description, "inputSchema": {"type": "object", "properties": props,
                                                        "required": list(required), "additionalProperties": False}}


S, N = {"type": "string"}, {"type": "number"}
JOB = " Returns a job_id at once; follow it with job_status."
TOOLS = {
    "blender_render": tool("Run blender/<film>/<script> on the Windows GPU. The script gets the out folder and mode "
                           "after '--' and may write only under out/blender/<film>/. frames (e.g. '0,20,44') reaches "
                           "the script as env SCENE_FRAMES. images: comma list of .png/.jpg under public/ (e.g. "
                           "'xiangqi/png/board/rustic-pine.png') or under the shared folder /sources, written "
                           "'sources/<path>' (do not copy them); load one with bpy.data.images.load(os.path.join("
                           "os.environ['SCENE_IMAGES'], 'rustic-pine.png'))." + JOB,
                           ["film"], film=S, mode=S, script=S, frames=S, images=S),
    "remotion_render": tool("Render a Remotion composition to out/<output> (.mp4). Files of the shared folder /sources "
                            "are read in place with staticFile('sources/<path>'); do not copy them to public/." + JOB,
                            ["composition", "output"], composition=S, output=S),
    "remotion_still": tool("Render one frame of a composition to out/<output> (.png or .jpeg)." + JOB,
                           ["composition", "frame", "output"], composition=S, frame=N, output=S),
    "typecheck": tool("Run tsc on src/." + JOB),
    "probe": tool("Measure a media file under out/ (frames, duration, codec); writes <file>.probe.json. compare: 2 to 5 "
                  "times in seconds, e.g. '4,4.5,4.9'; says how many pixels changed between them and where (0% = the "
                  "picture stood still), writes <file>.compare.json." + JOB,
                  ["path"], path=S, compare=S),
    "video_frames": tool("Extract PNG frames from a video under out/ so they can be opened and looked at." + JOB,
                         ["path"], path=S, fps=N, start=N, seconds=N),
    "copy_file": tool("Copy one file inside the studio: out/ to public/, skills/ to src/ or blender/, src/ to src/, "
                      "blender/ to blender/.",
                           ["source", "target"], source=S, target=S),
    "job_status": tool("State, outputs and last log lines of a job. Set wait_seconds (up to 240) to wait for the end.", ["job_id"],
                       job_id=S, tail=N, wait_seconds=N),
    "job_cancel": tool("Stop or unqueue a job.", ["job_id"], job_id=S),
    "list_jobs": tool("Last 20 jobs and free RAM."),
}


def call_tool(station, name, args):
    spec = TOOLS.get(name)
    if not spec or not isinstance(args, dict):
        raise Refused("unknown tool")
    schema = spec["inputSchema"]
    if set(args) - set(schema["properties"]) or set(schema["required"]) - set(args):
        raise Refused(f"expected arguments: {', '.join(schema['properties']) or 'none'}")
    return getattr(station, name)(**args)


def rpc(station, msg):
    """Trả (có trả lời không, nội dung) cho một thông điệp JSON-RPC."""
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "invalid request"}}
    if "id" not in msg:
        return None
    method, params = msg["method"], msg.get("params") or {}
    reply = {"jsonrpc": "2.0", "id": msg["id"]}
    if method == "initialize":
        asked = params.get("protocolVersion")
        reply["result"] = {"protocolVersion": asked if asked in VERSIONS else VERSIONS[1],
                           "capabilities": {"tools": {}}, "serverInfo": {"name": "render-station", "version": "1.0.0"}}
    elif method == "ping":
        reply["result"] = {}
    elif method == "tools/list":
        reply["result"] = {"tools": [{"name": n, **t} for n, t in TOOLS.items()]}
    elif method == "tools/call":
        try:
            out, bad = call_tool(station, params.get("name"), params.get("arguments") or {}), False
        except Refused as e:
            out, bad = {"error": str(e)}, True
        reply["result"] = {"content": [{"type": "text", "text": json.dumps(out, ensure_ascii=False)}], "isError": bad}
    else:
        reply["error"] = {"code": -32601, "message": "method not found"}
    return reply


def make_handler(station, port):
    hosts = {f"127.0.0.1:{port}", f"localhost:{port}", f"host.docker.internal:{port}"}

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        timeout = 30

        def answer(self, code, body=None):
            data = b"" if body is None else json.dumps(body, ensure_ascii=False).encode()
            self.send_response(code)
            if data:
                self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            if code >= 400:
                self.send_header("Connection", "close")
                self.close_connection = True
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self):
            # Origin chỉ có khi trình duyệt gọi: chặn trang web lạ. Host lạ: chặn DNS rebinding.
            if self.headers.get("Origin") or self.headers.get("Host", "").lower() not in hosts:
                return self.answer(403, {"error": "forbidden"})
            sent = self.headers.get("Authorization", "").encode("utf-8", "replace")
            if not hmac.compare_digest(sent, b"Bearer " + station.token.encode()):
                return self.answer(401, {"error": "unauthorized"})
            if self.path != "/mcp":
                return self.answer(404, {"error": "not found"})
            size = self.headers.get("Content-Length", "")
            if not size.isdigit() or int(size) > MAX_BODY:
                return self.answer(413, {"error": "body too large"})
            try:
                msg = json.loads(self.rfile.read(int(size)))
            except ValueError:
                return self.answer(400, {"error": "invalid JSON"})
            reply = rpc(station, msg)
            return self.answer(202) if reply is None else self.answer(200, reply)

        def do_GET(self):
            self.answer(405, {"error": "POST only"})

        do_DELETE = do_GET

        def log_message(self, *a):  # không ghi header hay nội dung yêu cầu
            pass

    return Handler


DEFAULTS = {"port": 38917, "name": "render-station", "blender_threads": 8, "blender_memory_mb": 12000,
            "blender_timeout_s": 5400, "remotion_image": "remotion-animation:local", "remotion_memory": "5g",
            "remotion_cpus": 8, "remotion_concurrency": 4, "remotion_timeout_s": 5400, "min_free_ram_mb": 4000,
            "wait_for_room_s": 900}


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    cfg = {**DEFAULTS, **json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))}
    if sys.stdout is None:  # pythonw: không có cửa sổ, ghi vào file
        sys.stdout = sys.stderr = open(Path(cfg["state"]) / "station.log", "a", encoding="utf-8")  # noqa: SIM115
    station = Station(cfg)
    server = ThreadingHTTPServer(("127.0.0.1", cfg["port"]), make_handler(station, cfg["port"]))
    threading.Thread(target=station.work, daemon=True).start()
    print(f"[station] {cfg['name']} on 127.0.0.1:{cfg['port']}, studio {station.studio}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
