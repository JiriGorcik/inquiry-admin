@echo off
chcp 65001 >nul
pushd "%~dp0..\.."
docker compose exec db psql -U inquiry -d schema_lab
popd
