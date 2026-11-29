export const recordingAvailable = () =>
  typeof window !== 'undefined' && 'MediaRecorder' in window && Boolean(navigator.mediaDevices?.getUserMedia)

/** Starts recording the mic; stop() resolves to an object URL of the take. Rejects with a Portuguese message. */
export async function startRecording(): Promise<{ stop(): Promise<string> }> {
  if (!recordingAvailable()) throw new Error('Gravação indisponível neste navegador.')
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    throw new Error('Microfone bloqueado ou indisponível. Libere o acesso nas permissões do navegador.')
  }
  const rec = new MediaRecorder(stream)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  rec.start()
  return {
    stop: () =>
      new Promise((resolve) => {
        const finish = () => {
          stream.getTracks().forEach((t) => t.stop())
          resolve(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })))
        }
        if (rec.state === 'inactive') finish()
        else {
          rec.onstop = finish
          rec.stop()
        }
      }),
  }
}
