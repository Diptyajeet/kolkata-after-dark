import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";
import { NonRetryableError } from "cloudflare:workflows";
import { MAX_ATTEMPTS, STEPS } from "@kad/shared/jobs";
import { callSite, type Env } from "./env";

/** Runs the steps for one memory. The web server does the work, and this keeps count, waits and tries again. */
export class ProcessMemory extends WorkflowEntrypoint<Env, { memoryId: string; run: string }> {
  override async run(event: WorkflowEvent<{ memoryId: string; run: string }>, step: WorkflowStep) {
    const { memoryId } = event.payload;
    for (const name of STEPS) {
      await step.do(name, { retries: { limit: MAX_ATTEMPTS - 1, delay: "2 seconds", backoff: "exponential" }, timeout: "1 minute" }, async () => {
        const r = await callSite(this.env, "/api/internal/step", { memoryId, step: name });
        if (r.status === 410 || r.status === 422) throw new NonRetryableError(`${name}: ${r.status}`);
        if (!r.ok) throw new Error(`${name}: ${r.status}`);
      });
    }
  }
}
