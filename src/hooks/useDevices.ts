import { useCallback, useEffect, useState } from 'react'
import { useRuntimeStore } from '../store/useRuntimeStore'

export type MediaDeviceOption = { deviceId: string; label: string }

export function useDevices(): {
  cameras: MediaDeviceOption[]
  microphones: MediaDeviceOption[]
  refresh: () => void
} {
  const [cameras, setCameras] = useState<MediaDeviceOption[]>([])
  const [microphones, setMicrophones] = useState<MediaDeviceOption[]>([])
  const cameraStatus = useRuntimeStore((state) => state.camera)
  const micStatus = useRuntimeStore((state) => state.mic)

  const refresh = useCallback(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    void navigator.mediaDevices.enumerateDevices().then((devices) => {
      const video = devices
        .filter((device) => device.kind === 'videoinput')
        .map((device, index) => ({
          deviceId: device.deviceId || 'default',
          label: device.label || `Camera ${index + 1}`,
        }))
      const audio = devices
        .filter((device) => device.kind === 'audioinput')
        .map((device, index) => ({
          deviceId: device.deviceId || 'default',
          label: device.label || `Microphone ${index + 1}`,
        }))
      setCameras(video.length ? video : [{ deviceId: 'default', label: 'Default camera' }])
      setMicrophones(audio.length ? audio : [{ deviceId: 'default', label: 'Default microphone' }])
    })
  }, [])

  useEffect(() => {
    refresh()
    const handler = () => refresh()
    navigator.mediaDevices?.addEventListener?.('devicechange', handler)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', handler)
  }, [refresh, cameraStatus, micStatus])

  return { cameras, microphones, refresh }
}
