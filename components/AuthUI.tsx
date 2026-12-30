import { Link } from "expo-router";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";
import { styled } from "nativewind";

const SafeAreaView = styled(NativeSafeAreaView);

type AuthScreenProps = {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthScreen({ title, description, children, footer }: AuthScreenProps) {
  return (
    <SafeAreaView className="auth-safe-area">
      <KeyboardAvoidingView
        className="auth-screen"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="auth-scroll"
          contentContainerClassName="auth-content"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="auth-brand-block">
            <View className="auth-logo-wrap">
              <View className="auth-logo-mark" accessibilityElementsHidden>
                <Text className="auth-logo-mark-text">S</Text>
              </View>
              <View>
                <Text className="auth-wordmark">Subtrack</Text>
                <Text className="auth-wordmark-sub">Subscriptions, simplified</Text>
              </View>
            </View>
            <Text className="auth-title">{title}</Text>
            <Text className="auth-subtitle">{description}</Text>
          </View>

          <View className="auth-card">{children}</View>
          {footer}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type AuthFieldProps = TextInputProps & {
  label: string;
  error?: string;
};

export function AuthField({ label, error, className, ...inputProps }: AuthFieldProps) {
  return (
    <View className="auth-field">
      <Text className="auth-label">{label}</Text>
      <TextInput
        {...inputProps}
        className={`auth-input ${error ? "auth-input-error" : ""} ${className ?? ""}`}
        accessibilityLabel={label}
        selectionColor="#ea7a53"
        placeholderTextColor="rgba(8, 17, 38, 0.42)"
      />
      {error ? <Text accessibilityRole="alert" className="auth-error">{error}</Text> : null}
    </View>
  );
}

type AuthButtonProps = {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "secondary";
};

export function AuthButton({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = "primary",
}: AuthButtonProps) {
  const secondary = variant === "secondary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      className={secondary ? "auth-secondary-button" : `auth-button ${disabled || loading ? "auth-button-disabled" : ""}`}
    >
      <Text className={secondary ? "auth-secondary-button-text" : "auth-button-text"}>
        {loading ? "Please wait…" : title}
      </Text>
    </Pressable>
  );
}

export function AuthNotice({ children }: { children: string }) {
  return (
    <View accessibilityRole="alert" className="auth-notice">
      <Text className="auth-notice-text">{children}</Text>
    </View>
  );
}

export function AuthLinkRow({
  prompt,
  label,
  href,
}: {
  prompt: string;
  label: string;
  href: "/(auth)/sign-in" | "/(auth)/sign-up";
}) {
  return (
    <View className="auth-link-row">
      <Text className="auth-link-copy">{prompt}</Text>
      <Link href={href} asChild>
        <Pressable accessibilityRole="link" hitSlop={8}>
          <Text className="auth-link">{label}</Text>
        </Pressable>
      </Link>
    </View>
  );
}

export function AuthInlineAction({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={onPress}
    >
      <Text className="auth-link">{label}</Text>
    </Pressable>
  );
}

export function AuthErrorMessage({ message }: { message: string }) {
  if (!message) return null;
  return <Text accessibilityRole="alert" className="auth-error auth-error-banner">{message}</Text>;
}

export function AuthCaptchaMount() {
  return <View nativeID="clerk-captcha" />;
}
