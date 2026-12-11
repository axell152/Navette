// Stockage Neon (Postgres). Les tables sont créées au premier appel.
import { neon } from "@neondatabase/serverless";
import { nettoyerStructure, STRUCTURE_DEFAUT, clampQte, type Structure } from "./consommables";

type Sql = ReturnType<typeof neon>;
let sqlInstance: Sql | null = null;
let ready: Promise<void> | null = null;

function db(): Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Variable d'environnement DATABASE_URL absente (connexion Neon).");
  return (sqlInstance ??= neon(url));
}

async function init() {
  const sql = db();
  await sql`create table if not exists conso_meta (key text primary key, value jsonb not null)`;
  await sql`create table if not exists conso_quantites (id text primary key, qte integer not null, updated_at timestamptz not null default now())`;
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

export async function lireQuantites(): Promise<Record<string, number>> {
  await pret();
  const rows = (await db()`select id, qte from conso_quantites where qte > 0`) as { id: string; qte: number }[];
  return Object.fromEntries(rows.map((r) => [r.id, r.qte]));
}

export async function ecrireQuantite(id: string, qte: number) {
  await pret();
  const q = clampQte(qte);
  if (q === 0) await db()`delete from conso_quantites where id = ${id}`;
  else await db()`insert into conso_quantites (id, qte) values (${id}, ${q})
                  on conflict (id) do update set qte = excluded.qte, updated_at = now()`;
}

export async function razQuantites() {
  await pret();
  await db()`delete from conso_quantites`;
}
