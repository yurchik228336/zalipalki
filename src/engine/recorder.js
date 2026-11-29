// Запись видео прямо из canvas: captureStream + MediaRecorder. Всё локально, ничего не загружается.
export function pickMime(prefer = 'mp4') {
  if (!window.MediaRecorder) return '';
  const mp4 = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4;codecs=avc1', 'video/mp4'];
  const webm = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm'];
  const list = prefer === 'webm' ? [...webm, ...mp4] : [...mp4, ...webm];
  return list.find((m) => MediaRecorder.isTypeSupported(m)) || '';
}

export class Recorder {
  constructor() { this.active = false; }

  /**
   * src — canvas сцены, crop — прямоугольник в пикселях src, out — {w,h}.
   */
  start({ src, crop, w, h, fps, seconds, audio, prefer, onProgress, onDone, onError }) {
    const mime = pickMime(prefer);
    if (!mime) { onError?.('Браузер не поддерживает запись видео (MediaRecorder). Попробуй Chrome/Edge.'); return false; }
    const out = (this.out = document.createElement('canvas'));
    out.width = w; out.height = h;
    this.octx = out.getContext('2d');
    this.src = src; this.crop = crop;
    this.frame();
    const stream = out.captureStream(fps);
    if (audio) audio.getAudioTracks().forEach((t) => stream.addTrack(t));
    const chunks = [];
    let rec;
    try {
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(w * h * fps * 0.16) });
    } catch (e) { onError?.(String(e)); return false; }
    rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      this.active = false;
      clearInterval(this.timer);
      stream.getVideoTracks().forEach((t) => t.stop());
      const type = mime.split(';')[0];
      const blob = new Blob(chunks, { type });
      onDone?.(blob, type.includes('mp4') ? 'mp4' : 'webm');
    };
    this.rec = rec; this.active = true; this.mime = mime;
    const t0 = performance.now();
    rec.start(250);
    this.timer = setInterval(() => {
      const p = (performance.now() - t0) / 1000 / seconds;
      onProgress?.(Math.min(1, p));
      if (p >= 1) this.stop();
    }, 100);
    return true;
  }
  frame() {
    if (!this.octx) return;
    const c = this.crop;
    this.octx.drawImage(this.src, c.x, c.y, c.w, c.h, 0, 0, this.out.width, this.out.height);
  }
  stop() { if (this.rec && this.rec.state !== 'inactive') this.rec.stop(); }
}
