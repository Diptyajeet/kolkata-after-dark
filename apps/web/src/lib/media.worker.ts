/** Resizes photos and measures sounds away from the page, so typing and scrolling stay smooth. */
type Job = { id: number; photo: Blob } | { id: number; samples: Float32Array };
self.onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    if ("photo" in data) {
      const image = await createImageBitmap(data.photo, { imageOrientation: "from-image" }), k = Math.min(1, 2048 / Math.max(image.width, image.height)), w = Math.max(1, Math.round(image.width * k)), h = Math.max(1, Math.round(image.height * k));
      const canvas = new OffscreenCanvas(w, h), c = canvas.getContext("2d")!; c.imageSmoothingQuality = "high"; c.drawImage(image, 0, 0, w, h); image.close();
      let blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.86 }); if (blob.type !== "image/webp") blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.88 });
      self.postMessage({ id: data.id, blob });
    } else {
      const n = 96, step = Math.max(1, Math.floor(data.samples.length / n)), peaks = Array.from({ length: n }, (_, i) => { let sum = 0; for (let j = i * step; j < (i + 1) * step; j++) sum += (data.samples[j] ?? 0) ** 2; return Math.sqrt(sum / step); }), top = Math.max(0.01, ...peaks);
      self.postMessage({ id: data.id, peaks: peaks.map((p) => +(p / top).toFixed(3)) });
    }
  } catch { self.postMessage({ id: data.id, failed: true }); }
};
export {};
