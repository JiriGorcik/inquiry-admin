@echo off
chcp 65001 >nul
setlocal
pushd "%~dp0..\.."

echo Creating the schema_lab database with a coffee e-shop...
docker compose exec -T db psql -q -U inquiry -d postgres -c "SET client_min_messages = warning" -c "DROP DATABASE IF EXISTS schema_lab" -c "CREATE DATABASE schema_lab"
if errorlevel 1 goto fail

docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U inquiry -d schema_lab < labs\db-2\setup.sql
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
