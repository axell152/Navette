import { NextResponse } from "next/server";
import { ecrireQuantite, razQuantites } from "@/lib/store";

// IMPORTANT : sans « fetchCache », Next.js 14 met en cache les requêtes POST du driver Neon
// (même requête = même réponse) et l'application relirait d'anciennes données.
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

// PUT { id, qte, unite } : enregistre la quantité (et l'unité choisie, "" = unité par défaut du produit)
export async function PUT(req: Request) {
  try {
    const { id, qte, unite } = (await req.json()) as { id?: unknown; qte?: unknown; unite?: unknown };
    if (typeof id !== "string" || !id || id.length > 60 || typeof qte !== "number" || (unite !== undefined && typeof unite !== "string")) {
      return NextResponse.json({ erreur: "Requête invalide." }, { status: 400 });
    }
    await ecrireQuantite(id, qte, (unite as string | undefined) ?? "");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ erreur: (e as Error).message }, { status: 500 });
  }
}

// DELETE : remise à zéro de toutes les quantités
export async function DELETE() {
  try {
    await razQuantites();
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ erreur: (e as Error).message }, { status: 500 });
  }
}
