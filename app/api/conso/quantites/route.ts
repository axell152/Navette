import { NextResponse } from "next/server";
import { ecrireQuantite, razQuantites } from "@/lib/store";

export const dynamic = "force-dynamic";

// PUT { id, qte } : enregistre la quantité d'un produit
export async function PUT(req: Request) {
  try {
    const { id, qte } = (await req.json()) as { id?: unknown; qte?: unknown };
    if (typeof id !== "string" || !id || id.length > 60 || typeof qte !== "number") {
      return NextResponse.json({ erreur: "Requête invalide." }, { status: 400 });
    }
    await ecrireQuantite(id, qte);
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
