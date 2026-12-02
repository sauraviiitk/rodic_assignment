import { MaterialIcons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOBILE_THEME } from '@/config/theme';
import type { RootStackParamList } from '@/navigation/types';
import { useAuth } from '@/store/AuthContext';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { login, isLoading, error, clearError } = useAuth();

  const [employeeId, setEmployeeId] = useState('RODIC-ENG-102');
  const [password, setPassword] = useState('rodic2026');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const displayError = localError || error;

  const handleLogin = async () => {
    setLocalError(null);
    clearError();
    if (!employeeId.trim() || password.trim().length < 4) {
      setLocalError('Employee ID or password did not match. Try RODIC-ENG-102 / rodic2026.');
      return;
    }

    try {
      await login(employeeId, password);
      navigation.replace('MainTabs', { screen: 'HomeTab' });
    } catch {
      // Handled in AuthContext
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Navy Brand Header */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top + 16, 40) }]}>
          <View style={styles.brandRow}>
            <View style={styles.rcBox}>
              <Text style={styles.rcText}>RC</Text>
            </View>
            <View>
              <Text style={styles.company}>RODIC CONSULTANTS</Text>
              <Text style={styles.portal}>Site Inspection Portal</Text>
            </View>
          </View>
          <Text style={styles.title}>Engineer Login</Text>
          <Text style={styles.subtitle}>
            Sign in to access your assigned RFIs and offline inspection queue.
          </Text>
        </View>

        {/* Login Card */}
        <View style={styles.body}>
          <View style={styles.card}>
            {displayError && (
              <View style={styles.errorBanner}>
                <MaterialIcons
                  name="error"
                  size={20}
                  color={MOBILE_THEME.colors.onErrorContainer}
                />
                <View style={styles.errorTextWrap}>
                  <Text style={styles.errorTitle}>Invalid credentials</Text>
                  <Text style={styles.errorDesc}>{displayError}</Text>
                </View>
              </View>
            )}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Employee ID or Email</Text>
              <View style={styles.inputWrap}>
                <MaterialIcons
                  name="badge"
                  size={20}
                  color={MOBILE_THEME.colors.secondaryText}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={employeeId}
                  onChangeText={setEmployeeId}
                  autoCapitalize="none"
                  placeholder="RODIC-ENG-102 or email"
                  placeholderTextColor={MOBILE_THEME.colors.secondaryText}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <MaterialIcons
                  name="lock"
                  size={20}
                  color={MOBILE_THEME.colors.secondaryText}
                  style={styles.inputIcon}
                />
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  placeholder="Enter your password"
                  placeholderTextColor={MOBILE_THEME.colors.secondaryText}
                  style={[styles.input, styles.passwordInput]}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword((prev) => !prev)}
                  style={styles.eyeBtn}
                >
                  <MaterialIcons
                    name={showPassword ? 'visibility-off' : 'visibility'}
                    size={20}
                    color={MOBILE_THEME.colors.secondaryText}
                  />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.optionsRow}>
              <View style={styles.rememberRow}>
                <Switch
                  value={rememberMe}
                  onValueChange={setRememberMe}
                  trackColor={{ false: '#CBD5E1', true: MOBILE_THEME.colors.primary }}
                />
                <Text style={styles.rememberText}>Remember me</Text>
              </View>
              <TouchableOpacity onPress={() => setShowForgotInfo((prev) => !prev)}>
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => void handleLogin()}
              disabled={isLoading}
              style={styles.loginBtn}
              activeOpacity={0.85}
            >
              <Text style={styles.loginBtnText}>
                {isLoading ? 'Signing in...' : 'Login to Dashboard'}
              </Text>
            </TouchableOpacity>

            <View style={styles.demoRow}>
              <Text style={styles.demoHint}>Demo: RODIC-ENG-102 / rodic2026</Text>
              <TouchableOpacity
                onPress={() =>
                  setLocalError('Employee ID or password did not match. Try RODIC-ENG-102 / rodic2026.')
                }
              >
                <Text style={styles.testErrorLink}>Test Error State</Text>
              </TouchableOpacity>
            </View>
          </View>

          {showForgotInfo && (
            <View style={styles.infoCard}>
              <MaterialIcons name="info" size={20} color={MOBILE_THEME.colors.primary} />
              <Text style={styles.infoText}>
                Password resets are managed by your Rodic Project IT Administrator. Contact
                support@rodicconsultants.com.
              </Text>
            </View>
          )}

          <View style={styles.infoCard}>
            <MaterialIcons name="cloud-off" size={22} color={MOBILE_THEME.colors.primary} />
            <View style={styles.infoTextWrap}>
              <Text style={styles.infoTitle}>Offline Login Supported</Text>
              <Text style={styles.infoDesc}>
                Previously authenticated engineers can sign in offline using cached device
                credentials.
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.footer}>
          Rodic Consultants • National Highway Development Project
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: MOBILE_THEME.colors.background,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  header: {
    backgroundColor: MOBILE_THEME.colors.primary,
    paddingHorizontal: 24,
    paddingBottom: 32,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  rcBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.deepNavy,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rcText: {
    color: MOBILE_THEME.colors.onPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  company: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.lightBlue,
    letterSpacing: 0.8,
  },
  portal: {
    fontSize: 12,
    color: MOBILE_THEME.colors.lightBlue,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: MOBILE_THEME.colors.lightBlue,
  },
  body: {
    paddingHorizontal: 16,
    marginTop: -16,
    gap: 14,
  },
  card: {
    backgroundColor: MOBILE_THEME.colors.surface,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 20,
    gap: 14,
  },
  errorBanner: {
    backgroundColor: MOBILE_THEME.colors.errorContainer,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.error,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  errorTextWrap: {
    flex: 1,
    gap: 2,
  },
  errorTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  errorDesc: {
    fontSize: 12,
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onSurface,
  },
  inputWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: 12,
    zIndex: 1,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 10,
    paddingLeft: 40,
    paddingRight: 12,
    fontSize: 14,
    color: MOBILE_THEME.colors.onSurface,
    backgroundColor: MOBILE_THEME.colors.surface,
  },
  passwordInput: {
    paddingRight: 44,
  },
  eyeBtn: {
    position: 'absolute',
    right: 6,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rememberText: {
    fontSize: 13,
    color: MOBILE_THEME.colors.onSurface,
  },
  forgotText: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.secondary,
  },
  loginBtn: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: MOBILE_THEME.colors.accentOrange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: MOBILE_THEME.colors.onAccentOrange,
  },
  demoRow: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: MOBILE_THEME.colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  demoHint: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
  },
  testErrorLink: {
    fontSize: 11,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onErrorContainer,
  },
  infoCard: {
    backgroundColor: MOBILE_THEME.colors.lightBlue,
    borderWidth: 1,
    borderColor: MOBILE_THEME.colors.border,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  infoTextWrap: {
    flex: 1,
    gap: 2,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: MOBILE_THEME.colors.onLightBlue,
    lineHeight: 17,
  },
  infoTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: MOBILE_THEME.colors.onLightBlue,
  },
  infoDesc: {
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
    lineHeight: 17,
  },
  footer: {
    textAlign: 'center',
    fontSize: 12,
    color: MOBILE_THEME.colors.secondaryText,
    marginTop: 20,
    paddingHorizontal: 16,
  },
});
