import './globals.css';
import { Anton, Bebas_Neue } from 'next/font/google';

const anton = Anton({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-gtavi-display'
});

const bebasNeue = Bebas_Neue({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-gtavi-sub'
});

export const metadata = {
  title: 'Vicetagram · GTA VI Online',
  description: 'Red social móvil de capturas reales de GTA VI Online',
  manifest: '/manifest.json'
};

export const viewport = {
  themeColor: '#ec4899'
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${anton.variable} ${bebasNeue.variable}`}>
      <body
        style={{
          margin: 0,
          backgroundColor: '#ffffff',
          color: '#000000',
          fontFamily: 'var(--font-gtavi-sub), system-ui, sans-serif'
        }}
      >
        {children}
      </body>
    </html>
  );
}
