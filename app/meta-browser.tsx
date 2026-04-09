import { useState, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Platform,
  SafeAreaView,
} from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { useEventLog } from '@/lib/event-log';

/**
 * Simulates Meta's in-app browser behavior.
 *
 * When a user taps a link inside Facebook/Instagram, the URL opens in Meta's
 * in-app WebView browser — NOT via a Universal Link or App Link. This means
 * the OS deep link system is never triggered, Linking.addEventListener('url')
 * never fires, and dub.trackOpen() is never called.
 *
 * This screen lets you load a Dub short link in a WebView to prove that the
 * deep link handler does NOT fire, confirming the "burst-then-nothing" theory.
 */
export default function MetaBrowserSimulator() {
  const { addEvent } = useEventLog();
  const [urlInput, setUrlInput] = useState('');
  const [currentUrl, setCurrentUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const webViewRef = useRef<WebView>(null);

  const handleGo = () => {
    let url = urlInput.trim();
    if (!url) return;

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    addEvent('meta_browser_navigate', { url });
    setCurrentUrl(url);
  };

  const handleNavigationChange = (navState: WebViewNavigation) => {
    addEvent('meta_browser_nav_change', {
      url: navState.url,
      title: navState.title,
      loading: navState.loading,
      canGoBack: navState.canGoBack,
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Meta In-App Browser Simulator</Text>
        <Text style={styles.subtitle}>
          URLs opened here load in a WebView (like Meta's in-app browser).{'\n'}
          Deep link handlers will NOT fire — proving the tracking gap.
        </Text>
      </View>

      <View style={styles.urlBar}>
        <TextInput
          style={styles.urlInput}
          placeholder="https://your-domain.link/your-slug"
          placeholderTextColor="#555"
          value={urlInput}
          onChangeText={setUrlInput}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          returnKeyType="go"
          onSubmitEditing={handleGo}
        />
        <TouchableOpacity style={styles.goButton} onPress={handleGo}>
          <Text style={styles.goButtonText}>Go</Text>
        </TouchableOpacity>
      </View>

      {currentUrl ? (
        <View style={styles.webViewContainer}>
          <View style={styles.webViewBar}>
            <View
              style={[
                styles.statusDot,
                isLoading ? styles.statusDotLoading : styles.statusDotIdle,
              ]}
            />
            <Text style={styles.webViewUrl} numberOfLines={1}>
              {currentUrl}
            </Text>
          </View>
          <WebView
            ref={webViewRef}
            source={{ uri: currentUrl }}
            style={styles.webView}
            onNavigationStateChange={handleNavigationChange}
            onLoadStart={() => setIsLoading(true)}
            onLoadEnd={() => setIsLoading(false)}
            onError={(syntheticEvent) => {
              const { nativeEvent } = syntheticEvent;
              addEvent('meta_browser_error', {
                description: nativeEvent.description,
                url: nativeEvent.url,
              });
            }}
            onShouldStartLoadWithRequest={(request) => {
              addEvent('meta_browser_request', {
                url: request.url,
                navigationType: request.navigationType,
                isTopFrame: request.isTopFrame,
              });
              return true;
            }}
          />
        </View>
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderText}>
            Enter a Dub short link above to simulate{'\n'}
            how Meta's in-app browser would open it.
          </Text>
          <Text style={styles.placeholderHint}>
            Compare this with opening the same URL via{'\n'}
            xcrun simctl openurl / adb shell am start{'\n'}
            to see the difference in tracking behavior.
          </Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  header: {
    padding: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#888',
    lineHeight: 18,
  },
  urlBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  urlInput: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#fff',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  goButton: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  goButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  webViewContainer: {
    flex: 1,
    borderTopWidth: 1,
    borderTopColor: '#222',
  },
  webViewBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111',
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotLoading: {
    backgroundColor: '#f59e0b',
  },
  statusDotIdle: {
    backgroundColor: '#16a34a',
  },
  webViewUrl: {
    fontSize: 11,
    color: '#666',
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  webView: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  placeholderText: {
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  placeholderHint: {
    fontSize: 12,
    color: '#444',
    textAlign: 'center',
    lineHeight: 20,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});
