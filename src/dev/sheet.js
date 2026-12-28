// Contact sheets of the figure: /sheet.html?ids=swing,clean&angles=60,90  or  ?poses=STAND,HINGE
// `moments=12` shows the movement at even steps in time instead of its frames.
import { Stage } from '../figure/stage.js';
import * as POSES from '../figure/poses.js';
import { duration, mirror, pose, solve } from '../figure/solve.js';


const q = new URLSearchParams(location.search), size = Number(q.get('size') ?? 260), angles = (q.get('angles') ?? '65,90').split(',').map(Number);
const stage = new Stage(undefined, { keep: true });
stage.size(size, size, 1);
const out = document.querySelector('#sheet');
const cell = (joints, angle, text, options) => {
  stage.view(angle, options); stage.draw(joints);
  const fig = document.createElement('figure'), c = document.createElement('canvas'), label = document.createElement('figcaption');
  c.width = c.height = size; c.getContext('2d').drawImage(stage.renderer.domElement, 0, 0); label.textContent = text + (joints.miss > 0.02 ? ` MISS ${(joints.miss * 100).toFixed(0)} cm` : '');
  fig.append(c, label); out.append(fig);
};
if (q.get('all')) stage.figure.paint(m => ({ quads: '#e0301e', hamstrings: '#1f6fd6', glutes: '#f5a800', calves: '#25a05a', adductors: '#8b46c9', lowerback: '#d63384', abs: '#e0301e', obliques: '#25a05a', lats: '#1f6fd6', upperback: '#f5a800', chest: '#8b46c9', shoulders: '#d63384', biceps: '#25a05a', triceps: '#e0301e', forearms: '#1f6fd6', hipflexors: '#555' })[m]);
if (q.get('poses')) for (const name of q.get('poses').split(',')) for (const a of angles) cell(solve(POSES[name]), a, `${name} ${a}°`, { box: [0, 1.75, 0.75], centre: POSES[name].hips[0] * 0.8 });
if (q.get('ids')) {
  const { MOVES } = await import('../data/moves.js');
  for (const id of q.get('ids').split(',')) {
    const m = MOVES[id];
    stage.figure.paint(q.get('paint') === '0' ? {} : m.muscles);
    const moments = Number(q.get('moments') ?? 0), frames = q.get('left') ? m.frames.map(f => ({ ...f, pose: mirror(f.pose) })) : m.frames, total = duration(frames);
    for (const a of moments ? angles : []) for (let i = 0; i < moments; i++) cell(pose(frames, total * i / moments), a, `${id} ${(total * i / moments).toFixed(1)} s`, m.view);
    if (!moments) m.frames.forEach((f, i) => { for (const a of angles) cell(solve(q.get('left') ? mirror(f.pose) : f.pose), a, `${id} ${i + 1} ${f.title ?? ''}`, m.view); });
  }
}
document.body.dataset.ready = '1';
