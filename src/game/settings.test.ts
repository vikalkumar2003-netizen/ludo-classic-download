import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  getAnimationTimings,
  sanitizeSettings,
} from './settings';

test('sanitizeSettings returns defaults for missing or invalid data', () => {
  assert.deepEqual(sanitizeSettings(null), DEFAULT_SETTINGS);
  assert.deepEqual(sanitizeSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(
    sanitizeSettings({
      soundEnabled: false,
      musicEnabled: false,
      vibrationEnabled: false,
      animationSpeed: 'fast',
      remoteDiceEnabled: true,
    }),
    {
      soundEnabled: false,
      musicEnabled: false,
      vibrationEnabled: false,
      animationSpeed: 'fast',
      remoteDiceEnabled: true,
    },
  );
  assert.equal(
    sanitizeSettings({ animationSpeed: 'invalid' as unknown as 'normal' }).animationSpeed,
    'normal',
  );
});

test('getAnimationTimings scales speeds cleanly across normal, fast, and reduced modes', () => {
  const normal = getAnimationTimings('normal');
  const fast = getAnimationTimings('fast');
  const reduced = getAnimationTimings('reduced');

  assert.ok(fast.diceRollMs < normal.diceRollMs);
  assert.ok(reduced.diceRollMs < fast.diceRollMs);
  assert.ok(fast.hopStepMs < normal.hopStepMs);
  assert.ok(reduced.hopStepMs < fast.hopStepMs);
});
