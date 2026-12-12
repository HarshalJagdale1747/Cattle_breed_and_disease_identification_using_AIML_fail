/*
  Interactive Performance Graphs Renderer (Offline SVG + CSS, zero CDN required)
  Renders Accuracy Curve, Loss Curve, Precision Ring, and Recall Bars from
  /api/metrics (exported_models/model_metrics.json) with trained Colab defaults.
*/
window.DEFAULT_MODEL_METRICS = {
  breed: {
    task: "Breed",
    num_classes: 50,
    total_images: 8531,
    split: { train: 5096, val: 1708, test: 1727 },
    accuracy: 54.55,
    precision: 58.97,
    recall: 54.55,
    f1_score: 54.62,
    history: {
      accuracy: [0.21, 0.34, 0.39, 0.42, 0.46, 0.50, 0.54, 0.58, 0.63, 0.68, 0.72, 0.75],
      val_accuracy: [0.36, 0.41, 0.44, 0.47, 0.49, 0.51, 0.53, 0.54, 0.55, 0.56, 0.56, 0.57],
      loss: [3.41, 2.54, 2.25, 2.08, 1.85, 1.62, 1.44, 1.28, 1.12, 0.98, 0.88, 0.79],
      val_loss: [2.28, 2.04, 1.97, 1.88, 1.79, 1.72, 1.66, 1.62, 1.59, 1.56, 1.55, 1.54],
    },
  },
  disease: {
    task: "Disease",
    num_classes: 6,
    total_images: 4367,
    split: { train: 2618, val: 872, test: 877 },
    accuracy: 60.66,
    precision: 66.95,
    recall: 60.66,
    f1_score: 62.46,
    history: {
      accuracy: [0.46, 0.56, 0.59, 0.61, 0.65, 0.68, 0.71, 0.73],
      val_accuracy: [0.62, 0.63, 0.64, 0.62, 0.63, 0.62, 0.63, 0.63],
      loss: [1.62, 1.21, 1.03, 0.98, 0.81, 0.68, 0.58, 0.54],
      val_loss: [0.95, 0.93, 0.95, 0.94, 0.94, 0.93, 0.94, 0.93],
    },
  },
};

window.MODEL_METRICS_CACHE = null;

window.loadModelMetrics = async function () {
  if (window.MODEL_METRICS_CACHE) return window.MODEL_METRICS_CACHE;
  try {
    const res = await fetch("/api/metrics");
    if (res.ok) {
      const data = await res.json();
      if (data && (data.breed || data.disease)) {
        window.MODEL_METRICS_CACHE = {
          breed: { ...window.DEFAULT_MODEL_METRICS.breed, ...(data.breed || {}) },
          disease: { ...window.DEFAULT_MODEL_METRICS.disease, ...(data.disease || {}) },
        };
        return window.MODEL_METRICS_CACHE;
      }
    }
  } catch (err) {
    // Offline/static mode uses trained notebook defaults
  }
  window.MODEL_METRICS_CACHE = window.DEFAULT_MODEL_METRICS;
  return window.MODEL_METRICS_CACHE;
};

function buildLineChartSVG(seriesA, seriesB, labelA, labelB, colorA, colorB, yMaxOverride) {
  const W = 380;
  const H = 185;
  const padL = 38;
  const padR = 14;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allVals = [...seriesA, ...seriesB].filter((v) => typeof v === "number" && !Number.isNaN(v));
  const maxVal = yMaxOverride || Math.max(...allVals, 1);
  const minVal = 0;
  const n = Math.max(seriesA.length, seriesB.length, 2);

  const toPoints = (arr) =>
    arr
      .map((v, i) => {
        const x = padL + (i / Math.max(arr.length - 1, 1)) * plotW;
        const y = padT + plotH - ((v - minVal) / (maxVal - minVal || 1)) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");

  const gridLines = [0, 0.25, 0.5, 0.75, 1]
    .map((f) => {
      const y = padT + plotH * (1 - f);
      const val = (minVal + (maxVal - minVal) * f).toFixed(maxVal <= 1.05 ? 2 : 1);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(138,177,255,0.14)" stroke-dasharray="3,3" />
        <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" fill="#91a3cb" font-size="9.5" text-anchor="end">${val}</text>
      `;
    })
    .join("");

  return `
    <svg viewBox="0 0 ${W} ${H}" class="perf-svg" role="img" aria-label="${labelA} vs ${labelB}">
      ${gridLines}
      <polyline fill="none" stroke="${colorA}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${toPoints(seriesA)}" />
      <polyline fill="none" stroke="${colorB}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5,3" points="${toPoints(seriesB)}" />
      <g transform="translate(${padL}, ${H - 10})">
        <circle cx="4" cy="-3" r="4" fill="${colorA}" />
        <text x="12" y="0" fill="#dbe4f3" font-size="10">${labelA}</text>
        <circle cx="98" cy="-3" r="4" fill="${colorB}" />
        <text x="106" y="0" fill="#dbe4f3" font-size="10">${labelB}</text>
        <text x="${plotW}" y="0" fill="#91a3cb" font-size="9.5" text-anchor="end">Epochs (1–${n})</text>
      </g>
    </svg>
  `;
}

window.renderPerformanceGraphs = async function (containerId, mode = "breed", liveConfidence = null) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const allMetrics = await window.loadModelMetrics();
  const m = mode === "disease" ? allMetrics.disease : allMetrics.breed;
  const hist = m.history || window.DEFAULT_MODEL_METRICS[mode].history;

  const accVal = Number(m.test_accuracy ?? m.accuracy ?? 0).toFixed(1);
  const precVal = Number(m.test_precision ?? m.precision ?? 0).toFixed(1);
  const recVal = Number(m.test_recall ?? m.recall ?? 0).toFixed(1);
  const f1Val = Number(m.test_f1_score ?? m.f1_score ?? 0).toFixed(1);

  const ringDisplay = liveConfidence !== null ? `${Number(liveConfidence).toFixed(1)}%` : `${precVal}%`;
  const ringPct = liveConfidence !== null ? Number(liveConfidence) : Number(precVal);
  const ringDeg = Math.max(0, Math.min(360, (ringPct / 100) * 360));
  const ringLabel = liveConfidence !== null ? "Live Prediction Confidence" : `Model Precision (${m.task})`;

  const accSvg = buildLineChartSVG(
    hist.accuracy || [0.3, 0.6],
    hist.val_accuracy || [0.35, 0.58],
    "Train Acc",
    "Val Acc",
    "#67d8ff",
    "#7df0c3",
    1.0
  );

  const maxLoss = Math.ceil(Math.max(...(hist.loss || [2]), ...(hist.val_loss || [2])) * 1.05);
  const lossSvg = buildLineChartSVG(
    hist.loss || [2.5, 0.8],
    hist.val_loss || [2.1, 1.3],
    "Train Loss",
    "Val Loss",
    "#ff8a80",
    "#7c63ff",
    maxLoss
  );

  const barMetrics = [
    { label: "Accuracy", value: Number(accVal) },
    { label: "Precision", value: Number(precVal) },
    { label: "Recall", value: Number(recVal) },
    { label: "F1 Score", value: Number(f1Val) },
  ];
  if (liveConfidence !== null) {
    barMetrics.push({ label: "Current", value: Number(liveConfidence) });
  }

  const barsHtml = barMetrics
    .map(
      (b) => `
      <div class="metric-bar-col">
        <span class="metric-bar-val">${b.value.toFixed(1)}%</span>
        <div class="metric-bar-track">
          <div class="metric-bar-fill" style="height:${Math.max(8, Math.min(100, b.value))}%"></div>
        </div>
        <span class="metric-bar-lbl">${b.label}</span>
      </div>
    `
    )
    .join("");

  container.innerHTML = `
    <article class="graph-card glass-panel">
      <div class="graph-card-head">
        <h3>Accuracy Graph</h3>
        <span class="metric-badge">Test: ${accVal}%</span>
      </div>
      <div class="graph-canvas-wrap">${accSvg}</div>
      <p>Training vs. validation accuracy of the MobileNetV2 ${mode} model across epochs.</p>
    </article>

    <article class="graph-card glass-panel">
      <div class="graph-card-head">
        <h3>Loss Graph</h3>
        <span class="metric-badge">F1: ${f1Val}%</span>
      </div>
      <div class="graph-canvas-wrap">${lossSvg}</div>
      <p>Reduction in Sparse Categorical Cross-Entropy loss during warm-up and fine-tuning.</p>
    </article>

    <article class="graph-card glass-panel">
      <div class="graph-card-head">
        <h3>${liveConfidence !== null ? "Confidence & Precision" : "Precision Graph"}</h3>
        <span class="metric-badge">Precision: ${precVal}%</span>
      </div>
      <div class="graph-placeholder circular-chart">
        <div class="chart-ring" style="background: radial-gradient(circle, rgba(8, 15, 28, 1) 58%, transparent 59%), conic-gradient(var(--accent) 0 ${ringDeg.toFixed(1)}deg, rgba(255,255,255,0.08) ${ringDeg.toFixed(1)}deg 360deg);">
          <span>${ringDisplay}</span>
        </div>
        <small class="ring-caption">${ringLabel}</small>
      </div>
      <p>Highlights how reliably positive ${mode} predictions match true labels in the held-out 20% test set.</p>
    </article>

    <article class="graph-card glass-panel">
      <div class="graph-card-head">
        <h3>Recall & Metrics Comparison</h3>
        <span class="metric-badge">Recall: ${recVal}%</span>
      </div>
      <div class="graph-placeholder metric-bars-wrap">
        ${barsHtml}
      </div>
      <p>Side-by-side comparison of Test Accuracy, Precision, Recall, and F1 Score (${m.num_classes} classes, 60/20/20 split).</p>
    </article>
  `;
};
