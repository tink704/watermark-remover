"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import { Eraser, Pencil, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";

interface CanvasMaskProps {
  imageSrc: string;
  onExport: (maskBlob: Blob) => void;
  className?: string;
}

export const CanvasMask: React.FC<CanvasMaskProps> = ({
  imageSrc,
  onExport,
  className,
}) => {
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImage = useRef<HTMLImageElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const [brushSize, setBrushSize] = useState(24);
  const [mode, setMode] = useState<"draw" | "erase">("draw");
  const [hasMask, setHasMask] = useState(false);
  const [dims, setDims] = useState({ w: 0, h: 0 });

  // ─── Load image and set up canvases ───────────────────────
  useEffect(() => {
    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      const MAX_W = Math.min(window.innerWidth - 80, 860);
      const MAX_H = 560;
      let w = img.naturalWidth;
      let h = img.naturalHeight;

      if (w > MAX_W) { h = (MAX_W / w) * h; w = MAX_W; }
      if (h > MAX_H) { w = (MAX_H / h) * w; h = MAX_H; }
      w = Math.round(w);
      h = Math.round(h);

      loadedImage.current = img;
      setDims({ w, h });

      // Init display canvas
      const dc = displayCanvasRef.current;
      if (dc) {
        dc.width = w;
        dc.height = h;
        const ctx = dc.getContext("2d")!;
        ctx.drawImage(img, 0, 0, w, h);
      }

      // Init mask canvas (black = keep, white = remove)
      const mc = maskCanvasRef.current;
      if (mc) {
        mc.width = w;
        mc.height = h;
        const ctx = mc.getContext("2d")!;
        ctx.fillStyle = "black";
        ctx.fillRect(0, 0, w, h);
      }
    };
  }, [imageSrc]);

  // ─── Composite image + mask onto display canvas ────────────
  const redraw = useCallback(() => {
    const dc = displayCanvasRef.current;
    const mc = maskCanvasRef.current;
    const img = loadedImage.current;
    if (!dc || !mc || !img) return;

    const ctx = dc.getContext("2d")!;
    ctx.clearRect(0, 0, dc.width, dc.height);
    ctx.drawImage(img, 0, 0, dc.width, dc.height);

    // Overlay mask: red highlight for painted areas
    const maskCtx = mc.getContext("2d")!;
    const maskData = maskCtx.getImageData(0, 0, mc.width, mc.height);
    const overlayData = ctx.createImageData(dc.width, dc.height);

    for (let i = 0; i < maskData.data.length; i += 4) {
      if (maskData.data[i] > 127) {
        overlayData.data[i] = 224;     // R (Coral)
        overlayData.data[i + 1] = 122; // G
        overlayData.data[i + 2] = 95;  // B
        overlayData.data[i + 3] = 140; // A (semi-transparent)
      }
    }

    ctx.putImageData(overlayData, 0, 0);

    // Re-draw base image below the overlay properly
    // We need a blend: draw image first, then overlay on top
    const tmpCanvas = document.createElement("canvas");
    tmpCanvas.width = dc.width;
    tmpCanvas.height = dc.height;
    const tmpCtx = tmpCanvas.getContext("2d")!;
    tmpCtx.drawImage(img, 0, 0, dc.width, dc.height);
    tmpCtx.putImageData(overlayData, 0, 0);

    ctx.clearRect(0, 0, dc.width, dc.height);
    ctx.drawImage(img, 0, 0, dc.width, dc.height);
    ctx.drawImage(tmpCanvas, 0, 0);
  }, []);

  // ─── Paint on mask canvas ──────────────────────────────────
  const paintAt = useCallback(
    (x: number, y: number) => {
      const mc = maskCanvasRef.current;
      if (!mc) return;
      const ctx = mc.getContext("2d")!;

      ctx.globalCompositeOperation =
        mode === "erase" ? "destination-out" : "source-over";
      ctx.fillStyle = "white";

      // Smooth line between last point and current
      if (lastPoint.current) {
        ctx.beginPath();
        ctx.lineWidth = brushSize;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.strokeStyle = "white";
        ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      // Dot at current point
      ctx.beginPath();
      ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();

      lastPoint.current = { x, y };
      redraw();
    },
    [mode, brushSize, redraw]
  );

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const exportMask = useCallback(() => {
    maskCanvasRef.current?.toBlob(
      (blob) => { if (blob) onExport(blob); },
      "image/png"
    );
    setHasMask(true);
  }, [onExport]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const dc = displayCanvasRef.current;
    if (!dc) return;
    isDrawingRef.current = true;
    lastPoint.current = null;
    const pos = getPos(e, dc);
    paintAt(pos.x, pos.y);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDrawingRef.current || !displayCanvasRef.current) return;
    const pos = getPos(e, displayCanvasRef.current);
    paintAt(pos.x, pos.y);
  };

  const handleMouseUp = () => {
    isDrawingRef.current = false;
    lastPoint.current = null;
    exportMask();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.preventDefault();
    const dc = displayCanvasRef.current;
    if (!dc) return;
    isDrawingRef.current = true;
    lastPoint.current = null;
    const pos = getPos(e, dc);
    paintAt(pos.x, pos.y);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    e.preventDefault();
    if (!isDrawingRef.current || !displayCanvasRef.current) return;
    const pos = getPos(e, displayCanvasRef.current);
    paintAt(pos.x, pos.y);
  };

  const handleTouchEnd = () => {
    isDrawingRef.current = false;
    lastPoint.current = null;
    exportMask();
  };

  const clearMask = () => {
    const mc = maskCanvasRef.current;
    if (!mc) return;
    const ctx = mc.getContext("2d")!;
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, mc.width, mc.height);
    redraw();
    setHasMask(false);
  };

  return (
    <div className={cn("flex flex-col items-center gap-5 w-full", className)}>
      {/* Canvas */}
      <div
        className="relative rounded-3xl overflow-hidden border-4 border-white shadow-sm bg-stone-50"
        style={{ maxWidth: "100%", cursor: mode === "erase" ? "cell" : "crosshair" }}
      >
        <canvas
          ref={displayCanvasRef}
          style={{ display: "block", maxWidth: "100%", height: "auto" }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        />
        {/* Hidden mask canvas */}
        <canvas ref={maskCanvasRef} className="hidden" />

        {/* Brush size cursor indicator */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ touchAction: "none" }}
        />
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-4 px-6 py-3 bg-white border border-stone-200 rounded-full shadow-sm">
        {/* Mode toggle */}
        <div className="flex bg-stone-100 p-1 rounded-full gap-1">
          <button
            id="tool-draw"
            onClick={() => setMode("draw")}
            title="Paint mask"
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all",
              mode === "draw"
                ? "bg-primary text-white shadow-sm"
                : "text-stone-500 hover:text-stone-800"
            )}
          >
            <Pencil size={14} /> Paint
          </button>
          <button
            id="tool-erase"
            onClick={() => setMode("erase")}
            title="Erase mask"
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all",
              mode === "erase"
                ? "bg-primary text-white shadow-sm"
                : "text-stone-500 hover:text-stone-800"
            )}
          >
            <Eraser size={14} /> Erase
          </button>
        </div>

        {/* Brush size */}
        <div className="flex items-center gap-3 px-2">
          <button
            onClick={() => setBrushSize((s) => Math.max(4, s - 6))}
            className="p-1.5 text-stone-400 hover:text-stone-700 transition-colors bg-stone-50 hover:bg-stone-100 rounded-full"
          >
            <ZoomOut size={14} />
          </button>
          <div className="flex flex-col items-center gap-1 w-24">
            <input
              type="range"
              min={4}
              max={120}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-full accent-primary h-1.5 bg-stone-200 rounded-full cursor-pointer appearance-none"
            />
            <span className="text-[10px] text-stone-400 font-medium">{brushSize}px</span>
          </div>
          <button
            onClick={() => setBrushSize((s) => Math.min(120, s + 6))}
            className="p-1.5 text-stone-400 hover:text-stone-700 transition-colors bg-stone-50 hover:bg-stone-100 rounded-full"
          >
            <ZoomIn size={14} />
          </button>
        </div>

        <div className="h-8 w-px bg-stone-200 mx-1" />

        {/* Clear */}
        <button
          id="tool-clear"
          onClick={clearMask}
          title="Clear mask"
          className="flex items-center gap-2 px-4 py-2 rounded-full text-sm text-stone-500 hover:text-red-500 hover:bg-red-50 transition-all font-medium"
        >
          <Trash2 size={14} /> Clear
        </button>
      </div>

      <p className="text-sm text-stone-400 font-light text-center">
        Paint <span className="text-primary font-medium">coral</span> over the watermark • Use a larger brush for big areas
      </p>
    </div>
  );
};
