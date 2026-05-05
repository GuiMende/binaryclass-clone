$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Set-Location $root

Write-Host "Compilando backend..."
npm run build

if ($LASTEXITCODE -ne 0) {
  Write-Host "Falha ao compilar o backend." -ForegroundColor Red
  exit $LASTEXITCODE
}

Write-Host "Abrindo backend em uma nova janela..."
Start-Process -FilePath "powershell.exe" -WorkingDirectory $root -ArgumentList @(
  "-NoExit",
  "-Command",
  "Set-Location '$root'; npm run start"
)

Write-Host "Backend disparado. A nova janela vai mostrar os logs."
