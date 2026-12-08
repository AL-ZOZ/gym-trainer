import Dexie, { type Table } from 'dexie'
import type { Profile } from '../data/profile'
import type { Program } from '../engine/types'

export interface Setting {
  key: string
  value: string
}

export class GymDB extends Dexie {
  profiles!: Table<Profile, string>
  settings!: Table<Setting, string>
  programs!: Table<Program, string>

  constructor() {
    super('gym-trainer')
    this.version(1).stores({
      profiles: 'id, updatedAt',
      settings: 'key',
    })
    this.version(2).stores({
      profiles: 'id, updatedAt',
      settings: 'key',
      programs: 'id',
    })
  }
}

export const db = new GymDB()
