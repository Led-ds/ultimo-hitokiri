import { describe, expect, it } from 'vitest';
import { detectInstallEnvironment } from '../src/app/pwaManager';

describe('Detecção de ambiente PWA e convite de instalação (M1 Tarefa 3)', () => {
  it('reconhece app já instalado em modo standalone/fullscreen', () => {
    expect(detectInstallEnvironment('Mozilla/5.0 (iPhone)', true)).toBe('installed');
  });

  it('reconhece navegadores internos do Instagram e do WhatsApp', () => {
    expect(
      detectInstallEnvironment(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 Instagram 312.0.0',
        false,
      ),
    ).toBe('in_app_browser');
    expect(
      detectInstallEnvironment(
        'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 WhatsApp/2.24',
        false,
      ),
    ).toBe('in_app_browser');
  });

  it('diferencia iPhone Safari, Android Chrome e computador', () => {
    expect(
      detectInstallEnvironment(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) Safari/604.1',
        false,
      ),
    ).toBe('ios_safari');
    expect(
      detectInstallEnvironment(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/124.0.0.0 Mobile Safari/537.36',
        false,
      ),
    ).toBe('android_chrome');
    expect(
      detectInstallEnvironment(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0',
        false,
      ),
    ).toBe('desktop');
  });
});
