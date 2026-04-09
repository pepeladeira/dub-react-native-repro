/**
 * Expo Config Plugin: AppDelegate short-circuit bug reproducer
 *
 * Expo SDK 54 generates a Swift AppDelegate where the openURL handler already
 * uses the || short-circuit pattern by default:
 *
 *   return super.application(app, open: url, options: options)
 *       || RCTLinkingManager.application(app, open: url, options: options)
 *
 * When the FB SDK is installed, `super.application(...)` routes through
 * ExpoAppDelegate which calls the FB SDK's URL handler. If FB SDK returns
 * `true` (e.g., link opened from Instagram's in-app browser), the ||
 * short-circuits and RCTLinkingManager never fires — Dub's trackOpen()
 * is never called.
 *
 * This plugin ENSURES that pattern stays in place (it's the default, but
 * we make it explicit so it's clear we're reproducing the bug).
 */
const { withAppDelegate } = require('expo/config-plugins');

function withAppDelegateShortCircuitBug(config) {
  return withAppDelegate(config, (cfg) => {
    let contents = cfg.modResults.contents;

    // Remove any stale Obj-C import our earlier plugin version may have added
    contents = contents.replace('#import <React/RCTLinkingManager.h>\n', '');

    // Ensure the buggy || pattern is in place (it's the Expo default, but
    // if the fix plugin was previously applied, revert it)
    const fixedPattern = [
      '    let superResult = super.application(app, open: url, options: options)',
      '    let linkingResult = RCTLinkingManager.application(app, open: url, options: options)',
      '    return superResult || linkingResult',
    ].join('\n');

    if (contents.includes(fixedPattern)) {
      contents = contents.replace(
        fixedPattern,
        '    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)'
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
}

module.exports = withAppDelegateShortCircuitBug;
