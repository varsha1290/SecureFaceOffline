/**
 * HomeScreen.js
 * Main dashboard of SecureFace Offline
 */

import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, RefreshControl, Alert
} from 'react-native';
import { getAttendanceStats } from '../utils/database';
import { checkNetworkStatus } from '../utils/syncManager';
import { loadFaceModel } from '../utils/faceRecognition';

export default function HomeScreen({ navigation }) {
  const [stats, setStats] = useState({ totalLogs: 0, pendingSync: 0, enrolledPersonnel: 0 });
  const [isConnected, setIsConnected] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadData();
    loadFaceModel().then(setModelLoaded);
  }, []);

  const loadData = async () => {
    const s = await getAttendanceStats();
    const net = await checkNetworkStatus();
    setStats(s);
    setIsConnected(net);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Status Bar */}
      <View style={styles.statusRow}>
        <View style={[styles.statusBadge, { backgroundColor: isConnected ? '#27AE60' : '#E74C3C' }]}>
          <Text style={styles.statusText}>{isConnected ? '🟢 Online' : '🔴 Offline Mode'}</Text>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: modelLoaded ? '#27AE60' : '#F39C12' }]}>
          <Text style={styles.statusText}>{modelLoaded ? '✓ AI Ready' : '⏳ Loading AI...'}</Text>
        </View>
      </View>

      {/* App Title */}
      <View style={styles.header}>
        <Text style={styles.title}>SecureFace Offline</Text>
        <Text style={styles.subtitle}>NHAI Field Personnel Authentication</Text>
        <Text style={styles.version}>Hackathon 7.0 — Datalake 3.0 Integration</Text>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsRow}>
        <StatCard value={stats.enrolledPersonnel} label="Enrolled" color="#2E75B6" />
        <StatCard value={stats.totalLogs} label="Total Logs" color="#27AE60" />
        <StatCard value={stats.pendingSync} label="Pending Sync" color={stats.pendingSync > 0 ? '#E74C3C' : '#888'} />
      </View>

      {/* Action Buttons */}
      <Text style={styles.sectionTitle}>Actions</Text>

      <ActionButton
        title="🔍 Authenticate Personnel"
        subtitle="Verify identity with face + liveness"
        color="#1A3C6E"
        onPress={() => navigation.navigate('Auth')}
      />
      <ActionButton
        title="➕ Enroll New Personnel"
        subtitle="Register face for offline recognition"
        color="#2E75B6"
        onPress={() => navigation.navigate('Enroll')}
      />
      <ActionButton
        title="📋 View Attendance Records"
        subtitle="Browse local attendance logs"
        color="#27AE60"
        onPress={() => navigation.navigate('Records')}
      />
      <ActionButton
        title={`☁️ Sync & Purge${stats.pendingSync > 0 ? ` (${stats.pendingSync} pending)` : ''}`}
        subtitle="Upload logs to AWS, purge local storage"
        color={stats.pendingSync > 0 ? '#E74C3C' : '#888'}
        onPress={() => navigation.navigate('Sync')}
      />

      {/* Tech Stack Info */}
      <View style={styles.techCard}>
        <Text style={styles.techTitle}>⚡ Tech Stack</Text>
        <Text style={styles.techItem}>• MobileFaceNet (INT8 TFLite, ~8MB) — Face Recognition</Text>
        <Text style={styles.techItem}>• MediaPipe Face Mesh — Liveness Detection</Text>
        <Text style={styles.techItem}>• BlazeFace — Real-time Face Detection</Text>
        <Text style={styles.techItem}>• SQLite + AES-256 — Encrypted Local Storage</Text>
        <Text style={styles.techItem}>• AWS S3 + Cognito — Sync & Purge</Text>
        <Text style={styles.techItem}>• 100% Offline — Zero internet dependency</Text>
      </View>
    </ScrollView>
  );
}

const StatCard = ({ value, label, color }) => (
  <View style={[styles.statCard, { borderTopColor: color }]}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const ActionButton = ({ title, subtitle, color, onPress }) => (
  <TouchableOpacity style={[styles.actionBtn, { backgroundColor: color }]} onPress={onPress}>
    <Text style={styles.actionTitle}>{title}</Text>
    <Text style={styles.actionSubtitle}>{subtitle}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', padding: 12, backgroundColor: '#1A3C6E' },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  statusText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  header: { backgroundColor: '#1A3C6E', paddingHorizontal: 20, paddingBottom: 24, alignItems: 'center' },
  title: { fontSize: 26, fontWeight: 'bold', color: '#fff', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#B0C8E8', marginBottom: 2 },
  version: { fontSize: 11, color: '#7A9EC8' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', padding: 16, backgroundColor: '#fff', margin: 16, borderRadius: 12, elevation: 3 },
  statCard: { alignItems: 'center', flex: 1, borderTopWidth: 3, paddingTop: 8 },
  statValue: { fontSize: 28, fontWeight: 'bold' },
  statLabel: { fontSize: 12, color: '#666', marginTop: 2 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1A3C6E', marginLeft: 16, marginBottom: 8 },
  actionBtn: { marginHorizontal: 16, marginBottom: 10, padding: 16, borderRadius: 12, elevation: 2 },
  actionTitle: { fontSize: 16, fontWeight: 'bold', color: '#fff' },
  actionSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  techCard: { margin: 16, padding: 16, backgroundColor: '#fff', borderRadius: 12, elevation: 2, marginBottom: 32 },
  techTitle: { fontSize: 14, fontWeight: 'bold', color: '#1A3C6E', marginBottom: 8 },
  techItem: { fontSize: 12, color: '#444', marginBottom: 4, lineHeight: 18 },
});
