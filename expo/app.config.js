// Optional AI requests can contain identifiable photos, activity text and fitness goals.
const aiData = ['PhotosorVideos', 'Fitness', 'OtherUserContent', 'OtherDataTypes']
if (process.env.VITE_ASSIST_AI === 'on') aiData.push('DeviceID')

export default ({ config }) => {
  const url = process.env.EXPO_PUBLIC_INK_URL?.trim()
  if (process.env.EAS_BUILD && (!url || new URL(url).protocol !== 'https:')) {
    throw new Error('Set EXPO_PUBLIC_INK_URL to your deployed HTTPS app URL in this EAS environment before building.')
  }
  const identifier = process.env.TALLY_APP_IDENTIFIER || 'com.tallyfitness.app'
  return {
    ...config,
    ios: {
      ...config.ios,
      bundleIdentifier: identifier,
      privacyManifests: {
        ...config.ios?.privacyManifests,
        NSPrivacyTracking: false,
        NSPrivacyCollectedDataTypes: aiData.map((type) => ({
          NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataType' + type,
          NSPrivacyCollectedDataTypeLinked: true,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
        })),
      },
    },
    android: { ...config.android, package: identifier },
  }
}
