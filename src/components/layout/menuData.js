// The four pages that show the shared header (with the menu toggle in it)
export const PAGES = [
  { to: "/",         label: "Home",     icon: "home" },
  { to: "/about",    label: "About Us", icon: "user" },
  { to: "/services", label: "Services", icon: "box" },
  { to: "/contact",  label: "Contact",  icon: "send" },
];

export const HEADER_PAGES = PAGES.map((p) => p.to);
