'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);

const DEFAULT_NETWORK = [
  { username: 'jason_duval_vc', displayName: 'Jason Duval', status: 'following' },
  { username: 'lucia_caminos_vc', displayName: 'Lucia Caminos', status: 'following' },
  { username: 'cal_hampton_vc', displayName: 'Cal Hampton', status: 'follower' },
  { username: 'dre_vice_vc', displayName: 'Dre Vice', status: 'follower' },
  { username: 'raúl_bautista_vc', displayName: 'Raúl Bautista', status: 'following' }
];

export default function VicetagramApp() {
  const [tab, setTab] = useState('feed'); // 'feed' | 'search' | 'upload' | 'messages' | 'profile'
  const [profileView, setProfileView] = useState('main'); // 'main' | 'network'
  const [networkTab, setNetworkTab] = useState('followers'); // 'followers' | 'following' | 'requests'
  const [networkSearch, setNetworkSearch] = useState('');
  const [profileSubTab, setProfileSubTab] = useState('grid'); // 'grid' | 'reposts'

  const [username, setUsername] = useState('PLAYER_LUCIA_VC');
  const [profile, setProfile] = useState({
    username: 'PLAYER_LUCIA_VC',
    display_name: 'Lucia · Vice City',
    bio: 'Vice City Native · Street Racer en GTA VI Online',
    website: 'vicetagram.vc/lucia',
    avatar_url: '',
    account_tier: 'basic',
    followers_count: 1242,
    following_count: 398,
    stars: 0,
    blocked_until: null
  });

  const [editingProfile, setEditingProfile] = useState(false);
  const [displayNameInput, setDisplayNameInput] = useState('');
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

  const [networkList, setNetworkList] = useState(DEFAULT_NETWORK);
  const [targetUser, setTargetUser] = useState('jason_duval_vc');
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
      const merged = {
        display_name: data.display_name || user,
        website: data.website || 'vicetagram.vc',
        followers_count: data.followers_count ?? 1242,
        following_count: data.following_count ?? 398,
        ...data
      };
      setProfile(merged);
      setDisplayNameInput(merged.display_name);
      setBioInput(merged.bio || '');
      setWebsiteInput(merged.website || '');
      setTierInput(merged.account_tier || 'basic');
    } else {
      const fresh = {
        username: user,
        display_name: 'Vice Citizen',
        bio: 'Jugador activo en GTA VI Online · Leonida',
        website: 'vicetagram.vc',
        avatar_url: '',
        account_tier: 'basic',
        followers_count: 1242,
        following_count: 398,
        stars: 0,
        blocked_until: null
      };
      await supabase.from('profiles').insert([fresh]);
      setProfile(fresh);
      setDisplayNameInput(fresh.display_name);
      setBioInput(fresh.bio);
      setWebsiteInput(fresh.website);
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

  async function handleSendFriendRequest(customTarget) {
    if (isPunished) return;
    const cleanTarget = (customTarget || targetUser).trim();
    if (!cleanTarget || cleanTarget === username.trim()) return;

    await supabase.from('friend_requests').insert([
      {
        sender_username: username.trim(),
        receiver_username: cleanTarget,
        status: 'pending'
      }
    ]);

    setNetworkList((prev) => {
      const exists = prev.some((u) => u.username === cleanTarget);
      if (exists) {
        return prev.map((u) =>
          u.username === cleanTarget ? { ...u, status: 'following' } : u
        );
      }
      return [
        { username: cleanTarget, displayName: cleanTarget, status: 'following' },
        ...prev
      ];
    });

    const nextFollowing = (profile.following_count || 0) + 1;
    setProfile((prev) => ({ ...prev, following_count: nextFollowing }));
    await supabase
      .from('profiles')
      .update({ following_count: nextFollowing })
      .eq('username', profile.username);

    await loadFriendsAndMessages(username.trim());
  }

  async function handleRespondRequest(reqId, senderName, nextStatus) {
    if (isPunished) return;
    await supabase
      .from('friend_requests')
      .update({ status: nextStatus })
      .eq('id', reqId);

    if (nextStatus === 'accepted') {
      const nextFollowers = (profile.followers_count || 0) + 1;
      setProfile((prev) => ({ ...prev, followers_count: nextFollowers }));
      await supabase
        .from('profiles')
        .update({ followers_count: nextFollowers })
        .eq('username', profile.username);
      setNetworkList((prev) => [
        { username: senderName, displayName: senderName, status: 'follower' },
        ...prev
      ]);
    }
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
      display_name: displayNameInput.trim() || profile.username,
      bio: bioInput,
      website: websiteInput.trim(),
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

  const filteredNetwork = networkList.filter((item) => {
    const matchesQuery =
      item.username.toLowerCase().includes(networkSearch.toLowerCase()) ||
      item.displayName.toLowerCase().includes(networkSearch.toLowerCase());
    if (!matchesQuery) return false;
    if (networkTab === 'followers') return item.status === 'follower' || item.status === 'following';
    if (networkTab === 'following') return item.status === 'following';
    return true;
  });

  return (
    <div style={styles.page}>
      <div style={styles.phoneFrame}>
        {/* Header estilo Instagram con tipografía GTA VI */}
        <header style={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {tab === 'profile' && profileView === 'network' ? (
              <button
                onClick={() => setProfileView('main')}
                style={styles.backBtn}
                aria-label="Volver"
              >
                ←
              </button>
            ) : null}
            <span style={styles.gtaviLogo}>VICETAGRAM</span>
            <span style={styles.tierPill}>
              {profile.account_tier === 'premium' ? '★ PREMIUM VC' : 'BÁSICA'}
            </span>
          </div>
          <span style={styles.badge}>GTA VI ONLINE</span>
        </header>

        {/* Castigo 6 estrellas (1 mes bloqueado: solo Me gusta) */}
        {isPunished && (
          <div style={styles.punishBanner}>
            <strong style={styles.gtaviSub}>6 ESTRELLAS · CASTIGO ACTIVO (1 MES)</strong>
            <div style={{ fontSize: 12, marginTop: 2 }}>
              Bloqueado hasta {new Date(profile.blocked_until).toLocaleDateString()}. Solo puedes dar Me gusta.
            </div>
          </div>
        )}

        {/* Visor de Historia */}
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
          {/* FEED */}
          {tab === 'feed' && (
            <div>
              {/* Historias circulares */}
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
                  <div style={styles.gtaviCardTitle}>SIN CAPTURAS EN VICE CITY</div>
                  <p style={{ margin: '6px 0 0', fontSize: 13 }}>
                    Toca <strong>+</strong> abajo para subir tu primera captura real de GTA VI Online.
                  </p>
                </div>
              ) : (
                posts.map((post) => (
                  <article key={post.id} style={styles.card}>
                    {post.reposted_by && (
                      <div style={styles.repostTag}>↻ REPOSTEADO POR {post.reposted_by}</div>
                    )}

                    <div style={styles.cardHeader}>
                      <div style={styles.avatarSmall}>
                        {(post.username || 'V')[0].toUpperCase()}
                      </div>
                      <div>
                        <div style={styles.postUser}>{post.username}</div>
                        <div style={styles.verifiedTag}>✓ CAPTURA GTA VI VERIFICADA</div>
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
                            ↻ REPOSTEAR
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
                                setCommentInputs((prev) => ({ ...prev, [postId]: e.target.value }))
                              }
                              style={styles.commentInput}
                            />
                            <button
                              onClick={() => handleAddComment(post.id)}
                              style={styles.commentSend}
                            >
                              ENVIAR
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

          {/* BUSCAR / SOLICITUDES DE AMISTAD */}
          {tab === 'search' && (
            <div style={styles.card}>
              <h2 style={styles.gtaviSectionTitle}>BUSCAR JUGADORES Y AMIGOS</h2>
              <input
                type="text"
                placeholder="Buscar jugador de GTA VI Online..."
                value={targetUser}
                onChange={(e) => setTargetUser(e.target.value)}
                style={{ ...styles.input, width: '100%', boxSizing: 'border-box', marginBottom: 10 }}
              />

              {!isPunished && (
                <button
                  onClick={() => handleSendFriendRequest(targetUser)}
                  style={{ ...styles.primaryBtn, width: '100%', marginBottom: 14 }}
                >
                  SEGUIR / ENVIAR AMISTAD A {targetUser.toUpperCase()}
                </button>
              )}

              {incomingPending.length > 0 && (
                <div style={styles.pendingBox}>
                  <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 6 }}>
                    SOLICITUDES PENDIENTES:
                  </div>
                  {incomingPending.map((req) => (
                    <div key={req.id} style={styles.pendingRow}>
                      <span>{req.sender_username}</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          onClick={() => handleRespondRequest(req.id, req.sender_username, 'accepted')}
                          style={styles.acceptBtn}
                        >
                          ACEPTAR
                        </button>
                        <button
                          onClick={() => handleRespondRequest(req.id, req.sender_username, 'rejected')}
                          style={styles.rejectBtn}
                        >
                          RECHAZAR
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {networkList.map((person) => (
                <div key={person.username} style={styles.userRow}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={styles.avatarSmall}>{person.username[0].toUpperCase()}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{person.username}</div>
                      <div style={{ fontSize: 12, color: '#525252' }}>{person.displayName}</div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setTargetUser(person.username);
                      setTab('messages');
                    }}
                    style={styles.outlineBtn}
                  >
                    MENSAJE
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* SUBIR CAPTURA O HISTORIA */}
          {tab === 'upload' && (
            <div>
              <div style={styles.card}>
                <h2 style={styles.gtaviSectionTitle}>SUBIR CAPTURA DE GTA VI</h2>
                <p style={styles.subText}>
                  Filtro Anti-IA activo. Si se detecta IA, se suma +1 estrella (en la 6ª estrella castigo de 1 mes).
                </p>

                {isPunished ? (
                  <div style={styles.errorBox}>
                    Cuenta bloqueada por 6 estrellas durante 1 mes. Solo puedes dar Me gusta.
                  </div>
                ) : (
                  <form onSubmit={handlePublishPost} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <label style={styles.label}>USUARIO ACTIVO</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      style={styles.input}
                    />

                    <label style={styles.label}>CAPTURA (PNG, JPG, WEBP)</label>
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

                    <label style={styles.label}>DESCRIPCIÓN</label>
                    <textarea
                      rows={2}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      style={styles.input}
                    />

                    <button type="submit" disabled={loading} style={styles.primaryBtn}>
                      {loading ? 'VERIFICANDO...' : 'VERIFICAR Y PUBLICAR'}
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
                  <h3 style={styles.gtaviSectionTitle}>PUBLICAR HISTORIA</h3>
                  <form onSubmit={handlePublishStory} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setStoryFile(e.target.files?.[0] || null)}
                      style={styles.input}
                    />
                    <input
                      type="text"
                      placeholder="Texto de historia..."
                      value={storyCaption}
                      onChange={(e) => setStoryCaption(e.target.value)}
                      style={styles.input}
                    />
                    <button type="submit" style={styles.outlineBtn}>
                      SUBIR HISTORIA
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* MENSAJES DIRECTOS */}
          {tab === 'messages' && (
            <div style={styles.card}>
              <h2 style={styles.gtaviSectionTitle}>MENSAJES DIRECTOS</h2>
              <label style={styles.label}>CONVERSAR CON</label>
              <input
                type="text"
                value={targetUser}
                onChange={(e) => setTargetUser(e.target.value)}
                style={{ ...styles.input, width: '100%', boxSizing: 'border-box', marginBottom: 10 }}
              />

              <div style={styles.chatBox}>
                {conversationList.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#525252' }}>
                    Sin mensajes aún con {targetUser}.
                  </div>
                ) : (
                  conversationList.map((m) => (
                    <div
                      key={m.id}
                      style={{
                        ...styles.bubble,
                        alignSelf: m.sender_username === profile.username ? 'flex-end' : 'flex-start',
                        backgroundColor:
                          m.sender_username === profile.username ? '#fdf2f8' : '#f4f4f5'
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
                    placeholder={`Escribe a ${targetUser}...`}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    style={styles.commentInput}
                  />
                  <button type="submit" style={styles.commentSend}>
                    ENVIAR
                  </button>
                </form>
              ) : (
                <div style={styles.lockedNote}>Mensajes bloqueados por 6 estrellas.</div>
              )}
            </div>
          )}

          {/* PERFIL ESTILO INSTAGRAM DE LA REFERENCIA */}
          {tab === 'profile' && profileView === 'main' && (
            <div style={styles.profileWrap}>
              {/* Bloque superior: Nombre, Bio, Link a la izquierda + Avatar circular a la derecha */}
              <div style={styles.igTopBlock}>
                <div style={{ flex: 1 }}>
                  <div style={styles.igDisplayName}>{profile.display_name || profile.username}</div>
                  <div style={styles.igHandle}>@{profile.username}</div>
                  <div style={styles.igBio}>{profile.bio}</div>
                  {profile.website && (
                    <div style={styles.igLink}>{profile.website}</div>
                  )}
                </div>

                {profile.avatar_url ? (
                  <img src={profile.avatar_url} alt="Perfil" style={styles.igAvatar} />
                ) : (
                  <div style={styles.igAvatarPlaceholder}>
                    {(profile.username || 'V')[0].toUpperCase()}
                  </div>
                )}
              </div>

              {/* Contador Seguidores y Seguidos estilo referencia */}
              <div style={styles.igCountsRow}>
                <button
                  onClick={() => {
                    setNetworkTab('followers');
                    setProfileView('network');
                  }}
                  style={styles.countStatBtn}
                >
                  <strong>{Number(profile.followers_count || 0).toLocaleString()}</strong>{' '}
                  <span>Seguidores</span>
                </button>

                <button
                  onClick={() => {
                    setNetworkTab('following');
                    setProfileView('network');
                  }}
                  style={styles.countStatBtn}
                >
                  <strong>{Number(profile.following_count || 0).toLocaleString()}</strong>{' '}
                  <span>Seguidos</span>
                </button>

                <span style={{ fontSize: 13, color: '#000000' }}>
                  <strong>{userOwnPosts.length}</strong> <span>Posts</span>
                </span>
              </div>

              {/* Botones Follow / Message y Editar Perfil */}
              <div style={styles.igActionButtons}>
                {!isPunished && (
                  <button
                    onClick={() => setEditingProfile((prev) => !prev)}
                    style={styles.igBlueBtn}
                  >
                    EDITAR PERFIL / PLAN
                  </button>
                )}
                <button onClick={() => setTab('messages')} style={styles.igGrayBtn}>
                  MENSAJES
                </button>
              </div>

              {/* 6 Estrellas de comportamiento */}
              <div style={styles.starsCard}>
                <div style={styles.starsHeader}>
                  <span>COMPORTAMIENTO (6 ESTRELLAS)</span>
                  <span style={{ fontWeight: 700, color: profile.stars >= 6 ? '#dc2626' : '#d97706' }}>
                    {profile.stars >= 6
                      ? '6ª ESTRELLA: CASTIGO 1 MES'
                      : `${profile.stars} DE 5 ADVERTENCIAS`}
                  </span>
                </div>
                <div style={styles.starsRow}>
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <span
                      key={n}
                      style={{
                        fontSize: 22,
                        color: n > profile.stars ? '#d4d4d8' : n === 6 ? '#dc2626' : '#f59e0b'
                      }}
                    >
                      ★
                    </span>
                  ))}
                </div>
              </div>

              {/* Editor de foto, nombre, bio, enlace y plan Básica/Premium */}
              {editingProfile && !isPunished && (
                <div style={styles.editPanel}>
                  <label style={styles.label}>NOMBRE VISIBLE</label>
                  <input
                    type="text"
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    style={styles.input}
                  />

                  <label style={styles.label}>FOTO DE PERFIL</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                    style={styles.input}
                  />

                  <label style={styles.label}>BIOGRAFÍA</label>
                  <textarea
                    rows={2}
                    value={bioInput}
                    onChange={(e) => setBioInput(e.target.value)}
                    style={styles.input}
                  />

                  <label style={styles.label}>ENLACE</label>
                  <input
                    type="text"
                    value={websiteInput}
                    onChange={(e) => setWebsiteInput(e.target.value)}
                    style={styles.input}
                  />

                  <label style={styles.label}>CONFIGURACIÓN DE CUENTA</label>
                  <select
                    value={tierInput}
                    onChange={(e) => setTierInput(e.target.value)}
                    style={styles.input}
                  >
                    <option value="basic">Cuenta Básica</option>
                    <option value="premium">Cuenta Premium (★ VC)</option>
                  </select>

                  <button onClick={handleSaveProfile} style={styles.igBlueBtn}>
                    GUARDAR CAMBIOS
                  </button>
                </div>
              )}

              {/* Pestañas estilo referencia: Grid / Reposteos */}
              <div style={styles.igTabsBar}>
                <button
                  onClick={() => setProfileSubTab('grid')}
                  style={{
                    ...styles.igTabBtn,
                    borderBottom: profileSubTab === 'grid' ? '2px solid #000000' : '2px solid transparent',
                    color: profileSubTab === 'grid' ? '#000000' : '#737373'
                  }}
                >
                  GRID ({userOwnPosts.length})
                </button>
                <button
                  onClick={() => setProfileSubTab('reposts')}
                  style={{
                    ...styles.igTabBtn,
                    borderBottom: profileSubTab === 'reposts' ? '2px solid #000000' : '2px solid transparent',
                    color: profileSubTab === 'reposts' ? '#000000' : '#737373'
                  }}
                >
                  REPOSTEOS ({userReposts.length})
                </button>
              </div>

              <div style={styles.grid}>
                {(profileSubTab === 'grid' ? userOwnPosts : userReposts).map((item) => (
                  <img key={item.id} src={item.image_url} alt="Captura" style={styles.gridItem} />
                ))}
              </div>
            </div>
          )}

          {/* SUBPANTALLA SEGUIDORES / SEGUIDOS / SOLICITUDES (COMO LA VISTA CENTRAL DE LA REFERENCIA) */}
          {tab === 'profile' && profileView === 'network' && (
            <div style={styles.networkWrap}>
              <div style={styles.networkTabs}>
                <button
                  onClick={() => setNetworkTab('followers')}
                  style={{
                    ...styles.networkTabBtn,
                    borderBottom: networkTab === 'followers' ? '2px solid #000000' : '2px solid transparent'
                  }}
                >
                  <div>{Number(profile.followers_count || 0).toLocaleString()}</div>
                  <div style={{ fontSize: 11, color: '#525252' }}>followers</div>
                </button>
                <button
                  onClick={() => setNetworkTab('following')}
                  style={{
                    ...styles.networkTabBtn,
                    borderBottom: networkTab === 'following' ? '2px solid #000000' : '2px solid transparent'
                  }}
                >
                  <div>{Number(profile.following_count || 0).toLocaleString()}</div>
                  <div style={{ fontSize: 11, color: '#525252' }}>following</div>
                </button>
                <button
                  onClick={() => setNetworkTab('requests')}
                  style={{
                    ...styles.networkTabBtn,
                    borderBottom: networkTab === 'requests' ? '2px solid #000000' : '2px solid transparent'
                  }}
                >
                  <div>{incomingPending.length}</div>
                  <div style={{ fontSize: 11, color: '#525252' }}>amigos</div>
                </button>
              </div>

              <input
                type="text"
                placeholder="Search"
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
                          onClick={() => handleRespondRequest(req.id, req.sender_username, 'accepted')}
                          style={styles.acceptBtn}
                        >
                          ACEPTAR
                        </button>
                        <button
                          onClick={() => handleRespondRequest(req.id, req.sender_username, 'rejected')}
                          style={styles.rejectBtn}
                        >
                          RECHAZAR
                        </button>
                      </div>
                    )}
                  </div>
                ))}

              {filteredNetwork.map((person) => (
                <div key={person.username} style={styles.userRow}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={styles.avatarSmall}>{person.username[0].toUpperCase()}</div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{person.username}</div>
                      <div style={{ fontSize: 12, color: '#525252' }}>{person.displayName}</div>
                    </div>
                  </div>
                  <span style={styles.followingPill}>Following</span>
                </div>
              ))}
            </div>
          )}
        </main>

        {/* Barra inferior con 5 íconos estilo Instagram */}
        <nav style={styles.nav}>
          <button
            onClick={() => setTab('feed')}
            style={{ ...styles.iconNavBtn, color: tab === 'feed' ? '#000000' : '#737373' }}
            title="Inicio"
          >
            ⌂
          </button>
          <button
            onClick={() => setTab('search')}
            style={{ ...styles.iconNavBtn, color: tab === 'search' ? '#000000' : '#737373' }}
            title="Buscar / Amigos"
          >
            ⌕
          </button>
          <button
            onClick={() => setTab('upload')}
            style={{ ...styles.iconNavBtn, color: tab === 'upload' ? '#ec4899' : '#737373' }}
            title="Subir"
          >
            ⊕
          </button>
          <button
            onClick={() => setTab('messages')}
            style={{ ...styles.iconNavBtn, color: tab === 'messages' ? '#000000' : '#737373' }}
            title="Mensajes"
          >
            ✉
          </button>
          <button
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
  page: {
    minHeight: '100vh',
    backgroundColor: '#f4f4f5',
    display: 'flex',
    justifyContent: 'center',
    color: '#000000'
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#ffffff',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    borderLeft: '1px solid #e4e4e7',
    borderRight: '1px solid #e4e4e7'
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 25,
    letterSpacing: '0.04em',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6, #06b6d4)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent'
  },
  gtaviSub: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.03em'
  },
  gtaviSectionTitle: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 20,
    letterSpacing: '0.03em',
    margin: '0 0 8px',
    color: '#000000'
  },
  gtaviCardTitle: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 18,
    letterSpacing: '0.03em',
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
  tierPill: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 12,
    letterSpacing: '0.04em',
    padding: '2px 7px',
    borderRadius: 4,
    backgroundColor: '#fafafa',
    color: '#000000',
    border: '1px solid #000000'
  },
  badge: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 12,
    letterSpacing: '0.04em',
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 12,
    letterSpacing: '0.03em',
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 18,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center'
  },
  postUser: {
    fontWeight: 700,
    fontSize: 15,
    color: '#000000'
  },
  verifiedTag: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 11,
    letterSpacing: '0.03em',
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.03em',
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
    backgroundColor: '#ffffff'
  },
  commentSend: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.04em',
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 13,
    letterSpacing: '0.03em',
    color: '#000000'
  },
  input: {
    padding: '9px 11px',
    borderRadius: 6,
    border: '1px solid #d4d4d8',
    fontSize: 14,
    backgroundColor: '#ffffff',
    color: '#000000'
  },
  previewImg: {
    width: '100%',
    maxHeight: 240,
    objectFit: 'cover',
    borderRadius: 6
  },
  primaryBtn: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.04em',
    padding: '11px',
    borderRadius: 6,
    border: 'none',
    background: 'linear-gradient(90deg, #ec4899, #8b5cf6)',
    color: '#ffffff',
    fontSize: 15,
    cursor: 'pointer'
  },
  outlineBtn: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.03em',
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    backgroundColor: '#16a34a',
    color: '#ffffff',
    border: 'none',
    borderRadius: 4,
    padding: '4px 10px',
    fontSize: 12,
    cursor: 'pointer'
  },
  rejectBtn: {
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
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
    marginTop: 10,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#fef2f2',
    color: '#b91c1c',
    border: '1px solid #fecaca',
    fontSize: 13
  },
  okBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 6,
    backgroundColor: '#f0fdf4',
    color: '#15803d',
    border: '1px solid #bbf7d0',
    fontSize: 13
  },
  infoBox: {
    marginTop: 10,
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 22,
    letterSpacing: '0.02em',
    color: '#000000'
  },
  igHandle: {
    fontSize: 13,
    color: '#525252',
    marginTop: 1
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    fontSize: 34,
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
    color: '#000000'
  },
  igActionButtons: {
    display: 'flex',
    gap: 8,
    marginTop: 14
  },
  igBlueBtn: {
    flex: 1,
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.04em',
    backgroundColor: '#3897f0',
    color: '#ffffff',
    border: 'none',
    borderRadius: 4,
    padding: '8px 10px',
    fontSize: 14,
    cursor: 'pointer'
  },
  igGrayBtn: {
    flex: 1,
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.04em',
    backgroundColor: '#ffffff',
    color: '#000000',
    border: '1px solid #dbdbdb',
    borderRadius: 4,
    padding: '8px 10px',
    fontSize: 14,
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.03em',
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
    fontFamily: 'var(--font-gtavi-display), Impact, sans-serif',
    letterSpacing: '0.04em',
    background: 'none',
    border: 'none',
    padding: '10px 0',
    fontSize: 14,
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
    color: '#000000'
  },
  searchBarInput: {
    width: 'calc(100% - 24px)',
    margin: 12,
    padding: '8px 12px',
    borderRadius: 6,
    border: '1px solid #efefef',
    backgroundColor: '#fafafa',
    fontSize: 14,
    color: '#000000'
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
