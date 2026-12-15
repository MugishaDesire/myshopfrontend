export const FREE_SHIPPING_OVER = 100;
export const getShipping = (subtotal) =>
  subtotal === 0 || subtotal > FREE_SHIPPING_OVER ? 0 : 9.99;
