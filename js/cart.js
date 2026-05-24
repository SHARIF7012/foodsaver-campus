document.addEventListener("DOMContentLoaded", async () => {
  if (document.querySelector("[data-cart-page]")) await renderCart();
});

function getCart() {
  return JSON.parse(localStorage.getItem("cart") || "[]");
}

function saveCart(cart) {
  localStorage.setItem("cart", JSON.stringify(cart));
}

async function getCartItems() {
  const cart = getCart();
  const ids = cart.map((line) => line.id);
  if (!ids.length) return [];

  const { data: foods, error } = await sb().from("foods").select("*").in("id", ids);
  if (error) throw error;
  return cart.map((line) => ({
    ...line,
    food: foods.find((food) => food.id === line.id)
  })).filter((line) => line.food);
}

function cartTotal(items) {
  return items.reduce((sum, line) => sum + Number(line.food.discount_price) * line.qty, 0);
}

async function renderCart() {
  const target = document.querySelector("[data-cart-page]");
  if (!requireSupabaseConfig()) return;
  const profile = await requireRole("student");
  if (!profile) return;

  const items = await getCartItems();
  if (!items.length) {
    target.innerHTML = `<div class="alert alert-info">Your cart is empty. <a href="foods.html">Browse food</a>.</div>`;
    updateNavState();
    return;
  }

  target.innerHTML = `
    <div class="table-responsive">
      <table class="table align-middle">
        <thead><tr><th>Food</th><th>Price</th><th>Qty</th><th>Subtotal</th><th></th></tr></thead>
        <tbody>
          ${items.map((line) => `
            <tr>
              <td>${line.food.food_name}<br><span class="text-muted small">${line.food.cafeteria_name}</span></td>
              <td>${money(line.food.discount_price)}</td>
              <td><input class="form-control" style="max-width: 90px" type="number" min="1" max="${line.food.quantity}" value="${line.qty}" data-cart-qty="${line.id}"></td>
              <td>${money(line.food.discount_price * line.qty)}</td>
              <td><button class="btn btn-sm btn-outline-danger" data-cart-remove="${line.id}">Remove</button></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
    <div class="d-flex justify-content-between align-items-center">
      <strong>Total: ${money(cartTotal(items))}</strong>
      <a class="btn btn-success" href="checkout.html">Checkout</a>
    </div>
  `;

  document.querySelectorAll("[data-cart-qty]").forEach((input) => {
    input.addEventListener("change", () => updateQty(input.dataset.cartQty, Number(input.value)));
  });
  document.querySelectorAll("[data-cart-remove]").forEach((btn) => {
    btn.addEventListener("click", () => removeItem(btn.dataset.cartRemove));
  });
}

async function updateQty(id, qty) {
  const cart = getCart();
  const line = cart.find((item) => item.id === id);
  if (line) line.qty = Math.max(1, qty);
  saveCart(cart);
  await renderCart();
}

async function removeItem(id) {
  saveCart(getCart().filter((item) => item.id !== id));
  await renderCart();
}
