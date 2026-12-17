import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import api from "../api/axios.jsx";
import useCart from "../hooks/useCart.js";
import useCheckout from "../hooks/useCheckout.js";
import useWishlist from "../hooks/useWishlist.js";
import { getUser } from "../utils/storage.js";
import { filterProducts, normaliseProduct } from "../utils/product.js";

import ProductCard from "../components/product/ProductCard.jsx";
import ProductModal from "../components/product/ProductModal.jsx";
import SiteHeader from "../components/layout/SiteHeader.jsx";
import HeroBanner from "../components/home/HeroBanner.jsx";
import CategoryShowcase from "../components/home/CategoryShowcase.jsx";
import FilterDrawer from "../components/home/FilterDrawer.jsx";
import CartDrawer from "../components/home/CartDrawer.jsx";
import { PromoBanners, Perks, Testimonials, Newsletter } from "../components/home/PromoSections.jsx";
import "../components/home/home.css";

const BATCH = 10; // products added by each "More Products" click (2 rows of 5)

export default function Home() {
  const [products, setProducts] = useState([]);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [params] = useSearchParams();
  const location = useLocation();
  const [search, setSearch] = useState(params.get("q") || "");
  const [sortBy, setSortBy] = useState("default");
  const [selectedCategory, setSelectedCategory] = useState(params.get("category") || "All");
  const [priceRange, setPriceRange] = useState([0, 5000]);
  const [user] = useState(getUser);
  const { cart, count: cartCount, total, addToCart: addItem, changeQty, removeItem, clearCart: emptyCart, quantityOf } = useCart();
  const { wishlist, isWishlisted, toggleWishlist } = useWishlist();
  const { buyNow, checkout } = useCheckout();
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);
  const productsRef = useRef(null);

  // A link like /?category=Fashion or /?q=shoes (from the navbar or footer) updates the filters
  useEffect(() => {
    setSelectedCategory(params.get("category") || "All");
    setSearch(params.get("q") || "");
  }, [params]);

  // ── Fetch + normalise products ─────────────────────────
  useEffect(() => {
    api.get("/products")
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : (res.data?.data || res.data?.products || []);
        const normalised = raw.map(normaliseProduct);
        setProducts(normalised);
        if (normalised.length > 0) {
          const highest = Math.max(...normalised.map((p) => p.price));
          const ceiling = Math.ceil(highest / 100) * 100 || 5000;
          setMaxPrice(ceiling);
          setPriceRange([0, ceiling]);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Products fetch error:", err);
        setError("Failed to load products. Please check your connection and try again.");
        setLoading(false);
      });
  }, []);

  // ── Cart drawer ────────────────────────────────────────
  const addToCart = (product) => {
    addItem(product);
    setLastAdded(product);
    setCartOpen(true);
  };
  const clearCart = () => {
    emptyCart();
    setCartOpen(false);
  };
  const closeCart = () => {
    setCartOpen(false);
    setLastAdded(null);
  };

  // ── Search, filters, sort ──────────────────────────────
  const scrollToProducts = () => productsRef.current?.scrollIntoView({ behavior: "smooth" });

  const selectCategory = (category) => {
    setSelectedCategory(category);
    scrollToProducts();
  };

  const clearFilters = () => {
    setSelectedCategory("All");
    setPriceRange([0, maxPrice]);
    setSearch("");
    setSortBy("default");
  };

  const hasActiveFilters =
    selectedCategory !== "All" || priceRange[0] > 0 || priceRange[1] < maxPrice || !!search || sortBy !== "default";

  // Arriving from the menu on another page with "Filters & Sort"
  useEffect(() => {
    if (location.state?.openFilters) setFiltersOpen(true);
  }, [location.state]);

  const filteredProducts = filterProducts(products, { search, category: selectedCategory, priceRange, sortBy });

  // ── "More Products" ────────────────────────────────────
  // The count is remembered together with the filters it belongs to,
  // so changing a filter or searching starts again from the first batch.
  const filterKey = `${search}|${selectedCategory}|${priceRange}|${sortBy}`;
  const [more, setMore] = useState({ key: "", count: BATCH });
  const visibleCount = more.key === filterKey ? more.count : BATCH;
  const visibleProducts = filteredProducts.slice(0, visibleCount);
  const remaining = filteredProducts.length - visibleProducts.length;
  const showMore = () => setMore({ key: filterKey, count: visibleCount + BATCH });
  const cartTotal = total.toFixed(2);

  return (
    <div className="ms">
      <SiteHeader
        user={user}
        search={search} setSearch={setSearch} onSearchSubmit={scrollToProducts}
        cartCount={cartCount} cartTotal={cartTotal} wishlistCount={wishlist.length}
        onOpenCart={() => setCartOpen(true)}
        selectedCategory={selectedCategory} onSelectCategory={selectCategory}
        onOpenFilters={() => setFiltersOpen(true)} hasActiveFilters={hasActiveFilters}
      />

      <main className="ms-container">
        <HeroBanner products={products} onShopNow={scrollToProducts} />

        <CategoryShowcase products={products} selectedCategory={selectedCategory} onSelectCategory={selectCategory} />

        <section className="ms-products" ref={productsRef}>
          <div className="ms-section-head">
            <h2>🔥 Featured Products <small className="ms-meta">{filteredProducts.length} / {products.length}</small></h2>
            <button type="button" onClick={clearFilters}>View All Products →</button>
          </div>

          {error && <div className="ms-error">⚠️ {error}</div>}

          <div className="ms-grid">
            {loading ? (
              <div className="ms-note">Loading products...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="ms-note">
                <h3>📦 No products found</h3>
                <p>{search ? `No results for "${search}"` : "Try adjusting your filters."}</p>
                <button type="button" className="ms-btn" onClick={clearFilters}>Clear Filters</button>
              </div>
            ) : (
              visibleProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  cartQty={quantityOf(p.id)}
                  wishlisted={isWishlisted(p.id)}
                  onAddToCart={addToCart}
                  onBuyNow={buyNow}
                  onToggleWishlist={toggleWishlist}
                  onOpen={setSelectedProduct}
                />
              ))
            )}
          </div>

          {!loading && remaining > 0 && (
            <div className="ms-more">
              <button type="button" className="ms-btn" onClick={showMore}>More Products ↓</button>
              {/* <small className="ms-meta">Showing {visibleProducts.length} of {filteredProducts.length}</small> */}
            </div>
          )}
        </section>

        <PromoBanners deal={products[0]} onAddToCart={addToCart} onBuyNow={buyNow} onShopNow={scrollToProducts} />
        <Perks />
        {/* Pass real customer reviews here once your backend has them */}
        <Testimonials reviews={[]} />
        <Newsletter />
      </main>

      <FilterDrawer
        open={filtersOpen} onClose={() => setFiltersOpen(false)} products={products}
        selectedCategory={selectedCategory} setSelectedCategory={setSelectedCategory}
        priceRange={priceRange} setPriceRange={setPriceRange} ceiling={maxPrice}
        sortBy={sortBy} setSortBy={setSortBy}
        hasActiveFilters={hasActiveFilters} clearFilters={clearFilters}
        resultCount={filteredProducts.length}
      />

      {selectedProduct && (
        <ProductModal
          product={selectedProduct}
          cartQty={quantityOf(selectedProduct.id)}
          wishlisted={isWishlisted(selectedProduct.id)}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          onBuyNow={buyNow}
          onToggleWishlist={toggleWishlist}
        />
      )}

      <CartDrawer
        open={cartOpen} onClose={closeCart} cart={cart} lastAdded={lastAdded}
        count={cartCount} total={cartTotal}
        onChangeQty={changeQty} onRemove={removeItem} onClear={clearCart} onCheckout={() => checkout(cart)}
      />
    </div>
  );
}