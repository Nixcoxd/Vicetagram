'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export default function Home() {
  const [posts, setPosts] = useState([]);
  const [author, setAuthor] = useState('');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    loadPosts();
  }, []);

  async function loadPosts() {
    if (!supabase) {
      setStatusMsg('Configura las variables de entorno de Supabase en Vercel.');
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      setStatusMsg('Conectado a Supabase (crea la tabla "posts" para publicar).');
    } else {
      setPosts(data || []);
      setStatusMsg('Conectado en vivo a Supabase');
    }
    setLoading(false);
  }

  async function handlePublish(e) {
    e.preventDefault();
    if (!supabase || !caption.trim()) return;

    setSending(true);
    const { error } = await supabase.from('posts').insert([
      {
        author: author.trim() || 'Usuario Vicetagram',
        caption: caption.trim(),
        image_url: imageUrl.trim() || null,
        likes: 0,
      },
    ]);

    if (error) {
      setStatusMsg(`Error al publicar: ${error.message}`);
    } else {
      setCaption('');
      setImageUrl('');
      await loadPosts();
    }
    setSending(false);
  }

  async function handleLike(post) {
    if (!supabase) return;
    const nextLikes = (post.likes || 0) + 1;

    setPosts((prev) =>
      prev.map((item) => (item.id === post.id ? { ...item, likes: nextLikes } : item))
    );

    await supabase.from('posts').update({ likes: nextLikes }).eq('id', post.id);
  }

  return (
    <main style={{ maxWidth: '520px', margin: '0 auto', padding: '24px 16px 60px' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: '16px',
          borderBottom: '1px solid #27272a',
          marginBottom: '20px',
        }}
      >
        <h1 style={{ margin: 0, fontSize: '1.6rem', letterSpacing: '1.5px', color: '#ec4899' }}>
          VICETAGRAM
        </h1>
        <span style={{ fontSize: '0.75rem', color: '#a1a1aa' }}>{statusMsg}</span>
      </header>

      <form
        onSubmit={handlePublish}
        style={{
          backgroundColor: '#18181b',
          border: '1px solid #27272a',
          borderRadius: '14px',
          padding: '16px',
          marginBottom: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <input
          type="text"
          placeholder="Tu nombre o @usuario"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid #3f3f46',
            backgroundColor: '#09090b',
            color: '#fff',
          }}
        />
        <textarea
          rows={3}
          placeholder="¿Qué está pasando en Vice City hoy?"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          required
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid #3f3f46',
            backgroundColor: '#09090b',
            color: '#fff',
            resize: 'vertical',
          }}
        />
        <input
          type="url"
          placeholder="URL de imagen (opcional)"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          style={{
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid #3f3f46',
            backgroundColor: '#09090b',
            color: '#fff',
          }}
        />
        <button
          type="submit"
          disabled={sending}
          style={{
            padding: '11px',
            borderRadius: '8px',
            border: 'none',
            background: 'linear-gradient(90deg, #ec4899, #8b5cf6)',
            color: '#fff',
            fontWeight: '600',
            cursor: 'pointer',
          }}
        >
          {sending ? 'Publicando...' : 'Publicar en Vicetagram'}
        </button>
      </form>

      {loading ? (
        <p style={{ textAlign: 'center', color: '#a1a1aa' }}>Cargando publicaciones...</p>
      ) : posts.length === 0 ? (
        <div
          style={{
            textAlign: 'center',
            padding: '32px 16px',
            borderRadius: '14px',
            backgroundColor: '#18181b',
            border: '1px solid #27272a',
            color: '#a1a1aa',
          }}
        >
          Aún no hay publicaciones. ¡Escribe la primera arriba!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {posts.map((post) => (
            <article
              key={post.id}
              style={{
                backgroundColor: '#18181b',
                border: '1px solid #27272a',
                borderRadius: '14px',
                overflow: 'hidden',
              }}
            >
              <div style={{ padding: '12px 16px', fontWeight: '600', fontSize: '0.95rem' }}>
                @{post.author || 'anonimo'}
              </div>
              {post.image_url && (
                <img
                  src={post.image_url}
                  alt="Post"
                  style={{ width: '100%', maxHeight: '420px', objectFit: 'cover', display: 'block' }}
                />
              )}
              <div style={{ padding: '14px 16px' }}>
                <p style={{ margin: '0 0 12px', lineHeight: 1.5 }}>{post.caption}</p>
                <button
                  type="button"
                  onClick={() => handleLike(post)}
                  style={{
                    backgroundColor: '#27272a',
                    color: '#f4f4f5',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                  }}
                >
                  ❤️ {post.likes || 0} Me gusta
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
