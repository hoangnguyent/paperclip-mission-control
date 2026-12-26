# Cho trạm render tự chạy khi bạn đăng nhập Windows, và chạy lại nếu tắt. Quyền thường, không cần quản trị.
#   powershell -ExecutionPolicy Bypass -File autostart.ps1 -Config D:\docker_volume\<dự án>\station\station.json
#   Gỡ: thêm -Remove
param([Parameter(Mandatory = $true)][string]$Config, [switch]$Remove)
$ErrorActionPreference = 'Stop'
$cfg = (Resolve-Path $Config).Path
$name = 'render-station ' + (Get-Content -Raw -Encoding UTF8 $cfg | ConvertFrom-Json).name
if ($Remove) {
  Stop-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
  Unregister-ScheduledTask -TaskName $name -Confirm:$false
  Write-Host "Removed: $name"
  return
}
$python = Join-Path (Split-Path (Get-Command python).Source) 'pythonw.exe'
if (-not (Test-Path $python)) { throw "pythonw.exe not found: $python" }
$script = Join-Path $PSScriptRoot 'station.py'
$me = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute $python -Argument "-I -B `"$script`" `"$cfg`"" -WorkingDirectory (Split-Path $cfg)
$logon = New-ScheduledTaskTrigger -AtLogOn -User $me
$again = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 10)
$set = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero)
$who = New-ScheduledTaskPrincipal -UserId $me -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $name -Action $action -Trigger $logon, $again -Settings $set -Principal $who -Force | Out-Null
Start-ScheduledTask -TaskName $name
Write-Host "Running: $name"
