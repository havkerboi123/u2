// @ts-nocheck
"use client";
/* eslint-disable @next/next/no-img-element */

import type React from "react";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";

type WelcomeProps = {
  startButtonText?: string;
  onStartCall: () => void;
  disabled?: boolean;
  onAnalyzed?: (id: string, data: { type: string; levels: AnalysisLevel[]; concerns: string[] }) => void;
};

type AnalysisLevel = {
  name: string;
  value: string;
  reference_range?: string | null;
  what_it_is: string;
  your_level_means: string;
  why_it_matters: string;
  possible_causes?: string | null;
};

type AnalysisResponse = {
  success: boolean;
  id: string;
  timestamp: string;
  data: {
    type: string;
    levels: AnalysisLevel[];
    concerns: string[];
    summary?: string;
    audioUrl?: string;
  };
  error?: string;
  message?: string;
};

export default function Welcome({
  startButtonText = "Talk over Web",
  onStartCall,
  disabled,
  onAnalyzed,
}: WelcomeProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isMakingCall, setIsMakingCall] = useState(false);

  const canStart = useMemo(() => analysis?.success === true, [analysis]);

  const onFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setAnalysis(null);
    const file = e.target.files?.[0] ?? null;
    if (file && file.type !== "image/png") {
      setError("Please upload a .png file.");
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file ?? null);
  }, []);

  const onSubmit = useCallback(async () => {
    if (!selectedFile) {
      setError("Please choose a .png file first.");
      return;
    }
    setIsSubmitting(true);
    setError(null);
    setAnalysis(null);
    try {
      const form = new FormData();
      form.append("image", selectedFile);
      const resp = await fetch("/api/analyze", { method: "POST", body: form });
      const json = (await resp.json()) as AnalysisResponse;
      if (!resp.ok || !json.success) {
        setError(json.message || json.error || "Failed to analyze the image.");
      } else {
        setAnalysis(json);
        try {
          onAnalyzed?.(json.id, json.data);
        } catch {}
      }
    } catch (e: any) {
      setError(e?.message ?? "Network error");
    } finally {
      setIsSubmitting(false);
    }
  }, [selectedFile, onAnalyzed]);

  const playAudio = useCallback(async () => {
    if (!analysis?.data?.audioUrl) return;
    setIsPlayingAudio(true);
    try {
      const audio = new Audio(analysis.data.audioUrl);
      audio.onended = () => setIsPlayingAudio(false);
      audio.onerror = () => setIsPlayingAudio(false);
      await audio.play();
    } catch (error) {
      console.error("Audio playback failed:", error);
      setIsPlayingAudio(false);
    }
  }, [analysis]);

  const makeCall = useCallback(async () => {
    setIsMakingCall(true);
    try {
      const response = await fetch("/api/make-call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: "+9203028673105",
          roomName: analysis?.id ? `medvoice-${analysis.id}` : "medvoice-general",
        }),
      });
      const result = await response.json();
      if (result.success) {
        console.log("Call initiated successfully:", result);
      } else {
        console.error("Call failed:", result.error);
      }
    } catch (error) {
      console.error("Call request failed:", error);
    } finally {
      setIsMakingCall(false);
    }
  }, [analysis]);

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto max-w-6xl px-6 py-10">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-md border border-border bg-card">
              <span className="text-xs font-semibold tracking-tight">MV</span>
            </div>
            <span className="font-semibold tracking-tight">MedVoice</span>
          </div>
        </header>

        {/* Hero */}
        <section className="mt-16 grid place-items-center gap-8">
          <div className="max-w-2xl text-center">
            <h1 className="text-4xl md:text-5xl font-semibold text-balance">Understand your medical documents</h1>
            <p className="mt-4 text-muted-foreground leading-relaxed">
              A voice agent that explains labs, prescriptions, and doctor notes in clear language. Private, simple, and
              secure.
            </p>

            <div className="mt-8 flex flex-col gap-4">
              {/* Upload Card */}
              <div className="mx-auto max-w-3xl rounded-lg border border-border bg-card p-4 text-left">
                <label htmlFor="report-upload" className="block text-sm text-muted-foreground">
                  Upload your medical report (.png only)
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <input
                    id="report-upload"
                    type="file"
                    accept="image/png"
                    onChange={onFileChange}
                    className="max-w-xs text-sm border border-input rounded-md px-3 py-2 bg-background file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2 file:text-foreground"
                    aria-describedby={error ? "upload-error" : undefined}
                  />
                  <Button onClick={onSubmit} disabled={!selectedFile || isSubmitting} variant="default" size="sm">
                    {isSubmitting ? "Analyzing…" : "Analyze"}
                  </Button>
                </div>
                {error && (
                  <p id="upload-error" className="mt-2 text-sm text-destructive">
                    {error}
                  </p>
                )}
              </div>

              {/* Analysis Result */}
              {analysis && analysis.success && (
                <div className="mx-auto max-w-4xl rounded-lg border border-border bg-card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold">Report analysis</h3>
                    <span className="rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground">
                      {analysis.data.type}
                    </span>
                  </div>

                  {/* Report ID */}
                  <div className="mt-4 rounded-md border border-border bg-background p-4">
                    <div className="mb-2 text-sm font-medium text-muted-foreground">Report ID</div>
                    <div className="flex flex-wrap items-center gap-3">
                      <code className="rounded-md border border-border bg-card px-3 py-2 font-mono text-sm">
                        {analysis.id}
                      </code>
                      <Button
                        onClick={() => navigator.clipboard?.writeText(analysis.id).catch(() => {})}
                        variant="outline"
                        size="sm"
                      >
                        Copy ID
                      </Button>
                    </div>
                  </div>

                  {/* Summary */}
                  {analysis.data.summary && (
                    <div className="mt-4 rounded-md border border-border bg-background p-4">
                      <div className="mb-2 text-sm font-medium text-muted-foreground">Summary</div>
                      <p className="text-sm leading-relaxed text-foreground">{analysis.data.summary}</p>
                    </div>
                  )}

                  {/* Audio Summary */}
                  {analysis.data.audioUrl && (
                    <div className="mt-4 rounded-md border border-border bg-background p-4">
                      <div className="mb-2 text-sm font-medium text-muted-foreground">Audio Summary</div>
                      <div className="flex items-center">
                        <Button onClick={playAudio} disabled={isPlayingAudio} variant="outline" size="sm">
                          {isPlayingAudio ? "Playing…" : "Listen"}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Concerns */}
                  {analysis.data.concerns.length > 0 && (
                    <div className="mt-4 rounded-md border border-border bg-background p-4">
                      <div className="mb-2 text-sm font-medium text-muted-foreground">Concerns</div>
                      <ul className="ml-4 list-disc text-sm text-foreground">
                        {analysis.data.concerns.map((c: string, idx: number) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Levels */}
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {analysis.data.levels.length > 0 &&
                      analysis.data.levels.map((lvl: AnalysisLevel, i: number) => {
                        const isAbnormal =
                          (lvl.your_level_means || "").toLowerCase().includes("above") ||
                          (lvl.your_level_means || "").toLowerCase().includes("below") ||
                          (lvl.possible_causes ?? "") !== "";
                        return (
                          <div
                            key={i}
                            className="rounded-md border border-border bg-background p-4"
                            aria-label={isAbnormal ? "Abnormal level" : "Normal level"}
                          >
                            <div className="flex items-center justify-between">
                              <div className="text-base font-medium">{lvl.name}</div>
                              <div className="rounded-sm border border-border bg-card px-2 py-0.5 text-xs">
                                {lvl.value}
                              </div>
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              Range: {lvl.reference_range ?? "N/A"}
                            </div>
                            <div className="mt-3 space-y-2 text-sm">
                              <div className="text-muted-foreground">{lvl.what_it_is}</div>
                              <div className="font-medium">{lvl.your_level_means}</div>
                              <div className="text-muted-foreground">{lvl.why_it_matters}</div>
                              {lvl.possible_causes && (
                                <div className="text-muted-foreground">Possible causes: {lvl.possible_causes}</div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Actions - BOTH BUTTONS ENABLED ONLY AFTER ANALYSIS */}
              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={onStartCall}
                  disabled={disabled || !canStart}
                  className="px-5 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {startButtonText}
                </button>

                <button
                  onClick={makeCall}
                  disabled={isMakingCall || !canStart}
                  className="px-5 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isMakingCall ? "Calling…" : "Talk over Phone"}
                </button>

                <a
                  href="#how-it-works"
                  className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                >
                  How it works
                </a>
              </div>

              <div className="mt-4 text-xs text-muted-foreground">
                HIPAA-aware patterns • No data sold • Works on mobile/desktop
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mt-24 scroll-mt-20">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-semibold">How it works</h2>
            <p className="mt-2 text-muted-foreground">Three simple steps to understand your medical reports</p>
          </div>

          <div className="grid gap-6 md:grid-cols-3 mb-16">
            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <div className="mx-auto size-8 grid place-items-center rounded-full border border-border text-xs font-medium mb-3">
                1
              </div>
              <h3 className="text-lg font-semibold">Upload</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Add your medical report (labs, prescriptions, or doctor notes).
              </p>
            </div>

            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <div className="mx-auto size-8 grid place-items-center rounded-full border border-border text-xs font-medium mb-3">
                2
              </div>
              <h3 className="text-lg font-semibold">AI Analysis</h3>
              <p className="mt-2 text-sm text-muted-foreground">We break down medical jargon into plain language.</p>
            </div>

            <div className="rounded-lg border border-border bg-card p-6 text-center">
              <div className="mx-auto size-8 grid place-items-center rounded-full border border-border text-xs font-medium mb-3">
                3
              </div>
              <h3 className="text-lg font-semibold">Talk</h3>
              <p className="mt-2 text-sm text-muted-foreground">Ask questions via voice—get answers in real time.</p>
            </div>
          </div>

          {/* Story block */}
          <div className="rounded-xl border border-border bg-card p-6 md:p-10">
            <div className="grid md:grid-cols-2 gap-8 items-center">
              <div>
                <div className="inline-block rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground mb-3">
                  Real world testing
                </div>
                <h3 className="text-2xl font-semibold mb-3">Tested with real patients</h3>
                <p className="text-muted-foreground leading-relaxed">
                  We trialed the experience in a hospital and watched patients finally understand their lab results.
                  That's when we knew this needed to exist.
                </p>
              </div>
              <div>
                <div className="rounded-lg overflow-hidden border border-border">
                  <img
                    src="/uplfit.png"
                    alt="Patients trying the app during hospital testing"
                    className="w-full h-auto object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-16 border-t border-border pt-6 text-sm text-muted-foreground text-center">
          © {new Date().getFullYear()} MedVoice. All rights reserved.
        </footer>
      </div>
    </main>
  );
}