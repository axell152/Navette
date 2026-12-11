import { NextResponse } from "next/server";
import { nettoyerStructure } from "@/lib/consommables";
import { ecrireStructure } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function PUT(req: Request) {
  try {
    const s = nettoyerStructure(await req.json());
    if (!s) return NextResponse.json({ erreur: "Formulaire invalide." }, { status: 400 });
    return NextResponse.json({ structure: await ecrireStructure(s) });
  } catch (e) {
    return NextResponse.json({ erreur: (e as Error).message }, { status: 500 });
  }
}
