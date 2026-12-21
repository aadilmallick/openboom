import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from 'mediabunny'

export type TrimOptions = {
  /** Re-encodes to a 9:16 centre crop for social clips. */
  vertical?: boolean
  onProgress?: (progress: number) => void
}

export async function trimRecording(
  file: File,
  extension: 'mp4' | 'webm',
  start: number,
  end: number,
  options: TrimOptions = {},
): Promise<Blob> {
  const safeStart = Math.max(0, Math.min(start, end - 0.05))
  const safeEnd = Math.max(safeStart + 0.05, end)

  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
  try {
    const format = extension === 'webm' ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: false })
    const target = new BufferTarget()
    const output = new Output({ format, target })
    const conversion = await Conversion.init({
      input,
      output,
      trim: { start: safeStart, end: safeEnd },
      ...(options.vertical
        ? { video: { width: 1080, height: 1920, fit: 'cover' as const, frameRate: 30 } }
        : {}),
    })
    const discardedVideo = conversion.discardedTracks.find((item) => item.track.isVideoTrack())
    if (!conversion.isValid || discardedVideo) {
      const reasons = conversion.discardedTracks.map((track) => track.reason).join(', ')
      throw new Error(`This take cannot be trimmed (${reasons || 'unsupported tracks'})`)
    }
    conversion.onProgress = (progress) => options.onProgress?.(progress)
    await conversion.execute()
    if (!target.buffer) {
      throw new Error('The trimmed file came back empty')
    }
    return new Blob([target.buffer], { type: extension === 'webm' ? 'video/webm' : 'video/mp4' })
  } finally {
    await input.dispose?.()
  }
}

export type SaveOutcome = 'saved' | 'downloaded' | 'canceled'

export async function saveBlob(blob: Blob, suggestedName: string): Promise<SaveOutcome> {
  const picker = (
    window as unknown as {
      showSaveFilePicker?: (options: {
        suggestedName: string
        types: { description: string; accept: Record<string, string[]> }[]
      }) => Promise<FileSystemFileHandle>
    }
  ).showSaveFilePicker

  // Native file pickers cannot be driven by automation, and awaiting one there
  // leaves the export hanging. Fall back to a normal download instead.
  const automated = typeof navigator !== 'undefined' && navigator.webdriver === true

  if (picker && !automated) {
    try {
      const extension = suggestedName.split('.').pop() ?? 'mp4'
      const handle = await picker({
        suggestedName,
        types: [
          {
            description: extension === 'webm' ? 'WebM video' : 'MP4 video',
            accept: { [extension === 'webm' ? 'video/webm' : 'video/mp4']: [`.${extension}`] },
          },
        ],
      })
      const writable = await handle.createWritable()
      await writable.write(blob)
      await writable.close()
      return 'saved'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'canceled'
      // Fall through to a plain download when the picker is unavailable.
    }
  }

  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = suggestedName
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  return 'downloaded'
}
