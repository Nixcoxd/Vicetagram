export const PROTECTED_OWNER_USERNAME = "nixcoxd";
export const PROTECTED_OWNER_EMAIL = "nicolas.betancurmora@gmail.com";

export function isOwnerAccount(userOrProfile) {
  if (!userOrProfile || typeof userOrProfile !== "object") return false;
  const uname = String(userOrProfile.username || userOrProfile.player_id || "")
    .trim()
    .toLowerCase();
  const email = String(userOrProfile.email || "").trim().toLowerCase();
  return uname === PROTECTED_OWNER_USERNAME || email === PROTECTED_OWNER_EMAIL;
}

export function getInitials(nameOrUsername = "") {
  const clean = String(nameOrUsername || "").replace(/^@/, "").trim();
  if (!clean) return "VT";
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function getFollowersWithActiveStories(followers = [], stories = [], nowMs = Date.now()) {
  const activeStoriesByUser = new Map();

  for (const story of stories || []) {
    const expMs = story?.expires_at ? new Date(story.expires_at).getTime() : 0;
    if (expMs > nowMs) {
      const key = String(story.player_id || story.user_id || story.username || "")
        .trim()
        .toLowerCase();
      if (!key) continue;
      const existing = activeStoriesByUser.get(key) || [];
      existing.push(story);
      activeStoriesByUser.set(key, existing);
    }
  }

  return (followers || [])
    .map((follower) => {
      const candidates = [follower.player_id, follower.id, follower.user_id, follower.username]
        .filter(Boolean)
        .map((v) => String(v).trim().toLowerCase());

      const userStories = candidates.reduce((acc, k) => {
        if (acc.length > 0) return acc;
        return activeStoriesByUser.get(k) || [];
      }, []);

      if (userStories.length === 0) return null;
      return {
        ...follower,
        activeStories: userStories,
        latestStory: userStories[0],
      };
    })
    .filter(Boolean);
}

const RECENT_STORAGE_KEY = "vicetagram_recent_searches_v1";

export function loadRecentSearches() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecentSearchItem(item) {
  if (typeof window === "undefined" || !item) return [];
  const current = loadRecentSearches();
  const id =
    item.id ||
    `${item.type || "query"}:${String(item.query || item.username || item.player_id || "").toLowerCase()}`;
  const next = [{ ...item, id, savedAt: Date.now() }, ...current.filter((x) => x.id !== id)].slice(0, 25);
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function removeRecentSearchItem(id) {
  if (typeof window === "undefined") return [];
  const current = loadRecentSearches();
  const next = current.filter((x) => x.id !== id);
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}
