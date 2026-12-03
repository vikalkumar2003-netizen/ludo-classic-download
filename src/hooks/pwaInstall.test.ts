import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectInstallPlatform,
  getInstallButtonLabel,
  isStandaloneDisplayMode,
} from './pwaInstallUtils.ts';

describe('PWA install detection helpers', () => {
  it('detects Android, iOS, iPadOS, and desktop user agents accurately', () => {
    assert.equal(
      detectInstallPlatform(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36',
      ),
      'android',
    );
    assert.equal(
      detectInstallPlatform(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
      ),
      'ios',
    );
    assert.equal(
      detectInstallPlatform(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        5,
      ),
      'ios',
    );
    assert.equal(
      detectInstallPlatform(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        0,
      ),
      'desktop',
    );
  });

  it('recognizes standalone display mode across Chrome, iOS Safari, and Android TWA', () => {
    assert.equal(isStandaloneDisplayMode(true, false, ''), true);
    assert.equal(isStandaloneDisplayMode(false, true, ''), true);
    assert.equal(
      isStandaloneDisplayMode(false, false, 'android-app://com.ludoclassic.app'),
      true,
    );
    assert.equal(isStandaloneDisplayMode(false, false, 'https://example.com'), false);
  });

  it('returns concise platform-specific install button labels', () => {
    assert.equal(getInstallButtonLabel('android', true), 'Install Android App');
    assert.equal(getInstallButtonLabel('android', false), 'Install on Android');
    assert.equal(getInstallButtonLabel('ios', false), 'Add to Home Screen');
    assert.equal(getInstallButtonLabel('desktop', true), 'Install App');
  });
});
