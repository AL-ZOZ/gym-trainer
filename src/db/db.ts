import Dexie, { type Table } from 'dexie'
import type { Profile } from '../data/profile'

export interface Setting {
  key: string
  value: string
}

export class GymDB extends Dexie {
  profiles!: Table<Profile, string>
  settings!: Table<Setting, string>

  constructor() {
    super('gym-trainer')
    this.version(1).stores({
      profiles: 'id, updatedAt',
      settings: 'key',
    })
  }
}

export const db = new GymDB()
