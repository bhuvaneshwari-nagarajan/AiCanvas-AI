/**
 * gesture.js — MediaPipe Hands Gesture Recognition Engine
 * Air Canvas AI
 *
 * Detects hand landmarks and classifies gestures in real time.
 * Runs entirely in the browser — zero server round-trips.
 */

'use strict';

(() => {
  // ── Constants ─────────────────────────────────────────────────
  const LANDMARK = {
    WRIST: 0,
    THUMB_CMC: 1, THUMB_MCP: 2, THUMB_IP: 3, THUMB_TIP: 4,
    INDEX_MCP: 5, INDEX_PIP: 6, INDEX_DIP: 7, INDEX_TIP: 8,
    MIDDLE_MCP: 9, MIDDLE_PIP: 10, MIDDLE_DIP: 11, MIDDLE_TIP: 12,
    RING_MCP: 13, RING_PIP: 14, RING_DIP: 15, RING_TIP: 16,
    PINKY_MCP: 17, PINKY_PIP: 18, PINKY_DIP: 19, PINKY_TIP: 20,
  };

  const GESTURE = {
    NONE: 'none',
    INDEX_FINGER: 'index_finger', // ☝️ draw
    TWO_FINGERS: 'two_fingers',   // ✌️ pause/move
    OPEN_PALM: 'open_palm',        // 🖐️ pause
    FIST: 'fist',                  // ✊ clear (hold)
    PINCH: 'pinch',                // 🤏 brush size
    THUMBS_UP: 'thumbs_up',        // 👍 save
  };

  const GESTURE_LABELS = {
    [GESTURE.NONE]: '—',
    [GESTURE.INDEX_FINGER]: '☝️ Index Finger (Drawing)',
    [GESTURE.TWO_FINGERS]: '✌️ Two Fingers (Pause)',
    [GESTURE.OPEN_PALM]: '🖐️ Open Palm (Pause)',
    [GESTURE.FIST]: '✊ Fist (Clear)',
    [GESTURE.PINCH]: '🤏 Pinch (Brush Size)',
    [GESTURE.THUMBS_UP]: '👍 Thumbs Up (Save)',
  };

// ── Helper: is a finger extended? ─────────────────────────────
/**
 * Check if a finger is "up" by comparing tip vs pip y-coordinate.
 * (y increases downward in normalized coords)
 */
function isFingerExtended(landmarks, tipIdx, pipIdx) {
  return landmarks[tipIdx].y < landmarks[pipIdx].y;
}

/**
 * Check if thumb is extended (uses x-axis comparison for left/right hand).
 * Simplified: use thumb tip vs thumb IP distance relative to wrist.
 */
function isThumbExtended(landmarks) {
  // thumb tip must be far from index finger MCP
  const dx = landmarks[LANDMARK.THUMB_TIP].x - landmarks[LANDMARK.INDEX_MCP].x;
  const dy = landmarks[LANDMARK.THUMB_TIP].y - landmarks[LANDMARK.INDEX_MCP].y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist > 0.09;
}

/**
 * Distance between two landmarks (normalized coords).
 */
function landmarkDist(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
}

// ── Gesture Classifier ─────────────────────────────────────────
/**
 * Given a list of MediaPipe landmarks, return the detected gesture string.
 * @param {Array} landmarks - Array of 21 {x,y,z} normalized landmark objects
 * @returns {string} GESTURE constant
 */
function classifyGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return GESTURE.NONE;

  const thumbUp = isThumbExtended(landmarks);
  const indexUp = isFingerExtended(landmarks, LANDMARK.INDEX_TIP, LANDMARK.INDEX_PIP);
  const middleUp = isFingerExtended(landmarks, LANDMARK.MIDDLE_TIP, LANDMARK.MIDDLE_PIP);
  const ringUp = isFingerExtended(landmarks, LANDMARK.RING_TIP, LANDMARK.RING_PIP);
  const pinkyUp = isFingerExtended(landmarks, LANDMARK.PINKY_TIP, LANDMARK.PINKY_PIP);

  const extendedCount = [indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;

  // ── Fist: no fingers extended ──────────────────────────────
  if (!thumbUp && extendedCount === 0) {
    return GESTURE.FIST;
  }

  // ── Thumbs Up: only thumb, all fingers closed ──────────────
  if (thumbUp && extendedCount === 0) {
    // Thumb must point upward: thumb tip y < wrist y (normalized)
    if (landmarks[LANDMARK.THUMB_TIP].y < landmarks[LANDMARK.WRIST].y) {
      return GESTURE.THUMBS_UP;
    }
  }

  // ── Pinch: thumb + index close together ───────────────────
  const pinchDist = landmarkDist(
    landmarks[LANDMARK.THUMB_TIP],
    landmarks[LANDMARK.INDEX_TIP]
  );
  if (pinchDist < 0.055 && !middleUp && !ringUp && !pinkyUp) {
    return GESTURE.PINCH;
  }

  // ── Open Palm: 4-5 fingers extended ───────────────────────
  if (extendedCount >= 4) {
    return GESTURE.OPEN_PALM;
  }

  // ── Two Fingers: index + middle ───────────────────────────
  if (indexUp && middleUp && !ringUp && !pinkyUp) {
    return GESTURE.TWO_FINGERS;
  }

  // ── Index Finger: only index ───────────────────────────────
  if (indexUp && !middleUp && !ringUp && !pinkyUp) {
    return GESTURE.INDEX_FINGER;
  }

  return GESTURE.NONE;
}

// ── Gesture Stability / Debouncing ────────────────────────────
class GestureDebouncer {
  /**
   * @param {number} stableFrames - How many consecutive frames before confirming gesture
   * @param {number} maxHistory   - Rolling window for stability check
   */
  constructor(stableFrames = 4, maxHistory = 8) {
    this.stableFrames = stableFrames;
    this.maxHistory = maxHistory;
    this.history = [];
    this.confirmed = GESTURE.NONE;
    this.fistHoldFrames = 0;
    this.FIST_HOLD_REQUIRED = 60; // ~2 seconds at 30fps
  }

  /**
   * Feed a raw classified gesture and get the stable confirmed gesture.
   */
  update(rawGesture) {
    this.history.push(rawGesture);
    if (this.history.length > this.maxHistory) this.history.shift();

    // Count occurrences of rawGesture in recent history
    const count = this.history.filter(g => g === rawGesture).length;
    if (count >= this.stableFrames) {
      this.confirmed = rawGesture;
    }

    // Track fist hold duration separately
    if (rawGesture === GESTURE.FIST) {
      this.fistHoldFrames++;
    } else {
      this.fistHoldFrames = 0;
    }

    return this.confirmed;
  }

  get fistHoldProgress() {
    return Math.min(this.fistHoldFrames / this.FIST_HOLD_REQUIRED, 1.0);
  }

  get isFistHeld() {
    return this.fistHoldFrames >= this.FIST_HOLD_REQUIRED;
  }

  reset() {
    this.history = [];
    this.confirmed = GESTURE.NONE;
    this.fistHoldFrames = 0;
  }
}

// ── MediaPipe Hands Controller ────────────────────────────────
class HandTracker {
  /**
   * @param {HTMLVideoElement} videoEl
   * @param {function} onResults - callback(results)
   */
  constructor(videoEl, onResults) {
    this.videoEl = videoEl;
    this.onResults = onResults;
    this.hands = null;
    this.camera = null;
    this.running = false;
    this.frameCount = 0;
    this.fps = 0;
    this._lastFpsTime = performance.now();
    this._debouncer = new GestureDebouncer(4, 8);
  }

  async init() {
    if (typeof window.Hands === 'undefined') {
      throw new Error('MediaPipe Hands failed to load. Please refresh the page and try again.');
    }

    // MediaPipe Hands
    this.hands = new window.Hands({
      locateFile: (file) =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });
    this.hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.72,
      minTrackingConfidence: 0.72,
    });
    this.hands.onResults((results) => this._handleResults(results));
    await this.hands.initialize();
  }

  _handleResults(results) {
    // Calculate FPS
    this.frameCount++;
    const now = performance.now();
    if (now - this._lastFpsTime >= 1000) {
      this.fps = this.frameCount;
      this.frameCount = 0;
      this._lastFpsTime = now;
    }

    // Process landmarks
    let gesture = GESTURE.NONE;
    let landmarks = null;
    let indexTip = null;

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      landmarks = results.multiHandLandmarks[0];
      const rawGesture = classifyGesture(landmarks);
      gesture = this._debouncer.update(rawGesture);
      indexTip = landmarks[LANDMARK.INDEX_TIP];
    } else {
      this._debouncer.reset();
    }

    // Fire callback
    this.onResults({
      landmarks,
      gesture,
      indexTip,
      fps: this.fps,
      fistProgress: this._debouncer.fistHoldProgress,
      isFistHeld: this._debouncer.isFistHeld,
      gestureLabel: GESTURE_LABELS[gesture] || '—',
    });
  }

  async start(stream) {
    if (this.running) return;
    if (typeof window.Camera === 'undefined') {
      throw new Error('MediaPipe Camera utilities failed to load. Please refresh the page and try again.');
    }

    this.running = true;
    this.videoEl.srcObject = stream;
    this.videoEl.muted = true;
    this.videoEl.playsInline = true;

    await new Promise(resolve => { this.videoEl.onloadedmetadata = resolve; });
    try {
      await this.videoEl.play();
    } catch (error) {
      console.warn('Video playback could not start automatically:', error);
    }

    // MediaPipe Camera utility for frame feeding
    this.camera = new window.Camera(this.videoEl, {
      onFrame: async () => {
        if (this.hands && this.running) {
          await this.hands.send({ image: this.videoEl });
        }
      },
      width: 1280,
      height: 720,
    });
    await this.camera.start();
  }

  stop() {
    this.running = false;
    if (this.camera) {
      this.camera.stop();
      this.camera = null;
    }
    if (this.videoEl.srcObject) {
      this.videoEl.srcObject.getTracks().forEach(t => t.stop());
      this.videoEl.srcObject = null;
    }
    this._debouncer.reset();
  }
}

  // ── Exports (module globals for canvas.js) ────────────────────
  window.AirCanvas = window.AirCanvas || {};
  window.AirCanvas.GESTURE = GESTURE;
  window.AirCanvas.GESTURE_LABELS = GESTURE_LABELS;
  window.AirCanvas.HandTracker = HandTracker;
  window.AirCanvas.classifyGesture = classifyGesture;
})();
