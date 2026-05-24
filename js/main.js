document.addEventListener("DOMContentLoaded", () => {
  updateNavState();
  applyTheme();
  bindThemeToggle();
});

async function updateNavState() {
  let profile = null;
  if (window.foodSaverSupabase && isSupabaseConfigured()) {
    try {
      profile = await getCurrentProfile();
    } catch (error) {
      profile = null;
    }
  }
  const userLabel = document.querySelector("[data-user-label]");
  const logoutBtn = document.querySelector("[data-logout]");
  const cartBadge = document.querySelector("[data-cart-count]");

  if (userLabel) {
    userLabel.textContent = profile ? profile.full_name : "Guest";
    userLabel.href = profile && profile.role === "seller" ? "seller-dashboard.html" : "profile.html";
  }
  if (logoutBtn) {
    logoutBtn.classList.toggle("d-none", !profile);
    logoutBtn.addEventListener("click", logoutUser);
  }
  if (cartBadge) {
    const cart = JSON.parse(localStorage.getItem("cart") || "[]");
    cartBadge.textContent = cart.reduce((sum, item) => sum + item.qty, 0);
  }
}

function bindThemeToggle() {
  const btn = document.querySelector("[data-theme-toggle]");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const next = localStorage.getItem("theme") === "dark" ? "light" : "dark";
    localStorage.setItem("theme", next);
    applyTheme();
  });
}

function applyTheme() {
  const theme = localStorage.getItem("theme") || "light";
  document.body.classList.toggle("theme-dark", theme === "dark");
  const btn = document.querySelector("[data-theme-toggle]");
  if (btn) btn.textContent = theme === "dark" ? "Light" : "Dark";
}

function renderFoodCard(food) {
  const id = food.id;
  const name = food.food_name || food.name;
  const originalPrice = food.original_price || food.originalPrice;
  const discountPrice = food.discount_price || food.discountPrice;
  const cafeteria = food.cafeteria_name || food.cafeteria;
  const image = food.image_url || food.image || "images/food5.svg";
  const pickupTime = food.pickup_time || food.pickupTime;
  return `
    <div class="col-sm-6 col-lg-4">
      <div class="card h-100">
        <img class="food-img" src="${image}" alt="${name}">
        <div class="card-body d-flex flex-column">
          <div class="d-flex justify-content-between gap-2 align-items-start">
            <h5 class="card-title">${name}</h5>
            <span class="badge badge-soft">${food.category}</span>
          </div>
          <p class="text-muted mb-2">${cafeteria}</p>
          <p class="small mb-3">Pickup: ${pickupTime}</p>
          <div class="mb-3">
            <span class="price-old me-2">${money(originalPrice)}</span>
            <span class="price-new">${money(discountPrice)}</span>
          </div>
          <div class="mt-auto d-flex gap-2">
            <a class="btn btn-outline-success flex-fill" href="food-details.html?id=${id}">View</a>
            <button class="btn btn-success flex-fill" data-add-cart="${id}">Add</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function attachAddToCartHandlers() {
  document.querySelectorAll("[data-add-cart]").forEach((btn) => {
    btn.addEventListener("click", () => addToCart(btn.dataset.addCart));
  });
}

async function addToCart(id) {
  const cart = JSON.parse(localStorage.getItem("cart") || "[]");
  const existing = cart.find((item) => item.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ id, qty: 1 });
  }
  localStorage.setItem("cart", JSON.stringify(cart));
  updateNavState();
  showToast("Food added to cart.");
}

function showToast(message) {
  const toast = document.querySelector("[data-toast]");
  if (!toast) {
    alert(message);
    return;
  }
  toast.textContent = message;
  toast.classList.remove("d-none");
  setTimeout(() => toast.classList.add("d-none"), 2200);
}
