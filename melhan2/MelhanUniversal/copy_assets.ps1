New-Item -ItemType Directory -Force -Path ".\assets" | Out-Null
Copy-Item "C:\Users\hrith\.gemini\antigravity\brain\e35edd90-bdbc-4769-a5b1-5760bb52618c\nbc_logo_1777709754346.png" ".\assets\logo.png" -Force
Copy-Item "C:\Users\hrith\.gemini\antigravity\brain\e35edd90-bdbc-4769-a5b1-5760bb52618c\nbc_splash_1777709777949.png" ".\assets\splash.png" -Force
Write-Host "✅ logo.png and splash.png copied to assets/"
