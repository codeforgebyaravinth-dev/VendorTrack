import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VendorTrack — Desktop Dashboard',
  description: 'Private Vendor Price Tracker, Purchases & Orders Management',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
