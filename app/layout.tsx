import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { StoreProvider } from '@/components/Store';
import { Shell } from '@/components/Shell';

export const metadata: Metadata = {
  title: 'Les Recettes de Maman – De la Tunisie à notre table',
  description: 'Le livre de cuisine de la famille : recettes, souvenirs et secrets de maman.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Recettes de Maman', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' },
};
export const viewport: Viewport = { themeColor: '#0E4C7A', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <StoreProvider>
          <Shell>{children}</Shell>
        </StoreProvider>
      </body>
    </html>
  );
}
