@echo off
setlocal
cd /d "%~dp0"
echo ============================================
echo              VYRA AI v1.5.0
echo        Creative Suite
echo ============================================
echo.
where py >nul 2>nul
if errorlevel 1 (
  echo Python launcher was not found. Install Python 3.10+ and enable Add Python to PATH.
  pause
  exit /b 1
)
if not exist ".venv\Scripts\python.exe" (
  echo Creating the VYRA virtual environment...
  py -m venv .venv
  if errorlevel 1 goto error
)
call ".venv\Scripts\activate.bat"
python -c "import fastapi, uvicorn" >nul 2>nul
if errorlevel 1 (
  echo Installing required packages. This step needs an internet connection the first time.
  python -m pip install -r requirements.txt
  if errorlevel 1 goto error
)
start "VYRA AI Browser" cmd /c "timeout /t 2 /nobreak >nul & start http://127.0.0.1:8000"
echo VYRA AI is starting. Keep this window open while using the website.
echo Press Ctrl+C here to stop the server.
echo.
python -m uvicorn backend.main:app --reload
pause
exit /b 0
:error
echo.
echo VYRA AI could not start. Check the error above.
pause
exit /b 1
