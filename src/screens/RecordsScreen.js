/**
 * RecordsScreen.js
 * View local attendance logs with sync status
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl,
  TouchableOpacity
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getAllLogs, getAttendanceStats } from '../utils/database';

export default function RecordsScreen({ navigation }) {
  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState({});
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(useCallback(() => { loadLogs(); }, []));

  const loadLogs = async () => {
    const data = await getAllLogs();
    const s = await getAttendanceStats();
    setLogs(data);
    setStats(s);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadLogs();
    setRefreshing(false);
  };

  const formatTime = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return `${d.toLocaleDateString('en-IN')} ${d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}`;
  };

  const renderLog = ({ item }) => (
    <View style={styles.logCard}>
      <View style={styles.logHeader}>
        <Text style={styles.logName}>{item.personnel_name}</Text>
        <View style={[styles.syncBadge, { backgroundColor: item.synced ? '#27AE60' : '#E74C3C' }]}>
          <Text style={styles.syncText}>{item.synced ? '☁ Synced' : '📴 Pending'}</Text>
        </View>
      </View>
      <Text style={styles.logTime}>🕐 {formatTime(item.timestamp)}</Text>
      <View style={styles.logMeta}>
        <Text style={styles.logMetaText}>Confidence: {Math.round(item.confidence)}%</Text>
        <Text style={styles.logMetaText}>Liveness: {item.liveness_passed ? '✅ Passed' : '❌ Failed'}</Text>
        <Text style={styles.logMetaText}>Device: {item.device_id}</Text>
      </View>
      {item.location && <Text style={styles.logLocation}>📍 {item.location}</Text>}
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Stats Header */}
      <View style={styles.statsBar}>
        <StatChip label="Total" value={stats.totalLogs || 0} color="#2E75B6" />
        <StatChip label="Pending Sync" value={stats.pendingSync || 0} color="#E74C3C" />
        <StatChip label="Enrolled" value={stats.enrolledPersonnel || 0} color="#27AE60" />
      </View>

      {logs.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>No attendance records yet</Text>
          <Text style={styles.emptySubText}>Authenticate a personnel to see records here</Text>
          <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('Auth')}>
            <Text style={styles.emptyBtnText}>Go to Authenticate</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={item => item.id}
          renderItem={renderLog}
          contentContainerStyle={{ padding: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            <Text style={styles.listHeader}>Recent Attendance Logs (last 100)</Text>
          }
        />
      )}
    </View>
  );
}

const StatChip = ({ label, value, color }) => (
  <View style={[styles.chip, { borderColor: color }]}>
    <Text style={[styles.chipValue, { color }]}>{value}</Text>
    <Text style={styles.chipLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },
  statsBar: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: '#fff', padding: 12, elevation: 2 },
  chip: { alignItems: 'center', borderWidth: 2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  chipValue: { fontSize: 22, fontWeight: 'bold' },
  chipLabel: { fontSize: 11, color: '#666' },
  logCard: { backgroundColor: '#fff', borderRadius: 10, padding: 14, marginBottom: 10, elevation: 2 },
  logHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  logName: { fontSize: 16, fontWeight: 'bold', color: '#1A3C6E' },
  syncBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  syncText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  logTime: { fontSize: 12, color: '#888', marginBottom: 8 },
  logMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  logMetaText: { fontSize: 12, color: '#555', backgroundColor: '#F0F4F8', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  logLocation: { fontSize: 12, color: '#2E75B6', marginTop: 6 },
  listHeader: { fontSize: 13, color: '#888', marginBottom: 8, fontStyle: 'italic' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyIcon: { fontSize: 64, marginBottom: 12 },
  emptyText: { fontSize: 18, fontWeight: 'bold', color: '#1A3C6E', marginBottom: 4 },
  emptySubText: { fontSize: 13, color: '#888', textAlign: 'center', marginBottom: 20 },
  emptyBtn: { backgroundColor: '#2E75B6', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  emptyBtnText: { color: '#fff', fontWeight: '600' },
});
