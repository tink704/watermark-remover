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

# --- ENHANCEMENT FUNCTIONS ---

def enhance_lighting(image: np.ndarray) -> np.ndarray:
    """Improve brightness/contrast using CLAHE on the LAB color space."""
    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8,8)) # Reduced clipLimit for natural look
    cl = clahe.apply(l)
    merged = cv2.merge((cl, a, b))
    enhanced = cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)
    return enhanced

def denoise_image(image: np.ndarray) -> np.ndarray:
    """Remove grain and noise (lighter parameters)."""
    return cv2.fastNlMeansDenoisingColored(image, None, 5, 5, 7, 21)

def sharpen_image(image: np.ndarray) -> np.ndarray:
    """Make edges clearer (softer kernel)."""
    kernel = np.array([[0, -1, 0], [-1, 4.5, -1], [0, -1, 0]])
    return cv2.filter2D(image, -1, kernel)

# RealESRGAN setup
esrgan_model = None

def get_esrgan_model():
    global esrgan_model
    if esrgan_model is None:
        try:
            import torch
            from realesrgan import RealESRGAN
            device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
            logger.info(f"Loading RealESRGAN on {device}...")
            # We use scale=2 if model supports it, else scale=4
            esrgan_model = RealESRGAN(device, scale=4)
            esrgan_model.load_weights('weights/RealESRGAN_x4.pth', download=True)
            logger.info("RealESRGAN loaded.")
        except Exception as e:
            logger.error(f"Failed to load RealESRGAN: {e}")
            raise e
    return esrgan_model

@app.post("/enhance")
async def enhance_image_endpoint(
    image: UploadFile = File(...),
    mode: str = "natural" # "natural", "upscale_ai"
):
    """
    Enhance an image based on the selected mode.
    - natural: OpenCV only (light denoise, contrast, soft sharpen)
    - upscale_ai: RealESRGAN with pre-processing
    """
    try:
        image_data = await image.read()
        logger.info(f"Enhancing image: {image.filename} | mode: {mode}")

        img_cv = read_image_from_bytes(image_data)
        result = img_cv

        if mode == "natural":
            result = denoise_image(img_cv)
            result = enhance_lighting(result)
            result = sharpen_image(result)
            
        elif mode == "upscale_ai":
            # 1. Pre-processing: Denoise to prevent hallucinations
            result = denoise_image(img_cv)
            
            # RealESRGAN uses PIL Images
            try:
                import torch
                from PIL import Image
                
                # Setup model
                model = get_esrgan_model()
                
                # Convert OpenCV to PIL
                img_rgb = cv2.cvtColor(result, cv2.COLOR_BGR2RGB)
                pil_img = Image.fromarray(img_rgb)
                
                # Upscale (model returns x4 by default)
                output_pil = model.predict(pil_img)
                
                # Convert back to OpenCV
                result = cv2.cvtColor(np.array(output_pil), cv2.COLOR_RGB2BGR)
                
                # Resize down to 2x (user requested 2x instead of 4x)
                h, w = result.shape[:2]
                result = cv2.resize(result, (w // 2, h // 2), interpolation=cv2.INTER_AREA)
                
            except ImportError:
                logger.warning("RealESRGAN or PyTorch not installed. Falling back to basic resize.")
                h, w = result.shape[:2]
                result = cv2.resize(result, (w*2, h*2), interpolation=cv2.INTER_CUBIC)
                result = sharpen_image(result)
            except Exception as e:
                logger.error(f"Upscaling error: {e}")
                # Fallback to cubic
                h, w = result.shape[:2]
                result = cv2.resize(result, (w*2, h*2), interpolation=cv2.INTER_CUBIC)

        png_bytes = image_to_png_bytes(result)
        logger.info("Enhancement complete. Returning result.")

        return StreamingResponse(
            io.BytesIO(png_bytes),
            media_type="image/png",
            headers={"X-Enhance-Mode": mode}
        )

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Enhancement failed: {e}")
        raise HTTPException(status_code=500, detail="Enhancement failed")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
