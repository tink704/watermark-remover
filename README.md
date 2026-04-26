# ClearView AI – Watermark Remover

A lightweight, **local-first** watermark remover using AI inpainting. No subscriptions, no data sent to the cloud.

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16, TypeScript, Tailwind CSS v4 |
| Backend | Python + FastAPI + OpenCV |
| Inpainting | OpenCV `INPAINT_NS` / `INPAINT_TELEA` |

---

## Quick Start

### 1. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

### 2. Backend (Python AI Service)

**Requires Python 3.10+**

```bash
cd backend

# Windows
start.bat

# macOS / Linux
chmod +x start.sh && ./start.sh
```

The backend runs on `http://localhost:8000`.  
The frontend automatically calls it when processing images.  
If the Python backend is **not running**, the app falls back to a local blur-based removal (good for simple watermarks).

---

## How It Works

1. **Upload** your image
2. **Paint** over the watermark with the brush tool
3. **Click "Remove Watermark"** – the AI reconstructs the image
4. **Download** your clean photo

---

## Architecture

```
Browser (Next.js UI)
    ↓ POST /api/process  (image + mask)
Next.js API Route
    ↓ Tries Python microservice (port 8000)
    ↓ Falls back to Sharp blur-inpainting
Python FastAPI
    ↓ OpenCV inpainting (INPAINT_NS)
    → Returns cleaned PNG
```

---

## Upgrading to LaMa (Higher Quality)

For much better quality on complex backgrounds, you can swap OpenCV for [LaMa](https://github.com/advimman/lama):

```bash
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install simple-lama-inpainting
```

Then update `backend/main.py` to use `SimpleLama` instead of `cv2.inpaint`.
