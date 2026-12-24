import type { DistrictId } from "@kad/shared";
import { BUILDERS } from "./builders";
/** Shapes and lamp light are worked out here, so the page never stops while a district is made. */
self.onmessage = ({ data }: MessageEvent<DistrictId>) => {
  const d = BUILDERS[data](), buffers = d.parts.flatMap((p) => Object.values(p.geometry).map((a) => a.buffer as ArrayBuffer));
  (self as unknown as Worker).postMessage(d, buffers);
};
