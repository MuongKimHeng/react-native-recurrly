import "@/global.css";
import { Stack } from "expo-router";

// make tabs run before auth folder
export const unstable_settings = {
  anchor: "(tabs)",
};

export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
