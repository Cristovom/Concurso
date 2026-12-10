@echo off
setlocal
cd /d "%~dp0"
set "RT_ENV=%LOCALAPPDATA%\RevisaTI\python"
if exist "%RT_ENV%\Scripts\python.exe" goto dependencias
py -3 -m venv "%RT_ENV%"
if errorlevel 1 goto erro
:dependencias
"%RT_ENV%\Scripts\python.exe" -c "import fastapi, uvicorn" >nul 2>nul
if not errorlevel 1 goto iniciar
"%RT_ENV%\Scripts\python.exe" -m pip install --disable-pip-version-check -r "servidor\requirements.txt"
if errorlevel 1 goto erro
:iniciar
"%RT_ENV%\Scripts\python.exe" -B "servidor\local.py"
if errorlevel 1 goto erro
exit /b 0
:erro
echo Confira Python 3.11 ou mais recente, conexao para instalar pacotes e porta 8766.
pause
exit /b 1
