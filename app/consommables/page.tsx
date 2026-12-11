"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { clampQte, type Entete, type Produit, type Section, type Structure } from "@/lib/consommables";
import "./consommables.css";

type Reseau = "chargement" | "ok" | "enreg" | "erreur";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const uid = () => "x" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const deplacer = <T,>(arr: T[], i: number, dir: -1 | 1): T[] => {
  const j = i + dir;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
};
const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dateFr = (iso: string) => iso.split("-").reverse().join("/");

async function redimensionner(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error("Image illisible"));
      i.src = url;
    });
    const k = Math.min(1, 320 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function Photo({ src, alt }: { src: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="photo" src={src} alt={alt} loading="lazy" decoding="async" /> : <span className="photo vide" aria-hidden>–</span>;
}

const UNITES_BASE = ["Carton", "Rouleau", "Palette", "Paquet", "Boîte", "Pièce"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Ligne = { q: number; u: string }; // u = "" → unité par défaut du produit
const URL_QTE = "/api/conso/quantites";
const JSON_H = { "Content-Type": "application/json" };

function Stepper(props: { valeur: number; unite: string; unites: string[]; nom: string; onQte: (n: number) => void; onUnite: (u: string) => void }) {
  const { valeur, unite, unites, nom, onQte, onUnite } = props;
  const options = unites.some((u) => u.toLowerCase() === unite.toLowerCase()) ? unites : [...unites, unite];
  return (
    <div className="pas">
      <button type="button" className="pm" aria-label={`Retirer un : ${nom}`} onClick={() => onQte(valeur - 1)} disabled={valeur <= 0}>−</button>
      <input
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={`Quantité : ${nom}`}
        value={valeur}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onQte(Number(e.target.value.replace(/\D/g, "")) || 0)}
      />
      <button type="button" className="pm" aria-label={`Ajouter un : ${nom}`} onClick={() => onQte(valeur + 1)}>+</button>
      <select className="unite" aria-label={`Unité : ${nom}`} value={options.find((u) => u.toLowerCase() === unite.toLowerCase()) ?? unite} onChange={(e) => onUnite(e.target.value)}>
        {options.map((u) => <option key={u} value={u}>{u}</option>)}
      </select>
    </div>
  );
}

export default function Page() {
  const [structure, setStructure] = useState<Structure | null>(null);
  const [lignes, setLignes] = useState<Record<string, Ligne>>({});
  const [reseau, setReseau] = useState<Reseau>("chargement");
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [seulementDemandes, setSeulementDemandes] = useState(false);
  const [imprimerTout, setImprimerTout] = useState(false);
  const [date, setDate] = useState("");
  const [draft, setDraft] = useState<Structure | null>(null);
  const [enregistrement, setEnregistrement] = useState(false);
  const [preparation, setPreparation] = useState(false);

  const versionRef = useRef(0);
  const editRef = useRef(false);
  const lignesRef = useRef<Record<string, Ligne>>({}); // dernier état local (évite les valeurs périmées)
  const pending = useRef(new Map<string, Ligne>()); // modifications pas encore confirmées par le serveur
  const inflight = useRef(new Set<string>()); // un seul envoi à la fois par produit (ordre garanti)
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const seq = useRef(0); // +1 à chaque modification locale / fin d'envoi : détecte les lectures périmées
  editRef.current = draft !== null;

  const majLignes = (next: Record<string, Ligne>) => { lignesRef.current = next; setLignes(next); };

  useEffect(() => {
    setDate(aujourdhui());
    try { setImprimerTout(localStorage.getItem("conso.imprimerTout") === "1"); } catch { /* stockage indisponible */ }
  }, []);

  // Lecture serveur. Une réponse n'est appliquée que si rien n'a bougé localement depuis le début de la requête
  // (sinon elle peut contenir d'anciennes valeurs et « remettre à zéro » ce qui vient d'être saisi).
  async function charger() {
    const s0 = seq.current;
    try {
      const r = await fetch(`/api/conso?sv=${versionRef.current}`, { cache: "no-store" });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erreur ?? `Erreur ${r.status}`);
      if (d.structure && !editRef.current) {
        setStructure(d.structure);
        versionRef.current = d.structure.version;
      }
      if (seq.current === s0 && pending.current.size === 0 && inflight.current.size === 0) {
        const next: Record<string, Ligne> = {};
        for (const id of new Set([...Object.keys(d.quantites ?? {}), ...Object.keys(d.unites ?? {})])) {
          next[id] = { q: d.quantites?.[id] ?? 0, u: d.unites?.[id] ?? "" };
        }
        majLignes(next);
      }
      if (pending.current.size === 0) { setErreur(""); setReseau("ok"); }
    } catch (e) {
      setErreur(`Connexion au serveur impossible : ${(e as Error).message}`);
      setReseau("erreur");
    }
  }

  // Envoi d'un produit : un seul à la fois ; si ça a bougé pendant l'envoi, on renvoie la dernière valeur.
  async function pousser(id: string): Promise<void> {
    if (inflight.current.has(id)) return;
    const v = pending.current.get(id);
    if (!v) return;
    inflight.current.add(id);
    let retenter = false;
    try {
      const r = await fetch(URL_QTE, { method: "PUT", headers: JSON_H, body: JSON.stringify({ id, qte: v.q, unite: v.u }) });
      if (!r.ok) {
        let msg = `Erreur ${r.status}`;
        try { msg = (await r.json()).erreur ?? msg; } catch { /* corps vide */ }
        if (r.status >= 400 && r.status < 500) pending.current.delete(id); // requête refusée : inutile de réessayer
        throw new Error(msg);
      }
      if (pending.current.get(id) === v) pending.current.delete(id);
      if (pending.current.size === 0) setErreur("");
    } catch (e) {
      setErreur(`Quantités NON enregistrées sur le serveur : ${(e as Error).message}`);
      setReseau("erreur");
      retenter = pending.current.has(id);
    } finally {
      inflight.current.delete(id);
      seq.current++;
    }
    if (retenter) {
      clearTimeout(timers.current.get(id));
      timers.current.set(id, setTimeout(() => pousser(id), 3000));
    } else if (pending.current.has(id)) {
      return pousser(id); // modifié pendant l'envoi
    } else {
      setReseau(pending.current.size ? "enreg" : "ok");
    }
  }

  // Attend que tout soit enregistré (utilisé avant d'imprimer).
  async function synchroniser(): Promise<boolean> {
    for (let i = 0; i < 30; i++) {
      if (pending.current.size === 0 && inflight.current.size === 0) return true;
      pending.current.forEach((_, id) => { clearTimeout(timers.current.get(id)); pousser(id); });
      await sleep(150);
    }
    return pending.current.size === 0 && inflight.current.size === 0;
  }

  // Dernière chance quand la page se ferme / passe en arrière-plan (téléphone verrouillé, changement d'appli).
  function envoyerEnUrgence() {
    pending.current.forEach((v, id) => {
      fetch(URL_QTE, { method: "PUT", headers: JSON_H, body: JSON.stringify({ id, qte: v.q, unite: v.u }), keepalive: true }).catch(() => {});
    });
  }

  useEffect(() => {
    charger();
    const iv = setInterval(() => { if (!document.hidden) charger(); }, 4000);
    const vis = () => { if (document.hidden) envoyerEnUrgence(); else charger(); };
    const quitter = (e: BeforeUnloadEvent) => { if (pending.current.size) { envoyerEnUrgence(); e.preventDefault(); e.returnValue = ""; } };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", envoyerEnUrgence);
    window.addEventListener("beforeunload", quitter);
    return () => {
      clearInterval(iv);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", envoyerEnUrgence);
      window.removeEventListener("beforeunload", quitter);
    };
  }, []);

  function modifier(p: Produit, patch: Partial<Ligne>) {
    const cur = lignesRef.current[p.id] ?? { q: 0, u: "" };
    const nv: Ligne = { q: clampQte(patch.q ?? cur.q), u: patch.u ?? cur.u };
    if (nv.u.toLowerCase() === p.unite.toLowerCase()) nv.u = ""; // = unité par défaut
    const next = { ...lignesRef.current };
    if (nv.q === 0 && !nv.u) delete next[p.id]; else next[p.id] = nv;
    seq.current++;
    majLignes(next);
    pending.current.set(p.id, nv);
    setReseau("enreg");
    clearTimeout(timers.current.get(p.id));
    timers.current.set(p.id, setTimeout(() => pousser(p.id), 200));
  }

  async function remiseAZero() {
    if (!window.confirm("Remettre TOUTES les quantités à zéro ? (à faire une fois la commande envoyée)")) return;
    timers.current.forEach(clearTimeout);
    pending.current.clear();
    seq.current++;
    majLignes({});
    try {
      const r = await fetch(URL_QTE, { method: "DELETE" });
      if (!r.ok) throw new Error(`Erreur ${r.status}`);
      seq.current++;
      setReseau("ok");
      setErreur("");
    } catch (e) {
      setReseau("erreur");
      setErreur(`Remise à zéro non enregistrée : ${(e as Error).message}`);
    }
  }

  const qteDe = (id: string) => lignes[id]?.q ?? 0;
  const uniteDe = (p: Produit) => lignes[p.id]?.u || p.unite;

  const sections = (draft ?? structure)?.sections ?? [];
  const unitesDispo = useMemo(() => {
    const vus = new Map<string, string>();
    for (const u of [...UNITES_BASE, ...(structure?.sections ?? []).flatMap((s) => s.produits.map((p) => p.unite)), ...Object.values(lignes).map((l) => l.u)]) {
      if (u && !vus.has(u.toLowerCase())) vus.set(u.toLowerCase(), u);
    }
    return Array.from(vus.values()).sort((a, b) => a.localeCompare(b, "fr"));
  }, [structure, lignes]);

  const nbDemandes = useMemo(
    () => (structure?.sections ?? []).reduce((n, s) => n + s.produits.filter((p) => (lignes[p.id]?.q ?? 0) > 0).length, 0),
    [structure, lignes],
  );

  const visibles = useMemo(() => {
    const t = norm(recherche.trim());
    return (structure?.sections ?? [])
      .map((s) => ({
        ...s,
        produits: s.produits.filter(
          (p) => (!seulementDemandes || (lignes[p.id]?.q ?? 0) > 0) && (!t || norm(`${p.designation} ${p.code} ${p.conditionnement} ${s.nom}`).includes(t)),
        ),
      }))
      .filter((s) => s.produits.length > 0);
  }, [structure, recherche, seulementDemandes, lignes]);

  const aImprimer = useMemo(
    () =>
      (structure?.sections ?? [])
        .map((s) => ({ ...s, produits: s.produits.filter((p) => imprimerTout || (lignes[p.id]?.q ?? 0) > 0) }))
        .filter((s) => s.produits.length > 0),
    [structure, lignes, imprimerTout],
  );

  // Impression : on enregistre tout, on relit le serveur (ce qui vient du téléphone), on attend les images, puis on imprime.
  async function imprimer() {
    setPreparation(true);
    try {
      const ok = await synchroniser();
      if (ok) await charger();
      else if (!window.confirm("Attention : certaines quantités ne sont pas encore enregistrées sur le serveur (connexion). Imprimer quand même ce qui est affiché ici ?")) return;
      await new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 80)));
      const images = Array.from(document.querySelectorAll<HTMLImageElement>(".feuille img")).filter((i) => !i.complete);
      await Promise.race([Promise.all(images.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))), sleep(3000)]);
    } finally {
      setPreparation(false);
    }
    window.print();
  }

  // ---------- Modification du formulaire ----------
  const maj = (fn: (d: Structure) => Structure) => setDraft((d) => (d ? fn(d) : d));
  const majSection = (sid: string, fn: (s: Section) => Section) => maj((d) => ({ ...d, sections: d.sections.map((s) => (s.id === sid ? fn(s) : s)) }));
  const majProduit = (sid: string, pid: string, patch: Partial<Produit>) =>
    majSection(sid, (s) => ({ ...s, produits: s.produits.map((p) => (p.id === pid ? { ...p, ...patch } : p)) }));
  const majEntete = (patch: Partial<Entete>) => maj((d) => ({ ...d, entete: { ...d.entete, ...patch } }));

  function commencerEdition() {
    if (structure) setDraft(JSON.parse(JSON.stringify(structure)));
  }
  function annulerEdition() {
    if (draft && JSON.stringify(draft) !== JSON.stringify(structure) && !window.confirm("Abandonner les modifications du formulaire ?")) return;
    setDraft(null);
    setErreur("");
  }
  async function enregistrerEdition() {
    if (!draft) return;
    if (draft.sections.some((s) => !s.nom.trim())) return setErreur("Une section n'a pas de nom.");
    if (draft.sections.some((s) => s.produits.some((p) => !p.designation.trim()))) return setErreur("Un produit n'a pas de désignation.");
    setEnregistrement(true);
    try {
      const r = await fetch("/api/conso/structure", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(draft) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.erreur ?? `Erreur ${r.status}`);
      setStructure(d.structure);
      versionRef.current = d.structure.version;
      setDraft(null);
      setErreur("");
    } catch (e) {
      setErreur(`Enregistrement impossible : ${(e as Error).message}`);
    } finally {
      setEnregistrement(false);
    }
  }
  async function choisirPhoto(sid: string, pid: string, f?: File) {
    if (!f) return;
    try {
      majProduit(sid, pid, { photo: await redimensionner(f) });
    } catch (e) {
      setErreur((e as Error).message);
    }
  }
  function supprimerProduit(sid: string, p: Produit) {
    if (window.confirm(`Supprimer « ${p.designation || "ce produit"} » du formulaire ?`)) majSection(sid, (s) => ({ ...s, produits: s.produits.filter((x) => x.id !== p.id) }));
  }
  function supprimerSection(s: Section) {
    if (window.confirm(`Supprimer la section « ${s.nom || "sans nom"} » et ses ${s.produits.length} produit(s) ?`))
      maj((d) => ({ ...d, sections: d.sections.filter((x) => x.id !== s.id) }));
  }

  const etat = { chargement: ["", "Chargement…"], ok: ["ok", "Synchronisé"], enreg: ["enreg", "Enregistrement…"], erreur: ["erreur", "Connexion perdue – nouvelle tentative"] }[reseau];
  const enteteImpr = structure?.entete;

  return (
    <main className="conso">
      <div className="ecran">
        <h1>Formulaire Consommables</h1>
        <p className="sub">Saisis les quantités à commander (téléphone ou ordinateur) : tout est enregistré automatiquement et visible partout. Puis imprime en PDF pour l'envoyer par mail.</p>

        {draft ? (
          <div className="c-actions edition">
            <strong className="mode">Mode modification du formulaire</strong>
            <button className="btn" onClick={enregistrerEdition} disabled={enregistrement}>{enregistrement ? "Enregistrement…" : "Enregistrer le formulaire"}</button>
            <button className="btn btn-sec" onClick={annulerEdition} disabled={enregistrement}>Annuler</button>
          </div>
        ) : (
          <div className="c-actions">
            <button className="btn" onClick={imprimer} disabled={!structure || preparation}>{preparation ? "Préparation…" : "Imprimer / PDF"}</button>
            <button className="btn btn-sec" onClick={commencerEdition} disabled={!structure}>Modifier le formulaire</button>
            <button className="btn btn-sec btn-danger" onClick={remiseAZero} disabled={!structure || Object.keys(lignes).length === 0}>Remise à zéro</button>
          </div>
        )}

        {!draft && (
          <label className="option">
            <input type="checkbox" checked={imprimerTout} onChange={(e) => { setImprimerTout(e.target.checked); try { localStorage.setItem("conso.imprimerTout", e.target.checked ? "1" : "0"); } catch { /* ignore */ } }} />
            Imprimer tout le formulaire (sinon uniquement les produits demandés)
          </label>
        )}

        {erreur && <div className="warn err" role="alert">{erreur}</div>}

        {!structure && reseau !== "erreur" && <p className="sub">Chargement du formulaire…</p>}

        {structure && !draft && (
          <>
            <div className="c-barre">
              <input type="search" placeholder="Rechercher…" value={recherche} onChange={(e) => setRecherche(e.target.value)} aria-label="Rechercher" />
              <button type="button" className={`chip${seulementDemandes ? " on" : ""}`} onClick={() => setSeulementDemandes((v) => !v)}>Demandés ({nbDemandes})</button>
              <span className={`etat ${etat[0]}`} role="status">{etat[1]}</span>
            </div>

            {visibles.length === 0 && <p className="sub">Aucun produit à afficher.</p>}
            {visibles.map((s) => (
              <section className="c-section" key={s.id}>
                <h2>{s.nom}</h2>
                <ul className="c-liste">
                  {s.produits.map((p) => {
                    const v = qteDe(p.id);
                    return (
                      <li key={p.id} className={`ligne${v > 0 ? " on" : ""}`}>
                        <Photo src={p.photo} alt={p.designation} />
                        <div className="infos">
                          <strong>{p.designation}</strong>
                          {p.conditionnement && <span>{p.conditionnement}</span>}
                          {p.code && <em>{p.code}</em>}
                        </div>
                        <Stepper valeur={v} unite={uniteDe(p)} unites={unitesDispo} nom={p.designation} onQte={(n) => modifier(p, { q: n })} onUnite={(u) => modifier(p, { u })} />
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        )}

        {draft && (
          <div className="c-edition">
            <details className="entete-edit">
              <summary>En-tête du formulaire (titre, destinataire, signature…)</summary>
              <div className="champs">
                <label>Titre<input value={draft.entete.titre} onChange={(e) => majEntete({ titre: e.target.value })} /></label>
                <label>Adresse (une ligne par ligne)<textarea rows={3} value={draft.entete.adresse} onChange={(e) => majEntete({ adresse: e.target.value })} /></label>
                <label>À l'attention de<input value={draft.entete.destinataire} onChange={(e) => majEntete({ destinataire: e.target.value })} /></label>
                <label>E-mail<input value={draft.entete.email} onChange={(e) => majEntete({ email: e.target.value })} /></label>
                <label>Message en bas de page<input value={draft.entete.message} onChange={(e) => majEntete({ message: e.target.value })} /></label>
                <label>Signataire<input value={draft.entete.signataire} onChange={(e) => majEntete({ signataire: e.target.value })} /></label>
              </div>
            </details>

            {sections.map((s, si) => (
              <section className="c-section edit" key={s.id}>
                <div className="sec-tete">
                  <input aria-label="Nom de la section" value={s.nom} placeholder="Nom de la section" onChange={(e) => majSection(s.id, (x) => ({ ...x, nom: e.target.value }))} />
                  <div className="outils">
                    <button type="button" className="btn-sec petit" aria-label="Monter la section" disabled={si === 0} onClick={() => maj((d) => ({ ...d, sections: deplacer(d.sections, si, -1) }))}>↑</button>
                    <button type="button" className="btn-sec petit" aria-label="Descendre la section" disabled={si === sections.length - 1} onClick={() => maj((d) => ({ ...d, sections: deplacer(d.sections, si, 1) }))}>↓</button>
                    <button type="button" className="btn-sec petit btn-danger" onClick={() => supprimerSection(s)}>Supprimer</button>
                  </div>
                </div>
                {s.produits.map((p, pi) => (
                  <div className="edit-prod" key={p.id}>
                    <div className="edit-photo">
                      <Photo src={p.photo} alt="" />
                      <label className="btn-sec petit">
                        {p.photo ? "Changer" : "Ajouter"} la photo
                        <input type="file" accept="image/*" hidden onChange={(e) => { choisirPhoto(s.id, p.id, e.target.files?.[0]); e.target.value = ""; }} />
                      </label>
                      {p.photo && <button type="button" className="lien" onClick={() => majProduit(s.id, p.id, { photo: "" })}>Retirer la photo</button>}
                    </div>
                    <div className="champs">
                      <label>Désignation<input value={p.designation} onChange={(e) => majProduit(s.id, p.id, { designation: e.target.value })} /></label>
                      <label>Conditionnement<input value={p.conditionnement} placeholder="ex. Carton de 36 rouleaux" onChange={(e) => majProduit(s.id, p.id, { conditionnement: e.target.value })} /></label>
                      <label>Code<input value={p.code} onChange={(e) => majProduit(s.id, p.id, { code: e.target.value })} /></label>
                      <label>Unité par défaut<input value={p.unite} placeholder="ex. Carton, Rouleaux" onChange={(e) => majProduit(s.id, p.id, { unite: e.target.value })} /></label>
                    </div>
                    <div className="outils">
                      <button type="button" className="btn-sec petit" aria-label="Monter" disabled={pi === 0} onClick={() => majSection(s.id, (x) => ({ ...x, produits: deplacer(x.produits, pi, -1) }))}>↑</button>
                      <button type="button" className="btn-sec petit" aria-label="Descendre" disabled={pi === s.produits.length - 1} onClick={() => majSection(s.id, (x) => ({ ...x, produits: deplacer(x.produits, pi, 1) }))}>↓</button>
                      <button type="button" className="btn-sec petit btn-danger" onClick={() => supprimerProduit(s.id, p)}>Supprimer</button>
                    </div>
                  </div>
                ))}
                <button type="button" className="btn-sec ajout" onClick={() => majSection(s.id, (x) => ({ ...x, produits: [...x.produits, { id: uid(), designation: "", conditionnement: "", code: "", unite: "Carton", photo: "" }] }))}>
                  + Ajouter un produit dans « {s.nom || "cette section"} »
                </button>
              </section>
            ))}
            <button type="button" className="btn-sec ajout" onClick={() => maj((d) => ({ ...d, sections: [...d.sections, { id: uid(), nom: "Nouvelle section", produits: [] }] }))}>
              + Ajouter une section
            </button>
          </div>
        )}
      </div>

      {/* Feuille imprimée (invisible à l'écran) */}
      {structure && enteteImpr && (
        <div className="feuille">
          <header className="f-tete">
            <div className="f-logo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/consommables/logo-abcd.png" alt="Groupe ABCD International" />
              <address>{enteteImpr.adresse}</address>
            </div>
            <div className="f-titre">
              <h2>{enteteImpr.titre}</h2>
              <div className="f-date"><span>Date</span><b>{date && dateFr(date)}</b></div>
              {enteteImpr.destinataire && <p>A l'attention de {enteteImpr.destinataire}</p>}
              {enteteImpr.email && <p className="mail">{enteteImpr.email}</p>}
            </div>
          </header>

          {aImprimer.length === 0 && <p className="f-vide">Aucune quantité saisie.</p>}
          {aImprimer.map((s) => (
            <section className="f-section" key={s.id}>
              <h3>{s.nom}</h3>
              <table>
                <thead>
                  <tr><th>Désignation</th><th>Code</th><th>Photo des produits</th><th>Quantité</th></tr>
                </thead>
                <tbody>
                  {s.produits.map((p) => (
                    <tr key={p.id}>
                      <td className="des"><strong>{p.designation}</strong>{p.conditionnement && <span>{p.conditionnement}</span>}</td>
                      <td className="code">{p.code}</td>
                      <td className="ph">{/* eslint-disable-next-line @next/next/no-img-element */}{p.photo && <img src={p.photo} alt="" />}</td>
                      <td className="q"><b>{qteDe(p.id)}</b> {uniteDe(p)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}

          <footer className="f-bas">
            <p className="f-msg">{enteteImpr.message}</p>
            <p className="f-sig">{enteteImpr.signataire}</p>
          </footer>
          <div className="f-pied">Date {date && dateFr(date)}</div>
        </div>
      )}
    </main>
  );
}
