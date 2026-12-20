@echo off
setlocal
cd /d "%~dp0"
set "NODE_OPTIONS="
set "NODE_PATH="
set "WIRE_PORT=4792"
if exist "%~dp0runtime\node.exe" (
  "%~dp0runtime\node.exe" --no-warnings "%~dp0desk.mjs" start --open --blank
) else (
  node --no-warnings "%~dp0desk.mjs" start --open --blank
)
if errorlevel 1 pause
