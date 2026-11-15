import { Baloo_2, Caveat, Nunito } from 'next/font/google';
import './globals.css';

import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { AuthProvider } from '@/contexts/AuthContext';
import UnauthorizedAlert from '@/components/UnauthorizedAlert';

const nunito = Nunito({
  variable: '--font-nunito',
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
});

const baloo = Baloo_2({
  variable: '--font-baloo',
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
});

const caveat = Caveat({
  variable: '--font-caveat',
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" style={{ colorScheme: 'light' }}>
      <body className={`${nunito.variable} ${baloo.variable} ${caveat.variable} antialiased`}>
        <AuthProvider>
          <UnauthorizedAlert />
          <Header />
          {children}
          <Footer />
          <ToastContainer position="bottom-right" theme="light" />
        </AuthProvider>
      </body>
    </html>
  );
}
