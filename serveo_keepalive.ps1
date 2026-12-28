$dir = "F:\_Legda_inc\vibeCoding\Games\Raid_Shard_own_Legends_TG"
$key = Join-Path $env:USERPROFILE ".ssh\serveo_ed25519"
$outLog = Join-Path $dir "serveo_out.log"
$errLog = Join-Path $dir "serveo_err.log"
while ($true) {
  $p = Start-Process -FilePath "ssh.exe" -ArgumentList @("-i", $key, "-o", "StrictHostKeyChecking=no", "-o", "ServerAliveInterval=30", "-o", "ServerAliveCountMax=3", "-o", "ExitOnForwardFailure=yes", "-R", "shardown:80:127.0.0.1:4173", "serveo.net") -WorkingDirectory $dir -RedirectStandardOutput $outLog -RedirectStandardError $errLog -WindowStyle Hidden -PassThru
  $p.WaitForExit()
  Start-Sleep -Seconds 5
}
