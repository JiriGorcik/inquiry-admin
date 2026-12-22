@echo off
chcp 65001 >nul
setlocal
pushd "%~dp0..\.."

echo Creating the prisma_lab database for the coffee shop...
docker compose exec -T db psql -q -U inquiry -d postgres -c "SET client_min_messages = warning" -c "DROP DATABASE IF EXISTS prisma_lab" -c "CREATE DATABASE prisma_lab"
if errorlevel 1 goto fail

docker compose exec -T db psql -q -v ON_ERROR_STOP=1 -U inquiry -d prisma_lab < labs\db-4\setup.sql
if errorlevel 1 goto fail

echo Generating the lab's Prisma client...
call npx prisma generate --schema labs\db-4\schema.prisma
if errorlevel 1 goto fail

echo.
echo Done. Now run: npx tsx labs\db-4\play.ts
popd
if not defined INQUIRY_NO_OPEN pause
exit /b 0

:fail
echo.
echo Something went wrong. Is the database running? In the inquiry-admin folder run: docker compose up -d
popd
if not defined INQUIRY_NO_OPEN pause
exit /b 1
