#!/bin/bash
set -e

echo "============================================"
echo "  ClearView AI - Backend Setup"
echo "============================================"

# Create venv if needed
if [ ! -d ".venv" ]; then
    echo "[INFO] Creating virtual environment..."
    python3 -m venv .venv
fi

echo "[INFO] Activating virtual environment..."
source .venv/bin/activate

echo "[INFO] Installing PyTorch (CPU version)..."
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

echo "[INFO] Installing remaining dependencies..."
pip install -r requirements.txt

echo ""
echo "============================================"
echo "  Starting FastAPI server on port 8000"
echo "============================================"
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
