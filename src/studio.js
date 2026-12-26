import { GRADIENTS, MONETIZATION } from "./config.js";

class SnapFrameStudio {
  constructor() {
    this.canvas = document.getElementById("previewCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.statusEl = document.getElementById("statusMsg");

    this.sourceImg = null;
    this.cropRect = null; // { x, y, w, h } in sourceImg pixels
    this.annotations = []; // { type: "blur"|"box"|"arrow", x1, y1, x2, y2, color }
    this.activeTool = "blur";
    this.accentColor = "#f43f5e";

    this.gradient = GRADIENTS[0];
    this.frameStyle = "macos-dark";
    this.aspect = "auto";
    this.padding = 56;
    this.radius = 16;
    this.shadow = 45;
    this.urlText = "https://snapframe.app";
    this.watermark = "";

    this.isPro = MONETIZATION.freeLaunchPromo || localStorage.getItem("snapframe_pro") === "1";

    // Layout metrics from last render (for accurate pointer -> image mapping)
    this.lastImgBox = { x: 0, y: 0, w: 1, h: 1, srcX: 0, srcY: 0, srcW: 1, srcH: 1 };
    this.dragState = null;

    this._initUI();
    this._loadInitialImage();
  }

  _initUI() {
    this._updateProBadge();

    // Sponsor card
    const sc = MONETIZATION.sponsorCard;
    if (sc && sc.enabled) {
      document.getElementById("sponsorBadge").textContent = sc.badge;
      document.getElementById("sponsorTitle").textContent = sc.title;
      document.getElementById("sponsorDesc").textContent = sc.desc;
      const link = document.getElementById("sponsorLink");
      link.textContent = sc.cta;
      link.href = sc.url;
      document.getElementById("sponsorCard").classList.remove("hidden");
    }

    // Gradients
    const grid = document.getElementById("gradientGrid");
    GRADIENTS.forEach((g, idx) => {
      const btn = document.createElement("button");
      btn.className = "grad-swatch" + (idx === 0 ? " active" : "");
      btn.title = g.name;
      btn.style.background = `linear-gradient(${g.angle}deg, ${g.colors.join(", ")})`;
      btn.addEventListener("click", () => {
        grid.querySelectorAll(".grad-swatch").forEach((el) => el.classList.remove("active"));
        btn.classList.add("active");
        this.gradient = g;
        this.render();
      });
      grid.appendChild(btn);
    });

    // Tools
    document.querySelectorAll(".tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tool-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.activeTool = btn.dataset.tool;
        this._setStatus(`Tool active: ${btn.textContent.trim()} — drag directly on the screenshot.`);
      });
    });

    document.getElementById("accentColor").addEventListener("input", (e) => {
      this.accentColor = e.target.value;
    });

    document.getElementById("btnUndo").addEventListener("click", () => {
      this.annotations.pop();
      this.render();
    });
    document.getElementById("btnClearEdits").addEventListener("click", () => {
      this.annotations = [];
      this.render();
    });
    document.getElementById("btnResetCrop").addEventListener("click", () => {
      this.cropRect = null;
      this.render();
    });

    // Frames
    const urlInput = document.getElementById("urlInput");
    document.querySelectorAll("#frameChips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#frameChips .chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        this.frameStyle = chip.dataset.frame;
        urlInput.classList.toggle("hidden", this.frameStyle !== "browser");
        this.render();
      });
    });
    urlInput.addEventListener("input", (e) => {
      this.urlText = e.target.value;
      this.render();
    });

    // Aspect ratios
    document.querySelectorAll("#aspectChips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        document.querySelectorAll("#aspectChips .chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        this.aspect = chip.dataset.aspect;
        this.render();
      });
    });

    // Sliders
    this._bindSlider("padRange", "padVal", "px", (v) => { this.padding = v; });
    this._bindSlider("radiusRange", "radiusVal", "px", (v) => { this.radius = v; });
    this._bindSlider("shadowRange", "shadowVal", "%", (v) => { this.shadow = v; });

    // Watermark (Pro)
    const wmInput = document.getElementById("watermarkInput");
    wmInput.addEventListener("input", (e) => {
      if (!this.isPro && e.target.value.trim().length > 0) {
        this._openProModal();
        e.target.value = "";
        return;
      }
      this.watermark = e.target.value.trim();
      this.render();
    });

    // File upload, drag-drop, clipboard paste, and sample demo
    document.getElementById("fileInput").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (file) this._loadBlob(file);
    });
    document.getElementById("btnDemoSample").addEventListener("click", () => this._loadGeneratedSample());

    window.addEventListener("paste", (e) => {
      const items = e.clipboardData?.items || [];
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) this._loadBlob(blob);
          break;
        }
      }
    });

    const stage = document.getElementById("canvasStage");
    stage.addEventListener("dragover", (e) => e.preventDefault());
    stage.addEventListener("drop", (e) => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) this._loadBlob(file);
    });

    // Canvas drawing interactions
    this.canvas.addEventListener("pointerdown", (e) => this._onPointerDown(e));
    window.addEventListener("pointermove", (e) => this._onPointerMove(e));
    window.addEventListener("pointerup", () => this._onPointerUp());

    // Exports
    document.getElementById("btnCopy").addEventListener("click", () => this._copyToClipboard());
    document.getElementById("btnDownloadPng").addEventListener("click", () => this._download("image/png", "png"));
    document.getElementById("btnDownloadWebp").addEventListener("click", () => this._download("image/webp", "webp"));

    // Pro Modal
    document.getElementById("btnBuyPro").href = MONETIZATION.proCheckoutUrl;
    document.getElementById("btnOpenPro").addEventListener("click", () => this._openProModal());
    document.getElementById("btnClosePro").addEventListener("click", () => {
      document.getElementById("proModal").classList.add("hidden");
    });
    document.getElementById("btnActivateKey").addEventListener("click", () => this._activateLicense());
  }

  _bindSlider(inputId, labelId, suffix, onChange) {
    const input = document.getElementById(inputId);
    const label = document.getElementById(labelId);
    input.addEventListener("input", (e) => {
      const val = Number(e.target.value);
      label.textContent = `${val}${suffix}`;
      onChange(val);
      this.render();
    });
  }

  _updateProBadge() {
    const pill = document.getElementById("planPill");
    const chip = document.getElementById("btnOpenPro");
    const buyBtn = document.getElementById("btnBuyPro");
    if (MONETIZATION.freeLaunchPromo) {
      pill.textContent = "ALL FEATURES FREE";
      chip.classList.add("hidden");
      return;
    }
    if (this.isPro) {
      pill.textContent = "PRO UNLOCKED";
      chip.textContent = "★ Pro Active";
    } else {
      pill.textContent = "FREE EDITION";
      chip.textContent = "★ Pro";
    }
    if (buyBtn && !MONETIZATION.proCheckoutUrl) {
      buyBtn.classList.add("hidden");
    }
  }

  _openProModal() {
    document.getElementById("proModal").classList.remove("hidden");
  }

  async _activateLicense() {
    const key = document.getElementById("licenseInput").value.trim();
    const status = document.getElementById("licenseStatus");
    if (!key) {
      status.textContent = "Please enter a license key.";
      return;
    }
    status.textContent = "Validating license...";
    try {
      const res = await fetch(MONETIZATION.licenseValidateApi, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ license_key: key }),
      });
      const data = await res.json();
      if (data && data.valid) {
        this.isPro = true;
        localStorage.setItem("snapframe_pro", "1");
        this._updateProBadge();
        status.textContent = "Pro activated! Thank you for supporting SnapFrame.";
        setTimeout(() => document.getElementById("proModal").classList.add("hidden"), 900);
      } else {
        status.textContent = data?.error || "Invalid license key. Please double check.";
      }
    } catch (_) {
      status.textContent = "Network error validating license. Please try again.";
    }
  }

  async _loadInitialImage() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("notice") === "restricted") {
      this._setStatus("Chrome restricts capturing internal pages — paste (Ctrl/Cmd+V) or drop any screenshot here!");
    }

    if (typeof chrome !== "undefined" && chrome.storage) {
      try {
        const store = chrome.storage.session || chrome.storage.local;
        const result = await store.get("latestCapture");
        if (result?.latestCapture?.imageDataUrl) {
          this.urlText = result.latestCapture.pageUrl || this.urlText;
          document.getElementById("urlInput").value = this.urlText;
          this._loadDataUrl(result.latestCapture.imageDataUrl);
          return;
        }
      } catch (_) {}
    }

    // Fallback when opened directly in browser: render a crisp sample card
    this._loadGeneratedSample();
  }

  _loadBlob(blob) {
    const reader = new FileReader();
    reader.onload = () => this._loadDataUrl(reader.result);
    reader.readAsDataURL(blob);
  }

  _loadDataUrl(dataUrl) {
    const img = new Image();
    img.onload = () => {
      this.sourceImg = img;
      this.cropRect = null;
      this.annotations = [];
      this.render();
      this._setStatus(`Loaded ${img.naturalWidth}×${img.naturalHeight} screenshot — drag to blur, highlight, or crop.`);
    };
    img.src = dataUrl;
  }

  _loadGeneratedSample() {
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 580;
    const g = c.getContext("2d");

    g.fillStyle = "#0f172a";
    g.fillRect(0, 0, c.width, c.height);

    // Sample SaaS dashboard card
    g.fillStyle = "#1e293b";
    this._roundRectPath(g, 36, 36, 888, 508, 18);
    g.fill();

    g.fillStyle = "#38bdf8";
    g.font = "800 26px -apple-system, sans-serif";
    g.fillText("Revenue Analytics — Live Overview", 72, 98);

    g.fillStyle = "#94a3b8";
    g.font = "500 16px -apple-system, sans-serif";
    g.fillText("Try dragging with the Privacy Blur tool over the email & API key below!", 72, 130);

    // Metric cards
    const cards = [
      { label: "MONTHLY REVENUE", val: "$14,820", col: "#34d399" },
      { label: "ACTIVE USERS", val: "42,910", col: "#38bdf8" },
      { label: "CONVERSION", val: "6.4%", col: "#c084fc" },
    ];
    cards.forEach((card, i) => {
      const x = 72 + i * 276;
      g.fillStyle = "#0f172a";
      this._roundRectPath(g, x, 165, 256, 118, 14);
      g.fill();
      g.fillStyle = "#94a3b8";
      g.font = "700 12px -apple-system, sans-serif";
      g.fillText(card.label, x + 20, 200);
      g.fillStyle = card.col;
      g.font = "800 34px -apple-system, sans-serif";
      g.fillText(card.val, x + 20, 250);
    });

    // Sensitive demo fields to blur
    g.fillStyle = "#0f172a";
    this._roundRectPath(g, 72, 312, 810, 186, 14);
    g.fill();
    g.fillStyle = "#e2e8f0";
    g.font = "700 16px monospace";
    g.fillText("Account Email : founder@secret-startup.io", 100, 372);
    g.fillText("Live API Key  : sk_live_99482_demo_secret_token", 100, 418);
    g.fillText("Payout IBAN   : US89-3704-0044-0532-0130-00", 100, 464);

    this._loadDataUrl(c.toDataURL("image/png"));
  }

  _setStatus(msg) {
    this.statusEl.textContent = msg;
  }

  _clientToSource(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const cx = ((clientX - rect.left) / rect.width) * this.canvas.width;
    const cy = ((clientY - rect.top) / rect.height) * this.canvas.height;
    const b = this.lastImgBox;
    const relX = (cx - b.x) / b.w;
    const relY = (cy - b.y) / b.h;
    return {
      sx: b.srcX + Math.max(0, Math.min(1, relX)) * b.srcW,
      sy: b.srcY + Math.max(0, Math.min(1, relY)) * b.srcH,
    };
  }

  _onPointerDown(e) {
    if (!this.sourceImg) return;
    const pt = this._clientToSource(e.clientX, e.clientY);
    this.dragState = {
      tool: this.activeTool,
      x1: pt.sx,
      y1: pt.sy,
      x2: pt.sx,
      y2: pt.sy,
      color: this.accentColor,
    };
  }

  _onPointerMove(e) {
    if (!this.dragState) return;
    const pt = this._clientToSource(e.clientX, e.clientY);
    this.dragState.x2 = pt.sx;
    this.dragState.y2 = pt.sy;
    this.render();
  }

  _onPointerUp() {
    if (!this.dragState) return;
    const d = this.dragState;
    this.dragState = null;

    const w = Math.abs(d.x2 - d.x1);
    const h = Math.abs(d.y2 - d.y1);
    if (w < 8 && h < 8) {
      this.render();
      return;
    }

    if (d.tool === "crop") {
      this.cropRect = {
        x: Math.min(d.x1, d.x2),
        y: Math.min(d.y1, d.y2),
        w: Math.max(24, w),
        h: Math.max(24, h),
      };
      this._setStatus("Cropped! Click 'Reset Crop' anytime to restore full screenshot.");
    } else {
      this.annotations.push({
        type: d.tool,
        x1: d.x1,
        y1: d.y1,
        x2: d.x2,
        y2: d.y2,
        color: d.color,
      });
    }
    this.render();
  }

  _roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  _renderToCanvas(targetCanvas, scale = 1, includeDragPreview = true) {
    if (!this.sourceImg) return;

    const srcX = this.cropRect ? this.cropRect.x : 0;
    const srcY = this.cropRect ? this.cropRect.y : 0;
    const srcW = this.cropRect ? this.cropRect.w : this.sourceImg.naturalWidth;
    const srcH = this.cropRect ? this.cropRect.h : this.sourceImg.naturalHeight;

    // Normalize display image width around ~1000px base so padding/radii look balanced
    const baseMaxW = 1080;
    const fitRatio = Math.min(1, baseMaxW / srcW);
    const imgW = Math.round(srcW * fitRatio);
    const imgH = Math.round(srcH * fitRatio);

    const headerH =
      this.frameStyle === "none" ? 0 : this.frameStyle === "browser" ? 42 : 34;
    const pad = this.padding;

    let canvasW = imgW + pad * 2;
    let canvasH = imgH + headerH + pad * 2;

    if (this.aspect !== "auto") {
      const [aw, ah] = this.aspect.split(":").map(Number);
      const targetRatio = aw / ah;
      const curRatio = canvasW / canvasH;
      if (curRatio > targetRatio) {
        canvasH = Math.round(canvasW / targetRatio);
      } else {
        canvasW = Math.round(canvasH * targetRatio);
      }
    }

    targetCanvas.width = Math.round(canvasW * scale);
    targetCanvas.height = Math.round(canvasH * scale);
    const ctx = targetCanvas.getContext("2d");
    ctx.save();
    ctx.scale(scale, scale);

    // 1. Background gradient
    const rad = (this.gradient.angle * Math.PI) / 180;
    const x0 = canvasW / 2 - (Math.cos(rad) * canvasW) / 2;
    const y0 = canvasH / 2 - (Math.sin(rad) * canvasH) / 2;
    const x1 = canvasW / 2 + (Math.cos(rad) * canvasW) / 2;
    const y1 = canvasH / 2 + (Math.sin(rad) * canvasH) / 2;
    const bgGrad = ctx.createLinearGradient(x0, y0, x1, y1);
    const cols = this.gradient.colors;
    cols.forEach((c, i) => bgGrad.addColorStop(i / Math.max(1, cols.length - 1), c));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    // Frame geometry centered inside canvas
    const frameW = imgW;
    const frameH = imgH + headerH;
    const fx = Math.round((canvasW - frameW) / 2);
    const fy = Math.round((canvasH - frameH) / 2);

    if (includeDragPreview) {
      this.lastImgBox = { x: fx, y: fy + headerH, w: imgW, h: imgH, srcX, srcY, srcW, srcH };
    }

    // 2. Drop Shadow
    if (this.shadow > 0) {
      ctx.save();
      ctx.shadowColor = `rgba(0, 0, 0, ${(this.shadow / 100) * 0.72})`;
      ctx.shadowBlur = this.shadow * 0.9;
      ctx.shadowOffsetY = this.shadow * 0.35;
      ctx.fillStyle = "#000";
      this._roundRectPath(ctx, fx, fy, frameW, frameH, this.radius);
      ctx.fill();
      ctx.restore();
    }

    // 3. Clipped Window Frame + Screenshot + Annotations
    ctx.save();
    this._roundRectPath(ctx, fx, fy, frameW, frameH, this.radius);
    ctx.clip();

    // Window header chrome
    if (headerH > 0) {
      const isLight = this.frameStyle === "macos-light";
      ctx.fillStyle = isLight ? "#f1f5f9" : "#1e293b";
      ctx.fillRect(fx, fy, frameW, headerH);

      // macOS Traffic lights
      const dots = ["#ff5f56", "#ffbd2e", "#27c93f"];
      dots.forEach((col, i) => {
        ctx.beginPath();
        ctx.arc(fx + 18 + i * 20, fy + headerH / 2, 6, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
      });

      if (this.frameStyle === "browser") {
        const barW = Math.min(460, frameW - 140);
        const barX = fx + (frameW - barW) / 2;
        ctx.fillStyle = "rgba(15, 23, 42, 0.75)";
        this._roundRectPath(ctx, barX, fy + 8, barW, headerH - 16, 8);
        ctx.fill();
        ctx.fillStyle = "#94a3b8";
        ctx.font = '500 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.urlText.slice(0, 62), fx + frameW / 2, fy + headerH / 2);
      }
    }

    // Screenshot image
    const imgX = fx;
    const imgY = fy + headerH;
    ctx.drawImage(this.sourceImg, srcX, srcY, srcW, srcH, imgX, imgY, imgW, imgH);

    // Helper to convert source coords -> canvas coords
    const toCanvas = (sx, sy) => ({
      x: imgX + ((sx - srcX) / srcW) * imgW,
      y: imgY + ((sy - srcY) / srcH) * imgH,
    });

    const items = includeDragPreview && this.dragState && this.dragState.tool !== "crop"
      ? [...this.annotations, { ...this.dragState, type: this.dragState.tool }]
      : this.annotations;

    for (const item of items) {
      const p1 = toCanvas(item.x1, item.y1);
      const p2 = toCanvas(item.x2, item.y2);
      const rx = Math.min(p1.x, p2.x);
      const ry = Math.min(p1.y, p2.y);
      const rw = Math.abs(p2.x - p1.x);
      const rh = Math.abs(p2.y - p1.y);

      if (item.type === "blur" && rw > 4 && rh > 4) {
        this._drawPixelBlur(ctx, rx, ry, rw, rh, srcX, srcY, srcW, srcH, imgX, imgY, imgW, imgH);
      } else if (item.type === "box" && rw > 4 && rh > 4) {
        ctx.save();
        ctx.strokeStyle = item.color;
        ctx.lineWidth = 4;
        ctx.fillStyle = item.color + "22";
        this._roundRectPath(ctx, rx, ry, rw, rh, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (item.type === "arrow") {
        this._drawArrow(ctx, p1.x, p1.y, p2.x, p2.y, item.color);
      }
    }

    // Crop selection overlay preview
    if (includeDragPreview && this.dragState && this.dragState.tool === "crop") {
      const p1 = toCanvas(this.dragState.x1, this.dragState.y1);
      const p2 = toCanvas(this.dragState.x2, this.dragState.y2);
      const rx = Math.min(p1.x, p2.x);
      const ry = Math.min(p1.y, p2.y);
      const rw = Math.abs(p2.x - p1.x);
      const rh = Math.abs(p2.y - p1.y);
      ctx.save();
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }

    ctx.restore();

    // Subtle glass border around frame
    ctx.save();
    this._roundRectPath(ctx, fx, fy, frameW, frameH, this.radius);
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.stroke();
    ctx.restore();

    // Optional Pro Brand Watermark
    if (this.isPro && this.watermark) {
      ctx.save();
      ctx.font = '700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      ctx.shadowColor = "rgba(0,0,0,0.45)";
      ctx.shadowBlur = 6;
      ctx.fillText(this.watermark, canvasW - 20, canvasH - 16);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawPixelBlur(ctx, rx, ry, rw, rh, srcX, srcY, srcW, srcH, imgX, imgY, imgW, imgH) {
    // True mosaic pixelation sampled from original image so sensitive data is genuinely unreadable
    const sx = srcX + ((rx - imgX) / imgW) * srcW;
    const sy = srcY + ((ry - imgY) / imgH) * srcH;
    const sw = (rw / imgW) * srcW;
    const sh = (rh / imgH) * srcH;

    const sampleW = Math.max(4, Math.round(rw / 12));
    const sampleH = Math.max(4, Math.round(rh / 12));
    const off = document.createElement("canvas");
    off.width = sampleW;
    off.height = sampleH;
    const octx = off.getContext("2d");
    octx.drawImage(this.sourceImg, sx, sy, sw, sh, 0, 0, sampleW, sampleH);

    ctx.save();
    this._roundRectPath(ctx, rx, ry, rw, rh, 6);
    ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, sampleW, sampleH, rx, ry, rw, rh);
    ctx.imageSmoothingEnabled = true;
    ctx.restore();
  }

  _drawArrow(ctx, x1, y1, x2, y2, color) {
    const headLen = 18;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 4.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  render() {
    this._renderToCanvas(this.canvas, 1, true);
  }

  _getExportScale() {
    const requested = Number(document.getElementById("scaleSelect").value || 2);
    if (requested >= 3 && !this.isPro) {
      this._openProModal();
      return null;
    }
    return requested;
  }

  async _copyToClipboard() {
    const scale = this._getExportScale();
    if (!scale) return;
    const out = document.createElement("canvas");
    this._renderToCanvas(out, scale, false);
    out.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        this._setStatus(`Copied ${scale}x PNG to clipboard!`);
      } catch (_) {
        this._setStatus("Clipboard write blocked — use Download PNG instead.");
      }
    }, "image/png");
  }

  _download(mime, ext) {
    const scale = this._getExportScale();
    if (!scale) return;
    const out = document.createElement("canvas");
    this._renderToCanvas(out, scale, false);
    const link = document.createElement("a");
    link.download = `snapframe-${Date.now()}.${ext}`;
    link.href = out.toDataURL(mime, 0.94);
    link.click();
    this._setStatus(`Exported ${scale}x ${ext.toUpperCase()} (${out.width}×${out.height})!`);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new SnapFrameStudio();
});
