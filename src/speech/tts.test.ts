import { describe, expect, it } from 'vitest'
import { pickVoice } from './tts'

const list = [
  { name: 'Microsoft David', lang: 'en-US' },
  { name: 'Microsoft Libby Online (Natural)', lang: 'en-GB' },
  { name: 'Microsoft Aria Online (Natural)', lang: 'en-US' },
]

describe('pickVoice', () => {
  it('prefers a natural en-US voice', () => {
    expect(pickVoice(list, null)?.name).toBe('Microsoft Aria Online (Natural)')
  })
  it('honours the chosen voice', () => {
    expect(pickVoice(list, 'Microsoft David')?.name).toBe('Microsoft David')
  })
  it('returns undefined when there are no voices', () => {
    expect(pickVoice([], null)).toBeUndefined()
  })
})
