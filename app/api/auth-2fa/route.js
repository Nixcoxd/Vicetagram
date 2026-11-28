import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://hbxffbyrwdsuvxjaftmzg.supabase.co';
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

function hashPassword(pwd) {
  return crypto.createHash('sha256').update(pwd).digest('hex');
}

function validatePassword(pwd) {
  if (!pwd || pwd.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (!/[A-Z]/.test(pwd)) return 'La contraseña debe incluir al menos una letra mayúscula.';
  if (!/[0-9]/.test(pwd)) return 'La contraseña debe incluir al menos un número.';
  return null;
}

async function sendCodeEmail(toEmail, code, username) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    return { sentViaEmail: false, devCode: code };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: 'Vicetagram Security <onboarding@resend.dev>',
        to: [toEmail],
        subject: `Código de verificación Vicetagram: ${code}`,
        html: `<div style="font-family:sans-serif;padding:20px;">
          <h2>VICETAGRAM · VERIFICACIÓN EN 2 PASOS</h2>
          <p>Hola <strong>${username}</strong>, tu código de seguridad de 6 dígitos es:</p>
          <div style="font-size:28px;font-weight:bold;letter-spacing:6px;padding:12px 0;">${code}</div>
          <p>Expira en 10 minutos.</p>
        </div>`
      })
    });
    if (!res.ok) return { sentViaEmail: false, devCode: code };
    return { sentViaEmail: true };
  } catch {
    return { sentViaEmail: false, devCode: code };
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const { action } = body;

    if (action === 'register') {
      const cleanId = (body.userId || '').trim().replace(/[^a-zA-Z0-9._-]/g, '');
      const cleanEmail = (body.email || '').trim().toLowerCase();
      const password = body.password || '';
      const requestedTier = body.tier === 'premium' ? 'premium' : 'basic';

      if (!cleanId || cleanId.length < 3) {
        return NextResponse.json(
          { ok: false, error: 'El ID es obligatorio (mínimo 3 caracteres alfanuméricos).' },
          { status: 400 }
        );
      }

      if (!cleanEmail || !cleanEmail.includes('@')) {
        return NextResponse.json(
          { ok: false, error: 'Ingresa un correo electrónico válido.' },
          { status: 400 }
        );
      }

      const pwdError = validatePassword(password);
      if (pwdError) {
        return NextResponse.json({ ok: false, error: pwdError }, { status: 400 });
      }

      const { data: existing } = await supabase
        .from('profiles')
        .select('username, email')
        .or(`username.ilike.${cleanId},email.eq.${cleanEmail}`)
        .maybeSingle();

      if (existing) {
        return NextResponse.json(
          { ok: false, error: 'Ese ID o correo ya está registrado en Vicetagram.' },
          { status: 409 }
        );
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));
      const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      const finalTier = cleanId.toLowerCase() === 'nixcoxd' ? 'creator' : requestedTier;

      const { error: insertErr } = await supabase.from('profiles').insert([
        {
          username: cleanId,
          user_id: cleanId,
          display_name: cleanId,
          email: cleanEmail,
          password_hash: hashPassword(password),
          email_verified: false,
          two_factor_enabled: true,
          verification_code: code,
          verification_expires: expires,
          account_tier: finalTier,
          bio: 'Jugador verificado en GTA VI Online · Vice City',
          website: `vicetagram.vc/${cleanId.toLowerCase()}`,
          followers_count: 0,
          following_count: 0,
          stars: 0
        }
      ]);

      if (insertErr) {
        return NextResponse.json({ ok: false, error: insertErr.message }, { status: 500 });
      }

      const mailStatus = await sendCodeEmail(cleanEmail, code, cleanId);
      return NextResponse.json({
        ok: true,
        step: 'verify_2fa',
        username: cleanId,
        email: cleanEmail,
        ...mailStatus
      });
    }

    if (action === 'login') {
      const identifier = (body.identifier || '').trim();
      const password = body.password || '';

      if (!identifier || !password) {
        return NextResponse.json(
          { ok: false, error: 'Ingresa tu ID o correo y tu contraseña.' },
          { status: 400 }
        );
      }

      const { data: user } = await supabase
        .from('profiles')
        .select('*')
        .or(`username.ilike.${identifier},email.eq.${identifier.toLowerCase()}`)
        .maybeSingle();

      if (!user || user.password_hash !== hashPassword(password)) {
        return NextResponse.json(
          { ok: false, error: 'ID/correo o contraseña incorrectos.' },
          { status: 401 }
        );
      }

      const code = String(Math.floor(100000 + Math.random() * 900000));
      const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();

      await supabase
        .from('profiles')
        .update({ verification_code: code, verification_expires: expires })
        .eq('username', user.username);

      const mailStatus = await sendCodeEmail(user.email, code, user.username);
      return NextResponse.json({
        ok: true,
        step: 'verify_2fa',
        username: user.username,
        email: user.email,
        ...mailStatus
      });
    }

    if (action === 'verify_code') {
      const cleanUser = (body.username || '').trim();
      const code = (body.code || '').trim();

      const { data: user } = await supabase
        .from('profiles')
        .select('*')
        .eq('username', cleanUser)
        .maybeSingle();

      if (!user) {
        return NextResponse.json({ ok: false, error: 'Usuario no encontrado.' }, { status: 404 });
      }

      if (!user.verification_code || user.verification_code !== code) {
        return NextResponse.json(
          { ok: false, error: 'Código de verificación incorrecto.' },
          { status: 401 }
        );
      }

      if (user.verification_expires && new Date(user.verification_expires) < new Date()) {
        return NextResponse.json(
          { ok: false, error: 'El código expiró. Vuelve a iniciar sesión para generar otro.' },
          { status: 401 }
        );
      }

      const enforcedTier =
        user.username.toLowerCase() === 'nixcoxd' ? 'creator' : user.account_tier || 'basic';

      const { data: verifiedProfile } = await supabase
        .from('profiles')
        .update({
          email_verified: true,
          verification_code: null,
          verification_expires: null,
          account_tier: enforcedTier
        })
        .eq('username', user.username)
        .select()
        .single();

      return NextResponse.json({ ok: true, profile: verifiedProfile });
    }

    return NextResponse.json({ ok: false, error: 'Acción no válida.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Error en autenticación 2FA.' },
      { status: 500 }
    );
  }
}
