/**
 * Expo Config Plugin: AppDelegate short-circuit FIX
 *
 * Replaces the default || short-circuit in the Swift AppDelegate so that
 * BOTH super (FB SDK) and RCTLinkingManager always execute, regardless
 * of what the other returns.
 *
 * Swap this plugin in place of ./with-appdelegate-shortcircuit-bug.js
 * in app.json to test the fixed behavior.
 *
 * Usage in app.json plugins array:
 *   Replace: "./plugins/with-appdelegate-shortcircuit-bug.js"
 *   With:    "./plugins/with-appdelegate-fix.js"
 *
 * Then: npm run prebuild:clean && npm run build:ios
 */
const { withAppDelegate } = require('expo/config-plugins');

function withAppDelegateFix(config) {
  return withAppDelegate(config, (cfg) => {
    let contents = cfg.modResults.contents;

    // Remove any stale Obj-C import
    contents = contents.replace('#import <React/RCTLinkingManager.h>\n', '');

    // Replace the buggy short-circuit || with independent calls
    const buggyLine =
      'return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)';

    const fixedCode = [
      'let superResult = super.application(app, open: url, options: options)',
      '    let linkingResult = RCTLinkingManager.application(app, open: url, options: options)',
      '    return superResult || linkingResult',
    ].join('\n');

    if (contents.includes(buggyLine)) {
      contents = contents.replace(buggyLine, fixedCode);
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
}

module.exports = withAppDelegateFix;
