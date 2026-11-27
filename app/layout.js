import './globals.css';

export const metadata = {
  title: 'Vicetagram',
  description: 'Red social Vicetagram conectada con Supabase',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
