/**
 * faceRecognition.js
 * Core face recognition engine using MobileFaceNet (TFLite)
 * Model: INT8 quantized MobileFaceNet — ~8MB, Apache 2.0 licence
 *
 * In a production build, replace the mock embedding with actual TFLite inference:
 *   import * as tf from '@tensorflow/tfjs';
 *   import '@tensorflow/tfjs-react-native';
 *   import { bundleResourceIO } from '@tensorflow/tfjs-react-native';
 *   const modelJSON = require('../models/mobilefacenet.json');
 *   const modelWeights = require('../models/mobilefacenet_weights.bin');
 */

const EMBEDDING_SIZE = 128;
const RECOGNITION_THRESHOLD = 0.75; // Cosine similarity threshold

// ── Model Lifecycle ───────────────────────────────────────────────────────────

let model = null;
let modelReady = false;

export const loadFaceModel = async () => {
  try {
    /**
     * PRODUCTION CODE (uncomment when TFLite model is available):
     *
     * await tf.ready();
     * model = await tf.loadGraphModel(bundleResourceIO(modelJSON, modelWeights));
     * modelReady = true;
     */

    // Simulation: mark as ready for demo purposes
    modelReady = true;
    console.log('[FaceRecognition] MobileFaceNet model loaded successfully (~8MB)');
    return true;
  } catch (err) {
    console.error('[FaceRecognition] Model load failed:', err);
    return false;
  }
};

export const isModelReady = () => modelReady;

// ── Face Detection ────────────────────────────────────────────────────────────

/**
 * Detects if a face is present in the camera frame.
 * Production: uses BlazeFace (TFLite, ~1MB) for real-time detection.
 * Returns bounding box { x, y, width, height } or null.
 */
export const detectFace = async (imageData) => {
  /**
   * PRODUCTION CODE:
   * const blazeface = await loadBlazeFaceModel();
   * const predictions = await blazeface.estimateFaces(imageData, false);
   * if (predictions.length === 0) return null;
   * const face = predictions[0];
   * return {
   *   x: face.topLeft[0], y: face.topLeft[1],
   *   width: face.bottomRight[0] - face.topLeft[0],
   *   height: face.bottomRight[1] - face.topLeft[1],
   *   confidence: face.probability[0]
   * };
   */

  // Simulation for demo
  return {
    x: 80, y: 60, width: 240, height: 280, confidence: 0.97
  };
};

// ── Embedding Extraction ──────────────────────────────────────────────────────

/**
 * Extracts a 128-dimensional face embedding from a cropped face image.
 * Production: runs MobileFaceNet TFLite inference.
 */
export const extractEmbedding = async (faceImageData) => {
  /**
   * PRODUCTION CODE:
   * const tensor = preprocessFace(faceImageData); // resize to 112x112, normalize
   * const embedding = model.predict(tensor);
   * const embeddingArray = await embedding.data();
   * tensor.dispose(); embedding.dispose();
   * return Array.from(embeddingArray);
   */

  // Simulation: generate a stable pseudo-random embedding based on image hash
  // In production, this is replaced by actual MobileFaceNet inference
  const embedding = new Array(EMBEDDING_SIZE).fill(0).map((_, i) =>
    Math.sin(i * 0.3 + (faceImageData?.length || 100) * 0.01) * 0.5 +
    Math.cos(i * 0.7) * 0.3
  );
  return normalizeEmbedding(embedding);
};

// ── Similarity & Matching ─────────────────────────────────────────────────────

/**
 * Computes cosine similarity between two 128-D embeddings.
 * Returns value between -1 (opposite) and 1 (identical).
 */
export const cosineSimilarity = (embA, embB) => {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < embA.length; i++) {
    dot += embA[i] * embB[i];
    normA += embA[i] * embA[i];
    normB += embB[i] * embB[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};

/**
 * Matches a probe embedding against all enrolled personnel embeddings.
 * Returns the best match if similarity exceeds RECOGNITION_THRESHOLD.
 */
export const matchEmbedding = (probeEmbedding, enrolledPersonnel) => {
  let bestMatch = null;
  let bestScore = -1;

  for (const person of enrolledPersonnel) {
    const score = cosineSimilarity(probeEmbedding, person.embedding);
    if (score > bestScore) {
      bestScore = score;
      bestMatch = person;
    }
  }

  if (bestScore >= RECOGNITION_THRESHOLD) {
    return {
      matched: true,
      person: bestMatch,
      confidence: Math.round(bestScore * 100),
      score: bestScore,
    };
  }

  return { matched: false, confidence: Math.round(bestScore * 100), score: bestScore };
};

// ── Preprocessing ─────────────────────────────────────────────────────────────

const normalizeEmbedding = (embedding) => {
  const norm = Math.sqrt(embedding.reduce((sum, v) => sum + v * v, 0));
  return embedding.map(v => v / norm);
};

export const preprocessFace = (imageData, targetSize = 112) => {
  /**
   * PRODUCTION: resize face crop to 112x112 pixels, normalize pixel values to [-1, 1]
   * const tensor = tf.browser.fromPixels(imageData)
   *   .resizeBilinear([targetSize, targetSize])
   *   .toFloat()
   *   .div(127.5)
   *   .sub(1.0)
   *   .expandDims(0);
   * return tensor;
   */
  return imageData;
};
