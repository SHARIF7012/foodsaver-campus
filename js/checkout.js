document.addEventListener("DOMContentLoaded", async () => {
  if (document.querySelector("[data-checkout-page]")) await renderCheckout();
});

async function renderCheckout() {
  const target = document.querySelector("[data-checkout-page]");
  if (!requireSupabaseConfig()) return;
  const profile = await requireRole("student");
  if (!profile) return;

  const items = await getCartItems();
  if (!items.length) {
    target.innerHTML = `<div class="alert alert-warning">Cart is empty. Add food before checkout.</div>`;
    return;
  }

  target.querySelector("[data-order-summary]").innerHTML = items.map((line) => `
    <li class="list-group-item d-flex justify-content-between">
      <span>${line.qty} x ${line.food.food_name}</span>
      <strong>${money(line.food.discount_price * line.qty)}</strong>
    </li>
  `).join("") + `<li class="list-group-item d-flex justify-content-between"><span>Service fee</span><strong>${money(0.5)}</strong></li>`;
  target.querySelector("[data-checkout-total]").textContent = money(cartTotal(items) + 0.5);

  target.querySelector("form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const total = cartTotal(items) + 0.5;
    const { data: order, error: orderError } = await sb()
      .from("orders")
      .insert({ student_id: profile.id, total_amount: total })
      .select()
      .single();
    if (orderError) {
      target.insertAdjacentHTML("afterbegin", `<div class="alert alert-danger">${orderError.message}</div>`);
      return;
    }

    const orderItems = items.map((line) => ({
      order_id: order.id,
      food_id: line.food.id,
      quantity: line.qty,
      price: Number(line.food.discount_price)
    }));
    const { error: itemError } = await sb().from("order_items").insert(orderItems);
    if (itemError) {
      target.insertAdjacentHTML("afterbegin", `<div class="alert alert-danger">${itemError.message}</div>`);
      return;
    }

    for (const line of items) {
      const nextQty = Math.max(0, Number(line.food.quantity) - line.qty);
      await sb()
        .from("foods")
        .update({ quantity: nextQty, status: nextQty === 0 ? "sold_out" : "available" })
        .eq("id", line.food.id);
    }

    const notifications = items.map((line) => ({
      seller_id: line.food.seller_id,
      student_id: profile.id,
      order_id: order.id,
      food_id: line.food.id,
      message: `New order received for ${line.food.food_name}. Quantity: ${line.qty}. Please prepare for pickup.`,
      is_read: false
    }));
    const { error: notificationError } = await sb().from("notifications").insert(notifications);
    if (notificationError) {
      target.insertAdjacentHTML("afterbegin", `<div class="alert alert-warning">Order saved, but notification failed: ${notificationError.message}</div>`);
    }

    localStorage.removeItem("cart");
    target.innerHTML = `
      <div class="alert alert-success">
        <h4>Payment Successful</h4>
        <p>Your mock transaction is saved in Supabase. Show this page at the pickup counter.</p>
        <a class="btn btn-success" href="profile.html">View order history</a>
      </div>
    `;
    updateNavState();
  });
}
