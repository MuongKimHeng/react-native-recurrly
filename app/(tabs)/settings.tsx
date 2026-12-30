import { useClerk, useUser } from "@clerk/expo";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";
import { styled } from "nativewind";

const SafeAreaView = styled(NativeSafeAreaView);

export default function SettingsScreen() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  const handleSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutError("");
    try {
      await signOut();
    } catch {
      setSignOutError("Couldn’t sign out right now. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  };

  if (!isLoaded) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color="#ea7a53" />
      </SafeAreaView>
    );
  }

  const displayName = user?.fullName || user?.primaryEmailAddress?.emailAddress || "Your account";
  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <SafeAreaView className="flex-1 bg-background p-5">
      <Text className="settings-title">Settings</Text>
      <Text className="settings-subtitle">Your account and app preferences</Text>

      <View className="settings-section">
        <Text className="settings-section-title">Account</Text>
        <View className="settings-account-card">
          <View className="settings-avatar">
            <Text className="settings-avatar-text">{displayName.slice(0, 1).toUpperCase()}</Text>
          </View>
          <View className="settings-account-copy">
            <Text className="settings-name" numberOfLines={1}>{displayName}</Text>
            {email ? <Text className="settings-email" numberOfLines={1}>{email}</Text> : null}
          </View>
        </View>
      </View>

      <View className="settings-section">
        <Text className="settings-section-title">Session</Text>
        {signOutError ? <Text accessibilityRole="alert" className="settings-error">{signOutError}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
          disabled={isSigningOut}
          onPress={handleSignOut}
          className={`settings-signout ${isSigningOut ? "settings-signout-disabled" : ""}`}
        >
          {isSigningOut ? <ActivityIndicator color="#081126" /> : <Text className="settings-signout-text">Sign out</Text>}
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
