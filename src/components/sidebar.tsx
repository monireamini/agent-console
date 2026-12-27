import packageJson from "../../package.json";
import commit from "@/lib/commit.json";
import { AppVersion } from "./app-version";
import { ConversationDrawer } from "./conversation-drawer";
import { ConversationSidebar } from "./conversation-sidebar";
import { NavLinks } from "./nav-links";

// A Server Component around small client islands.
export function Sidebar() {
  return (
    <div className="relative flex shrink-0 flex-col gap-2 border-b border-line bg-sidebar px-3 py-3 md:w-60 md:gap-6 md:border-r md:border-b-0">
      <div className="pl-9 md:pl-2">
        <p className="font-medium">Agent Console</p>
        <AppVersion version={packageJson.version} sha={commit.sha} />
      </div>
      <NavLinks />
      <ConversationDrawer>
        <ConversationSidebar />
      </ConversationDrawer>
    </div>
  );
}
