@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0"
set "HEALTH=http://localhost:3000/api/health"
set "WEBSTORM=C:\Program Files\JetBrains\WebStorm 2025.3.1.1\bin\webstorm64.exe"
set /p TICKET=<"%ROOT%tickets\current.txt"
if not "%~1"=="" set "TICKET=%~1"

rem The database runs in Docker, so Docker Desktop has to be up first.
docker info >nul 2>&1 || (
  echo Spouštím Docker Desktop...
  start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"
  for /l %%i in (1,1,60) do (
    docker info >nul 2>&1 && goto docker_ready
    ping -n 3 127.0.0.1 >nul
  )
  echo Docker se nespustil. Napiš mi to do chatu.
  if not defined INQUIRY_APP pause
  exit /b 1
)
:docker_ready
pushd "%ROOT%"
docker compose up -d
popd

rem With npm workspaces (IA-5s) there is one install in the root; before that, one per folder.
if exist "%ROOT%package.json" (
  if not exist "%ROOT%node_modules" (
    echo Instaluji balíčky...
    pushd "%ROOT%"
    call npm ci --no-audit --no-fund
    popd
  )
) else (
  for %%d in (api web) do if not exist "%ROOT%%%d\node_modules" (
    echo Instaluji balíčky v %%d...
    pushd "%ROOT%%%d"
    call npm ci --no-audit --no-fund
    popd
  )
)

rem The shared package is rebuilt on every save, so the API and the web pick up its changes.
rem A watcher left from an earlier start is found by its command line (window titles are empty in Windows Terminal).
if exist "%ROOT%shared\package.json" (
  set "SHARED_DIR=%ROOT%shared"
  powershell -NoProfile -Command "if (Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'cmd.exe' -and $_.CommandLine -like ('*' + $env:SHARED_DIR + '*npm run dev*') }) { exit 0 } else { exit 1 }" >nul || start "Inquiry Admin shared" /min cmd /c "cd /d "%ROOT%shared" && npm run dev"
)

curl -fs --max-time 1 %HEALTH% >nul 2>&1 && goto api_ready
start "Inquiry Admin API" /min cmd /c "cd /d "%ROOT%api" && npm run start:dev"
for /l %%i in (1,1,60) do (
  curl -fs --max-time 1 %HEALTH% >nul 2>&1 && goto api_ready
  ping -n 2 127.0.0.1 >nul
)
echo Server se nepodařilo spustit. Podívej se do okna "Inquiry Admin API" a napiš mi to do chatu.
if not defined INQUIRY_APP pause
exit /b 1

:api_ready
curl -fs --max-time 1 http://localhost:5173 >nul 2>&1 || start "Inquiry Admin web" /min cmd /c "cd /d "%ROOT%web" && npm run dev"

if defined INQUIRY_NO_OPEN exit /b 0
start "" "%WEBSTORM%" "%ROOT:~0,-1%" "%ROOT%tickets\%TICKET%.md"
exit /b 0
