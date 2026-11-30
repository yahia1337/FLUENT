import test from 'node:test';
import assert from 'node:assert';
import { MicrophoneController, getMicrophoneController } from './src/lib/MicrophoneController';

test('MicrophoneController Singleton & Initial State', () => {
  const ctrl1 = MicrophoneController.getInstance();
  const ctrl2 = getMicrophoneController();
  assert.strictEqual(ctrl1, ctrl2, 'MicrophoneController should follow singleton pattern');

  assert.strictEqual(ctrl1.getState(), 'idle');
  assert.strictEqual(ctrl1.getLastError(), null);
  assert.strictEqual(ctrl1.getActiveStream(), null);
});
