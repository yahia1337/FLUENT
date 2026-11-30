import test from 'node:test';
import assert from 'node:assert';
import { AudioController, getAudioController } from './src/lib/audioController';

test('audioController Singleton & State Invariants', () => {
  const controller1 = AudioController.getInstance();
  const controller2 = getAudioController();
  assert.strictEqual(controller1, controller2, 'AudioController should follow singleton pattern');

  const state = controller1.getState();
  assert.ok(
    ['uninitialized', 'suspended', 'running', 'interrupted'].includes(state),
    `AudioController state should be valid, got: ${state}`
  );

  assert.strictEqual(typeof controller1.isPaused(), 'boolean');
  controller1.destroy();
});
