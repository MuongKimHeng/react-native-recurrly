const { getDefaultConfig } = require("expo/metro-config");
const { withNativewind } = require("nativewind/metro");

const config = withNativewind(getDefaultConfig(__dirname), {
  input: "./global.css",
});

const nativewindResolver = config.resolver.resolveRequest;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const fromExpoAsset = /[\\/]node_modules[\\/]expo-asset[\\/]/.test(
    context.originModulePath
  );

  if (moduleName === "react-native" && fromExpoAsset) {
    return context.resolveRequest(context, moduleName, platform);
  }

  return (nativewindResolver ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;