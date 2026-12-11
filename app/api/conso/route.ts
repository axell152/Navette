import { NextResponse } from "next/server";
import { lireQuantites, lireStructure, versionStructure } from "@/lib/store";

export const dynamic = "force-dynamic";

// GET /api/conso?sv=<version connue> → quantités + structure (la structure n'est renvoyée que si elle a changé)
export async function GET(req: Request) {
  try {
    const sv = Number(new URL(req.url).searchParams.get("sv"));
    const [{ quantites, unites }, version] = await Promise.all([lireQuantites(), versionStructure()]);
    const structure = Number.isFinite(sv) && sv > 0 && sv === version ? undefined : await lireStructure();
    return NextResponse.json({ quantites, unites, structure }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ erreur: (e as Error).message }, { status: 500 });
  }
}
