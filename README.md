# Face Auth Liveness

> Web-based face recognition authentication with two-layer liveness detection, running client-side in the browser.

**Status:** 🚧 In development (target release: November 2026)

## Overview

Online services such as internet banking and remote access control increasingly rely on face-based authentication that runs directly in the browser. Face recognition alone, however, is vulnerable to simple **presentation attacks**: holding up a printed photo or replaying a recorded video.

This project builds a browser-based system that both **verifies identity** from the face and **confirms the user is physically present and live** before granting access. Most processing runs client-side in JavaScript, with only a lightweight backend for storing enrollment templates.

## Planned features

- **Face detection and landmarks** in real time from the webcam (MediaPipe Face Landmarker)
- **1:1 face verification** using face embeddings compared against an enrolled template
- **Passive liveness:** texture and lighting analysis (LBP, frequency and color features) to detect reproduced images
- **Active liveness:** the user reads a random phrase; lip movement is checked for synchronization with the speech audio
- **Evaluation** with volunteers under varied lighting using standard biometric metrics: FAR, FRR, EER, APCER, BPCER, ACER and latency

## Architecture

```
Webcam → Face detection & landmarks → Passive liveness → Active liveness (lip-sync)
       → Face embedding → 1:1 matching → Accept / Reject
```

## Tech stack

| Part | Technology |
|---|---|
| Face detection & landmarks | MediaPipe Face Landmarker |
| Face embeddings | face-api.js |
| Frontend | HTML, CSS, JavaScript, Vite |
| Backend | Node.js, Express, SQLite |
| Evaluation | Python (pandas, scikit-learn, matplotlib) |

## Project structure

```
client/       Browser application
  src/camera/        Webcam access
  src/detection/     Face detection and landmarks
  src/recognition/   Embeddings and 1:1 matching
  src/liveness/      Passive and active liveness
  src/evaluation/    Timing and result logging
  src/ui/            User interface
server/       Lightweight backend
evaluation/   Metric scripts and plots
docs/         Architecture and documentation
```

## Getting started

_Coming soon._

## Privacy

Only numerical face embeddings are stored; raw images and recordings from volunteers are never committed to this repository.

## Author

**Parniya Sarparastpour** · Bachelor's thesis project · [GitHub](https://github.com/ParniyaSarparastpour)

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).