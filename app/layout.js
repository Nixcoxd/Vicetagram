export const metadata = {
  title: 'Vicetagram',
  description: 'Red social Vicetagram conectada con Supabase',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body style={{ margin: 0, backgroundColor: '#09090b', color: '#ffffff', fontFamily: 'sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
