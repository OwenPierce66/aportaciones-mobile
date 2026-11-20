/**
 * __tests__/utils/topBar.test.js
 *
 * Espacio arriba de las barras superiores: la barra de estado ya tiene su lugar (App.js), así
 * que en Android (APK y Expo Go) y en la web basta un margen normal, el mismo de Tops.
 */
const loadTopBarPadding = ({ os }) => {
  let topBarPadding;
  jest.isolateModules(() => {
    jest.doMock('react-native', () => ({ Platform: { OS: os } }));
    ({ topBarPadding } = require('../../utils/topBar'));
  });
  return topBarPadding;
};

describe('topBarPadding', () => {
  it('en Android deja un margen normal', () => {
    expect(loadTopBarPadding({ os: 'android' })(14)).toBe(19);
  });

  it('en la web deja lo mismo que Tops (16) y respeta las barras que piden menos', () => {
    const web = loadTopBarPadding({ os: 'web' });
    expect(web(34)).toBe(16);
    expect(web(50)).toBe(16);
    expect(web(16)).toBe(16);
    expect(web(12)).toBe(12);
  });

  it('la app nativa de iOS usa el espacio de cada pantalla', () => {
    expect(loadTopBarPadding({ os: 'ios' })(50)).toBe(50);
  });
});
