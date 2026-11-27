'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export default function VicetagramApp() {
  const [tab, setTab] = useState('feed'); // 'feed' | 'upload' | 'profile'
  const [username, setUsername] = useState('PLAYER_LUCIA_VC');
  const [profile, setProfile] = useState({
    username: 'PLAYER_LUCIA_VC',
    bio: 'Vice City Native. Street Racer & Crew Leader en GTA VI Online.',
    stars: 0,
    blocked_until: null
  });
  const [editingBio, setEditingBio] = useState(false);
  const [bioInput, setBioInput] = useState('');

  const [posts, setPosts] = useState([]);
  const [commentsMap, setCommentsMap] = useState({});
  const [commentInputs, setCommentInputs] = useState({});

  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [statusMsg, setStatusMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  const isPunished =
    profile.stars >= 6 &&
    profile.blocked_until &&
    new Date(profile.blocked_until) > new Date();

  useEffect(() => {
    loadProfile(username);
    loadFeed();
  }, [username]);

  async function loadProfile(user) {
    if (!user.trim()) return;
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('username', user.trim())
      .maybeSingle();

    if (data) {
      setProfile(data);
      setBioInput(data.bio || '');
    } else {
      const fresh = {
        username: user.trim(),
        bio: 'Jugador activo en GTA VI Online · Vice City',
        stars: 0,
        blocked_until: null
      };
      await supabase.from('profiles').insert([fresh]);
      setProfile(fresh);
      setBioInput(fresh.bio);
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

  function handleFileChange(e) {
    const selected = e.target.files?.[0];
    setStatusMsg(null);
    if (!selected) return;
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  }

  async function handlePublish(e) {
    e.preventDefault();
    if (isPunished) return;
    if (!file) {
      setStatusMsg({ type: 'error', text: 'Selecciona una captura real de GTA VI Online.' });
      return;
    }

    setLoading(true);
    setStatusMsg({ type: 'info', text: 'Analizando captura en el filtro Anti-IA...' });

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
        await loadProfile(username);
      } else {
        setStatusMsg({ type: 'ok', text: 'Captura verificada de GTA VI Online y publicada.' });
        setFile(null);
        setPreviewUrl('');
        setCaption('');
        await loadFeed();
        setTab('feed');
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: 'Error de conexión al verificar la imagen.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleLike(post) {
    const nextLikes = (post.likes || 0) + 1;
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: nextLikes } : p)));
    await supabase.from('posts').update({ likes: nextLikes }).eq('id', post.id);
  }

  async function handleAddComment(postId) {
    if (isPunished) return;
    const text = (commentInputs[postId] || '').trim();
    if (!text) return;

    const { data } = await supabase
      .from('comments')
      .insert([{ post_id: postId, username: username.trim(), content: text }])
      .select()
      .single();

    if (data) {
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] || []), data]
      }));
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    }
  }

  async function handleSaveBio() {
    if (isPunished) return;
    await supabase
      .from('profiles')
      .update({ bio: bioInput })
      .eq('username', profile.username);
    setProfile((prev) => ({ ...prev, bio: bioInput }));
    setEditingBio(false);
  }

  const userPosts = posts.filter((p) => p.username === profile.username);

  return (
    <div style={styles.page}>
      <div style={styles.phoneFrame}>
        <header style={styles.header}>
          <span style={styles.logo}>Vicetagram</span>
          <span style={styles.badge}>GTA VI ONLINE</span>
        </header>

        {isPunished && (
          <div style={styles.punishBanner}>
            <strong>6 ESTRELLAS · CASTIGO ACTIVO (1 MES)</strong>
            <div style={{ fontSize: 12, marginTop: 2 }}>
              Bloqueado hasta {new Date(profile.blocked_until).toLocaleDateString()}. No puedes publicar, editar ni comentar; solo dar Me gusta.
            </div>
          </div>
        )}

        <main style={styles.main}>
          {tab === 'feed' && (
            <div>
              {posts.length === 0 ? (
                <div style={styles.emptyCard}>
                  Aún no hay capturas de Vice City. Toca <strong>+ Subir</strong> abajo para compartir la primera captura real del juego.
                </div>
              ) : (
                posts.map((post) => (
                  <article key={post.id} style={styles.card}>
                    <div style={styles.cardHeader}>
                      <div style={styles.avatar}>{(post.username || 'V')[0].toUpperCase()}</div>
                      <div>
                        <div style={styles.postUser}>{post.username}</div>
                        <div style={styles.verifiedTag}>✓ Captura GTA VI Verificada</div>
                      </div>
                    </div>

                    {post.image_url && (
                      <img src={post.image_url} alt="Captura GTA VI" style={styles.postImg} />
                    )}

                    <div style={styles.cardBody}>
                      <button onClick={() => handleLike(post)} style={styles.likeBtn}>
                        ♥ {post.likes || 0} Me gusta
                      </button>

                      {post.content && (
                        <p style={styles.caption}>
                          <strong>{post.username}</strong> {post.content}
                        </p>
                      )}

                      <div style={styles.commentsBox}>
                        {(commentsMap[post.id] || []).map((c) => (
                          <div key={c.id} style={styles.commentLine}>
                            <strong>{c.username}:</strong> {c.content}
                          </div>
                        ))}

                        {!isPunished ? (
                          <div style={styles.commentForm}>
                            <input
                              type="text"
                              placeholder="Añade un comentario..."
                              value={commentInputs[post.id] || ''}
                              onChange={(e) =>
                                setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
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
                          <div style={styles.lockedNote}>Comentarios deshabilitados por castigo de 6 estrellas.</div>
                        )}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {tab === 'upload' && (
            <div style={styles.card}>
              <h2 style={styles.sectionTitle}>Subir captura de GTA VI Online</h2>
              <p style={styles.subText}>
                Solo se permiten capturas reales del juego. Todo archivo generado o editado con IA será rechazado y sumará 1 estrella de advertencia.
              </p>

              {isPunished ? (
                <div style={styles.errorBox}>
                  Tienes 6 estrellas activas. No puedes subir publicaciones durante el mes de castigo.
                </div>
              ) : (
                <form onSubmit={handlePublish} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <label style={styles.label}>Personaje / Usuario</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    style={styles.input}
                  />

                  <label style={styles.label}>Captura de pantalla (PNG, JPG, WEBP)</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleFileChange}
                    style={styles.input}
                  />

                  {previewUrl && (
                    <img src={previewUrl} alt="Vista previa" style={styles.previewImg} />
                  )}

                  <label style={styles.label}>Descripción</label>
                  <textarea
                    rows={3}
                    placeholder="Ej: Patrullando Ocean Drive con la crew #ViceCity"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    style={styles.input}
                  />

                  <button type="submit" disabled={loading} style={styles.primaryBtn}>
                    {loading ? 'Verificando captura...' : 'Verificar y Publicar'}
                  </button>
                </form>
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
            </div>
          )}

          {tab === 'profile' && (
            <div style={styles.card}>
              <div style={styles.profileTop}>
                <div style={styles.avatarLarge}>{(profile.username || 'V')[0].toUpperCase()}</div>
                <div style={{ flex: 1 }}>
                  <div style={styles.profileName}>{profile.username}</div>
                  <div style={styles.statsRow}>
                    <span><strong>{userPosts.length}</strong> capturas</span>
                    <span><strong>{profile.stars}/6</strong> estrellas</span>
                  </div>
                </div>
              </div>

              <div style={styles.starsCard}>
                <div style={styles.starsHeader}>
                  <span>Historial de comportamiento</span>
                  <span style={{ fontWeight: 700, color: profile.stars >= 6 ? '#dc2626' : '#d97706' }}>
                    {profile.stars >= 6
                      ? '6ª Estrella: Castigo 1 mes'
                      : `${profile.stars} de 5 advertencias`}
                  </span>
                </div>
                <div style={styles.starsRow}>
                  {[1, 2, 3, 4, 5, 6].map((starNum) => {
                    const active = starNum <= profile.stars;
                    const isSixth = starNum === 6;
                    return (
                      <span
                        key={starNum}
                        style={{
                          fontSize: 24,
                          color: !active
                            ? '#cbd5e1'
                            : isSixth
                            ? '#dc2626'
                            : '#f59e0b'
                        }}
                      >
                        ★
                      </span>
                    );
                  })}
                </div>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                  5 estrellas = advertencias · 6ª estrella = bloqueo de 1 mes (solo Me gusta).
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                {editingBio && !isPunished ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <textarea
                      rows={2}
                      value={bioInput}
                      onChange={(e) => setBioInput(e.target.value)}
                      style={styles.input}
                    />
                    <button onClick={handleSaveBio} style={styles.primaryBtn}>
                      Guardar perfil
                    </button>
                  </div>
                ) : (
                  <div>
                    <p style={{ fontSize: 14, color: '#334155', margin: '0 0 8px' }}>{profile.bio}</p>
                    {!isPunished && (
                      <button onClick={() => setEditingBio(true)} style={styles.secondaryBtn}>
                        Editar perfil
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div style={styles.grid}>
                {userPosts.map((p) => (
                  <img key={p.id} src={p.image_url} alt="Post" style={styles.gridItem} />
                ))}
              </div>
            </div>
          )}
        </main>

        <nav style={styles.nav}>
          <button
            onClick={() => setTab('feed')}
            style={{ ...styles.navBtn, color: tab === 'feed' ? '#ec4899' : '#64748b' }}
          >
            Inicio
          </button>
          <button
            onClick={() => setTab('upload')}
            style={{ ...styles.navBtn, color: tab === 'upload' ? '#ec4899' : '#64748b' }}
          >
            + Subir
          </button>
          <button
            onClick={() => setTab('profile')}
            style={{ ...styles.navBtn, color: tab === 'profile' ? '#ec4899' : '#64748b' }}
          >
            Perfil
          </button>
        </nav>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    backgroundColor: '#f1f5f9',
    display: 'flex',
    justifyContent: 'center',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    color: '#0f172a'
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    borderLeft: '1px solid #e2e8f0',
    borderRight: '1px solid #e2e8f0'
  },
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 10,
    backgroundColor: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    padding: '14px 16px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  logo: {
    fontSize: 22,
    fontWeight: 800,
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6, #06b6d4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  badge: {
    fontSize: 11,
    fontWeight: 700,
    padding: '4px 8px',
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
  main: {
    flex: 1,
    padding: '12px 12px 76px',
    backgroundColor: '#f8fafc'
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    border: '1px solid #e2e8f0',
    marginBottom: 14,
    overflow: 'hidden',
    padding: 14
  },
  emptyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    border: '1px solid #e2e8f0',
    padding: 24,
    textAlign: 'center',
    color: '#475569',
    fontSize: 14
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ec4899, #06b6d4)',
    color: '#fff',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  postUser: {
    fontWeight: 700,
    fontSize: 14
  },
  verifiedTag: {
    fontSize: 11,
    color: '#0284c7',
    fontWeight: 600
  },
  postImg: {
    width: '100%',
    borderRadius: 10,
    maxHeight: 420,
    objectFit: 'cover',
    marginBottom: 10
  },
  cardBody: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8
  },
  likeBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#fdf2f8',
    color: '#db2777',
    border: '1px solid #fbcfe8',
    borderRadius: 8,
    padding: '6px 12px',
    fontWeight: 700,
    fontSize: 13,
    cursor: 'pointer'
  },
  caption: {
    margin: 0,
    fontSize: 14,
    lineHeight: 1.4
  },
  commentsBox: {
    borderTop: '1px solid #f1f5f9',
    paddingTop: 8,
    display: 'flex',
    flexDirection: 'column',
    gap: 6
  },
  commentLine: {
    fontSize: 13,
    color: '#334155'
  },
  commentForm: {
    display: 'flex',
    gap: 6,
    marginTop: 4
  },
  commentInput: {
    flex: 1,
    padding: '7px 10px',
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    fontSize: 13
  },
  commentSend: {
    padding: '7px 12px',
    borderRadius: 8,
    border: 'none',
    backgroundColor: '#0f172a',
    color: '#fff',
    fontWeight: 600,
    fontSize: 12,
    cursor: 'pointer'
  },
  lockedNote: {
    fontSize: 12,
    color: '#dc2626',
    fontStyle: 'italic'
  },
  sectionTitle: {
    margin: '0 0 6px',
    fontSize: 18,
    fontWeight: 800
  },
  subText: {
    margin: '0 0 14px',
    fontSize: 13,
    color: '#475569'
  },
  label: {
    fontSize: 12,
    fontWeight: 700,
    color: '#334155'
  },
  input: {
    padding: '10px 12px',
    borderRadius: 10,
    border: '1px solid #cbd5e1',
    fontSize: 14,
    backgroundColor: '#ffffff',
    color: '#0f172a'
  },
  previewImg: {
    width: '100%',
    maxHeight: 260,
    objectFit: 'cover',
    borderRadius: 10,
    border: '1px solid #e2e8f0'
  },
  primaryBtn: {
    padding: '12px',
    borderRadius: 10,
    border: 'none',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6)',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: 14,
    cursor: 'pointer'
  },
  secondaryBtn: {
    padding: '8px 14px',
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontWeight: 600,
    fontSize: 13,
    cursor: 'pointer'
  },
  errorBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    fontSize: 13
  },
  okBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    fontSize: 13
  },
  infoBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f0f9ff',
    color: '#0369a1',
    border: '1px solid #bae6fd',
    fontSize: 13
  },
  profileTop: {
    display: 'flex',
    alignItems: 'center',
    gap: 14
  },
  avatarLarge: {
    width: 60,
    height: 60,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)',
    color: '#fff',
    fontSize: 24,
    fontWeight: 800,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileName: {
    fontSize: 17,
    fontWeight: 800
  },
  statsRow: {
    display: 'flex',
    gap: 14,
    fontSize: 13,
    color: '#475569',
    marginTop: 4
  },
  starsCard: {
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0'
  },
  starsHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
    marginBottom: 4
  },
  starsRow: {
    display: 'flex',
    gap: 6
  },
  grid: {
    marginTop: 16,
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 4
  },
  gridItem: {
    width: '100%',
    aspectRatio: '1 / 1',
    objectFit: 'cover',
    borderRadius: 6
  },
  nav: {
    position: 'fixed',
    bottom: 0,
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    borderTop: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'space-around',
    padding: '12px 0'
  },
  navBtn: {
    background: 'none',
    border: 'none',
    fontSize: 14,
    fontWeight: 700,
    cursor: 'pointer'
  }
};
