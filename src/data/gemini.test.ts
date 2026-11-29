import { afterEach, describe, expect, it, vi } from 'vitest'
import { chat, coach } from './gemini'

const reply = (obj: unknown) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] }))
afterEach(() => vi.unstubAllGlobals())

describe('gemini', () => {
  it('sends the key in a header, never in the URL, and parses the JSON answer', async () => {
    const fetch = vi.fn(async () => reply({ reply: 'Nice! Why?', better: 'I went to the beach.', tip: 'Use o passado.' }))
    vi.stubGlobal('fetch', fetch)
    const r = await chat('secret-key', [{ role: 'user', text: 'i go to beach yesterday' }])
    expect(r.better).toBe('I went to the beach.')
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).not.toContain('secret-key')
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe('secret-key')
  })
  it('coach asks for up to 3 useful phrases and cleans what comes back', async () => {
    const phrases = [{ en: 'Long story short', pt: 'Resumindo' }, { en: '', pt: 'x' }, { en: 'a', pt: 'b' }, { en: 'c', pt: 'd' }, { en: 'e', pt: 'f' }]
    const fetch = vi.fn(async () => reply({ better: 'x', tip: '', phrases }))
    vi.stubGlobal('fetch', fetch)
    const r = await coach('k', 'Tell me about your day', 'i work a lot')
    expect(r.phrases).toEqual([{ en: 'Long story short', pt: 'Resumindo' }, { en: 'a', pt: 'b' }, { en: 'c', pt: 'd' }])
    expect(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body)).toContain('phrases')
    vi.stubGlobal('fetch', vi.fn(async () => reply({ better: 'x', tip: '' })))
    expect((await coach('k', 'q', 'a')).phrases).toEqual([])
  })
  it('explains rate limits and bad keys in Portuguese', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 429 })))
    await expect(chat('k', [{ role: 'user', text: 'hi' }])).rejects.toThrow('Limite')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":{"details":[{"reason":"API_KEY_INVALID"}]}}', { status: 400 })))
    await expect(chat('k', [{ role: 'user', text: 'hi' }])).rejects.toThrow('Chave do Gemini inválida')
  })
  it('falls back to a lighter model when the main one is overloaded (503)', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response('{}', { status: 503 })).mockResolvedValueOnce(reply({ reply: 'Hi!', better: '', tip: '' }))
    vi.stubGlobal('fetch', fetch)
    expect((await chat('k', [{ role: 'user', text: 'hi' }])).reply).toBe('Hi!')
    expect(fetch.mock.calls[1][0]).toContain('lite')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })))
    await expect(chat('k', [{ role: 'user', text: 'hi' }])).rejects.toThrow('sobrecarregado')
  })
})
