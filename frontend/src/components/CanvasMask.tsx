"use client";

import React, { useRef, useEffect, useState } from "react";
import { Eraser, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface CanvasMaskProps {
  imageSrc: string;
  onExport: (maskBlob: Blob) => void;
  className?: string;
}

export const CanvasMask: React.FC<CanvasMaskProps> = ({ imageSrc, onExport, className }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(20);
  const [mode, setMode] = useState<"draw" | "erase">("draw");
  const [ctx, setCtx] = useState<CanvasRenderingContext2D | null>(null);
  const [maskCtx, setMaskCtx] = useState<CanvasRenderingContext2D | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const maskCanvas = maskCanvasRef.current;
    if (!canvas || !maskCanvas) return;

    const context = canvas.getContext("2d");
    const mContext = maskCanvas.getContext("2d");
    if (!context || !mContext) return;

    const img = new Image();
    img.src = imageSrc;
    img.onload = () => {
      // Calculate aspect ratio
      const maxWidth = 800;
      const maxHeight = 600;
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = (maxWidth / width) * height;
        width = maxWidth;
      }
      if (height > maxHeight) {
        width = (maxHeight / height) * width;
        height = maxHeight;
      }

      canvas.width = width;
      canvas.height = height;
      maskCanvas.width = width;
      maskCanvas.height = height;

      // Draw background image
      context.drawImage(img, 0, 0, width, height);
      
      // Initialize mask canvas with black (transparent/background)
      mContext.fillStyle = "black";
      mContext.fillRect(0, 0, width, height);
      
      setCtx(context);
      setMaskCtx(mContext);
    };
  }, [imageSrc]);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    if (maskCtx && maskCanvasRef.current) {
        maskCanvasRef.current.toBlob((blob) => {
            if (blob) onExport(blob);
        }, "image/png");
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !ctx || !maskCtx || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    let x, y;

    if ("touches" in e) {
      x = e.touches[0].clientX - rect.left;
      y = e.touches[0].clientY - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }

    // Draw on mask (White for watermark area)
    maskCtx.globalCompositeOperation = mode === "draw" ? "source-over" : "destination-out";
    maskCtx.beginPath();
    maskCtx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    maskCtx.fillStyle = "white";
    maskCtx.fill();

    // Visual feedback on main canvas
    // We'll redraw the image and overlay the mask with some transparency
    redrawVisuals();
  };

  const redrawVisuals = () => {
      if (!ctx || !maskCtx || !canvasRef.current || !maskCanvasRef.current) return;
      
      const img = new Image();
      img.src = imageSrc;
      
      // Clear main canvas
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
      ctx.drawImage(img, 0, 0, canvasRef.current.width, canvasRef.current.height);
      
      // Overlay mask with 50% opacity for feedback
      ctx.globalAlpha = 0.5;
      ctx.drawImage(maskCanvasRef.current, 0, 0);
      ctx.globalAlpha = 1.0;
  };

  const clearMask = () => {
    if (!maskCtx || !maskCanvasRef.current) return;
    maskCtx.fillStyle = "black";
    maskCtx.fillRect(0, 0, maskCanvasRef.current.width, maskCanvasRef.current.height);
    redrawVisuals();
  };

  return (
    <div className={cn("flex flex-col items-center gap-4", className)}>
      <div className="relative border-4 border-zinc-800 rounded-xl overflow-hidden shadow-2xl bg-zinc-900">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
          className="cursor-crosshair touch-none"
        />
        <canvas ref={maskCanvasRef} className="hidden" />
      </div>

      <div className="flex items-center gap-6 p-4 bg-zinc-900/80 backdrop-blur-md rounded-2xl border border-zinc-800 shadow-xl">
        <div className="flex bg-zinc-800 p-1 rounded-lg">
          <button
            onClick={() => setMode("draw")}
            className={cn(
              "p-2 rounded-md transition-all",
              mode === "draw" ? "bg-purple-600 text-white shadow-lg" : "text-zinc-400 hover:text-white"
            )}
            title="Brush"
          >
            <Pencil size={20} />
          </button>
          <button
            onClick={() => setMode("erase")}
            className={cn(
              "p-2 rounded-md transition-all",
              mode === "erase" ? "bg-purple-600 text-white shadow-lg" : "text-zinc-400 hover:text-white"
            )}
            title="Eraser"
          >
            <Eraser size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-1 w-32">
          <label className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Brush Size</label>
          <input
            type="range"
            min="5"
            max="100"
            value={brushSize}
            onChange={(e) => setBrushSize(parseInt(e.target.value))}
            className="accent-purple-500 h-1 bg-zinc-800 rounded-lg cursor-pointer"
          />
        </div>

        <button
          onClick={clearMask}
          className="p-2 text-zinc-400 hover:text-red-400 transition-colors"
          title="Clear Mask"
        >
          <Trash2 size={20} />
        </button>
      </div>
    </div>
  );
};
