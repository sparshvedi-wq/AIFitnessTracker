import { requireOptionalNativeModule } from 'expo'
import { Platform } from 'react-native'

type AgeRange = 'manual' | 'unavailable' | 'under-13' | '13-17' | '18+'
type AgeModule = { requestRange(): Promise<AgeRange> }

const ageModule = Platform.OS === 'ios' ? requireOptionalNativeModule<AgeModule>('TallyAgeRange') : null

export function createAgeRangeCheck() {
  let cached: AgeRange | null = null
  let pending: Promise<AgeRange> | null = null
  let expires = 0

  function request(refresh = false): Promise<AgeRange> {
    if (Platform.OS !== 'ios' || __DEV__) return Promise.resolve('manual')
    if (pending) return pending
    if (!refresh && cached && Date.now() < expires) return Promise.resolve(cached)
    if (refresh) cached = null
    if (!ageModule) return Promise.resolve('unavailable')
    pending = ageModule.requestRange()
      .catch((): AgeRange => 'unavailable')
      .then((range) => {
        if (range !== 'unavailable') {
          cached = range
          expires = Date.now() + 5 * 60_000
        }
        return range
      })
      .finally(() => { pending = null })
    return pending
  }

  return {
    request,
    clear: () => { cached = null; expires = 0 },
    allowsAdultAI: async () => {
      const range = await request()
      return range === 'manual' || range === '18+'
    },
  }
}
