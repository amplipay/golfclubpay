import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Golf Club Management Software | Golf ERP & CRM | eData Financial Group',
  description:
    'Manage golf club operations with Golf ERP by eData Financial Group. Manage members, tee times, bookings, billing, tournaments, products, staff and reporting from one powerful platform.',
  keywords: [
    'Golf Club Management Software',
    'Golf ERP Software',
    'Golf Course Management Software',
    'Golf CRM Software',
    'Golf Tee Time Management',
    'Golf Membership Management Software',
    'Golf Booking Management',
    'Golf Club Billing Software',
    'Golf Tournament Management Software',
    'Golf Course ERP',
  ],
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://golf.edatafinancialgroup.com'),
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'eData Financial Group',
    title: 'Golf Club Management Software | Golf ERP & CRM | eData Financial Group',
    description:
      'One powerful platform to manage your golf course, members, tee times, bookings, billing and daily operations.',
    images: ['https://images.unsplash.com/photo-1742498626135-67a7d3501eff?auto=format&fit=crop&w=1200&q=80'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Golf Club Management Software | Golf ERP & CRM | eData Financial Group',
    description:
      'One powerful platform to manage your golf course, members, tee times, bookings, billing and daily operations.',
    images: ['https://images.unsplash.com/photo-1742498626135-67a7d3501eff?auto=format&fit=crop&w=1200&q=80'],
  },
  robots: { index: true, follow: true },
  icons: { icon: '/favicon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#0B2638',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;700;800&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
