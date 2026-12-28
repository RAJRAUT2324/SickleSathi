import Dexie, { Table } from 'dexie';
import { CreateEventPayload, Household, PriorityListItem, Referral, TaskItem } from '../types';

export interface QueuedEvent {
  clientEventId: string;
  payload: CreateEventPayload;
  patientName?: string;
  localRedFlags: string[];
  queuedAt: string;
}

class SickleSathiOfflineDB extends Dexie {
  offlineQueue!: Table<QueuedEvent, string>;
  cachedPriorityList!: Table<PriorityListItem, string>;
  cachedTasks!: Table<TaskItem, string>;
  cachedReferrals!: Table<Referral, string>;
  cachedHouseholds!: Table<Household, string>;

  constructor() {
    super('sicklesathi_asha_offline_db');
    this.version(1).stores({
      offlineQueue: 'clientEventId, queuedAt',
      cachedPriorityList: 'patientId, village, level',
      cachedTasks: 'id, status, type, dueDate',
      cachedReferrals: 'id, patientId, status',
      cachedHouseholds: 'id, village',
    });
  }
}

export const offlineDb = new SickleSathiOfflineDB();

export async function enqueueOfflineEvent(
  payload: CreateEventPayload,
  localRedFlags: string[],
  patientName?: string
): Promise<void> {
  await offlineDb.offlineQueue.put({
    clientEventId: payload.clientEventId,
    payload: { ...payload, syncedFromOffline: true },
    patientName,
    localRedFlags,
    queuedAt: new Date().toISOString(),
  });
}

export async function getPendingQueueCount(): Promise<number> {
  return offlineDb.offlineQueue.count();
}
