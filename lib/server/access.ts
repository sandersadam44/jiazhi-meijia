import { getIdentity } from "../../cursor/identity";
import { hasAmapKey } from "./runtime";

export async function canSpendAmap(request: Request): Promise<boolean> {
  if (!hasAmapKey()) return false;
  try {
    const identity = await getIdentity(request);
    return identity.verified === true;
  } catch {
    return false;
  }
}
