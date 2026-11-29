import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { serverSupabase } from "@/lib/supabase/server";

// Handles every emailed auth link:
// - ?token_hash=...&type=invite|magiclink|recovery|email  (works from any browser/device)
// - ?code=...                                              (PKCE; same browser that requested it)
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/boards";

  const supabase = await serverSupabase();
  let error: string | null = null;

  if (tokenHash && type) {
    const res = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    error = res.error?.message ?? null;
  } else if (code) {
    const res = await supabase.auth.exchangeCodeForSession(code);
    error = res.error?.message ?? null;
  } else {
    error = "This sign-in link is incomplete.";
  }

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error)}`);
  }
  // New users (invites) land on Settings so they can set a password.
  const dest = type === "invite" || type === "recovery" ? "/settings" : next;
  return NextResponse.redirect(`${origin}${dest}`);
}
