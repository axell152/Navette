import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Formulaire Consommables",
  description: "Commande de consommables Graveson : saisie sur téléphone, impression PDF sur ordinateur",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
