import "server-only";

export function serverEnv() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const gate = process.env.RESULTS_GATE_SECRET ?? "";
  const adminHash = (process.env.ADMIN_PASSWORD_HASH ?? "").trim();
  return { secret, gate, adminHash };
}
