import { NextResponse } from "next/server";
import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";
import { verifyCode } from "@/lib/auth/codes";
import { getSession } from "@/lib/auth/session";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;

const bodySchema = z.object({
  userId: z.string().uuid(),
  code: z.string().regex(/^\d{4}$/),
});

export async function POST(request: Request) {
  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }
  const { userId, code } = parsed.data;

  const { data: user, error: fetchError } = await supabaseServer
    .from("users")
    .select(
      "id, first_name, last_name, store, role, code_hash, active, failed_attempts, locked_until"
    )
    .eq("id", userId)
    .maybeSingle();

  if (fetchError || !user || !user.active) {
    return NextResponse.json({ ok: false, error: "invalid" });
  }

  const now = new Date();

  if (user.locked_until && new Date(user.locked_until) > now) {
    return NextResponse.json({ ok: false, error: "locked" });
  }

  const valid = await verifyCode(code, user.code_hash);

  if (!valid) {
    const failedAttempts = user.failed_attempts + 1;
    const willLock = failedAttempts >= MAX_FAILED_ATTEMPTS;

    await supabaseServer
      .from("users")
      .update({
        failed_attempts: failedAttempts,
        ...(willLock
          ? { locked_until: new Date(now.getTime() + LOCK_DURATION_MS).toISOString() }
          : {}),
      })
      .eq("id", userId);

    return NextResponse.json({ ok: false, error: willLock ? "locked" : "invalid" });
  }

  await supabaseServer
    .from("users")
    .update({
      failed_attempts: 0,
      locked_until: null,
      last_login_at: now.toISOString(),
    })
    .eq("id", userId);

  const session = await getSession();
  session.userId = user.id;
  session.firstName = user.first_name;
  session.lastName = user.last_name;
  session.store = user.store;
  session.role = user.role;
  await session.save();

  await supabaseServer.from("attempt_log").insert({
    user_id: user.id,
    event_type: "login",
  });

  return NextResponse.json({ ok: true, redirectTo: "/dashboard" });
}
