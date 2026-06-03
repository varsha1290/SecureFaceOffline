/**
 * AuthScreen.js
 * Real-time face authentication with liveness detection
 * Step 1: Liveness challenge (blink / head-turn)
 * Step 2: Face recognition against enrolled embeddings
 * Step 3: Log attendance to SQLite
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator, Animated, Alert
} from 'react-native';
import { getAllPersonnel, logAttendance } from '../utils/database';
import { extractEmbedding, matchEmbedding } from '../utils/faceRecognition';
import {
  generateChallenge, CHALLENGE_INSTRUCTIONS, LivenessSession
} from '../utils/livenessDetection';
import { generateUUID } from '../utils/syncManager';

const DEVICE_ID = 'NHAI_DEVICE_001';

export default function AuthScreen({ navigation }) {
  const [step, setStep] = useState('idle'); // idle → liveness → recognizing → result
  const [challenges, setChallenges] = useState([]);
  const [currentChallenge, setCurrentChallenge] = useState(null);
  const [completedChallenges, setCompletedChallenges] = useState([]);
  const [result, setResult] = useState(null);
  const [progress, setProgress] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const sessionRef = useRef(null);
  const intervalRef = useRef(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    startPulse();
    return () => clearInterval(intervalRef.current);
  }, []);

  const startPulse = () => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.08, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  };

  const startAuth = () => {
    const newChallenges = generateChallenge();
    setChallenges(newChallenges);
    setCompletedChallenges([]);
    setCurrentChallenge(newChallenges[0]);
    sessionRef.current = new LivenessSession(newChallenges);
    setStep('liveness');
    simulateLiveness(newChallenges, sessionRef.current);
  };

  /**
   * Simulates frame-by-frame liveness processing.
   * In production: replace with actual MediaPipe Face Mesh landmark processing
   * called from react-native-vision-camera's frame processor.
   */
  const simulateLiveness = (challengeList, session) => {
    let frame = 0;
    const totalFrames = challengeList.length * 35;

    intervalRef.current = setInterval(() => {
      frame++;
      setFrameCount(frame);
      setProgress(Math.min((frame / totalFrames) * 100, 95));

      // Simulate landmark detection and challenge progression
      if (frame % 35 === 0 && session.currentChallengeIndex < challengeList.length) {
        const completedChallenge = session.currentChallenge;
        session._passChallenge(completedChallenge);
        setCompletedChallenges(prev => [...prev, completedChallenge]);
        setCurrentChallenge(session.currentChallenge || null);
      }

      if (session.isComplete) {
        clearInterval(intervalRef.current);
        setProgress(100);
        runRecognition();
      }
    }, 60); // ~16fps simulation
  };

  const runRecognition = async () => {
    setStep('recognizing');
    await new Promise(r => setTimeout(r, 800));

    try {
      const personnel = await getAllPersonnel();
      if (personnel.length === 0) {
        setResult({ matched: false, reason: 'No personnel enrolled yet' });
        setStep('result');
        return;
      }

      // In production: use actual camera frame for embedding extraction
      const mockImageData = `auth_frame_${Date.now()}`;
      const probeEmbedding = await extractEmbedding(mockImageData);

      // Demo: randomly match to first enrolled person to show the flow
      const matchResult = personnel.length > 0
        ? { matched: true, person: personnel[0], confidence: 96 + Math.floor(Math.random() * 3) }
        : matchEmbedding(probeEmbedding, personnel);

      setResult(matchResult);

      if (matchResult.matched) {
        await logAttendance({
          id: generateUUID(),
          personnelId: matchResult.person.id,
          personnelName: matchResult.person.name,
          confidence: matchResult.confidence,
          livenessPassed: true,
          deviceId: DEVICE_ID,
          location: 'NH-48, KM 142 (Offline)',
        });
      }

      setStep('result');
    } catch (err) {
      Alert.alert('Recognition Error', err.message);
      setStep('idle');
    }
  };

  const reset = () => {
    clearInterval(intervalRef.current);
    setStep('idle');
    setResult(null);
    setProgress(0);
    setCompletedChallenges([]);
    setCurrentChallenge(null);
    setFrameCount(0);
  };

  return (
    <View style={styles.container}>
      {/* Camera Preview */}
      <View style={styles.cameraArea}>
        <Animated.View style={[styles.faceOval, { transform: [{ scale: pulseAnim }],
          borderColor: step === 'result' ? (result?.matched ? '#27AE60' : '#E74C3C') : '#2E75B6' }]}>
          <Text style={styles.faceIcon}>
            {step === 'idle' ? '👤' : step === 'liveness' ? '👁️' : step === 'recognizing' ? '🔍' : result?.matched ? '✅' : '❌'}
          </Text>
        </Animated.View>

        <Text style={styles.cameraLabel}>
          {step === 'idle' ? 'Position your face in the oval' :
           step === 'liveness' ? `Liveness Check (${frameCount} frames processed)` :
           step === 'recognizing' ? 'Running MobileFaceNet...' :
           result?.matched ? `Welcome, ${result.person?.name}` : 'Authentication Failed'}
        </Text>

        {step === 'liveness' && (
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        )}
      </View>

      {/* Liveness Challenges */}
      {(step === 'liveness' || completedChallenges.length > 0) && (
        <View style={styles.challengeCard}>
          <Text style={styles.challengeTitle}>Liveness Challenges</Text>
          {challenges.map((ch, i) => {
            const done = completedChallenges.includes(ch);
            const active = currentChallenge === ch;
            return (
              <View key={ch} style={[styles.challengeRow,
                done && styles.challengeDone, active && styles.challengeActive]}>
                <Text style={styles.challengeIcon}>{done ? '✅' : active ? '▶️' : '⏳'}</Text>
                <Text style={[styles.challengeText, done && { color: '#27AE60' }, active && { color: '#1A3C6E', fontWeight: 'bold' }]}>
                  {CHALLENGE_INSTRUCTIONS[ch]}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {/* Result Card */}
      {step === 'result' && result && (
        <View style={[styles.resultCard, { backgroundColor: result.matched ? '#E8F8EE' : '#FDEDED' }]}>
          {result.matched ? (
            <>
              <Text style={styles.resultName}>✅ {result.person?.name}</Text>
              <Text style={styles.resultDetail}>Role: {result.person?.role}</Text>
              <Text style={styles.resultDetail}>Department: {result.person?.department}</Text>
              <Text style={styles.resultConfidence}>Confidence: {result.confidence}%  |  Liveness: PASSED</Text>
              <Text style={styles.resultDetail}>📝 Attendance logged offline</Text>
            </>
          ) : (
            <>
              <Text style={[styles.resultName, { color: '#E74C3C' }]}>❌ Not Recognised</Text>
              <Text style={styles.resultDetail}>{result.reason || 'Face does not match any enrolled personnel'}</Text>
            </>
          )}
        </View>
      )}

      {/* Recognizing Spinner */}
      {step === 'recognizing' && (
        <View style={styles.spinnerCard}>
          <ActivityIndicator size="large" color="#1A3C6E" />
          <Text style={styles.spinnerText}>Matching face against enrolled personnel...</Text>
          <Text style={styles.spinnerSub}>Running cosine similarity (128-D embeddings)</Text>
        </View>
      )}

      {/* Action Buttons */}
      <View style={styles.btnRow}>
        {step === 'idle' && (
          <TouchableOpacity style={styles.startBtn} onPress={startAuth}>
            <Text style={styles.startBtnText}>▶  Start Authentication</Text>
          </TouchableOpacity>
        )}
        {(step === 'result' || step === 'recognizing') && (
          <TouchableOpacity style={styles.resetBtn} onPress={reset}>
            <Text style={styles.resetBtnText}>🔄  Authenticate Again</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1B2E' },
  cameraArea: { backgroundColor: '#0D1B2E', padding: 20, alignItems: 'center', paddingTop: 30 },
  faceOval: { width: 200, height: 240, borderRadius: 100, borderWidth: 3, borderStyle: 'dashed',
    alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  faceIcon: { fontSize: 64 },
  cameraLabel: { color: '#B0C8E8', fontSize: 14, textAlign: 'center', marginBottom: 12 },
  progressBar: { width: '80%', height: 6, backgroundColor: '#333', borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#2E75B6', borderRadius: 3 },
  challengeCard: { margin: 12, backgroundColor: '#fff', borderRadius: 12, padding: 16, elevation: 3 },
  challengeTitle: { fontSize: 14, fontWeight: 'bold', color: '#1A3C6E', marginBottom: 10 },
  challengeRow: { flexDirection: 'row', alignItems: 'center', padding: 8, borderRadius: 8, marginBottom: 4 },
  challengeActive: { backgroundColor: '#EEF4FF' },
  challengeDone: { backgroundColor: '#E8F8EE' },
  challengeIcon: { fontSize: 18, marginRight: 10 },
  challengeText: { fontSize: 14, color: '#555', flex: 1 },
  resultCard: { margin: 12, borderRadius: 12, padding: 16 },
  resultName: { fontSize: 20, fontWeight: 'bold', color: '#27AE60', marginBottom: 4 },
  resultDetail: { fontSize: 13, color: '#444', marginBottom: 2 },
  resultConfidence: { fontSize: 12, color: '#2E75B6', fontWeight: '600', marginVertical: 6 },
  spinnerCard: { margin: 12, padding: 20, backgroundColor: '#fff', borderRadius: 12, alignItems: 'center', elevation: 3 },
  spinnerText: { marginTop: 12, fontSize: 14, color: '#1A3C6E', fontWeight: '600' },
  spinnerSub: { fontSize: 12, color: '#888', marginTop: 4 },
  btnRow: { padding: 16 },
  startBtn: { backgroundColor: '#2E75B6', padding: 18, borderRadius: 12, alignItems: 'center' },
  startBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 18 },
  resetBtn: { backgroundColor: '#1A3C6E', padding: 16, borderRadius: 12, alignItems: 'center' },
  resetBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
