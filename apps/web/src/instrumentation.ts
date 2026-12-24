import type { Instrumentation } from "next";
/** In production the Worker's timer calls /api/internal/outbox. A local Worker has no timer, so the web server does it. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.KAD_LOCAL !== "1") return;
  const { settle } = await import("./server/services");
  const store = globalThis as typeof globalThis & { __kadTimer?: ReturnType<typeof setInterval> };
  if (store.__kadTimer) clearInterval(store.__kadTimer);
  let running = false;
  store.__kadTimer = setInterval(() => { if (running) return; running = true; void settle().catch(() => {}).finally(() => { running = false; }); }, 5000);
  store.__kadTimer.unref();
}
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("./server/watch"); reportError(error, { path: request.path.split("?")[0]!, route: context.routePath });
};
