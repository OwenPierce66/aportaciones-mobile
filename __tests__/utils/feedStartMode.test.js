import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '@api';
import {
  forgetFeedStart, normalizeStartMode, notifyFeedTopics, onFeedStartModeChange, readRememberedFeedStart,
  rememberFeedStart, saveFeedStartMode, startsWithMyTopics,
} from '../../utils/feedStartMode';

jest.mock('@api', () => ({ __esModule: true, default: { put: jest.fn() } }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

beforeEach(() => AsyncStorage.clear());

describe('modo de inicio del Inicio', () => {
  it('solo "temas" es Mis temas; cualquier otra cosa es General', () => {
    expect(normalizeStartMode('temas')).toBe('temas');
    expect(normalizeStartMode('general')).toBe('general');
    expect(normalizeStartMode(undefined)).toBe('general');
    expect(normalizeStartMode('siguiendo')).toBe('general');
  });

  it('empieza en Mis temas solo si hay temas', () => {
    expect(startsWithMyTopics('temas', ['Salud'])).toBe(true);
    expect(startsWithMyTopics('temas', [])).toBe(false);
    expect(startsWithMyTopics('temas', null)).toBe(false);
    expect(startsWithMyTopics('general', ['Salud'])).toBe(false);
  });

  it('guardar avisa a quien escucha y se puede dejar de escuchar', async () => {
    const listener = jest.fn();
    const stop = onFeedStartModeChange(listener);
    api.put.mockResolvedValueOnce({ data: { topics: ['Salud'], start_mode: 'temas' } });
    await expect(saveFeedStartMode('temas')).resolves.toEqual({ topics: ['Salud'], startMode: 'temas' });
    expect(api.put).toHaveBeenCalledWith('feed-topics/', { start_mode: 'temas' });
    expect(listener).toHaveBeenCalledWith({ topics: ['Salud'], startMode: 'temas' });

    notifyFeedTopics(['Viajes']);
    expect(listener).toHaveBeenLastCalledWith({ topics: ['Viajes'] });

    stop();
    notifyFeedTopics(['Otra']);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('si falla no avisa', async () => {
    const listener = jest.fn();
    const stop = onFeedStartModeChange(listener);
    api.put.mockRejectedValueOnce(new Error('sin red'));
    await expect(saveFeedStartMode('temas')).rejects.toThrow('sin red');
    expect(listener).not.toHaveBeenCalled();
    stop();
  });

  it('guardar también lo recuerda en el dispositivo', async () => {
    api.put.mockResolvedValueOnce({ data: { topics: ['Salud'], start_mode: 'temas' } });
    await saveFeedStartMode('temas');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await expect(readRememberedFeedStart()).resolves.toEqual({ startMode: 'temas', topics: ['Salud'] });
  });

  it('recordar, leer y olvidar (al cerrar sesión)', async () => {
    await expect(readRememberedFeedStart()).resolves.toBeNull();
    rememberFeedStart('temas', ['Viajes']);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await expect(readRememberedFeedStart()).resolves.toEqual({ startMode: 'temas', topics: ['Viajes'] });
    await forgetFeedStart();
    await expect(readRememberedFeedStart()).resolves.toBeNull();
  });

  it('un dato roto se ignora', async () => {
    await AsyncStorage.setItem('homeFeedStart.v1', '{roto');
    await expect(readRememberedFeedStart()).resolves.toBeNull();
  });
});
