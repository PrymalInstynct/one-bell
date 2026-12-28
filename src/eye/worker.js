// Finds the body in a picture. Runs apart from the page, so the timer and the figure never wait for it.
// The library stays at 0.10.35: 1.5.0 reports its use to Google (see docs/camera.md).
import { PoseLandmarker } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url';
import modelAssetPath from './model/pose_landmarker_full.task?url';
import { real } from '../figure/chip.js';

const SLOW = 160; // milliseconds a picture may take on the graphics chip before the processor gets a try
let eye = null, chip = null, slow = 0, looks = 0;
const open = async delegate => {
  eye?.close(); eye = null; slow = looks = 0;
  eye = await PoseLandmarker.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, { baseOptions: { modelAssetPath, delegate }, runningMode: 'VIDEO', numPoses: 1 }); chip = delegate;
};
/** Is there a real graphics chip? One that is only imitated is slower than the processor alone. */
const hasChip = () => { try { return real(new OffscreenCanvas(1, 1).getContext('webgl2')); } catch { return false; } };
const start = () => (hasChip() ? open('GPU').catch(() => open('CPU')) : open('CPU'));
/** One picture in, the points of the first body out: `flat` on the picture, `world` in metres. */
const see = (frame, time) => {
  const from = performance.now(), r = eye.detectForVideo(frame, time), ms = performance.now() - from;
  if (++looks > 3) slow = ms > SLOW ? slow + 1 : 0; // the first ones are always slow
  return { ms, flat: r.landmarks[0]?.map(p => [p.x, p.y, p.z, p.visibility]) ?? null, world: r.worldLandmarks[0]?.map(p => [p.x, p.y, p.z]) ?? null };
};

onmessage = async ({ data: { frame, time } }) => {
  try {
    if (!frame) { await start(); return postMessage({ ready: true, chip }); }
    let out;
    try { out = see(frame, time); } catch (e) { if (chip !== 'GPU') throw e; await open('CPU'); out = see(frame, time); }
    if (chip === 'GPU' && slow >= 4) await open('CPU'); // before the answer, because the answer brings the next picture
    postMessage({ ...out, chip });
  } catch (e) { postMessage({ error: String(e?.message ?? e) }); } finally { frame?.close(); }
};
