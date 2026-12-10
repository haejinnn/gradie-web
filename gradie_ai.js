// Gradie 웹 AI (M6.89) — 사용자 브라우저 안에서만 돈다 (서버 없음, 비용 0).
//
// - 자동 자막: transformers.js (Apache-2.0) + Whisper base (MIT). 처음 쓸 때
//   jsdelivr(라이브러리)·Hugging Face(모델)에서 받아 브라우저에 저장.
// - 글 뒤에 사람: MediaPipe Tasks Vision (Apache-2.0) + DeepLab v3 모델(약 2.7MB, '사람' 부분).
// - 장면 점수: 받을 것 없음 — 작은 프레임의 또렷함·움직임·밝기.
// 진행률은 window.__gradieAiProgress(0~1, 문구)가 있으면 알린다 (Dart가 넣는다).
(function () {
  'use strict';

  const TRANSFORMERS = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
  const MEDIAPIPE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0';
  // DeepLab v3 (Apache-2.0, 약 2.7MB) — 21가지 중 '사람'(15번). 셀피 모델은 얼굴·상반신만,
  // 다중 분류 셀피 모델은 걸린 옷까지 사람으로 잡아 맞지 않았다 (M6.89 비교).
  const SEGMENTER_MODEL =
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/deeplab_v3/float32/latest/deeplab_v3.tflite';
  const PERSON = 15;
  // 단어 시각을 내는 Whisper (alignment heads 포함) → 안 되면 일반 모델 + 구간 시각.
  const WHISPER_WORD = 'onnx-community/whisper-base_timestamped';
  const WHISPER = 'onnx-community/whisper-base';

  function report(p, label) {
    try { if (typeof window.__gradieAiProgress === 'function') window.__gradieAiProgress(p, label); } catch (e) { /* 무시 */ }
  }

  async function hasWebGpu() {
    try { return !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; }
  }

  // ---------------- 오디오 ----------------

  /** 미디어 [url]의 소리 → 16kHz 모노 Float32Array. */
  async function audio16k(url) {
    const res = await fetch(url, { cache: 'no-store' });
    const bytes = await res.arrayBuffer();
    const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
    try {
      let buf;
      try {
        buf = await ctx.decodeAudioData(bytes);
      } catch (e) {
        throw new Error('이 영상에는 소리가 없어요');
      }
      if (buf.numberOfChannels === 1) return buf.getChannelData(0);
      const a = buf.getChannelData(0), b = buf.getChannelData(1);
      const out = new Float32Array(a.length);
      for (let i = 0; i < a.length; i++) out[i] = (a[i] + b[i]) / 2;
      return out;
    } finally {
      ctx.close();
    }
  }

  // ---------------- 자동 자막 ----------------

  let asr = null; // { pipe, word }

  async function loadAsr() {
    if (asr) return asr;
    report(0, '자막 모델 준비 중');
    const tf = await import(TRANSFORMERS);
    const gpu = await hasWebGpu();
    const files = new Map();
    const progress_callback = (e) => {
      if (e.status === 'progress' && e.total) {
        files.set(e.file, [e.loaded, e.total]);
        let loaded = 0, total = 0;
        for (const [l, t] of files.values()) { loaded += l; total += t; }
        report(total ? loaded / total * 0.9 : 0, `자막 모델 받는 중 (처음 한 번 · ${Math.round(total / 1e6)}MB)`);
      }
    };
    // 작은 형식으로 (WebGPU: 인코더 fp16 + 디코더 q4, 그 밖: q8) — 기본(fp32)은 300MB 가까이.
    const options = {
      device: gpu ? 'webgpu' : 'wasm',
      dtype: gpu ? { encoder_model: 'fp16', decoder_model_merged: 'q4' } : 'q8',
      progress_callback,
    };
    for (const [model, word] of [[WHISPER_WORD, true], [WHISPER, false]]) {
      try {
        const pipe = await tf.pipeline('automatic-speech-recognition', model, options);
        asr = { pipe, word };
        return asr;
      } catch (e) {
        console.warn('[Gradie] 자막 모델 실패:', model, e);
      }
    }
    throw new Error('자막 모델을 불러오지 못했어요.');
  }

  /** [url] 미디어 전체를 받아쓴다 → [{w, startMs, endMs, conf}] (원본 시각). */
  async function transcribe(url, language) {
    const { pipe, word } = await loadAsr();
    report(0.92, '소리 읽는 중');
    const samples = await audio16k(url);
    report(0.94, '받아쓰는 중');
    const lang = (language || 'ko').split('-')[0];
    const names = { ko: 'korean', en: 'english', ja: 'japanese', zh: 'chinese' };
    const out = await pipe(samples, {
      language: names[lang] || lang,
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
      return_timestamps: word ? 'word' : true,
    });
    const words = [];
    for (const c of out.chunks || []) {
      const text = (c.text || '').trim();
      if (!text) continue;
      const [s, e] = c.timestamp || [0, 0];
      const start = Math.round((s || 0) * 1000);
      const end = Math.round(((e == null ? s : e) || 0) * 1000);
      if (word) {
        words.push({ w: text, startMs: start, endMs: Math.max(end, start + 80), conf: 0.9 });
      } else {
        // 구간 시각만 있으면 글자 수만큼 나눠 단어 시각을 근사한다.
        const parts = text.split(/\s+/).filter(Boolean);
        const total = parts.reduce((n, p) => n + p.length, 0) || 1;
        let at = start;
        for (const p of parts) {
          const len = Math.max(80, Math.round((end - start) * p.length / total));
          words.push({ w: p, startMs: at, endMs: at + len, conf: 0.7 });
          at += len;
        }
      }
    }
    report(1, '자막 완료');
    return words;
  }

  // ---------------- 프레임 ----------------

  async function openVideo(url) {
    const el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.preload = 'auto';
    await new Promise((resolve, reject) => {
      el.addEventListener('loadeddata', resolve, { once: true });
      el.addEventListener('error', () => reject(new Error('영상을 열지 못했어요')), { once: true });
      el.src = url;
    });
    return el;
  }

  function seek(el, ms) {
    return new Promise((resolve) => {
      const done = () => resolve();
      el.addEventListener('seeked', done, { once: true });
      setTimeout(done, 3000);
      el.currentTime = Math.max(0, Math.min(ms / 1000, (el.duration || 0) - 0.001));
    });
  }

  function close(el) { try { el.removeAttribute('src'); el.load(); } catch (e) { /* 무시 */ } }

  // ---------------- 글 뒤에 사람 ----------------

  let segmenter = null;

  async function loadSegmenter() {
    if (segmenter) return segmenter;
    report(0, '사람 찾기 모델 준비 중');
    const vision = await import(MEDIAPIPE + '/vision_bundle.mjs');
    const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE + '/wasm');
    const make = (delegate) => vision.ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: SEGMENTER_MODEL, delegate },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
      outputCategoryMask: false,
    });
    try { segmenter = await make('GPU'); } catch (e) { segmenter = await make('CPU'); }
    return segmenter;
  }

  /**
   * [url] 영상의 원본 [startMs, endMs)를 [stepMs]마다 — 사람 마스크 PNG
   * (사람 = 불투명 흰색, 영상 비율 그대로 폭 256px). 결과: [[ms, Uint8Array], ...]
   */
  async function segmentVideo(url, startMs, endMs, stepMs) {
    const seg = await loadSegmenter();
    const el = await openVideo(url);
    try {
      const w = 256;
      const h = Math.max(1, Math.round(w * el.videoHeight / el.videoWidth));
      const frame = document.createElement('canvas');
      frame.width = w; frame.height = h;
      const fctx = frame.getContext('2d', { willReadFrequently: true });
      const mask = document.createElement('canvas');
      mask.width = w; mask.height = h;
      const mctx = mask.getContext('2d');
      const out = [];
      const total = Math.max(1, Math.ceil((endMs - startMs) / stepMs));
      for (let ms = startMs, k = 0; ms < endMs; ms += stepMs, k++) {
        await seek(el, ms);
        fctx.drawImage(el, 0, 0, w, h);
        const result = seg.segment(frame);
        const conf = result.confidenceMasks && result.confidenceMasks[PERSON];
        if (conf) {
          const values = conf.getAsFloat32Array();
          const img = mctx.createImageData(conf.width, conf.height);
          for (let i = 0; i < values.length; i++) {
            const a = Math.max(0, Math.min(255, Math.round((values[i] - 0.3) / 0.4 * 255)));
            img.data[i * 4] = 255; img.data[i * 4 + 1] = 255; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = a;
          }
          if (mask.width !== conf.width || mask.height !== conf.height) { mask.width = conf.width; mask.height = conf.height; }
          mctx.putImageData(img, 0, 0);
          const blob = await new Promise((r) => mask.toBlob(r, 'image/png'));
          out.push([ms, new Uint8Array(await blob.arrayBuffer())]);
        }
        if (result.close) result.close();
        report((k + 1) / total, '사람 찾는 중');
      }
      return out;
    } finally {
      close(el);
    }
  }

  // ---------------- 장면 점수 ----------------

  /** [url] 영상의 [stepMs] 간격 0~1 점수 (또렷함·움직임·밝기). */
  async function scoreVideo(url, stepMs) {
    const el = await openVideo(url);
    try {
      const w = 96, h = Math.max(1, Math.round(96 * el.videoHeight / el.videoWidth));
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      const raw = [];
      let prev = null;
      const durationMs = (el.duration || 0) * 1000;
      for (let ms = 0; ms < durationMs; ms += stepMs) {
        await seek(el, ms);
        g.drawImage(el, 0, 0, w, h);
        const d = g.getImageData(0, 0, w, h).data;
        const luma = new Float32Array(w * h);
        let sum = 0;
        for (let i = 0; i < luma.length; i++) {
          luma[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
          sum += luma[i];
        }
        let lap = 0, motion = 0;
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const i = y * w + x;
            const v = 4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - w] - luma[i + w];
            lap += v * v;
          }
        }
        if (prev) for (let i = 0; i < luma.length; i++) motion += Math.abs(luma[i] - prev[i]);
        prev = luma;
        raw.push({ sharp: lap / luma.length, motion: motion / luma.length, bright: sum / luma.length / 255 });
      }
      if (!raw.length) return [];
      const maxSharp = Math.max(...raw.map((r) => r.sharp)) || 1;
      const maxMotion = Math.max(...raw.map((r) => r.motion)) || 1;
      return raw.map((r) => {
        const exposure = 1 - Math.min(1, Math.abs(r.bright - 0.5) * 2);
        const s = 0.5 * (r.sharp / maxSharp) + 0.25 * (r.motion / maxMotion) + 0.25 * exposure;
        return Math.round(s * 1000) / 1000;
      });
    } finally {
      close(el);
    }
  }

  window.GradieAI = { transcribe, segmentVideo, scoreVideo };
})();
