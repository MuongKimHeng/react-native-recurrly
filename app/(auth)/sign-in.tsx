import { useSignIn } from "@clerk/expo";
import { Href, router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  AuthButton,
  AuthErrorMessage,
  AuthField,
  AuthInlineAction,
  AuthLinkRow,
  AuthScreen,
} from "@/components/AuthUI";

type Step = "credentials" | "mfa" | "reset-code" | "reset-password";
type MfaMethod = "email_code" | "phone_code" | "totp" | "backup_code";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function errorText(error: unknown): string {
  if (error && typeof error === "object") {
    if ("longMessage" in error && typeof error.longMessage === "string") return error.longMessage;
    if ("errors" in error && Array.isArray(error.errors)) {
      const messages = error.errors.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        if ("longMessage" in item && typeof item.longMessage === "string") return [item.longMessage];
        if ("message" in item && typeof item.message === "string") return [item.message];
        return [];
      });
      if (messages.length > 0) return messages.join(" ");
    }
    if ("message" in error && typeof error.message === "string") return error.message;
  }
  return "We couldn’t complete that request. Please try again.";
}

function safeErrorDetails(error: unknown) {
  if (!error) return null;
  if (typeof error === "object") {
    const details: {
      name?: string;
      message?: string;
      apiErrors?: { message?: string }[];
    } = {};
    if ("name" in error && typeof error.name === "string") details.name = error.name;
    if ("message" in error && typeof error.message === "string") details.message = error.message;
    if ("errors" in error && Array.isArray(error.errors)) {
      details.apiErrors = error.errors.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const apiError: { message?: string } = {};
        if ("message" in item && typeof item.message === "string") apiError.message = item.message;
        return [apiError];
      });
    }
    return details;
  }
  return { message: String(error) };
}

function navigateAfterAuth({
  session,
  decorateUrl,
}: {
  session: { currentTask?: unknown } | null;
  decorateUrl: (url: string) => string;
}) {
  if (session?.currentTask) return;
  router.replace(decorateUrl("/(tabs)") as Href);
}

export default function SignInScreen() {
  const { signIn, fetchStatus } = useSignIn();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [step, setStep] = useState<Step>("credentials");
  const [mfaMethod, setMfaMethod] = useState<MfaMethod>("email_code");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const busy = fetchStatus === "fetching";

  const signInWithPassword = async () => {
    setError("");
    try {
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Enter the email address linked to your account.");
      return;
    }
    if (!password) {
      setError("Enter your password to continue.");
      return;
    }

    const { error: signInError } = await signIn.password({
      emailAddress: normalizedEmail,
      password,
    });
    if (signInError) {
      setError("We couldn’t sign you in with those details. Check your email and password and try again.");
      return;
    }

    if (signIn.status === "complete") {
      const { error: finalizeError } = await signIn.finalize({ navigate: navigateAfterAuth });
      if (finalizeError) setError(errorText(finalizeError));
      return;
    }

    if (signIn.status === "needs_second_factor" || signIn.status === "needs_client_trust") {
      const factors = signIn.supportedSecondFactors ?? [];
      const emailAvailable = factors.some((factor) => factor.strategy === "email_code");
      const phoneAvailable = factors.some((factor) => factor.strategy === "phone_code");
      const totpAvailable = factors.some((factor) => factor.strategy === "totp");
      const backupAvailable = factors.some((factor) => factor.strategy === "backup_code");
      if (emailAvailable) {
        const { error: sendError } = await signIn.mfa.sendEmailCode();
        if (sendError) {
          setError(errorText(sendError));
          return;
        }
        setMfaMethod("email_code");
      } else if (totpAvailable) {
        setMfaMethod("totp");
      } else if (phoneAvailable) {
        const { error: sendError } = await signIn.mfa.sendPhoneCode();
        if (sendError) {
          setError(errorText(sendError));
          return;
        }
        setMfaMethod("phone_code");
      } else if (backupAvailable) {
        setMfaMethod("backup_code");
      } else {
        setError("Your account needs another verification method. Contact support for help signing in.");
        return;
      }
      setStep("mfa");
      setCode("");
      return;
    }

    if (signIn.status === "needs_new_password") {
      setError("Your password needs to be updated. Use the password reset option below.");
      return;
    }
    setError("We couldn’t finish signing you in. Please try again.");
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const verifyMfa = async () => {
    setError("");
    try {
    if (!code.trim()) {
      setError("Enter the verification code to continue.");
      return;
    }
    let result: { error: unknown };
    if (mfaMethod === "email_code") {
      result = await signIn.mfa.verifyEmailCode({ code: code.trim() });
    } else if (mfaMethod === "phone_code") {
      result = await signIn.mfa.verifyPhoneCode({ code: code.trim() });
    } else if (mfaMethod === "totp") {
      result = await signIn.mfa.verifyTOTP({ code: code.trim() });
    } else {
      result = await signIn.mfa.verifyBackupCode({ code: code.trim() });
    }
    const status = signIn.status;
    const supportedSecondFactors = (signIn.supportedSecondFactors ?? []).map((factor) => factor.strategy);
    const verificationLog = {
      error: safeErrorDetails(result.error),
      status,
      supportedSecondFactors,
    };
    if (result.error) console.error("[auth] Sign-in code verification result", verificationLog);
    else console.info("[auth] Sign-in code verification result", verificationLog);

    if (result.error) {
      setError(errorText(result.error));
      return;
    }
    if (status === "complete") {
      const { error: finalizeError } = await signIn.finalize({ navigate: navigateAfterAuth });
      if (finalizeError) setError(errorText(finalizeError));
      return;
    }
    if (status === "needs_second_factor" || status === "needs_client_trust") {
      const supported = new Set(supportedSecondFactors);
      const preference: MfaMethod[] = ["email_code", "phone_code", "totp", "backup_code"];
      const nextMethod =
        preference.find((method) => supported.has(method) && method !== mfaMethod) ??
        (supported.has(mfaMethod) ? mfaMethod : undefined);
      if (!nextMethod) {
        setError("Another sign-in check is required, but Clerk has no supported code factor enabled for this account.");
        return;
      }
      if (nextMethod === "email_code") {
        const { error: sendError } = await signIn.mfa.sendEmailCode();
        if (sendError) {
          setError(errorText(sendError));
          return;
        }
      } else if (nextMethod === "phone_code") {
        const { error: sendError } = await signIn.mfa.sendPhoneCode();
        if (sendError) {
          setError(errorText(sendError));
          return;
        }
      }
      setMfaMethod(nextMethod);
      setCode("");
      setError("One more verification step is required. Enter the next code to continue.");
      return;
    }
    setError(`Sign-in is not complete yet (status: ${status ?? "unknown"}). Please try another verification method.`);
    } catch (caught) {
      console.error("[auth] Sign-in code verification threw", {
        error: safeErrorDetails(caught),
        status: signIn.status,
        supportedSecondFactors: (signIn.supportedSecondFactors ?? []).map((factor) => factor.strategy),
      });
      setError(errorText(caught));
    }
  };

  const startPasswordReset = async () => {
    setError("");
    try {
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Enter your email address first so we can send a reset code.");
      return;
    }
    const { error: createError } = await signIn.create({ identifier: normalizedEmail });
    if (createError) {
      setError("We couldn’t send a reset code. Check your email address and try again.");
      return;
    }
    const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
    if (sendError) {
      setError("We couldn’t send a reset code. Check your email address and try again.");
      return;
    }
    setStep("reset-code");
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const verifyResetCode = async () => {
    setError("");
    try {
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit reset code from your email.");
      return;
    }
    const { error: verifyError } = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() });
    if (verifyError) {
      setError(errorText(verifyError));
      return;
    }
    setStep("reset-password");
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const submitNewPassword = async () => {
    setError("");
    try {
    if (newPassword.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    const { error: passwordError } = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword });
    if (passwordError) {
      setError(errorText(passwordError));
      return;
    }
    if (signIn.status === "complete") {
      const { error: finalizeError } = await signIn.finalize({ navigate: navigateAfterAuth });
      if (finalizeError) setError(errorText(finalizeError));
    } else {
      setError("Your password was updated, but sign-in needs another step. Please sign in with your new password.");
      setStep("credentials");
    }
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const goBackToCredentials = async () => {
    await signIn.reset();
    setStep("credentials");
    setCode("");
    setError("");
  };

  const title =
    step === "mfa"
      ? "One last check"
      : step === "reset-code"
        ? "Check your inbox"
        : step === "reset-password"
          ? "Choose a new password"
          : "Welcome back";
  const description =
    step === "mfa"
      ? mfaMethod === "email_code"
        ? `Enter the code we sent to ${email}.`
        : mfaMethod === "phone_code"
          ? "Enter the code we sent to your phone."
        : mfaMethod === "totp"
          ? "Enter the current code from your authenticator app."
          : "Enter one of your saved backup codes."
      : step === "reset-code"
        ? `We sent a password reset code to ${email}.`
        : step === "reset-password"
          ? "Use a strong password you haven’t used before."
          : "Sign in to see what’s renewing and keep your subscriptions in check.";

  return (
    <AuthScreen
      title={title}
      description={description}
      footer={step === "credentials" ? (
        <AuthLinkRow
          prompt="New to Subtrack?"
          label="Create an account"
          href="/(auth)/sign-up"
        />
      ) : null}
    >
      <View className="auth-form">
        {step === "credentials" ? (
          <>
            <AuthField
              label="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <View className="auth-password-field">
              <AuthField
                label="Password"
                value={password}
                onChangeText={setPassword}
                placeholder="Enter your password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={signInWithPassword}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? "Hide password" : "Show password"}
                onPress={() => setShowPassword((visible) => !visible)}
                hitSlop={8}
                className="auth-password-toggle"
              >
                <Text className="auth-password-toggle-text">{showPassword ? "Hide" : "Show"}</Text>
              </Pressable>
            </View>
            <View className="auth-forgot-row">
              <AuthInlineAction label="Forgot password?" onPress={startPasswordReset} disabled={busy} />
            </View>
            <AuthErrorMessage message={error} />
            <AuthButton title="Sign in" onPress={signInWithPassword} loading={busy} />
          </>
        ) : step === "mfa" ? (
          <>
            <AuthField
              label={mfaMethod === "backup_code" ? "Backup code" : "Verification code"}
              value={code}
              onChangeText={(value) => setCode(mfaMethod === "backup_code" ? value : value.replace(/\D/g, "").slice(0, 8))}
              placeholder={mfaMethod === "backup_code" ? "Enter a backup code" : "Enter your code"}
              keyboardType={mfaMethod === "backup_code" ? "default" : "number-pad"}
              autoCapitalize="characters"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              returnKeyType="done"
              onSubmitEditing={verifyMfa}
            />
            {signIn.supportedSecondFactors?.some((factor) => factor.strategy === "backup_code") ? (
              <AuthInlineAction
                label={mfaMethod === "backup_code" ? "Use another verification method" : "Use a backup code"}
                onPress={() => {
                  const factors = signIn.supportedSecondFactors ?? [];
                  const returnMethod = factors.some((factor) => factor.strategy === "totp")
                    ? "totp"
                    : "email_code";
                  setMfaMethod(mfaMethod === "backup_code" ? returnMethod : "backup_code");
                  setCode("");
                  setError("");
                }}
                disabled={busy}
              />
            ) : null}
            {mfaMethod === "email_code" || mfaMethod === "phone_code" ? (
              <AuthInlineAction
                label="Resend code"
                onPress={async () => {
                  setError("");
                  try {
                    const { error: resendError } = mfaMethod === "email_code"
                      ? await signIn.mfa.sendEmailCode()
                      : await signIn.mfa.sendPhoneCode();
                    if (resendError) setError(errorText(resendError));
                  } catch (caught) {
                    setError(errorText(caught));
                  }
                }}
                disabled={busy}
              />
            ) : null}
            <AuthErrorMessage message={error} />
            <AuthButton title="Verify and continue" onPress={verifyMfa} loading={busy} />
            <AuthButton title="Start over" onPress={goBackToCredentials} variant="secondary" disabled={busy} />
          </>
        ) : step === "reset-code" ? (
          <>
            <AuthField
              label="Reset code"
              value={code}
              onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit code"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              returnKeyType="done"
              onSubmitEditing={verifyResetCode}
            />
            <AuthErrorMessage message={error} />
            <AuthButton title="Verify code" onPress={verifyResetCode} loading={busy} />
            <AuthButton
              title="Resend reset code"
              onPress={async () => {
                setError("");
                try {
                  const { error: resendError } = await signIn.resetPasswordEmailCode.sendCode();
                  if (resendError) setError(errorText(resendError));
                } catch (caught) {
                  setError(errorText(caught));
                }
              }}
              variant="secondary"
              loading={busy}
            />
            <AuthButton title="Back to sign in" onPress={goBackToCredentials} variant="secondary" disabled={busy} />
          </>
        ) : (
          <>
            <View className="auth-password-field">
              <AuthField
                label="New password"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="At least 8 characters"
                secureTextEntry={!showNewPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={submitNewPassword}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showNewPassword ? "Hide password" : "Show password"}
                onPress={() => setShowNewPassword((visible) => !visible)}
                hitSlop={8}
                className="auth-password-toggle"
              >
                <Text className="auth-password-toggle-text">{showNewPassword ? "Hide" : "Show"}</Text>
              </Pressable>
            </View>
            <AuthErrorMessage message={error} />
            <AuthButton title="Update password" onPress={submitNewPassword} loading={busy} />
            <AuthButton title="Back to sign in" onPress={goBackToCredentials} variant="secondary" disabled={busy} />
          </>
        )}
      </View>
    </AuthScreen>
  );
}
