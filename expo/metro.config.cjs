const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
config.resolver.assetExts.push('zip')
if (process.env.EXPO_PUBLIC_INK_BUNDLED === '1') {
  config.resolver.resolveRequest = (context, name, platform) =>
    context.resolveRequest(context, name === './src/bundled-web' ? './.generated/bundled-web.js' : name, platform)
}
module.exports = config
