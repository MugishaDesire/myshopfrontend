const PATHS = {
  bag: "M6 8h12l1 13H5L6 8zM9 8V6a3 3 0 016 0v2",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  box: "M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM4 7.5l8 4.5 8-4.5M12 12v9",
  cart: "M3 4h2l2.4 11h11L21 7H6M9 20h.01M18 20h.01",
  chart: "M5 20V11M12 20V4M19 20v-6",
  close: "M6 6l12 12M18 6L6 18",
  clock: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  filter: "M4 6h16M7 12h10M10 18h4",
  headset: "M4 14v-2a8 8 0 0116 0v2M4 14h3v5H4zM17 14h3v5h-3z",
  heart: "M12 20s-8-4.6-8-10.5A4.5 4.5 0 0112 6.6a4.5 4.5 0 018 2.9C20 15.4 12 20 12 20z",
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  logout: "M10 4H5v16h5M15 8l4 4-4 4M19 12H9",
  menu: "M4 6h16M4 12h16M4 18h16",
  money: "M3 6h18v12H3zM12 14.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  refresh: "M20 11a8 8 0 00-14-4L4 9M4 4v5h5M4 13a8 8 0 0014 4l2-2M20 20v-5h-5",
  search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
  send: "M22 3L2 11l7 2 2 7zM9 13l13-10",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  truck: "M3 6h11v10H3zM14 9h4l3 4v3h-7M7 19h.01M17 19h.01",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0",
  users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 4.5a3.5 3.5 0 010 6.5M17 14c2.5.5 4 3 4 6",
  wallet: "M4 6h15v13H4zM4 10h15M15 14.5h.01",
};

export default function Icon({ name, size = 20, filled = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
      fill={filled ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
