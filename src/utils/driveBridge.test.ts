import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDriveAuthMessage,
  isIframeToParentMessage,
  isTokenFresh,
  isTrustedOrigin,
  isValidDriveAuthMessage,
} from './driveBridge.ts';

test('isTrustedOrigin accepts only exact same-origin matches', () => {
  assert.equal(isTrustedOrigin('https://lumina.app', 'https://lumina.app'), true);
  assert.equal(isTrustedOrigin('https://evil.app', 'https://lumina.app'), false);
  assert.equal(isTrustedOrigin('http://lumina.app', 'https://lumina.app'), false);
  assert.equal(isTrustedOrigin('', 'https://lumina.app'), false);
  assert.equal(isTrustedOrigin('https://lumina.app', ''), false);
});

test('isTokenFresh enforces non-empty token and expiry skew buffer', () => {
  const now = 1_700_000_000_000;
  assert.equal(isTokenFresh('ya29.token', now + 120_000, now), true);
  assert.equal(isTokenFresh('ya29.token', now + 10_000, now), false);
  assert.equal(isTokenFresh('ya29.token', now - 1_000, now), false);
  assert.equal(isTokenFresh('   ', now + 120_000, now), false);
  assert.equal(isTokenFresh(null, now + 120_000, now), false);
  assert.equal(isTokenFresh('ya29.token', Number.NaN, now), false);
});

test('isValidDriveAuthMessage validates full auth payload structure', () => {
  const valid = buildDriveAuthMessage('ya29.abc', 1_900_000_000_000, 'user@example.com');
  assert.equal(isValidDriveAuthMessage(valid), true);
  assert.equal(isValidDriveAuthMessage({ ...valid, accessToken: '' }), false);
  assert.equal(isValidDriveAuthMessage({ ...valid, expiresAt: 0 }), false);
  assert.equal(isValidDriveAuthMessage({ ...valid, type: 'OTHER' }), false);
  assert.equal(isValidDriveAuthMessage(null), false);
});

test('isIframeToParentMessage accepts only recognized bridge signals', () => {
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_DRIVE_READY' }), true);
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_DRIVE_UNAUTHORIZED' }), true);
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_REQUEST_DRIVE_SIGNIN' }), true);
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_REQUEST_SIGNOUT' }), true);
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_CLOUD_READY' }), true);
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_CLOUD_OPEN_DRAWER' }), true);
  assert.equal(
    isIframeToParentMessage({ type: 'LUMINA_CLOUD_SAVE_ALBUM', payload: { id: 'alb_123' } }),
    true
  );
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_CLOUD_SAVE_ALBUM', payload: {} }), false);
  assert.equal(
    isIframeToParentMessage({ type: 'LUMINA_CLOUD_SAVE_INVITATION', payload: { id: 'inv_123' } }),
    true
  );
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_CLOUD_SAVE_INVITATION', payload: {} }), false);
  assert.equal(
    isIframeToParentMessage({
      type: 'LUMINA_CLOUD_REQUEST_INVITATION',
      requestId: 'req_1',
      invitationId: 'inv_123',
    }),
    true
  );
  assert.equal(
    isIframeToParentMessage({ type: 'LUMINA_CLOUD_REQUEST_INVITATION', requestId: 'req_1' }),
    false
  );
  assert.equal(
    isIframeToParentMessage({ type: 'LUMINA_CLOUD_DELETE_INVITATION', invitationId: 'inv_123' }),
    true
  );
  assert.equal(isIframeToParentMessage({ type: 'LUMINA_CLOUD_DELETE_INVITATION' }), false);
  assert.equal(isIframeToParentMessage({ type: 'UNKNOWN' }), false);
  assert.equal(isIframeToParentMessage(undefined), false);
});
