'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://hbxffbyrwdsuvxjaftmzg.supabase.co';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function Badge({ tier, username }) {
  const effective = (username || '').toLowerCase() === 'nixcoxd' ? 'creator' : tier || 'basic';
  if (effective === 'creator') {
    return (
      <span style={{ backgroundColor: '#fef9c3', color: '#a16207', border: '1px solid #facc15', borderRadius: 999, padding: '1px 7px', fontSize: 11, fontWeight: 700 }}>
        ★ CREADOR ✓
      </span>
    );
  }
  if (effective === 'premium') {
    return (
      <span style={{ backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #4ade80', borderRadius: 999, padding: '1px 7px', fontSize: 11, fontWeight: 700 }}>
        ✓ PREMIUM
      </span>
    );
  }
  return null;
}

export default function Page() {
  const [stage, setStage] = useState('auth');
  const [authMode, setAuthMode] = useState('register');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authInfo, setAuthInfo] = useState('');

  const [regId, setRegId] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regTier, setRegTier] = useState('basic');

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  const [pendingUser, setPendingUser] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [twoFactorCode, setTwoFactorCode] = useState('');

  const [tab, setTab] = useState('feed');
  const [username, setUsername] = useState('');
  const [profile, setProfile] = useState(null);
  const [profilesMap, setProfilesMap] = useState({});
  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [commentsMap, setCommentsMap] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  const [targetUser, setTargetUser] = useState('');
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('vicetagram_user') : null;
    if (saved) {
      setUsername(saved);
      setStage('app');
    }
  }, []);

  useEffect(() => {
    if (stage === 'app' && username) {
      loadData(username);
    }
  }, [stage, username]);

  async function loadData(activeUser) {
    const { data: profs } = await supabase.from('profiles').select('*');
    if (profs) {
      const map = {};
      profs.forEach((p) => { map[p.username] = p; });
      setProfilesMap(map);
      if (map[activeUser]) setProfile(map[activeUser]);
    }
    const { data: pData } = await supabase.from('posts').select('*').order('created_at', { ascending: false });
    if (pData) setPosts(pData);

    const { data: sData } = await supabase.from('stories').select('*').order('created_at', { ascending: false });
    if (sData) setStories(sData);

    const { data: cData } = await supabase.from('comments').select('*').order('created_at', { ascending: true });
    if (cData) {
      const grouped = {};
      cData.forEach((c) => {
        if (!grouped[c.post_id]) grouped[c.post_id] = [];
        grouped[c.post_id].push(c);
      });
      setCommentsMap(grouped);
    }

    const { data: mData } = await supabase
      .from('direct_messages')
      .select('*')
      .or(`sender_username.eq.${activeUser},receiver_username.eq.${activeUser}`)
      .order('created_at', { ascending: true });
    if (mData) setMessages(mData);
  }

  async function handleRegister(e) {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register', userId: regId, email: regEmail, password: regPassword, tier: regTier })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Error al registrar.');
      } else {
        setPendingUser(data.username);
        setPendingEmail(data.email);
        setAuthMode('2fa');
        setAuthInfo(data.sentViaEmail ? `Código enviado a ${data.email}` : `Código 2FA: ${data.devCode}`);
      }
    } catch {
      setAuthError('Error de red.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', identifier: loginIdentifier, password: loginPassword })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Credenciales inválidas.');
      } else {
        setPendingUser(data.username);
        setPendingEmail(data.email);
        setAuthMode('2fa');
        setAuthInfo(data.sentViaEmail ? `Código enviado a ${data.email}` : `Código 2FA: ${data.devCode}`);
      }
    } catch {
      setAuthError('Error de red.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleVerify2FA(e) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/auth-2fa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify_code', username: pendingUser, code: twoFactorCode })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setAuthError(data.error || 'Código incorrecto.');
      } else {
        localStorage.setItem('vicetagram_user', data.profile.username);
        setUsername(data.profile.username);
        setProfile(data.profile);
        setTwoFactorCode('');
        setStage('app');
      }
    } catch {
      setAuthError('Error verificando código.');
    } finally {
      setAuthLoading(false);
    }
  }

  const isPunished = profile && profile.stars >= 6 && profile.blocked_until && new Date(profile.blocked_until) > new Date();

  async function handlePublish(e) {
    e.preventDefault();
    if (isPunished || !file) return;
    setLoading(true);
    setStatusMsg({ type: 'info', text: 'Verificando captura...' });
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('username', username);
      fd.append('caption', caption);
      const res = await fetch('/api/verify-capture', { method: 'POST', body: fd });
      const result = await res.json();
      if (!res.ok || !result.approved) {
        setStatusMsg({ type: 'error', text: result.reason || 'Rechazada.' });
        await loadData(username);
      } else {
        setStatusMsg({ type: 'ok', text: 'Publicada.' });
        setFile(null);
        setPreviewUrl('');
        setCaption('');
        await loadData(username);
        setTab('feed');
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err?.message || 'Error.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleLike(post) {
    const next = (post.likes || 0) + 1;
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: next } : p)));
    await supabase.from('posts').update({ likes: next }).eq('id', post.id);
  }

  async function handleComment(postId) {
    if (isPunished) return;
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;
    const { data } = await supabase.from('comments').insert([{ post_id: postId, username, content: text }]).select().single();
    if (data) {
      setCommentsMap((prev) => ({ ...prev, [postId]: [...(prev[postId] || []), data] }));
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    }
  }

  async function handleSendDM(e) {
    e.preventDefault();
    if (isPunished || !targetUser.trim() || !chatText.trim()) return;
    const { data } = await supabase.from('direct_messages').insert([{ sender_username: username, receiver_username: targetUser.trim(), message: chatText.trim() }]).select().single();
    if (data) {
      setMessages((prev) => [...prev, data]);
      setChatText('');
    }
  }

  if (stage === 'auth') {
    return (
      <div style={S.page}>
        <div style={S.box}>
          <h1 style={S.logo}>VICETAGRAM</h1>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
            <button type="button" onClick={() => setAuthMode('register')} style={S.btn}>REGISTRO</button>
            <button type="button" onClick={() => setAuthMode('login')} style={S.btn}>ENTRAR</button>
          </div>
          {authError && <div style={S.err}>{authError}</div>}
          {authInfo && <div style={S.info}>{authInfo}</div>}

          {authMode === 'register' && (
            <form onSubmit={handleRegister} style={S.form}>
              <input placeholder="ID (ej. Nixcoxd)" required value={regId} onChange={(e) => setRegId(e.target.value)} style={S.inp} />
              <input type="email" placeholder="Correo" required value={regEmail} onChange={(e) => setRegEmail(e.target.value)} style={S.inp} />
              <input type="password" placeholder="Contraseña (8+, 1 Mayús, 1 Número)" required value={regPassword} onChange={(e) => setRegPassword(e.target.value)} style={S.inp} />
              <select value={regTier} onChange={(e) => setRegTier(e.target.value)} style={S.inp}>
                <option value="basic">Básica</option>
                <option value="premium">Premium ✓</option>
              </select>
              <button type="submit" disabled={authLoading} style={S.primary}>{authLoading ? 'ENVIANDO...' : 'REGISTRAR + 2FA'}</button>
            </form>
          )}

          {authMode === 'login' && (
            <form onSubmit={handleLogin} style={S.form}>
              <input placeholder="ID o correo" required value={loginIdentifier} onChange={(e) => setLoginIdentifier(e.target.value)} style={S.inp} />
              <input type="password" placeholder="Contraseña" required value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} style={S.inp} />
              <button type="submit" disabled={authLoading} style={S.primary}>{authLoading ? 'VALIDANDO...' : 'CONTINUAR 2FA'}</button>
            </form>
          )}

          {authMode === '2fa' && (
            <form onSubmit={handleVerify2FA} style={S.form}>
              <div style={{ fontSize: 13 }}>Código para <strong>{pendingEmail}</strong> (@{pendingUser})</div>
              <input maxLength={6} placeholder="000000" required value={twoFactorCode} onChange={(e) => setTwoFactorCode(e.target.value)} style={S.inp} />
              <button type="submit" disabled={authLoading} style={S.primary}>{authLoading ? 'VERIFICANDO...' : 'VERIFICAR'}</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const cur = profile || { username, stars: 0, account_tier: username.toLowerCase() === 'nixcoxd' ? 'creator' : 'basic', followers_count: 0, following_count: 0 };

  return (
    <div style={S.page}>
      <div style={S.box}>
        <header style={S.hdr}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={S.logo}>VICETAGRAM</span>
            <Badge tier={cur.account_tier} username={cur.username} />
          </div>
          <button type="button" onClick={() => { localStorage.removeItem('vicetagram_user'); setStage('auth'); }} style={S.btn}>SALIR</button>
        </header>

        {isPunished && <div style={S.err}>6 ESTRELLAS: BLOQUEADO 1 MES (SOLO ME GUSTA)</div>}
        {statusMsg && <div style={statusMsg.type === 'error' ? S.err : S.info}>{statusMsg.text}</div>}

        {tab === 'feed' && posts.map((p) => (
          <div key={p.id} style={S.card}>
            <div style={{ fontWeight: 700, marginBottom: 6 }}>
              {p.username} <Badge tier={profilesMap[p.username]?.account_tier} username={p.username} />
            </div>
            {p.image_url && <img src={p.image_url} alt="" style={S.img} />}
            <div style={{ marginTop: 8 }}>
              <button type="button" onClick={() => handleLike(p)} style={S.btn}>♥ {p.likes || 0}</button>
            </div>
            {p.content && <p style={{ margin: '6px 0' }}>{p.content}</p>}
            {(commentsMap[p.id] || []).map((c) => (
              <div key={c.id} style={{ fontSize: 13 }}><strong>{c.username}:</strong> {c.content}</div>
            ))}
            {!isPunished && (
              <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                <input placeholder="Comentar..." value={commentInputs[p.id] || ''} onChange={(e) => setCommentInputs((prev) => ({ ...prev, [p.id]: e.target.value }))} style={S.inp} />
                <button type="button" onClick={() => handleComment(p.id)} style={S.btn}>OK</button>
              </div>
            )}
          </div>
        ))}

        {tab === 'upload' && !isPunished && (
          <form onSubmit={handlePublish} style={{ ...S.form, padding: 14 }}>
            <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; setFile(f || null); setPreviewUrl(f ? URL.createObjectURL(f) : ''); }} style={S.inp} />
            {previewUrl && <img src={previewUrl} alt="" style={S.img} />}
            <input placeholder="Descripción" value={caption} onChange={(e) => setCaption(e.target.value)} style={S.inp} />
            <button type="submit" disabled={loading} style={S.primary}>{loading ? 'SUBIENDO...' : 'PUBLICAR'}</button>
          </form>
        )}

        {tab === 'dm' && (
          <div style={{ padding: 14 }}>
            <input placeholder="ID destino" value={targetUser} onChange={(e) => setTargetUser(e.target.value)} style={{ ...S.inp, width: '100%', boxSizing: 'border-box', marginBottom: 8 }} />
            <div style={{ maxHeight: 220, overflowY: 'auto', marginBottom: 8 }}>
              {messages.filter((m) => (m.sender_username === username && m.receiver_username === targetUser) || (m.sender_username === targetUser && m.receiver_username === username)).map((m) => (
                <div key={m.id} style={{ fontSize: 13, marginBottom: 4 }}><strong>{m.sender_username}:</strong> {m.message}</div>
              ))}
            </div>
            {!isPunished && (
              <form onSubmit={handleSendDM} style={{ display: 'flex', gap: 6 }}>
                <input placeholder="Mensaje..." value={chatText} onChange={(e) => setChatText(e.target.value)} style={S.inp} />
                <button type="submit" style={S.btn}>ENVIAR</button>
              </form>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div style={{ padding: 14 }}>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{cur.username} <Badge tier={cur.account_tier} username={cur.username} /></div>
            <div style={{ marginTop: 8 }}>Estrellas: {cur.stars || 0} / 6</div>
          </div>
        )}

        <nav style={S.nav}>
          <button type="button" onClick={() => setTab('feed')} style={S.btn}>FEED</button>
          <button type="button" onClick={() => setTab('upload')} style={S.btn}>SUBIR</button>
          <button type="button" onClick={() => setTab('dm')} style={S.btn}>DM</button>
          <button type="button" onClick={() => setTab('profile')} style={S.btn}>PERFIL</button>
        </nav>
      </div>
    </div>
  );
}

const S = {
  page: { minHeight: '100vh', backgroundColor: '#ffffff', color: '#000000', display: 'flex', justifyContent: 'center' },
  box: { width: '100%', maxWidth: 460, minHeight: '100vh', backgroundColor: '#ffffff', paddingBottom: 60 },
  hdr: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderBottom: '1px solid #e4e4e7' },
  logo: { fontSize: 22, fontWeight: 800, margin: 0 },
  form: { display: 'flex', flexDirection: 'column', gap: 10 },
  inp: { flex: 1, padding: 8, border: '1px solid #d4d4d8', borderRadius: 6, color: '#000000', backgroundColor: '#ffffff' },
  btn: { padding: '6px 10px', border: '1px solid #d4d4d8', borderRadius: 6, backgroundColor: '#ffffff', color: '#000000', cursor: 'pointer', fontWeight: 600 },
  primary: { padding: 10, border: 'none', borderRadius: 6, backgroundColor: '#000000', color: '#ffffff', fontWeight: 700, cursor: 'pointer' },
  card: { padding: 14, borderBottom: '1px solid #e4e4e7' },
  img: { width: '100%', maxHeight: 360, objectFit: 'cover', borderRadius: 6 },
  err: { padding: 10, margin: 8, backgroundColor: '#fef2f2', color: '#b91c1c', borderRadius: 6, fontSize: 13 },
  info: { padding: 10, margin: 8, backgroundColor: '#f0f9ff', color: '#0369a1', borderRadius: 6, fontSize: 13 },
  nav: { position: 'fixed', bottom: 0, width: '100%', maxWidth: 460, display: 'flex', justifyContent: 'space-around', padding: 8, backgroundColor: '#ffffff', borderTop: '1px solid #e4e4e7' }
};
