# Face Auth Liveness

**Web-based face verification with passive and selectable active liveness detection.**

![Node.js](https://img.shields.io/badge/Node.js-24-339933?logo=node.js&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_modules-F7DF1E?logo=javascript&logoColor=black)
![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime-Web-0071C5)
![License](https://img.shields.io/badge/License-MIT-blue)
![Release](https://img.shields.io/badge/Release-v1.0.0-blue)
![CI](https://github.com/ParniyaSarparastpour/face-auth-liveness/actions/workflows/ci.yml/badge.svg?branch=main)

A bachelor's thesis research prototype by [Parniya Sarparastpour](https://github.com/ParniyaSarparastpour).

[Research portfolio](#research-portfolio) · [Features](#key-features) · [Architecture](#system-architecture) · [Getting started](#getting-started) · [Evaluation](#evaluation) · [Limitations](#limitations)

## Overview

Face matching alone cannot establish that a live person is present. This project investigates a browser-based authentication pipeline that combines 1:1 face verification with passive anti-spoofing and a randomized active challenge. Most computer vision processing runs in the browser; a lightweight Node.js backend manages templates, challenges, decisions and evaluation records.

## Research-driven development

The project follows a research-driven development approach,
beginning with a preliminary review of the scientific
literature on face recognition and liveness detection,
followed by system design, implementation, experimental
evaluation, and iterative refinement.

The literature provides the theoretical foundation for
the selected methods, while experimental observations
inform subsequent engineering decisions.

See the [scientific research references](docs/references.md)
for the relationship between the literature and the
implemented methods.

## Demo

![Authentication workflow](docs/images/demo.gif)

Local authentication workflow using the hand gesture challenge.
The camera preview is masked for privacy.

## Research portfolio

This project was developed as an individual bachelor's
thesis research project at Islamic Azad University,
Science and Research Branch.

The accompanying English-language research portfolio
documents the methodology, system architecture,
experimental findings, implementation decisions,
and research limitations.

| Document | Content |
|---|---|
| Research Summary | Research objectives and key findings |
| Technical Research Report | Methodology, algorithms and system design |
| Experimental Results | Quantitative evaluation and error analysis |
| Research Poster | Visual overview of the research |
| Reproducibility Guide | Installation, verification and evaluation procedures |
| Supporting Evidence | Aggregated experimental data |

**[View the complete research portfolio on Google Drive](https://drive.google.com/drive/folders/1wjR80jjEC6epUD8l24BFcG9ME0jgJTl3?usp=sharing)**

This work is an undergraduate research prototype,
not a peer-reviewed publication or a production-ready
authentication system.

## Key features

- Real-time facial landmarks, face alignment and input quality assessment (face count, size, pose, brightness, sharpness and bounding box).
- 128-dimensional face embeddings and server-side Euclidean distance matching.
- **CNN passive liveness:** MiniFASNet-V2-SE with ONNX Runtime Web, selected as the default after preliminary development comparisons.
- **Alternative passive model:** logistic regression using local binary patterns, frequency and color features.
- Temporal aggregation, freshness checks and attempt-level invalidation for CNN evidence.
- Two selectable active challenges, with single-use, time-limited server-generated challenges.
- AND decision policy combining identity, passive liveness and the selected active method.
- Persian and English interfaces, evaluation labels and performance measurements.

## System architecture

```mermaid
flowchart TD
    subgraph Browser
        C[Camera] --> Q[Face detection and quality checks]
        Q --> E[Alignment and face embedding]
        Q --> P[Passive liveness: CNN or LR]
        Q --> A[Selected active challenge]
        M[Microphone, voice only] --> A
        E --> R[Verification request]
        P --> R
        A --> R
    end
    subgraph Server
        H[Challenge generation] --> A
        R --> V[Request and challenge validation]
        V --> F[Face matching]
        V --> L[Active liveness analysis]
        V --> S[Passive score check]
        D[(SQLite templates)] --> F
        F --> J[AND decision]
        L --> J
        S --> J
        J --> O[Accept or reject]
        J --> T[(Evaluation records)]
    end
```

The diagram shows verification. Enrollment stores a numerical face template on the backend. The server evaluates browser-generated evidence but cannot independently authenticate its origin.

### Active liveness

| | Voice and lip synchronization | Hand gesture |
|---|---|---|
| Challenge | Six random digits | Random number of fingers, 1–5 |
| Input | Camera and microphone | Camera |
| Analysis | Mouth aspect ratio, audio RMS, cross-correlation | Hand landmarks, joint angles, finger count |
| Temporal check | Audio-visual synchronization | Stable requested count over time |

The voice method does not recognize or verify the spoken digits. Neither method establishes comprehensive replay resistance.

### Decision configuration

| Parameter | Default |
|---|---:|
| Face distance threshold | 0.40 |
| Passive liveness threshold | 0.50 |
| Voice correlation threshold | 0.30 |
| Hand hold requirement | 1,000 ms |
| Challenge lifetime | 20,000 ms |

These are development settings, not independently validated security operating points. Active checks also have additional conditions.

## Evaluation

### Preliminary passive model comparison

| Model | Incorrect raw frame predictions | Paired valid frames |
|---|---:|---:|
| Logistic regression | 123 | 842 |
| MiniFASNet-V2-SE | 3 | 842 |

Both models were compared on the same valid frames from development recordings, including genuine faces, printed photographs and screen presentations. Consecutive frames are correlated; these are not independent authentication attempts or population-level accuracy estimates. One excessively close condition was excluded after inspecting results, which limits the comparison. The table describes raw frame predictions, not the final temporally aggregated authentication policy.

Local development checks included enrollment and verification with both passive models, selected print and screen presentation trials, voice and hand challenges, and interruption scenarios. The results motivated the CNN default while retaining LR for comparison.

### Software validation

- 61 regression cases passed across five JavaScript test suites.
- 11 additional synthetic unit tests passed for authentication metrics.
- 13 protected demo security integration checks passed.
- 4 protected demo privacy integration checks passed.
- 89 automated checks in total on the updated main branch. The v1.0.0 release contained 82 checks.
- Fresh clone installation and browser runtime verified on Windows.
- Protected demo production build and browser workflow verified locally.
- The client production build completed locally.

These are local software checks, not a CI certification or an estimate of biometric accuracy. Evaluation utilities support APCER, BPCER, ACER, FAR, FRR, approximate EER and latency. Population-level FAR, FRR and EER have not been established.

See the [evaluation protocol](docs/evaluation-protocol.md) for definitions, participation and limitations.

## Technology stack

| Layer | Technologies |
|---|---|
| Browser | JavaScript, HTML, CSS, Vite, Web Workers |
| Vision | MediaPipe Face and Hand Landmarkers, @vladmandic/face-api, TensorFlow.js |
| Passive liveness | MiniFASNet, ONNX Runtime Web, logistic regression |
| Audio | Web Audio API, AudioWorklet |
| Backend | Node.js, Express, SQLite |
| Research utilities | Python, NumPy, scikit-learn, OpenCV, ONNX Runtime |

## Getting started

### Requirements

Node.js 24, npm, a modern browser, a webcam, and a microphone if using the voice challenge. Python is optional for offline evaluation. The instructions below use PowerShell on Windows.

### 1. Install dependencies

```powershell
git clone https://github.com/ParniyaSarparastpour/face-auth-liveness.git
cd face-auth-liveness
npm --prefix server ci
npm --prefix client ci
```

### 2. Obtain external model assets

From the repository root, download the hand landmark model and CNN weights from their upstream sources:

```powershell
Invoke-WebRequest -Uri 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task' -OutFile 'client/public/models/hand_landmarker.task'
```

Download `best_model.onnx` from the [face-antispoof-onnx v1.0.0 release](https://github.com/facenox/face-antispoof-onnx/releases/tag/v1.0.0) and save it as `client/public/models/minifasnet-v2-se.onnx`.

Verify both downloads:

```powershell
Get-FileHash client/public/models/hand_landmarker.task -Algorithm SHA256
Get-FileHash client/public/models/minifasnet-v2-se.onnx -Algorithm SHA256
```

| Asset | Expected SHA-256 |
|---|---|
| Hand landmark model | `FBC2A30080C3C557093B5DDFC334698132EB341044CCEE322CCF8BCF3607CDE1` |
| CNN model | `AF2381B88F38769222ED93379E12444E2A50814575DE1C46170DE570C55A42B6` |

These two weights are excluded from Git. Do not use a download if its hash differs. See [third-party notices](THIRD_PARTY_NOTICES.md) for provenance. Use `/?lr` explicitly if the CNN asset is unavailable; there is no automatic LR fallback.

### 3. Run locally

Open two terminals from the repository root.

Backend:

```powershell
cd server
npm run dev
```

Frontend:

```powershell
cd client
npm run dev
```

Open <http://localhost:5173>. Vite proxies local API requests to the backend at port 3000.

### 4. Use the application

1. Allow camera access and enter a test user ID.
2. Accept the consent statement and enroll your face.
3. Choose voice or hand gesture verification.
4. Press Verify and follow the challenge instructions.

Use only data you are authorized to process. This application is intended for controlled local research, not access control for real accounts.

## Development and evaluation modes

| URL suffix | Purpose |
|---|---|
| `/` | CNN authentication (default) |
| `/?lr` | LR authentication |
| `/?cnn` | Explicit CNN authentication |
| `/?eval` | CNN evaluation labels and logging |
| `/?lr&eval` | LR evaluation labels and logging |
| `/?cnntest` | Frame-aligned comparison; LR authentication path |
| `/?collect` | Passive feature collection |
| `/?handtest` | Hand landmark and finger-count debugging |
| `/?passivedebug` | LR passive diagnostics |

Build the client from the repository root:

```powershell
npm --prefix client run build
```

Run the independent authentication metrics tests with Python:

```powershell
python evaluation/test_auth_metrics.py
```

For offline model training and evaluation, install `evaluation/requirements.txt` in a Python virtual environment. Private datasets and recorded features are not included.

## Repository structure

```text
client/                 Browser application
  public/               Model and runtime assets
  src/detection/         Landmarks, geometry, alignment, quality
  src/recognition/       Embeddings and sampling
  src/liveness/          Passive and active methods
  src/evaluation/        Labels and performance utilities
  src/ui/                Interface and authentication flow
server/src/             API, challenges, matching, decision, SQLite
evaluation/             Offline research scripts and tests
docs/                   Project documentation
```

## Documentation and references

- [Scientific background and research references](docs/references.md)
- [BibTeX bibliography](docs/references.bib)


- [Security and privacy](docs/security.md)

- [System architecture](docs/architecture.md)
- [Algorithms and decision rules](docs/algorithms.md)

- [Evaluation protocol](docs/evaluation-protocol.md)
- [Authentication metrics utility](evaluation/auth_metrics.py)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [MediaPipe](https://github.com/google-ai-edge/mediapipe)
- [Face API](https://github.com/vladmandic/face-api)
- [MiniFASNet model integration source](https://github.com/facenox/face-antispoof-onnx)
- [ONNX Runtime](https://github.com/microsoft/onnxruntime)
- [scikit-learn](https://scikit-learn.org/)

## Privacy and data handling

Camera frames are processed locally in the browser. The backend stores numerical face templates and verification records, which may include derived mouth movement and audio-energy signals or hand challenge summaries. These are sensitive research data, not anonymous simply because they are numerical.

Participation in preliminary volunteer evaluation was voluntary, with verbal consent and no separate written consent forms collected. Raw participant images, recordings, biometric templates, extracted features, local databases and private logs must remain outside Git. Consent to research participation does not imply consent to public redistribution.

## Limitations

- Research prototype, not a production-ready security solution.
- Limited participant diversity and independent attempts; correlated frame observations and exploratory calibration.
- No verified resistance to all presentation attacks, replay attacks or manipulated client requests.
- Voice synchronization is sensitive to speaking style, noise and audio-visual timing; spoken content is not verified.
- Hand estimation is sensitive to occlusion, orientation, lighting and landmark quality.
- Browser-generated evidence is not independently authenticated by the server.
- Fresh installation was verified on Windows; cross-platform runtime reproducibility and third-party model redistribution rights require further verification.

## License

Original project source code is licensed under the [MIT License](LICENSE). Third-party libraries and pretrained models remain subject to their own terms; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
