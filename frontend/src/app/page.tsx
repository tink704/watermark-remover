"use client";

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  Download,
  Sparkles,
  X,
  ChevronRight,
  RotateCcw,
  Wand2,
  ImagePlus,
  CheckCircle2,
  Sun,
  Leaf
} from "lucide-react";
import { CanvasMask } from "@/components/CanvasMask";
import { cn } from "@/lib/utils";

type Step = "upload" | "paint" | "result";

export default function Home() {
  const [step, setStep] = useState<Step>("upload");
  const [image, setImage] = useState<string | null>(null);
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [maskBlob, setMaskBlob] = useState<Blob | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const loadFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    setOriginalFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setImage(e.target?.result as string);
      setResult(null);
      setMaskBlob(null);
      setError(null);
      setStep("paint");
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) loadFile(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  }, []);

  const processImage = async () => {
    if (!image || !maskBlob) return;
    setIsProcessing(true);
    setError(null);

    try {
      const formData = new FormData();
      const imgResponse = await fetch(image);
      const imageBlob = await imgResponse.blob();
      formData.append("image", imageBlob, "image.png");
      formData.append("mask", maskBlob, "mask.png");

      const res = await fetch("/api/process", {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const blob = await res.blob();
        setResult(URL.createObjectURL(blob));
        setStep("result");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Processing failed. Please try again.");
      }
    } catch (err) {
      setError("Network error. Is the server running?");
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadResult = () => {
    if (!result) return;
    const a = document.createElement("a");
    a.href = result;
    a.download = "clearview-result.png";
    a.click();
  };

  const reset = () => {
    setImage(null);
    setOriginalFile(null);
    setMaskBlob(null);
    setResult(null);
    setError(null);
    setStep("upload");
  };

  const STEPS = [
    { id: "upload", label: "Upload", icon: ImagePlus },
    { id: "paint", label: "Paint Mask", icon: Wand2 },
    { id: "result", label: "Result", icon: CheckCircle2 },
  ];

  return (
    <main className="min-h-screen bg-background text-foreground font-[family-name:var(--font-geist-sans)] selection:bg-primary/20 flex flex-col relative overflow-hidden">
      {/* Ambient background glows - softer, warmer */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
        <div className="absolute -top-[10%] -left-[10%] w-[50%] h-[50%] bg-[#F4E1D2]/50 blur-[120px] rounded-full mix-blend-multiply opacity-70" />
        <div className="absolute top-[30%] -right-[10%] w-[40%] h-[40%] bg-[#DCE5DF]/60 blur-[100px] rounded-full mix-blend-multiply opacity-60" />
      </div>

      {/* ── Navbar ─────────────────────────────────────────────── */}
      <nav className="relative z-10 px-8 py-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-white border border-stone-200 rounded-2xl flex items-center justify-center shadow-sm">
            <Leaf size={20} className="text-secondary" />
          </div>
          <span className="text-xl font-medium tracking-tight text-stone-800">ClearView</span>
        </div>

        <div className="hidden md:flex items-center gap-8 text-sm font-medium text-stone-500">
          <a href="#how" className="hover:text-stone-800 transition-colors">How it works</a>
          <a
            href="https://github.com/tink704/watermark-remover"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 bg-white hover:bg-stone-50 border border-stone-200 px-5 py-2.5 rounded-full transition-all text-stone-700 shadow-sm hover:shadow-md"
          >
            GitHub
          </a>
        </div>
      </nav>

      {/* ── Hero ───────────────────────────────────────────────── */}
      <div className="relative z-10 max-w-6xl mx-auto px-6 pt-8 pb-12 w-full flex-grow flex flex-col items-center">
        <AnimatePresence mode="wait">
          {step === "upload" && (
            <motion.header
              key="header"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-center mb-12 mt-4"
            >
              <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-primary bg-primary/10 border border-primary/20 px-4 py-2 rounded-full mb-8">
                <Sun size={14} /> Free, Local, Private
              </div>
              <h2 className="text-5xl md:text-6xl font-medium mb-6 leading-tight text-stone-800 tracking-tight">
                Restore your photos, <br />
                <span className="text-primary italic">naturally.</span>
              </h2>
              <p className="text-stone-500 text-lg max-w-2xl mx-auto leading-relaxed font-light">
                Gently remove unwanted watermarks, objects, or text. Our local AI blends the background seamlessly, bringing your images back to life.
              </p>
            </motion.header>
          )}
        </AnimatePresence>

        {/* ── Step Indicator ─────────────────────────────────────── */}
        {step !== "upload" && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-center gap-3 mb-10"
          >
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const isActive = s.id === step;
              const isDone =
                (step === "paint" && i === 0) ||
                (step === "result" && i <= 1);

              return (
                <React.Fragment key={s.id}>
                  <div className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-full text-sm transition-all",
                    isActive
                      ? "bg-white text-primary border border-primary/20 shadow-sm font-medium"
                      : isDone
                      ? "bg-stone-100 text-secondary border border-stone-200"
                      : "bg-transparent text-stone-400"
                  )}>
                    <Icon size={16} className={isActive || isDone ? "opacity-100" : "opacity-50"} />
                    <span className={isActive ? "font-medium" : ""}>{s.label}</span>
                  </div>
                  {i < STEPS.length - 1 && (
                    <div className={cn("h-px w-8", isDone ? "bg-stone-300" : "bg-stone-200")} />
                  )}
                </React.Fragment>
              );
            })}
          </motion.div>
        )}

        {/* ── Main Content ───────────────────────────────────────── */}
        <AnimatePresence mode="wait">

          {/* UPLOAD STEP */}
          {step === "upload" && (
            <motion.div
              key="upload"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="max-w-3xl w-full mx-auto"
            >
              <label
                className="group relative block cursor-pointer"
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <div className={cn(
                  "absolute inset-0 rounded-[2rem] transition-all duration-500",
                  isDragging
                    ? "bg-primary/5 scale-[1.02]"
                    : "bg-white shadow-sm group-hover:shadow-md"
                )} />
                <div className={cn(
                  "relative border-2 border-dashed rounded-[2rem] p-16 md:p-24 text-center transition-all duration-300 flex flex-col items-center justify-center min-h-[360px]",
                  isDragging
                    ? "border-primary bg-primary/5"
                    : "border-stone-200 group-hover:border-primary/40 bg-white"
                )}>
                  <motion.div
                    animate={{ y: isDragging ? -8 : 0 }}
                    className="mb-6 p-5 bg-stone-50 rounded-full text-stone-400 group-hover:text-primary transition-colors duration-300"
                  >
                    <Upload size={32} strokeWidth={1.5} />
                  </motion.div>
                  <h3 className="text-2xl font-medium mb-3 text-stone-800">
                    {isDragging ? "Drop your photo gently..." : "Select a photo"}
                  </h3>
                  <p className="text-stone-500 text-sm font-light">or drag and drop here (PNG, JPG, WebP)</p>
                  <input id="file-upload" type="file" className="hidden" onChange={handleUpload} accept="image/*" />
                </div>
              </label>

              {/* How it works */}
              <div id="how" className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-8 text-center px-4">
                {[
                  { icon: ImagePlus, title: "1. Select", desc: "Choose any photo that needs tidying up." },
                  { icon: Wand2, title: "2. Brush", desc: "Gently paint over the area you want to remove." },
                  { icon: Sparkles, title: "3. Restore", desc: "Our AI naturally fills in the background." },
                ].map(({ icon: Icon, title, desc }) => (
                  <div key={title} className="flex flex-col items-center">
                    <div className="p-4 bg-white border border-stone-100 rounded-2xl text-stone-400 mb-4 shadow-sm">
                      <Icon size={24} strokeWidth={1.5} />
                    </div>
                    <p className="font-medium text-stone-800 mb-2">{title}</p>
                    <p className="text-stone-500 text-sm leading-relaxed font-light">{desc}</p>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* PAINT STEP */}
          {step === "paint" && image && (
            <motion.div
              key="paint"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center gap-6 w-full max-w-5xl"
            >
              <div className="flex flex-wrap items-center justify-between w-full px-2 gap-4">
                <button
                  id="btn-cancel"
                  onClick={reset}
                  className="flex items-center gap-2 text-sm text-stone-500 hover:text-stone-800 transition-colors"
                >
                  <X size={16} /> Cancel
                </button>

                <div className="flex items-center gap-2 text-sm text-stone-600 bg-white px-5 py-2 rounded-full border border-stone-200 shadow-sm">
                  <Wand2 size={14} className="text-primary" /> Paint over the unwanted area
                </div>

                <button
                  id="btn-process"
                  onClick={processImage}
                  disabled={isProcessing}
                  className={cn(
                    "flex items-center gap-2 px-6 py-2.5 rounded-full font-medium text-sm transition-all",
                    !isProcessing
                      ? "bg-primary text-white hover:bg-[#d46d53] shadow-sm hover:shadow-md"
                      : "bg-stone-200 text-stone-400 cursor-not-allowed"
                  )}
                >
                  {isProcessing ? (
                    <>
                      <div className="w-4 h-4 border-2 border-stone-300 border-t-white rounded-full animate-spin" />
                      Restoring...
                    </>
                  ) : (
                    <>Clean Image <ChevronRight size={16} /></>
                  )}
                </button>
              </div>

              {error && (
                <div className="w-full px-2">
                  <div className="bg-red-50 border border-red-100 text-red-600 text-sm px-5 py-4 rounded-2xl flex items-center gap-3">
                    <div className="p-1 bg-red-100 rounded-full"><X size={14} className="text-red-600"/></div>
                    {error}
                  </div>
                </div>
              )}

              <CanvasMask imageSrc={image} onExport={setMaskBlob} />
            </motion.div>
          )}

          {/* RESULT STEP */}
          {step === "result" && result && image && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col items-center gap-10 w-full max-w-5xl mx-auto"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                <div className="flex flex-col gap-3">
                  <span className="text-xs font-medium uppercase tracking-widest text-stone-400 ml-2">Original</span>
                  <div className="rounded-[2rem] overflow-hidden border border-stone-200 bg-white shadow-sm p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={image} alt="Original" className="w-full object-contain max-h-[500px] rounded-2xl" />
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <span className="text-xs font-medium uppercase tracking-widest text-secondary ml-2 flex items-center gap-2">
                    <Sparkles size={12}/> Restored
                  </span>
                  <div className="rounded-[2rem] overflow-hidden border border-stone-200 bg-white shadow-md p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={result} alt="Watermark removed" className="w-full object-contain max-h-[500px] rounded-2xl" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 flex-wrap justify-center mt-4">
                <button
                  id="btn-try-again"
                  onClick={() => { setResult(null); setStep("paint"); }}
                  className="flex items-center gap-2 px-6 py-3 bg-white text-stone-600 hover:bg-stone-50 border border-stone-200 rounded-full font-medium transition-all shadow-sm"
                >
                  <RotateCcw size={18} /> Adjust Mask
                </button>
                <button
                  id="btn-new"
                  onClick={reset}
                  className="flex items-center gap-2 px-6 py-3 bg-white text-stone-600 hover:bg-stone-50 border border-stone-200 rounded-full font-medium transition-all shadow-sm"
                >
                  <ImagePlus size={18} /> New Photo
                </button>
                <button
                  id="btn-download"
                  onClick={downloadResult}
                  className="flex items-center gap-2 px-8 py-3 bg-primary text-white hover:bg-[#d46d53] rounded-full font-medium transition-all shadow-sm hover:shadow-md"
                >
                  <Download size={18} /> Download
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

      {/* ── Footer ─────────────────────────────────────────────── */}
      <footer className="relative z-10 mt-auto py-8 text-center text-stone-400 text-sm font-light">
        <p>© 2026 ClearView AI · Handcrafted for privacy and simplicity.</p>
      </footer>
    </main>
  );
}
