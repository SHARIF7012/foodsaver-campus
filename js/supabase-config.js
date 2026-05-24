const SUPABASE_URL = "https://gxltnlpamlclyhuxboyt.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_QSlsvYagnogx6AzayhqsZw_eQDhKLQv";

if (!window.supabase) {
  console.error("Supabase CDN is not loaded.");
}

window.foodSaverSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function sb() {
  return window.foodSaverSupabase;
}

function isSupabaseConfigured() {
  return !SUPABASE_URL.includes("PASTE_") && !SUPABASE_ANON_KEY.includes("PASTE_");
}

function requireSupabaseConfig() {
  if (isSupabaseConfigured()) return true;

  const message = "Supabase is not configured. Add your project URL and publishable key in js/supabase-config.js.";
  const target = document.querySelector("main .container") || document.body;

  target.insertAdjacentHTML(
    "afterbegin",
    `<div class="alert alert-warning">${message}</div>`
  );

  return false;
}

function money(value) {
  return `RM ${Number(value || 0).toFixed(2)}`;
}

async function getCurrentSession() {
  if (!isSupabaseConfigured()) return null;

  const { data, error } = await sb().auth.getSession();

  if (error) throw error;

  return data.session;
}

async function getCurrentUser() {
  const session = await getCurrentSession();

  return session ? session.user : null;
}

async function getCurrentProfile() {
  const user = await getCurrentUser();

  if (!user) return null;

  const { data, error } = await sb()
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error) throw error;

  return data;
}

async function requireRole(role) {
  if (!requireSupabaseConfig()) return null;

  const profile = await getCurrentProfile();

  if (!profile) {
    window.location.href = `login.html?role=${role}`;
    return null;
  }

  if (profile.role !== role) {
    window.location.href = profile.role === "seller"
      ? "seller-dashboard.html"
      : "student-home.html";
    return null;
  }

  return profile;
}

async function logoutUser() {
  if (isSupabaseConfigured()) {
    await sb().auth.signOut();
  }

  localStorage.removeItem("cart");
  window.location.href = "login.html";
}