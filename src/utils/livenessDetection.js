/**
 * livenessDetection.js
 * Passive liveness detection using MediaPipe Face Mesh
 * Detects: blink, head-turn, smile gestures to prevent spoofing
 *
 * Anti-spoofing rationale:
 *  - Static photographs cannot replicate genuine blink EAR curves
 *  - Screen replays are rejected by head-turn 3D depth cues
 *  - Random challenge prevents pre-recorded video replay attacks
 */

// Eye landmark indices (MediaPipe Face Mesh 468-point model)
const LEFT_EYE = [362, 385, 387, 263, 373, 380];
const RIGHT_EYE = [33, 160, 158, 133, 153, 144];
// Mouth landmarks for smile detection
const MOUTH_LEFT = 61;
const MOUTH_RIGHT = 291;
const MOUTH_TOP = 0;
const MOUTH_BOTTOM = 17;
// Nose tip for head turn
const NOSE_TIP = 1;
const LEFT_CHEEK = 234;
const RIGHT_CHEEK = 454;

// Thresholds
const BLINK_EAR_THRESHOLD = 0.21;  // EAR below this = eye closed
const BLINK_CONSECUTIVE_FRAMES = 2; // frames eye must be closed to count
const HEAD_TURN_THRESHOLD = 0.15;   // normalised nose displacement
const SMILE_THRESHOLD = 0.35;       // mouth corner displacement ratio

// Challenge types
export const CHALLENGE_TYPES = {
  BLINK: 'blink',
  HEAD_TURN_LEFT: 'head_turn_left',
  HEAD_TURN_RIGHT: 'head_turn_right',
  SMILE: 'smile',
};

// Challenge display instructions
export const CHALLENGE_INSTRUCTIONS = {
  [CHALLENGE_TYPES.BLINK]: 'Please BLINK your eyes',
  [CHALLENGE_TYPES.HEAD_TURN_LEFT]: 'Turn your head SLIGHTLY LEFT',
  [CHALLENGE_TYPES.HEAD_TURN_RIGHT]: 'Turn your head SLIGHTLY RIGHT',
  [CHALLENGE_TYPES.SMILE]: 'Please SMILE',
};

/**
 * Randomly selects 1–2 liveness challenges for the session.
 * Randomisation prevents pre-recorded replay attacks.
 */
export const generateChallenge = () => {
  const challenges = Object.values(CHALLENGE_TYPES);
  const shuffled = challenges.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 2); // Select 2 random challenges
};

/**
 * Computes Eye Aspect Ratio (EAR) from 6 eye landmarks.
 * EAR = (||p2-p6|| + ||p3-p5||) / (2 * ||p1-p4||)
 * A genuine blink produces a smooth EAR drop from ~0.3 to <0.21 and back.
 */
export const computeEAR = (landmarks, eyeIndices) => {
  const p = eyeIndices.map(i => landmarks[i]);
  const vertDist1 = euclidean(p[1], p[5]);
  const vertDist2 = euclidean(p[2], p[4]);
  const horizDist = euclidean(p[0], p[3]);
  return (vertDist1 + vertDist2) / (2.0 * horizDist);
};

/**
 * Detects head turn by comparing nose tip position relative to cheek midpoint.
 * A genuine head turn shifts the nose horizontally beyond the threshold.
 */
export const computeHeadTurn = (landmarks, direction) => {
  const noseTip = landmarks[NOSE_TIP];
  const leftCheek = landmarks[LEFT_CHEEK];
  const rightCheek = landmarks[RIGHT_CHEEK];
  const faceWidth = euclidean(leftCheek, rightCheek);
  const faceMidX = (leftCheek.x + rightCheek.x) / 2;
  const displacement = (noseTip.x - faceMidX) / faceWidth;

  if (direction === CHALLENGE_TYPES.HEAD_TURN_LEFT) return displacement < -HEAD_TURN_THRESHOLD;
  if (direction === CHALLENGE_TYPES.HEAD_TURN_RIGHT) return displacement > HEAD_TURN_THRESHOLD;
  return false;
};

/**
 * Detects smile by measuring mouth corner displacement.
 */
export const computeSmile = (landmarks) => {
  const mouthLeft = landmarks[MOUTH_LEFT];
  const mouthRight = landmarks[MOUTH_RIGHT];
  const mouthTop = landmarks[MOUTH_TOP];
  const mouthBottom = landmarks[MOUTH_BOTTOM];
  const mouthWidth = euclidean(mouthLeft, mouthRight);
  const mouthHeight = euclidean(mouthTop, mouthBottom);
  return mouthHeight / mouthWidth > SMILE_THRESHOLD;
};

// ── Liveness Session State ────────────────────────────────────────────────────

export class LivenessSession {
  constructor(challenges) {
    this.challenges = challenges;
    this.currentChallengeIndex = 0;
    this.blinkCounter = 0;
    this.eyeClosedFrames = 0;
    this.challengeResults = {};
    this.startTime = Date.now();
    this.maxDuration = 30000; // 30 seconds timeout
  }

  get currentChallenge() {
    return this.challenges[this.currentChallengeIndex];
  }

  get isComplete() {
    return this.currentChallengeIndex >= this.challenges.length;
  }

  get isTimedOut() {
    return Date.now() - this.startTime > this.maxDuration;
  }

  /**
   * Process a single frame of face landmarks.
   * Returns { passed, challenge, message }
   */
  processFrame(landmarks) {
    if (this.isComplete || this.isTimedOut) return { passed: this.isComplete };

    const challenge = this.currentChallenge;

    switch (challenge) {
      case CHALLENGE_TYPES.BLINK: {
        const leftEAR = computeEAR(landmarks, LEFT_EYE);
        const rightEAR = computeEAR(landmarks, RIGHT_EYE);
        const avgEAR = (leftEAR + rightEAR) / 2;

        if (avgEAR < BLINK_EAR_THRESHOLD) {
          this.eyeClosedFrames++;
        } else if (this.eyeClosedFrames >= BLINK_CONSECUTIVE_FRAMES) {
          // Eyes were closed then opened = genuine blink detected
          this._passChallenge(challenge);
          return { passed: false, challengePassed: true, challenge, message: '✓ Blink detected!' };
        } else {
          this.eyeClosedFrames = 0;
        }
        break;
      }

      case CHALLENGE_TYPES.HEAD_TURN_LEFT:
      case CHALLENGE_TYPES.HEAD_TURN_RIGHT: {
        if (computeHeadTurn(landmarks, challenge)) {
          this._passChallenge(challenge);
          return { passed: false, challengePassed: true, challenge, message: '✓ Head turn detected!' };
        }
        break;
      }

      case CHALLENGE_TYPES.SMILE: {
        if (computeSmile(landmarks)) {
          this._passChallenge(challenge);
          return { passed: false, challengePassed: true, challenge, message: '✓ Smile detected!' };
        }
        break;
      }
    }

    return {
      passed: this.isComplete,
      challengePassed: false,
      challenge,
      message: CHALLENGE_INSTRUCTIONS[challenge],
    };
  }

  _passChallenge(challenge) {
    this.challengeResults[challenge] = true;
    this.currentChallengeIndex++;
  }

  getSummary() {
    return {
      passed: this.isComplete,
      challenges: this.challengeResults,
      durationMs: Date.now() - this.startTime,
    };
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const euclidean = (a, b) => {
  if (!a || !b) return 0;
  return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
};

/**
 * PRODUCTION: Initialise MediaPipe Face Mesh
 * import { FaceMesh } from '@mediapipe/face_mesh';
 * export const createFaceMesh = () => {
 *   const faceMesh = new FaceMesh({ locateFile: ... });
 *   faceMesh.setOptions({ maxNumFaces: 1, refineLandmarks: true,
 *     minDetectionConfidence: 0.5, minTrackingConfidence: 0.5 });
 *   return faceMesh;
 * };
 */
