import { ConversationDrawer } from "./conversation-drawer";
import { ConversationSidebar } from "./conversation-sidebar";
import { NavLinks } from "./nav-links";

// A Server Component around small client islands.
export function Sidebar() {
  return (
    <div className="relative flex shrink-0 flex-col gap-2 border-b border-line bg-sidebar px-3 py-3 md:w-60 md:gap-6 md:border-r md:border-b-0">
      <p className="pl-9 font-medium md:pl-2">Agent Console</p>
      <NavLinks />
      <ConversationDrawer>
        <ConversationSidebar />
      </ConversationDrawer>
    </div>
  );
}
