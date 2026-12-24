import { isDistrict } from "@kad/shared";
import { fail, route } from "@/server/http";
import { cityOf } from "@/server/memories";
export const GET = route({ access: "anyone", limit: ["city", 240, 60], async run({ db, params }) { return isDistrict(params.district) ? cityOf(db, params.district) : fail("not_found"); } });
