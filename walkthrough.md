# Fluentra Audio AI Coach — Audit, Repair & Verification Walkthrough

## Executive Summary
This document records the end-to-end full-stack audit, root cause identification, engineering repairs, and verification of the Audio AI Coach in Fluentra.

---

## 1. Root Cause Identification & Analysis

1. **Audio Discard Bug (Hallucinated Pronunciation)**:
   - *Problem*: In `SpeakingStudio.tsx` (`submitRecordedTurn`), when live speech recognition produced a transcript, the client invoked `processSpeakingTurn({ userMessage: recognized })` without encoding or attaching the recorded audio blob.
   - *Backend Impact*: In `server.ts` (`/api/ai/speaking/voice-turn` and `/api/ai/speaking/voice-turn-stream`), `hasAudioFallback` checked `!userText && audioBase64`. Whenever a transcript was present, the backend threw away `audioBase64` and passed pure text to Gemini. Gemini was asked to evaluate pronunciation, rhythm, and acoustic clarity from text strings alone, forcing it to hallucinate phonetic feedback.
   - *Pronunciation Drills*: Same flaw existed in `startDrillRecording` (`spokenText ? checkPronunciationAttempt({ spokenText }) : blobToBase64...`).
   - *Fix*: Both client and server were updated to preserve and transmit both real audio (`audioBase64`) and transcript context. Gemini now receives actual audio parts to analyze acoustic phonetics, vowel lengths, syllable stress, and linking.

2. **iOS Safari / Mobile Browser Format Negotiation**:
   - *Problem*: `createVoiceRecorder` had a hardcoded `audioBitsPerSecond: 32000` call without testing container compatibility via `MediaRecorder.isTypeSupported()`. On Safari and iOS, recording failed or defaulted to incompatible containers. The server's `ALLOWED_AUDIO_MIME` whitelist also lacked `audio/aac`, `audio/x-m4a`, and `audio/m4a`.
   - *Fix*: Added `getSupportedVoiceMimeType()` checking across WebM/Opus, MP4, AAC, and OGG. Added `audio/aac`, `audio/x-m4a`, and `audio/m4a` to backend whitelist with automatic normalization to standard audio containers decoded by Gemini.

3. **Microphone Stream Leaks & Lack of Cancellation**:
   - *Problem*: `stream` from `navigator.mediaDevices.getUserMedia` was a local variable, not retained in a component-level ref. If an error occurred or users navigated away before `recorder.onstop`, microphone tracks remained active indefinitely in the browser tab.
   - *Fix*: Introduced `activeStreamRef`, `stopMediaStreamTracks()`, component unmount track cleanup, and dedicated "Cancel" actions for both conversation and drill recording. Added 90s safety auto-stop to prevent runaway memory allocation.

4. **Streaming Error Fallback Interruption**:
   - *Problem*: In `aiClient.ts` (`sendSpeakingTurnStream`), an NDJSON error event threw an unhandled `ApiHttpError` inside the reader loop, preventing `SpeakingStudio.tsx` from executing its resilient REST fallback with automatic retries.
   - *Fix*: Wrapped stream consumption in resilient error-handling logic that gracefully signals failure and falls back to `sendSpeakingTurn` with 2 automatic retries.

5. **AI Evaluation Anti-Hallucination & Grammar Differentiation**:
   - *Problem*: Prompt lacked explicit instructions to differentiate phonetic errors from grammar flaws, to refrain from inventing mistakes when speech is correct, and to explicitly label typed turns as text-only evaluations so pronunciation is not penalized.
   - *Fix*: Refactored Gemini system instructions and prompts to strictly evaluate real mistakes, celebrate correct sentences without inventing flaws, separate grammar from phonetics, provide authentic CEFR-calibrated alternatives, and mark typed turns with clear "Microphone was off" guidance without penalty.

6. **Microphone Access Failure ("The MediaStream is inactive")**:
   - *Problem*: Users received `Microphone access failed. Please verify browser permissions or type your response below.` even when permissions were granted.
   - *Root Cause*: `startLiveCaptionCapture()` called `stopLiveCaptionPipeline()` internally to reset prior speech recognition. However, `stopLiveCaptionPipeline()` had a call to `stopMediaStreamTracks()`. Because `activeStreamRef.current` was assigned the freshly acquired microphone stream right before calling `startLiveCaptionCapture()`, it stopped the active stream's audio tracks immediately. When `recorder.start()` was subsequently executed, the browser threw `InvalidStateError: The MediaStream is inactive`, which was caught and displayed as a microphone access failure.
   - *Fix*: Removed `stopMediaStreamTracks()` from `stopLiveCaptionPipeline()`. Microphone tracks are now stopped solely when recording genuinely completes, cancels, or when the component unmounts. Also enriched `getMicErrorMessage()` to inspect both `err.name` and `err.message` for precise diagnostics.

7. **Contextual Intelligence, Deep Session Memory & Human-Like Personality**:
   - *Problem*: History truncation to 8 turns (4 round-trips) wiped out earlier conversation context, causing the AI to forget user statements, fail to resolve pronouns/references, treat each message as an isolated question, and resort to canned robotic clichés ("That's interesting!", "Great question!", "That's a great point!").
   - *Fix*:
     - Expanded conversation history transmission and parsing window to 18 turns (`body.history.slice(-18)` with 500-char clamp per turn).
     - Formulated **Fluentra AI Live Agent** 9-trait human personality across all Gemini prompts and system instructions:
       * **Intelligent**: Sharp, insightful, articulate without being academic or pedantic.
       * **Friendly**: Warm, approachable, making the user feel at ease.
       * **Witty**: Quick-witted, clever remarks, playful banter.
       * **Open-minded**: Receptive to diverse perspectives, non-judgmental.
       * **Curious**: Genuinely intrigued by what the user shares; natural follow-ups.
       * **Confident**: Speaks with natural conviction, ease, and poise.
       * **Respectful**: Attentive, considerate, honoring user boundaries with warmth.
       * **Emotionally Aware**: Empathetic, attuned to mood, excitement, irony, and sarcasm.
       * **Spontaneous**: Unscripted, dynamic, varied human reactions.
     - Strictly banned artificial positivity, breathless cheerleading, and blind agreement. The AI acts as an intellectually honest conversational partner who can respectfully disagree, challenge an assumption, provide a counter-perspective, or ask the user to explain their reasoning.
     - Strictly banned canned openers (`"That's interesting!"`, `"Great question!"`, `"Absolutely!"`, `"Let's explore that!"`, `"That's a great point!"`, sycophantic praise) and replaced them with varied, grounded human reactions and natural conversational cadence.
     - Updated client-side fallback responses in `getRandomNaturalReply()` to include thoughtful counter-perspectives, pushback questions, and requests for elaboration.

---

## 2. Security Summary
- **Authentication & Authorization**: Endpoints (`/api/ai/speaking/voice-turn`, `/api/ai/speaking/voice-turn-stream`, `/api/ai/speaking/pronunciation`) enforce Firebase Bearer token verification via `requireFirebaseUser`.
- **Credential Protection**: Zero API keys or service account credentials are leaked to frontend code. Gemini API is proxied entirely through Express.
- **Payload & MIME Validation**: All uploaded audio must match strict MIME whitelists (`audio/webm`, `audio/ogg`, `audio/mp4`, `audio/mpeg`, `audio/wav`, `audio/aac`, `audio/x-m4a`). Maximum audio upload and text character bounds are strictly enforced.
- **Idempotency & Rate Limiting**: All mutation endpoints enforce `X-Idempotency-Key` deduplication and sliding-window rate limiting.
- **Firestore Security Rules**: All 30 unit tests pass, verifying student data isolation, score bounding (0–100), and zero public access.

---

## 3. Verification & Test Results
- **TypeScript & Linting**: `npm run lint` (`tsc --noEmit`) passes with zero errors.
- **Applet Build**: `npm run build` succeeds cleanly.
- **Firestore Security Rules**: `npm run test:rules` executes 8 suites, 30 tests, 0 failures.
- **ESLint Rules Check**: `npx eslint firestore.rules` passes with zero warnings or errors.
- **Health Endpoint**: `curl http://127.0.0.1:3000/api/health` returns `healthy` with Gemini and Firebase configured.
