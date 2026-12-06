export type Role = "delegate" | "chair" | "executive_board" | "other";
export const ROLES: { value: Role; label: string }[] = [
  { value: "delegate", label: "delegate" },
  { value: "chair", label: "chair" },
  { value: "executive_board", label: "executive board" },
  { value: "other", label: "other" },
];

export type Committee = {
  id: string;
  acronym: string;
  full_name: string;
  description: string;
  icon: string;
  position: number;
  hidden?: boolean;
};

export type VotingMode = "auto" | "force_open" | "force_closed";
export type Settings = {
  opens_at: string | null;
  closes_at: string | null;
  mode: VotingMode;
  rebooting_hours: number;
};

export type Status = "online" | "loading" | "rebooting" | "offline";

export type ResultRow = { id: string; acronym: string; full_name: string; icon: string; votes: number };
export type Results = { rows: ResultRow[]; total: number; updatedAt: string; status: Status };

export type Profile = { full_name: string; school: string; role: Role; email: string | null };
export type Me = {
  signedIn: boolean;
  email?: string;
  profile: Profile | null;
  vote: { committee_id: string; updated_at: string } | null;
  settings: Settings;
};
