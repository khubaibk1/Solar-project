// Each one-second pack contains 24 little-endian JPEG lengths, then the images.
// Keep compressed data around the playhead and only decode a short moving window.
export function createFrameCache() {
  const packs = new Map<number, Blob[]>();
  const pending = new Map<number, AbortController>();
  const decoded = new Map<number, ImageBitmap>();
  const decoding = new Set<number>();
  let center = 0;
  let direction = 1;
  let closed = false;

  function fill() {
    if (closed) return;
    for (let i = 0; i <= 12 && decoding.size < 3; i++) {
      const offset = i <= 6 ? (i % 2 ? (i + 1) / 2 : -i / 2) : i - 3;
      const frame = center + offset * direction;
      const blob = packs.get(Math.floor(frame / 24))?.[frame % 24];
      if (!blob || decoded.has(frame) || decoding.has(frame)) continue;
      decoding.add(frame);
      createImageBitmap(blob).then(bitmap => {
        if (closed || Math.abs(frame - center) > 10) bitmap.close();
        else decoded.set(frame, bitmap);
      }).catch(() => {
        packs.delete(Math.floor(frame / 24));
      }).finally(() => {
        decoding.delete(frame);
        fill();
      });
    }
  }

  async function load(second: number) {
    if (second < 0 || second >= 30 || packs.has(second) || pending.has(second)) return;
    const controller = new AbortController();
    pending.set(second, controller);
    try {
      const response = await fetch('/sun-frames/' + second + '.bin', {signal:controller.signal});
      if (!response.ok) return;
      const bytes = await response.arrayBuffer();
      if (closed || controller.signal.aborted) return;
      const header = new DataView(bytes);
      let offset = 96;
      const frames = Array.from({length:24}, (_, i) => {
        const size = header.getUint32(i*4,true);
        const blob = new Blob([new Uint8Array(bytes,offset,size)], {type:'image/jpeg'});
        offset += size;
        return blob;
      });
      packs.set(second,frames);
      fill();
    } catch {
      // The film is always available as a fallback if a preview fails.
    } finally {
      if (pending.get(second) === controller) pending.delete(second);
    }
  }

  return {
    move(frame:number) {
      if (frame !== center) direction = Math.sign(frame - center);
      center = frame;
      const second = Math.floor(frame / 24);
      for (const [key, bitmap] of decoded) {
        if (Math.abs(key - center) > 10) {
          bitmap.close();
          decoded.delete(key);
        }
      }
      for (const key of packs.keys()) if (Math.abs(key-second)>2) packs.delete(key);
      for (const [key,request] of pending) if (Math.abs(key-second)>2) request.abort();
      void load(second);
      void load(second+direction);
      void load(second-direction);
      fill();
    },
    get(frame:number) { return decoded.get(frame); },
    dispose() {
      closed = true;
      for (const request of pending.values()) request.abort();
      for (const image of decoded.values()) image.close();
      decoded.clear();
      packs.clear();
    },
  };
}
