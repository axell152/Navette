// Stockage Neon (Postgres). Les tables sont créées au premier appel.
import { neon } from "@neondatabase/serverless";
import { nettoyerStructure, STRUCTURE_DEFAUT, clampQte, type Structure } from "./consommables";

type Sql = ReturnType<typeof neon>;
let sqlInstance: Sql | null = null;
let ready: Promise<void> | null = null;

function db(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Variable d'environnement DATABASE_URL absente (connexion Neon).");
  return (sqlInstance ??= neon(url, { fetchOptions: { cache: "no-store" } }));
}

async function init() {
  const sql = db();
  await sql`create table if not exists conso_meta (key text primary key, value jsonb not null)`;
  await sql`create table if not exists conso_quantites (id text primary key, qte integer not null, updated_at timestamptz not null default now())`;
  await sql`alter table conso_quantites add column if not exists unite text`;
}
const pret = () => (ready ??= init().catch((e) => { ready = null; throw e; }));

export async function lireStructure(): Promise<Structure> {
  await pret();
  const rows = (await db()`select value from conso_meta where key = 'structure'`) as { value: Structure }[];
  const v = rows[0]?.value;
  return (v && nettoyerStructure(v) && { ...(nettoyerStructure(v) as Structure), version: Number(v.version) || 0 }) || STRUCTURE_DEFAUT;
}

export async function versionStructure(): Promise<number> {
  await pret();
  const rows = (await db()`select (value->>'version')::bigint as v from conso_meta where key = 'structure'`) as { v: string | null }[];
  return Number(rows[0]?.v ?? 0);
}

export async function ecrireStructure(s: Structure): Promise<Structure> {
  await pret();
  const out = { ...s, version: Date.now() };
  await db()`insert into conso_meta (key, value) values ('structure', ${JSON.stringify(out)}::jsonb)
             on conflict (key) do update set value = excluded.value`;
  return out;
}

export type Lignes = { quantites: Record<string, number>; unites: Record<string, string> };

// Une ligne existe dès qu'une quantité > 0 OU une unité choisie à la main est enregistrée.
export async function lireQuantites(): Promise<Lignes> {
  await pret();
  const rows = (await db()`select id, qte, unite from conso_quantites`) as { id: string; qte: number; unite: string | null }[];
  const quantites: Record<string, number> = {};
  const unites: Record<string, string> = {};
  for (const r of rows) {
    if (r.qte > 0) quantites[r.id] = r.qte;
    if (r.unite) unites[r.id] = r.unite;
  }
  return { quantites, unites };
}

export async function ecrireQuantite(id: string, qte: number, unite: string) {
  await pret();
  const q = clampQte(qte);
  const u = unite.trim().slice(0, 40);
  if (q === 0 && !u) await db()`delete from conso_quantites where id = ${id}`;
  else await db()`insert into conso_quantites (id, qte, unite) values (${id}, ${q}, ${u || null})
                  on conflict (id) do update set qte = excluded.qte, unite = excluded.unite, updated_at = now()`;
}

export async function razQuantites() {
  await pret();
  await db()`delete from conso_quantites`;
}
