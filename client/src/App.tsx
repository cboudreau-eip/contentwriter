import { useState } from "react";
import ConfigStep from "./steps/ConfigStep.tsx";
import OutlineStep from "./steps/OutlineStep.tsx";
import ArticleStep from "./steps/ArticleStep.tsx";
import type { PipelineConfig, Outline, ArticleResult } from "./types.ts";

type Step = "config" | "outline" | "article";

export default function App() {
  const [step, setStep] = useState<Step>("config");
  const [config, setConfig] = useState<PipelineConfig | null>(null);
  const [outline, setOutline] = useState<Outline | null>(null);
  const [result, setResult] = useState<ArticleResult | null>(null);

  function handleConfigDone(cfg: PipelineConfig, generatedOutline: Outline) {
    setConfig(cfg);
    setOutline(generatedOutline);
    setStep("outline");
  }

  function handleOutlineDone(finalOutline: Outline) {
    setOutline(finalOutline);
    setStep("article");
  }

  function handleArticleDone(r: ArticleResult) {
    setResult(r);
  }

  function reset() {
    setStep("config");
    setConfig(null);
    setOutline(null);
    setResult(null);
  }

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "24px 16px" }}>
      <header style={{ marginBottom: 28 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: "#1a1a2e" }}>Content Writer</h1>
            <p style={{ fontSize: 13, color: "#6b7280", marginTop: 2 }}>
              Keyword → Outline → Article
            </p>
          </div>
          {step !== "config" && (
            <button className="btn-secondary" onClick={reset} style={{ fontSize: 13 }}>
              ← Start over
            </button>
          )}
        </div>
        <StepIndicator current={step} />
      </header>

      {step === "config" && <ConfigStep onDone={handleConfigDone} />}
      {step === "outline" && outline && config && (
        <OutlineStep outline={outline} config={config} onDone={handleOutlineDone} />
      )}
      {step === "article" && outline && config && (
        <ArticleStep
          outline={outline}
          config={config}
          result={result}
          onResult={handleArticleDone}
        />
      )}
    </div>
  );
}

function StepIndicator({ current }: { current: Step }) {
  const steps: { id: Step; label: string }[] = [
    { id: "config", label: "1. Settings" },
    { id: "outline", label: "2. Outline" },
    { id: "article", label: "3. Article" },
  ];
  return (
    <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
      {steps.map((s) => (
        <div
          key={s.id}
          style={{
            padding: "4px 12px",
            borderRadius: 20,
            fontSize: 12,
            fontWeight: 500,
            background: current === s.id ? "#6366f1" : "#e5e7eb",
            color: current === s.id ? "#fff" : "#6b7280",
          }}
        >
          {s.label}
        </div>
      ))}
    </div>
  );
}
