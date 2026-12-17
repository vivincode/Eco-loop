"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CameraOff,
  ImagePlus,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import { Badge, Button } from "@/components/ui/Primitives";

export interface ScannerViewfinderProps {
  isScanning: boolean;
  previewImageUrl: string | null;
  scanningLabel: string;
  onImageCaptured: (payload: {
    fileName: string;
    customImageUrl: string;
  }) => void;
}

export function ScannerViewfinder({
  isScanning,
  previewImageUrl,
  scanningLabel,
  onImageCaptured,
}: ScannerViewfinderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  const handleStartCamera = async () => {
    setCameraError(null);
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        "Live webcam access is unavailable in this browser context. Upload a photo or choose a Quick-Pick sample."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError(
        "Camera permission was blocked or no webcam was found. Use Upload Photo or click a Quick-Pick Demo Sample instead."
      );
      stopCamera();
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    if (!video) return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    stopCamera();
    onImageCaptured({
      fileName: `camera-snap-${Date.now()}.jpg`,
      customImageUrl: dataUrl,
    });
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      setCameraError("Please select an image file (PNG, JPG, WebP, or SVG).");
      return;
    }
    setCameraError(null);
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onImageCaptured({
          fileName: file.name,
          customImageUrl: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isScanning) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  return (
    <div className="space-y-4">
      {/* Viewfinder Frame */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isScanning) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative aspect-[4/3] w-full overflow-hidden rounded-2xl border-2 transition-colors ${
          isDragging
            ? "border-[#1B4332] bg-[#D8F3DC]/40"
            : "border-dashed border-[#40916C]/45 bg-[#1C2420]"
        }`}
      >
        {/* Corner Reticles */}
        <span className="pointer-events-none absolute top-3 left-3 z-20 h-5 w-5 border-t-2 border-l-2 border-[#D8F3DC] rounded-tl-md" />
        <span className="pointer-events-none absolute top-3 right-3 z-20 h-5 w-5 border-t-2 border-r-2 border-[#D8F3DC] rounded-tr-md" />
        <span className="pointer-events-none absolute bottom-3 left-3 z-20 h-5 w-5 border-b-2 border-l-2 border-[#D8F3DC] rounded-bl-md" />
        <span className="pointer-events-none absolute bottom-3 right-3 z-20 h-5 w-5 border-b-2 border-r-2 border-[#D8F3DC] rounded-br-md" />

        {/* Live Camera Video */}
        {cameraActive && !isScanning && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full object-cover"
          />
        )}

        {/* Preview Image */}
        {!cameraActive && previewImageUrl && (
          <div className="h-full w-full bg-[#F7F7F2] flex items-center justify-center p-6">
            <img
              src={previewImageUrl}
              alt="Scanned item preview"
              className="max-h-full max-w-full object-contain rounded-xl"
            />
          </div>
        )}

        {/* Idle Dropzone Prompt */}
        {!cameraActive && !previewImageUrl && (
          <div className="h-full w-full bg-gradient-to-br from-[#1B4332] via-[#1C2420] to-[#143326] text-white flex flex-col items-center justify-center p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 border border-white/15 mb-4">
              <ImagePlus className="h-7 w-7 text-[#D8F3DC]" />
            </div>
            <p className="text-sm sm:text-base font-bold">
              Drop an item photo or toggle live camera
            </p>
            <p className="mt-1.5 max-w-xs text-xs text-[#D8F3DC]/80 leading-relaxed">
              Supports cardboard, glass jars, PET bottles, coffee grounds,
              batteries, and USB cables.
            </p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#D8F3DC] px-4 py-2 text-xs font-bold text-[#1B4332] hover:bg-[#C6ECCB] transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              Choose Image File
            </button>
          </div>
        )}

        {/* Active Scan Sweep Overlay */}
        {isScanning && (
          <div className="absolute inset-0 z-30 bg-[#1B4332]/45 backdrop-blur-[1px] flex flex-col justify-between p-4">
            <div className="animate-scan-sweep h-1.5 w-full rounded-full bg-gradient-to-r from-transparent via-[#D8F3DC] to-transparent shadow-[0_0_18px_rgba(216,243,220,0.95)]" />
            <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full bg-[#1B4332]/95 border border-[#D8F3DC]/40 px-4 py-2 text-xs font-bold text-white shadow-lg">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D8F3DC]" />
              <span>{scanningLabel}</span>
            </div>
          </div>
        )}

        {/* Status Pill */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20">
          <Badge variant="forest" className="bg-[#1B4332]/90 backdrop-blur-xs">
            <Sparkles className="h-3 w-3 text-[#D8F3DC]" />
            {isScanning
              ? "Running Simulated AI..."
              : cameraActive
              ? "Live Camera Ready"
              : "Viewfinder Ready"}
          </Badge>
        </div>
      </div>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload waste item image"
      />

      {/* Camera Error Fallback Alert */}
      {cameraError && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
          <p className="leading-relaxed">{cameraError}</p>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        {cameraActive ? (
          <>
            <Button
              variant="primary"
              size="md"
              onClick={handleCaptureFrame}
              disabled={isScanning}
              className="flex-1"
            >
              <Camera className="h-4 w-4" />
              Capture & Analyze Frame
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={stopCamera}
              disabled={isScanning}
            >
              <CameraOff className="h-4 w-4" />
              Stop Camera
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="primary"
              size="md"
              onClick={() => fileInputRef.current?.click()}
              disabled={isScanning}
              className="flex-1"
            >
              <Upload className="h-4 w-4" />
              Upload Photo
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={handleStartCamera}
              disabled={isScanning}
              className="flex-1"
            >
              <Camera className="h-4 w-4" />
              Use Live Camera
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
