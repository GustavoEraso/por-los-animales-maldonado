import { Archivo, Archivo_Black } from 'next/font/google';
import './globals.css';

import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { AuthProvider } from '@/contexts/AuthContext';
import UnauthorizedAlert from '@/components/UnauthorizedAlert';

const archivo = Archivo({
  variable: '--font-archivo',
  subsets: ['latin'],
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

const archivoBlack = Archivo_Black({
  variable: '--font-archivo-black',
  subsets: ['latin'],
  display: 'swap',
  weight: '400',
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" style={{ colorScheme: 'light' }}>
      <body className={`${archivo.variable} ${archivoBlack.variable} antialiased`}>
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
