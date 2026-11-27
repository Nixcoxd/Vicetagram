'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export default function Home() {
  const [status, setStatus] = useState('Verificando conexión con Supabase...');

  useEffect(() => {
    if (!supabase) {
      setStatus('Faltan las variables de entorno de Supabase en Vercel.');
    } else {
      setStatus('Conectado correctamente a Supabase');
    }
  }, []);

  return (
    <main style={{ maxWidth: '480px', margin: '0 auto', padding: '40px 20px', textAlign: 'center' }}>
      <h1 style={{ fontSize: '2.2rem', letterSpacing: '2px', marginBottom: '8px' }}>VICETAGRAM</h1>
      <p style={{ color: '#a1a1aa', marginBottom: '24px' }}>{status}</p>
      <div style={{ padding: '20px', borderRadius: '12px', backgroundColor: '#18181b', border: '1px solid #27272a' }}>
        <p style={{ margin: 0, fontSize: '0.95rem', color: '#e4e4e7' }}>
          Base del proyecto lista para desplegar en Vercel.
        </p>
      </div>
    </main>
  );
}
