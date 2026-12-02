@echo off
chcp 65001 >nul
setlocal
pushd "%~dp0..\.."

echo Zakladam databazi inquiry_lab s 200 000 poptavkami...
docker compose exec -T db psql -q -U inquiry -d postgres -c "DROP DATABASE IF EXISTS inquiry_lab" -c "CREATE DATABASE inquiry_lab" -c "ALTER DATABASE inquiry_lab SET max_parallel_workers_per_gather = 0" -c "ALTER DATABASE inquiry_lab SET jit = off"
if errorlevel 1 goto fail

docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U inquiry -d inquiry_lab < labs\db-1\setup.sql
if errorlevel 1 goto fail

echo.
echo Hotovo. Ted spust psql.cmd
popd
if not defined INQUIRY_NO_OPEN pause
exit /b 0

:fail
echo.
echo Nepovedlo se. Bezi databaze? Ve slozce inquiry-admin spust: docker compose up -d
popd
if not defined INQUIRY_NO_OPEN pause
exit /b 1
