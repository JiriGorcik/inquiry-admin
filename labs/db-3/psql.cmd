@echo off
chcp 65001 >nul
pushd "%~dp0..\.."
docker compose exec db psql -U inquiry -d concurrency_lab
popd
