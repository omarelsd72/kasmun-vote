import { z } from "zod";

// Remove control characters and collapse whitespace.
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
const text = (min: number, max: number, label: string) =>
  z
    .string({ error: `${label} is required` })
    .transform(clean)
    .pipe(z.string().min(min, `${label} is too short`).max(max, `${label} is too long`));

export const profileSchema = z.object({
  full_name: text(2, 80, "name"),
  school: text(2, 120, "school"),
  role: z.enum(["delegate", "chair", "executive_board", "other"], { error: "pick a role" }),
});

export const voteSchema = z.object({ committeeId: z.uuid({ error: "pick a committee" }) });

export const committeeSchema = z.object({
  acronym: z
    .string()
    .transform((s) => clean(s).toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9-]{0,7}$/, "1-8 capitals, digits or dashes (short, so it fits phones)")),
  full_name: text(1, 120, "full name"),
  description: z.string().transform(clean).pipe(z.string().max(160, "keep it under 160 characters")),
  icon: z.string().regex(/^[a-z0-9-]{1,32}$/),
  hidden: z.boolean(),
});

export const settingsSchema = z
  .object({
    opens_at: z.iso.datetime({ offset: true }).nullable(),
    closes_at: z.iso.datetime({ offset: true }).nullable(),
    mode: z.enum(["auto", "force_open", "force_closed"]),
    rebooting_hours: z.coerce.number().int().min(0).max(720),
  })
  .refine((s) => !s.opens_at || !s.closes_at || Date.parse(s.opens_at) < Date.parse(s.closes_at), {
    message: "opening must be before closing",
  });

export const flagSchema = z.object({
  voteId: z.uuid(),
  reason: z.string().transform(clean).pipe(z.string().max(200)).optional(),
});

export function firstError(e: z.ZodError) {
  return e.issues[0]?.message ?? "invalid input";
}
