import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://hbxffbyrwdsuvxjaftmzg.supabase.co';
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  '';

export async function POST(req) {
  try {
    const body = await req.json();
    const { action } = body;

    if (!SUPABASE_KEY) {
      return NextResponse.json(
        { ok: false, error: 'Falta NEXT_PUBLIC_SUPABASE_ANON_KEY en Vercel.' },
        { status: 500 }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: false }
    });

    if (action === 'register') {
      const cleanUser = (body.userId || '').trim();
      const cleanEmail = (body.email || '').trim().toLowerCase();
      const tier =
        cleanUser.toLowerCase() === 'nixcoxd'
          ? 'creator'
          : body.tier === 'premium'
          ? 'premium'
          : 'basic';

      if (!cleanUser || !cleanEmail) {
        return NextResponse.json(
          { ok: false, error: 'Completa ID de jugador y correo.' },
          { status: 400 }
        );
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));

      const { error } = await supabase.from('profiles').upsert(
        [
          {
            username: cleanUser,
            email: cleanEmail,
            password_hash: body.password || '',
            account_tier: tier,
            two_factor_code: code,
            stars: 0,
            followers_count: 0,
            following_count: 0
          }
        ],
        { onConflict: 'username' }
      );

      if (error) {
        return NextResponse.json({ ok: false, error: error.message }, { status: 400 });
      }

      return NextResponse.json({
        ok: true,
        username: cleanUser,
        email: cleanEmail,
        sentViaEmail: false,
        devCode: code
      });
    }

    if (action === 'login') {
      const idOrEmail = (body.identifier || '').trim();
      const { data: users, error } = await supabase
        .from('profiles')
        .select('*')
        .or(`username.ilike.${idOrEmail},email.ilike.${idOrEmail}`)
        .limit(1);

      if (error || !users || users.length === 0) {
        return NextResponse.json(
          { ok: false, error: 'Usuario o correo no encontrado.' },
          { status: 404 }
        );
      }

      const user = users[0];
      if (user.password_hash && user.password_hash !== body.password) {
        return NextResponse.json(
          { ok: false, error: 'Contraseña incorrecta.' },
          { status: 401 }
        );
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));
      await supabase
        .from('profiles')
        .update({ two_factor_code: code })
        .eq('username', user.username);

      return NextResponse.json({
        ok: true,
        username: user.username,
        email: user.email || idOrEmail,
        sentViaEmail: false,
        devCode: code
      });
    }

    if (action === 'verify_code') {
      const { data: user, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('username', body.username)
        .single();

      if (error || !user) {
        return NextResponse.json(
          { ok: false, error: 'Perfil no encontrado.' },
          { status: 404 }
        );
      }

      if (
        user.two_factor_code &&
        String(user.two_factor_code).trim() !== String(body.code || '').trim()
      ) {
        return NextResponse.json(
          { ok: false, error: 'Código de 6 dígitos incorrecto.' },
          { status: 400 }
        );
      }

      await supabase
        .from('profiles')
        .update({ two_factor_code: null })
        .eq('username', user.username);

      return NextResponse.json({ ok: true, profile: user });
    }

    return NextResponse.json({ ok: false, error: 'Acción no válida.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Error interno en auth-2fa.' },
      { status: 500 }
    );
  }
}
