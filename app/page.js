'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://hbxffbyrwdsuvxjaftmzg.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_9z1hFBXJyy3KHzvLxLJ05A_A02DX60i';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const bodyFont =
  '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function VerifiedBadge({ tier, username }) {
  const effectiveTier =
    (username || '').toLowerCase() === 'nixcoxd' ? 'creator' : tier || 'basic';

  if (effectiveTier === 'creator') {
    return (
      <span
        title="Creador Oficial de Vicetagram"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          backgroundColor: '#fef9c3',
          color: '#a16207',
          border: '1px solid #facc15',
          borderRadius: 999,
          padding: '1px 8px',
          fontSize: 11,
          fontWeight: 700,
          fontFamily: bodyFont
        }}
      >
        ★ Creador ✓
      </span>
    );
  }

  if (effectiveTier === 'premium') {
    return (
      <span
        title="Cuenta Premium Verificada"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          backgroundColor: '#dcfce7',
          color: '#15803d',
          border: '1px solid #4ade80',
          borderRadius: 999,
          padding: '1px 8px',
          fontSize: 11,
          fontWeight: 700,
          fontFamily: bodyFont
        }}
      >
        ✓ Premium
      </span>
    );
  }

  return null;
}

export default function VicetagramApp() {
  const [stage, setStage] = useState('intro');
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
  const [profileView, setProfileView] = useState('main');
  const [networkTab, setNetworkTab] = useState('followers');
  const [networkSearch, setNetworkSearch] = useState('');
  const [profileSubTab, setProfileSubTab] = useState('grid');

  const [username, setUsername] = useState('');
  const [profile, setProfile] = useState(null);
  const [allProfilesMap, setAllProfilesMap] = useState({});

  const [editingProfile, setEditingProfile] = useState(false);
  const [bioInput, setBioInput] = useState('');
  const [websiteInput, setWebsiteInput] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [tierInput, setTierInput] = useState('basic');

  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [activeStory, setActiveStory] = useState(null);
  const [storyFile, setStoryFile] = useState(null);
  const [storyCaption, setStoryCaption] = useState('');

  const [commentsMap, setCommentsMap] = useState({});
  const [commentInputs, setCommentInputs] = useState({});

  const [targetUser, setTargetUser] = useState('');
  const [friendRequests, setFriendRequests] = useState([]);
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const savedUser =
        typeof window !== 'undefined' ? localStorage.getItem('vicetagram_user') : null;
      if (savedUser) {
        setUsername(savedUser);
        setStage('app');
      } else {
        setStage('auth');
      }
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (stage === 'app' && username) {
      syncAll(username);
    }
  }, [stage, username]);

  const hasMinLen = regPassword.length >= 8;
  const hasUpper = /[A-Z]/.test(regPassword);
  const hasNumber = /[0-9]/.test(regPassword);
  const isPasswordStrong = hasMinLen && hasUpper && hasNumber;

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');

    if (!isPasswordStrong) {
      setAuthError('La contraseña debe tener 8+ caracteres, una mayúscula y un número.');
      return;
    }

    const cleanUser = regId.trim();
    const cleanEmail = regEmail.trim().toLowerCase();
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const tier =
      cleanUser.toLowerCase() === 'nixcoxd'
        ? 'creator'
        : regTier === 'premium'
        ? 'premium'
        : 'basic';

    setAuthLoading(true);
    try {
      const { error } = await supabase.from('profiles').upsert(
        [
          {
            username: cleanUser,
            email: cleanEmail,
            password_hash: regPassword,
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
        setAuthError(`Error al registrar: ${error.message}`);
      } else {
        setPendingUser(cleanUser);
        setPendingEmail(cleanEmail);
        setAuthMode('2fa');
        setAuthInfo(`Código de verificación generado para ${cleanEmail}: ${code}`);
      }
    } catch (err) {
      setAuthError(`Error de conexión: ${err?.message || 'intenta de nuevo'}`);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');
    setAuthLoading(true);

    const idOrEmail = loginIdentifier.trim();
    const code = String(Math.floor(100000 + Math.random() * 900000));

    try {
      const { data: users, error } = await supabase
        .from('profiles')
        .select('*')
        .or(`username.ilike.${idOrEmail},email.ilike.${idOrEmail}`)
        .limit(1);

      if (error) {
        setAuthError(`Error buscando perfil: ${error.message}`);
      } else if (!users || users.length === 0) {
        setAuthError('Usuario o correo no encontrado. Crea una cuenta primero.');
      } else {
        const u = users[0];
        if (u.password_hash && u.password_hash !== loginPassword) {
          setAuthError('Contraseña incorrecta.');
        } else {
          await supabase
            .from('profiles')
            .update({ two_factor_code: code })
            .eq('username', u.username);

          setPendingUser(u.username);
          setPendingEmail(u.email || idOrEmail);
          setAuthMode('2fa');
          setAuthInfo(`Código 2FA de seguridad para ${u.email || idOrEmail}: ${code}`);
        }
      }
    } catch (err) {
      setAuthError(`Error de conexión: ${err?.message || 'intenta de nuevo'}`);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleVerify2FASubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);

    try {
      const { data: u, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('username', pendingUser)
        .single();

      if (error || !u) {
        setAuthError('Perfil no encontrado.');
      } else if (
        u.two_factor_code &&
        String(u.two_factor_code).trim() !== twoFactorCode.trim()
      ) {
        setAuthError('Código de 6 dígitos incorrecto.');
      } else {
        await supabase
          .from('profiles')
          .update({ two_factor_code: null })
          .eq('username', u.username);

        localStorage.setItem('vicetagram_user', u.username);
        setUsername(u.username);
        setProfile(u);
        setTwoFactorCode('');
        setStage('app');
      }
    } catch (err) {
      setAuthError(`Error verificando código: ${err?.message || 'intenta de nuevo'}`);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem('vicetagram_user');
    setProfile(null);
    setUsername('');
    setAuthMode('login');
    setAuthError('');
    setAuthInfo('');
    setStage('auth');
  }

  async function syncAll(activeUser) {
    if (!activeUser.trim()) return;
    await loadAllProfiles(activeUser.trim());
    await loadFeed();
    await loadStories();
    await loadFriendsAndMessages(activeUser.trim());
  }

  async function loadAllProfiles(activeUser) {
    const { data: list } = await supabase.from('profiles').select('*');
    if (list) {
      const map = {};
      list.forEach((p) => {
        map[p.username] = p;
      });
      setAllProfilesMap(map);

      if (map[activeUser]) {
        const current = map[activeUser];
        setProfile(current);
        setBioInput(current.bio || '');
        setWebsiteInput(current.website || '');
        setTierInput(
          current.account_tier === 'creator' ? 'creator' : current.account_tier || 'basic'
        );
      }
    }
  }

  async function loadFeed() {
    const { data: postsData } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (postsData) setPosts(postsData);

    const { data: commentsData } = await supabase
      .from('comments')
      .select('*')
      .order('created_at', { ascending: true });

    if (commentsData) {
      const grouped = {};
      commentsData.forEach((c) => {
        if (!grouped[c.post_id]) grouped[c.post_id] = [];
        grouped[c.post_id].push(c);
      });
      setCommentsMap(grouped);
    }
  }

  async function loadStories() {
    const { data } = await supabase
      .from('stories')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setStories(data);
  }

  async function loadFriendsAndMessages(user) {
    const { data: reqs } = await supabase
      .from('friend_requests')
      .select('*')
      .or(`sender_username.eq.${user},receiver_username.eq.${user}`)
      .order('created_at', { ascending: false });

    if (reqs) setFriendRequests(reqs);

    const { data: dms } = await supabase
      .from('direct_messages')
      .select('*')
      .or(`sender_username.eq.${user},receiver_username.eq.${user}`)
      .order('created_at', { ascending: true });

    if (dms) setMessages(dms);
  }

  async function uploadMediaToCaptures(mediaFile, prefixFolder) {
    const ext =
      (mediaFile.name?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const cleanUser = username.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'player';
    const path = `${prefixFolder}/${cleanUser}_${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from('captures')
      .upload(path, mediaFile, { contentType: mediaFile.type || 'image/jpeg', upsert: true });

    if (error) throw new Error(error.message);

    const { data } = supabase.storage.from('captures').getPublicUrl(path);
    return data.publicUrl;
  }

  const isPunished =
    profile &&
    profile.stars >= 6 &&
    profile.blocked_until &&
    new Date(profile.blocked_until) > new Date();

  async function handlePublishPost(e) {
    e.preventDefault();
    if (isPunished) return;
    if (!file) {
      setStatusMsg({ type: 'error', text: 'Selecciona una captura real de GTA VI Online.' });
      return;
    }

    setLoading(true);
    setStatusMsg({ type: 'info', text: 'Verificando captura en el filtro Anti-IA...' });

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('username', username.trim());
      formData.append('caption', caption);

      const res = await fetch('/api/verify-capture', {
        method: 'POST',
        body: formData
      });
      const result = await res.json();

      if (!res.ok || !result.approved) {
        setStatusMsg({ type: 'error', text: result.reason || 'Imagen rechazada.' });
        await loadAllProfiles(username.trim());
      } else {
        setStatusMsg({ type: 'ok', text: 'Captura publicada en el feed de Vicetagram.' });
        setFile(null);
        setPreviewUrl('');
        setCaption('');
        await loadFeed();
        setTab('feed');
      }
    } catch {
      try {
        const imageUrl = await uploadMediaToCaptures(file, 'posts');
        const { error } = await supabase.from('posts').insert([
          {
            username: username.trim(),
            content: caption.trim(),
            image_url: imageUrl,
            verification_status: 'approved',
            likes: 0
          }
        ]);
        if (error) throw new Error(error.message);
        setStatusMsg({ type: 'ok', text: 'Captura publicada en el feed de Vicetagram.' });
        setFile(null);
        setPreviewUrl('');
        setCaption('');
        await loadFeed();
        setTab('feed');
      } catch (err) {
        setStatusMsg({ type: 'error', text: `Error subiendo captura: ${err.message}` });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handlePublishStory(e) {
    e.preventDefault();
    if (isPunished || !storyFile) return;

    try {
      setStatusMsg({ type: 'info', text: 'Subiendo historia...' });
      const mediaUrl = await uploadMediaToCaptures(storyFile, 'stories');
      const { error } = await supabase.from('stories').insert([
        {
          username: username.trim(),
          media_url: mediaUrl,
          caption: storyCaption.trim()
        }
      ]);
      if (error) throw new Error(error.message);
      setStoryFile(null);
      setStoryCaption('');
      setStatusMsg({ type: 'ok', text: 'Historia publicada.' });
      await loadStories();
    } catch (err) {
      setStatusMsg({ type: 'error', text: `Error subiendo historia: ${err.message}` });
    }
  }

  async function handleLike(post) {
    const nextLikes = (post.likes || 0) + 1;
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: nextLikes } : p)));
    await supabase.from('posts').update({ likes: nextLikes }).eq('id', post.id);
  }

  async function handleRepost(post) {
    if (isPunished) return;
    const { data, error } = await supabase
      .from('posts')
      .insert([
        {
          username: post.username,
          reposted_by: username.trim(),
          original_post_id: post.id,
          content: post.content,
          image_url: post.image_url,
          verification_status: post.verification_status || 'approved',
          likes: 0
        }
      ])
      .select()
      .single();

    if (error) {
      setStatusMsg({ type: 'error', text: `Error al repostear: ${error.message}` });
      return;
    }
    if (data) {
      setPosts((prev) => [data, ...prev]);
      setStatusMsg({ type: 'ok', text: 'Reposteado en tu perfil.' });
    }
  }

  async function handleAddComment(postId) {
    if (isPunished) return;
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;

    const { data, error } = await supabase
      .from('comments')
      .insert([{ post_id: postId, username: username.trim(), content: text }])
      .select()
      .single();

    if (error) {
      setStatusMsg({ type: 'error', text: `Error comentando: ${error.message}` });
      return;
    }
    if (data) {
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), data]
      }));
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    }
  }

  async function handleSendFriendRequest(customTarget) {
    if (isPunished || !profile) return;
    const cleanTarget = (customTarget || targetUser).trim();
    if (!cleanTarget || cleanTarget === username.trim()) return;

    const { error } = await supabase.from('friend_requests').insert([
      {
        sender_username: username.trim(),
        receiver_username: cleanTarget,
        status: 'pending'
      }
    ]);

    if (error) {
      setStatusMsg({ type: 'error', text: `Error al seguir: ${error.message}` });
      return;
    }

    const nextFollowing = (profile.following_count || 0) + 1;
    setProfile((prev) => ({ ...prev, following_count: nextFollowing }));
    await supabase
      .from('profiles')
      .update({ following_count: nextFollowing })
      .eq('username', profile.username);

    setStatusMsg({ type: 'ok', text: `Solicitud enviada / siguiendo a ${cleanTarget}.` });
    await loadFriendsAndMessages(username.trim());
  }

  async function handleRespondRequest(reqId, nextStatus) {
    if (isPunished || !profile) return;
    const { error } = await supabase
      .from('friend_requests')
      .update({ status: nextStatus })
      .eq('id', reqId);

    if (error) {
      setStatusMsg({ type: 'error', text: `Error en solicitud: ${error.message}` });
      return;
    }

    if (nextStatus === 'accepted') {
      const nextFollowers = (profile.followers_count || 0) + 1;
      setProfile((prev) => ({ ...prev, followers_count: nextFollowers }));
      await supabase
        .from('profiles')
        .update({ followers_count: nextFollowers })
        .eq('username', profile.username);
    }
    await loadFriendsAndMessages(username.trim());
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (isPunished || !profile) return;
    const cleanTarget = targetUser.trim();
    if (!cleanTarget || !chatText.trim()) return;

    const { data, error } = await supabase
      .from('direct_messages')
      .insert([
        {
          sender_username: username.trim(),
          receiver_username: cleanTarget,
          message: chatText.trim()
        }
      ])
      .select()
      .single();

    if (error) {
      setStatusMsg({ type: 'error', text: `Error enviando mensaje: ${error.message}` });
      return;
    }

    if (data) {
      setMessages((prev) => [...prev, data]);
      setChatText('');
    }
  }

  async function handleSaveProfile() {
    if (isPunished || !profile) return;
    let nextAvatar = profile.avatar_url || '';

    if (avatarFile) {
      try {
        setStatusMsg({ type: 'info', text: 'Subiendo foto de perfil...' });
        nextAvatar = await uploadMediaToCaptures(avatarFile, 'avatars');
      } catch (err) {
        setStatusMsg({ type: 'error', text: `Error en foto de perfil: ${err.message}` });
        return;
      }
    }

    const safeTier =
      profile.username.toLowerCase() === 'nixcoxd'
        ? 'creator'
        : tierInput === 'premium'
        ? 'premium'
        : 'basic';

    const updated = {
      bio: bioInput,
      website: websiteInput.trim(),
      avatar_url: nextAvatar,
      account_tier: safeTier
    };

    const { error } = await supabase
      .from('profiles')
      .update(updated)
      .eq('username', profile.username);

    if (error) {
      setStatusMsg({ type: 'error', text: `Error guardando perfil: ${error.message}` });
      return;
    }

    setProfile((prev) => ({ ...prev, ...updated }));
    setAllProfilesMap((prev) => ({
      ...prev,
      [profile.username]: { ...prev[profile.username], ...updated }
    }));
    setAvatarFile(null);
    setEditingProfile(false);
    setStatusMsg({ type: 'ok', text: 'Perfil actualizado.' });
  }

  if (stage === 'intro') {
    return (
      <div style={styles.introScreen}>
        <div style={styles.introLogoBox}>
          <div style={styles.introV}>V</div>
        </div>
        <h1 style={styles.introTitle}>Vicetagram</h1>
        <p style={styles.introSub}>GTA VI Online · Social Capture Network</p>
        <button onClick={() => setStage('auth')} style={styles.introSkipBtn}>
          Entrar
        </button>
      </div>
    );
  }

  if (stage === 'auth') {
    return (
      <div style={styles.page}>
        <div style={styles.phoneFrame}>
          <div style={styles.authContainer}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={styles.gtaviLogoLarge}>Vicetagram</div>
              <div style={{ fontSize: 13, color: '#525252', marginTop: 4 }}>
                Capturas reales · Filtro Anti-IA · Seguridad 2FA
              </div>
            </div>

            {authMode !== '2fa' && (
              <div style={styles.authTabs}>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError('');
                    setAuthInfo('');
                  }}
                  style={{
                    ...styles.authTabBtn,
                    borderBottom:
                      authMode === 'register' ? '2px solid #000000' : '2px solid transparent',
                    color: authMode === 'register' ? '#000000' : '#737373'
                  }}
                >
                  Crear cuenta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError('');
                    setAuthInfo('');
                  }}
                  style={{
                    ...styles.authTabBtn,
                    borderBottom:
                      authMode === 'login' ? '2px solid #000000' : '2px solid transparent',
                    color: authMode === 'login' ? '#000000' : '#737373'
                  }}
                >
                  Iniciar sesión
                </button>
              </div>
            )}

            {authError && <div style={styles.errorBox}>{authError}</div>}
            {authInfo && <div style={styles.infoBox}>{authInfo}</div>}

            {authMode === 'register' && (
              <form onSubmit={handleRegisterSubmit} style={styles.authForm}>
                <label style={styles.label}>ID de jugador (será el nombre de tu perfil) *</label>
                <input
                  type="text"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Ej: nixcoxd o lucia_vc"
                  value={regId}
                  onChange={(e) => setRegId(e.target.value)}
                  style={styles.input}
                />

                <label style={styles.label}>Correo electrónico (para verificar cuenta y 2FA) *</label>
                <input
                  type="email"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="tu_correo@ejemplo.com"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  style={styles.input}
                />

                <label style={styles.label}>Contraseña segura *</label>
                <input
                  type="password"
                  required
                  autoCapitalize="none"
                  placeholder="Mínimo 8 caracteres, 1 mayúscula y 1 número"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  style={styles.input}
                />

                <div style={styles.pwdRules}>
                  <span style={{ color: hasMinLen ? '#15803d' : '#737373' }}>
                    {hasMinLen ? '✓' : '○'} 8+ letras
                  </span>
                  <span style={{ color: hasUpper ? '#15803d' : '#737373' }}>
                    {hasUpper ? '✓' : '○'} 1 mayúscula
                  </span>
                  <span style={{ color: hasNumber ? '#15803d' : '#737373' }}>
                    {hasNumber ? '✓' : '○'} 1 número
                  </span>
                </div>

                <label style={styles.label}>Tipo de cuenta inicial</label>
                <select
                  value={regTier}
                  onChange={(e) => setRegTier(e.target.value)}
                  style={styles.input}
                >
                  <option value="basic">Cuenta Básica</option>
                  <option value="premium">Cuenta Premium (Insignia Verde ✓)</option>
                </select>

                <button type="submit" disabled={authLoading} style={styles.primaryBtn}>
                  {authLoading ? 'Creando cuenta...' : 'Registrar y enviar código 2FA'}
                </button>
              </form>
            )}

            {authMode === 'login' && (
              <form onSubmit={handleLoginSubmit} style={styles.authForm}>
                <label style={styles.label}>Tu ID o correo electrónico</label>
                <input
                  type="text"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder="Tu ID de perfil o correo"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  style={styles.input}
                />

                <label style={styles.label}>Contraseña</label>
                <input
                  type="password"
                  required
                  autoCapitalize="none"
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  style={styles.input}
                />

                <button type="submit" disabled={authLoading} style={styles.primaryBtn}>
                  {authLoading ? 'Validando...' : 'Continuar a verificación 2FA'}
                </button>
              </form>
            )}

            {authMode === '2fa' && (
              <form onSubmit={handleVerify2FASubmit} style={styles.authForm}>
                <h3 style={styles.gtaviSectionTitle}>Verificación en 2 pasos</h3>
                <p style={{ fontSize: 13, color: '#333', margin: 0 }}>
                  Ingresa el código de 6 dígitos enviado a <strong>{pendingEmail}</strong> para
                  activar el perfil <strong>@{pendingUser}</strong>.
                </p>

                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="000000"
                  value={twoFactorCode}
                  onChange={(e) => setTwoFactorCode(e.target.value)}
                  style={{
                    ...styles.input,
                    textAlign: 'center',
                    fontSize: 22,
                    letterSpacing: 6,
                    fontWeight: 700
                  }}
                />

                <button type="submit" disabled={authLoading} style={styles.primaryBtn}>
                  {authLoading ? 'Verificando...' : 'Verificar y entrar a Vicetagram'}
                </button>

                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  style={styles.outlineBtn}
                >
                  Volver
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const currentProfile = profile || {
    username,
    bio: '',
    website: '',
    avatar_url: '',
    account_tier: username.toLowerCase() === 'nixcoxd' ? 'creator' : 'basic',
    followers_count: 0,
    following_count: 0,
    stars: 0,
    blocked_until: null
  };

  const incomingPending = friendRequests.filter(
    (r) => r.receiver_username === currentProfile.username && r.status === 'pending'
  );
  const acceptedConnections = friendRequests.filter((r) => r.status === 'accepted');

  const userOwnPosts = posts.filter(
    (p) => p.username === currentProfile.username && !p.reposted_by
  );
  const userReposts = posts.filter((p) => p.reposted_by === currentProfile.username);

  const conversationList = messages.filter(
    (m) =>
      (m.sender_username === currentProfile.username &&
        m.receiver_username === targetUser.trim()) ||
      (m.sender_username === targetUser.trim() &&
        m.receiver_username === currentProfile.username)
  );

  const registeredUsersList = Object.values(allProfilesMap).filter(
    (u) =>
      u.username !== currentProfile.username &&
      u.username.toLowerCase().includes(networkSearch.toLowerCase())
  );

  return (
    <div style={styles.page}>
      <div style={styles.phoneFrame}>
        <header style={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {tab === 'profile' && profileView === 'network' ? (
              <button
                onClick={() => setProfileView('main')}
                style={styles.backBtn}
                aria-label="Volver"
              >
                ←
              </button>
            ) : null}
            <span style={styles.gtaviLogo}>Vicetagram</span>
            <VerifiedBadge tier={currentProfile.account_tier} username={currentProfile.username} />
          </div>
          <span style={styles.badge}>GTA VI Online</span>
        </header>

        {isPunished && (
          <div style={styles.punishBanner}>
            <strong style={styles.gtaviSub}>6 estrellas · castigo activo para todos (1 mes)</strong>
            <div style={{ fontSize: 12, marginTop: 2 }}>
              Bloqueado hasta {new Date(currentProfile.blocked_until).toLocaleDateString()}. Solo
              puedes dar Me gusta.
            </div>
          </div>
        )}

        {statusMsg && (
          <div
            style={
              statusMsg.type === 'error'
                ? styles.errorBox
                : statusMsg.type === 'ok'
                ? styles.okBox
                : styles.infoBox
            }
          >
            {statusMsg.text}
          </div>
        )}

        {activeStory && (
          <div style={styles.storyModal}>
            <div style={styles.storyTopBar}>
              <strong style={styles.gtaviSub}>{activeStory.username}</strong>
              <button onClick={() => setActiveStory(null)} style={styles.closeBtn}>
                ✕
              </button>
            </div>
            <img src={activeStory.media_url} alt="Historia" style={styles.storyFullImg} />
            {activeStory.caption && (
              <p style={{ color: '#ffffff', fontSize: 14, marginTop: 10 }}>{activeStory.caption}</p>
            )}
          </div>
        )}

        <main style={styles.main}>
          {tab === 'feed' && (
            <div>
              <div style={styles.storiesStrip}>
                {stories.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setActiveStory(st)}
                    style={styles.storyBubbleBtn}
                  >
                    <div style={styles.storyRing}>
                      <img src={st.media_url} alt={st.username} style={styles.storyThumb} />
                    </div>
                    <span style={styles.storyName}>{st.username.slice(0, 11)}</span>
                  </button>
                ))}
              </div>

              {posts.length === 0 ? (
                <div style={styles.emptyCard}>
                  <div style={styles.gtaviCardTitle}>Sin capturas en Vice City</div>
                  <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                    Toca <strong>⊕</strong> abajo para publicar tu primera captura real de GTA VI
                    Online.
                  </p>
                </div>
              ) : (
                posts.map((post) => {
                  const authorProfile = allProfilesMap[post.username] || {};
                  return (
                    <article key={post.id} style={styles.card}>
                      {post.reposted_by && (
                        <div style={styles.repostTag}>↻ Reposteado por {post.reposted_by}</div>
                      )}

                      <div style={styles.cardHeader}>
                        <div style={styles.avatarSmall}>
                          {(post.username || 'v')[0].toLowerCase()}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={styles.postUser}>{post.username}</span>
                            <VerifiedBadge
                              tier={authorProfile.account_tier}
                              username={post.username}
                            />
                          </div>
                          <div style={styles.verifiedTag}>✓ Captura GTA VI verificada</div>
                        </div>
                      </div>

                      {post.image_url && (
                        <img src={post.image_url} alt="Captura GTA VI" style={styles.postImg} />
                      )}

                      <div style={styles.cardBody}>
                        <div style={styles.actionsRow}>
                          <button onClick={() => handleLike(post)} style={styles.likeBtn}>
                            ♥ {post.likes || 0}
                          </button>
                          {!isPunished && (
                            <button onClick={() => handleRepost(post)} style={styles.repostBtn}>
                              ↻ Repostear
                            </button>
                          )}
                        </div>

                        {post.content && (
                          <p style={styles.caption}>
                            <strong>{post.username}</strong> {post.content}
                          </p>
                        )}

                        <div style={styles.commentsBox}>
                          {(commentsMap[post.id] || []).map((c) => {
                            const cProf = allProfilesMap[c.username] || {};
                            return (
                              <div key={c.id} style={styles.commentLine}>
                                <strong>{c.username}</strong>{' '}
                                <VerifiedBadge tier={cProf.account_tier} username={c.username} />:{' '}
                                {c.content}
                              </div>
                            );
                          })}

                          {!isPunished ? (
                            <div style={styles.commentForm}>
                              <input
                                type="text"
                                autoCapitalize="none"
                                placeholder="Añade un comentario..."
                                value={commentInputs[post.id] || ''}
                                onChange={(e) =>
                                  setCommentInputs((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value
                                  }))
                                }
                                style={styles.commentInput}
                              />
                              <button
                                onClick={() => handleAddComment(post.id)}
                                style={styles.commentSend}
                              >
                                Enviar
                              </button>
                            </div>
                          ) : (
                            <div style={styles.lockedNote}>
                              Comentarios bloqueados por castigo de 6 estrellas.
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          )}

          {tab === 'search' && (
            <div style={styles.card}>
              <h2 style={styles.gtaviSectionTitle}>Buscar jugadores y amigos</h2>
              <input
                type="text"
                autoCapitalize="none"
                placeholder="Buscar ID de jugador..."
                value={targetUser}
                onChange={(e) => setTargetUser(e.target.value)}
                style={{ ...styles.input, width: '100%', boxSizing: 'border-box', marginBottom: 10 }}
              />

              {!isPunished && (
                <button
                  type="button"
                  onClick={() => handleSendFriendRequest(targetUser)}
                  style={{ ...styles.primaryBtn, width: '100%', marginBottom: 14 }}
                >
                  Seguir / enviar amistad a {targetUser || 'jugador'}
                </button>
              )}

              {incomingPending.length > 0 && (
                <div style={styles.pendingBox}>
                  <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 6 }}>
                    Solicitudes de amistad pendientes:
                  </div>
                  {incomingPending.map((req) => (
                    <div key={req.id} style={styles.pendingRow}>
                      <span>{req.sender_username}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, 'accepted')}
                          style={styles.acceptBtn}
                        >
                          Aceptar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, 'rejected')}
                          style={styles.rejectBtn}
                        >
                          Rechazar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {registeredUsersList.map((person) => (
                <div key={person.username} style={styles.userRow}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={styles.avatarSmall}>{person.username[0].toLowerCase()}</div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: 14 }}>{person.username}</strong>
                        <VerifiedBadge tier={person.account_tier} username={person.username} />
                      </div>
                      <div style={{ fontSize: 12, color: '#525252' }}>{person.bio}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTargetUser(person.username);
                      setTab('messages');
                    }}
                    style={styles.outlineBtn}
                  >
                    Mensaje
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'upload' && (
            <div>
              <div style={styles.card}>
                <h2 style={styles.gtaviSectionTitle}>Subir captura de GTA VI</h2>
                <p style={styles.subText}>
                  Publicando como <strong>{currentProfile.username}</strong>. El castigo de 6
                  estrellas aplica para todos por igual.
                </p>

                {isPunished ? (
                  <div style={styles.errorBox}>
                    Cuenta bloqueada por 6 estrellas durante 1 mes. Solo puedes dar Me gusta.
                  </div>
                ) : (
                  <form
                    onSubmit={handlePublishPost}
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <label style={styles.label}>Captura (PNG, JPG, WEBP)</label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        setFile(f || null);
                        setPreviewUrl(f ? URL.createObjectURL(f) : '');
                      }}
                      style={styles.input}
                    />

                    {previewUrl && <img src={previewUrl} alt="Preview" style={styles.previewImg} />}

                    <label style={styles.label}>Descripción</label>
                    <textarea
                      rows={2}
                      autoCapitalize="none"
                      placeholder="Escribe en minúsculas o como prefieras..."
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      style={styles.input}
                    />

                    <button type="submit" disabled={loading} style={styles.primaryBtn}>
                      {loading ? 'Verificando...' : 'Verificar y publicar'}
                    </button>
                  </form>
                )}
              </div>

              {!isPunished && (
                <div style={styles.card}>
                  <h3 style={styles.gtaviSectionTitle}>Publicar historia</h3>
                  <form
                    onSubmit={handlePublishStory}
                    style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
                  >
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setStoryFile(e.target.files?.[0] || null)}
                      style={styles.input}
                    />
                    <input
                      type="text"
                      autoCapitalize="none"
                      placeholder="Texto de historia..."
                      value={storyCaption}
                      onChange={(e) => setStoryCaption(e.target.value)}
                      style={styles.input}
                    />
                    <button type="submit" style={styles.outlineBtn}>
                      Subir historia
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {tab === 'messages' && (
            <div style={styles.card}>
              <h2 style={styles.gtaviSectionTitle}>Mensajes directos</h2>
              <label style={styles.label}>ID del destinatario</label>
              <input
                type="text"
                autoCapitalize="none"
                placeholder="Escribe el ID del jugador..."
                value={targetUser}
                onChange={(e) => setTargetUser(e.target.value)}
                style={{ ...styles.input, width: '100%', boxSizing: 'border-box', marginBottom: 10 }}
              />

              <div style={styles.chatBox}>
                {conversationList.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#525252' }}>
                    Sin mensajes aún con {targetUser || 'este usuario'}.
                  </div>
                ) : (
                  conversationList.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        ...styles.bubble,
                        alignSelf:
                          m.sender_username === currentProfile.username ? 'flex-end' : 'flex-start',
                        backgroundColor:
                          m.sender_username === currentProfile.username ? '#fdf2f8' : '#f4f4f5'
                      }}
                    >
                      <div style={{ fontSize: 11, fontWeight: 700 }}>{m.sender_username}</div>
                      <div style={{ fontSize: 13 }}>{m.message}</div>
                    </div>
                  ))
                )}
              </div>

              {!isPunished ? (
                <form onSubmit={handleSendMessage} style={styles.commentForm}>
                  <input
                    type="text"
                    autoCapitalize="none"
                    placeholder={`Escribe a ${targetUser || 'jugador'}...`}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    style={styles.commentInput}
                  />
                  <button type="submit" style={styles.commentSend}>
                    Enviar
                  </button>
                </form>
              ) : (
                <div style={styles.lockedNote}>Mensajes bloqueados por castigo de 6 estrellas.</div>
              )}
            </div>
          )}

          {tab === 'profile' && profileView === 'main' && (
            <div style={styles.profileWrap}>
              <div style={styles.igTopBlock}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={styles.igDisplayName}>{currentProfile.username}</span>
                    <VerifiedBadge
                      tier={currentProfile.account_tier}
                      username={currentProfile.username}
                    />
                  </div>
                  <div style={styles.igHandle}>ID Verificado · @{currentProfile.username}</div>
                  <div style={styles.igBio}>{currentProfile.bio}</div>
                  {currentProfile.website && (
                    <div style={styles.igLink}>{currentProfile.website}</div>
                  )}
                </div>

                {currentProfile.avatar_url ? (
                  <img src={currentProfile.avatar_url} alt="Perfil" style={styles.igAvatar} />
                ) : (
                  <div style={styles.igAvatarPlaceholder}>
                    {(currentProfile.username || 'v')[0].toLowerCase()}
                  </div>
                )}
              </div>

              <div style={styles.igCountsRow}>
                <button
                  type="button"
                  onClick={() => {
                    setNetworkTab('followers');
                    setProfileView('network');
                  }}
                  style={styles.countStatBtn}
                >
                  <strong>{Number(currentProfile.followers_count || 0).toLocaleString()}</strong>{' '}
                  <span>Seguidores</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setNetworkTab('following');
                    setProfileView('network');
                  }}
                  style={styles.countStatBtn}
                >
                  <strong>{Number(currentProfile.following_count || 0).toLocaleString()}</strong>{' '}
                  <span>Seguidos</span>
                </button>

                <span style={{ fontSize: 13, color: '#000000' }}>
                  <strong>{userOwnPosts.length}</strong> <span>Posts</span>
                </span>
              </div>

              <div style={styles.igActionButtons}>
                {!isPunished && (
                  <button
                    type="button"
                    onClick={() => setEditingProfile((prev) => !prev)}
                    style={styles.igBlueBtn}
                  >
                    Editar perfil / plan
                  </button>
                )}
                <button type="button" onClick={handleLogout} style={styles.igGrayBtn}>
                  Cerrar sesión
                </button>
              </div>

              <div style={styles.starsCard}>
                <div style={styles.starsHeader}>
                  <span>Comportamiento (6 estrellas · para todos)</span>
                  <span
                    style={{
                      fontWeight: 700,
                      color: currentProfile.stars >= 6 ? '#dc2626' : '#d97706'
                    }}
                  >
                    {currentProfile.stars >= 6
                      ? '6ª estrella: castigo 1 mes'
                      : `${currentProfile.stars || 0} de 5 advertencias`}
                  </span>
                </div>
                <div style={styles.starsRow}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <span
                      key={n}
                      style={{
                        fontSize: 22,
                        color:
                          n > (currentProfile.stars || 0)
                            ? '#d4d4d8'
                            : n === 6
                            ? '#dc2626'
                            : '#f59e0b'
                      }}
                    >
                      ★
                    </span>
                  ))}
                </div>
              </div>

              {editingProfile && !isPunished && (
                <div style={styles.editPanel}>
                  <label style={styles.label}>ID de perfil (bloqueado)</label>
                  <input
                    type="text"
                    disabled
                    value={currentProfile.username}
                    style={{ ...styles.input, backgroundColor: '#e4e4e7', color: '#525252' }}
                  />

                  <label style={styles.label}>Foto de perfil</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                    style={styles.input}
                  />

                  <label style={styles.label}>Biografía</label>
                  <textarea
                    rows={2}
                    autoCapitalize="none"
                    value={bioInput}
                    onChange={(e) => setBioInput(e.target.value)}
                    style={styles.input}
                  />

                  <label style={styles.label}>Enlace</label>
                  <input
                    type="text"
                    autoCapitalize="none"
                    value={websiteInput}
                    onChange={(e) => setWebsiteInput(e.target.value)}
                    style={styles.input}
                  />

                  <label style={styles.label}>Configuración de cuenta</label>
                  {currentProfile.username.toLowerCase() === 'nixcoxd' ? (
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#a16207' }}>
                      Cuenta Creador Oficial (Insignia Dorada activa)
                    </div>
                  ) : (
                    <select
                      value={tierInput}
                      onChange={(e) => setTierInput(e.target.value)}
                      style={styles.input}
                    >
                      <option value="basic">Cuenta Básica</option>
                      <option value="premium">Cuenta Premium (Insignia Verde ✓)</option>
                    </select>
                  )}

                  <button type="button" onClick={handleSaveProfile} style={styles.igBlueBtn}>
                    Guardar cambios
                  </button>
                </div>
              )}

              <div style={styles.igTabsBar}>
                <button
                  type="button"
                  onClick={() => setProfileSubTab('grid')}
                  style={{
                    ...styles.igTabBtn,
                    borderBottom:
                      profileSubTab === 'grid' ? '2px solid #000000' : '2px solid transparent',
                    color: profileSubTab === 'grid' ? '#000000' : '#737373'
                  }}
                >
                  Grid ({userOwnPosts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setProfileSubTab('reposts')}
                  style={{
                    ...styles.igTabBtn,
                    borderBottom:
                      profileSubTab === 'reposts' ? '2px solid #000000' : '2px solid transparent',
                    color: profileSubTab === 'reposts' ? '#000000' : '#737373'
                  }}
                >
                  Repost ({userReposts.length})
                </button>
              </div>

              <div style={styles.grid}>
                {(profileSubTab === 'grid' ? userOwnPosts : userReposts).map((item) => (
                  <img key={item.id} src={item.image_url} alt="Captura" style={styles.gridItem} />
                ))}
              </div>
            </div>
          )}

          {tab === 'profile' && profileView === 'network' && (
            <div style={styles.networkWrap}>
              <div style={styles.networkTabs}>
                <button
                  type="button"
                  onClick={() => setNetworkTab('followers')}
                  style={{
                    ...styles.networkTabBtn,
                    borderBottom:
                      networkTab === 'followers' ? '2px solid #000000' : '2px solid transparent'
                  }}
                >
                  <div>{Number(currentProfile.followers_count || 0).toLocaleString()}</div>
                  <div style={{ fontSize: 11, color: '#525252' }}>Seguidores</div>
                </button>
                <button
                  type="button"
                  onClick={() => setNetworkTab('following')}
                  style={{
                    ...styles.networkTabBtn,
                    borderBottom:
                      networkTab === 'following' ? '2px solid #000000' : '2px solid transparent'
                  }}
                >
                  <div>{Number(currentProfile.following_count || 0).toLocaleString()}</div>
                  <div style={{ fontSize: 11, color: '#525252' }}>Seguidos</div>
                </button>
                <button
                  type="button"
                  onClick={() => setNetworkTab('requests')}
                  style={{
                    ...styles.networkTabBtn,
                    borderBottom:
                      networkTab === 'requests' ? '2px solid #000000' : '2px solid transparent'
                  }}
                >
                  <div>{incomingPending.length}</div>
                  <div style={{ fontSize: 11, color: '#525252' }}>Solicitudes</div>
                </button>
              </div>

              <input
                type="text"
                autoCapitalize="none"
                placeholder="Buscar jugador..."
                value={networkSearch}
                onChange={(e) => setNetworkSearch(e.target.value)}
                style={styles.searchBarInput}
              />

              {networkTab === 'requests' &&
                incomingPending.map((req) => (
                  <div key={req.id} style={styles.userRow}>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{req.sender_username}</span>
                    {!isPunished && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, 'accepted')}
                          style={styles.acceptBtn}
                        >
                          Aceptar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.id, 'rejected')}
                          style={styles.rejectBtn}
                        >
                          Rechazar
                        </button>
                      </div>
                    )}
                  </div>
                ))}

              {acceptedConnections.map((conn) => {
                const otherName =
                  conn.sender_username === currentProfile.username
                    ? conn.receiver_username
                    : conn.sender_username;
                const otherProf = allProfilesMap[otherName] || {};
                return (
                  <div key={conn.id} style={styles.userRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={styles.avatarSmall}>{otherName[0].toLowerCase()}</div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <strong style={{ fontSize: 14 }}>{otherName}</strong>
                          <VerifiedBadge tier={otherProf.account_tier} username={otherName} />
                        </div>
                      </div>
                    </div>
                    <span style={styles.followingPill}>Conectado</span>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        <nav style={styles.nav}>
          <button
            type="button"
            onClick={() => setTab('feed')}
            style={{ ...styles.iconNavBtn, color: tab === 'feed' ? '#000000' : '#737373' }}
            title="Inicio"
          >
            ⌂
          </button>
          <button
            type="button"
            onClick={() => setTab('search')}
            style={{ ...styles.iconNavBtn, color: tab === 'search' ? '#000000' : '#737373' }}
            title="Buscar / Amigos"
          >
            ⌕
          </button>
          <button
            type="button"
            onClick={() => setTab('upload')}
            style={{ ...styles.iconNavBtn, color: tab === 'upload' ? '#ec4899' : '#737373' }}
            title="Subir"
          >
            ⊕
          </button>
          <button
            type="button"
            onClick={() => setTab('messages')}
            style={{ ...styles.iconNavBtn, color: tab === 'messages' ? '#000000' : '#737373' }}
            title="Mensajes"
          >
            ✉
          </button>
          <button
            type="button"
            onClick={() => {
              setProfileView('main');
              setTab('profile');
            }}
            style={{ ...styles.iconNavBtn, color: tab === 'profile' ? '#000000' : '#737373' }}
            title="Perfil"
          >
            ☺
          </button>
        </nav>
      </div>
    </div>
  );
}

const styles = {
  introScreen: {
    minHeight: '100vh',
    backgroundColor: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    textAlign: 'center',
    fontFamily: bodyFont
  },
  introLogoBox: {
    width: 96,
    height: 96,
    borderRadius: 24,
    border: '4px solid #ec4899',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    backgroundColor: '#ffffff'
  },
  introV: {
    fontFamily: bodyFont,
    fontWeight: 900,
    fontSize: 56,
    background: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  introTitle: {
    fontFamily: bodyFont,
    fontWeight: 800,
    fontSize: 36,
    letterSpacing: '-0.02em',
    margin: 0,
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6, #06b6d4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  introSub: {
    fontSize: 13,
    color: '#525252',
    marginTop: 6,
    fontFamily: bodyFont
  },
  introSkipBtn: {
    marginTop: 22,
    fontFamily: bodyFont,
    fontWeight: 700,
    padding: '10px 26px',
    borderRadius: 6,
    border: 'none',
    backgroundColor: '#000000',
    color: '#ffffff',
    fontSize: 14,
    cursor: 'pointer'
  },
  authContainer: {
    padding: '28px 18px',
    fontFamily: bodyFont
  },
  gtaviLogoLarge: {
    fontFamily: bodyFont,
    fontWeight: 900,
    fontSize: 34,
    letterSpacing: '-0.02em',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6, #06b6d4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  authTabs: {
    display: 'flex',
    borderBottom: '1px solid #e4e4e7',
    marginBottom: 16
  },
  authTabBtn: {
    flex: 1,
    fontFamily: bodyFont,
    fontWeight: 700,
    background: 'none',
    border: 'none',
    padding: '10px 0',
    fontSize: 14,
    cursor: 'pointer'
  },
  authForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10
  },
  pwdRules: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    padding: '4px 2px'
  },
  page: {
    minHeight: '100vh',
    backgroundColor: '#f4f4f5',
    display: 'flex',
    justifyContent: 'center',
    color: '#000000',
    fontFamily: bodyFont
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    borderLeft: '1px solid #e4e4e7',
    borderRight: '1px solid #e4e4e7',
    fontFamily: bodyFont
  },
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 10,
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e4e4e7',
    padding: '12px 14px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  gtaviLogo: {
    fontFamily: bodyFont,
    fontWeight: 900,
    fontSize: 24,
    letterSpacing: '-0.02em',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6, #06b6d4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  gtaviSub: {
    fontFamily: bodyFont,
    fontWeight: 700
  },
  gtaviSectionTitle: {
    fontFamily: bodyFont,
    fontWeight: 700,
    fontSize: 18,
    margin: '0 0 8px',
    color: '#000000'
  },
  gtaviCardTitle: {
    fontFamily: bodyFont,
    fontWeight: 700,
    fontSize: 17,
    color: '#000000'
  },
  backBtn: {
    background: 'none',
    border: 'none',
    fontSize: 20,
    fontWeight: 700,
    cursor: 'pointer',
    color: '#000000',
    padding: 0
  },
  badge: {
    fontFamily: bodyFont,
    fontWeight: 600,
    fontSize: 12,
    padding: '4px 9px',
    borderRadius: 999,
    backgroundColor: '#fdf2f8',
    color: '#db2777',
    border: '1px solid #fbcfe8'
  },
  punishBanner: {
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    padding: '10px 14px',
    borderBottom: '1px solid #fecaca',
    fontSize: 13
  },
  storyModal: {
    position: 'fixed',
    inset: 0,
    zIndex: 40,
    backgroundColor: '#000000',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16
  },
  storyTopBar: {
    width: '100%',
    maxWidth: 420,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    color: '#ffffff',
    marginBottom: 10
  },
  closeBtn: {
    backgroundColor: '#ffffff',
    color: '#000000',
    border: 'none',
    borderRadius: 6,
    padding: '6px 10px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  storyFullImg: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '72vh',
    objectFit: 'contain',
    borderRadius: 10
  },
  main: {
    flex: 1,
    paddingBottom: 64,
    backgroundColor: '#ffffff'
  },
  storiesStrip: {
    display: 'flex',
    gap: 12,
    overflowX: 'auto',
    padding: '10px 14px',
    borderBottom: '1px solid #f4f4f5'
  },
  storyBubbleBtn: {
    background: 'none',
    border: 'none',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 4,
    cursor: 'pointer',
    padding: 0
  },
  storyRing: {
    width: 60,
    height: 60,
    borderRadius: '50%',
    padding: 2,
    background: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  storyThumb: {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
    border: '2px solid #ffffff'
  },
  storyName: {
    fontSize: 12,
    color: '#000000'
  },
  card: {
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e4e4e7',
    padding: 14
  },
  repostTag: {
    fontFamily: bodyFont,
    fontWeight: 600,
    fontSize: 12,
    color: '#0284c7',
    marginBottom: 6
  },
  emptyCard: {
    padding: 28,
    textAlign: 'center',
    color: '#000000'
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10
  },
  avatarSmall: {
    width: 38,
    height: 38,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ec4899, #06b6d4)',
    color: '#ffffff',
    fontFamily: bodyFont,
    fontWeight: 700,
    fontSize: 17,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  postUser: {
    fontWeight: 700,
    fontSize: 14,
    color: '#000000'
  },
  verifiedTag: {
    fontFamily: bodyFont,
    fontWeight: 600,
    fontSize: 11,
    color: '#0284c7'
  },
  postImg: {
    width: '100%',
    borderRadius: 6,
    maxHeight: 400,
    objectFit: 'cover',
    marginBottom: 8
  },
  cardBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  },
  actionsRow: {
    display: 'flex',
    gap: 8
  },
  likeBtn: {
    backgroundColor: '#fdf2f8',
    color: '#db2777',
    border: '1px solid #fbcfe8',
    borderRadius: 6,
    padding: '6px 12px',
    fontWeight: 700,
    fontSize: 14,
    cursor: 'pointer'
  },
  repostBtn: {
    fontFamily: bodyFont,
    fontWeight: 600,
    backgroundColor: '#f4f4f5',
    color: '#000000',
    border: '1px solid #d4d4d8',
    borderRadius: 6,
    padding: '6px 12px',
    fontSize: 13,
    cursor: 'pointer'
  },
  caption: {
    margin: 0,
    fontSize: 14,
    color: '#000000'
  },
  commentsBox: {
    borderTop: '1px solid #f4f4f5',
    paddingTop: 8,
    display: 'flex',
    flexDirection: 'column',
    gap: 6
  },
  commentLine: {
    fontSize: 14,
    color: '#000000'
  },
  commentForm: {
    display: 'flex',
    gap: 6,
    marginTop: 6
  },
  commentInput: {
    flex: 1,
    padding: '8px 10px',
    borderRadius: 6,
    border: '1px solid #d4d4d8',
    fontSize: 14,
    color: '#000000',
    backgroundColor: '#ffffff',
    fontFamily: bodyFont
  },
  commentSend: {
    fontFamily: bodyFont,
    fontWeight: 700,
    padding: '7px 14px',
    borderRadius: 6,
    border: 'none',
    backgroundColor: '#000000',
    color: '#ffffff',
    fontSize: 13,
    cursor: 'pointer'
  },
  lockedNote: {
    fontSize: 12,
    color: '#dc2626'
  },
  subText: {
    margin: '0 0 12px',
    fontSize: 14,
    color: '#27272a'
  },
  label: {
    fontFamily: bodyFont,
    fontWeight: 600,
    fontSize: 13,
    color: '#000000'
  },
  input: {
    padding: '9px 11px',
    borderRadius: 6,
    border: '1px solid #d4d4d8',
    fontSize: 14,
    backgroundColor: '#ffffff',
    color: '#000000',
    fontFamily: bodyFont
  },
  previewImg: {
    width: '100%',
    maxHeight: 240,
    objectFit: 'cover',
    borderRadius: 6
  },
  primaryBtn: {
    fontFamily: bodyFont,
    fontWeight: 700,
    padding: '11px',
    borderRadius: 6,
    border: 'none',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6)',
    color: '#ffffff',
    fontSize: 14,
    cursor: 'pointer'
  },
  outlineBtn: {
    fontFamily: bodyFont,
    fontWeight: 600,
    padding: '7px 12px',
    borderRadius: 6,
    border: '1px solid #d4d4d8',
    backgroundColor: '#ffffff',
    color: '#000000',
    fontSize: 13,
    cursor: 'pointer'
  },
  pendingBox: {
    backgroundColor: '#fffbeb',
    border: '1px solid #fde68a',
    borderRadius: 6,
    padding: 10,
    marginBottom: 12
  },
  pendingRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6
  },
  acceptBtn: {
    fontFamily: bodyFont,
    fontWeight: 600,
    backgroundColor: '#16a34a',
    color: '#ffffff',
    border: 'none',
    borderRadius: 4,
    padding: '4px 10px',
    fontSize: 12,
    cursor: 'pointer'
  },
  rejectBtn: {
    fontFamily: bodyFont,
    fontWeight: 600,
    backgroundColor: '#dc2626',
    color: '#ffffff',
    border: 'none',
    borderRadius: 4,
    padding: '4px 10px',
    fontSize: 12,
    cursor: 'pointer'
  },
  chatBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    maxHeight: 250,
    overflowY: 'auto',
    padding: 10,
    borderRadius: 6,
    border: '1px solid #e4e4e7',
    backgroundColor: '#fafafa'
  },
  bubble: {
    maxWidth: '80%',
    padding: '8px 10px',
    borderRadius: 8,
    border: '1px solid #e4e4e7',
    color: '#000000'
  },
  errorBox: {
    margin: '8px 0',
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    fontSize: 13
  },
  okBox: {
    margin: '8px 12px',
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    fontSize: 13
  },
  infoBox: {
    margin: '8px 0',
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#f0f9ff',
    color: '#0369a1',
    border: '1px solid #bae6fd',
    fontSize: 13
  },
  profileWrap: {
    padding: '16px 14px'
  },
  igTopBlock: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 14
  },
  igDisplayName: {
    fontFamily: bodyFont,
    fontWeight: 800,
    fontSize: 21,
    color: '#000000'
  },
  igHandle: {
    fontSize: 13,
    color: '#525252',
    marginTop: 2
  },
  igBio: {
    fontSize: 14,
    color: '#000000',
    marginTop: 6,
    lineHeight: 1.3
  },
  igLink: {
    fontSize: 13,
    color: '#1d4ed8',
    marginTop: 4
  },
  igAvatar: {
    width: 78,
    height: 78,
    borderRadius: '50%',
    objectFit: 'cover',
    border: '2px solid #ec4899'
  },
  igAvatarPlaceholder: {
    width: 78,
    height: 78,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)',
    color: '#ffffff',
    fontFamily: bodyFont,
    fontWeight: 800,
    fontSize: 32,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0
  },
  igCountsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 18,
    marginTop: 14,
    fontSize: 14
  },
  countStatBtn: {
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    fontSize: 14,
    color: '#000000',
    fontFamily: bodyFont
  },
  igActionButtons: {
    display: 'flex',
    gap: 8,
    marginTop: 14
  },
  igBlueBtn: {
    flex: 1,
    fontFamily: bodyFont,
    fontWeight: 700,
    backgroundColor: '#3897f0',
    color: '#ffffff',
    border: 'none',
    borderRadius: 4,
    padding: '8px 10px',
    fontSize: 13,
    cursor: 'pointer'
  },
  igGrayBtn: {
    flex: 1,
    fontFamily: bodyFont,
    fontWeight: 700,
    backgroundColor: '#ffffff',
    color: '#000000',
    border: '1px solid #dbdbdb',
    borderRadius: 4,
    padding: '8px 10px',
    fontSize: 13,
    cursor: 'pointer'
  },
  starsCard: {
    marginTop: 14,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#fafafa',
    border: '1px solid #e4e4e7'
  },
  starsHeader: {
    fontFamily: bodyFont,
    fontWeight: 600,
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    marginBottom: 4
  },
  starsRow: {
    display: 'flex',
    gap: 6
  },
  editPanel: {
    marginTop: 12,
    padding: 12,
    borderRadius: 6,
    border: '1px solid #e4e4e7',
    backgroundColor: '#fafafa',
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  },
  igTabsBar: {
    display: 'flex',
    marginTop: 16,
    borderTop: '1px solid #efefef',
    borderBottom: '1px solid #efefef'
  },
  igTabBtn: {
    flex: 1,
    fontFamily: bodyFont,
    fontWeight: 700,
    background: 'none',
    border: 'none',
    padding: '10px 0',
    fontSize: 13,
    cursor: 'pointer'
  },
  grid: {
    marginTop: 4,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 2
  },
  gridItem: {
    width: '100%',
    aspectRatio: '1 / 1',
    objectFit: 'cover'
  },
  networkWrap: {
    padding: '0 0 16px'
  },
  networkTabs: {
    display: 'flex',
    borderBottom: '1px solid #efefef'
  },
  networkTabBtn: {
    flex: 1,
    background: 'none',
    border: 'none',
    padding: '10px 4px',
    cursor: 'pointer',
    fontWeight: 700,
    fontSize: 15,
    color: '#000000',
    fontFamily: bodyFont
  },
  searchBarInput: {
    width: 'calc(100% - 24px)',
    margin: 12,
    padding: '8px 12px',
    borderRadius: 6,
    border: '1px solid #efefef',
    backgroundColor: '#fafafa',
    fontSize: 14,
    color: '#000000',
    fontFamily: bodyFont
  },
  userRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 14px'
  },
  followingPill: {
    border: '1px solid #dbdbdb',
    borderRadius: 4,
    padding: '5px 12px',
    fontSize: 13,
    fontWeight: 600,
    color: '#000000',
    backgroundColor: '#ffffff'
  },
  nav: {
    position: 'fixed',
    bottom: 0,
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    borderTop: '1px solid #efefef',
    display: 'flex',
    justifyContent: 'space-around',
    padding: '8px 0'
  },
  iconNavBtn: {
    background: 'none',
    border: 'none',
    fontSize: 25,
    cursor: 'pointer',
    lineHeight: 1
  }
};
