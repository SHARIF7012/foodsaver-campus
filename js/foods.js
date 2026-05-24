document.addEventListener("DOMContentLoaded", async () => {
  const listing = document.querySelector("[data-food-list]");
  const details = document.querySelector("[data-food-details]");
  const searchForm = document.querySelector("[data-search-form]");

  if (listing) await renderListing();
  if (details) await renderDetails();
  if (searchForm) await bindSearch(searchForm);
});

async function fetchAvailableFoods() {
  const { data, error } = await sb()
    .from("foods")
    .select("*")
    .eq("status", "available")
    .gt("quantity", 0)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function renderListing() {
  const listing = document.querySelector("[data-food-list]");
  if (!requireSupabaseConfig()) return;

  try {
    const profile = await getCurrentProfile();
    const foods = await fetchAvailableFoods();
    listing.innerHTML = foods.length
      ? foods.map((food) => renderStudentFoodCard(food, profile)).join("")
      : `<div class="col-12"><div class="alert alert-info">No available food yet.</div></div>`;
    attachAddToCartHandlers();
  } catch (error) {
    listing.innerHTML = `<div class="col-12"><div class="alert alert-danger">${error.message}</div></div>`;
  }
}

async function renderDetails() {
  const id = new URLSearchParams(window.location.search).get("id");
  const target = document.querySelector("[data-food-details]");
  if (!requireSupabaseConfig()) return;

  const { data: food, error } = await sb().from("foods").select("*").eq("id", id).single();
  if (error || !food) {
    target.innerHTML = `<div class="alert alert-warning">Food item not found.</div>`;
    return;
  }
  const profile = await getCurrentProfile();
  const canBuy = profile && profile.role === "student" && food.status === "available" && food.quantity > 0;

  target.innerHTML = `
    <div class="row g-4 align-items-start">
      <div class="col-lg-6">
        <img class="img-fluid rounded border" src="${food.image_url || "images/food5.svg"}" alt="${food.food_name}">
      </div>
      <div class="col-lg-6">
        <span class="badge badge-soft mb-3">${food.category}</span>
        <h2>${food.food_name}</h2>
        <p class="text-muted">${food.description}</p>
        <dl class="row">
          <dt class="col-sm-4">Cafeteria</dt><dd class="col-sm-8">${food.cafeteria_name}</dd>
          <dt class="col-sm-4">Pickup time</dt><dd class="col-sm-8">${food.pickup_time}</dd>
          <dt class="col-sm-4">Available</dt><dd class="col-sm-8">${food.quantity} packs</dd>
          <dt class="col-sm-4">Price</dt><dd class="col-sm-8"><span class="price-old me-2">${money(food.original_price)}</span><span class="price-new">${money(food.discount_price)}</span></dd>
        </dl>
        ${canBuy ? `<button class="btn btn-success btn-lg" data-add-cart="${food.id}">Add to cart</button>` : `<a class="btn btn-outline-success" href="login.html?role=student">Login as student to buy</a>`}
      </div>
    </div>
  `;
  attachAddToCartHandlers();
}

async function bindSearch(form) {
  if (!requireSupabaseConfig()) return;
  const result = document.querySelector("[data-search-results]");
  const profile = await getCurrentProfile();
  const allFoods = await fetchAvailableFoods();
  renderSearchResults(allFoods, result, profile);

  form.addEventListener("input", () => {
    const query = form.querySelector("[name='q']").value.toLowerCase();
    const category = form.querySelector("[name='category']").value;
    const max = Number(form.querySelector("[name='max']").value || 999);
    const location = form.querySelector("[name='location']").value.toLowerCase();

    const filtered = allFoods.filter((food) => (
      food.food_name.toLowerCase().includes(query) &&
      (!category || food.category === category) &&
      Number(food.discount_price) <= max &&
      food.cafeteria_name.toLowerCase().includes(location)
    ));
    renderSearchResults(filtered, result, profile);
  });
}

function renderSearchResults(foods, result, profile) {
  result.innerHTML = foods.length
    ? foods.map((food) => renderStudentFoodCard(food, profile)).join("")
    : `<div class="col-12"><div class="alert alert-info">No food matched your filters.</div></div>`;
  attachAddToCartHandlers();
}

function renderStudentFoodCard(food, profile) {
  const canBuy = profile && profile.role === "student";
  return `
    <div class="col-sm-6 col-lg-4">
      <div class="card h-100">
        <img class="food-img" src="${food.image_url || "images/food5.svg"}" alt="${food.food_name}">
        <div class="card-body d-flex flex-column">
          <div class="d-flex justify-content-between gap-2 align-items-start">
            <h5 class="card-title">${food.food_name}</h5>
            <span class="badge badge-soft">${food.category}</span>
          </div>
          <p class="text-muted mb-2">${food.description}</p>
          <p class="mb-1">${food.cafeteria_name}</p>
          <p class="small mb-2">Pickup: ${food.pickup_time}</p>
          <p class="small mb-3">Quantity: ${food.quantity}</p>
          <div class="mb-3">
            <span class="price-old me-2">${money(food.original_price)}</span>
            <span class="price-new">${money(food.discount_price)}</span>
          </div>
          <div class="mt-auto d-flex gap-2">
            <a class="btn btn-outline-success flex-fill" href="food-details.html?id=${food.id}">View</a>
            ${canBuy ? `<button class="btn btn-success flex-fill" data-add-cart="${food.id}">Add</button>` : ""}
          </div>
        </div>
      </div>
    </div>
  `;
}
