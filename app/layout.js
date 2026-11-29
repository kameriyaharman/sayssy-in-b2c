import './globals.css';

export const metadata = {
  title: { default: 'The House of Sayssy — Kurta Sets, Kurtis & Co-ord Sets', template: '%s | The House of Sayssy' },
  description: 'Kurta sets, kurtis, co-ord sets and palazzo sets — cut and stitched in our own Ahmedabad unit. Cash on Delivery, 7-day easy returns, shipping across India.',
  metadataBase: new URL(process.env.SITE_URL || 'https://sayssy.in'),
  icons: { icon: '/favicon.png' },
};

export const viewport = { themeColor: '#4b1e6e', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
