/**
 * SyncScreen.js
 * Manual sync and purge interface
 */

import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getSyncStats, syncPendingLogs, purgeLocalSyncedLogs, checkNetworkStatus } from '../utils/syncManager';

export default function SyncScreen() {
  const [stats, setStats] = useState({});
  const [syncing, setSyncing] = useState(false);
  const [purging, setPurging] = useState(false);
  const [lastSyncResult, setLastSyncResult] = useState(null);
  const [logs, setLogs] = useState([]);

  useFocusEffect(React.useCallback(() => { loadStats(); }, []));

  const loadStats = async () => {
    const s = await getSyncStats();
    setStats(s);
  };

  const handleSync = async () => {
    const connected = await checkNetworkStatus();
    if (!connected) {
      Alert.alert('No Connection', 'Cannot sync without internet connection. Records will be uploaded automatically when connectivity is restored.');
      return;
    }
    setSyncing(true);
    addLog('Starting sync...');
    try {
      const result = await syncPendingLogs(false);
      setLastSyncResult(result);
      addLog(result.message);
      if (result.success) addLog(`✅ Synced ${result.synced} records to AWS S3`);
      await loadStats();
    } catch (err) {
      addLog(`❌ Sync failed: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const handlePurge = async () => {
    if (stats.pendingSync > 0) {
      Alert.alert('Unsynced Records', `You have ${stats.pendingSync} unsynced records. Please sync first.`);
      return;
    }
    Alert.alert(
      'Confirm Purge',
      'This will permanently delete all synced records from local storage. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Purge', style: 'destructive', onPress: async () => {
          setPurging(true);
          addLog('Purging synced records...');
          const count = await purgeLocalSyncedLogs();
          addLog(`✅ Purged ${count} records from local storage`);
          await loadStats();
          setPurging(false);
        }},
      ]
    );
  };

  const handleSyncAndPurge = async () => {
    const connected = await checkNetworkStatus();
    if (!connected) {
      Alert.alert('No Connection', 'Sync & Purge requires internet connection.');
      return;
    }
    setSyncing(true);
    addLog('Starting Sync & Purge...');
    try {
      const result = await syncPendingLogs(true); // autoPurge = true
      setLastSyncResult(result);
      addLog(result.message);
      addLog(`✅ Sync complete. Local storage purged.`);
      await loadStats();
    } catch (err) {
      addLog(`❌ Error: ${err.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const addLog = (msg) => {
    const ts = new Date().toLocaleTimeString('en-IN');
    setLogs(prev => [`[${ts}] ${msg}`, ...prev].slice(0, 20));
  };

  return (
    <ScrollView style={styles.container}>
      {/* Network Status */}
      <View style={[styles.netBanner, { backgroundColor: stats.isConnected ? '#27AE60' : '#E74C3C' }]}>
        <Text style={styles.netText}>
          {stats.isConnected ? '🟢 Connected — Sync Available' : '🔴 Offline — Auto-sync on reconnect'}
        </Text>
      </View>

      {/* Stats */}
      <View style={styles.statsCard}>
        <Text style={styles.cardTitle}>📊 Storage Status</Text>
        <View style={styles.statsRow}>
          <StatItem label="Total Logs" value={stats.totalLogs || 0} color="#2E75B6" />
          <StatItem label="Pending Sync" value={stats.pendingSync || 0} color="#E74C3C" />
          <StatItem label="Enrolled" value={stats.enrolledPersonnel || 0} color="#27AE60" />
        </View>
      </View>

      {/* Actions */}
      <View style={styles.actionsCard}>
        <Text style={styles.cardTitle}>⚙️ Actions</Text>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#2E75B6', opacity: syncing ? 0.6 : 1 }]}
          onPress={handleSync}
          disabled={syncing || purging}
        >
          {syncing ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>☁️  Sync Pending Records</Text>}
          <Text style={styles.btnSub}>Upload to AWS S3 (keeps local copy)</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#E74C3C', opacity: purging ? 0.6 : 1 }]}
          onPress={handlePurge}
          disabled={syncing || purging}
        >
          {purging ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>🗑️  Purge Synced Records</Text>}
          <Text style={styles.btnSub}>Delete confirmed-synced logs from device</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#1A3C6E', opacity: syncing ? 0.6 : 1 }]}
          onPress={handleSyncAndPurge}
          disabled={syncing || purging}
        >
          <Text style={styles.btnText}>⚡  Sync & Purge (Recommended)</Text>
          <Text style={styles.btnSub}>Upload all records then clear local storage</Text>
        </TouchableOpacity>
      </View>

      {/* How It Works */}
      <View style={styles.infoCard}>
        <Text style={styles.cardTitle}>ℹ️ How Sync & Purge Works</Text>
        <Text style={styles.infoStep}>1️⃣  All authentication events saved locally in SQLite (encrypted)</Text>
        <Text style={styles.infoStep}>2️⃣  On network restoration, records batch-uploaded to AWS S3 via Cognito</Text>
        <Text style={styles.infoStep}>3️⃣  Idempotent UUIDs prevent duplicate records on server</Text>
        <Text style={styles.infoStep}>4️⃣  Local records purged ONLY after HTTP 200 confirmation from server</Text>
        <Text style={styles.infoStep}>5️⃣  Auto-sync triggers whenever internet is restored</Text>
      </View>

      {/* Sync Log */}
      {logs.length > 0 && (
        <View style={styles.logCard}>
          <Text style={styles.cardTitle}>📝 Activity Log</Text>
          {logs.map((log, i) => (
            <Text key={i} style={styles.logLine}>{log}</Text>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const StatItem = ({ label, value, color }) => (
  <View style={styles.statItem}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },
  netBanner: { padding: 12, alignItems: 'center' },
  netText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  statsCard: { margin: 12, padding: 16, backgroundColor: '#fff', borderRadius: 12, elevation: 2 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 8 },
  statItem: { alignItems: 'center' },
  statValue: { fontSize: 26, fontWeight: 'bold' },
  statLabel: { fontSize: 11, color: '#666' },
  actionsCard: { margin: 12, padding: 16, backgroundColor: '#fff', borderRadius: 12, elevation: 2 },
  cardTitle: { fontSize: 15, fontWeight: 'bold', color: '#1A3C6E', marginBottom: 12 },
  btn: { padding: 16, borderRadius: 10, marginBottom: 10 },
  btnText: { color: '#fff', fontWeight: 'bold', fontSize: 15 },
  btnSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12, marginTop: 3 },
  infoCard: { margin: 12, padding: 16, backgroundColor: '#EEF4FF', borderRadius: 12 },
  infoStep: { fontSize: 13, color: '#333', marginBottom: 6, lineHeight: 20 },
  logCard: { margin: 12, padding: 16, backgroundColor: '#1A1A2E', borderRadius: 12, marginBottom: 32 },
  logLine: { color: '#7FD8A0', fontSize: 11, fontFamily: 'monospace', marginBottom: 3 },
});
