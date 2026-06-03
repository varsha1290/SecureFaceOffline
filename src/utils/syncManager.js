/**
 * syncManager.js
 * Offline-to-Online Sync & Purge mechanism
 * Uses AWS S3 + Cognito for authenticated uploads
 * NetInfo monitors network state and triggers auto-sync
 */

import NetInfo from '@react-native-community/netinfo';
import { getPendingSyncLogs, markLogsAsSynced, purgeSyncedLogs, getAttendanceStats } from './database';

// AWS Configuration — replace with actual values from AWS Console
const AWS_CONFIG = {
  region: 'ap-south-1',                         // Mumbai region (closest to India)
  s3Bucket: 'nhai-datalake-attendance',
  cognitoIdentityPoolId: 'ap-south-1:XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX',
  apiEndpoint: 'https://your-api-gateway-url.amazonaws.com/prod',
};

const DEVICE_ID = 'DEVICE_001'; // In production: use unique device identifier

// ── Network Monitoring ────────────────────────────────────────────────────────

let networkListenerUnsubscribe = null;
let onSyncStatusChange = null;

/**
 * Starts monitoring network connectivity.
 * Automatically triggers sync when connection is restored.
 */
export const startNetworkMonitor = (onStatusChange) => {
  onSyncStatusChange = onStatusChange;

  networkListenerUnsubscribe = NetInfo.addEventListener(state => {
    const isConnected = state.isConnected && state.isInternetReachable;
    onStatusChange?.({ isConnected, type: state.type });

    if (isConnected) {
      console.log('[Sync] Network restored — triggering auto-sync...');
      syncPendingLogs().catch(console.error);
    }
  });

  return networkListenerUnsubscribe;
};

export const stopNetworkMonitor = () => {
  networkListenerUnsubscribe?.();
};

export const checkNetworkStatus = async () => {
  const state = await NetInfo.fetch();
  return state.isConnected && state.isInternetReachable;
};

// ── Sync Operations ───────────────────────────────────────────────────────────

/**
 * Main sync function:
 * 1. Fetch all unsynced logs from SQLite
 * 2. Upload to AWS S3 / API Gateway in batches
 * 3. Mark records as synced on confirmed 200 response
 * 4. Optionally purge synced records
 */
export const syncPendingLogs = async (autoPurge = false) => {
  const pendingLogs = await getPendingSyncLogs();

  if (pendingLogs.length === 0) {
    console.log('[Sync] No pending records to sync.');
    return { success: true, synced: 0, message: 'No pending records' };
  }

  console.log(`[Sync] Syncing ${pendingLogs.length} records...`);

  try {
    // Upload in batches of 50
    const batchSize = 50;
    const syncedIds = [];

    for (let i = 0; i < pendingLogs.length; i += batchSize) {
      const batch = pendingLogs.slice(i, i + batchSize);
      const uploaded = await uploadBatch(batch);
      if (uploaded) {
        syncedIds.push(...batch.map(log => log.id));
      }
    }

    // Mark successfully uploaded records as synced
    if (syncedIds.length > 0) {
      await markLogsAsSynced(syncedIds);
      console.log(`[Sync] Successfully synced ${syncedIds.length} records`);
    }

    // Auto-purge if requested
    let purgedCount = 0;
    if (autoPurge && syncedIds.length > 0) {
      purgedCount = await purgeSyncedLogs();
      console.log(`[Sync] Purged ${purgedCount} synced records from local storage`);
    }

    return {
      success: true,
      synced: syncedIds.length,
      purged: purgedCount,
      message: `Synced ${syncedIds.length} records${autoPurge ? `, purged ${purgedCount}` : ''}`,
    };

  } catch (error) {
    console.error('[Sync] Upload failed:', error);
    return { success: false, synced: 0, message: error.message };
  }
};

/**
 * Purges all synced records from local SQLite storage.
 * Only called AFTER confirmed server acknowledgement.
 */
export const purgeLocalSyncedLogs = async () => {
  const count = await purgeSyncedLogs();
  console.log(`[Sync] Purged ${count} records from local storage`);
  return count;
};

// ── AWS Upload ────────────────────────────────────────────────────────────────

/**
 * Uploads a batch of attendance logs to AWS.
 *
 * PRODUCTION: Use AWS Amplify for Cognito authentication:
 * import { Amplify, Auth, Storage } from 'aws-amplify';
 * Amplify.configure({ Auth: { identityPoolId: AWS_CONFIG.cognitoIdentityPoolId, region: AWS_CONFIG.region } });
 *
 * const credentials = await Auth.currentCredentials();
 * const s3Key = `attendance/${DEVICE_ID}/${Date.now()}.json`;
 * await Storage.put(s3Key, JSON.stringify(batch), { level: 'private', contentType: 'application/json' });
 */
const uploadBatch = async (batch) => {
  const payload = {
    device_id: DEVICE_ID,
    batch_id: generateUUID(),
    uploaded_at: new Date().toISOString(),
    records: batch,
  };

  /**
   * PRODUCTION CODE — uncomment and configure:
   *
   * const response = await fetch(`${AWS_CONFIG.apiEndpoint}/attendance/sync`, {
   *   method: 'POST',
   *   headers: {
   *     'Content-Type': 'application/json',
   *     'Authorization': `Bearer ${await getCognitoToken()}`,
   *     'X-Device-ID': DEVICE_ID,
   *     'X-Batch-ID': payload.batch_id,
   *   },
   *   body: JSON.stringify(payload),
   * });
   *
   * if (!response.ok) throw new Error(`HTTP ${response.status}`);
   * return true;
   */

  // Simulation: mock successful upload
  await new Promise(resolve => setTimeout(resolve, 800));
  console.log(`[Sync] Batch uploaded: ${batch.length} records, batch_id: ${payload.batch_id}`);
  return true;
};

// ── Helpers ───────────────────────────────────────────────────────────────────

export const generateUUID = () => {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
};

export const getSyncStats = async () => {
  const isConnected = await checkNetworkStatus();
  const stats = await getAttendanceStats();
  return { ...stats, isConnected };
};
