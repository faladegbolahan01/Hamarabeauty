"use strict";
/* ============================================================
   HAMARA BEAUTY — CHECKOUT.JS
   100% client-side — Flutterwave + Pay on Delivery
   Orders saved to localStorage (hamaraOrders)
============================================================ */

const CART_KEY       = "hamaraCart";
const ORDERS_KEY     = "hamaraOrders";
const FLUTTERWAVE_PUBLIC_KEY = "FLWPUBK_TEST-2e1e8cd83641d77b647d4f555823efeb-X";
// ↑ Replace with your LIVE key from Flutterwave dashboard

const SHIPPING_FEE = 0;

function getCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch { return []; }
}
function getOrders() {
  try { return JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]"); } catch { return []; }
}
function saveOrders(list) { localStorage.setItem(ORDERS_KEY, JSON.stringify(list)); }

function makeRef(prefix) {
  return prefix + "-" + Date.now().toString(36).toUpperCase().slice(-5) +
         Math.random().toString(36).toUpperCase().slice(2, 4);
}

function fmt(n) {
  return "₦" + Number(n || 0).toLocaleString("en-NG");
}

/* ---- render cart summary ---- */
const cart = getCart();
const summaryEl = document.getElementById("orderSummary");
const totalEl   = document.getElementById("orderTotal");
const subtotalEl = document.getElementById("orderSubtotal");

if (cart.length === 0) {
  if (summaryEl) summaryEl.innerHTML = "<p>Your cart is empty. <a href='shop.html'>Go shopping</a></p>";
} else {
  if (summaryEl) {
    summaryEl.innerHTML = cart.map(item =>
      `<div class="summary-item">
        <span>${item.name} ${item.quantity > 1 ? "×" + item.quantity : ""}</span>
        <span>${fmt((item.price || 0) * (item.quantity || 1))}</span>
      </div>`
    ).join("");
  }
  const subtotal = cart.reduce((s, i) => s + (i.price || 0) * (i.quantity || 1), 0);
  const total    = subtotal + SHIPPING_FEE;
  if (subtotalEl) subtotalEl.textContent = fmt(subtotal);
  if (totalEl)    totalEl.textContent    = fmt(total);
}

/* ---- save order ---- */
function saveOrder(order) {
  const orders = getOrders();
  orders.unshift(order);
  saveOrders(orders);
  localStorage.setItem("hamaraLastOrder", JSON.stringify(order));
}

/* ---- Flutterwave payment ---- */
function launchFlutterwave(order, txRef) {
  return new Promise((resolve, reject) => {
    window.FlutterwaveCheckout({
      public_key: FLUTTERWAVE_PUBLIC_KEY,
      tx_ref: txRef,
      amount: order.total,
      currency: "NGN",
      payment_options: "card,ussd,banktransfer",
      customer: {
        email: order.customerEmail || "customer@hamarabeauty.com",
        phone_number: order.customerPhone || "",
        name: order.customerName || "Customer"
      },
      customizations: {
        title: "Hamara Beauty",
        description: `Order ${order.reference}`,
        logo: "https://faladegbolahan01.github.io/Hamarabeauty/assets/logo.png"
      },
      callback: function(response) {
        if (response.status === "successful" || response.status === "completed") {
          order.paymentStatus = "paid";
          order.flutterwaveRef = response.transaction_id || response.flw_ref;
          saveOrder(order);
          localStorage.removeItem(CART_KEY);
          resolve(response);
          window.location.href = "order-success.html";
        } else {
          order.paymentStatus = "failed";
          saveOrder(order);
          reject(response);
        }
      },
      onclose: function() {
        reject(new Error("Payment window closed"));
      }
    });
  });
}

/* ---- form submit ---- */
const checkoutForm = document.getElementById("checkoutForm");
if (checkoutForm) {
  checkoutForm.addEventListener("submit", async function(e) {
    e.preventDefault();

    if (cart.length === 0) {
      alert("Your cart is empty!");
      return;
    }

    const subtotal = cart.reduce((s, i) => s + (i.price || 0) * (i.quantity || 1), 0);
    const total    = subtotal + SHIPPING_FEE;

    const customerName  = (document.getElementById("fullName")  || document.getElementById("name") || {}).value  || "";
    const customerEmail = (document.getElementById("email") || {}).value || "";
    const customerPhone = (document.getElementById("phone") || {}).value || "";
    const address       = (document.getElementById("address") || {}).value || "";
    const city          = (document.getElementById("city") || {}).value || "";
    const paymentMethod = document.querySelector('input[name="payment"]:checked')?.value || "flutterwave";

    const order = {
      id:            makeRef("ORD"),
      reference:     makeRef("ORD"),
      items:         cart,
      subtotal,
      total,
      currency:      "NGN",
      paymentMethod,
      paymentStatus: "pending",
      customerName,
      customerEmail,
      customerPhone,
      deliveryInfo:  { address, city },
      createdAt:     new Date().toISOString()
    };

    if (paymentMethod === "pay_on_delivery") {
      order.paymentStatus = "unpaid";
      saveOrder(order);
      localStorage.removeItem(CART_KEY);
      window.location.href = "order-success.html";
      return;
    }

    /* card payment via Flutterwave */
    const txRef = "HAMARA-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    order.txRef = txRef;

    try {
      await launchFlutterwave(order, txRef);
    } catch (err) {
      console.error("Payment error:", err);
      if (err.message !== "Payment window closed") {
        alert("Payment was not completed. Please try again.");
      }
    }
  });
}
