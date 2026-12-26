"""Chạy một chương trình Windows ở mức tin cậy thấp (lớp 2). Chỉ dùng ctypes, không cần quyền quản trị.

- Low integrity: Windows từ chối mọi thao tác ghi vào file, registry, tiến trình ở mức thường của người dùng.
  Chỉ ghi được vào thư mục đã gắn nhãn Low bằng `allow_low_writes`. Vẫn ĐỌC được file như người dùng.
- Job object: chỉ một tiến trình (không mở được chương trình con), trần bộ nhớ, tắt theo trạm.
"""
import ctypes
import msvcrt
import subprocess
import time
from ctypes import wintypes as w

k32 = ctypes.WinDLL("kernel32", use_last_error=True)
adv = ctypes.WinDLL("advapi32", use_last_error=True)

TOKEN_ACCESS = 0x0001 | 0x0002 | 0x0008 | 0x0080  # ASSIGN_PRIMARY, DUPLICATE, QUERY, ADJUST_DEFAULT
TOKEN_INTEGRITY_LEVEL = 25
LOW_SID = "S-1-16-4096"
CREATE_FLAGS = 0x4 | 0x400 | 0x4000 | 0x08000000  # SUSPENDED, UNICODE_ENV, BELOW_NORMAL, NO_WINDOW
JOB_FLAGS = 0x8 | 0x200 | 0x2000  # ACTIVE_PROCESS, JOB_MEMORY, KILL_ON_JOB_CLOSE
STILL_ACTIVE = 259


class SidAttr(ctypes.Structure):
    _fields_ = [("Sid", ctypes.c_void_p), ("Attributes", w.DWORD)]


class StartupInfo(ctypes.Structure):
    _fields_ = [("cb", w.DWORD), ("lpReserved", w.LPWSTR), ("lpDesktop", w.LPWSTR), ("lpTitle", w.LPWSTR),
                ("dwX", w.DWORD), ("dwY", w.DWORD), ("dwXSize", w.DWORD), ("dwYSize", w.DWORD),
                ("dwXCountChars", w.DWORD), ("dwYCountChars", w.DWORD), ("dwFillAttribute", w.DWORD),
                ("dwFlags", w.DWORD), ("wShowWindow", w.WORD), ("cbReserved2", w.WORD),
                ("lpReserved2", ctypes.c_void_p), ("hStdInput", w.HANDLE), ("hStdOutput", w.HANDLE),
                ("hStdError", w.HANDLE)]


class ProcessInfo(ctypes.Structure):
    _fields_ = [("hProcess", w.HANDLE), ("hThread", w.HANDLE), ("pid", w.DWORD), ("tid", w.DWORD)]


class JobLimits(ctypes.Structure):  # JOBOBJECT_EXTENDED_LIMIT_INFORMATION
    _fields_ = [("PerProcessUserTimeLimit", ctypes.c_int64), ("PerJobUserTimeLimit", ctypes.c_int64),
                ("LimitFlags", w.DWORD), ("MinWorkingSet", ctypes.c_size_t), ("MaxWorkingSet", ctypes.c_size_t),
                ("ActiveProcessLimit", w.DWORD), ("Affinity", ctypes.c_size_t), ("PriorityClass", w.DWORD),
                ("SchedulingClass", w.DWORD), ("IoInfo", ctypes.c_uint64 * 6),
                ("ProcessMemoryLimit", ctypes.c_size_t), ("JobMemoryLimit", ctypes.c_size_t),
                ("PeakProcessMemoryUsed", ctypes.c_size_t), ("PeakJobMemoryUsed", ctypes.c_size_t)]


def _sig(fn, res, *args):
    fn.restype, fn.argtypes = res, list(args)
    return fn


P = ctypes.POINTER
_sig(k32.GetCurrentProcess, w.HANDLE)
_sig(k32.CloseHandle, w.BOOL, w.HANDLE)
_sig(k32.LocalFree, ctypes.c_void_p, ctypes.c_void_p)
_sig(k32.CreateJobObjectW, w.HANDLE, ctypes.c_void_p, w.LPCWSTR)
_sig(k32.SetInformationJobObject, w.BOOL, w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD)
_sig(k32.QueryInformationJobObject, w.BOOL, w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD, ctypes.c_void_p)
_sig(k32.AssignProcessToJobObject, w.BOOL, w.HANDLE, w.HANDLE)
_sig(k32.TerminateJobObject, w.BOOL, w.HANDLE, w.UINT)
_sig(k32.TerminateProcess, w.BOOL, w.HANDLE, w.UINT)
_sig(k32.ResumeThread, w.DWORD, w.HANDLE)
_sig(k32.WaitForSingleObject, w.DWORD, w.HANDLE, w.DWORD)
_sig(k32.GetExitCodeProcess, w.BOOL, w.HANDLE, P(w.DWORD))
_sig(k32.SetHandleInformation, w.BOOL, w.HANDLE, w.DWORD, w.DWORD)
_sig(adv.OpenProcessToken, w.BOOL, w.HANDLE, w.DWORD, P(w.HANDLE))
_sig(adv.DuplicateTokenEx, w.BOOL, w.HANDLE, w.DWORD, ctypes.c_void_p, ctypes.c_int, ctypes.c_int, P(w.HANDLE))
_sig(adv.ConvertStringSidToSidW, w.BOOL, w.LPCWSTR, P(ctypes.c_void_p))
_sig(adv.GetLengthSid, w.DWORD, ctypes.c_void_p)
_sig(adv.SetTokenInformation, w.BOOL, w.HANDLE, ctypes.c_int, ctypes.c_void_p, w.DWORD)
_sig(adv.CreateProcessAsUserW, w.BOOL, w.HANDLE, w.LPCWSTR, w.LPWSTR, ctypes.c_void_p, ctypes.c_void_p, w.BOOL,
     w.DWORD, ctypes.c_void_p, w.LPCWSTR, P(StartupInfo), P(ProcessInfo))


def _ok(result):
    if not result:
        raise ctypes.WinError(ctypes.get_last_error())
    return result


def allow_low_writes(folder):
    """Gắn nhãn Low cho một thư mục (và mọi thứ tạo bên trong). Chỉ dùng cho thư mục tạm của một lượt chạy."""
    subprocess.run(["icacls", str(folder), "/setintegritylevel", "(OI)(CI)L"], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=0x08000000)


def _low_token():
    own, low, sid = w.HANDLE(), w.HANDLE(), ctypes.c_void_p()
    _ok(adv.OpenProcessToken(k32.GetCurrentProcess(), TOKEN_ACCESS, ctypes.byref(own)))
    try:
        _ok(adv.DuplicateTokenEx(own, TOKEN_ACCESS, None, 2, 1, ctypes.byref(low)))
        _ok(adv.ConvertStringSidToSidW(LOW_SID, ctypes.byref(sid)))
        try:
            label = SidAttr(sid.value, 0x20)
            _ok(adv.SetTokenInformation(low, TOKEN_INTEGRITY_LEVEL, ctypes.byref(label),
                                        ctypes.sizeof(label) + adv.GetLengthSid(sid)))
        finally:
            k32.LocalFree(sid)
        return low
    finally:
        k32.CloseHandle(own)


class LowProcess:
    """Giống subprocess.Popen thu gọn: wait_step(), kill(), close(), returncode."""

    def __init__(self, argv, cwd, env, log_file, memory_mb):
        self.returncode = None
        self.job = _ok(k32.CreateJobObjectW(None, None))
        self.h = None
        limits = JobLimits()
        limits.LimitFlags, limits.ActiveProcessLimit = JOB_FLAGS, 1
        limits.JobMemoryLimit = memory_mb * 1024 * 1024
        _ok(k32.SetInformationJobObject(self.job, 9, ctypes.byref(limits), ctypes.sizeof(limits)))
        si, pi = StartupInfo(), ProcessInfo()
        out = msvcrt.get_osfhandle(log_file.fileno())
        si.cb, si.dwFlags, si.hStdOutput, si.hStdError = ctypes.sizeof(si), 0x100, out, out
        block = ctypes.create_unicode_buffer("".join(f"{k}={v}\0" for k, v in sorted(env.items())) + "\0")
        cmd = ctypes.create_unicode_buffer(subprocess.list2cmdline([str(a) for a in argv]))
        token = _low_token()
        _ok(k32.SetHandleInformation(out, 1, 1))
        try:
            _ok(adv.CreateProcessAsUserW(token, str(argv[0]), cmd, None, None, True, CREATE_FLAGS, block, str(cwd),
                                         ctypes.byref(si), ctypes.byref(pi)))
        finally:
            k32.SetHandleInformation(out, 1, 0)
            k32.CloseHandle(token)
        self.h, self.pid = pi.hProcess, pi.pid
        try:
            # Vào job trước khi chạy lệnh đầu tiên; không vào được thì không chạy.
            _ok(k32.AssignProcessToJobObject(self.job, pi.hProcess))
            k32.ResumeThread(pi.hThread)
        except OSError:
            k32.TerminateProcess(pi.hProcess, 1)
            raise
        finally:
            k32.CloseHandle(pi.hThread)

    def wait_step(self, seconds):
        """Chờ tối đa `seconds`; trả True nếu đã xong."""
        if self.returncode is None and k32.WaitForSingleObject(self.h, int(seconds * 1000)) == 0:
            code = w.DWORD()
            k32.GetExitCodeProcess(self.h, ctypes.byref(code))
            self.returncode = code.value
        return self.returncode is not None

    def peak_mb(self):
        limits = JobLimits()
        k32.QueryInformationJobObject(self.job, 9, ctypes.byref(limits), ctypes.sizeof(limits), None)
        return limits.PeakJobMemoryUsed // (1024 * 1024)

    def kill(self):
        k32.TerminateJobObject(self.job, 1)
        self.wait_step(5)

    def close(self):
        for h in (self.h, self.job):
            if h:
                k32.CloseHandle(h)
        self.h = self.job = None


class MemoryStatus(ctypes.Structure):
    _fields_ = [("dwLength", w.DWORD), ("dwMemoryLoad", w.DWORD)] + [
        (n, ctypes.c_uint64) for n in ("total", "avail", "totalPage", "availPage", "totalVirt", "availVirt", "ext")]


def free_ram_mb():
    m = MemoryStatus()
    m.dwLength = ctypes.sizeof(m)
    _ok(k32.GlobalMemoryStatusEx(ctypes.byref(m)))
    return m.avail // (1024 * 1024)


if __name__ == "__main__":  # thử nhanh: python lowbox.py
    print("free ram MB:", free_ram_mb(), time.strftime("%H:%M:%S"))
