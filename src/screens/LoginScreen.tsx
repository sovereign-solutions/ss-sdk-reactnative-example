import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
} from 'react-native';


type LoginScreenProps = {
  onExploreMaps: () => void;
  onLogin: (username: string) => void;
};

export function LoginScreen({ onExploreMaps, onLogin }: LoginScreenProps) {
  const [username, setUsername] = useState('');

  const cleanUsername = username.trim();

  const handleLogin = () => {
    if (!cleanUsername) {
      return;
    }

    onLogin(cleanUsername);
  };

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
    >
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <Image
          source={require('../assets/img-background1.png')}
          style={styles.backgroundImage}
          resizeMode="contain"
        />
        <View style={styles.container}>
          {/* TOP LOGO AREA */}
          <View style={styles.logoContainer}>
            <Image
              source={require('../assets/img-logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="Sovereign Solutions logo"
            />
          </View>

          <Text style={styles.welcome}>Welcome!</Text>

          {/* EXPLORE MAP BUTTON */}
          <Text style={styles.sectionTitle}>Explore maps without signing in.</Text>
          <TouchableOpacity style={styles.exploreButton} activeOpacity={0.8} onPress={onExploreMaps}>
            <View style={styles.exploreIconCircle}>
              <Image source={require('../assets/ic-map.png')} style={styles.exploreIcon} resizeMode="contain" />
            </View>
            <Text style={styles.exploreButtonText}>EXPLORE MAPS</Text>
          </TouchableOpacity>

          {/* DIVIDER */}
          <View style={styles.dividerRow}>
            <View style={styles.divider} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.divider} />
          </View>

          {/* LOGIN */}
          <Text style={styles.sectionTitle}>Sign in to access all features.</Text>

          <Text style={styles.label}>Username</Text>

          <TextInput
            value={username}
            onChangeText={setUsername}
            placeholder="Enter username"
            placeholderTextColor="#9aa8b6"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleLogin}
            style={styles.input}
          />

          {/* SIGN IN BUTTON */}
          <TouchableOpacity
            style={styles.loginButtonOutline}
            activeOpacity={0.8}
            onPress={handleLogin}
          >
            <Image source={require('../assets/icons/ic-signin.png')} style={{ width: 24, height: 24, marginRight: 8, tintColor: '#0878ff' }} resizeMode="contain" />
            <Text style={styles.loginButtonTextOutline}>
              Sign in
            </Text>
          </TouchableOpacity>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  backgroundImage: {
    position: 'absolute',
    top: -40,
    right: -20,
    width: 280,
    height: 280,
    opacity: 0.95,
  },
  flex: {
    flexGrow: 1,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: 'transparent',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 100,
  },
  // LOGO
  logoContainer: {
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  logo: {
    width: 170,
    height: 48,
    marginLeft: -10,
  },
  // WELCOME
  welcome: {
    fontSize: 36,
    fontWeight: '800',
    color: '#223d56',
    marginTop: 50,
    marginBottom: 20,
  },
  // SECTION
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#223d56',
    marginBottom: 20,
  },
  // EXPLORE MAP
  exploreButton: {
    height: 54,
    borderRadius: 5,
    backgroundColor: '#0878ff',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  exploreIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  exploreIcon: {
    width: 16,
    height: 16,
    tintColor: '#0878ff',
  },
  exploreButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  // DIVIDER
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 32,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: '#d4dae1',
  },
  dividerText: {
    marginHorizontal: 12,
    fontSize: 14,
    color: '#95a3af',
  },
  // USERNAME
  label: {
    fontSize: 16,
    color: '#223d56',
    marginBottom: 8,
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: '#cfd6dd',
    borderRadius: 5,
    paddingHorizontal: 12,
    fontSize: 16,
    color: '#223d56',
    marginBottom: 24,
  },
  // SIGN IN BUTTON OUTLINE
  loginButtonOutline: {
    height: 54,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#0878ff',
    borderRadius: 5,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loginButtonTextOutline: {
    color: '#0878ff',
    fontSize: 16,
    fontWeight: '700',
  },
});
