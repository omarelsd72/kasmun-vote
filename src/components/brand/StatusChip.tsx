import type { Status } from "@/lib/types";

const LABEL: Record<Status, string> = { online: "online", loading: "loading", rebooting: "rebooting", offline: "offline" };
const SR: Record<Status, string> = {
  online: "voting is open",
  loading: "voting opens soon",
  rebooting: "voting closes soon",
  offline: "voting is closed",
};

export function StatusChip({ status, className = "" }: { status: Status | null; className?: string }) {
  if (!status) return <span className={`chip skeleton ${className}`} style={{ width: 130, height: 34 }} aria-hidden="true" />;
  return (
    <span className={`chip t-label ${className}`} data-status={status} role="status">
      <span className="dot" aria-hidden="true" />
      <span aria-hidden="true">{LABEL[status]}</span>
      <span className="sr-only">{SR[status]}</span>
    </span>
  );
}
