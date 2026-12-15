// Read JSON from localStorage without crashing on missing or bad data
export function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

// The logged-in customer (or courier), or null
export function getUser() {
  const user = readStorage("user", null);
  return user && typeof user === "object" ? user : null;
}

export function getInitials(user) {
  const name = user?.fullname || user?.name || user?.email || "U";
  return name.split(" ").map((word) => word[0]).join("").toUpperCase().slice(0, 2);
}
