import { SpanStatusCode, trace, type Attributes } from "@opentelemetry/api";
const tracer = trace.getTracer("kolkata-after-dark");
export async function traced<T>(name: string, attributes: Attributes, run: () => Promise<T>): Promise<T> {
  return tracer.startActiveSpan(name, { attributes }, async (span) => { try { return await run(); } catch (e) { span.recordException(e as Error); span.setStatus({ code: SpanStatusCode.ERROR }); throw e; } finally { span.end(); } });
}
/** Errors go to the log, and to a webhook when one is set. Only the message and stack are sent, never a memory or an email. */
export function reportError(error: unknown, context: Record<string, string> = {}) {
  const e = error instanceof Error ? error : new Error(String(error)); console.error(JSON.stringify({ level: "error", message: e.message, ...context })); if (process.env.NODE_ENV !== "production") console.error(e);
  const url = process.env.ERROR_WEBHOOK_URL;
  if (url) void fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: e.message, stack: e.stack, ...context }) }).catch(() => {});
}
