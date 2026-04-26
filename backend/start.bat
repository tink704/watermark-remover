@echo off
echo ============================================
echo   ClearView AI - Backend Setup
echo ============================================

:: Check Python availability
python --version >nul 2>&1
if %errorlevel% neq 0 (
    py --version >nul 2>&1
    if %errorlevel% neq 0 (
        echo [ERROR] Python not found. Please install Python 3.10+ from https://python.org
        pause
        exit /b 1
    )
    set PYTHON=py
) else (
    set PYTHON=python
)

echo [OK] Python found.

:: Create virtual environment if it doesn't exist
if not exist ".venv" (
    echo [INFO] Creating virtual environment...
    %PYTHON% -m venv .venv
)

echo [INFO] Activating virtual environment...
call .venv\Scripts\activate.bat

echo [INFO] Installing PyTorch (CPU version)...
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

echo [INFO] Installing remaining dependencies...
pip install -r requirements.txt

echo.
echo ============================================
echo   Starting FastAPI server on port 8000
echo ============================================
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
