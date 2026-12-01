import {
  Camera,
  Columns2,
  Monitor,
  PictureInPicture2,
  Smartphone,
  SquareUser,
  type LucideIcon,
} from 'lucide-react'
import type { LayoutId } from '../types/studio'

export const LAYOUT_ICONS: Record<LayoutId, LucideIcon> = {
  'camera-only': Camera,
  pip: PictureInPicture2,
  'side-by-side': Columns2,
  'presenter-overlay': SquareUser,
  'screen-only': Monitor,
  'mobile-frame': Smartphone,
}
