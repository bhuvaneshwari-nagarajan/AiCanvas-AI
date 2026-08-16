/**
 * canvas.js — Drawing Engine for Air Canvas AI
 *
 * Manages the HTML5 Canvas drawing surface:
 * - Smooth stroke rendering with quadratic curves
 * - Undo / Redo stack
 * - Brush and eraser modes
 * - Gesture-driven drawing control
 * - Save to Django backend
 * - Download as PNG
 */

'use strict';

const { GESTURE, HandTracker } = window.AirCanvas;

// ── Drawing Canvas Controller ─────────────────────────────────
class DrawingCanvas {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d', {
      alpha: true,
      willReadFrequently: true,
    });

    // Drawing state
    this.isDrawing = false;
    this.color = '#4f8ef7';
    this.brushSize = 6;
    this.eraserSize = 20;
    this.mode = 'draw'; // 'draw' | 'erase'

    // Stroke smoothing
    this._lastX = null;
    this._lastY = null;
    this._points = []; // current stroke points for quadratic interpolation

    // Undo / Redo stacks (ImageData snapshots)
    this._undoStack = [];
    this._redoStack = [];
    this._MAX_UNDO = 30;

    // Resize observer
    this._ro = new ResizeObserver(() => this._resize());
    this._ro.observe(canvasEl.parentElement);
    this._resize();
  }

  _resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    // Save current drawing
    const snapshot = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    this.canvas.width = parent.clientWidth;
    this.canvas.height = parent.clientHeight;
    // Restore drawing
    this.ctx.putImageData(snapshot, 0, 0);
    this._applyBrushSettings();
  }

  _applyBrushSettings() {
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.strokeStyle = this.mode === 'erase' ? '#000000' : this.color;
    this.ctx.lineWidth = this.mode === 'erase' ? this.eraserSize : this.brushSize;
    this.ctx.globalCompositeOperation =
      this.mode === 'erase' ? 'destination-out' : 'source-over';
  }

  /** Convert normalized [0,1] coords to canvas pixel coords (mirrored x) */
  normalizedToCanvas(nx, ny) {
    // Webcam is mirrored (CSS scaleX(-1)), so mirror x back
    const x = (1 - nx) * this.canvas.width;
    const y = ny * this.canvas.height;
    return { x, y };
  }

  /** Start a new stroke at the given normalized position */
  startStroke(nx, ny) {
    this._saveSnapshot();
    this._applyBrushSettings();
    const { x, y } = this.normalizedToCanvas(nx, ny);
    this._lastX = x;
    this._lastY = y;
    this._points = [{ x, y }];
    this.isDrawing = true;

    // Draw initial dot
    this.ctx.beginPath();
    this.ctx.arc(x, y, (this.mode === 'erase' ? this.eraserSize : this.brushSize) / 2, 0, Math.PI * 2);
    this.ctx.fill();
  }

  /** Continue stroke at the given normalized position */
  continueStroke(nx, ny) {
    if (!this.isDrawing) return;
    const { x, y } = this.normalizedToCanvas(nx, ny);

    // Minimum movement threshold to prevent micro-jitter
    if (this._lastX !== null) {
      const dist = Math.hypot(x - this._lastX, y - this._lastY);
      if (dist < 2) return;
    }

    this._points.push({ x, y });

    // Use quadratic bezier for smooth curves
    this.ctx.beginPath();
    if (this._points.length >= 3) {
      const prev = this._points[this._points.length - 2];
      const curr = this._points[this._points.length - 1];
      const mid = {
        x: (prev.x + curr.x) / 2,
        y: (prev.y + curr.y) / 2,
      };
      this.ctx.moveTo(this._lastX, this._lastY);
      this.ctx.quadraticCurveTo(prev.x, prev.y, mid.x, mid.y);
    } else {
      this.ctx.moveTo(this._lastX, this._lastY);
      this.ctx.lineTo(x, y);
    }
    this.ctx.stroke();

    this._lastX = x;
    this._lastY = y;
  }

  /** End the current stroke */
  endStroke() {
    this.isDrawing = false;
    this._lastX = null;
    this._lastY = null;
    this._points = [];
  }

  /** Save a snapshot to the undo stack */
  _saveSnapshot() {
    const data = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    this._undoStack.push(data);
    if (this._undoStack.length > this._MAX_UNDO) this._undoStack.shift();
    this._redoStack = []; // clear redo on new stroke
  }

  /** Undo last stroke */
  undo() {
    if (this._undoStack.length === 0) return false;
    const current = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    this._redoStack.push(current);
    const prev = this._undoStack.pop();
    this.ctx.putImageData(prev, 0, 0);
    return true;
  }

  /** Redo last undone stroke */
  redo() {
    if (this._redoStack.length === 0) return false;
    const current = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
    this._undoStack.push(current);
    const next = this._redoStack.pop();
    this.ctx.putImageData(next, 0, 0);
    return true;
  }

  /** Clear the entire canvas */
  clear() {
    this._saveSnapshot();
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this._redoStack = [];
  }

  /** Export canvas as base64 PNG data URL */
  toDataURL() {
    // Composite on white background for PNG export
    const offscreen = document.createElement('canvas');
    offscreen.width = this.canvas.width;
    offscreen.height = this.canvas.height;
    const offCtx = offscreen.getContext('2d');
    offCtx.fillStyle = '#0a0a0e';
    offCtx.fillRect(0, 0, offscreen.width, offscreen.height);
    offCtx.drawImage(this.canvas, 0, 0);
    return offscreen.toDataURL('image/png');
  }

  /** Download the drawing as a PNG file */
  download(filename = 'air-canvas-drawing.png') {
    const link = document.createElement('a');
    link.download = filename;
    link.href = this.toDataURL();
    link.click();
  }

  get canUndo() { return this._undoStack.length > 0; }
  get canRedo() { return this._redoStack.length > 0; }
}

// ── Main Air Canvas Application ───────────────────────────────
class AirCanvasApp {
  constructor() {
    // Canvas
    this.drawingCanvas = new DrawingCanvas(document.getElementById('drawingCanvas'));

    // Video element
    this.videoEl = document.getElementById('webcamVideo');

    // State
    this.cameraActive = false;
    this.handTracker = null;
    this.currentGesture = GESTURE.NONE;
    this.lastSavedGesture = GESTURE.NONE;

    // Gesture → action debouncing
    this._thumbsUpHandled = false;
    this._fistClearTriggered = false;
    this._pinchBaseSize = null;
    this._pinchBaseDist = null;

    // UI references
    this._initUI();
    this._bindControls();
    this._bindKeyboard();
  }

  // ── UI References ─────────────────────────────────────────
  _initUI() {
    this.btnStartCamera = document.getElementById('btnStartCamera');
    this.btnStartCamera2 = document.getElementById('btnStartCamera2');
    this.btnStopCamera = document.getElementById('btnStopCamera');
    this.btnDraw = document.getElementById('btnDraw');
    this.btnErase = document.getElementById('btnErase');
    this.btnUndo = document.getElementById('btnUndo');
    this.btnRedo = document.getElementById('btnRedo');
    this.btnClear = document.getElementById('btnClear');
    this.btnSave = document.getElementById('btnSave');
    this.btnDownload = document.getElementById('btnDownload');
    this.btnFullscreen = document.getElementById('btnFullscreen');
    this.btnSidebarToggle = document.getElementById('btnSidebarToggle');
    this.btnConfirmSave = document.getElementById('btnConfirmSave');
    this.btnConfirmClear = document.getElementById('btnConfirmClear');

    this.brushSizeSlider = document.getElementById('brushSize');
    this.brushSizeVal = document.getElementById('brushSizeVal');
    this.eraserSizeSlider = document.getElementById('eraserSize');
    this.eraserSizeVal = document.getElementById('eraserSizeVal');
    this.customColorInput = document.getElementById('customColor');

    this.permissionOverlay = document.getElementById('permissionOverlay');
    this.loadingOverlay = document.getElementById('loadingOverlay');
    this.loadingMsg = document.getElementById('loadingMsg');
    this.cameraErrorDetail = document.getElementById('cameraErrorDetail');

    this.gestureCursor = document.getElementById('gestureCursor');
    this.gestureToast = document.getElementById('gestureToast');
    this.clearProgress = document.getElementById('clearProgress');
    this.clearRing = document.getElementById('clearRing');
    this.topbarFPS = document.getElementById('topbarFPS');
    this.topbarMode = document.getElementById('topbarMode');

    this.drawingTitleInput = document.getElementById('drawingTitleInput');
    this.savePreviewCanvas = document.getElementById('savePreviewCanvas');

    this.sidebar = document.getElementById('canvasSidebar');

    // Status elements
    this.dotCamera = document.getElementById('dotCamera');
    this.valCamera = document.getElementById('valCamera');
    this.dotHand = document.getElementById('dotHand');
    this.valHand = document.getElementById('valHand');
    this.dotMode = document.getElementById('dotMode');
    this.valMode = document.getElementById('valMode');
    this.dotGesture = document.getElementById('dotGesture');
    this.valGesture = document.getElementById('valGesture');
  }

  // ── Bind UI Controls ──────────────────────────────────────
  _bindControls() {
    // Camera buttons
    this.btnStartCamera.addEventListener('click', () => this.startCamera());
    if (this.btnStartCamera2) this.btnStartCamera2.addEventListener('click', () => this.startCamera());
    this.btnStopCamera.addEventListener('click', () => this.stopCamera());

    // Mode buttons
    this.btnDraw.addEventListener('click', () => this.setMode('draw'));
    this.btnErase.addEventListener('click', () => this.setMode('erase'));

    // Action buttons
    this.btnUndo.addEventListener('click', () => this.undo());
    this.btnRedo.addEventListener('click', () => this.redo());
    this.btnClear.addEventListener('click', () => this.showClearConfirm());
    this.btnSave.addEventListener('click', () => this.showSaveModal());
    this.btnDownload.addEventListener('click', () => this.downloadDrawing());

    // Confirm actions (modal)
    this.btnConfirmSave.addEventListener('click', () => this.saveDrawing());
    this.btnConfirmClear.addEventListener('click', () => {
      this.drawingCanvas.clear();
      this.updateUndoRedoBtns();
      bootstrap.Modal.getInstance(document.getElementById('clearModal')).hide();
    });

    // Brush size slider
    this.brushSizeSlider.addEventListener('input', (e) => {
      this.drawingCanvas.brushSize = parseInt(e.target.value);
      this.brushSizeVal.textContent = e.target.value + 'px';
    });

    // Eraser size slider
    this.eraserSizeSlider.addEventListener('input', (e) => {
      this.drawingCanvas.eraserSize = parseInt(e.target.value);
      this.eraserSizeVal.textContent = e.target.value + 'px';
    });

    // Colour swatches
    document.querySelectorAll('.color-swatch').forEach(swatch => {
      swatch.addEventListener('click', () => {
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
        swatch.classList.add('active');
        this.drawingCanvas.color = swatch.dataset.color;
        this.customColorInput.value = swatch.dataset.color;
        this.setMode('draw');
      });
    });

    // Custom color picker
    this.customColorInput.addEventListener('input', (e) => {
      this.drawingCanvas.color = e.target.value;
      document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      this.setMode('draw');
    });

    // Fullscreen
    this.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());

    // Sidebar toggle
    this.btnSidebarToggle.addEventListener('click', () => this.toggleSidebar());
  }

  // ── Keyboard Shortcuts ────────────────────────────────────
  _bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      switch (e.key) {
        case 'z':
        case 'Z':
          if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.undo(); }
          break;
        case 'y':
        case 'Y':
          if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.redo(); }
          break;
        case 'c':
        case 'C':
          if (e.ctrlKey && e.shiftKey) { e.preventDefault(); this.showClearConfirm(); }
          break;
        case 'e':
        case 'E':
          this.setMode(this.drawingCanvas.mode === 'erase' ? 'draw' : 'erase');
          break;
        case 'f':
        case 'F':
          this.toggleFullscreen();
          break;
        case 's':
        case 'S':
          if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.showSaveModal(); }
          break;
      }
    });
  }

  // ── Camera ────────────────────────────────────────────────
  async startCamera() {
    if (this.cameraActive) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const errMsg = 'This browser does not support webcam access.';
      this.cameraErrorDetail.textContent = errMsg;
      this._setStatusCamera(false, 'Error');
      this.permissionOverlay.classList.remove('d-none');
      window.AirCanvasUI.showToast(errMsg, 'danger');
      return;
    }

    this._showLoading('Requesting camera access...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
          frameRate: { ideal: 30 },
        },
        audio: false,
      });

      this.videoEl.srcObject = stream;
      this.videoEl.muted = true;
      this.videoEl.playsInline = true;
      this.videoEl.classList.add('visible');
      this.cameraActive = true;
      this.btnStartCamera.disabled = true;
      this.btnStopCamera.disabled = false;
      this._setStatusCamera(true, 'On');
      this._hideOverlays();

      try {
        await this.videoEl.play();
      } catch (playErr) {
        console.warn('Video playback failed after camera access was granted:', playErr);
      }

      this._showLoading('Loading hand tracking model...');

      this.handTracker = new HandTracker(this.videoEl, (result) => {
        this._onHandResult(result);
      });

      await this.handTracker.init();
      await this.handTracker.start(stream);

      this._hideOverlays();
      window.AirCanvasUI.showToast('Camera started! Show your hand to begin drawing.', 'success');

    } catch (err) {
      if (this.handTracker) {
        this.handTracker.stop();
        this.handTracker = null;
      }
      if (this.videoEl.srcObject) {
        this.videoEl.srcObject.getTracks().forEach(track => track.stop());
        this.videoEl.srcObject = null;
      }
      this.videoEl.classList.remove('visible');
      this.cameraActive = false;
      this.btnStartCamera.disabled = false;
      this.btnStopCamera.disabled = true;
      this._hideOverlays();
      this.permissionOverlay.style.display = '';
      this.permissionOverlay.classList.remove('d-none');

      let errMsg = 'Camera access failed.';
      if (err && err.name === 'NotAllowedError') errMsg = 'Camera permission denied. Please allow camera access in your browser settings.';
      else if (err && err.name === 'NotFoundError') errMsg = 'No camera found. Please connect a webcam.';
      else if (err && err.name === 'NotReadableError') errMsg = 'Camera is already in use by another application.';
      else if (err && err.message) errMsg = `Camera error: ${err.message}`;

      this.cameraErrorDetail.textContent = errMsg;
      this._setStatusCamera(false, 'Error');
      window.AirCanvasUI.showToast(errMsg, 'danger');
    }
  }

  stopCamera() {
    if (!this.cameraActive) return;
    if (this.handTracker) {
      this.handTracker.stop();
      this.handTracker = null;
    }
    this.videoEl.classList.remove('visible');
    this.cameraActive = false;
    this.btnStartCamera.disabled = false;
    this.btnStopCamera.disabled = true;

    this._setStatusCamera(false, 'Off');
    this._setStatusHand(false);
    this.gestureCursor.style.display = 'none';
    this.topbarFPS.textContent = '— fps';

    this.permissionOverlay.style.display = '';
    this.permissionOverlay.classList.remove('d-none');
  }

  // ── Hand Tracking Callback ────────────────────────────────
  _onHandResult(result) {
    const { landmarks, gesture, indexTip, fps, fistProgress, isFistHeld, gestureLabel } = result;

    // Update FPS display
    this.topbarFPS.textContent = `${fps} fps`;

    // Update status panel
    if (landmarks) {
      this._setStatusHand(true);
      this._setStatusGesture(gestureLabel);
    } else {
      this._setStatusHand(false);
      this._setStatusGesture('—');
      this.gestureCursor.style.display = 'none';
      if (this.drawingCanvas.isDrawing) this.drawingCanvas.endStroke();
      return;
    }

    // Position gesture cursor on canvas
    if (indexTip) {
      const canvasRect = this.drawingCanvas.canvas.getBoundingClientRect();
      const cx = (1 - indexTip.x) * canvasRect.width + canvasRect.left;
      const cy = indexTip.y * canvasRect.height + canvasRect.top;
      this.gestureCursor.style.display = 'block';
      this.gestureCursor.style.left = `${cx}px`;
      this.gestureCursor.style.top = `${cy}px`;
    }

    // Handle fist hold progress ring
    if (gesture === GESTURE.FIST) {
      this._updateClearProgress(fistProgress);
      if (isFistHeld && !this._fistClearTriggered) {
        this._fistClearTriggered = true;
        this.drawingCanvas.clear();
        this.updateUndoRedoBtns();
        this._showGestureToast('✊ Canvas cleared!');
        window.AirCanvasUI.showToast('Canvas cleared by fist gesture.', 'info');
        setTimeout(() => { this._fistClearTriggered = false; }, 3000);
      }
    } else {
      this._updateClearProgress(0);
      this._fistClearTriggered = false;
    }

    // Handle thumbs up → save
    if (gesture === GESTURE.THUMBS_UP && !this._thumbsUpHandled) {
      this._thumbsUpHandled = true;
      this._showGestureToast('👍 Saving drawing...');
      this.showSaveModal();
      setTimeout(() => { this._thumbsUpHandled = false; }, 4000);
    }

    // Handle pinch → brush size
    if (gesture === GESTURE.PINCH && landmarks) {
      this._handlePinch(landmarks);
    } else {
      this._pinchBaseSize = null;
      this._pinchBaseDist = null;
    }

    // Handle drawing
    if (!indexTip) return;

    const gc = this.gestureCursor;
    gc.className = 'gesture-cursor';

    if (gesture === GESTURE.INDEX_FINGER) {
      gc.classList.add('drawing');
      this._setStatusMode('Drawing');
      if (!this.drawingCanvas.isDrawing) {
        this.drawingCanvas.startStroke(indexTip.x, indexTip.y);
      } else {
        this.drawingCanvas.continueStroke(indexTip.x, indexTip.y);
      }
      this.updateUndoRedoBtns();
    } else if (gesture === GESTURE.OPEN_PALM || gesture === GESTURE.TWO_FINGERS) {
      gc.classList.add('paused');
      this._setStatusMode('Paused');
      if (this.drawingCanvas.isDrawing) this.drawingCanvas.endStroke();
    } else if (gesture === GESTURE.FIST) {
      if (this.drawingCanvas.isDrawing) this.drawingCanvas.endStroke();
      this._setStatusMode('Clear Hold');
    } else {
      if (this.drawingCanvas.isDrawing) this.drawingCanvas.endStroke();
      this._setStatusMode(this.drawingCanvas.mode === 'erase' ? 'Erase' : 'Draw');
    }
  }

  _handlePinch(landmarks) {
    const LANDMARK = {
      THUMB_TIP: 4, INDEX_TIP: 8,
    };
    const dx = landmarks[LANDMARK.THUMB_TIP].x - landmarks[LANDMARK.INDEX_TIP].x;
    const dy = landmarks[LANDMARK.THUMB_TIP].y - landmarks[LANDMARK.INDEX_TIP].y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (this._pinchBaseDist === null) {
      this._pinchBaseDist = dist;
      this._pinchBaseSize = this.drawingCanvas.brushSize;
    } else {
      const ratio = dist / this._pinchBaseDist;
      const newSize = Math.max(1, Math.min(40, Math.round(this._pinchBaseSize * ratio * 1.5)));
      this.drawingCanvas.brushSize = newSize;
      this.brushSizeSlider.value = newSize;
      this.brushSizeVal.textContent = newSize + 'px';
    }
  }

  // ── Mode ──────────────────────────────────────────────────
  setMode(mode) {
    this.drawingCanvas.mode = mode;
    this.btnDraw.classList.toggle('active', mode === 'draw');
    this.btnErase.classList.toggle('active', mode === 'erase');
    this.topbarMode.textContent = mode === 'erase' ? 'Erase' : 'Draw';
    this._setStatusMode(mode === 'erase' ? 'Erase' : 'Draw');
  }

  // ── Undo / Redo ───────────────────────────────────────────
  undo() {
    if (this.drawingCanvas.undo()) {
      this.updateUndoRedoBtns();
      window.AirCanvasUI.showToast('Undone.', 'info');
    }
  }

  redo() {
    if (this.drawingCanvas.redo()) {
      this.updateUndoRedoBtns();
      window.AirCanvasUI.showToast('Redone.', 'info');
    }
  }

  updateUndoRedoBtns() {
    this.btnUndo.disabled = !this.drawingCanvas.canUndo;
    this.btnRedo.disabled = !this.drawingCanvas.canRedo;
  }

  // ── Save / Download ───────────────────────────────────────
  showSaveModal() {
    if (!window.IS_AUTHENTICATED) {
      window.AirCanvasUI.showToast('Please log in to save drawings.', 'warning');
      setTimeout(() => { window.location.href = window.LOGIN_URL; }, 1500);
      return;
    }
    // Render preview
    const dataUrl = this.drawingCanvas.toDataURL();
    const previewCanvas = this.savePreviewCanvas;
    const img = new Image();
    img.onload = () => {
      previewCanvas.width = img.width;
      previewCanvas.height = img.height;
      previewCanvas.getContext('2d').drawImage(img, 0, 0);
    };
    img.src = dataUrl;

    const modal = new bootstrap.Modal(document.getElementById('saveModal'));
    modal.show();
  }

  async saveDrawing() {
    const title = this.drawingTitleInput.value.trim() || 'Untitled Drawing';
    const canvasData = this.drawingCanvas.toDataURL();

    const btn = this.btnConfirmSave;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Saving...';

    try {
      const resp = await fetch(window.SAVE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': window.CSRF_TOKEN,
        },
        body: JSON.stringify({ title, canvas_data: canvasData }),
      });

      const data = await resp.json();

      if (data.success) {
        bootstrap.Modal.getInstance(document.getElementById('saveModal')).hide();
        window.AirCanvasUI.showToast(`"${title}" saved successfully!`, 'success');
      } else {
        window.AirCanvasUI.showToast(data.message || 'Failed to save.', 'danger');
      }
    } catch (err) {
      window.AirCanvasUI.showToast('Network error while saving. Please try again.', 'danger');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-check-lg me-1"></i>Save';
    }
  }

  downloadDrawing() {
    const title = this.drawingTitleInput?.value?.trim() || 'air-canvas-drawing';
    const safe = title.replace(/[^a-z0-9\-_]/gi, '_');
    this.drawingCanvas.download(`${safe}.png`);
    window.AirCanvasUI.showToast('Download started!', 'success');
  }

  showClearConfirm() {
    new bootstrap.Modal(document.getElementById('clearModal')).show();
  }

  // ── Fullscreen & Sidebar ──────────────────────────────────
  toggleFullscreen() {
    const page = document.getElementById('canvasPage');
    if (!document.fullscreenElement) {
      page.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  }

  toggleSidebar() {
    this.sidebar.classList.toggle('collapsed');
  }

  // ── Status Helpers ────────────────────────────────────────
  _setStatusCamera(active, label) {
    this.dotCamera.className = 'status-dot' + (active ? ' active' : ' error');
    this.valCamera.textContent = active ? 'Connected' : (label || 'Off');
  }

  _setStatusHand(detected) {
    this.dotHand.className = 'status-dot' + (detected ? ' active' : '');
    this.valHand.textContent = detected ? 'Detected' : 'None';
  }

  _setStatusMode(mode) {
    this.dotMode.className = 'status-dot active';
    this.valMode.textContent = mode;
  }

  _setStatusGesture(label) {
    this.dotGesture.className = 'status-dot' + (label !== '—' ? ' active' : '');
    this.valGesture.textContent = label.length > 18 ? label.substring(0, 18) + '…' : label;
  }

  // ── Overlay Helpers ───────────────────────────────────────
  _showLoading(msg) {
    this.permissionOverlay.classList.add('d-none');
    this.loadingOverlay.classList.remove('d-none');
    this.loadingMsg.textContent = msg || 'Loading...';
  }

  _hideOverlays() {
    this.permissionOverlay.classList.add('d-none');
    this.loadingOverlay.classList.add('d-none');
  }

  _showGestureToast(msg) {
    const t = this.gestureToast;
    t.textContent = msg;
    t.classList.add('visible');
    clearTimeout(this._gestureToastTimer);
    this._gestureToastTimer = setTimeout(() => t.classList.remove('visible'), 2500);
  }

  _updateClearProgress(progress) {
    const circumference = 150.796; // 2*PI*24
    const offset = circumference * (1 - progress);
    this.clearRing.style.strokeDashoffset = offset;
    this.clearProgress.classList.toggle('visible', progress > 0.01);
  }
}

// ── Initialize on DOM ready ───────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  window.airCanvasApp = new AirCanvasApp();
});
