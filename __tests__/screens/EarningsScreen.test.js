/**
 * __tests__/screens/EarningsScreen.test.js
 *
 * Mi saldo: lo disponible, pedir el pago y marcarlo pagado (administración).
 */
import React from 'react';
import { Alert, Text, TextInput } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import api from '@api';
import EarningsScreen, { payoutBlockedReason } from '../../screens/EarningsScreen';
import PayoutSheet, { isValidClabe } from '../../components/PayoutSheet';
import PayoutAdminCard from '../../components/PayoutAdminCard';

jest.mock('@api', () => ({
  __esModule: true,
  default: { defaults: { baseURL: 'https://servidor.example/api/' }, get: jest.fn(), post: jest.fn(), patch: jest.fn(), delete: jest.fn() },
}));

const CLABE = '032180000118359719';
const PAYOUT = { id: 'p1', amount_mxn: '300.00', status: 'requested', holder_name: 'Luis Pérez', clabe_last4: '9719', reference: '', note: '', requested_at: '2026-12-01T12:00:00Z', paid_at: null };
const SUMMARY = {
  available_mxn: '300.00', pending_mxn: '11.18', paid_mxn: '0.00', next_release: '2026-12-15T12:00:00Z',
  commission_percent: '10', min_payout_mxn: '200.00', can_request: true, last_account: null, payouts: [],
  items: [
    { id: 'e1', payer: { id: 'ana', username: 'ana' }, provider: 'stripe', amount: '16.00', currency: 'mxn', gross_mxn: '16.00',
      fee_mxn: '3.58', commission_mxn: '1.24', net_mxn: '11.18', status: 'pending', charged_at: '2026-12-01T12:00:00Z', available_at: '2026-12-15T12:00:00Z' },
    { id: 'e2', payer: null, provider: 'google_play', amount: '29.00', currency: 'mxn', gross_mxn: '29.00',
      fee_mxn: '4.35', commission_mxn: '2.47', net_mxn: '0.00', status: 'refunded', charged_at: '2026-11-01T12:00:00Z', available_at: '2026-12-15T12:00:00Z' },
  ],
};

const textsOf = (renderer) => renderer.root.findAllByType(Text)
  .map((node) => [].concat(node.props.children).flat().filter((part) => ['string', 'number'].includes(typeof part)).join(''));
const byLabel = (renderer, label) => renderer.root.findAll((node) => node.props.accessibilityLabel === label && node.props.onPress)[0];
const press = (renderer, label) => act(async () => { await byLabel(renderer, label).props.onPress(); });
const pressText = (renderer, text) => act(async () => {
  let node = renderer.root.findAllByType(Text).find((item) => item.props.children === text);
  while (!node.props.onPress) node = node.parent;
  await node.props.onPress();
});
const type = (renderer, placeholder, value) => act(() => {
  renderer.root.findAllByType(TextInput).find((node) => node.props.placeholder === placeholder).props.onChangeText(value);
});
const flush = async () => {
  for (let i = 0; i < 4; i += 1) await act(async () => { jest.runOnlyPendingTimers(); await Promise.resolve(); });
};

let mounted;
let client;
beforeEach(() => {
  jest.useFakeTimers();
  ['get', 'post', 'patch', 'delete'].forEach((method) => api[method].mockReset());
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  Alert.alert.mockClear();
});
afterEach(() => {
  act(() => mounted?.unmount());
  client?.clear();
  mounted = null;
  jest.useRealTimers();
});

const renderScreen = async (summary) => {
  api.get.mockResolvedValue({ data: { ...SUMMARY, ...summary } });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    mounted = TestRenderer.create(
      <QueryClientProvider client={client}>
        <EarningsScreen navigation={{ canGoBack: () => true, goBack: jest.fn(), navigate: jest.fn() }} />
      </QueryClientProvider>,
    );
  });
  await flush();
  return mounted;
};
const render = (element) => {
  act(() => { mounted = TestRenderer.create(element); });
  return mounted;
};

describe('mi saldo', () => {
  it('muestra lo disponible, lo que falta por liberar y cada cobro con sus descuentos', async () => {
    const texts = textsOf(await renderScreen());
    expect(texts).toEqual(expect.arrayContaining(['$300.00 MXN', '@ana', 'Alguien', 'Reembolsado']));
    expect(texts.some((text) => text.includes('Stripe $3.58 MXN · comisión $1.24 MXN'))).toBe(true);
    expect(texts.some((text) => text.includes('10 % de comisión'))).toBe(true);
    expect(byLabel(mounted, 'Pedir mi pago').props.disabled).toBe(false);
  });

  it('dice por qué aún no se puede cobrar', () => {
    expect(payoutBlockedReason(SUMMARY)).toBeNull();
    const blocked = { ...SUMMARY, can_request: false };
    expect(payoutBlockedReason({ ...blocked, available_mxn: '50.00' })).toContain('$200.00 MXN');
    expect(payoutBlockedReason({ ...blocked, payouts: [PAYOUT] })).toContain('en camino');
    expect(payoutBlockedReason({ ...blocked, available_mxn: '-10.00' })).toContain('reembolso');
  });

  it('cancela lo pedido con confirmación y el saldo regresa', async () => {
    const renderer = await renderScreen({ available_mxn: '0.00', can_request: false, payouts: [PAYOUT] });
    expect(textsOf(renderer)).toContain('Ya pediste tu pago: está en camino.');
    api.delete.mockResolvedValue({ data: { ...SUMMARY, payouts: [{ ...PAYOUT, status: 'canceled' }] } });
    await pressText(renderer, 'Cancelar');
    expect(api.delete).not.toHaveBeenCalled();
    await act(async () => { await Alert.alert.mock.calls[0][2][1].onPress(); });
    await flush();
    expect(api.delete).toHaveBeenCalledWith('earnings/payouts/p1/');
    expect(textsOf(renderer)).toContain('$300.00 MXN');
  });
});

describe('pedir el pago', () => {
  const sheet = (props) => render(
    <PayoutSheet visible onClose={jest.fn()} amount="300.00" lastAccount={null} onDone={jest.fn()} {...props} />,
  );

  it('revisa la CLABE con su dígito verificador', () => {
    expect(isValidClabe(CLABE)).toBe(true);
    expect(isValidClabe('0321 8000 0118 3597 19')).toBe(true);
    ['', '123', '032180000118359718', '302180000118359719'].forEach((bad) => expect(isValidClabe(bad)).toBe(false));
  });

  it('no se manda sin cuenta válida y las dos casillas', async () => {
    const renderer = sheet();
    type(renderer, 'Nombre completo del titular', 'Luis Pérez López');
    type(renderer, 'CLABE (18 números)', '032180000118359718');
    await press(renderer, 'Confirmar solicitud de pago');
    expect(api.post).not.toHaveBeenCalled();
    expect(textsOf(renderer)).toEqual(expect.arrayContaining([
      expect.stringContaining('Esa CLABE no es válida'), 'Marca las dos casillas para continuar.',
    ]));
  });

  it('manda la cuenta con el consentimiento', async () => {
    const onDone = jest.fn();
    api.post.mockResolvedValue({ data: SUMMARY });
    const renderer = sheet({ onDone });
    type(renderer, 'Nombre completo del titular', ' Luis Pérez López ');
    type(renderer, 'CLABE (18 números)', '0321 8000 0118 3597 19');
    await press(renderer, 'Tengo 18 años o más');
    await press(renderer, 'Acepto el uso de mis datos bancarios');
    await press(renderer, 'Confirmar solicitud de pago');
    expect(api.post).toHaveBeenCalledWith('earnings/payouts/', {
      holder_name: 'Luis Pérez López', clabe: CLABE, is_adult: true, data_consent: true,
    });
    expect(onDone).toHaveBeenCalledWith(SUMMARY);
  });

  it('puede usar la última cuenta sin escribirla', async () => {
    api.post.mockResolvedValue({ data: SUMMARY });
    const renderer = sheet({ lastAccount: { holder_name: 'Luis Pérez', clabe_last4: '9719' } });
    expect(textsOf(renderer)).toContain('Luis Pérez ••9719');
    await press(renderer, 'Tengo 18 años o más');
    await press(renderer, 'Acepto el uso de mis datos bancarios');
    await press(renderer, 'Confirmar solicitud de pago');
    expect(api.post).toHaveBeenCalledWith('earnings/payouts/', { reuse_account: true, is_adult: true, data_consent: true });
  });

  it('enseña lo que conteste el servidor', async () => {
    api.post.mockRejectedValue({ response: { data: { detail: 'Ya pediste tu pago: está en camino.' } } });
    const renderer = sheet({ lastAccount: { holder_name: 'Luis Pérez', clabe_last4: '9719' } });
    await press(renderer, 'Tengo 18 años o más');
    await press(renderer, 'Acepto el uso de mis datos bancarios');
    await press(renderer, 'Confirmar solicitud de pago');
    expect(textsOf(renderer)).toContain('Ya pediste tu pago: está en camino.');
  });
});

describe('administración › pagos', () => {
  const REQUEST = { ...PAYOUT, clabe: CLABE, balance_mxn: '0.00', user: { id: 'luis', username: 'luis', name: '', is_active: true } };
  const card = (changes, onReviewed = jest.fn()) => render(<PayoutAdminCard payout={{ ...REQUEST, ...changes }} onReviewed={onReviewed} />);
  const PLACEHOLDER = 'Clave de rastreo, o motivo si lo rechazas';

  it('muestra a quién y a qué cuenta, y no se marca pagado sin la clave de rastreo', async () => {
    const renderer = card();
    expect(textsOf(renderer)).toEqual(expect.arrayContaining(['@luis', 'Luis Pérez', '032 180 00011835971 9', '$300.00 MXN']));
    await pressText(renderer, 'Ya lo pagué');
    await pressText(renderer, 'Rechazar');
    expect(api.patch).not.toHaveBeenCalled();
    expect(Alert.alert.mock.calls.map((call) => call[0])).toEqual(['Falta la clave de rastreo', 'Falta el motivo']);
  });

  it('lo marca pagado con confirmación', async () => {
    api.patch.mockResolvedValue({ data: {} });
    const onReviewed = jest.fn();
    const renderer = card({}, onReviewed);
    type(renderer, PLACEHOLDER, ' MBAN0100 ');
    await pressText(renderer, 'Ya lo pagué');
    expect(api.patch).not.toHaveBeenCalled();
    await act(async () => { await Alert.alert.mock.calls[0][2][1].onPress(); });
    expect(api.patch).toHaveBeenCalledWith('admin/payouts/p1/', { status: 'paid', reference: 'MBAN0100' });
    expect(onReviewed).toHaveBeenCalled();
  });

  it('lo rechaza con el motivo', async () => {
    api.patch.mockResolvedValue({ data: {} });
    const renderer = card();
    type(renderer, PLACEHOLDER, 'La cuenta no existe');
    await pressText(renderer, 'Rechazar');
    await act(async () => { await Alert.alert.mock.calls[0][2][1].onPress(); });
    expect(api.patch).toHaveBeenCalledWith('admin/payouts/p1/', { status: 'rejected', note: 'La cuenta no existe' });
  });

  it('avisa si un reembolso dejó el saldo en negativo, y lo pagado ya no tiene botones', () => {
    expect(textsOf(card({ balance_mxn: '-200.00' })).some((text) => text.includes('Hubo un reembolso'))).toBe(true);
    act(() => mounted.unmount());
    const texts = textsOf(card({ status: 'paid', reference: 'MBAN0100', user: null, clabe: '' }));
    expect(texts).toEqual(expect.arrayContaining(['Cuenta eliminada', 'Rastreo: MBAN0100']));
    expect(texts).not.toContain('Ya lo pagué');
  });
});
