import { useState } from "react";
import { fallbackTo, PLACEHOLDER, productImage } from "../../utils/product.js";

const SLIDES = [
  { tag: "✦ Special Offer", title: "Upgrade Your Life", accent: "MyShop", text: "Discover amazing products at great prices. Shop smarter, live better!" },
  { tag: "✦ Fresh Picks",   title: "Find Your Style",   accent: "MyShop", text: "Browse fashion, beauty and art in one place." },
  { tag: "✦ Easy Shopping", title: "Order In Minutes",  accent: "MyShop", text: "Add to cart, check out and follow your order." },
];

export default function HeroBanner({ products, onShopNow }) {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const move = (step) => setIndex((i) => (i + step + SLIDES.length) % SLIDES.length);

  // The banner shows real photos from your own products
  const photos = products.filter((p) => p.image || p.imageUrl).slice(0, 3);

  return (
    <section className="ms-hero">
      <button type="button" className="ms-arrow left" onClick={() => move(-1)} aria-label="Previous slide">‹</button>

      <div className="ms-hero-text">
        <span className="ms-pill">{slide.tag}</span>
        <h1>{slide.title}<br />with <span>{slide.accent}</span></h1>
        <p>{slide.text}</p>
        <button type="button" className="ms-btn" onClick={onShopNow}>Shop Now →</button>
      </div>

      <div className="ms-hero-art">
        {photos.map((p) => (
          <img key={p.id} src={productImage(p)} alt={p.name} onError={fallbackTo(PLACEHOLDER)} />
        ))}
      </div>

      <button type="button" className="ms-arrow right" onClick={() => move(1)} aria-label="Next slide">›</button>

      <div className="ms-dots">
        {SLIDES.map((s, i) => (
          <button type="button" key={s.title} className={i === index ? "active" : ""}
            onClick={() => setIndex(i)} aria-label={`Slide ${i + 1}`} />
        ))}
      </div>
    </section>
  );
}
