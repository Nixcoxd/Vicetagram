'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

export default function VicetagramApp() {
  const [tab, setTab] = useState('feed'); // 'feed' | 'messages' | 'upload' | 'profile'
  const [profileSubTab, setProfileSubTab] = useState('posts'); // 'posts' | 'reposts'

  const [username, setUsername] = useState('PLAYER_LUCIA_VC');
  const [profile, setProfile] = useState({
    username: 'PLAYER_LUCIA_VC',
    bio: 'Vice City Native · Street Racer en GTA VI Online',
    avatar_url: '',
    account_tier: 'basic',
    stars: 0,
    blocked_until: null
  });

  const [editingProfile, setEditingProfile] = useState(false);
  const [bioInput, setBioInput] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [tierInput, setTierInput] = useState('basic');

  const [posts, setPosts] = useState([]);
  const [stories, setStories] = useState([]);
  const [activeStory, setActiveStory] = useState(null);
  const [storyFile, setStoryFile] = useState(null);
  const [storyCaption, setStoryCaption] = useState('');

  const [commentsMap, setCommentsMap] = useState({});
  const [commentInputs, setCommentInputs] = useState({});

  const [targetUser, setTargetUser] = useState('PLAYER_JASON_VC');
  const [friendRequests, setFriendRequests] = useState([]);
  const [messages, setMessages] = useState([]);
  const [chatText, setChatText] = useState('');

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
    syncAll(username);
  }, [username]);

  async function syncAll(activeUser) {
    if (!activeUser.trim()) return;
    await loadProfile(activeUser.trim());
    await loadFeed();
    await loadStories();
    await loadFriendsAndMessages(activeUser.trim());
  }

  async function loadProfile(user) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('username', user)
      .maybeSingle();

    if (data) {
      setProfile(data);
      setBioInput(data.bio || '');
      setTierInput(data.account_tier || 'basic');
    } else {
      const fresh = {
        username: user,
        bio: 'Jugador activo en GTA VI Online · Vice City',
        avatar_url: '',
        account_tier: 'basic',
        stars: 0,
        blocked_until: null
      };
      await supabase.from('profiles').insert([fresh]);
      setProfile(fresh);
      setBioInput(fresh.bio);
      setTierInput('basic');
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
    const ext = mediaFile.name?.split('.').pop() || 'jpg';
    const cleanUser = username.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
    const path = `${prefixFolder}/${cleanUser}_${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from('captures')
      .upload(path, mediaFile, { contentType: mediaFile.type, upsert: false });

    if (error) throw new Error(error.message);

    const { data } = supabase.storage.from('captures').getPublicUrl(path);
    return data.publicUrl;
  }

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
        await loadProfile(username.trim());
      } else {
        setStatusMsg({ type: 'ok', text: 'Captura publicada en el feed de Vicetagram.' });
        setFile(null);
        setPreviewUrl('');
        setCaption('');
        await loadFeed();
        setTab('feed');
      }
    } catch {
      setStatusMsg({ type: 'error', text: 'Error de conexión al verificar la captura.' });
    } finally {
      setLoading(false);
    }
  }

  async function handlePublishStory(e) {
    e.preventDefault();
    if (isPunished || !storyFile) return;

    try {
      const mediaUrl = await uploadMediaToCaptures(storyFile, 'stories');
      await supabase.from('stories').insert([
        {
          username: username.trim(),
          media_url: mediaUrl,
          caption: storyCaption.trim()
        }
      ]);
      setStoryFile(null);
      setStoryCaption('');
      await loadStories();
    } catch (err) {
      setStatusMsg({ type: 'error', text: `Error en historia: ${err.message}` });
    }
  }

  async function handleLike(post) {
    const nextLikes = (post.likes || 0) + 1;
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, likes: nextLikes } : p)));
    await supabase.from('posts').update({ likes: nextLikes }).eq('id', post.id);
  }

  async function handleRepost(post) {
    if (isPunished) return;
    const { data } = await supabase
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

    if (data) {
      setPosts((prev) => [data, ...prev]);
    }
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

  async function handleSendFriendRequest() {
    if (isPunished) return;
    const cleanTarget = targetUser.trim();
    if (!cleanTarget || cleanTarget === username.trim()) return;

    await supabase.from('friend_requests').insert([
      {
        sender_username: username.trim(),
        receiver_username: cleanTarget,
        status: 'accepted'
      }
    ]);
    await loadFriendsAndMessages(username.trim());
  }

  async function handleRespondRequest(reqId, nextStatus) {
    if (isPunished) return;
    await supabase
      .from('friend_requests')
      .update({ status: nextStatus })
      .eq('id', reqId);
    await loadFriendsAndMessages(username.trim());
  }

  async function handleSendMessage(e) {
    e.preventDefault();
    if (isPunished) return;
    const cleanTarget = targetUser.trim();
    if (!cleanTarget || !chatText.trim()) return;

    const { data } = await supabase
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

    if (data) {
      setMessages((prev) => [...prev, data]);
      setChatText('');
    }
  }

  async function handleSaveProfile() {
    if (isPunished) return;
    let nextAvatar = profile.avatar_url || '';

    if (avatarFile) {
      try {
        nextAvatar = await uploadMediaToCaptures(avatarFile, 'avatars');
      } catch (err) {
        setStatusMsg({ type: 'error', text: `Error en foto de perfil: ${err.message}` });
        return;
      }
    }

    const updated = {
      bio: bioInput,
      avatar_url: nextAvatar,
      account_tier: tierInput
    };

    await supabase
      .from('profiles')
      .update(updated)
      .eq('username', profile.username);

    setProfile((prev) => ({ ...prev, ...updated }));
    setAvatarFile(null);
    setEditingProfile(false);
  }

  const acceptedFriends = friendRequests.filter((r) => r.status === 'accepted');
  const incomingPending = friendRequests.filter(
    (r) => r.receiver_username === profile.username && r.status === 'pending'
  );

  const userOwnPosts = posts.filter(
    (p) => p.username === profile.username && !p.reposted_by
  );
  const userReposts = posts.filter((p) => p.reposted_by === profile.username);

  const conversationList = messages.filter(
    (m) =>
      (m.sender_username === profile.username && m.receiver_username === targetUser.trim()) ||
      (m.sender_username === targetUser.trim() && m.receiver_username === profile.username)
  );

  return (
    <div style={styles.page}>
      <div style={styles.phoneFrame}>
        {/* Header tipo Instagram en tono claro GTA VI */}
        <header style={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={styles.logo}>Vicetagram</span>
            <span style={styles.tierPill}>
              {profile.account_tier === 'premium' ? '★ PREMIUM' : 'BÁSICA'}
            </span>
          </div>
          <span style={styles.badge}>GTA VI ONLINE</span>
        </header>

        {/* Castigo 6 estrellas (1 mes: solo Me gusta) */}
        {isPunished && (
          <div style={styles.punishBanner}>
            <strong>6 ESTRELLAS · CASTIGO ACTIVO (1 MES)</strong>
            <div style={{ fontSize: 12, marginTop: 2 }}>
              Bloqueado hasta {new Date(profile.blocked_until).toLocaleDateString()}. Solo puedes dar Me gusta.
            </div>
          </div>
        )}

        {/* Visor de historia abierta */}
        {activeStory && (
          <div style={styles.storyModal}>
            <div style={styles.storyTopBar}>
              <strong>{activeStory.username}</strong>
              <button onClick={() => setActiveStory(null)} style={styles.closeBtn}>
                Cerrar ✕
              </button>
            </div>
            <img src={activeStory.media_url} alt="Historia" style={styles.storyFullImg} />
            {activeStory.caption && (
              <p style={{ color: '#fff', fontSize: 14, marginTop: 10 }}>{activeStory.caption}</p>
            )}
          </div>
        )}

        <main style={styles.main}>
          {/* FEED */}
          {tab === 'feed' && (
            <div>
              {/* Barra de Historias */}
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
                    <span style={styles.storyName}>{st.username.slice(0, 10)}</span>
                  </button>
                ))}
              </div>

              {posts.length === 0 ? (
                <div style={styles.emptyCard}>
                  Aún no hay capturas en Vicetagram. Toca <strong>+ Subir</strong> para publicar la primera.
                </div>
              ) : (
                posts.map((post) => (
                  <article key={post.id} style={styles.card}>
                    {post.reposted_by && (
                      <div style={styles.repostTag}>↻ Reposteado por {post.reposted_by}</div>
                    )}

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
                      <div style={styles.actionsRow}>
                        <button onClick={() => handleLike(post)} style={styles.likeBtn}>
                          ♥ {post.likes || 0} Me gusta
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
                          <div style={styles.lockedNote}>Comentarios bloqueados por 6 estrellas.</div>
                        )}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* MENSAJES Y AMIGOS */}
          {tab === 'messages' && (
            <div style={styles.card}>
              <h2 style={styles.sectionTitle}>Amigos y Mensajes</h2>

              <label style={styles.label}>Jugador destino</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
                <input
                  type="text"
                  value={targetUser}
                  onChange={(e) => setTargetUser(e.target.value)}
                  style={{ ...styles.input, flex: 1 }}
                />
                {!isPunished && (
                  <button onClick={handleSendFriendRequest} style={styles.secondaryBtn}>
                    Seguir / Amigo
                  </button>
                )}
              </div>

              {incomingPending.length > 0 && (
                <div style={styles.pendingBox}>
                  <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 6 }}>
                    Solicitudes pendientes:
                  </div>
                  {incomingPending.map((req) => (
                    <div key={req.id} style={styles.pendingRow}>
                      <span style={{ fontSize: 13 }}>{req.sender_username}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => handleRespondRequest(req.id, 'accepted')}
                          style={styles.acceptBtn}
                        >
                          Aceptar
                        </button>
                        <button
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

              <div style={styles.chatBox}>
                {conversationList.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    Sin mensajes con {targetUser}. Escribe el primero abajo.
                  </div>
                ) : (
                  conversationList.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        ...styles.bubble,
                        alignSelf: m.sender_username === profile.username ? 'flex-end' : 'flex-start',
                        backgroundColor:
                          m.sender_username === profile.username ? '#fdf2f8' : '#f1f5f9'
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
                    placeholder={`Mensaje para ${targetUser}...`}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    style={styles.commentInput}
                  />
                  <button type="submit" style={styles.primaryBtnSmall}>
                    Enviar
                  </button>
                </form>
              ) : (
                <div style={styles.lockedNote}>Mensajes bloqueados por castigo de 6 estrellas.</div>
              )}
            </div>
          )}

          {/* SUBIR CAPTURA O HISTORIA */}
          {tab === 'upload' && (
            <div>
              <div style={styles.card}>
                <h2 style={styles.sectionTitle}>Publicar captura en el Feed</h2>
                <p style={styles.subText}>
                  Filtro Anti-IA activo. Si se detecta IA, se suma 1 estrella de advertencia (en la 6ª estrella castigo de 1 mes).
                </p>

                {isPunished ? (
                  <div style={styles.errorBox}>
                    Cuenta bloqueada por 6 estrellas durante 1 mes. Solo puedes dar Me gusta.
                  </div>
                ) : (
                  <form onSubmit={handlePublishPost} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <label style={styles.label}>Usuario activo</label>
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
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      style={styles.input}
                    />

                    <button type="submit" disabled={loading} style={styles.primaryBtn}>
                      {loading ? 'Verificando...' : 'Verificar y Publicar'}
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

              {!isPunished && (
                <div style={styles.card}>
                  <h3 style={styles.sectionTitle}>Subir Historia</h3>
                  <form onSubmit={handlePublishStory} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setStoryFile(e.target.files?.[0] || null)}
                      style={styles.input}
                    />
                    <input
                      type="text"
                      placeholder="Texto breve de historia..."
                      value={storyCaption}
                      onChange={(e) => setStoryCaption(e.target.value)}
                      style={styles.input}
                    />
                    <button type="submit" style={styles.secondaryBtn}>
                      Publicar Historia
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* PERFIL ESTILO INSTAGRAM */}
          {tab === 'profile' && (
            <div style={styles.card}>
              <div style={styles.profileTop}>
                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="Avatar" style={styles.avatarImg} />
                ) : (
                  <div style={styles.avatarLarge}>{(profile.username || 'V')[0].toUpperCase()}</div>
                )}

                <div style={{ flex: 1 }}>
                  <div style={styles.profileName}>{profile.username}</div>
                  <div style={styles.statsRow}>
                    <span><strong>{userOwnPosts.length}</strong> posts</span>
                    <span><strong>{acceptedFriends.length}</strong> amigos/seguidores</span>
                    <span><strong>{profile.stars}/6</strong> ★</span>
                  </div>
                </div>
              </div>

              {/* 6 Estrellas de comportamiento */}
              <div style={styles.starsCard}>
                <div style={styles.starsHeader}>
                  <span>Nivel de comportamiento</span>
                  <span style={{ fontWeight: 700, color: profile.stars >= 6 ? '#dc2626' : '#d97706' }}>
                    {profile.stars >= 6
                      ? '6ª Estrella: Castigo 1 mes'
                      : `${profile.stars} de 5 advertencias`}
                  </span>
                </div>
                <div style={styles.starsRow}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <span
                      key={n}
                      style={{
                        fontSize: 22,
                        color: n > profile.stars ? '#cbd5e1' : n === 6 ? '#dc2626' : '#f59e0b'
                      }}
                    >
                      ★
                    </span>
                  ))}
                </div>
              </div>

              {!editingProfile ? (
                <div style={{ marginTop: 12 }}>
                  <p style={{ fontSize: 13, color: '#334155', margin: '0 0 8px' }}>{profile.bio}</p>
                  {!isPunished && (
                    <button onClick={() => setEditingProfile(true)} style={styles.secondaryBtn}>
                      Editar foto, bio y plan
                    </button>
                  )}
                </div>
              ) : (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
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
                    value={bioInput}
                    onChange={(e) => setBioInput(e.target.value)}
                    style={styles.input}
                  />

                  <label style={styles.label}>Tipo de cuenta</label>
                  <select
                    value={tierInput}
                    onChange={(e) => setTierInput(e.target.value)}
                    style={styles.input}
                  >
                    <option value="basic">Cuenta Básica</option>
                    <option value="premium">Cuenta Premium (★ VC)</option>
                  </select>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={handleSaveProfile} style={styles.primaryBtnSmall}>
                      Guardar cambios
                    </button>
                    <button onClick={() => setEditingProfile(false)} style={styles.secondaryBtn}>
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {/* Pestañas dentro del perfil: Capturas vs Reposteos */}
              <div style={styles.subTabs}>
                <button
                  onClick={() => setProfileSubTab('posts')}
                  style={{
                    ...styles.subTabBtn,
                    borderBottom: profileSubTab === 'posts' ? '2px solid #ec4899' : '2px solid transparent',
                    color: profileSubTab === 'posts' ? '#0f172a' : '#64748b'
                  }}
                >
                  Capturas ({userOwnPosts.length})
                </button>
                <button
                  onClick={() => setProfileSubTab('reposts')}
                  style={{
                    ...styles.subTabBtn,
                    borderBottom: profileSubTab === 'reposts' ? '2px solid #ec4899' : '2px solid transparent',
                    color: profileSubTab === 'reposts' ? '#0f172a' : '#64748b'
                  }}
                >
                  Reposteos ({userReposts.length})
                </button>
              </div>

              <div style={styles.grid}>
                {(profileSubTab === 'posts' ? userOwnPosts : userReposts).map((item) => (
                  <img key={item.id} src={item.image_url} alt="Item" style={styles.gridItem} />
                ))}
              </div>
            </div>
          )}
        </main>

        {/* Barra inferior */}
        <nav style={styles.nav}>
          <button
            onClick={() => setTab('feed')}
            style={{ ...styles.navBtn, color: tab === 'feed' ? '#ec4899' : '#64748b' }}
          >
            Inicio
          </button>
          <button
            onClick={() => setTab('messages')}
            style={{ ...styles.navBtn, color: tab === 'messages' ? '#ec4899' : '#64748b' }}
          >
            Mensajes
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
    padding: '12px 14px',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  logo: {
    fontSize: 21,
    fontWeight: 800,
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6, #06b6d4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  tierPill: {
    fontSize: 10,
    fontWeight: 800,
    padding: '3px 7px',
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
    color: '#334155',
    border: '1px solid #cbd5e1'
  },
  badge: {
    fontSize: 10,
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
  storyModal: {
    position: 'fixed',
    inset: 0,
    zIndex: 40,
    backgroundColor: '#0f172a',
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
    color: '#fff',
    marginBottom: 10
  },
  closeBtn: {
    backgroundColor: '#ffffff',
    color: '#0f172a',
    border: 'none',
    borderRadius: 8,
    padding: '6px 10px',
    fontWeight: 700,
    cursor: 'pointer'
  },
  storyFullImg: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '72vh',
    objectFit: 'contain',
    borderRadius: 12
  },
  main: {
    flex: 1,
    padding: '12px 12px 76px',
    backgroundColor: '#f8fafc'
  },
  storiesStrip: {
    display: 'flex',
    gap: 10,
    overflowX: 'auto',
    paddingBottom: 10,
    marginBottom: 10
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
    width: 58,
    height: 58,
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
    fontSize: 11,
    color: '#334155',
    fontWeight: 600
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    border: '1px solid #e2e8f0',
    marginBottom: 14,
    overflow: 'hidden',
    padding: 14
  },
  repostTag: {
    fontSize: 11,
    fontWeight: 700,
    color: '#0284c7',
    marginBottom: 6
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
    borderRadius: 8,
    padding: '6px 12px',
    fontWeight: 700,
    fontSize: 13,
    cursor: 'pointer'
  },
  repostBtn: {
    backgroundColor: '#f0f9ff',
    color: '#0369a1',
    border: '1px solid #bae6fd',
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
    marginTop: 6
  },
  commentInput: {
    flex: 1,
    padding: '8px 10px',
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
    fontSize: 17,
    fontWeight: 800
  },
  subText: {
    margin: '0 0 12px',
    fontSize: 13,
    color: '#475569'
  },
  label: {
    fontSize: 12,
    fontWeight: 700,
    color: '#334155'
  },
  input: {
    padding: '9px 11px',
    borderRadius: 10,
    border: '1px solid #cbd5e1',
    fontSize: 13,
    backgroundColor: '#ffffff',
    color: '#0f172a'
  },
  previewImg: {
    width: '100%',
    maxHeight: 240,
    objectFit: 'cover',
    borderRadius: 10
  },
  primaryBtn: {
    padding: '11px',
    borderRadius: 10,
    border: 'none',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6)',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: 14,
    cursor: 'pointer'
  },
  primaryBtnSmall: {
    padding: '8px 14px',
    borderRadius: 8,
    border: 'none',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6)',
    color: '#ffffff',
    fontWeight: 700,
    fontSize: 12,
    cursor: 'pointer'
  },
  secondaryBtn: {
    padding: '8px 12px',
    borderRadius: 8,
    border: '1px solid #cbd5e1',
    backgroundColor: '#f8fafc',
    color: '#0f172a',
    fontWeight: 600,
    fontSize: 12,
    cursor: 'pointer'
  },
  pendingBox: {
    backgroundColor: '#fffbeb',
    border: '1px solid #fde68a',
    borderRadius: 10,
    padding: 10,
    marginBottom: 10
  },
  pendingRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4
  },
  acceptBtn: {
    backgroundColor: '#16a34a',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    padding: '4px 8px',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer'
  },
  rejectBtn: {
    backgroundColor: '#dc2626',
    color: '#fff',
    border: 'none',
    borderRadius: 6,
    padding: '4px 8px',
    fontSize: 11,
    fontWeight: 700,
    cursor: 'pointer'
  },
  chatBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    maxHeight: 240,
    overflowY: 'auto',
    padding: 10,
    borderRadius: 10,
    border: '1px solid #e2e8f0',
    backgroundColor: '#f8fafc'
  },
  bubble: {
    maxWidth: '80%',
    padding: '8px 10px',
    borderRadius: 10,
    border: '1px solid #e2e8f0'
  },
  errorBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    fontSize: 13
  },
  okBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    fontSize: 13
  },
  infoBox: {
    marginTop: 10,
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
    gap: 12
  },
  avatarImg: {
    width: 58,
    height: 58,
    borderRadius: '50%',
    objectFit: 'cover',
    border: '2px solid #ec4899'
  },
  avatarLarge: {
    width: 58,
    height: 58,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)',
    color: '#fff',
    fontSize: 22,
    fontWeight: 800,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  profileName: {
    fontSize: 16,
    fontWeight: 800
  },
  statsRow: {
    display: 'flex',
    gap: 10,
    fontSize: 12,
    color: '#475569',
    marginTop: 4,
    flexWrap: 'wrap'
  },
  starsCard: {
    marginTop: 12,
    padding: 10,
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
  subTabs: {
    display: 'flex',
    marginTop: 14,
    borderBottom: '1px solid #e2e8f0'
  },
  subTabBtn: {
    flex: 1,
    background: 'none',
    border: 'none',
    padding: '8px 0',
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer'
  },
  grid: {
    marginTop: 12,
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
    fontSize: 13,
    fontWeight: 700,
    cursor: 'pointer'
  }
};
