"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Cpu,
  Info,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ScannerViewfinder } from "@/components/scanner/ScannerViewfinder";
import {
  Badge,
  BinCategoryBadge,
  Card,
  PageHeader,
  ReusePotentialBadge,
} from "@/components/ui/Primitives";
import { SCAN_SAMPLES } from "@/data/mockData";
import { useEcoLoop } from "@/lib/ecoloopStore";
import { ScanSample } from "@/types/ecoloop";

export default function ScanPage() {
  const router = useRouter();
  const { performScan } = useEcoLoop();

  const [isScanning, setIsScanning] = useState(false);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [scanningLabel, setScanningLabel] = useState(
    "Analyzing material & reuse potential..."
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const triggerSampleScan = (sample: ScanSample) => {
    if (isScanning) return;
    setPreviewImageUrl(sample.imageUrl);
    setScanningLabel(`Scanning ${sample.name}...`);
    setIsScanning(true);

    timerRef.current = setTimeout(() => {
      performScan({ sampleId: sample.id });
      router.push("/scan/result");
    }, 1100);
  };

  const handleImageCaptured = ({
    fileName,
    customImageUrl,
  }: {
    fileName: string;
    customImageUrl: string;
  }) => {
    if (isScanning) return;
    setPreviewImageUrl(customImageUrl);
    setScanningLabel(`Classifying ${fileName}...`);
    setIsScanning(true);

    timerRef.current = setTimeout(() => {
      performScan({ fileName, customImageUrl });
      router.push("/scan/result");
    }, 1200);
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          eyebrow="Step 1 · AI Snap & Sort"
          title="Scan Household Item"
          subtitle="Snap a photo, upload an image, or pick a curated demo item to classify its bin stream and hyperlocal reuse potential."
        />

        {/* Transparent Simulated AI Disclosure Banner */}
        <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-[#40916C]/30 bg-[#D8F3DC]/55 px-4 py-3 text-xs sm:text-sm text-[#1B4332]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4332] px-2.5 py-0.5 text-[11px] font-bold text-white">
            <Cpu className="h-3 w-3" />
            Simulated AI
          </span>
          <p className="font-medium leading-snug">
            Simulated AI Classifier — predictions use curated demo inference for
            the expo prototype.
          </p>
        </div>

        {/* Two-Column Scanner Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Interactive Viewfinder */}
          <Card padding="md" className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                  Camera & Photo Dropzone
                </h2>
                <p className="text-xs text-[#5C6B63]">
                  Runs a 1.2s simulated vision sweep before showing sorting
                  guidance
                </p>
              </div>
              <Badge variant="neutral">Local Preview</Badge>
            </div>

            <ScannerViewfinder
              isScanning={isScanning}
              previewImageUrl={previewImageUrl}
              scanningLabel={scanningLabel}
              onImageCaptured={handleImageCaptured}
            />

            <div className="rounded-xl border border-[#E5E8E2] bg-[#F7F7F2] px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#5C6B63]">
              <Info className="h-4 w-4 shrink-0 text-[#40916C] mt-0.5" />
              <span>
                Tip: Filenames containing keywords like{" "}
                <strong className="text-[#1C2420]">cardboard</strong>,{" "}
                <strong className="text-[#1C2420]">glass</strong>,{" "}
                <strong className="text-[#1C2420]">bottle</strong>, or{" "}
                <strong className="text-[#1C2420]">coffee</strong> trigger
                matching simulated predictions.
              </span>
            </div>
          </Card>

          {/* Right Column: Quick-Pick Demo Samples */}
          <Card padding="md" className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1C2420]">
                  Quick-Pick Demo Samples
                </h2>
                <p className="text-xs text-[#5C6B63]">
                  One-tap curated household items for live Expo walkthroughs
                </p>
              </div>
              <Badge variant="mint">
                <Sparkles className="h-3 w-3" />
                {SCAN_SAMPLES.length} Items
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SCAN_SAMPLES.map((sample) => {
                const isExpoPick = sample.id === "sample-cardboard-box";
                return (
                  <button
                    key={sample.id}
                    type="button"
                    disabled={isScanning}
                    onClick={() => triggerSampleScan(sample)}
                    className={`group text-left rounded-2xl border p-3.5 transition-all cursor-pointer disabled:opacity-60 disabled:pointer-events-none ${
                      isExpoPick
                        ? "border-[#1B4332] bg-[#D8F3DC]/40 shadow-[0_6px_20px_-12px_rgba(27,67,50,0.35)] hover:bg-[#D8F3DC]/65"
                        : "border-[#E5E8E2] bg-[#F7F7F2]/70 hover:border-[#40916C]/50 hover:bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2.5">
                      <div className="h-14 w-14 shrink-0 rounded-xl bg-white border border-[#E5E8E2] p-1.5 flex items-center justify-center">
                        <img
                          src={sample.imageUrl}
                          alt={sample.name}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {isExpoPick && (
                          <Badge variant="forest">Expo Demo Pick</Badge>
                        )}
                        <span className="text-[11px] font-bold text-[#40916C] tabular-nums">
                          {sample.confidence}% conf.
                        </span>
                      </div>
                    </div>

                    <p className="text-sm font-bold text-[#1C2420] group-hover:text-[#1B4332] transition-colors">
                      {sample.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C6B63] line-clamp-2 leading-snug">
                      {sample.subtitle}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <BinCategoryBadge category={sample.category} />
                      <ReusePotentialBadge potential={sample.reusePotential} />
                    </div>

                    <div className="mt-3 pt-2 border-t border-[#E5E8E2]/80 flex items-center justify-between text-[11px] font-semibold text-[#1B4332]">
                      <span>Tap to simulate scan</span>
                      <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
