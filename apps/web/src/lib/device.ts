import { initialTier, isTier, type Tier } from "@kad/shared";
/** What the browser can do, from cheap checks. Frame times correct the guess later. */
export function detectTier(): { tier: Tier; byHand: boolean } {
  const asked = new URLSearchParams(location.search).get("tier") ?? localStorage.getItem("kad:tier");
  if (isTier(asked)) return { tier: asked, byHand: true };
  let gpu = "", webgl = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    webgl = gl !== null;
    if (gl) { const info = gl.getExtension("WEBGL_debug_renderer_info"); gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ""; gl.getExtension("WEBGL_lose_context")?.loseContext(); }
  } catch { /* No WebGL: the still version is used. */ }
  const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData === true;
  return { tier: initialTier({ webgl, saveData, coarsePointer: matchMedia("(pointer: coarse)").matches, cores: navigator.hardwareConcurrency || 4, gpu }), byHand: false };
}
