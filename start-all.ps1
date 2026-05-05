$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendPath = Join-Path $root "backend-vps"
$frontendPath = Join-Path $root "binaryclass-clone"

Write-Host "Abrindo backend..." -ForegroundColor Cyan
Start-Process -FilePath "powershell.exe" -WorkingDirectory $backendPath -ArgumentList @(
  "-NoExit",
  "-Command",
  "Set-Location '$backendPath'; npm run up"
)

Start-Sleep -Seconds 2

Write-Host "Abrindo frontend..." -ForegroundColor Cyan
Start-Process -FilePath "powershell.exe" -WorkingDirectory $frontendPath -ArgumentList @(
  "-NoExit",
  "-Command",
  "Set-Location '$frontendPath'; npm run start"
)

Write-Host "Frontend e backend foram disparados em janelas separadas." -ForegroundColor Green
