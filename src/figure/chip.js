/** Does a real graphics chip draw for this WebGL context? Without one the browser imitates it on the processor, which is slow. */
export const real = g => { const info = g.getExtension('WEBGL_debug_renderer_info'); return !/swiftshader|llvmpipe|software|basic render/i.test(g.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : g.RENDERER)); };
