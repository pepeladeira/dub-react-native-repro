import { useState, useEffect } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useEventLog, type EventEntry } from '@/lib/event-log';
import {
  trackOpen,
  trackLead,
  trackSale,
  sendUtmsToFirebase,
  resetFirstLaunch,
} from '@/lib/dub-debug';

export default function DebugPanel() {
  const { events, addEvent, clearEvents } = useEventLog();
  const router = useRouter();
  const [clickId, setClickId] = useState<string | null>(null);
  const [deepLinkInput, setDeepLinkInput] = useState('');
  const [customerIdInput, setCustomerIdInput] = useState('test-user-001');

  useEffect(() => {
    refreshClickId();
  }, [events.length]);

  const refreshClickId = async () => {
    const id = await AsyncStorage.getItem('dub_click_id')
      ?? await AsyncStorage.getItem('dub:click_id');
    setClickId(id);
  };

  const handleManualTrackOpen = async () => {
    try {
      const url = deepLinkInput.trim() || undefined;
      await trackOpen(url, addEvent);
      await refreshClickId();
    } catch {
      // error already logged
    }
  };

  const handleTrackOpenWithFirebase = async () => {
    try {
      const url = deepLinkInput.trim() || undefined;
      const result = await trackOpen(url, addEvent);
      await refreshClickId();

      if (result?.link?.url) {
        await sendUtmsToFirebase(result.link.url, addEvent);
      } else {
        addEvent('firebase_utm_skip', { reason: 'No link URL in trackOpen response' });
      }
    } catch {
      // error already logged
    }
  };

  const handleTrackLead = async () => {
    try {
      await trackLead(
        {
          eventName: 'Debug Sign Up',
          customerExternalId: customerIdInput || 'test-user-001',
          customerName: 'Debug User',
          customerEmail: 'debug@example.com',
        },
        addEvent
      );
      await refreshClickId();
    } catch {
      // error already logged
    }
  };

  const handleTrackSale = async () => {
    try {
      await trackSale(
        {
          customerExternalId: customerIdInput || 'test-user-001',
          amount: 999,
          currency: 'usd',
          eventName: 'Debug Purchase',
        },
        addEvent
      );
    } catch {
      // error already logged
    }
  };

  const handleReset = async () => {
    await resetFirstLaunch(addEvent);
    setClickId(null);
    Alert.alert('Reset', 'All Dub state cleared. Restart the app to trigger first-launch flow.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Status Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>SDK State</Text>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Click ID:</Text>
          <Text style={styles.statusValue} numberOfLines={1}>
            {clickId ?? '(none)'}
          </Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Domain:</Text>
          <Text style={styles.statusValue}>
            {process.env.EXPO_PUBLIC_DUB_DOMAIN ?? '(not set)'}
          </Text>
        </View>
        <View style={styles.statusRow}>
          <Text style={styles.statusLabel}>Platform:</Text>
          <Text style={styles.statusValue}>{Platform.OS} {Platform.Version}</Text>
        </View>
      </View>

      {/* Manual Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Track Open</Text>
        <TextInput
          style={styles.input}
          placeholder="Deep link URL (leave empty for deferred)"
          value={deepLinkInput}
          onChangeText={setDeepLinkInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.button} onPress={handleManualTrackOpen}>
          <Text style={styles.buttonText}>trackOpen()</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.buttonGreen]} onPress={handleTrackOpenWithFirebase}>
          <Text style={styles.buttonText}>trackOpen() + Firebase UTMs</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Conversions</Text>
        <TextInput
          style={styles.input}
          placeholder="Customer External ID"
          value={customerIdInput}
          onChangeText={setCustomerIdInput}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, styles.buttonHalf]}
            onPress={handleTrackLead}
          >
            <Text style={styles.buttonText}>trackLead()</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.buttonHalf, styles.buttonOrange]}
            onPress={handleTrackSale}
          >
            <Text style={styles.buttonText}>trackSale()</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Simulation */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Simulate</Text>
        <TouchableOpacity
          style={[styles.button, styles.buttonDark]}
          onPress={() => router.push('/meta-browser')}
        >
          <Text style={styles.buttonText}>Open Meta In-App Browser Sim</Text>
        </TouchableOpacity>
      </View>

      {/* Utilities */}
      <View style={styles.section}>
        <View style={styles.buttonRow}>
          <TouchableOpacity
            style={[styles.button, styles.buttonHalf, styles.buttonRed]}
            onPress={handleReset}
          >
            <Text style={styles.buttonText}>Reset State</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.buttonHalf, styles.buttonGray]}
            onPress={clearEvents}
          >
            <Text style={styles.buttonText}>Clear Log</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Event Log */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          Event Log ({events.length})
        </Text>
        {events.length === 0 && (
          <Text style={styles.emptyLog}>No events yet. Interact with the SDK to see logs.</Text>
        )}
        {events.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </View>
    </ScrollView>
  );
}

function EventCard({ event }: { event: EventEntry }) {
  const [expanded, setExpanded] = useState(false);
  const isError = event.type.includes('error');
  const isSuccess = event.type.includes('success') || event.type.includes('complete');

  return (
    <TouchableOpacity
      style={[
        styles.eventCard,
        isError && styles.eventCardError,
        isSuccess && styles.eventCardSuccess,
      ]}
      onPress={() => setExpanded(!expanded)}
      activeOpacity={0.7}
    >
      <View style={styles.eventHeader}>
        <Text style={styles.eventType}>{event.type}</Text>
        <Text style={styles.eventTime}>
          {event.timestamp.toLocaleTimeString()}
        </Text>
      </View>
      {expanded && event.data && (
        <Text style={styles.eventData}>
          {JSON.stringify(event.data, null, 2)}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#888',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#222',
  },
  statusLabel: {
    fontSize: 14,
    color: '#666',
    width: 80,
  },
  statusValue: {
    fontSize: 14,
    color: '#fff',
    flex: 1,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#333',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#fff',
    marginBottom: 8,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  button: {
    backgroundColor: '#2563eb',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginBottom: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  buttonHalf: {
    flex: 1,
  },
  buttonOrange: {
    backgroundColor: '#d97706',
  },
  buttonDark: {
    backgroundColor: '#1a1a2e',
    borderWidth: 1,
    borderColor: '#333',
  },
  buttonRed: {
    backgroundColor: '#dc2626',
  },
  buttonGreen: {
    backgroundColor: '#16a34a',
  },
  buttonGray: {
    backgroundColor: '#333',
  },
  emptyLog: {
    color: '#555',
    fontStyle: 'italic',
    textAlign: 'center',
    paddingVertical: 20,
  },
  eventCard: {
    backgroundColor: '#111',
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#2563eb',
  },
  eventCardError: {
    borderLeftColor: '#dc2626',
    backgroundColor: '#1a0a0a',
  },
  eventCardSuccess: {
    borderLeftColor: '#16a34a',
    backgroundColor: '#0a1a0a',
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventType: {
    fontSize: 13,
    fontWeight: '600',
    color: '#ddd',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  eventTime: {
    fontSize: 11,
    color: '#666',
  },
  eventData: {
    marginTop: 8,
    fontSize: 11,
    color: '#999',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    lineHeight: 16,
  },
});
