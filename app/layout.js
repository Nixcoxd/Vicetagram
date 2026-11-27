import './globals.css';

export const metadata = {
  title: 'Vicetagram · GTA VI Online',
  description: 'Red social móvil de capturas reales de GTA VI Online',
  manifest: '/manifest.json',
  themeColor: '#ec4899'
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, backgroundColor: '#ffffff', color: '#0f172a' }}>
        {children}
      </body>
    </html>
  );
}
