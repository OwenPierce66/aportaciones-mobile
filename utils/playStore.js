/**
 * utils/playStore.js
 *
 * Compras con Google Play Billing (expo-iap), solo en Android. Una compra:
 * 1. El backend crea el registro pendiente y dice qué producto comprar (startRequest).
 * 2. Se abre la compra de Google Play con el id de ese registro (obfuscatedProfileId).
 * 3. Cuando Google avisa que se pagó, se manda el token al backend, que la verifica con
 *    Google y da lo comprado; luego se termina la compra aquí (finishTransaction). Una
 *    compra que no se termina en 3 días, Google la reembolsa.
 *
 * Las compras que quedaron sin terminar (la app se cerró, un pago en efectivo que tardó) se
 * retoman con reconcilePlayPurchases() al abrir la app.
 */
import api from '@api';
import { SUBSCRIPTION_PRODUCT, USES_PLAY_BILLING, confirmPathFor } from './playBilling';

// expo-iap solo existe en la app nativa: en la web y en las pruebas no se carga.
const iap = USES_PLAY_BILLING ? require('expo-iap') : null;

let connecting = null;
let listening = false;
// La compra que la pantalla está esperando (solo hay una a la vez).
let waiter = null;
const confirmedListeners = new Set();

/** Avisa cada vez que el backend confirma una compra (para recargar listas e insignias). */
export function onPlayPurchaseConfirmed(listener) {
  confirmedListeners.add(listener);
  return () => confirmedListeners.delete(listener);
}

function settle(recordId, outcome, value) {
  if (!waiter || (recordId && waiter.recordId !== recordId)) return;
  const current = waiter;
  waiter = null;
  current[outcome](value);
}

function isUserCancel(error) {
  return error?.code === iap?.ErrorCode?.UserCancelled;
}

async function handlePurchase(purchase) {
  const recordId = purchase?.obfuscatedProfileIdAndroid;
  if (purchase?.purchaseState === 'pending') {
    settle(recordId, 'resolve', { status: 'pending' });
    return;
  }
  const path = confirmPathFor(purchase?.productId, recordId);
  if (purchase?.purchaseState !== 'purchased' || !path || !purchase.purchaseToken) return;
  try {
    const response = await api.post(path, { purchase_token: purchase.purchaseToken });
    if (response.status === 202) {
      settle(recordId, 'resolve', { status: 'pending', data: response.data });
      return;
    }
    // Se termina solo cuando el backend ya la registró. Los productos únicos se consumen
    // para poder comprarlos otra vez; la suscripción solo se confirma.
    await iap.finishTransaction({ purchase, isConsumable: purchase.productId !== SUBSCRIPTION_PRODUCT }).catch(() => {});
    confirmedListeners.forEach((listener) => listener(response.data));
    settle(recordId, 'resolve', { status: 'confirmed', data: response.data });
  } catch (error) {
    settle(recordId, 'reject', error);
  }
}

/** Conecta con Google Play una sola vez y escucha las compras. */
export function connectPlayStore() {
  if (!iap) return Promise.reject(new Error('Los pagos con Google Play solo existen en la app de Android.'));
  if (!connecting) {
    connecting = iap.initConnection()
      .then(() => {
        if (!listening) {
          listening = true;
          iap.purchaseUpdatedListener((purchase) => { handlePurchase(purchase); });
          iap.purchaseErrorListener((error) => {
            if (isUserCancel(error)) settle(null, 'resolve', { status: 'cancelled' });
            else settle(null, 'reject', error);
          });
        }
        return true;
      })
      .catch((error) => {
        connecting = null;
        throw error;
      });
  }
  return connecting;
}

/**
 * Precio en la moneda de la persona de cada producto, como lo da Google Play:
 * { [productId o plan base]: "$29.00" }. Si Google no responde, objeto vacío.
 */
export async function fetchPlayPrices({ subscription = false, products = [] } = {}) {
  if (!iap) return {};
  try {
    await connectPlayStore();
    const prices = {};
    if (subscription) {
      const [sub] = await iap.fetchProducts({ skus: [SUBSCRIPTION_PRODUCT], type: 'subs' });
      (sub?.subscriptionOffers || []).forEach((offer) => {
        if (offer.basePlanIdAndroid && !prices[offer.basePlanIdAndroid]) prices[offer.basePlanIdAndroid] = offer.displayPrice;
      });
    }
    if (products.length) {
      const items = await iap.fetchProducts({ skus: products, type: 'in-app' });
      (items || []).forEach((item) => { prices[item.id] = item.displayPrice; });
    }
    return prices;
  } catch {
    return {};
  }
}

/**
 * Compra con Google Play. `startRequest()` pide al backend empezar y devuelve su respuesta
 * ({ product_id, base_plan_id, obfuscated_account_id, obfuscated_profile_id, ... }).
 * Resuelve { status: 'confirmed' | 'pending' | 'cancelled', data? }; lanza los errores
 * del backend o de Google Play.
 */
export async function buyWithPlay(startRequest) {
  await connectPlayStore();
  const { data } = await startRequest();
  const recordId = data.obfuscated_profile_id;
  const google = {
    skus: [data.product_id],
    obfuscatedAccountId: data.obfuscated_account_id,
    obfuscatedProfileId: recordId,
  };
  let type = 'in-app';
  if (data.base_plan_id) {
    type = 'subs';
    const [sub] = await iap.fetchProducts({ skus: [data.product_id], type: 'subs' });
    const offer = (sub?.subscriptionOffers || []).find(
      (candidate) => candidate.basePlanIdAndroid === data.base_plan_id && candidate.offerTokenAndroid,
    );
    if (!offer) throw new Error('Este nivel no está disponible en Google Play por ahora.');
    google.subscriptionOffers = [{ sku: data.product_id, offerToken: offer.offerTokenAndroid }];
  }

  // Si quedó otra compra esperando (se cerró la hoja a la mitad), deja de esperarla.
  settle(null, 'resolve', { status: 'cancelled' });
  const result = new Promise((resolve, reject) => { waiter = { recordId, resolve, reject }; });
  try {
    await iap.requestPurchase({ request: { google }, type });
  } catch (error) {
    if (isUserCancel(error)) {
      settle(recordId, 'resolve', { status: 'cancelled' });
    } else {
      settle(recordId, 'reject', error);
    }
  }
  return result;
}

/** Retoma las compras que Google ya cobró pero la app no terminó (al abrir la app). */
export async function reconcilePlayPurchases() {
  if (!iap) return;
  try {
    await connectPlayStore();
    const purchases = await iap.getAvailablePurchases();
    for (const purchase of purchases || []) {
      // Una suscripción ya confirmada sigue apareciendo mientras está activa: no hay nada que hacer.
      if (purchase.productId === SUBSCRIPTION_PRODUCT && purchase.isAcknowledgedAndroid) continue;
      await handlePurchase(purchase);
    }
  } catch {
    // Sin Google Play o sin red: se intenta la próxima vez que se abra la app.
  }
}

/** Abre en Google Play la suscripción (para apagar o prender la renovación). */
export async function openPlaySubscriptions(packageName = 'com.aportaciones.app') {
  if (!iap) return;
  await connectPlayStore();
  await iap.deepLinkToSubscriptions({ skuAndroid: SUBSCRIPTION_PRODUCT, packageNameAndroid: packageName });
}
