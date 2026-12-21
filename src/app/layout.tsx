import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'DFlux — Vos boutiques et votre gestion synchronisées, au Mo près.',
  description:
    'Le hub de flux simple pour les PME : reliez PrestaShop, WooCommerce, Sage 100c, Pennylane, Indy, Odoo, Cegid, Dynamics, Airtable, Google Sheets et Grist.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className="antialiased">{children}</body>
    </html>
  );
}
