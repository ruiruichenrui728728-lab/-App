$dir = "c:\Users\17359\CodeBuddy\20260630111111\meeting-recording-app\client"
$log = Join-Path $dir "expo.log"
Set-Location $dir
# 后台启动 Expo Web
$proc = Start-Process -FilePath "cmd" -ArgumentList "/c","npx expo start --web --clear" -RedirectStandardOutput $log -RedirectStandardError "$log.err" -WindowStyle Hidden -PassThru
Write-Host "Started Expo PID=$($proc.Id) Log=$log"
