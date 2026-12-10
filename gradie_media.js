// Gradie 웹 미디어 보관 (M6.88) — 웹에서 고른 사진·영상 원본을 브라우저 저장소
// (IndexedDB)에 둔다. 새로고침하면 blob 주소가 사라지므로 프로젝트를 열 때
// 저장해 둔 원본으로 새 주소를 만든다. 이 기기·이 브라우저 안에서만 남는다.
(function () {
  'use strict';
  const DB = 'gradie-media';
  const STORE = 'files';
  let opening = null;

  function db() {
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return opening;
  }

  function tx(mode, fn) {
    return db().then((d) => new Promise((resolve, reject) => {
      const t = d.transaction(STORE, mode);
      const result = fn(t.objectStore(STORE));
      t.oncomplete = () => resolve(result && 'result' in result ? result.result : undefined);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    }));
  }

  /** 원본 저장 — [bytes](Uint8Array)를 [mime] Blob으로. */
  async function put(id, bytes, mime) {
    const blob = new Blob([bytes], { type: mime });
    await tx('readwrite', (s) => s.put(blob, id));
    return true;
  }

  /** 이미 있는 blob 주소(녹음 등)의 원본을 저장. */
  async function putUrl(id, src) {
    const blob = await (await fetch(src)).blob();
    await tx('readwrite', (s) => s.put(blob, id));
    return true;
  }

  /** 저장한 원본의 새 blob 주소 (없으면 null). */
  async function url(id) {
    const blob = await tx('readonly', (s) => s.get(id));
    return blob ? URL.createObjectURL(blob) : null;
  }

  /** 저장한 원본 바이트 (사진 미리보기용, 없으면 null). */
  async function bytes(id) {
    const blob = await tx('readonly', (s) => s.get(id));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  }

  async function remove(id) {
    await tx('readwrite', (s) => s.delete(id));
    return true;
  }

  window.GradieMedia = { put, putUrl, url, bytes, remove };
})();
