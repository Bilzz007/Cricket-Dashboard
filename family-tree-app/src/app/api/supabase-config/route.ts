import { NextResponse } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

/** Returns public Supabase config when secrets are set; otherwise local mode. */
export async function GET() {
  const config = getSupabaseConfig();
  if (!config) {
    return NextResponse.json({ mode: "local" as const });
  }
  return NextResponse.json({
    mode: "supabase" as const,
    url: config.url,
    anonKey: config.anonKey,
  });
}
