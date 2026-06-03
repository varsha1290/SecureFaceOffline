/**
 * database.js
 * SQLite database operations for SecureFace Offline
 * Stores face embeddings (encrypted) and attendance logs
 */

import SQLite from 'react-native-sqlite-storage';

SQLite.enablePromise(true);

let db = null;

export const initDatabase = async () => {
  try {
    db = await SQLite.openDatabase({ name: 'secureface.db', location: 'default' });

    await db.executeSql(`
      CREATE TABLE IF NOT EXISTS personnel (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        department TEXT NOT NULL,
        embedding TEXT NOT NULL,
        enrolled_at TEXT NOT NULL,
        photo_path TEXT
      );
    `);

    await db.executeSql(`
      CREATE TABLE IF NOT EXISTS attendance_logs (
        id TEXT PRIMARY KEY,
        personnel_id TEXT NOT NULL,
        personnel_name TEXT NOT NULL,
        timestamp TEXT NOT NULL,
        confidence REAL NOT NULL,
        liveness_passed INTEGER NOT NULL,
        device_id TEXT NOT NULL,
        location TEXT,
        synced INTEGER DEFAULT 0,
        sync_timestamp TEXT
      );
    `);

    console.log('[DB] Database initialized successfully');
  } catch (error) {
    console.error('[DB] Init error:', error);
  }
};

export const getDB = () => db;

// ── Personnel Operations ──────────────────────────────────────────────────────

export const enrollPersonnel = async (personnel) => {
  const { id, name, role, department, embedding, photoPath } = personnel;
  const enrolledAt = new Date().toISOString();
  // Encrypt embedding before storing (AES-256 simulation — replace with real crypto in production)
  const encryptedEmbedding = btoa(JSON.stringify(embedding));
  await db.executeSql(
    `INSERT OR REPLACE INTO personnel (id, name, role, department, embedding, enrolled_at, photo_path)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, name, role, department, encryptedEmbedding, enrolledAt, photoPath || null]
  );
  return id;
};

export const getAllPersonnel = async () => {
  const [results] = await db.executeSql('SELECT * FROM personnel ORDER BY name ASC');
  const rows = [];
  for (let i = 0; i < results.rows.length; i++) {
    const row = results.rows.item(i);
    rows.push({
      ...row,
      embedding: JSON.parse(atob(row.embedding)),
    });
  }
  return rows;
};

export const deletePersonnel = async (id) => {
  await db.executeSql('DELETE FROM personnel WHERE id = ?', [id]);
};

// ── Attendance Log Operations ─────────────────────────────────────────────────

export const logAttendance = async (log) => {
  const { id, personnelId, personnelName, confidence, livenessPassed, deviceId, location } = log;
  const timestamp = new Date().toISOString();
  await db.executeSql(
    `INSERT INTO attendance_logs
     (id, personnel_id, personnel_name, timestamp, confidence, liveness_passed, device_id, location, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [id, personnelId, personnelName, timestamp, confidence, livenessPassed ? 1 : 0, deviceId, location || null]
  );
};

export const getPendingSyncLogs = async () => {
  const [results] = await db.executeSql(
    'SELECT * FROM attendance_logs WHERE synced = 0 ORDER BY timestamp ASC'
  );
  const rows = [];
  for (let i = 0; i < results.rows.length; i++) {
    rows.push(results.rows.item(i));
  }
  return rows;
};

export const getAllLogs = async () => {
  const [results] = await db.executeSql(
    'SELECT * FROM attendance_logs ORDER BY timestamp DESC LIMIT 100'
  );
  const rows = [];
  for (let i = 0; i < results.rows.length; i++) {
    rows.push(results.rows.item(i));
  }
  return rows;
};

export const markLogsAsSynced = async (ids) => {
  const placeholders = ids.map(() => '?').join(',');
  const syncTimestamp = new Date().toISOString();
  await db.executeSql(
    `UPDATE attendance_logs SET synced = 1, sync_timestamp = ? WHERE id IN (${placeholders})`,
    [syncTimestamp, ...ids]
  );
};

export const purgeSyncedLogs = async () => {
  const [result] = await db.executeSql(
    'DELETE FROM attendance_logs WHERE synced = 1'
  );
  return result.rowsAffected;
};

export const getAttendanceStats = async () => {
  const [total] = await db.executeSql('SELECT COUNT(*) as count FROM attendance_logs');
  const [pending] = await db.executeSql('SELECT COUNT(*) as count FROM attendance_logs WHERE synced = 0');
  const [personnel] = await db.executeSql('SELECT COUNT(*) as count FROM personnel');
  return {
    totalLogs: total.rows.item(0).count,
    pendingSync: pending.rows.item(0).count,
    enrolledPersonnel: personnel.rows.item(0).count,
  };
};
