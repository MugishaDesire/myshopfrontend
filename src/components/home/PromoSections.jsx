import { useState } from "react";
import Icon from "../Icon.jsx";

export function PromoBanners({ deal, onAddToCart, onBuyNow, onShopNow }) {
  return (
    <section className="ms-promos">
      <div className="ms-promo dark">
        <h3>Deal of the Day</h3>
        {deal ? (
          <>
            <p>{deal.name} · ${deal.price.toFixed(2)}</p>
            <div className="ms-promo-actions">
              <button type="button" className="ms-btn gold" disabled={deal.stock <= 0} onClick={() => onAddToCart(deal)}>Add to Cart</button>
              <button type="button" className="ms-btn light" disabled={deal.stock <= 0} onClick={() => onBuyNow(deal)}>Buy Now</button>
            </div>
          </>
        ) : <p>New offers are coming soon.</p>}
      </div>

      <div className="ms-promo soft">
        <span className="ms-promo-icon"><Icon name="truck" size={56} /></span>
        <div>
          <h3>Fast &amp; Free Delivery</h3>
          <p>On orders over $100</p>
          <button type="button" className="ms-link" onClick={onShopNow}>Start Shopping →</button>
        </div>
      </div>
    </section>
  );
}

// Edit these so they match your real shop policies
const PERKS = [
  { icon: "shield",  title: "Secure Payments", text: "Pay safely at checkout" },
  { icon: "truck",   title: "Free Shipping",   text: "On orders over $100" },
  { icon: "refresh", title: "Easy Returns",    text: "Ask us about returns" },
  { icon: "headset", title: "Support",         text: "We're here to help" },
];

export function Perks() {
  return (
    <section className="ms-perks">
      {PERKS.map((perk) => (
        <div key={perk.title}>
          <span><Icon name={perk.icon} size={28} /></span>
          <p><b>{perk.title}</b><small>{perk.text}</small></p>
        </div>
      ))}
    </section>
  );
}

// Renders only real reviews. With an empty list the section stays hidden.
export function Testimonials({ reviews = [] }) {
  if (reviews.length === 0) return null;
  return (
    <section>
      <div className="ms-section-head"><h2>⭐ What Our Customers Say</h2></div>
      <div className="ms-reviews">
        {reviews.map((r) => (
          <figure key={r.id}>
            <blockquote>{r.comment}</blockquote>
            <figcaption>— {r.name} <span>{"★".repeat(r.rating)}</span></figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function Newsletter() {
  const [message, setMessage] = useState("");
  // There is no subscribe endpoint yet, so we say so instead of pretending
  const handleSubmit = (e) => {
    e.preventDefault();
    setMessage("Subscriptions aren't open yet. Please check back soon.");
  };

  return (
    <section className="ms-newsletter">
      <span><Icon name="send" size={38} /></span>
      <div>
        <h3>Stay Updated!</h3>
        <p>{message || "Get the latest offers and updates in your inbox."}</p>
      </div>
      <form onSubmit={handleSubmit}>
        <input type="email" required placeholder="Enter your email address" aria-label="Email address" />
        <button type="submit" className="ms-btn">Subscribe</button>
      </form>
    </section>
  );
}
