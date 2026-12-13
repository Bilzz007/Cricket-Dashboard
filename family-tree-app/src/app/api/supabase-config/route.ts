import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Returns public Supabase config when secrets are set.
 * Local browser mode is only allowed off the published host (for this VM / local dev).
 */
export async function GET() {
  const config = getSupabaseConfig();
  if (config) {
    return NextResponse.json({
      mode: "supabase" as const,
      url: config.url,
      anonKey: config.anonKey,
    });
  }

  const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
  if (published) {
    return NextResponse.json(
      { error: "missing_secrets", mode: "supabase" as const },
      { status: 503 }
    );
  }

  return NextResponse.json({ mode: "local" as const });
}
