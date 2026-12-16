import { useState, useEffect } from "react";
import { fallbackTo, PLACEHOLDER, productImage } from "../../utils/product.js";

const SLIDES = [
  { tag: "✦ Special Offer", title: "Upgrade Your Life", accent: "MyShop", text: "Discover amazing products at great prices. Shop smarter, live better!" },
  { tag: "✦ Fresh Picks",   title: "Find Your Style",   accent: "MyShop", text: "Browse fashion, beauty and art in one place." },
  { tag: "✦ Easy Shopping", title: "Order In Minutes",  accent: "MyShop", text: "Add to cart, check out and follow your order." },
];

const SLIDE_TIME = 4000; // milliseconds each slide stays on screen

// A remainder that is never negative, so going "back" from 0 still works
const wrap = (n, length) => ((n % length) + length) % length;

export default function HeroBanner({ products, onShopNow }) {
  const [step, setStep] = useState(0);          // counts slide changes
  const [paused, setPaused] = useState(false);  // true while the cursor is on the photos

  const index = wrap(step, SLIDES.length);
  const slide = SLIDES[index];
  const move = (amount) => setStep((s) => s + amount);

  // Each slide shows the next group of (up to) 3 products that have a photo
  const withImages = products.filter((p) => p.image || p.imageUrl);
  const count = Math.min(3, withImages.length);
  const start = withImages.length > 3 ? step * 3 : step;
  const photos = Array.from({ length: count }, (_, i) => withImages[wrap(start + i, withImages.length)]);

  // Autoplay: wait, then go to the next slide
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (paused || reduceMotion) return;

    const timer = setTimeout(() => setStep((s) => s + 1), SLIDE_TIME);
    return () => clearTimeout(timer); // cancel the old timer before starting a new one
  }, [step, paused]);

  return (
    <section className="ms-hero">
      <button type="button" className="ms-arrow left" onClick={() => move(-1)} aria-label="Previous slide">‹</button>

      {/* changing the key re-creates the div, which replays the slide-in animation */}
      <div className="ms-hero-text ms-slide-in" key={`text-${step}`}>
        <span className="ms-pill">{slide.tag}</span>
        <h1>{slide.title}<br />with <span>{slide.accent}</span></h1>
        <p>{slide.text}</p>
        <button type="button" className="ms-btn" onClick={onShopNow}>Shop Now →</button>
      </div>

      <div
        className="ms-hero-art"
        onPointerEnter={(e) => e.pointerType === "mouse" && setPaused(true)}
        onPointerLeave={() => setPaused(false)}
      >
        <div className="ms-hero-photos ms-slide-in" key={`photos-${step}`}>
          {photos.map((p) => (
            <figure key={p.id}>
              <img src={productImage(p)} alt={p.name} onError={fallbackTo(PLACEHOLDER)} />
              <figcaption>{p.name}</figcaption>
            </figure>
          ))}
        </div>
      </div>

      <button type="button" className="ms-arrow right" onClick={() => move(1)} aria-label="Next slide">›</button>

      <div className="ms-dots">
        {SLIDES.map((s, i) => (
          <button type="button" key={s.title} className={i === index ? "active" : ""}
            onClick={() => move(i - index)} aria-label={`Slide ${i + 1}`} />
        ))}
      </div>
    </section>
  );
}