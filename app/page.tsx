import { AppShell } from "../components/app-shell";
import { buildBoot } from "../lib/dataset";
import { hasAmapKey } from "../lib/server/runtime";

export const dynamic = "force-dynamic";

export default function Page() {
  return <AppShell boot={buildBoot(hasAmapKey())} />;
}
