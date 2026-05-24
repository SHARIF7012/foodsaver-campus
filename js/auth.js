document.addEventListener("DOMContentLoaded", async () => {
  const register = document.querySelector("[data-register-form]");
  const login = document.querySelector("[data-login-form]");
  const profile = document.querySelector("[data-profile]");

  if (register) bindRegister(register);
  if (login) bindLogin(login);
  if (profile) await renderProfile(profile);
});

async function redirectLoggedInUser() {
  const profile = await getCurrentProfile();
  if (!profile) return false;
  window.location.href = profile.role === "seller" ? "seller-dashboard.html" : "student-home.html";
  return true;
}

function bindRegister(form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!requireSupabaseConfig()) return;

    const data = new FormData(form);
    const fullName = data.get("name").trim();
    const email = data.get("email").trim().toLowerCase();
    const password = data.get("password");
    const role = data.get("role");

    if (!fullName || !email.includes("@") || password.length < 8 || !["student", "seller"].includes(role)) {
      showAuthMessage("Use valid details and a password with at least 8 characters.", "danger");
      return;
    }

    setSubmitState(form, true);
    const { data: authData, error: authError } = await sb().auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role } }
    });

    if (authError) {
      showAuthMessage(authError.message, "danger");
      setSubmitState(form, false);
      return;
    }

    const userId = authData.user && authData.user.id;
    if (!userId || !authData.session) {
      showAuthMessage("Check your email to confirm the account, then login.", "success");
      setSubmitState(form, false);
      return;
    }

    const { error: profileError } = await sb().from("profiles").upsert({
      id: userId,
      full_name: fullName,
      email,
      role
    });

    if (profileError) {
      showAuthMessage(profileError.message, "danger");
      setSubmitState(form, false);
      return;
    }

    window.location.href = role === "seller" ? "seller-dashboard.html" : "student-home.html";
  });
}

function bindLogin(form) {
  const requestedRole = new URLSearchParams(window.location.search).get("role");
  const roleField = form.querySelector("[name='role']");
  if (roleField && requestedRole) roleField.value = requestedRole;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!requireSupabaseConfig()) return;

    const data = new FormData(form);
    const email = data.get("email").trim().toLowerCase();
    const password = data.get("password");

    setSubmitState(form, true);
    const { error } = await sb().auth.signInWithPassword({ email, password });
    if (error) {
      showAuthMessage(error.message, "danger");
      setSubmitState(form, false);
      return;
    }

    const profile = await getCurrentProfile();
    if (!profile) {
      showAuthMessage("Profile not found. Please register again.", "danger");
      setSubmitState(form, false);
      return;
    }
    window.location.href = profile.role === "seller" ? "seller-dashboard.html" : "student-home.html";
  });
}

async function renderProfile(target) {
  if (!requireSupabaseConfig()) return;
  const profile = await requireRole("student");
  if (!profile) return;

  const { data: orders, error } = await sb()
    .from("orders")
    .select("id,total_amount,payment_status,order_status,created_at")
    .eq("student_id", profile.id)
    .order("created_at", { ascending: false });
  if (error) {
    target.innerHTML = `<div class="alert alert-danger">${error.message}</div>`;
    return;
  }

  target.innerHTML = `
    <div class="row g-4">
      <div class="col-lg-4">
        <div class="card"><div class="card-body">
          <h5>${profile.full_name}</h5>
          <p class="mb-1">${profile.email}</p>
          <span class="badge badge-soft">${profile.role}</span>
        </div></div>
      </div>
      <div class="col-lg-8">
        <h4>Order history</h4>
        ${orders.length ? orders.map((order) => `
          <div class="card mb-3"><div class="card-body">
            <div class="d-flex justify-content-between"><strong>Order #${order.id.slice(0, 8)}</strong><span>${money(order.total_amount)}</span></div>
            <p class="text-muted mb-1">${new Date(order.created_at).toLocaleString()}</p>
            <p class="mb-0">${order.payment_status} / ${order.order_status}</p>
          </div></div>
        `).join("") : `<p class="text-muted">No orders yet.</p>`}
      </div>
    </div>
  `;
}

function showAuthMessage(message, type) {
  const target = document.querySelector("[data-auth-message]");
  if (target) target.innerHTML = `<div class="alert alert-${type}">${message}</div>`;
}

function setSubmitState(form, busy) {
  const button = form.querySelector("button[type='submit']");
  if (!button) return;
  button.disabled = busy;
  button.dataset.originalText = button.dataset.originalText || button.textContent;
  button.textContent = busy ? "Please wait..." : button.dataset.originalText;
}
