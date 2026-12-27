import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAndroidUserAgent,
  isInAppBrowser,
  isIOSUserAgent,
  isStandaloneDisplay,
  shouldShowInstallPrompt,
} from './pwa';

test('detects standalone mode from media query or navigator.standalone', () => {
  assert.equal(isStandaloneDisplay(true, false), true);
  assert.equal(isStandaloneDisplay(false, true), true);
  assert.equal(isStandaloneDisplay(false, false), false);
  assert.equal(isStandaloneDisplay(false, undefined), false);
});

test('detects iOS and iPadOS user agents accurately', () => {
  assert.equal(isIOSUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), true);
  assert.equal(isIOSUserAgent('Mozilla/5.0 (iPad; CPU OS 16_5 like Mac OS X)'), true);
  assert.equal(
    isIOSUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 5),
    true
  );
  assert.equal(
    isIOSUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 'MacIntel', 0),
    false
  );
  assert.equal(isIOSUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), false);
  assert.equal(isIOSUserAgent('Mozilla/5.0 (X11; Linux x86_64) Chrome/120.0'), false);
});

test('detects Android and in-app browsers accurately', () => {
  assert.equal(isAndroidUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/124.0'), true);
  assert.equal(isAndroidUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), false);
  assert.equal(isInAppBrowser('Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 320.0'), true);
  assert.equal(isInAppBrowser('Mozilla/5.0 (Linux; Android 13; SM-A536E; wv) AppleWebKit'), true);
  assert.equal(isInAppBrowser('WhatsApp/2.24.5 i'), true);
  assert.equal(
    isInAppBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0'),
    false
  );
});

test('determines install prompt mode for native, iOS, manual fallback, installed, and dismissed', () => {
  assert.equal(
    shouldShowInstallPrompt({ isInstalled: true, isDismissed: false, isInstallable: true, isIOS: false }),
    'hidden'
  );
  assert.equal(
    shouldShowInstallPrompt({ isInstalled: false, isDismissed: true, isInstallable: true, isIOS: false }),
    'hidden'
  );
  assert.equal(
    shouldShowInstallPrompt({ isInstalled: false, isDismissed: false, isInstallable: true, isIOS: false }),
    'native'
  );
  assert.equal(
    shouldShowInstallPrompt({ isInstalled: false, isDismissed: false, isInstallable: false, isIOS: true }),
    'ios'
  );
  assert.equal(
    shouldShowInstallPrompt({ isInstalled: false, isDismissed: false, isInstallable: false, isIOS: false }),
    'manual'
  );
});
