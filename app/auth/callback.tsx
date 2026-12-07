/**
 * Google OAuth Deep-Link Callback
 * The backend redirects here after a successful mobile Google sign-in:
 *   wenzetiindakuapp://auth/callback?token=<jwt>
 * Consumes the token (via finishGoogleSignIn) and returns to the app.
 */

import { useAuth } from '@/contexts/auth-context';
import { Colors, FontFamily, FontSize, Spacing } from '@/src/theme';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function AuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string }>();
  const { finishGoogleSignIn } = useAuth();
  const handled = useRef(false);
  const [message, setMessage] = useState('Signing you in…');

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const token = Array.isArray(params.token) ? params.token[0] : params.token;
    if (!token) {
      setMessage('Missing sign-in token.');
      return;
    }

    finishGoogleSignIn(token)
      .then(() => router.replace('/(tabs)'))
      .catch(() => {
        setMessage('Google sign in failed. Please try again.');
        setTimeout(() => router.replace('/login'), 1500);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.content}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.title}>{message}</Text>
        <Text style={styles.subtitle}>
          You can close this screen if nothing happens.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing['2xl'],
    gap: Spacing.md,
  },
  title: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.normal,
    color: Colors.text.secondary,
    textAlign: 'center',
  },
});
