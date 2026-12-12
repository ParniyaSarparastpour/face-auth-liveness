# Face Auth Liveness

> A web-based face verification system with passive and selectable active liveness detection.

**Status:** Research prototype — implemented, with experimental evaluation in progress.

## Overview

Face verification systems can be vulnerable to presentation attacks, including printed photographs and images or videos displayed on electronic screens.

This bachelor's thesis project investigates a browser-based authentication approach that combines face verification with passive and active liveness detection.

Most computer vision processing takes place in the browser. A lightweight backend manages enrollment templates, randomized challenges, face matching, authentication decisions, and evaluation records.

## Features

- Real-time face detection and facial landmarks using MediaPipe Face Landmarker.
- Input quality assessment, including face count, size, head pose, brightness, and sharpness.
- Face alignment and 128-dimensional face embeddings.
- Server-side 1:1 face verification using Euclidean distance.
- CNN-based passive liveness detection using MiniFASNet and ONNX Runtime Web (default).
- Alternative logistic regression classifier using texture, frequency, and color features.
- Temporal aggregation and validation of CNN evidence.
- Two selectable active liveness methods:
  - **Voice and lip synchronization:** the user reads six randomly generated digits while mouth movement and audio energy are analyzed.
  - **Hand gesture challenge:** the user displays a randomly requested number of fingers, from one to five, using one hand.
- Single-use, time-limited, server-generated challenges.
- Multi-layer authentication decision with score fusion.
- Persian and English user interfaces.
- Evaluation mode with attempt logging and performance measurements.

## Active Liveness Methods

| Feature | Voice and lip synchronization | Hand gesture challenge |
|---|---|---|
| Challenge | Six random digits | Random number from 1 to 5 |
| Input | Camera and microphone | Camera |
| Analysis | Mouth aspect ratio, audio RMS, and cross-correlation | Hand landmarks, joint angles, and finger counting |
| Temporal verification | Audio-visual synchronization | Stable finger count over time |

The voice method analyzes audio-visual synchronization rather than recognizing the spoken digits.

The hand method checks whether the requested number of fingers is detected consistently during the response window.

## Architecture

```text
Browser
  Webcam
    -> Face detection
    -> Face alignment and quality assessment
    -> Passive liveness
    -> Face embedding extraction
    -> Selected active liveness challenge
       |-- Voice and lip synchronization
       |-- Hand gesture recognition
    -> Verification request

Server
  Request validation
    -> Challenge validation
    -> Active liveness analysis
    -> Face template matching
    -> Score fusion
    -> Accept / Reject
    -> Evaluation logging
```

The default authentication policy requires face matching, passive liveness, and the selected active liveness method to pass.

## Technology Stack

| Component | Technology |
|---|---|
| Face detection | MediaPipe Face Landmarker |
| Hand detection | MediaPipe Hand Landmarker |
| Face embeddings | @vladmandic/face-api |
| Neural network execution | TensorFlow.js |
| Passive classification | CNN (default), Logistic Regression |
| CNN runtime | ONNX Runtime Web |
| Image features | LBP, frequency analysis, and color statistics |
| Audio processing | Web Audio API and AudioWorklet |
| Frontend | HTML, CSS, JavaScript, Vite |
| Backend | Node.js, Express |
| Database | SQLite |
| Model training and evaluation | Python and scikit-learn |
| Background computation | Web Workers |

## Project Structure

```text
client/
  public/
    models/          Pre-trained models and passive classifier
  src/
    camera/          Camera access
    detection/       Face detection, alignment, and quality
    recognition/     Face embedding extraction
    liveness/
      passive/       Passive liveness detection
      active/        Voice and hand challenges
    evaluation/      Performance and evaluation utilities
    ui/              User interface
server/
  src/               API, matching, challenges, and database
evaluation/          Model training and evaluation scripts
```

## Getting Started

### Requirements

- Node.js 24
- npm
- A compatible modern web browser
- Webcam
- Microphone for the voice-based method

### Installation

Clone the repository and install the dependencies.

```bash
git clone https://github.com/ParniyaSarparastpour/face-auth-liveness.git
cd face-auth-liveness
```

Install the backend dependencies:

```bash
cd server
npm ci
```

Install the frontend dependencies:

```bash
cd ../client
npm ci
```

### Download the hand landmark model

Return to the repository root after installing the frontend dependencies:

```powershell
cd ..
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" -OutFile "client/public/models/hand_landmarker.task"
```

The pretrained hand landmark model is downloaded separately from its upstream source.

Expected SHA-256:

`FBC2A30080C3C557093B5DDFC334698132EB341044CCEE322CCF8BCF3607CDE1`

#### Download the CNN model

Download `best_model.onnx` from:

https://github.com/facenox/face-antispoof-onnx/releases/tag/v1.0.0

Save it as:

`client/public/models/minifasnet-v2-se.onnx`

Verify its SHA-256 against THIRD_PARTY_NOTICES.md.

The model weights are excluded from Git.
Use `/?lr` to explicitly select LR when the CNN model is unavailable.

## Run the Backend

From the repository root:

```bash
cd server
npm run dev
```

The backend runs at `http://localhost:3000`.

### Run the Frontend

Open a separate terminal:

```bash
cd client
npm run dev
```

Open the local URL displayed by Vite, normally `http://localhost:5173`.

### Usage

1. Allow camera access.
2. Enter a user ID.
3. Accept the consent statement and enroll your face.
4. Select an active liveness method.
5. Press Verify and follow the challenge instructions.

The voice method requires microphone access. The hand gesture method does not.

## Development and Evaluation Modes

- `/` — CNN authentication (default).
- `/?lr` — Alternative LR authentication.
- `/?cnn` — Explicit CNN authentication.
- `/?cnntest` — Frame-aligned LR and CNN comparison.
- `/?lr&eval` — LR evaluation.
- `/?collect` — Passive liveness feature collection.
- `/?eval` — CNN evaluation labels and performance logging.
- `/?handtest` — Hand landmark and finger-count debugging.

## Evaluation

The evaluation investigates authentication outcomes, presentation attack detection, processing latency, and usability-related differences between the active liveness methods.

Development tests are distinguished from independent experimental evaluation.

The CNN was selected as the default model based on preliminary frame-level development experiments. These results do not establish population-level biometric accuracy.

## Privacy

Camera frames are processed locally in the browser by the application.

The backend stores numerical face templates and verification records. Voice-based verification records may include derived mouth movement and audio-energy signals. Hand-based verification records include summary challenge measurements.

Face templates and derived biometric information are treated as sensitive research data.

Raw participant images, audio recordings, local databases, and private evaluation data must not be committed to the repository.

## Limitations

- This system is a research prototype, not a production-ready security solution.
- Liveness detection does not guarantee resistance to every presentation or replay attack.
- Voice and lip synchronization can be affected by speaking style, environmental noise, and audio-visual timing.
- Hand gesture recognition can be affected by hand orientation, occlusion, lighting, and landmark estimation errors.
- The voice method does not verify the linguistic content of the spoken digits.
- Browser-generated measurements are not independently authenticated by the server.
- Performance and accuracy depend on the device and experimental conditions.

## Author

**Parniya Sarparastpour**

Bachelor's thesis project · [GitHub](https://github.com/ParniyaSarparastpour)

## License

The project's original source code is licensed under the MIT License. See [LICENSE](LICENSE).

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for model provenance and third-party attribution.
