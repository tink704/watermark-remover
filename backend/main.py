"""
ClearView AI – Python Inpainting Microservice
Uses OpenCV for CPU-based watermark inpainting.
Optionally upgrades to LaMa model when available.
"""

from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
import cv2
import numpy as np
from PIL import Image
import io
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="ClearView AI Inpainting Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def read_image_from_bytes(data: bytes) -> np.ndarray:
    """Convert raw bytes → OpenCV BGR image."""
    arr = np.frombuffer(data, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image")
    return img


def read_mask_from_bytes(data: bytes, target_shape: tuple) -> np.ndarray:
    """
    Convert raw bytes → grayscale mask.
    White (255) = watermark area to remove.
    Black (0)   = keep original.
    """
    arr = np.frombuffer(data, np.uint8)
    mask = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
    if mask is None:
        raise ValueError("Could not decode mask")

    h, w = target_shape[:2]
    if mask.shape[:2] != (h, w):
        mask = cv2.resize(mask, (w, h), interpolation=cv2.INTER_NEAREST)

    # Threshold to strict binary
    _, mask = cv2.threshold(mask, 127, 255, cv2.THRESH_BINARY)
    return mask


def inpaint_opencv(image: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """
    Fast OpenCV inpainting using Navier-Stokes (INPAINT_NS).
    Good quality for small-to-medium watermarks.
    """
    # Dilate mask slightly so edges blend better
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    dilated_mask = cv2.dilate(mask, kernel, iterations=2)

    result = cv2.inpaint(image, dilated_mask, inpaintRadius=5, flags=cv2.INPAINT_NS)
    return result


def inpaint_telea(image: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """TELEA algorithm — better for textured backgrounds."""
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    dilated_mask = cv2.dilate(mask, kernel, iterations=1)
    result = cv2.inpaint(image, dilated_mask, inpaintRadius=7, flags=cv2.INPAINT_TELEA)
    return result


def image_to_png_bytes(img: np.ndarray) -> bytes:
    """Convert OpenCV BGR image → PNG bytes."""
    success, buffer = cv2.imencode(".png", img)
    if not success:
        raise ValueError("Could not encode result image")
    return buffer.tobytes()


@app.get("/health")
async def health():
    return {"status": "ok", "service": "ClearView AI Inpainting"}


@app.post("/remove")
async def remove_watermark(
    image: UploadFile = File(...),
    mask: UploadFile = File(...),
    method: str = "ns",
):
    """
    Remove watermark from an image using the provided mask.
    
    - **image**: Original photo (PNG/JPG)
    - **mask**: Binary mask where white = watermark area
    - **method**: 'ns' (Navier-Stokes, default) or 'telea'
    """
    try:
        image_data = await image.read()
        mask_data = await mask.read()

        logger.info(f"Processing image: {image.filename} | mask: {mask.filename} | method: {method}")

        img_cv = read_image_from_bytes(image_data)
        mask_cv = read_mask_from_bytes(mask_data, img_cv.shape)

        if method == "telea":
            result = inpaint_telea(img_cv, mask_cv)
        else:
            result = inpaint_opencv(img_cv, mask_cv)

        png_bytes = image_to_png_bytes(result)
        logger.info("Inpainting complete. Returning result.")

        return StreamingResponse(
            io.BytesIO(png_bytes),
            media_type="image/png",
            headers={"X-Inpaint-Method": method}
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Inpainting failed: {e}")
        raise HTTPException(status_code=500, detail="Inpainting failed")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
