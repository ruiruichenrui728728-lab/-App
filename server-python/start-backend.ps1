$py = "C:\Users\17359\.workbuddy\binaries\python\versions\3.14.3\python.exe"
$dir = "c:\Users\17359\CodeBuddy\20260630111111\meeting-recording-app\server-python"
$log = Join-Path $dir "backend.log"
Set-Location $dir
$proc = Start-Process -FilePath $py -ArgumentList @("-m","uvicorn","main:app","--host","0.0.0.0","--port","9091","--log-level","info") -RedirectStandardOutput $log -RedirectStandardError "$log.err" -WindowStyle Hidden -PassThru
Write-Host "Started PID=$($proc.Id) Log=$log"
