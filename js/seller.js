document.addEventListener("DOMContentLoaded", async () => {
  const dashboard = document.querySelector("[data-seller-dashboard]");
  const addPage = document.querySelector("[data-seller-add-page]");
  const listPage = document.querySelector("[data-seller-list-page]");
  const editPage = document.querySelector("[data-seller-edit-page]");

  if (dashboard) await renderSellerDashboard(dashboard);
  if (addPage) await renderSellerAddPage(addPage);
  if (listPage) await renderSellerFoodListPage(listPage);
  if (editPage) await renderSellerEditPage(editPage);
});

async function fetchSellerFoods(sellerId) {
  const { data, error } = await sb()
    .from("foods")
    .select("*")
    .eq("seller_id", sellerId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

async function renderSellerDashboard(target) {
  const profile = await requireRole("seller");
  if (!profile) return;
  const foods = await fetchSellerFoods(profile.id);
  const notifications = await fetchSellerNotifications(profile.id);
  const available = foods.filter((food) => food.status === "available" && food.quantity > 0).length;
  const soldOut = foods.filter((food) => food.status === "sold_out" || food.quantity === 0).length;
  const unread = notifications.filter((notification) => !notification.is_read).length;

  target.innerHTML = `
    <div class="row g-3 mb-4">
      <div class="col-md-4"><div class="card"><div class="card-body"><strong>${foods.length}</strong><br><span class="text-muted">Total uploaded foods</span></div></div></div>
      <div class="col-md-4"><div class="card"><div class="card-body"><strong>${available}</strong><br><span class="text-muted">Available foods</span></div></div></div>
      <div class="col-md-4"><div class="card"><div class="card-body"><strong>${soldOut}</strong><br><span class="text-muted">Sold out foods</span></div></div></div>
    </div>
    <div class="row g-4">
      <div class="col-md-4"><a class="card h-100 text-decoration-none" href="seller-add-food.html"><div class="card-body"><h4>Add New Food</h4><p class="text-muted mb-0">Upload food details and image.</p></div></a></div>
      <div class="col-md-4"><a class="card h-100 text-decoration-none" href="seller-food-list.html"><div class="card-body"><h4>My Food List</h4><p class="text-muted mb-0">Edit, delete, or mark sold out.</p></div></a></div>
      <div class="col-md-4"><a class="card h-100 text-decoration-none" href="foods.html"><div class="card-body"><h4>View Student Page</h4><p class="text-muted mb-0">Check public food listing.</p></div></a></div>
    </div>
    <section class="mt-5">
      <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <div>
          <h2 class="h4 mb-1">Order Notifications</h2>
          <p class="text-muted mb-0">${unread} new notifications</p>
        </div>
      </div>
      <div data-notification-list>
        ${renderNotifications(notifications)}
      </div>
    </section>
  `;
  bindNotificationActions();
}

async function fetchSellerNotifications(sellerId) {
  const { data, error } = await sb()
    .from("notifications")
    .select("*")
    .eq("seller_id", sellerId)
    .order("is_read", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) throw error;
  return data || [];
}

function renderNotifications(notifications) {
  if (!notifications.length) {
    return `<div class="alert alert-info">No new orders yet.</div>`;
  }
  return `
    <div class="list-group">
      ${notifications.map((notification) => `
        <div class="list-group-item notification-item ${notification.is_read ? "" : "notification-unread"}">
          <div class="d-flex justify-content-between gap-3 flex-wrap">
            <div>
              <span class="badge ${notification.is_read ? "text-bg-secondary" : "text-bg-success"}">${notification.is_read ? "Read" : "New"}</span>
              <p class="mb-1 mt-2">${notification.message}</p>
              <small class="text-muted">${new Date(notification.created_at).toLocaleString()}</small>
            </div>
            ${notification.is_read ? "" : `<button class="btn btn-sm btn-outline-success align-self-start" data-mark-read="${notification.id}">Mark as read</button>`}
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function bindNotificationActions() {
  document.querySelectorAll("[data-mark-read]").forEach((btn) => {
    btn.addEventListener("click", () => markNotificationRead(btn.dataset.markRead));
  });
}

async function markNotificationRead(id) {
  const profile = await requireRole("seller");
  if (!profile) return;
  const { error } = await sb()
    .from("notifications")
    .update({ is_read: true })
    .eq("id", id)
    .eq("seller_id", profile.id);
  if (error) {
    alert(error.message);
    return;
  }
  const dashboard = document.querySelector("[data-seller-dashboard]");
  if (dashboard) await renderSellerDashboard(dashboard);
}

async function renderSellerAddPage(target) {
  const profile = await requireRole("seller");
  if (!profile) return;
  target.innerHTML = getSellerFormHtml("Add Food");
  bindImagePreview();
  bindSellerAddForm(profile);
}

async function renderSellerEditPage(target) {
  const profile = await requireRole("seller");
  if (!profile) return;
  const id = new URLSearchParams(window.location.search).get("id");
  const { data: food, error } = await sb().from("foods").select("*").eq("id", id).eq("seller_id", profile.id).single();
  if (error || !food) {
    target.innerHTML = `<div class="alert alert-warning">Food item not found.</div>`;
    return;
  }
  target.innerHTML = getSellerFormHtml("Edit Food", true);
  const form = target.querySelector("[data-food-form]");
  form.elements.id.value = food.id;
  form.elements.food_name.value = food.food_name;
  form.elements.description.value = food.description;
  form.elements.original_price.value = food.original_price;
  form.elements.discount_price.value = food.discount_price;
  form.elements.quantity.value = food.quantity;
  form.elements.category.value = food.category;
  form.elements.cafeteria_name.value = food.cafeteria_name;
  form.elements.pickup_time.value = food.pickup_time;
  form.elements.status.value = food.status;
  bindImagePreview();
  bindSellerEditForm(profile, food);
}

function getSellerFormHtml(title, includeStatus = false) {
  return `
    <div class="row justify-content-center">
      <div class="col-lg-7">
        <div class="card"><div class="card-body">
          <h4>${title}</h4>
          <form data-food-form>
            <input type="hidden" name="id">
            <div class="mb-3"><label class="form-label">Food name</label><input class="form-control" name="food_name" required></div>
            <div class="mb-3"><label class="form-label">Description</label><textarea class="form-control" name="description" rows="3" required></textarea></div>
            <div class="row">
              <div class="col-6 mb-3"><label class="form-label">Original price</label><input class="form-control" name="original_price" type="number" step="0.10" required></div>
              <div class="col-6 mb-3"><label class="form-label">Discount price</label><input class="form-control" name="discount_price" type="number" step="0.10" required></div>
            </div>
            <div class="row">
              <div class="col-6 mb-3"><label class="form-label">Quantity</label><input class="form-control" name="quantity" type="number" min="0" required></div>
              <div class="col-6 mb-3"><label class="form-label">Category</label><input class="form-control" name="category" required></div>
            </div>
            <div class="mb-3"><label class="form-label">Cafeteria name</label><input class="form-control" name="cafeteria_name" required></div>
            <div class="mb-3"><label class="form-label">Pickup time</label><input class="form-control" name="pickup_time" required></div>
            ${includeStatus ? `<div class="mb-3"><label class="form-label">Status</label><select class="form-select" name="status"><option value="available">available</option><option value="sold_out">sold_out</option></select></div>` : ""}
            <div class="mb-3"><label class="form-label">Food image upload</label><input class="form-control" name="image_file" type="file" accept="image/*" ${includeStatus ? "" : "required"}></div>
            <img class="img-fluid rounded border d-none mb-3" data-image-preview alt="Food image preview">
            <button class="btn btn-success w-100" type="submit">Save food</button>
          </form>
        </div></div>
      </div>
    </div>
  `;
}

function bindImagePreview() {
  const input = document.querySelector("[name='image_file']");
  const preview = document.querySelector("[data-image-preview]");
  if (!input || !preview) return;
  input.addEventListener("change", () => {
    const file = input.files[0];
    if (!file) return;
    preview.src = URL.createObjectURL(file);
    preview.classList.remove("d-none");
  });
}

function getFoodPayload(form, profile, imageUrl, existing = {}) {
  const quantity = Number(form.elements.quantity.value);
  return {
    seller_id: profile.id,
    food_name: form.elements.food_name.value.trim(),
    description: form.elements.description.value.trim(),
    original_price: Number(form.elements.original_price.value),
    discount_price: Number(form.elements.discount_price.value),
    quantity,
    category: form.elements.category.value.trim(),
    cafeteria_name: form.elements.cafeteria_name.value.trim(),
    pickup_time: form.elements.pickup_time.value.trim(),
    image_url: imageUrl || existing.image_url,
    status: form.elements.status ? form.elements.status.value : (quantity > 0 ? "available" : "sold_out")
  };
}

async function uploadFoodImage(file, sellerId) {
  if (!file) return null;
  const ext = file.name.split(".").pop();
  const filePath = `${sellerId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb().storage.from("food-images").upload(filePath, file, { upsert: false });
  if (error) throw error;
  const { data } = sb().storage.from("food-images").getPublicUrl(filePath);
  return data.publicUrl;
}

function bindSellerAddForm(profile) {
  document.querySelector("[data-food-form]").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const file = form.elements.image_file.files[0];
    if (!file) return;

    setSellerMessage("Uploading food...", "info");
    try {
      const imageUrl = await uploadFoodImage(file, profile.id);
      const payload = getFoodPayload(form, profile, imageUrl);
      const { error } = await sb().from("foods").insert(payload);
      if (error) throw error;
      window.location.href = "seller-food-list.html?success=1";
    } catch (error) {
      setSellerMessage(error.message, "danger");
    }
  });
}

function bindSellerEditForm(profile, food) {
  document.querySelector("[data-food-form]").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const file = form.elements.image_file.files[0];
      const imageUrl = file ? await uploadFoodImage(file, profile.id) : food.image_url;
      const payload = getFoodPayload(form, profile, imageUrl, food);
      const { error } = await sb().from("foods").update(payload).eq("id", food.id).eq("seller_id", profile.id);
      if (error) throw error;
      window.location.href = "seller-food-list.html?updated=1";
    } catch (error) {
      setSellerMessage(error.message, "danger");
    }
  });
}

async function renderSellerFoodListPage(target) {
  const profile = await requireRole("seller");
  if (!profile) return;
  const foods = await fetchSellerFoods(profile.id);

  target.innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h2 class="mb-0">My Food List</h2>
      <a class="btn btn-success" href="seller-add-food.html">Add New Food</a>
    </div>
    ${new URLSearchParams(window.location.search).has("success") ? `<div class="alert alert-success">Food saved successfully.</div>` : ""}
    <div class="row g-4">
      ${foods.length ? foods.map(renderSellerFoodCard).join("") : `<div class="col-12"><div class="alert alert-info">No food uploaded yet.</div></div>`}
    </div>
  `;

  document.querySelectorAll("[data-delete-food]").forEach((btn) => btn.addEventListener("click", () => deleteFood(btn.dataset.deleteFood)));
  document.querySelectorAll("[data-soldout-food]").forEach((btn) => btn.addEventListener("click", () => markSoldOut(btn.dataset.soldoutFood)));
}

function renderSellerFoodCard(food) {
  return `
    <div class="col-md-6 col-xl-4">
      <div class="card h-100">
        <img class="food-img" src="${food.image_url || "images/food5.svg"}" alt="${food.food_name}">
        <div class="card-body">
          <div class="d-flex justify-content-between gap-2">
            <h5>${food.food_name}</h5>
            <span class="badge badge-soft">${food.status}</span>
          </div>
          <p class="text-muted">${food.cafeteria_name}</p>
          <p class="mb-1">${money(food.discount_price)} <span class="price-old">${money(food.original_price)}</span></p>
          <p class="small">Quantity: ${food.quantity}</p>
          <div class="d-flex flex-wrap gap-2">
            <a class="btn btn-sm btn-outline-success" href="seller-edit-food.html?id=${food.id}">Edit</a>
            <button class="btn btn-sm btn-outline-warning" data-soldout-food="${food.id}">Mark sold out</button>
            <button class="btn btn-sm btn-outline-danger" data-delete-food="${food.id}">Delete</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

async function deleteFood(id) {
  if (!confirm("Delete this food?")) return;
  const profile = await requireRole("seller");
  if (!profile) return;
  const { error } = await sb().from("foods").delete().eq("id", id).eq("seller_id", profile.id);
  if (error) alert(error.message);
  else window.location.reload();
}

async function markSoldOut(id) {
  const profile = await requireRole("seller");
  if (!profile) return;
  const { error } = await sb().from("foods").update({ status: "sold_out", quantity: 0 }).eq("id", id).eq("seller_id", profile.id);
  if (error) alert(error.message);
  else window.location.reload();
}

function setSellerMessage(message, type) {
  const form = document.querySelector("[data-food-form]");
  form.insertAdjacentHTML("beforebegin", `<div class="alert alert-${type}">${message}</div>`);
}
