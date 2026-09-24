# Ngrok Launcher - Simple Version
Write-Host "============================================" -ForegroundColor Cyan
Write-Host "  EduArtifact AI - Ngrok Launcher" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
Write-Host ""

# Check ngrok
$ngrok = Get-Command ngrok -ErrorAction SilentlyContinue
if (-not $ngrok) {
    Write-Host "[ERROR] Ngrok not found!" -ForegroundColor Red
    Write-Host "Install: https://ngrok.com/download" -ForegroundColor Yellow
    pause
    exit 1
}

Write-Host "[OK] Ngrok found" -ForegroundColor Green
Write-Host ""

# Launch Backend Tunnel
Write-Host "[1/2] Starting Backend tunnel (port 8080)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit","-Command","ngrok http 8080"

Start-Sleep -Seconds 2

# Launch Frontend Tunnel
Write-Host "[2/2] Starting Frontend tunnel (port 5173)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit","-Command","ngrok http 5173"

Write-Host ""
Write-Host "============================================" -ForegroundColor Green
Write-Host "  Two ngrok terminals opened!" -ForegroundColor Green
Write-Host "============================================" -ForegroundColor Green
Write-Host ""
Write-Host "NEXT STEPS:" -ForegroundColor Yellow
Write-Host "1. Find the 'Forwarding' URLs in each terminal" -ForegroundColor White
Write-Host "2. Update edu_frontend\.env.local:" -ForegroundColor White
Write-Host "   VITE_API_BASE_URL=https://YOUR-BACKEND-URL/api" -ForegroundColor Gray
Write-Host "3. Restart: npm run dev" -ForegroundColor White
Write-Host ""
pause