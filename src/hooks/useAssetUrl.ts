import { useEffect, useState } from 'react'
import { assetUrl } from '../storage/assets'

export function useAssetUrl(id: number | null): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    let created: string | null = null
    if (id == null) {
      setUrl(null)
      return
    }
    void assetUrl(id).then((next) => {
      if (!active) {
        if (next) URL.revokeObjectURL(next)
        return
      }
      created = next
      setUrl(next)
    })
    return () => {
      active = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [id])

  return url
}
