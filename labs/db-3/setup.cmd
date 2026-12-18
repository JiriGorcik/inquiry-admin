@echo off
chcp 65001 >nul
setlocal
pushd "%~dp0..\.."

echo Creating the concurrency_lab database for the coffee shop...
docker compose exec -T db psql -q -U inquiry -d postgres -c "SET client_min_messages = warning" -c "DROP DATABASE IF EXISTS concurrency_lab" -c "CREATE DATABASE concurrency_lab"
if errorlevel 1 goto fail

docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U inquiry -d concurrency_lab < labs\db-3\setup.sql
if errorlevel 1 goto fail

echo.
echo Done. Now run psql.cmd
popd
if not defined INQUIRY_NO_OPEN pause
exit /b 0

:fail
echo.
echo Something went wrong. Is the database running? In the inquiry-admin folder run: docker compose up -d
popd
if not defined INQUIRY_NO_OPEN pause
exit /b 1
