import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'EmpireNexs Proxy Cloud | Dedicated IPv4 Proxies for YouTube Automation & Social Media',
  description:
    'Clean, private single-hand static IPv4 proxies built for YouTube Automation channels, Instagram, TikTok, and anti-detect browser management. Plans from $0.50 with instant prepaid wallet delivery.',
  openGraph: {
    title: 'EmpireNexs Proxy Cloud — Dedicated IPv4 for YouTube Automation & Social Media',
    description:
      '100% private single-hand IPv4 proxies built for YouTube Automation & Social Media accounts management. 7 Days $0.50 · 14 Days $1.00 · 28 Days $2.00.',
    url: 'https://proxy.empirenexs.com',
    siteName: 'EmpireNexs Proxy Cloud',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'EmpireNexs Proxy Cloud | Dedicated IPv4 Proxies',
    description:
      'Best dedicated static IPv4 proxies for YouTube Automation & Social Media accounts management. Instant activation starting at $0.50.',
  },
};

export default function ProxyStoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
