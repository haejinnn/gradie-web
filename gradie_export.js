// Gradie 웹 내보내기 (M6.88) — 브라우저 안에서 mp4를 만든다 (서버 없음, 비용 0).
//
// Flutter(Dart)가 미리보기와 같은 그리기 코드로 프레임마다 RGBA 그림을 만들어
// 넘기면, 여기서 WebCodecs VideoEncoder(H.264)로 인코딩하고 mp4-muxer(MIT,
// vendor/mp4-muxer.js)로 mp4에 묶는다. 소리는 내보내기 작업표(iOS와 같은 것)의
// 소리 목록·볼륨 곡선을 OfflineAudioContext로 섞어 AudioEncoder(AAC, 안 되면
// Opus)로 넣는다. 원본 영상 프레임은 숨긴 video 요소를 원하는 시각으로 옮겨
// ImageBitmap으로 꺼낸다.
(function () {
  'use strict';

  const state = {
    muxer: null,
    video: null,
    audioCodec: null,
    errors: [],
    sources: new Map(), // uri → { el, ready }
  };

  function hasWebCodecs() {
    return typeof window.VideoEncoder === 'function' &&
      typeof window.VideoFrame === 'function' &&
      typeof window.Mp4Muxer === 'object';
  }

  async function pickVideoCodec(width, height, fps, bitrate) {
    const candidates = ['avc1.640028', 'avc1.4d0028', 'avc1.640033', 'avc1.42e028'];
    for (const codec of candidates) {
      const config = {
        codec, width, height, bitrate, framerate: fps,
        avc: { format: 'avc' },
        latencyMode: 'quality',
      };
      try {
        const res = await VideoEncoder.isConfigSupported(config);
        if (res.supported) return res.config;
      } catch (e) { /* 다음 후보 */ }
    }
    return null;
  }

  async function pickAudioCodec() {
    if (typeof window.AudioEncoder !== 'function') return null;
    const options = [
      { muxer: 'aac', config: { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 160000 } },
      { muxer: 'opus', config: { codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 } },
    ];
    for (const o of options) {
      try {
        const res = await AudioEncoder.isConfigSupported(o.config);
        if (res.supported) return { muxer: o.muxer, config: res.config };
      } catch (e) { /* 다음 후보 */ }
    }
    return null;
  }

  /** 시작 — 인코더·mp4 상자 준비. 결과 { ok, audio, codec } 또는 { ok:false, reason }. */
  async function begin(opts) {
    release();
    if (!hasWebCodecs()) {
      return { ok: false, reason: '이 브라우저는 영상 인코딩(WebCodecs)을 지원하지 않아요. Chrome·Edge 최신 버전에서 열어 주세요.' };
    }
    const { width, height, fps, bitrate, withAudio } = opts;
    const videoConfig = await pickVideoCodec(width, height, fps, bitrate);
    if (!videoConfig) {
      return { ok: false, reason: `이 브라우저에서 ${width}×${height} H.264 인코딩을 지원하지 않아요.` };
    }
    const audio = withAudio ? await pickAudioCodec() : null;
    state.audioCodec = audio;
    state.errors = [];
    const Muxer = window.Mp4Muxer.Muxer;
    const Target = window.Mp4Muxer.ArrayBufferTarget;
    state.muxer = new Muxer({
      target: new Target(),
      video: { codec: 'avc', width, height, frameRate: fps },
      audio: audio ? { codec: audio.muxer, numberOfChannels: 2, sampleRate: 48000 } : undefined,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
    });
    state.video = new VideoEncoder({
      output: (chunk, meta) => state.muxer.addVideoChunk(chunk, meta),
      error: (e) => state.errors.push('video: ' + e.message),
    });
    state.video.configure(videoConfig);
    return { ok: true, audio: audio ? audio.muxer : null, codec: videoConfig.codec };
  }

  /** 프레임 하나 (RGBA 바이트) — 인코더 줄이 길면 조금 기다린다. */
  async function addFrame(rgba, width, height, timestampUs, durationUs, keyFrame) {
    if (state.errors.length) throw new Error(state.errors.join(' · '));
    const frame = new VideoFrame(rgba, {
      format: 'RGBA', codedWidth: width, codedHeight: height,
      timestamp: timestampUs, duration: durationUs,
    });
    state.video.encode(frame, { keyFrame: !!keyFrame });
    frame.close();
    while (state.video.encodeQueueSize > 6) {
      await new Promise((r) => setTimeout(r, 4));
    }
  }

  // ---------------- 원본 영상·사진 ----------------

  async function sourceFor(url) {
    let s = state.sources.get(url);
    if (!s) {
      const el = document.createElement('video');
      el.muted = true;
      el.playsInline = true;
      el.preload = 'auto';
      el.crossOrigin = 'anonymous';
      const ready = new Promise((resolve, reject) => {
        el.addEventListener('loadeddata', () => resolve(), { once: true });
        el.addEventListener('error', () => reject(new Error('영상을 열지 못했어요: ' + url.slice(0, 60))), { once: true });
      });
      el.src = url;
      s = { el, ready };
      state.sources.set(url, s);
    }
    await s.ready;
    return s.el;
  }

  /** 영상 [url]의 [ms] 시각 프레임 → ImageBitmap (원본 크기). */
  async function videoFrameAt(url, ms) {
    const el = await sourceFor(url);
    const t = Math.max(0, Math.min(ms / 1000, (el.duration || 0) - 0.001));
    if (Math.abs(el.currentTime - t) > 0.0005 || el.readyState < 2) {
      await new Promise((resolve) => {
        const done = () => resolve();
        el.addEventListener('seeked', done, { once: true });
        setTimeout(done, 3000);
        el.currentTime = t;
      });
    }
    return createImageBitmap(el);
  }

  /** 사진 [url] → ImageBitmap. */
  async function imageAt(url) {
    const res = await fetch(url);
    const blob = await res.blob();
    return createImageBitmap(blob);
  }

  // ---------------- 소리 ----------------

  async function mixAudio(job, durationMs) {
    const sr = 48000;
    const length = Math.max(1, Math.ceil((durationMs / 1000) * sr));
    const ctx = new OfflineAudioContext(2, length, sr);
    const cache = new Map();
    const notes = [];
    // 미리보기 재생이 남긴 캐시(부분 응답)를 읽으면 소리가 비어 버린다 — 캐시를
    // 쓰지 않고 통째로 받고, 그래도 비면 한 번 더.
    async function fetchWhole(url) {
      for (const mode of ['no-store', 'reload']) {
        const res = await fetch(url, { cache: mode });
        const bytes = await res.arrayBuffer();
        if (res.status === 200 && bytes.byteLength > 0) return bytes;
        if (url.startsWith('blob:') && bytes.byteLength > 0) return bytes;
      }
      throw new Error('empty');
    }
    async function load(url) {
      if (!cache.has(url)) {
        cache.set(url, (async () => {
          const bytes = await fetchWhole(url);
          return await ctx.decodeAudioData(bytes);
        })().catch((e) => { notes.push('소리 열기 실패: ' + url.slice(0, 50)); return null; }));
      }
      return cache.get(url);
    }
    const tasks = [];
    if (job.originalAudio && job.originalAudio.enabled) {
      for (const seg of job.videoSegments || []) {
        if (seg.assetKind !== 'video' || !(seg.audioVolume > 0)) continue;
        tasks.push((async () => {
          const buf = await load(seg.assetUri);
          if (!buf) return;
          const speed = seg.speed || 1;
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = speed;
          const g = ctx.createGain();
          g.gain.value = seg.audioVolume;
          src.connect(g).connect(ctx.destination);
          const dur = (seg.timelineEndMs - seg.timelineStartMs) / 1000;
          src.start(seg.timelineStartMs / 1000, seg.sourceInMs / 1000, dur * speed);
        })());
      }
    }
    for (const clip of job.audioClips || []) {
      if (!clip.assetUri) continue;
      tasks.push((async () => {
        const buf = await load(clip.assetUri);
        if (!buf) return;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const g = ctx.createGain();
        const env = clip.volumeEnvelope || [];
        if (env.length >= 2) {
          g.gain.setValueAtTime(env[0].gain, env[0].atMs / 1000);
          for (let i = 1; i < env.length; i++) {
            g.gain.linearRampToValueAtTime(env[i].gain, env[i].atMs / 1000);
          }
        } else {
          g.gain.value = clip.volume == null ? 1 : clip.volume;
        }
        src.connect(g).connect(ctx.destination);
        const dur = (clip.sourceOutMs - clip.sourceInMs) / 1000;
        if (dur > 0) src.start(clip.startMs / 1000, clip.sourceInMs / 1000, dur);
      })());
    }
    await Promise.all(tasks);
    const rendered = await ctx.startRendering();
    if (notes.length) console.warn('[Gradie] 소리:', notes.join(' · '));
    return { buffer: rendered, notes };
  }

  /** 작업표(JSON 문자열)의 소리를 섞어 인코딩해 넣는다. 결과: 메모 목록. */
  async function addAudio(jobJson, durationMs) {
    if (!state.audioCodec) return ['소리 인코딩(AudioEncoder)을 지원하지 않는 브라우저라 소리 없이 저장해요.'];
    const job = JSON.parse(jobJson);
    const { buffer, notes } = await mixAudio(job, durationMs);
    const encoder = new AudioEncoder({
      output: (chunk, meta) => state.muxer.addAudioChunk(chunk, meta),
      error: (e) => state.errors.push('audio: ' + e.message),
    });
    encoder.configure(state.audioCodec.config);
    const sr = buffer.sampleRate;
    const total = buffer.length;
    const left = buffer.getChannelData(0);
    const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
    const step = 4800; // 0.1초씩
    for (let at = 0; at < total; at += step) {
      const n = Math.min(step, total - at);
      const data = new Float32Array(n * 2);
      data.set(left.subarray(at, at + n), 0);
      data.set(right.subarray(at, at + n), n);
      const audioData = new AudioData({
        format: 'f32-planar', sampleRate: sr, numberOfFrames: n,
        numberOfChannels: 2, timestamp: Math.round((at / sr) * 1e6), data,
      });
      encoder.encode(audioData);
      audioData.close();
    }
    await encoder.flush();
    encoder.close();
    return notes;
  }

  // ---------------- 마무리 ----------------

  /** 인코더를 비우고 mp4를 만들어 내려받는다. 결과: blob URL. */
  async function finish(fileName, download) {
    await state.video.flush();
    state.video.close();
    if (state.errors.length) throw new Error(state.errors.join(' · '));
    state.muxer.finalize();
    const blob = new Blob([state.muxer.target.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    if (download) saveUrl(url, fileName);
    state.muxer = null;
    state.video = null;
    releaseSources();
    return url;
  }

  function saveUrl(url, fileName) {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function releaseSources() {
    for (const s of state.sources.values()) {
      try { s.el.removeAttribute('src'); s.el.load(); } catch (e) { /* 무시 */ }
    }
    state.sources.clear();
  }

  function release() {
    try { if (state.video && state.video.state !== 'closed') state.video.close(); } catch (e) { /* 무시 */ }
    state.video = null;
    state.muxer = null;
    releaseSources();
  }

  /** 내보낸 영상 [url]의 [ms] 프레임을 JPEG로 내려받는다 (릴스 커버). */
  async function saveFrameJpeg(url, ms, fileName, download) {
    const bitmap = await videoFrameAt(url, ms);
    const canvas = document.createElement('canvas');
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    canvas.getContext('2d').drawImage(bitmap, 0, 0);
    bitmap.close();
    const jpeg = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.92));
    const out = URL.createObjectURL(jpeg);
    // 휴대폰은 내려받지 않고 공유 시트로 사진 앱에 (M6.95).
    if (download !== false) saveUrl(out, fileName);
    releaseSources();
    return out;
  }

  window.GradieExport = {
    supported: hasWebCodecs,
    begin, addFrame, videoFrameAt, imageAt, addAudio, finish, saveUrl, saveFrameJpeg, release,
  };
})();
