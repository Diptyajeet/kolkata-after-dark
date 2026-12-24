import { isDistrict, signToken } from "@kad/shared";
import { env } from "@/server/env";
import { fail, route } from "@/server/http";
/** A pass for one district that lasts three minutes. It is only needed to open the connection. */
export const GET = route({ access: "anyone", limit: ["live", 60, 60], async run({ request }) {
  const district = new URL(request.url).searchParams.get("district"); if (!isDistrict(district)) return fail("bad_input");
  return { url: `${env.edgeUrl.replace(/^http/, "ws")}/live/${district}?token=${await signToken(env.internalSecret, "live", { district }, 180)}` };
} });
