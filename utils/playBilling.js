/**
 * utils/playBilling.js
 *
 * Cobro con Google Play (solo la app de Android). Google exige su cobro para lo que se paga
 * dentro de la app y no admite montos libres: hay niveles fijos. La web sigue con Stripe y
 * monto libre. Los ids son los mismos del backend (api/google_play.py) y de Play Console:
 *
 * - Suscripción "suscripcion_mensual" (planes base "mensual-29", "mensual-49", "mensual-99"):
 *   se renueva sola y es solo para uno mismo (Google deja una sola suscripción activa por
 *   producto y cuenta de Google).
 * - "regalo_mes_29/49/99": un mes de suscripción para OTRO perfil, sin renovación.
 * - "apoyo_20/50/100": apoyo único a una petición.
 */
import { Platform } from 'react-native';

export const USES_PLAY_BILLING = Platform.OS === 'android';

export const SUBSCRIPTION_PRODUCT = 'suscripcion_mensual';
export const SUBSCRIPTION_TIERS = [
  { tier: 29, plan: 'mensual-29' },
  { tier: 49, plan: 'mensual-49' },
  { tier: 99, plan: 'mensual-99' },
];
export const GIFT_TIERS = [
  { tier: 29, product: 'regalo_mes_29' },
  { tier: 49, product: 'regalo_mes_49' },
  { tier: 99, product: 'regalo_mes_99' },
];
export const SUPPORT_TIERS = [
  { tier: 20, product: 'apoyo_20' },
  { tier: 50, product: 'apoyo_50' },
  { tier: 100, product: 'apoyo_100' },
];

export const GIFT_PRODUCTS = new Set(GIFT_TIERS.map((option) => option.product));
export const SUPPORT_PRODUCTS = new Set(SUPPORT_TIERS.map((option) => option.product));

/** Si se puede pagar desde aquí: en Android con Google Play, en la web con Stripe. */
export function paymentsEnabled(data) {
  return Boolean(USES_PLAY_BILLING ? data?.play_enabled : data?.stripe_enabled);
}

/** "$29 MXN" mientras Google Play no da el precio en la moneda de la persona. */
export function fallbackPrice(tier) {
  return `$${tier} MXN`;
}

/** Ruta del backend que confirma una compra, según su producto. */
export function confirmPathFor(productId, recordId) {
  if (!recordId) return null;
  if (productId === SUBSCRIPTION_PRODUCT || GIFT_PRODUCTS.has(productId)) {
    return `subscriptions/${recordId}/play/confirm/`;
  }
  if (SUPPORT_PRODUCTS.has(productId)) return `petition-supports/${recordId}/play/confirm/`;
  return null;
}
