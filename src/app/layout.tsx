import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/ui/Toast';
import { AppProvider } from '@/lib/context/AppContext';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: "Let's Divvy — Premium Financial Flow",
  description: "Bypass standard ledger payment overhead with Saketh's Let's Divvy - the modern Splitwise alternative.",
  keywords: ['splitwise', 'finance', 'ledger', 'split bills', 'divvy', 'shared expenses'],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="h-full flex flex-col antialiased">
        <ToastProvider>
          <AppProvider>
            {children}
          </AppProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
