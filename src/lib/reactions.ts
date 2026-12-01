export type ReactionDef = {
  id: string
  label: string
  emoji: string
  kind: 'emoji' | 'effect'
  accent: string
}

export const REACTIONS: ReactionDef[] = [
  { id: 'fire', label: 'Fire', emoji: '🔥', kind: 'emoji', accent: '#FB923C' },
  { id: 'clap', label: 'Applause', emoji: '👏', kind: 'emoji', accent: '#FBBF24' },
  { id: 'heart', label: 'Love', emoji: '❤️', kind: 'emoji', accent: '#FB7185' },
  { id: 'party', label: 'Party', emoji: '🎉', kind: 'emoji', accent: '#A78BFA' },
  { id: 'bulb', label: 'Idea', emoji: '💡', kind: 'emoji', accent: '#FDE047' },
  { id: 'rocket', label: 'Rocket', emoji: '🚀', kind: 'emoji', accent: '#38BDF8' },
  { id: 'laugh', label: 'Laugh', emoji: '😂', kind: 'emoji', accent: '#FCD34D' },
  { id: 'thumbs', label: 'Nice', emoji: '👍', kind: 'emoji', accent: '#34D399' },
  { id: 'confetti', label: 'Confetti', emoji: '✨', kind: 'effect', accent: '#F472B6' },
  { id: 'spotlight', label: 'Spotlight', emoji: '🔦', kind: 'effect', accent: '#FCD34D' },
  { id: 'flash', label: 'Flash', emoji: '⚡', kind: 'effect', accent: '#E2E8F0' },
]

export function reactionById(id: string): ReactionDef | undefined {
  return REACTIONS.find((reaction) => reaction.id === id)
}
