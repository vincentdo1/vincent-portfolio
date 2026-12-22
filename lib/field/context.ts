/**
 * A WebGL2 context for the field, or null where it would be emulated on the
 * CPU. That makes scrolling worse, so those visitors get the still pictures.
 */
export function openContext(
  canvas: HTMLCanvasElement,
): WebGL2RenderingContext | null {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
    failIfMajorPerformanceCaveat: true,
  });
  if (!gl) return null;

  // Chrome sometimes emulates in spite of that flag, so check the name too.
  // It hides the real one behind an extension that Firefox warns about.
  let name = String(gl.getParameter(gl.RENDERER));
  const info =
    name === "WebKit WebGL" && gl.getExtension("WEBGL_debug_renderer_info");
  if (info) name = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  if (!/swiftshader|llvmpipe|software|basic render/i.test(name)) return gl;

  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return null;
}
