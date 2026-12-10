import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Alert, AppState, Linking, Platform, Pressable, Share, StyleSheet, Text, View, useColorScheme } from 'react-native'
import Constants from 'expo-constants'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import Storage from 'expo-sqlite/kv-store'
import { Directory, File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'
import * as Speech from 'expo-speech'
import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { AndroidImportance, IosAuthorizationStatus } from 'expo-notifications'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import bundledWeb from './src/bundled-web'
import { openOfflineWeb } from './src/offline-web'
import { createAppAPI } from './src/api'
import { createAgeRangeCheck } from './src/age-range'
import { createPurchases, type Plan } from './src/purchases'
import { createDeviceService, type HapticStyle } from './src/device-service'
import { isAppOrigin, isMailLink, MAX_SNAPSHOT, outsideLink, parseRequest, resolveInkUrl, responseScript } from './src/protocol'

const AWAKE_TAG = 'tally-ink-workout'
const CUE_CHANNEL = 'workout-timers'
const SILENT_CUE_CHANNEL = 'workout-timers-silent'

// Timer cues only matter while Tally is in the background; in the app, the
// player already shows and speaks them.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
})

async function cuePermission(channelId: string, sound: boolean) {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: sound ? 'Workout timers' : 'Silent workout timers',
      importance: sound ? AndroidImportance.HIGH : AndroidImportance.DEFAULT,
      sound: sound ? 'default' : null,
    })
  }
  const current = await Notifications.getPermissionsAsync()
  if (current.granted || current.ios?.status === IosAuthorizationStatus.PROVISIONAL) return true
  if (!current.canAskAgain) return false
  return (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } })).granted
}

// Premium feel comes from these, not from speech: short, distinct native feedback.
async function playHaptic(style: HapticStyle) {
  const impact = Haptics.ImpactFeedbackStyle
  const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
  switch (style) {
    case 'selection': return Haptics.selectionAsync()
    case 'tick': return Haptics.impactAsync(impact.Rigid)
    case 'medium': return Haptics.impactAsync(impact.Medium)
    case 'heavy': return Haptics.impactAsync(impact.Heavy)
    case 'success': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    case 'warning': return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
    case 'celebrate':
      await Haptics.impactAsync(impact.Soft)
      await pause(90)
      await Haptics.impactAsync(impact.Medium)
      await pause(120)
      return Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    default: return Haptics.impactAsync(impact.Light)
  }
}

export default function App() {
  return <SafeAreaProvider initialMetrics={initialWindowMetrics}><InkApp /></SafeAreaProvider>
}

function InkApp() {
  // WebView 14 defaults its additional-props generic to undefined; explicitly
  // use object so strict React 19 types retain the component's native props.
  const web = useRef<WebView<object>>(null)
  // The shell around the web app (status bar and home indicator areas) follows the
  // device theme until the app reports the appearance chosen in Tally.
  const device = useColorScheme()
  const [appearance, setAppearance] = useState<'light' | 'dark' | null>(null)
  const dark = (appearance || device) !== 'light'
  const ground = { backgroundColor: dark ? '#131416' : '#F4F1EA' }
  const [connectionError, setConnectionError] = useState<string | null>(null)
  const [saveFailed, setSaveFailed] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [reload, setReload] = useState(0)
  const [offline, setOffline] = useState<{ url: string; directory: string } | null>(null)
  const bundled = bundledWeb !== null || !__DEV__
  const devAddress = useMemo(() => {
    if (bundled) return { url: '', error: null }
    try { return { url: resolveInkUrl(Constants.expoConfig?.hostUri, process.env.EXPO_PUBLIC_INK_URL), error: null } }
    catch (error) { return { url: '', error: error instanceof Error ? error.message : 'The Ink app URL is unavailable.' } }
  }, [bundled])
  const uri = offline?.url || devAddress.url
  const origin = offline?.url || (devAddress.url ? new URL(devAddress.url).origin : '')
  const ageRange = useMemo(() => createAgeRangeCheck(), [])
  const api = useMemo(() => createAppAPI(process.env.EXPO_PUBLIC_INK_URL, ageRange.allowsAdultAI), [ageRange])
  const purchases = useMemo(() => createPurchases(), [])
  useEffect(() => () => api.close(), [api])
  useEffect(() => {
    if (!bundled) return
    if (bundledWeb === null) {
      setConnectionError('The installed Tally bundle is incomplete.')
      return
    }
    let current = true
    void openOfflineWeb(bundledWeb)
      .then(value => { if (current) setOffline(value) })
      .catch(() => { if (current) setConnectionError('The installed Tally bundle could not be opened.') })
    return () => { current = false }
  }, [bundled, reload])
  const service = useMemo(() => {
    const awakeQueue: { pending: Promise<unknown> } = { pending: Promise.resolve() }
    return createDeviceService({
      load: key => Storage.getItemAsync(key),
      save: (key, raw) => Storage.setItemAsync(key, raw),
      remove: key => Storage.removeItemAsync(key),
      listKeys: () => Storage.getAllKeysAsync(),
      clearBackupCache: () => {
        for (const file of Paths.cache.list()) {
          if (file instanceof File && /^tally-backup-\d{4}-\d{2}-\d{2}\.json$/.test(file.name)) file.delete()
        }
      },
      saveStatus: setSaveFailed,
      say: async text => { await Speech.stop(); Speech.speak(text, { rate: 1.05 }) },
      haptic: playHaptic,
      awake: async active => {
        const work = awakeQueue.pending.then(() => active ? activateKeepAwakeAsync(AWAKE_TAG) : deactivateKeepAwake(AWAKE_TAG))
        awakeQueue.pending = work.catch(() => {})
        await work
      },
      shareText: text => Share.share({ message: text }),
      scheduleCue: async (seconds, title, body, sound) => {
        const channelId = sound ? CUE_CHANNEL : SILENT_CUE_CHANNEL
        if (!await cuePermission(channelId, sound)) return null
        return Notifications.scheduleNotificationAsync({
          content: { title, body, sound },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, ...(Platform.OS === 'android' ? { channelId } : {}) },
        })
      },
      cancelCue: id => Notifications.cancelScheduledNotificationAsync(id),
      exportBackup: async raw => {
        if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.')
        const now = new Date()
        const localDate = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-')
        const file = new File(Paths.cache, `tally-backup-${localDate}.json`)
        try {
          file.create({ overwrite: true })
          file.write(raw)
          await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save Tally backup' })
          return null
        } finally {
          if (file.exists) file.delete()
        }
      },
      pickBackup: async () => {
        const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true, multiple: false })
        if (result.canceled) return null
        const asset = result.assets[0]
        const file = new File(asset.uri)
        try {
          if (asset.size && asset.size > MAX_SNAPSHOT) throw new Error('The backup is too large.')
          return await file.text()
        } finally {
          if (asset.uri.startsWith(new Directory(Paths.cache).uri) && file.exists) file.delete()
        }
      },
    })
  }, [])

  useEffect(() => {
    const subscription = AppState.addEventListener('change', next => {
      const event = next === 'active' ? 'tally:foreground' : 'tally:background'
      web.current?.injectJavaScript(`window.dispatchEvent(new Event('${event}'));true;`)
    })
    return () => subscription.remove()
  }, [])

  const photoPickerOpen = useRef(false)
  async function pickPhoto(camera: boolean) {
    if (photoPickerOpen.current) throw new Error('Finish the current photo selection first.')
    photoPickerOpen.current = true
    const cacheUris: string[] = []
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Camera permission is off. Enable it in Settings or use Camera roll.')
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: false, quality: .85, exif: false }
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
      if (result.canceled) return null
      const asset = result.assets[0]
      if (asset.uri.startsWith(Paths.cache.uri)) cacheUris.push(asset.uri)
      const scale = Math.min(1, 1536 / Math.max(asset.width, asset.height))
      const context = ImageManipulator.manipulate(asset.uri)
      context.resize({ width: Math.round(asset.width * scale), height: Math.round(asset.height * scale) })
      const rendered = await context.renderAsync()
      const normalized = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: .82, base64: true })
      if (normalized.uri.startsWith(Paths.cache.uri)) cacheUris.push(normalized.uri)
      if (!normalized.base64 || normalized.base64.length > 4 * 1024 * 1024) throw new Error('This photo is too large. Choose a smaller image.')
      return 'data:image/jpeg;base64,' + normalized.base64
    } finally {
      for (const uri of new Set(cacheUris)) { try { new File(uri).delete() } catch { /* OS may already have reclaimed cache. */ } }
      photoPickerOpen.current = false
    }
  }

  useEffect(() => () => {
    void Speech.stop().catch(() => {})
    void deactivateKeepAwake(AWAKE_TAG).catch(() => {})
  }, [])

  async function onMessage(event: WebViewMessageEvent) {
    let request
    try { request = parseRequest(event.nativeEvent.data, event.nativeEvent.url, origin) }
    catch { return } // Never expose native data or actions to another origin.
    try {
      let result
      switch (request.method) {
        case 'photo.pick':
          result = await pickPhoto(request.payload.camera === true)
          break
        case 'appearance.set':
          setAppearance(request.payload.dark === true ? 'dark' : 'light')
          result = null
          break
        case 'age.range':
          result = await ageRange.request(true)
          break
        case 'storage.erase':
          result = await service.handle(request.method, request.payload)
          ageRange.clear()
          break
        case 'api.request':
          if (!offline) throw new Error('Use the web service in development.')
          result = await api.post(request.payload)
          break
        case 'api.health':
          if (!offline) throw new Error('Use the web service in development.')
          result = await api.health()
          break
        case 'api.cancel':
          result = api.cancel(request.payload.token)
          break
        case 'subscription.offer':
          result = await purchases.offer()
          break
        case 'subscription.buy':
          if (request.payload.plan !== 'year' && request.payload.plan !== 'month') throw new Error('Choose a plan.')
          result = await purchases.buy(request.payload.plan as Plan)
          break
        case 'subscription.status':
          result = await purchases.status(request.payload.refresh === true)
          break
        case 'subscription.restore':
          result = await purchases.restore()
          break
        case 'subscription.manage':
          result = await purchases.manage()
          break
        case 'link.open': {
          const url = outsideLink(request.payload.to, process.env.EXPO_PUBLIC_INK_URL)
          if (!url) throw new Error('This link can’t be opened.')
          await Linking.openURL(url)
          result = null
          break
        }
        default:
          result = await service.handle(request.method, request.payload)
      }
      web.current?.injectJavaScript(responseScript(request.id, result))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'This device action could not finish.'
      web.current?.injectJavaScript(responseScript(request.id, null, message))
    }
  }

  async function retrySave() {
    if (retrying) return
    setRetrying(true)
    try { await service.retrySave() } catch { /* Keep the save warning visible. */ }
    finally { setRetrying(false) }
  }

  const problem = devAddress.error || connectionError
  return <SafeAreaView style={[styles.safe, ground]} edges={['top', 'bottom']}>
    <StatusBar style={dark ? 'light' : 'dark'} />
    {saveFailed && <View style={styles.saveWarning} accessibilityLiveRegion="polite"><Text style={styles.saveText}>Changes haven’t saved on this device yet.</Text><Pressable accessibilityRole="button" disabled={retrying} onPress={() => void retrySave()}><Text style={styles.link}>{retrying ? 'Saving…' : 'Retry save'}</Text></Pressable></View>}
    {problem ? <View style={styles.center}><Text style={styles.heading}>Open Tally</Text><Text style={styles.text}>{problem}</Text><Text style={styles.text}>{bundled ? 'Try opening Tally again. Your saved training stays on this device.' : 'Keep your computer running and connect to the same Wi-Fi. Your saved training stays on this device.'}</Text>{!bundled && !!uri && <Text style={styles.url}>{uri}</Text>}<Pressable accessibilityRole="button" style={styles.button} onPress={() => { setConnectionError(null); setReload(n => n + 1) }}><Text style={styles.buttonText}>Try again</Text></Pressable></View> : !uri ? <View style={styles.center}><ActivityIndicator color="#7AA2FF" /><Text style={styles.text}>Opening Tally…</Text></View> : <WebView<object>
      key={reload}
      ref={web}
      source={{ uri }}
      originWhitelist={[offline ? 'file://' : origin, 'mailto:*']}
      allowingReadAccessToURL={offline?.directory}
      allowFileAccess={Boolean(offline)}
      allowUniversalAccessFromFileURLs={false}
      onShouldStartLoadWithRequest={request => {
        if (isMailLink(request.url)) {
          const raw = request.url.slice('mailto:'.length).split('?')[0]
          let address = raw
          try { address = decodeURIComponent(raw) } catch { /* Show the address as written. */ }
          void Linking.openURL(request.url).catch(() => Alert.alert('Email Tally support', address))
          return false
        }
        return request.url === 'about:blank' || isAppOrigin(request.url, origin)
      }}
      onMessage={event => void onMessage(event)}
      onError={() => setConnectionError('We couldn’t reach Tally. Please try again.')}
      onHttpError={event => { if (event.nativeEvent.url === uri && event.nativeEvent.statusCode >= 400) setConnectionError(`The Ink server returned HTTP ${event.nativeEvent.statusCode}.`) }}
      onContentProcessDidTerminate={() => web.current?.reload()}
      startInLoadingState
      renderLoading={() => <View style={[styles.center, styles.loading, ground]}><ActivityIndicator color="#7AA2FF" /><Text style={styles.text}>Opening Tally…</Text></View>}
      style={[styles.web, ground]}
      javaScriptEnabled
      domStorageEnabled
      incognito={false}
      bounces={false}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      mediaPlaybackRequiresUserAction={false}
      setSupportMultipleWindows={false}
      allowsLinkPreview={false}
      dataDetectorTypes="none"
      keyboardDisplayRequiresUserAction={false}
    />}
  </SafeAreaView>
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#131416' },
  web: { flex: 1, backgroundColor: '#131416' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28, gap: 16, backgroundColor: '#131416' },
  loading: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  heading: { color: '#ECE9E2', fontSize: 25, fontWeight: '600', textAlign: 'center' },
  text: { color: '#B9B5AC', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  url: { color: '#7AA2FF', fontSize: 13, textAlign: 'center' },
  button: { borderRadius: 20, paddingVertical: 14, paddingHorizontal: 26, backgroundColor: '#ECE9E2' },
  buttonText: { color: '#131416', fontSize: 16, fontWeight: '600' },
  saveWarning: { padding: 12, gap: 8, backgroundColor: '#24252A' },
  saveText: { color: '#ECE9E2', fontSize: 14 },
  link: { color: '#7AA2FF', fontSize: 14, fontWeight: '600', paddingVertical: 6 },
})
