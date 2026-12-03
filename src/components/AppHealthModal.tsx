import {useEffect, useState} from 'react';
import { Alert, AppState, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { DeviceHealth } from '../TrackingSdk';
import {getDeviceHealth} from '../TrackingSdk';
import {isTrackingReady} from '../trackingReadiness';

type Props = { health: DeviceHealth | null; onDismiss: () => void; onContinue?: () => void };

export function AppHealthModal({ health, onDismiss, onContinue }: Props) {
  const [currentHealth, setCurrentHealth] = useState(health);
  useEffect(() => {
    setCurrentHealth(health);
    if (!health) return;
    let active = true;
    const subscription = AppState.addEventListener('change', async state => {
      if (state !== 'active') return;
      setCurrentHealth(null);
      const updated = await getDeviceHealth();
      if (active) setCurrentHealth(updated);
    });
    return () => { active = false; subscription.remove(); };
  }, [health]);
  if (!health) return null;
  const displayedHealth = currentHealth ?? health;
  const dismissIfReady = () => {
    if (isTrackingReady(currentHealth)) onDismiss();
  };

  const checks = Platform.OS === 'ios' ? [
    { title: 'Location access', detail: 'Set location access to “Always” for background tracking.', issue: displayedHealth.locationPermissionOff },
    { title: 'Motion activity', detail: 'Allow Motion & Fitness access in Settings.', issue: displayedHealth.motionActivityDisabled },
    { title: 'Notifications', detail: 'Allow notifications in app Settings.', issue: displayedHealth.notificationPermissionOff ?? true },
  ] : [
    { title: 'Location access', detail: 'Allow location permission for tracking.', issue: displayedHealth.locationPermissionOff },
    { title: 'Precise location', detail: 'Enable precise location in app permissions.', issue: displayedHealth.preciseLocationOff },
    { title: 'Background location', detail: 'Set location access to “Allow all the time”.', issue: displayedHealth.backgroundLocationPermissionOff },
    { title: 'Motion activity', detail: 'Allow physical activity permission.', issue: displayedHealth.motionActivityDisabled },
    { title: 'Device Location', detail: 'Turn on GPS in your device settings.', issue: displayedHealth.locationServiceOff },
  ];
  const issueCount = checks.filter(check => check.issue).length;

  const openSettings = async (locationServices = false) => {
    try {
      if (locationServices && Platform.OS === 'android') {
        await Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS');
      } else {
        await Linking.openSettings();
      }
    } catch {
      Alert.alert('Unable to open settings', 'Please open device Settings manually to update these options.');
    }
  };

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={dismissIfReady}>
      <View style={styles.overlay}>
        <View style={styles.card} accessibilityViewIsModal>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.headingRow}>
              <View style={styles.heroIcon}><Text style={styles.heroSymbol}>✚</Text></View>

            </View>
            <Text style={styles.eyebrow}>TRACKING READINESS</Text>
            <Text accessibilityRole="header" style={styles.title}>Current App Health</Text>
            <Text style={styles.subtitle}>{issueCount ? 'Complete the required settings to ensure reliable location tracking while on duty.' : 'Your device is ready. Proceed to On-Duty Readiness.'}</Text>
            <View style={[styles.summary, issueCount === 0 && styles.readyIcon]}>
              <View style={[styles.dot, issueCount === 0 && styles.readyDot]} />
              <Text style={[styles.summaryText, issueCount === 0 && styles.readyText]}>{issueCount ? `${issueCount} ${issueCount === 1 ? 'setting needs' : 'settings need'} attention` : 'All settings are ready'}</Text>
              <Text style={styles.progress}>{checks.length - issueCount}/{checks.length} ready</Text>
            </View>
            {checks.map(check => (
              <View key={check.title} style={styles.row}>
                <View style={[styles.statusIcon, check.issue ? styles.warningIcon : styles.readyIcon]}>
                  <Text style={[styles.statusSymbol, check.issue ? styles.warningText : styles.readyText]}>{check.issue ? '!' : '✓'}</Text>
                </View>
                <View style={styles.rowContent}>
                  <Text style={styles.rowTitle}>{check.title}</Text>
                  {check.issue && <Text style={styles.rowDetail}>{check.detail}</Text>}
                </View>
                {check.issue && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Fix ${check.title.toLowerCase()}`}
                    style={styles.fixButton}
                    onPress={() => openSettings(check.title === 'Device Location')}>
                    <Text style={styles.fixText}>Fix it</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
            {onContinue && (
              <TouchableOpacity accessibilityRole="button" style={styles.primary} onPress={onContinue}>
                <Text style={styles.primaryText}>Continue to On Duty</Text>
              </TouchableOpacity>
            )}
            {!onContinue && issueCount === 0 && (
              <TouchableOpacity accessibilityRole="button" style={styles.primary} onPress={dismissIfReady}>
                <Text style={styles.primaryText}>Continue</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.62)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 22, paddingVertical: 48 },
  card: { width: '100%', maxWidth: 440, maxHeight: '100%', backgroundColor: '#ffffff', borderRadius: 28, overflow: 'hidden', elevation: 12 },
  content: { padding: 24 },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  heroIcon: { width: 52, height: 52, borderRadius: 17, backgroundColor: '#e3f5f0', alignItems: 'center', justifyContent: 'center' },
  heroSymbol: { color: '#087f70', fontSize: 30, fontWeight: '700' },
  eyebrow: { color: '#087f70', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginBottom: 6 },
  title: { color: '#142b39', fontSize: 29, fontWeight: '800' },
  subtitle: { color: '#64748b', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 18 },
  summary: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, backgroundColor: '#fff8eb', borderRadius: 12, padding: 12, marginBottom: 10 },
  readyDot: { backgroundColor: '#15805c' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#d18a15' },
  summaryText: { color: '#865710', fontSize: 12, fontWeight: '700', flexGrow: 1 },
  progress: { color: '#865710', fontSize: 11 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#eef2f6', gap: 12 },
  statusIcon: { width: 32, height: 32, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  warningIcon: { backgroundColor: '#fff1d8' },
  readyIcon: { backgroundColor: '#e8f6ef' },
  statusSymbol: { fontSize: 17, fontWeight: '800' },
  warningText: { color: '#aa6c10' },
  readyText: { color: '#15805c' },
  rowContent: { flex: 1 },
  rowTitle: { color: '#243747', fontSize: 13, fontWeight: '700' },
  rowDetail: { color: '#64748b', fontSize: 11, lineHeight: 17, marginTop: 3 },
  fixButton: { minHeight: 44, minWidth: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  fixText: { color: '#087f70', fontSize: 12, fontWeight: '700' },
  primary: { backgroundColor: '#087f70', borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 22 },
  primaryText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
});
