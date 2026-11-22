@echo off
chcp 65001 >nul
setlocal
set "ROOT=%~dp0"
set /p TICKET=<"%ROOT%tickets\current.txt"
if not "%~1"=="" set "TICKET=%~1"

echo Testy API
echo.
pushd "%ROOT%api"
call npm test
set "TESTS=%ERRORLEVEL%"
popd

echo.
pushd "%ROOT%checks"
node check.mjs %TICKET%
set "CHECKS=%ERRORLEVEL%"
popd

echo.
if "%TESTS%%CHECKS%"=="00" (echo Všechno prošlo. Napiš mi: %TICKET% hotovo) else (echo Ještě to není hotové.)
if not defined INQUIRY_NO_OPEN if not defined INQUIRY_APP pause
if not "%TESTS%%CHECKS%"=="00" exit /b 1
exit /b 0
