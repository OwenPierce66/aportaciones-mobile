/**
 * __tests__/utils/playStore.test.js
 *
 * Compras con Google Play: se compra con el id del registro del backend, se confirma con el
 * backend y solo entonces se termina la compra (consumiendo los productos únicos).
 */

const mockIap = {
  ErrorCode: { UserCancelled: 'user-cancelled' },
  initConnection: jest.fn(() => Promise.resolve(true)),
  purchaseUpdatedListener: jest.fn(),
  purchaseErrorListener: jest.fn(),
  fetchProducts: jest.fn(),
  requestPurchase: jest.fn(() => Promise.resolve(null)),
  finishTransaction: jest.fn(() => Promise.resolve()),
  getAvailablePurchases: jest.fn(() => Promise.resolve([])),
  deepLinkToSubscriptions: jest.fn(() => Promise.resolve()),
};
jest.mock('expo-iap', () => mockIap);

const mockApi = { post: jest.fn() };
jest.mock('@api', () => ({ __esModule: true, default: mockApi }));

let playStore;
let onPurchase;
let onError;

beforeEach(() => {
  jest.clearAllMocks();
  mockIap.purchaseUpdatedListener.mockImplementation((listener) => { onPurchase = listener; });
  mockIap.purchaseErrorListener.mockImplementation((listener) => { onError = listener; });
  // El módulo decide al cargarse si hay Google Play: se carga como en Android.
  jest.isolateModules(() => {
    require('react-native').Platform.OS = 'android';
    playStore = require('../../utils/playStore');
  });
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const purchase = (overrides = {}) => ({
  productId: 'suscripcion_mensual',
  purchaseState: 'purchased',
  purchaseToken: 'tok-1',
  obfuscatedProfileIdAndroid: 'rec-1',
  ...overrides,
});

describe('buyWithPlay', () => {
  it('compra la suscripción con el plan del nivel y el id del registro, y la confirma con el backend', async () => {
    mockIap.fetchProducts.mockResolvedValue([{
      id: 'suscripcion_mensual',
      subscriptionOffers: [
        { basePlanIdAndroid: 'mensual-29', offerTokenAndroid: 'offer-29', displayPrice: '$29.00' },
        { basePlanIdAndroid: 'mensual-49', offerTokenAndroid: 'offer-49', displayPrice: '$49.00' },
      ],
    }]);
    mockApi.post.mockResolvedValue({ status: 200, data: { subscription: { id: 'rec-1', is_active: true } } });
    const start = jest.fn(() => Promise.resolve({
      data: {
        product_id: 'suscripcion_mensual',
        base_plan_id: 'mensual-49',
        obfuscated_account_id: 'acc',
        obfuscated_profile_id: 'rec-1',
      },
    }));

    const result = playStore.buyWithPlay(start);
    await flush();
    expect(mockIap.requestPurchase).toHaveBeenCalledWith({
      type: 'subs',
      request: {
        google: {
          skus: ['suscripcion_mensual'],
          obfuscatedAccountId: 'acc',
          obfuscatedProfileId: 'rec-1',
          subscriptionOffers: [{ sku: 'suscripcion_mensual', offerToken: 'offer-49' }],
        },
      },
    });

    onPurchase(purchase());
    await expect(result).resolves.toMatchObject({ status: 'confirmed' });
    expect(mockApi.post).toHaveBeenCalledWith('subscriptions/rec-1/play/confirm/', { purchase_token: 'tok-1' });
    expect(mockIap.finishTransaction).toHaveBeenCalledWith({ purchase: purchase(), isConsumable: false });
  });

  it('el mes de regalo y el apoyo se consumen para poder comprarlos otra vez', async () => {
    mockApi.post.mockResolvedValue({ status: 200, data: { support: { status: 'paid' } } });
    const start = () => Promise.resolve({
      data: { product_id: 'apoyo_50', base_plan_id: null, obfuscated_account_id: 'acc', obfuscated_profile_id: 'rec-9' },
    });

    const result = playStore.buyWithPlay(start);
    await flush();
    expect(mockIap.requestPurchase.mock.calls[0][0].type).toBe('in-app');
    const bought = purchase({ productId: 'apoyo_50', obfuscatedProfileIdAndroid: 'rec-9', purchaseToken: 'tok-s' });
    onPurchase(bought);

    await expect(result).resolves.toMatchObject({ status: 'confirmed' });
    expect(mockApi.post).toHaveBeenCalledWith('petition-supports/rec-9/play/confirm/', { purchase_token: 'tok-s' });
    expect(mockIap.finishTransaction).toHaveBeenCalledWith({ purchase: bought, isConsumable: true });
  });

  it('si la persona cancela no se confirma nada', async () => {
    const start = () => Promise.resolve({
      data: { product_id: 'regalo_mes_29', base_plan_id: null, obfuscated_account_id: 'acc', obfuscated_profile_id: 'rec-2' },
    });
    const result = playStore.buyWithPlay(start);
    await flush();
    onError({ code: 'user-cancelled', message: 'cancelado' });

    await expect(result).resolves.toEqual({ status: 'cancelled' });
    expect(mockApi.post).not.toHaveBeenCalled();
  });

  it('un pago pendiente (en efectivo) no se termina hasta que se pague', async () => {
    const start = () => Promise.resolve({
      data: { product_id: 'regalo_mes_29', base_plan_id: null, obfuscated_account_id: 'acc', obfuscated_profile_id: 'rec-3' },
    });
    const result = playStore.buyWithPlay(start);
    await flush();
    onPurchase(purchase({ productId: 'regalo_mes_29', purchaseState: 'pending', obfuscatedProfileIdAndroid: 'rec-3' }));

    await expect(result).resolves.toEqual({ status: 'pending' });
    expect(mockApi.post).not.toHaveBeenCalled();
    expect(mockIap.finishTransaction).not.toHaveBeenCalled();
  });

  it('si el backend todavía la ve pendiente, no se termina la compra', async () => {
    mockApi.post.mockResolvedValue({ status: 202, data: { detail: 'pendiente' } });
    const start = () => Promise.resolve({
      data: { product_id: 'regalo_mes_49', base_plan_id: null, obfuscated_account_id: 'acc', obfuscated_profile_id: 'rec-4' },
    });
    const result = playStore.buyWithPlay(start);
    await flush();
    onPurchase(purchase({ productId: 'regalo_mes_49', obfuscatedProfileIdAndroid: 'rec-4' }));

    await expect(result).resolves.toMatchObject({ status: 'pending' });
    expect(mockIap.finishTransaction).not.toHaveBeenCalled();
  });

  it('si el nivel no está en Google Play, avisa antes de abrir la compra', async () => {
    mockIap.fetchProducts.mockResolvedValue([{ id: 'suscripcion_mensual', subscriptionOffers: [] }]);
    const start = () => Promise.resolve({
      data: { product_id: 'suscripcion_mensual', base_plan_id: 'mensual-99', obfuscated_account_id: 'acc', obfuscated_profile_id: 'rec-5' },
    });
    await expect(playStore.buyWithPlay(start)).rejects.toThrow('no está disponible');
    expect(mockIap.requestPurchase).not.toHaveBeenCalled();
  });
});

describe('reconcilePlayPurchases', () => {
  it('confirma las compras sin terminar y deja en paz la suscripción ya confirmada', async () => {
    mockApi.post.mockResolvedValue({ status: 200, data: {} });
    const gift = purchase({ productId: 'regalo_mes_29', purchaseToken: 'tok-g', obfuscatedProfileIdAndroid: 'rec-7' });
    mockIap.getAvailablePurchases.mockResolvedValue([
      purchase({ isAcknowledgedAndroid: true }),
      gift,
    ]);

    await playStore.reconcilePlayPurchases();

    expect(mockApi.post).toHaveBeenCalledTimes(1);
    expect(mockApi.post).toHaveBeenCalledWith('subscriptions/rec-7/play/confirm/', { purchase_token: 'tok-g' });
    expect(mockIap.finishTransaction).toHaveBeenCalledWith({ purchase: gift, isConsumable: true });
  });
});
