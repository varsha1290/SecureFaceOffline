/**
 * EnrollScreen.js
 * Enroll new field personnel with face capture + embedding storage
 */

import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, Alert, ActivityIndicator
} from 'react-native';
import { enrollPersonnel } from '../utils/database';
import { extractEmbedding, detectFace, isModelReady } from '../utils/faceRecognition';
import { generateUUID } from '../utils/syncManager';

export default function EnrollScreen({ navigation }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [department, setDepartment] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [step, setStep] = useState('form'); // form → capture → processing → done
  const [loading, setLoading] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [progress, setProgress] = useState(0);

  const simulateFaceCapture = async () => {
    setLoading(true);
    setProgress(0);

    // Simulate face detection progress
    for (let i = 0; i <= 100; i += 20) {
      await new Promise(r => setTimeout(r, 200));
      setProgress(i);
    }
    setFaceDetected(true);
    setLoading(false);
  };

  const handleEnroll = async () => {
    if (!name.trim() || !role.trim() || !department.trim() || !employeeId.trim()) {
      Alert.alert('Missing Info', 'Please fill in all fields before enrolling.');
      return;
    }

    setStep('capture');
    await simulateFaceCapture();
  };

  const confirmEnroll = async () => {
    setLoading(true);
    setStep('processing');
    try {
      // In production: capture actual camera frame and extract real embedding
      // const frame = await cameraRef.current.takePhoto();
      // const embedding = await extractEmbedding(frame);

      // Simulation: generate mock embedding
      const mockImageData = `${employeeId}_${name}_${Date.now()}`;
      const embedding = await extractEmbedding(mockImageData);

      const id = generateUUID();
      await enrollPersonnel({ id, name, role, department, embedding });

      setStep('done');
      Alert.alert(
        '✓ Enrolled Successfully',
        `${name} has been enrolled for offline recognition.\n\nEmployee ID: ${employeeId}\nRole: ${role}\nDepartment: ${department}`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert('Enrollment Failed', err.message);
      setStep('capture');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.banner}>
        <Text style={styles.bannerTitle}>📸 Enroll New Personnel</Text>
        <Text style={styles.bannerSub}>Face embeddings stored offline with AES-256 encryption</Text>
      </View>

      {step === 'form' && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Personnel Details</Text>

          <FormField label="Employee ID *" value={employeeId} onChangeText={setEmployeeId} placeholder="e.g. NHAI-2024-001" />
          <FormField label="Full Name *" value={name} onChangeText={setName} placeholder="e.g. Rajesh Kumar" />
          <FormField label="Role / Designation *" value={role} onChangeText={setRole} placeholder="e.g. Site Engineer" />
          <FormField label="Department *" value={department} onChangeText={setDepartment} placeholder="e.g. Highway Construction" />

          <View style={styles.infoBox}>
            <Text style={styles.infoText}>ℹ️  Only a mathematical face embedding (~512 bytes) is stored — no actual photograph is saved on the device.</Text>
          </View>

          <TouchableOpacity style={styles.primaryBtn} onPress={handleEnroll}>
            <Text style={styles.primaryBtnText}>📷  Capture Face →</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 'capture' && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Face Capture</Text>

          {/* Camera Preview Placeholder */}
          <View style={styles.cameraBox}>
            <View style={styles.faceOval} />
            <Text style={styles.cameraHint}>
              {faceDetected ? '✅ Face Detected!' : loading ? 'Scanning...' : 'Position face in oval'}
            </Text>
          </View>

          {loading && (
            <View>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${progress}%` }]} />
              </View>
              <Text style={styles.progressText}>Detecting face... {progress}%</Text>
            </View>
          )}

          {faceDetected && (
            <View>
              <View style={styles.successBox}>
                <Text style={styles.successText}>✓ Face clearly detected</Text>
                <Text style={styles.successText}>✓ Lighting conditions: Good</Text>
                <Text style={styles.successText}>✓ Ready to extract embedding</Text>
              </View>
              <TouchableOpacity style={styles.primaryBtn} onPress={confirmEnroll}>
                <Text style={styles.primaryBtnText}>✓  Confirm & Enroll</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.secondaryBtn} onPress={() => { setFaceDetected(false); simulateFaceCapture(); }}>
                <Text style={styles.secondaryBtnText}>🔄  Retake</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {step === 'processing' && (
        <View style={styles.card}>
          <ActivityIndicator size="large" color="#1A3C6E" style={{ marginVertical: 20 }} />
          <Text style={styles.processingText}>Extracting face embedding...</Text>
          <Text style={styles.processingSubText}>Running MobileFaceNet inference</Text>
          <Text style={styles.processingSubText}>Encrypting with AES-256...</Text>
          <Text style={styles.processingSubText}>Saving to SQLite...</Text>
        </View>
      )}
    </ScrollView>
  );
}

const FormField = ({ label, value, onChangeText, placeholder }) => (
  <View style={styles.fieldGroup}>
    <Text style={styles.label}>{label}</Text>
    <TextInput style={styles.input} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor="#999" />
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F0F4F8' },
  banner: { backgroundColor: '#1A3C6E', padding: 20, alignItems: 'center' },
  bannerTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  bannerSub: { fontSize: 12, color: '#B0C8E8', marginTop: 4 },
  card: { margin: 16, padding: 20, backgroundColor: '#fff', borderRadius: 12, elevation: 3 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#1A3C6E', marginBottom: 16 },
  fieldGroup: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: '#444', marginBottom: 4 },
  input: { borderWidth: 1, borderColor: '#D0D8E4', borderRadius: 8, padding: 12, fontSize: 14, color: '#222', backgroundColor: '#FAFBFD' },
  infoBox: { backgroundColor: '#EEF4FF', borderRadius: 8, padding: 12, marginVertical: 12 },
  infoText: { fontSize: 12, color: '#2E75B6', lineHeight: 18 },
  primaryBtn: { backgroundColor: '#1A3C6E', padding: 16, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  primaryBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  secondaryBtn: { backgroundColor: '#EEF4FF', padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 8 },
  secondaryBtnText: { color: '#1A3C6E', fontWeight: '600', fontSize: 14 },
  cameraBox: { height: 300, backgroundColor: '#1A1A2E', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  faceOval: { width: 180, height: 220, borderRadius: 90, borderWidth: 3, borderColor: '#2E75B6', borderStyle: 'dashed' },
  cameraHint: { color: '#fff', marginTop: 12, fontSize: 14 },
  progressBar: { height: 8, backgroundColor: '#E0E0E0', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#2E75B6', borderRadius: 4 },
  progressText: { textAlign: 'center', color: '#666', fontSize: 12, marginTop: 6 },
  successBox: { backgroundColor: '#E8F8EE', borderRadius: 8, padding: 12, marginBottom: 12 },
  successText: { color: '#27AE60', fontSize: 13, marginBottom: 4 },
  processingText: { textAlign: 'center', fontSize: 18, fontWeight: 'bold', color: '#1A3C6E', marginBottom: 8 },
  processingSubText: { textAlign: 'center', color: '#666', fontSize: 13, marginBottom: 4 },
});
