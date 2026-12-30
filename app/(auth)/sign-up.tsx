import { useSignUp } from "@clerk/expo";
import { Href, router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  AuthButton,
  AuthCaptchaMount,
  AuthErrorMessage,
  AuthField,
  AuthLinkRow,
  AuthScreen,
} from "@/components/AuthUI";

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

function fieldLabel(field: string) {
  const labels: Record<string, string> = {
    email_address: "email address",
    phone_number: "phone number",
    first_name: "first name",
    last_name: "last name",
    legal_accepted: "terms acceptance",
    username: "username",
    password: "password",
  };
  return labels[field] ?? field.replace(/_/g, " ");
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

export default function SignUpScreen() {
  const { signUp, fetchStatus } = useSignUp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"details" | "verify">("details");
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const busy = fetchStatus === "fetching";

  const submitDetails = async () => {
    setError("");
    try {
    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Enter a valid email address to continue.");
      return;
    }
    if (password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords don’t match.");
      return;
    }

    const { error: signUpError } = await signUp.password({
      emailAddress: normalizedEmail,
      password,
    });
    if (signUpError) {
      setError(errorText(signUpError));
      return;
    }

    if (signUp.status === "complete") {
      const { error: finalizeError } = await signUp.finalize({ navigate: navigateAfterAuth });
      if (finalizeError) setError(errorText(finalizeError));
      return;
    }

    setEmail(normalizedEmail);
    setStep("verify");
    const { error: codeError } = await signUp.verifications.sendEmailCode();
    if (codeError) {
      setError(errorText(codeError));
      return;
    }
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  const verifyEmail = async () => {
    setError("");
    try {
    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code: trimmedCode });
    const status = signUp.status;
    const missingFields = [...signUp.missingFields];
    const unverifiedFields = [...signUp.unverifiedFields];
    const verificationLog = {
      error: safeErrorDetails(verifyError),
      status,
      missingFields,
      unverifiedFields,
    };
    if (verifyError) console.error("[auth] Sign-up email verification result", verificationLog);
    else console.info("[auth] Sign-up email verification result", verificationLog);

    if (verifyError) {
      setError(errorText(verifyError));
      return;
    }
    if (status === "complete") {
      const { error: finalizeError } = await signUp.finalize({ navigate: navigateAfterAuth });
      if (finalizeError) setError(errorText(finalizeError));
      return;
    }

    if (status === "missing_requirements") {
      if (missingFields.length > 0) {
        setError(
          `To finish creating your account, add: ${missingFields.map(fieldLabel).join(", ")}. ` +
            "Add these inputs to sign-up, or make the fields optional in Clerk Dashboard under User & authentication.",
        );
        return;
      }
      if (unverifiedFields.length > 0) {
        setError(
          `More verification is needed for: ${unverifiedFields.map(fieldLabel).join(", ")}. ` +
            "Use the resend button or add the matching verification step to sign-up.",
        );
        return;
      }
      setError("Your account is missing a requirement. Review the logged sign-up fields and Clerk Dashboard sign-up settings.");
      return;
    }

    if (status === "abandoned") {
      await signUp.reset();
      setStep("details");
      setCode("");
      setPassword("");
      setConfirmPassword("");
      setError("This sign-up attempt expired. Please enter your details and start again.");
      return;
    }

    setError(`Email verified, but sign-up is not complete yet (status: ${status ?? "unknown"}). Check the logged fields.`);
    } catch (caught) {
      console.error("[auth] Sign-up email verification threw", {
        error: safeErrorDetails(caught),
        status: signUp.status,
        missingFields: [...signUp.missingFields],
        unverifiedFields: [...signUp.unverifiedFields],
      });
      setError(errorText(caught));
    }
  };

  const resendCode = async () => {
    setError("");
    try {
    const { error: resendError } = await signUp.verifications.sendEmailCode();
    if (resendError) setError(errorText(resendError));
    } catch (caught) {
      setError(errorText(caught));
    }
  };

  return (
    <AuthScreen
      title={step === "verify" ? "Check your inbox" : "Create your account"}
      description={
        step === "verify"
          ? `We sent a sign-in code to ${email}. Enter it below to finish setting up your account.`
          : "Keep your subscriptions organized and your spending in view."
      }
      footer={<AuthLinkRow prompt="Already have an account?" label="Sign in" href="/(auth)/sign-in" />}
    >
      <View className="auth-form">
        {step === "details" ? (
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
                placeholder="At least 8 characters"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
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
            <View className="auth-password-field">
              <AuthField
                label="Confirm password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Enter your password again"
                secureTextEntry={!showConfirmPassword}
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={submitDetails}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={showConfirmPassword ? "Hide password" : "Show password"}
                onPress={() => setShowConfirmPassword((visible) => !visible)}
                hitSlop={8}
                className="auth-password-toggle"
              >
                <Text className="auth-password-toggle-text">{showConfirmPassword ? "Hide" : "Show"}</Text>
              </Pressable>
            </View>
            <Text className="auth-helper">Use a password you don’t use anywhere else.</Text>
            <AuthErrorMessage message={error} />
            <AuthButton title="Create account" onPress={submitDetails} loading={busy} />
          </>
        ) : (
          <>
            <AuthField
              label="Verification code"
              value={code}
              onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
              placeholder="6-digit code"
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              returnKeyType="done"
              onSubmitEditing={verifyEmail}
            />
            <Text className="auth-helper">The code expires soon. Check your spam folder if it doesn’t arrive.</Text>
            <AuthErrorMessage message={error} />
            <AuthButton title="Verify email" onPress={verifyEmail} loading={busy} />
            <AuthButton title="Resend code" onPress={resendCode} loading={busy} variant="secondary" />
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={async () => {
                await signUp.reset();
                setCode("");
                setPassword("");
                setConfirmPassword("");
                setStep("details");
                setError("");
              }}
              className="auth-restart"
            >
              <Text className="auth-restart-text">Use a different email</Text>
            </Pressable>
          </>
        )}
        <AuthCaptchaMount />
      </View>
    </AuthScreen>
  );
}
