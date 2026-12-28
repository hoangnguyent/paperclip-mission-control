"""Chạy: python -B -m unittest test_station (trong thư mục này). Không cần Blender hay Docker."""
import os
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

import lowbox
import scene_check
import station as st

OK_SCENE = """import bpy, sys, os, math
ARGV = sys.argv[sys.argv.index("--") + 1:]
OUT = os.path.join(ARGV[0], "blender", os.path.basename(os.path.dirname(os.path.abspath(__file__))))
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_plane_add(size=4)
open(os.path.join(OUT, "a.json"), "w").write("{}")
"""


class SceneCheck(unittest.TestCase):
    def test_normal_scene_passes(self):
        self.assertEqual(scene_check.check(OK_SCENE), [])

    def test_known_escapes_are_refused(self):
        for bad in ("import subprocess", "import socket", "from os import system", "import os as o", "x = os", "os.system('x')",
                    "os.remove('x')", "eval('1')", "exec('1')", "__import__('os')", "getattr(bpy, 'ut' + 'ils')",
                    "().__class__", "open('C:/x')", "open('x', mode)", "bpy.ops.wm.url_open(url='x')", "o = bpy.ops",
                    "bpy.ops.script.python_file_run(filepath='x')", "bpy.data.texts.load('x')", "sys.modules['os']",
                    "bpy.utils.register_class(x)", "f = open", "b = bpy", "def broken("):
            self.assertTrue(scene_check.check(bad), bad)


class Paths(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        root = Path(t.name)
        for d in ("studio/out", "studio/src", "studio/public", "studio/skills", "state", "vendor", "secret"):
            (root / d).mkdir(parents=True)
        (root / "token").write_text("t" * 40)
        (root / "secret/a.png").write_bytes(b"s")
        self.root = root
        self.s = st.Station({**st.DEFAULTS, "studio": root / "studio", "state": root / "state",
                             "vendor": root / "vendor", "token_file": root / "token"})

    def test_copy_stays_in_allowed_folders(self):
        (self.root / "studio/out/a.png").write_bytes(b"1")
        self.assertEqual(self.s.copy_file("out/a.png", "public/f/a.png")["bytes"], 1)
        for a, b in (("out/a.png", "src/a.png"), ("out/a.png", "public/a.py"), ("out/../token", "public/a.png"),
                     ("out/a.png", "public/../../x.png"), ("out/khong-co.png", "public/a.png")):
            with self.assertRaises(st.Refused, msg=(a, b)):
                self.s.copy_file(a, b)

    def test_junction_is_refused(self):
        subprocess.run(["cmd", "/c", "mklink", "/J", str(self.root / "studio/out/j"), str(self.root / "secret")],
                       check=True, stdout=subprocess.DEVNULL)
        with self.assertRaisesRegex(st.Refused, "links"):
            self.s.copy_file("out/j/a.png", "public/a.png")
        os.rmdir(self.root / "studio/out/j")

    def test_arguments_are_checked(self):
        for name, args in (("blender_render", {}), ("typecheck", {"x": 1}), ("work", {}), ("__init__", {}),
                           ("remotion_render", {"composition": "--props=x", "output": "a.mp4"}),
                           ("job_status", {"job_id": "x", "wait_seconds": 9999})):
            with self.assertRaises(st.Refused, msg=name):
                st.call_tool(self.s, name, args)

    def test_scene_images(self):
        png = self.root / "studio/public/a.png"
        png.write_bytes(b"\x89PNG\r\n\x1a\n1")
        (self.root / "studio/public/fake.png").write_bytes(b"MZ")
        (self.root / "studio/public/b.svg").write_bytes(b"<svg/>")
        (self.root / "studio/public/d").mkdir()
        (self.root / "studio/public/d/a.png").write_bytes(png.read_bytes())
        self.assertEqual(self.s.pictures("a.png"), {"a.png": png.read_bytes()})
        for bad in ("fake.png", "b.svg", "../../secret/a.png", "khong-co.png", "a.png,d/a.png", "C:/x.png", "d", "a.png,"):
            with self.assertRaises(st.Refused, msg=bad):
                self.s.pictures(bad)

    def test_scene_images_from_the_shared_folder(self):
        (self.root / "sources/q").mkdir(parents=True)
        png = self.root / "sources/q/do-tot.png"
        png.write_bytes(b"\x89PNG\r\n\x1a\n2")
        s = st.Station({**st.DEFAULTS, "studio": self.root / "studio", "state": self.root / "state", "vendor": self.root / "vendor",
                        "token_file": self.root / "token", "sources": self.root / "sources"})
        self.assertEqual(s.pictures("sources/q/do-tot.png"), {"do-tot.png": png.read_bytes()})
        for bad in ("sources/../secret/a.png", "sources/q/khong-co.png", "sources/../../token"):
            with self.assertRaises(st.Refused, msg=bad):
                s.pictures(bad)
        # Không khai báo thư mục chung thì sources/ là thư mục con của public/, như trước.
        with self.assertRaises(st.Refused):
            self.s.pictures("sources/q/do-tot.png")

    def test_frame_diff_finds_what_moved(self):
        a = bytearray(b"\x64" * 200)  # 20 x 10
        b, noise = bytearray(a), bytearray(a)
        b[3 * 20 + 5] = b[4 * 20 + 6] = 200
        noise[0] = 100 + st.CHANGED
        self.assertEqual(st.frame_diff(bytes(a), bytes(a), 20), {"changed_percent": 0.0, "changed_pixels": 0})
        self.assertEqual(st.frame_diff(bytes(a), bytes(noise), 20)["changed_pixels"], 0)
        self.assertEqual(st.frame_diff(bytes(a), bytes(b), 20), {"changed_percent": 1.0, "changed_pixels": 2, "area_percent": {
            "left": 25.0, "right": 35.0, "top": 30.0, "bottom": 50.0}})
        with self.assertRaises(st.Refused):
            st.frame_diff(bytes(a), bytes(a[:-1]), 20)

    def test_compare_and_still_arguments(self):
        (self.root / "studio/out/a.mp4").write_bytes(b"1")
        self.assertEqual(self.s.probe("out/a.mp4", "4,4.5,4.9")["status"], "queued")
        for bad in ("4", "4;5", "-ss,1", "1,2,3,4,5,6", "a,b"):
            with self.assertRaises(st.Refused, msg=bad):
                self.s.probe("out/a.mp4", bad)
        self.assertEqual(self.s.remotion_still("X", 0, "a/t0.jpeg")["status"], "queued")
        with self.assertRaises(st.Refused):
            self.s.remotion_still("X", 0, "a/t0.exe")

    def test_failed_job_does_not_stop_the_queue(self):
        self.s.wait_for_room = lambda job: None
        st.threading.Thread(target=self.s.work, daemon=True).start()
        a = self.s.submit("x", "a", lambda job: 1 / 0)
        b = self.s.submit("x", "b", lambda job: None)
        self.assertEqual(self.s.job_status(b["job_id"], wait_seconds=5)["status"], "done")
        self.assertEqual(self.s.job_status(a["job_id"])["status"], "failed")


@unittest.skipUnless(sys.platform == "win32", "Windows only")
class LowBox(unittest.TestCase):
    def test_can_write_only_in_the_low_folder_and_cannot_start_programs(self):
        with tempfile.TemporaryDirectory() as t:
            t = Path(t)
            (t / "low").mkdir()
            lowbox.allow_low_writes(t / "low")
            (t / "mine.txt").write_text("mine")
            code = ("import subprocess\n"
                    f"open(r'{t / 'low' / 'ok.txt'}','w').write('x')\n"
                    "def no(f):\n try: f()\n except OSError: return\n raise SystemExit(7)\n"
                    f"no(lambda: open(r'{t / 'mine.txt'}','w'))\n"
                    "no(lambda: subprocess.Popen(['C:/Windows/System32/whoami.exe']))\n")
            root = os.environ["SystemRoot"]
            exe = Path(getattr(sys, "_base_executable", sys.executable))
            with open(t / "log.txt", "wb") as log:
                p = lowbox.LowProcess([exe, "-I", "-c", code], t / "low", {"SystemRoot": root}, log, 1000)
                end = time.time() + 20
                while not p.wait_step(0.2) and time.time() < end:
                    pass
                p.kill()
                p.close()
            self.assertEqual(p.returncode, 0, (t / "log.txt").read_text(errors="replace"))
            self.assertTrue((t / "low" / "ok.txt").exists())
            self.assertEqual((t / "mine.txt").read_text(), "mine")


if __name__ == "__main__":
    unittest.main()
