"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, Download, Sparkles, X, ChevronRight, ImageIcon } from "lucide-react";
import { CanvasMask } from "@/components/CanvasMask";
import { cn } from "@/lib/utils";

export default function Home() {
  const [image, setImage] = useState<string | null>(null);
  const [maskBlob, setMaskBlob] = useState<Blob | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setImage(event.target?.result as string);
        setResult(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const processImage = async () => {
    if (!image || !maskBlob) return;

    setIsProcessing(true);
    
    // Create FormData
    const formData = new FormData();
    // Convert base64 image to blob
    const response = await fetch(image);
    const imageBlob = await response.blob();
    
    formData.append("image", imageBlob, "image.png");
    formData.append("mask", maskBlob, "mask.png");

    try {
      const res = await fetch("/api/process", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const resultBlob = await res.blob();
        setResult(URL.createObjectURL(resultBlob));
      } else {
        console.error("Processing failed");
        alert("Processing failed. Please check backend connection.");
      }
    } catch (error) {
      console.error("Error processing image:", error);
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadResult = () => {
    if (!result) return;
    const link = document.createElement("a");
    link.href = result;
    link.download = "no-watermark.png";
    link.click();
  };

  const reset = () => {
    setImage(null);
    setMaskBlob(null);
    setResult(null);
  };

  return (
    <main className="min-h-screen bg-[#0a0a0c] text-white font-[family-name:var(--font-geist-sans)] selection:bg-purple-500/30">
      {/* Background Glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-purple-900/20 blur-[120px] rounded-full" />
        <div className="absolute top-[20%] -right-[10%] w-[30%] h-[30%] bg-blue-900/10 blur-[100px] rounded-full" />
      </div>

      <nav className="relative z-10 border-b border-white/5 bg-black/20 backdrop-blur-xl px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-purple-500 to-blue-500 rounded-lg flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Sparkles size={18} className="text-white" />
          </div>
          <h1 className="text-lg font-bold tracking-tight">ClearView AI</h1>
        </div>
        <div className="flex items-center gap-6 text-sm text-zinc-400">
          <a href="#" className="hover:text-white transition-colors">How it works</a>
          <a href="#" className="hover:text-white transition-colors">Pricing</a>
          <button className="bg-white/5 hover:bg-white/10 text-white px-4 py-2 rounded-full border border-white/10 transition-all">
            Github
          </button>
        </div>
      </nav>

      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-12 pb-24">
        <header className="text-center mb-12">
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl md:text-6xl font-extrabold mb-4 bg-clip-text text-transparent bg-gradient-to-b from-white to-zinc-500"
          >
            Remove Watermarks. <br /> Effortlessly.
          </motion.h2>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-zinc-400 text-lg max-w-xl mx-auto"
          >
            A lightweight, local-first tool to clean your photos using smart AI inpainting. No subscriptions, no cloud costs.
          </motion.p>
        </header>

        <AnimatePresence mode="wait">
          {!image ? (
            <motion.div
              key="upload"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-2xl mx-auto"
            >
              <label className="group relative block cursor-pointer">
                <div className="absolute -inset-1 bg-gradient-to-r from-purple-600 to-blue-600 rounded-[2rem] blur opacity-25 group-hover:opacity-40 transition duration-1000"></div>
                <div className="relative bg-zinc-900 border-2 border-dashed border-zinc-800 rounded-[2rem] p-16 text-center hover:border-purple-500/50 transition-all duration-300">
                  <div className="mb-6 inline-flex p-4 bg-zinc-800 rounded-2xl text-purple-400 group-hover:scale-110 transition-transform duration-300">
                    <Upload size={32} />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">Drop your image here</h3>
                  <p className="text-zinc-500 text-sm">PNG, JPG or WebP (Max 10MB)</p>
                  <input type="file" className="hidden" onChange={handleUpload} accept="image/*" />
                </div>
              </label>
            </motion.div>
          ) : (
            <motion.div
              key="editor"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-8"
            >
              {!result ? (
                <>
                  <div className="flex items-center justify-between w-full max-w-4xl px-4">
                    <button 
                      onClick={reset}
                      className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors"
                    >
                      <X size={18} /> Cancel
                    </button>
                    <div className="flex items-center gap-2 text-sm text-purple-400 font-medium bg-purple-500/10 px-4 py-1.5 rounded-full border border-purple-500/20">
                      <Sparkles size={14} /> Brush over the watermark area
                    </div>
                    <button 
                      onClick={processImage}
                      disabled={!maskBlob || isProcessing}
                      className={cn(
                        "flex items-center gap-2 px-6 py-2.5 rounded-full font-bold transition-all shadow-lg",
                        maskBlob && !isProcessing 
                          ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:scale-105 shadow-purple-500/25" 
                          : "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                      )}
                    >
                      {isProcessing ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>Process <ChevronRight size={18} /></>
                      )}
                    </button>
                  </div>

                  <CanvasMask 
                    imageSrc={image} 
                    onExport={(blob) => setMaskBlob(blob)} 
                  />
                </>
              ) : (
                <div className="flex flex-col items-center gap-12 w-full max-w-5xl">
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                      <div className="space-y-4">
                        <span className="text-xs uppercase tracking-widest text-zinc-500 font-bold ml-2">Original</span>
                        <div className="rounded-2xl overflow-hidden border border-white/5 bg-zinc-900 shadow-xl aspect-video relative">
                            <img src={image} alt="Original" className="w-full h-full object-contain" />
                        </div>
                      </div>
                      <div className="space-y-4">
                        <span className="text-xs uppercase tracking-widest text-purple-400 font-bold ml-2">Result</span>
                        <div className="rounded-2xl overflow-hidden border border-purple-500/20 bg-zinc-900 shadow-2xl shadow-purple-500/10 aspect-video relative">
                            <img src={result} alt="Result" className="w-full h-full object-contain" />
                        </div>
                      </div>
                   </div>

                   <div className="flex items-center gap-4">
                      <button 
                        onClick={() => setResult(null)}
                        className="px-8 py-4 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl font-bold transition-all flex items-center gap-2 border border-white/5"
                      >
                        <RotateCcw size={20} /> Try Again
                      </button>
                      <button 
                        onClick={downloadResult}
                        className="px-8 py-4 bg-white text-black hover:bg-zinc-200 rounded-2xl font-bold transition-all flex items-center gap-2 shadow-xl shadow-white/5"
                      >
                        <Download size={20} /> Download Image
                      </button>
                   </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <footer className="mt-auto py-12 px-8 border-t border-white/5 text-center text-zinc-600 text-sm">
        <p>© 2026 ClearView AI. All rights reserved.</p>
        <p className="mt-2">Made with ✨ for the local-first web.</p>
      </footer>
    </main>
  );
}
