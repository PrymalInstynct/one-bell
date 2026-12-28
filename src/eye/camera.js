// The camera and the model behind one door. Pictures go from the camera to the worker and are gone: nothing is stored or sent.
import { fromCamera } from './body.js';
import { copy, nearest, pace, sensor, wish } from './lens.js';

const WHY = {
  NotAllowedError: 'The browser blocks the camera. Allow it next to the address, then try again.', NotFoundError: 'No camera found. Is it plugged in?', OverconstrainedError: 'That camera is gone. Is it plugged in?',
  NotReadableError: 'Another program is using the camera. Close it, then try again.', NoCamera: 'The camera only works on the https address of the app.',
};
export const why = e => WHY[e?.name] ?? 'The camera does not work on this device.';
/**
 * Asks for the camera, in the shape of its sensor and as large as it can go while it is fast enough (see lens.js).
 * `lens` is the one chosen before; another one will do when it is gone.
 */
export async function openCamera(lens = null) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('No camera here'), { name: 'NoCamera' });
  const get = (which, strict) => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...wish(undefined, undefined, strict), ...which } });
  const ask = which => get(which, true).catch(e => { if (e.name !== 'OverconstrainedError') throw e; return get(which, false); }); // a slow camera is better than none
  const open = async () => {
    if (lens) try { return await ask({ deviceId: { exact: lens } }); } catch (e) { if (!['OverconstrainedError', 'NotFoundError'].includes(e.name)) throw e; }
    return ask({ facingMode: 'user' });
  };
  const stream = await open(), track = stream.getVideoTracks()[0], shape = sensor(track?.getCapabilities?.()), now = track?.getSettings?.();
  if (shape && now?.width && nearest(now.width, now.height) !== shape) await track.applyConstraints(wish(shape)).catch(() => {}); // then the first picture has to do
  return stream;
}
export const closeCamera = stream => stream?.getTracks().forEach(t => t.stop());
/** The cameras of this device. Their names are only known after one was allowed. */
export const cameras = async () => (await navigator.mediaDevices?.enumerateDevices?.() ?? []).filter(d => d.kind === 'videoinput' && d.deviceId).map((d, i) => ({ id: d.deviceId, name: d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/, '') || `Camera ${i + 1}` }));

const EVERY = 45; // milliseconds between two looks: more would only warm up the phone
/**
 * Shows the camera in `video` and calls `onLook({ body, flat, time })` for each picture; `body` is null when nobody is there, `time` in seconds.
 * Resolves once the first picture can be judged. `onFail` hears about trouble later on.
 */
export async function watch(video, { lens, onLook, onFail }) {
  let stream = null, worker = null, over = false;
  const stop = () => { over = true; closeCamera(stream); worker?.terminate(); video.srcObject = null; };
  try {
    stream = await openCamera(lens); const track = stream.getVideoTracks()[0];
    track.addEventListener('ended', () => { if (!over) { stop(); onFail(Object.assign(new Error('Unplugged'), { name: 'NotFoundError' })); } });
    video.srcObject = stream; await video.play();
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    await new Promise((ok, no) => { worker.onmessage = e => (e.data.error ? no(new Error(e.data.error)) : ok()); worker.onerror = () => no(new Error('The worker did not start')); worker.postMessage({}); });
  } catch (e) { stop(); throw e; }
  let busy = false, last = -Infinity, sent = 0, trouble = 0; const slower = pace(), track = stream.getVideoTracks()[0];
  worker.onmessage = ({ data }) => {
    busy = false; if (over) return;
    if (data.error) { if (++trouble > 5) { stop(); onFail(new Error(data.error)); } return; }
    trouble = 0; onLook({ body: data.world ? fromCamera(data.world, data.flat) : null, flat: data.flat, time: sent / 1000, ms: data.ms, chip: data.chip });
  };
  const next = f => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(f) : requestAnimationFrame(f));
  const loop = async (at, info) => {
    if (over) return; next(loop); const { videoWidth: w, videoHeight: h } = video;
    const short = info && w ? slower(info.presentedFrames, at / 1000, Math.min(w, h)) : null; if (short) track.applyConstraints(wish(nearest(w, h), short, false)).catch(() => {});
    const now = performance.now(); if (busy || now - last < EVERY || !w) return;
    busy = true; last = now;
    try { const frame = await createImageBitmap(video, copy(w, h)); if (over) return frame.close(); sent = now; worker.postMessage({ frame, time: now }, [frame]); } catch { busy = false; }
  };
  next(loop);
  return { stop, name: stream.getVideoTracks()[0].label };
}
