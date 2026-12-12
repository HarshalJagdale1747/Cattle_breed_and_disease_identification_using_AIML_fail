/*
  Shared Frontend Controller for Cattle AI (Breed Identification + Disease Detection)
  Connects to Flask API (/api/predict, /api/predict-video, /api/metrics) with graceful
  offline demo fallback so pages also work when opened directly as static HTML.
*/
function goBackHome() {
  window.location.href = "index.html";
}

function hidePageLoader() {
  const loader = document.getElementById("pageLoader");
  document.body.classList.add("loader-active");
  setTimeout(() => {
    if (loader) loader.classList.add("hide");
    document.body.classList.remove("loader-active");
  }, 650);
}

function showPredictionLoader(text, onStart) {
  const loader = document.getElementById("pageLoader");
  if (loader) {
    const p = loader.querySelector("p");
    if (p && text) p.textContent = text;
    loader.classList.remove("hide");
  }
  document.body.classList.add("loader-active");
  return Promise.resolve()
    .then(onStart)
    .finally(() => {
      setTimeout(() => {
        if (loader) loader.classList.add("hide");
        document.body.classList.remove("loader-active");
      }, 350);
    });
}

function initMenuToggle() {
  const toggle = document.getElementById("menuToggle");
  const panel = document.getElementById("navPanel");
  if (!toggle || !panel) return;
  toggle.addEventListener("click", () => panel.classList.toggle("open"));
}

// ── Demo fallback when Flask backend isn't running ──────────────────────────
function generateOfflineDemoResult(mode) {
  if (mode === "disease") {
    const sample = window.DISEASES[Math.floor(Math.random() * window.DISEASES.length)];
    const conf = Number((84 + Math.random() * 12).toFixed(2));
    const others = window.DISEASES.filter((d) => d.id !== sample.id).slice(0, 2);
    const rem = 100 - conf;
    return {
      mode: "disease",
      is_cattle: true,
      demo: true,
      label: sample.name,
      raw_label: sample.name,
      confidence: conf,
      advisory: sample.advisory,
      top3: [
        { label: sample.name, confidence: conf },
        { label: others[0].name, confidence: Number((rem * 0.65).toFixed(2)) },
        { label: others[1].name, confidence: Number((rem * 0.35).toFixed(2)) },
      ],
    };
  }
  const pool = ["Red Sindhi", "Gir", "Sahiwal", "Rathi", "Tharparkar", "Ongole", "Kankrej", "Hariana"];
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const conf = Number((86 + Math.random() * 10).toFixed(2));
  const others = pool.filter((b) => b !== pick).slice(0, 2);
  const rem = 100 - conf;
  return {
    mode: "breed",
    is_cattle: true,
    demo: true,
    label: pick,
    raw_label: pick,
    confidence: conf,
    top3: [
      { label: pick, confidence: conf },
      { label: others[0], confidence: Number((rem * 0.65).toFixed(2)) },
      { label: others[1], confidence: Number((rem * 0.35).toFixed(2)) },
    ],
  };
}

async function callPredictImageAPI(blobOrFile, mode) {
  try {
    const fd = new FormData();
    fd.append("image", blobOrFile, blobOrFile.name || "capture.jpg");
    fd.append("mode", mode);
    const res = await fetch("/api/predict", { method: "POST", body: fd });
    if (!res.ok) throw new Error("Backend unavailable");
    return await res.json();
  } catch (err) {
    return generateOfflineDemoResult(mode);
  }
}

async function callPredictVideoAPI(videoFile, mode) {
  try {
    const fd = new FormData();
    fd.append("video", videoFile, videoFile.name || "cattle.mp4");
    fd.append("mode", mode);
    const res = await fetch("/api/predict-video", { method: "POST", body: fd });
    if (!res.ok) throw new Error("Backend unavailable");
    return await res.json();
  } catch (err) {
    return generateOfflineDemoResult(mode);
  }
}

// ── Render Cattle Breed or Disease Information Card (Between Result & Graphs) ─
function renderEntityInfoPanel(panelId, mode, predictedLabel) {
  const panel = document.getElementById(panelId);
  if (!panel) return;

  if (mode === "disease") {
    const d = window.findDiseaseInfo ? window.findDiseaseInfo(predictedLabel) : null;
    if (!d) {
      panel.classList.remove("visible");
      return;
    }
    panel.classList.add("disease-panel", "visible");
    panel.innerHTML = `
      <div class="entity-info-head">
        <div class="entity-title-group">
          <span class="entity-emoji">${d.emoji}</span>
          <div>
            <h2>${d.name}</h2>
            <p class="entity-subtitle">${d.category} · ${d.affectedArea}</p>
          </div>
        </div>
        <span class="result-badge disease-badge">Severity: ${d.severity}</span>
      </div>

      <div class="entity-stat-grid">
        <div class="entity-stat-box">
          <div class="s-icon">🚨</div>
          <div class="s-val">${d.severity}</div>
          <div class="s-lbl">Severity Level</div>
        </div>
        <div class="entity-stat-box">
          <div class="s-icon">🦠</div>
          <div class="s-val">${d.contagious}</div>
          <div class="s-lbl">Contagiousness</div>
        </div>
        <div class="entity-stat-box">
          <div class="s-icon">⏱️</div>
          <div class="s-val">${d.incubation}</div>
          <div class="s-lbl">Incubation Period</div>
        </div>
        <div class="entity-stat-box">
          <div class="s-icon">📍</div>
          <div class="s-val">${d.affectedArea}</div>
          <div class="s-lbl">Affected Area</div>
        </div>
        <div class="entity-stat-box">
          <div class="s-icon">🩺</div>
          <div class="s-val">${d.vetUrgency}</div>
          <div class="s-lbl">Veterinary Action</div>
        </div>
        <div class="entity-stat-box">
          <div class="s-icon">💊</div>
          <div class="s-val">${d.recovery}</div>
          <div class="s-lbl">Typical Recovery</div>
        </div>
      </div>

      <div class="entity-info-block">
        <h4>📊 Clinical Risk Profile</h4>
        <p>${d.blurb}</p>
        <div class="score-bar-wrap">
          <span style="font-size:0.82rem;color:#d7b6c1;min-width:84px;">Risk Score</span>
          <div class="score-bar-bg">
            <div class="score-bar-fill" style="width:${d.riskScore}%"></div>
          </div>
          <span class="score-bar-val">${d.riskScore}/100</span>
        </div>
      </div>

      <div class="entity-info-block">
        <h4>🔍 Key Visual Symptoms</h4>
        <ul>${d.symptoms.map((s) => `<li>${s}</li>`).join("")}</ul>
      </div>

      <div class="entity-info-block">
        <h4>🩺 Recommended Veterinary Advisory</h4>
        <p>${d.advisory}</p>
      </div>

      <div class="entity-info-block">
        <h4>🛡️ Prevention & Farm Biosecurity</h4>
        <p>${d.prevention}</p>
      </div>
    `;
    return;
  }

  // Breed Information Card (matches Red Sindhi card from information.html)
  const b = window.findBreedInfo ? window.findBreedInfo(predictedLabel) : null;
  if (!b) {
    panel.classList.remove("visible");
    return;
  }
  panel.classList.remove("disease-panel");
  panel.classList.add("visible");
  panel.innerHTML = `
    <div class="entity-info-head">
      <div class="entity-title-group">
        <span class="entity-emoji">${b.emoji || "🐄"}</span>
        <div>
          <h2>${b.name}</h2>
          <p class="entity-subtitle">${b.location} · ${b.typeLabel}</p>
        </div>
      </div>
      <span class="result-badge">${b.typeLabel}</span>
    </div>

    <div class="entity-stat-grid">
      <div class="entity-stat-box">
        <div class="s-icon">⏳</div>
        <div class="s-val">${b.lifespan}</div>
        <div class="s-lbl">Avg Lifespan</div>
      </div>
      <div class="entity-stat-box">
        <div class="s-icon">⚖️</div>
        <div class="s-val">${b.weight.split("·")[0].trim()}</div>
        <div class="s-lbl">Cow Weight</div>
      </div>
      <div class="entity-stat-box">
        <div class="s-icon">📏</div>
        <div class="s-val">${b.height}</div>
        <div class="s-lbl">Height at Withers</div>
      </div>
      <div class="entity-stat-box">
        <div class="s-icon">📍</div>
        <div class="s-val">${b.origin.split(",")[0]}</div>
        <div class="s-lbl">Origin</div>
      </div>
      <div class="entity-stat-box">
        <div class="s-icon">🎨</div>
        <div class="s-val">${b.color}</div>
        <div class="s-lbl">Coat Color</div>
      </div>
      <div class="entity-stat-box">
        <div class="s-icon">🥛</div>
        <div class="s-val">${b.milkYield}</div>
        <div class="s-lbl">Milk / Lactation</div>
      </div>
    </div>

    <div class="entity-info-block">
      <h4>🥛 Milk Nutritional Profile</h4>
      <p>Fat content: <strong style="color:#00e5a0;">${b.milkFat}</strong> &nbsp;|&nbsp; Protein: <strong style="color:#00e5a0;">${b.milkProtein}</strong> &nbsp;|&nbsp; Type: <strong style="color:#00e5a0;">A2 Beta-Casein milk</strong></p>
      <div class="score-bar-wrap">
        <span style="font-size:0.82rem;color:#9dc5b8;min-width:84px;">Yield Score</span>
        <div class="score-bar-bg">
          <div class="score-bar-fill" style="width:${b.milkScore}%"></div>
        </div>
        <span class="score-bar-val">${b.milkScore}/100</span>
      </div>
    </div>

    <div class="entity-info-block">
      <h4>🐄 Distinctive Body Features</h4>
      <ul>${b.features.map((f) => `<li>${f}</li>`).join("")}</ul>
    </div>

    <div class="entity-info-block">
      <h4>🌾 Primary Uses</h4>
      <p>${b.uses}</p>
    </div>

    <div class="entity-info-block">
      <h4>🛡️ Conservation Status</h4>
      <p>${b.conservation}</p>
    </div>
  `;
}

// ── Apply Prediction Result to Result Card + Info Card + Embedded Analysis ───
function applyPredictionUI(prefix, mode, res) {
  const labelEl = document.getElementById(`${prefix}Breed`);
  const accEl = document.getElementById(`${prefix}Accuracy`);
  const noteEl = document.getElementById(`${prefix}Note`);
  const top3El = document.getElementById(`${prefix}Top3`);

  if (!res || res.is_cattle === false) {
    if (labelEl) labelEl.textContent = res?.label || "No cattle detected";
    if (accEl) accEl.textContent = "0%";
    if (noteEl) noteEl.textContent = res?.message || "Please upload a clear cattle photo.";
    if (top3El) top3El.innerHTML = "";
    const infoPanel = document.getElementById("entityInfoPanel");
    if (infoPanel) infoPanel.classList.remove("visible");
    return;
  }

  const titlePrefix = mode === "disease" ? "Disease" : "Breed";
  if (labelEl) labelEl.textContent = `${titlePrefix}: ${res.label}`;
  if (accEl) accEl.textContent = `${Number(res.confidence).toFixed(1)}%`;

  if (noteEl) {
    if (res.demo) {
      noteEl.textContent = "Demo preview mode (start Flask app.py with your exported_models/ for live MobileNetV2 predictions).";
    } else if (mode === "disease" && res.advisory) {
      noteEl.textContent = res.advisory;
    } else {
      noteEl.textContent = "Generated using MobileNetV2 + YOLOv8 deep learning pipeline.";
    }
  }

  if (top3El && Array.isArray(res.top3)) {
    const fillClass = mode === "disease" ? "top3-bar-fill disease-fill" : "top3-bar-fill";
    top3El.innerHTML = res.top3
      .map(
        (item) => `
        <div class="top3-row">
          <span class="top3-name">${item.label}</span>
          <div class="top3-bar-bg">
            <div class="${fillClass}" style="width:${Math.min(100, item.confidence)}%"></div>
          </div>
          <span class="top3-pct">${Number(item.confidence).toFixed(1)}%</span>
        </div>
      `
      )
      .join("");
  }

  // 2. Show Cattle / Disease Information Card right between Result Card and Performance Graphs
  renderEntityInfoPanel("entityInfoPanel", mode, res.raw_label || res.label);

  // 3. Update embedded Performance Graphs at bottom of the page
  if (document.getElementById("embeddedAnalysisGrid") && window.renderPerformanceGraphs) {
    window.renderPerformanceGraphs("embeddedAnalysisGrid", mode, res.confidence);
  }
}

// ── Image Prediction Page Handler (Breed & Disease) ─────────────────────────
function initImagePrediction(mode) {
  const imageUpload = document.getElementById("imageUpload");
  const imagePreview = document.getElementById("imagePreview");
  const imagePlaceholder = document.getElementById("imagePlaceholder");
  const predictButton = document.getElementById("predictImageBtn");
  const resetButton = document.getElementById("resetImageBtn");

  if (!imageUpload || !imagePreview || !predictButton || !resetButton) return;
  let selectedFile = null;

  imageUpload.addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;
    selectedFile = file;
    imagePreview.src = URL.createObjectURL(file);
    imagePreview.style.display = "block";
    if (imagePlaceholder) imagePlaceholder.style.display = "none";
  });

  predictButton.addEventListener("click", () => {
    if (!selectedFile) {
      alert("Please upload an image first.");
      return;
    }
    const scanMsg = mode === "disease" ? "Scanning Cattle Health..." : "Scanning Breed...";
    showPredictionLoader(scanMsg, async () => {
      const res = await callPredictImageAPI(selectedFile, mode);
      applyPredictionUI("image", mode, res);
    });
  });

  resetButton.addEventListener("click", () => {
    selectedFile = null;
    imageUpload.value = "";
    imagePreview.removeAttribute("src");
    imagePreview.style.display = "none";
    if (imagePlaceholder) imagePlaceholder.style.display = "block";
    document.getElementById("imageBreed").textContent = "-";
    document.getElementById("imageAccuracy").textContent = "-";
    const top3 = document.getElementById("imageTop3");
    if (top3) top3.innerHTML = "";
    const panel = document.getElementById("entityInfoPanel");
    if (panel) panel.classList.remove("visible");
    if (document.getElementById("embeddedAnalysisGrid") && window.renderPerformanceGraphs) {
      window.renderPerformanceGraphs("embeddedAnalysisGrid", mode, null);
    }
  });
}

// ── Video Prediction Page Handler (Breed & Disease) ─────────────────────────
function initVideoPrediction(mode) {
  const videoUpload = document.getElementById("videoUpload");
  const videoPreview = document.getElementById("videoPreview");
  const videoPlaceholder = document.getElementById("videoPlaceholder");
  const frameCanvas = document.getElementById("frameCanvas");
  const framePlaceholder = document.getElementById("framePlaceholder");
  const extractFrameBtn = document.getElementById("extractFrameBtn");
  const predictVideoBtn = document.getElementById("predictVideoBtn");

  if (!videoUpload || !videoPreview || !frameCanvas || !extractFrameBtn || !predictVideoBtn) return;

  const context = frameCanvas.getContext("2d");
  let selectedVideo = null;

  videoUpload.addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;
    selectedVideo = file;
    videoPreview.src = URL.createObjectURL(file);
    videoPreview.style.display = "block";
    if (videoPlaceholder) videoPlaceholder.style.display = "none";
  });

  extractFrameBtn.addEventListener("click", () => {
    if (!videoPreview.src) {
      alert("Please upload a video first.");
      return;
    }
    frameCanvas.width = videoPreview.videoWidth || 640;
    frameCanvas.height = videoPreview.videoHeight || 360;
    context.drawImage(videoPreview, 0, 0, frameCanvas.width, frameCanvas.height);
    if (framePlaceholder) framePlaceholder.style.display = "none";
  });

  predictVideoBtn.addEventListener("click", () => {
    if (!selectedVideo) {
      alert("Please upload a video first.");
      return;
    }
    const scanMsg = mode === "disease" ? "Analyzing Video for Diseases..." : "Analyzing Cattle Video...";
    showPredictionLoader(scanMsg, async () => {
      const res = await callPredictVideoAPI(selectedVideo, mode);
      applyPredictionUI("video", mode, res);
    });
  });
}

// ── Live Camera Prediction Page Handler (Mobile Rear Camera + Webcam) ───────
function initCameraPrediction(mode) {
  const startCameraBtn = document.getElementById("startCameraBtn");
  const captureBtn = document.getElementById("captureBtn");
  const predictCaptureBtn = document.getElementById("predictCaptureBtn");
  const cameraFeed = document.getElementById("cameraFeed");
  const captureCanvas = document.getElementById("captureCanvas");
  const cameraPlaceholder = document.getElementById("cameraPlaceholder");
  const capturePlaceholder = document.getElementById("capturePlaceholder");

  if (!startCameraBtn || !captureBtn || !predictCaptureBtn || !cameraFeed || !captureCanvas) return;

  const context = captureCanvas.getContext("2d");
  let currentStream = null;
  let hasCapture = false;

  startCameraBtn.addEventListener("click", async () => {
    try {
      currentStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      cameraFeed.srcObject = currentStream;
      if (cameraPlaceholder) cameraPlaceholder.style.display = "none";
    } catch (error) {
      alert("Camera access denied or unavailable on this device.");
      console.error(error);
    }
  });

  captureBtn.addEventListener("click", () => {
    if (!cameraFeed.srcObject) {
      alert("Please start the camera first.");
      return;
    }
    captureCanvas.width = cameraFeed.videoWidth || 640;
    captureCanvas.height = cameraFeed.videoHeight || 360;
    context.drawImage(cameraFeed, 0, 0, captureCanvas.width, captureCanvas.height);
    if (capturePlaceholder) capturePlaceholder.style.display = "none";
    hasCapture = true;
  });

  predictCaptureBtn.addEventListener("click", () => {
    if (!hasCapture) {
      alert("Please capture an image first.");
      return;
    }
    const scanMsg = mode === "disease" ? "Scanning Captured Photo..." : "Scanning Cattle Breed...";
    showPredictionLoader(scanMsg, async () => {
      const blob = await new Promise((resolve) => captureCanvas.toBlob(resolve, "image/jpeg", 0.9));
      const res = await callPredictImageAPI(blob, mode);
      applyPredictionUI("camera", mode, res);
    });
  });

  window.addEventListener("beforeunload", () => {
    if (currentStream) currentStream.getTracks().forEach((t) => t.stop());
  });
}

// ── Analysis Page Switcher (Breed Model vs Disease Model) ───────────────────
function initAnalysisPage() {
  const breedTab = document.getElementById("tabBreedMetrics");
  const diseaseTab = document.getElementById("tabDiseaseMetrics");
  const splitBox = document.getElementById("datasetSplitSummary");
  if (!breedTab || !diseaseTab) return;

  async function selectMode(mode) {
    breedTab.classList.toggle("active", mode === "breed");
    diseaseTab.classList.toggle("active", mode === "disease");
    if (window.renderPerformanceGraphs) {
      await window.renderPerformanceGraphs("analysisGraphGrid", mode, null);
    }
    if (splitBox) {
      const all = await window.loadModelMetrics();
      const m = mode === "disease" ? all.disease : all.breed;
      const sp = m.split || window.DEFAULT_MODEL_METRICS[mode].split;
      splitBox.innerHTML = `
        <div class="split-pill-card"><strong>${sp.train.toLocaleString()}</strong><span>Training Images (60%)</span></div>
        <div class="split-pill-card"><strong>${sp.val.toLocaleString()}</strong><span>Validation Images (20%)</span></div>
        <div class="split-pill-card"><strong>${sp.test.toLocaleString()}</strong><span>Held-Out Test Images (20%)</span></div>
      `;
    }
  }

  breedTab.addEventListener("click", () => selectMode("breed"));
  diseaseTab.addEventListener("click", () => selectMode("disease"));
  selectMode("breed");
}

function initContactForm() {
  const contactForm = document.getElementById("contactForm");
  const formStatus = document.getElementById("formStatus");
  if (!contactForm || !formStatus) return;
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    formStatus.textContent = "Message submitted successfully.";
    contactForm.reset();
  });
}


// ── Smooth Scroll Background Transition ─────────────────────────────────────
function initSmoothScrollBackground() {
  let ticking = false;
  const update = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    document.documentElement.style.setProperty("--scroll-progress", progress.toFixed(4));
    ticking = false;
  };
  const onScroll = () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  update();
}

document.addEventListener("DOMContentLoaded", () => {
  initSmoothScrollBackground();
  hidePageLoader();
  initMenuToggle();

  const mode = document.body.dataset.mode || "breed";
  const page = document.body.dataset.page || "";

  if (page === "image") initImagePrediction(mode);
  if (page === "video") initVideoPrediction(mode);
  if (page === "camera") initCameraPrediction(mode);
  if (page === "analysis") initAnalysisPage();
  initContactForm();

  // Render embedded Performance Graphs at bottom of every prediction page immediately
  if (document.getElementById("embeddedAnalysisGrid") && window.renderPerformanceGraphs) {
    window.renderPerformanceGraphs("embeddedAnalysisGrid", mode, null);
  }
});
