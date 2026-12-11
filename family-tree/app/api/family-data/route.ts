import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";

/**
 * Serves family tree JSON.
 *
 * PRIVATE_FAMILY_DATA_PATH — absolute path to private chart data (not in git).
 * Falls back to the scrubbed demo file under data/.
 */
export async function GET() {
  const privatePath = process.env.PRIVATE_FAMILY_DATA_PATH;
  const fallback = path.join(process.cwd(), "data", "family_tree_data.json");
  const filePath = privatePath || fallback;

  try {
    const raw = await readFile(filePath, "utf-8");
    const data = JSON.parse(raw);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store",
        "X-Family-Data-Source": privatePath ? "private" : "demo",
      },
    });
  } catch (error) {
    console.error("Failed to load family data from", filePath, error);
    return NextResponse.json(
      { error: "Family data unavailable" },
      { status: 500 }
    );
  }
}
