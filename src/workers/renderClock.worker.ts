/// <reference lib="webworker" />

type StartMessage = { type: 'start'; fps: number }
type StopMessage = { type: 'stop' }
type Message = StartMessage | StopMessage

let timer: number | null = null
let running = false
let fps = 30
let expected = 0

function schedule() {
  if (!running) return
  const interval = 1000 / fps
  const now = performance.now()
  expected += interval
  const drift = now - expected
  const delay = Math.max(0, interval - drift)
  timer = self.setTimeout(() => {
    self.postMessage({ type: 'tick', at: performance.now() })
    schedule()
  }, delay)
}

self.onmessage = (event: MessageEvent<Message>) => {
  const data = event.data
  if (data.type === 'start') {
    if (data.fps > 0) fps = Math.min(60, Math.max(10, data.fps))
    running = true
    expected = performance.now()
    if (timer !== null) self.clearTimeout(timer)
    schedule()
    self.postMessage({ type: 'started', fps })
    return
  }
  if (data.type === 'stop') {
    running = false
    if (timer !== null) {
      self.clearTimeout(timer)
      timer = null
    }
    self.postMessage({ type: 'stopped' })
  }
}

export {}
