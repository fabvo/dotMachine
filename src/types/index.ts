export interface Dot {
  id: string
  x: number
  y: number
  color: string
  size: number
  user_id: string
  created_at: string
}

export interface Snapshot {
  id: string
  image_data_url: string
  dot_count: number
  created_at: string
}

export interface ActiveUser {
  user_id: string
  username: string
  color: string
  last_seen: string
}

export interface PresenceState {
  user_id: string
  username: string
  color: string
  cursor_x?: number
  cursor_y?: number
  online_at: string
}

export type BrushColor = {
  hex: string
  name: string
}
