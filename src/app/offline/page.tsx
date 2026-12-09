import { RequireAuth } from "@/features/account/RequireAuth";
import { OfflinePage } from "@/features/offline/OfflinePage";

/** Served by the service worker when a page isn't saved on this device. */
export default function Offline() {
  return (
    <RequireAuth fallback={null}>
      <OfflinePage />
    </RequireAuth>
  );
}
