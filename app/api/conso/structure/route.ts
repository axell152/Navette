import { NextResponse } from "next/server";
import { nettoyerStructure } from "@/lib/consommables";
import { ecrireStructure } from "@/lib/store";

// IMPORTANT : sans « fetchCache », Next.js 14 met en cache les requêtes POST du driver Neon
// (même requête = même réponse) et l'application relirait d'anciennes données.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

export async function PUT(req: Request) {
  try {
    const s = nettoyerStructure(await req.json());
    if (!s) return NextResponse.json({ erreur: "Formulaire invalide." }, { status: 400 });
    return NextResponse.json({ structure: await ecrireStructure(s) });
  } catch (e) {
    return NextResponse.json({ erreur: (e as Error).message }, { status: 500 });
  }
}
