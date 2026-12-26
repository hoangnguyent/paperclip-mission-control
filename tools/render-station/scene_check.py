"""Lọc script cảnh Blender trước khi chạy (lớp 1). Chỉ đọc cú pháp, không chạy script.

Đây là danh sách cho phép, không phải hộp cát: Python động nên bộ lọc không thể kín tuyệt đối.
Lớp chặn thật là `lowbox.py` (Windows không cho tiến trình ghi ra ngoài và không cho mở chương trình con).
"""
import ast

MODULES = {"bpy", "bmesh", "mathutils", "bpy_extras", "gpu", "math", "random", "json", "time", "sys", "os",
           "colorsys", "itertools", "functools", "collections", "dataclasses"}
# Module bị soi từng thuộc tính, nên không được đổi tên hay import lẻ.
GUARDED = {
    "os": {"path", "makedirs", "environ"},
    "sys": {"argv", "path", "exit", "stdout"},
}
OPS_WM = {"read_factory_settings"}
OPS_DENY = {"script", "text", "preferences", "extensions", "file", "console", "screen", "workspace", "sound", "image"}
NAMES_DENY = {"exec", "eval", "compile", "__import__", "globals", "locals", "vars", "setattr", "delattr",
              "breakpoint", "input", "__builtins__", "__loader__", "__spec__"}
NAMES_DUNDER_OK = {"__file__", "__name__", "__doc__"}
ATTR_DENY = {"as_module", "driver_namespace", "texts", "libraries", "utils", "url_open", "run_script",
             "expression", "modules", "meta_path", "path_hooks"}


def check(source, extra_modules=()):
    """Trả danh sách lỗi dạng 'dòng N: ...'. Rỗng là qua."""
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError) as e:
        return [f"line {getattr(e, 'lineno', 0) or 0}: syntax error: {getattr(e, 'msg', e)}"]
    allowed = MODULES | set(extra_modules)
    parent = {c: p for p in ast.walk(tree) for c in ast.iter_child_nodes(p)}
    bad = []

    def deny(node, why):
        bad.append((getattr(node, "lineno", 0), why))

    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            for a in n.names:
                if a.name.split(".")[0] not in allowed:
                    deny(n, f"import of '{a.name}' is not allowed")
                elif a.asname and a.name.split(".")[0] in {"os", "sys", "bpy"}:
                    deny(n, f"'{a.name}' must not be renamed")
        elif isinstance(n, ast.ImportFrom):
            root = (n.module or "").split(".")[0]
            if n.level or root not in allowed or root in {"os", "sys", "bpy"}:
                deny(n, f"'from {n.module} import' is not allowed; use 'import'")
        elif isinstance(n, ast.Name):
            if n.id in NAMES_DENY or (n.id.startswith("__") and n.id not in NAMES_DUNDER_OK):
                deny(n, f"'{n.id}' is not allowed")
            elif n.id in GUARDED or n.id == "bpy":
                p = parent.get(n)
                if not (isinstance(p, ast.Attribute) and p.value is n):
                    deny(n, f"'{n.id}' may only be used as '{n.id}.<name>'")
                elif n.id in GUARDED and p.attr not in GUARDED[n.id]:
                    deny(n, f"'{n.id}.{p.attr}' is not allowed")
            elif n.id == "getattr":
                c = parent.get(n)
                ok = (isinstance(c, ast.Call) and c.func is n and len(c.args) >= 2
                      and isinstance(c.args[1], ast.Constant) and isinstance(c.args[1].value, str)
                      and not c.args[1].value.startswith("_") and c.args[1].value not in ATTR_DENY)
                if not ok:
                    deny(n, "getattr needs a plain literal name")
            elif n.id == "open":
                c = parent.get(n)
                mode = None
                if isinstance(c, ast.Call) and c.func is n:
                    mode = c.args[1] if len(c.args) > 1 else next((k.value for k in c.keywords if k.arg == "mode"), None)
                if not (isinstance(mode, ast.Constant) and mode.value in ("w", "wb", "a")):
                    deny(n, "open() is allowed for writing only, with a literal mode")
        elif isinstance(n, ast.Attribute):
            if n.attr.startswith("__"):
                deny(n, f"attribute '{n.attr}' is not allowed")
            elif n.attr in ATTR_DENY and not (n.attr == "path"):
                deny(n, f"attribute '{n.attr}' is not allowed")
            if n.attr == "ops" and isinstance(n.value, ast.Name) and n.value.id == "bpy":
                group = parent.get(n)
                op = parent.get(group) if isinstance(group, ast.Attribute) else None
                if not isinstance(op, ast.Attribute):
                    deny(n, "bpy.ops must be used as bpy.ops.<group>.<operator>")
                elif group.attr in OPS_DENY or (group.attr == "wm" and op.attr not in OPS_WM):
                    deny(n, f"bpy.ops.{group.attr}.{op.attr} is not allowed")
    return [f"line {ln}: {why}" for ln, why in sorted(set(bad))]
