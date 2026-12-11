// Modèle du formulaire de commande de consommables + valeurs par défaut (reprises du formulaire papier).

export type Produit = {
  id: string;
  designation: string;
  conditionnement: string; // ex. « Carton de 36 rouleaux »
  code: string;
  unite: string; // ex. « Carton », « Rouleaux »
  photo: string; // chemin /consommables/xxx.jpg ou data URL (photo ajoutée depuis le formulaire)
};
export type Section = { id: string; nom: string; produits: Produit[] };
export type Entete = {
  titre: string;
  adresse: string; // lignes séparées par \n
  destinataire: string;
  email: string;
  message: string;
  signataire: string;
};
export type Structure = { version: number; entete: Entete; sections: Section[] };

export const MAX_QTE = 9999;
export const clampQte = (n: number) => (Number.isFinite(n) ? Math.min(MAX_QTE, Math.max(0, Math.round(n))) : 0);

const p = (id: string, designation: string, conditionnement: string, unite: string, photo: string, code = ""): Produit => ({
  id, designation, conditionnement, code, unite, photo: `/consommables/${photo}.jpg`,
});
const CARTON36 = "Carton de 36 rouleaux";

export const STRUCTURE_DEFAUT: Structure = {
  version: 0,
  entete: {
    titre: "FORMULAIRE DE COMMANDE CONSOMMABLE GRAVESON",
    adresse: "213 Rue Jean Deurrieu\nZac du Sagnon\n13690 Graveson",
    destinataire: "Lionnel MERLE",
    email: "lmerle@abcd-international.fr",
    message: "Merci de prévoir cela dans la prochaine navette",
    signataire: "Angélique COURCY",
  },
  sections: [
    { id: "s-ruban", nom: "Ruban Adhésif", produits: [
      p("ruban-abcd", "Ruban Adhésif ABCD", CARTON36, "Carton", "ruban-abcd", "DADHABCD"),
      p("ruban-bleu", "Ruban Adhésif Bleu", CARTON36, "Carton", "ruban-bleu"),
      p("ruban-vert", "Ruban Adhésif vert", CARTON36, "Carton", "ruban-vert"),
      p("ruban-noir", "Ruban Adhésif Noir", CARTON36, "Carton", "ruban-noir"),
      p("ruban-rouge", "Ruban Adhésif Rouge", CARTON36, "Carton", "ruban-rouge"),
      p("ruban-orange", "Ruban Adhésif Orange", CARTON36, "Carton", "ruban-orange"),
      p("ruban-jaune", "Ruban Adhésif Jaune", CARTON36, "Carton", "ruban-jaune"),
      p("ruban-havane", "Ruban Adhésif Havane", CARTON36, "Carton", "ruban-havane"),
      p("ruban-crepe", "Ruban de masquage 50 mm x 50 ml", "Rouleau", "Rouleaux", "ruban-crepe", "CREPE"),
      p("ruban-fragile", "Ruban Adhésif FRAGILE", "Emballage par rouleau", "Rouleaux", "ruban-fragile"),
    ] },
    { id: "s-pe", nom: "Ruban Polyéthylène Adhésif", produits: [
      p("film-pe-300", "Film Polyéthylène Adhésif de 300 mm", "Carton de 6 rouleaux", "Carton", "film-pe-300"),
    ] },
    { id: "s-mousse", nom: "Ruban Adhésif mousse", produits: [
      p("mousse-205", "Ruban Adhésif Mousse de 205 mm", "de protection carton de 24 rouleaux", "Rouleaux", "mousse-205", "REMBMOU"),
      p("mousse-310", "Ruban Adhésif Mousse de 310 mm", "de protection carton de 12 rouleaux", "Rouleaux", "mousse-310"),
    ] },
    { id: "s-etirable", nom: "Ruban Film Étirable", produits: [
      p("etirable-125", "Film étirable transparent de 125 mm", "Carton de 42 rouleaux", "Carton", "etirable-125", "RFILMALHI"),
      p("etirable-450", "Film étirable transparent de 450 mm", "Carton de 6 rouleaux", "Carton", "etirable-450", "RFILMETG"),
    ] },
    { id: "s-cadre", nom: "Accessoires pour porte cadre alu", produits: [
      p("tube-isolant", "Tube isolant noir diamètre 40 de 1,00 ml", "Pour tringle dans porte cadre alu", "tubes", "tube-isolant"),
      p("coin-plastique", "Coin plastique noir de 40 mm", "Carton de 600 pièces", "Carton", "coin-plastique"),
    ] },
    { id: "s-biplane", nom: "Accessoires pour emballage porte biplane", produits: [
      p("profile-u", "Profilé U mousse 60/85 Bleu de 2,00 ml", "Carton de 112 pièces", "profilés", "profile-u", "PUMOU6080-2"),
      p("angle-u", "Angle U en mousse 60/85 Bleu", "Carton de 50 pièces", "Carton", "angle-u", "ANGMOU6085"),
    ] },
    { id: "s-feuillard", nom: "Accessoires pour feuillard plastique", produits: [
      p("feuillard-vert", "Rouleau de Feuillard plastique vert", "Rouleaux de 50 ml", "Rouleau", "feuillard-vert"),
      p("agrafes", "Carton d'Agrafe acier 16 mm pour feuillard", "Carton de 1000 pièces", "Carton", "agrafes"),
    ] },
    { id: "s-carton", nom: "Boite & Carton", produits: [
      p("carton-300", "Carton dimension 300 x 300 x 300", "Paquet de 20 cartons", "Cartons", "carton-300"),
      p("carton-400", "Carton dimension 400 x 400 x 400", "Paquet de 20 cartons", "Cartons", "carton-400"),
      p("boite-155", "Boite carton dimension 155 x 76 x 35", "Pour quincaillerie d'huisserie colis de 100", "Boites", "boite-155", "BOACH1"),
      p("boite-215", "Boite carton dimension 215 x 155 x 55", "Pour quincaillerie de porte cadre alu", "Boites", "boite-215"),
      p("corniere", "Cornière carton de 45x45 de 6,00 ml", "pour emballage panneaux et portes", "Cornières", "corniere", "CORNIERE"),
      p("palette-carton-petit", "Palette de carton pour emballage des profils laquée (Petit modèle) de 730 mm de large", "", "Palette", "palette-carton-petit"),
      p("palette-carton-grand", "Palette de carton pour emballage des profils laquée (Grand modèle) de 1040 mm de large", "", "Palette", "palette-carton-grand"),
    ] },
    { id: "s-sachet", nom: "Sachet transparent", produits: [
      p("sachet-100", "Sachet transparent fermeture à zip de 100 x 50 mm", "Carton de 50 sachets", "Sachets", "sachet-100"),
      p("sachet-200", "Sachet transparent fermeture à zip de 200 x 120 mm", "Carton de 50 sachets", "Sachets", "sachet-200"),
      p("sachet-420", "Sachet transparent fermeture à zip de 420 x 300 mm", "Carton de 50 sachets", "Sachets", "sachet-420"),
    ] },
    { id: "s-huile", nom: "Huile de coupe", produits: [
      p("huile", "Huile de coupe non soluble GREEN OIL", "Bidon de 5 litres", "Bidon", "huile"),
    ] },
    { id: "s-palette", nom: "Palette", produits: [
      p("palette-2600", "Palette Bois 2600 x 600", "de nos fournisseurs", "Palettes", "palette-2600"),
      p("palette-3000", "Palette Bois 3000 x 1200", "", "Palettes", "palette-3000"),
    ] },
    { id: "s-chevalet", nom: "Chevalet", produits: [
      p("chevalet-petit", "Chevalet bois (petit)", "", "Chevalet", "chevalet-petit"),
      p("planche-petit", "Planche agglomérée 430 x 1200 x 16", "pour petit chevalet", "Planches", "planche-petit"),
      p("chevalet-grand", "Chevalet bois (grand)", "", "Chevalet", "chevalet-grand"),
      p("planche-grand", "Planche agglomérée", "pour grand chevalet", "Planches", "planche-grand"),
    ] },
  ],
};

// ---- Validation d'une structure reçue du navigateur ----
const txt = (v: unknown, max: number): string => (typeof v === "string" ? v.slice(0, max) : "");
const photoOk = (s: string) =>
  s === "" || /^\/consommables\/[\w.-]+$/.test(s) || (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= 300_000);

export function nettoyerStructure(raw: unknown): Structure | null {
  const o = raw as Partial<Structure> | null;
  if (!o || typeof o !== "object" || !Array.isArray(o.sections) || o.sections.length > 60) return null;
  const e = (o.entete ?? {}) as Partial<Entete>;
  const ids = new Set<string>();
  const sections: Section[] = [];
  for (const s of o.sections) {
    if (!s || typeof s !== "object" || !Array.isArray((s as Section).produits) || (s as Section).produits.length > 200) return null;
    const produits: Produit[] = [];
    for (const pr of (s as Section).produits) {
      const id = txt(pr?.id, 60);
      const photo = txt(pr?.photo, 300_000);
      if (!id || ids.has(id) || !photoOk(photo)) return null;
      ids.add(id);
      produits.push({
        id, photo,
        designation: txt(pr.designation, 200), conditionnement: txt(pr.conditionnement, 200),
        code: txt(pr.code, 60), unite: txt(pr.unite, 40),
      });
    }
    const sid = txt((s as Section).id, 60);
    if (!sid) return null;
    sections.push({ id: sid, nom: txt((s as Section).nom, 120), produits });
  }
  return {
    version: 0,
    entete: {
      titre: txt(e.titre, 200), adresse: txt(e.adresse, 400), destinataire: txt(e.destinataire, 120),
      email: txt(e.email, 120), message: txt(e.message, 300), signataire: txt(e.signataire, 120),
    },
    sections,
  };
}
