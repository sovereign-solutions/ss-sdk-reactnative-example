import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, Text, TouchableOpacity, Alert, Image } from 'react-native';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import { SSMap } from "@sovereignsolutions/ssmap-react-native";
import { HomeScreen, SCREENS } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { DutyTrackingScreen } from './src/screens/DutyTrackingScreen';
import { TrackingScreen } from './src/screens/TrackingScreen';
import { MapSnapshotScreen } from './src/screens/MapSnapshotScreen';
import { LiveTrackingScreen } from './src/screens/LiveTrackingScreen';
import { HistoryTrackingScreen } from './src/screens/HistoryTrackingScreen';
import { ShowMapScreen } from './src/screens/ShowMapScreen';
import { DrawPointScreen } from './src/screens/DrawPointScreen';
import { DrawLineScreen } from './src/screens/DrawLineScreen';
import { DrawPolygonScreen } from './src/screens/DrawPolygonScreen';
import { WhatHereScreen } from './src/screens/WhatHereScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { RouteScreen } from './src/screens/RouteScreen';
import { AdvanceRouteScreen } from './src/screens/AdvanceRouteScreen';
import { ClusterLayerScreen } from './src/screens/ClusterLayerScreen';
import { WeatherLocationScreen } from './src/screens/WeatherLocationScreen';
import { WeatherCityForecastScreen } from './src/screens/WeatherCityForecastScreen';
import { WeatherStatewiseRainfallScreen } from './src/screens/WeatherStatewiseRainfallScreen';
import { getSignedInUsername, saveSignedInUsername } from './src/TrackingSdk';
import { AppHealthModal } from './src/components/AppHealthModal';
import {useTrackingHealthMonitor} from './src/useTrackingHealthMonitor';
import {signOutSession} from './src/signOutSession';

// MAP API KEY

SSMap.setAPIKey('YOUR_API_KEY');


// APP

export default function App() {
  /*
   * First screen shown when app launches.
   */
  const [currentScreen, setCurrentScreen] = useState('Home');

  /*
   * Save logged-in username for DutyTrackingScreen
   * and Tracking SDK.
   */
  const [loggedInUsername, setLoggedInUsername] = useState<string | null>(null);
  const [pendingScreen, setPendingScreen] = useState<string | null>(null);

  const [restoringSession, setRestoringSession] = useState(true);
  const signingOut = useRef(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const {health: appHealth, dismiss: dismissAppHealth} = useTrackingHealthMonitor(!restoringSession);
  // Restore sign-in independently of the current duty state.

  useEffect(() => {
    let mounted = true;

    const restoreActiveTracking = async () => {
      try {
        const savedUsername = (await getSignedInUsername()).trim();

        // Also migrates usernames restored from older on-duty installations.
        if (savedUsername) await saveSignedInUsername(savedUsername);

        if (mounted && savedUsername) {
          setLoggedInUsername(savedUsername);
          setCurrentScreen('Home');
        } else if (mounted) {
          setCurrentScreen('Login');
        }
      } catch (error) {
        console.log('restoreActiveTracking:', error);
        if (mounted) setCurrentScreen('Login');
      } finally {
        if (mounted) {
          setRestoringSession(false);
        }
      }
    };

    restoreActiveTracking();

    return () => {
      mounted = false;
    };
  }, []);

  // LOGIN

  const handleLogin = async (username: string) => {
    const cleanUsername = username.trim();

    if (!cleanUsername) {
      return;
    }

    try {
      await saveSignedInUsername(cleanUsername);
    } catch {
      Alert.alert('Sign-in Error', 'Unable to save your sign-in. Please try again.');
      return;
    }

    setLoggedInUsername(cleanUsername);
    if (pendingScreen) {
      setCurrentScreen(pendingScreen);
      setPendingScreen(null);
    } else {
      setCurrentScreen('Home');
    }
  };

  // EXPLORE MAP

  const handleExploreMaps = () => {
    setCurrentScreen('Home');
  };

  const handleDutyExploreMaps = () => {
    setCurrentScreen('Home');
  };

  // CHANGE USER

  const handleChangeUser = async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    setIsSigningOut(true);
    try {
      await signOutSession();
    } catch (error) {
      Alert.alert('Sign-out Error', String((error as Error)?.message ?? error));
      return;
    } finally {
      signingOut.current = false;
      setIsSigningOut(false);
    }
    setLoggedInUsername(null);
    setPendingScreen('DutyTracking');
    setCurrentScreen('Login');
  };

  const handleSignOut = async () => {
    if (signingOut.current) return;
    signingOut.current = true;
    setIsSigningOut(true);
    try {
      await signOutSession();
    } catch (error) {
      Alert.alert('Sign-out Error', String((error as Error)?.message ?? error));
      return;
    } finally {
      signingOut.current = false;
      setIsSigningOut(false);
    }
    setLoggedInUsername(null);
    setPendingScreen(null);
    setCurrentScreen('Login');
  };

  // NAVIGATION

  const handleNavigate = (screenId: string) => {
    if (signingOut.current) return;
    if (screenId === 'DutyTracking' && (!loggedInUsername || loggedInUsername.trim() === '')) {
      Alert.alert(
        'Login Required',
        'Login is required for this feature.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'OK', onPress: () => setCurrentScreen('Login') }
        ]
      );
      return;
    }
    setCurrentScreen(screenId);
  };

  // TITLE

  const currentTitle = SCREENS.find(screen => screen.id === currentScreen)?.title ?? currentScreen;

  // RENDER SCREEN

  const renderScreen = () => {
    if (restoringSession || isSigningOut) {
      return <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        {isSigningOut && <Text>Signing out...</Text>}
      </View>;
    }

    switch (currentScreen) {
      // LOGIN
      case 'Login':
        return (
          <LoginScreen
            onExploreMaps={handleExploreMaps}
            onLogin={handleLogin}
          />
        );

      // DUTY TRACKING

      case 'DutyTracking':
        return (
          <DutyTrackingScreen
            username={loggedInUsername ?? ''}
            onChangeUser={handleChangeUser}
            onExploreMaps={handleDutyExploreMaps}
          />
        );

      // TRACKING

      case 'Tracking': return <TrackingScreen />;
      case 'MapSnapshot': return <MapSnapshotScreen />;
      case 'LiveTracking': return <LiveTrackingScreen />;
      case 'HistoryTracking': return <HistoryTrackingScreen />;
      case 'ShowMap': return <ShowMapScreen />;

      case 'DrawPoint': return <DrawPointScreen />;

      case 'DrawLine': return <DrawLineScreen />;

      case 'DrawPolygon': return <DrawPolygonScreen />;

      case 'WhatHere': return <WhatHereScreen />;

      case 'Search': return <SearchScreen />;

      case 'Route': return <RouteScreen />;

      case 'AdvanceRoute': return <AdvanceRouteScreen />;

      case 'ClusterLayer': return <ClusterLayerScreen />;

      case 'WeatherLocation': return <WeatherLocationScreen />;

      case 'WeatherCityForecast': return <WeatherCityForecastScreen />;

      case 'WeatherStatewiseRainfall': return <WeatherStatewiseRainfallScreen />;

      // HOME

      default:
        return (
          <HomeScreen
            loggedInUsername={loggedInUsername}
            onSignOut={handleSignOut}
            onNavigate={handleNavigate}
          />
        );
    }
  };

  // UI

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.page}>
        {/*
          Don't show header on:
          - Login
          - Home
          - DutyTracking

          DutyTrackingScreen has its own UI/header.
        */}

        {currentScreen !== 'Home' && currentScreen !== 'Login' && (
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setCurrentScreen('Home')} style={styles.backButton}>
              <Image
                source={require('./src/assets/ic-menu-back.png')}
                style={styles.backIcon}
              />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>{currentTitle}</Text>
          </View>
        )}

        <View style={styles.container}>{renderScreen()}</View>
      </SafeAreaView>
      <AppHealthModal health={appHealth} onDismiss={dismissAppHealth} />
    </SafeAreaProvider>
  );
}

// STYLES

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#dddddd',
    zIndex: 20,
    elevation: 10,
  },
  backButton: {
    paddingRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    width: 24,
    height: 24,
    resizeMode: 'contain',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  container: {
    flex: 1,
    width: '100%',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
});
