import type { DistrictId } from "@kad/shared";
import { buildCollege } from "./college";
import type { District } from "./district";
import { buildHowrah } from "./howrah";
import { buildKumartuli } from "./kumartuli";
export const BUILDERS: Record<DistrictId, () => District> = { howrah: buildHowrah, "college-street": buildCollege, kumartuli: buildKumartuli };
