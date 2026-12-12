# System architecture

[Back to README](../README.md) · [Algorithms](algorithms.md) · [Evaluation protocol](evaluation-protocol.md)

## Design overview

The application performs 1:1 face verification with passive and selectable active liveness detection. Browser-side computer vision reduces the need to transfer camera frames to the server. The server manages enrollment templates, challenges, matching, decision logic and attempt records.

```mermaid
flowchart TD
  subgraph Browser
    C[Camera] --> F[Face landmarks and quality gate]
    F --> A[Face alignment]
    A --> E[Embedding worker]
    F --> P[Passive liveness: CNN or LR]
    F --> V[Selected active challenge]
    M[Microphone for voice mode] --> V
  end
  subgraph Server
    H[Challenge manager] --> V
    E --> R[Request validation]
    P --> R
    V --> R
    R --> I[Identity matching]
    R --> L[Active evidence analysis]
    R --> S[Passive score check]
    I --> D[AND decision]
    L --> D
    S --> D
    DB[(SQLite templates)] --> I
    D --> LOG[(Attempt records)]
  end
  D --> UI[Result display]
```

The diagram represents logical verification dependencies, not an exact sequence of asynchronous function calls.

## Client components

| Component | Responsibility |
|---|---|
| `client/src/main.js` | Frame processing, model selection, camera state and evidence coordination |
| `client/src/camera/` | Camera access |
| `client/src/detection/` | Landmarks, bounding box validation, quality assessment and alignment |
| `client/src/recognition/` | Embedding worker and sample collection |
| `client/src/liveness/passive/` | CNN inference, temporal evidence, alternative LR and research comparison |
| `client/src/liveness/active/` | Voice and hand challenges and evidence collection |
| `client/src/ui/` | Enrollment, verification, overlays and evaluation interfaces |
| `client/src/evaluation/` | Attempt labels and performance monitoring |
| `client/src/api.js` | Backend communication |
| `client/src/i18n.js` | English and Persian interface text |

## Enrollment

1. Acquire camera input and check face quality.
2. Collect aligned face embeddings and passive liveness evidence.
3. Send samples and passive evidence to the enrollment API.
4. Validate the request and passive liveness; aggregate the embeddings into a template and store it under the supplied user ID.

Enrollment is not an active challenge verification. The local database contains sensitive numerical face templates.

## Verification

1. Select the claimed identity and active method.
2. Obtain quality-approved face samples and passive evidence.
3. Use a server-generated, time-limited, single-use challenge.
4. Collect voice/mouth evidence or hand-gesture evidence, depending on the selected method.
5. Send the embedding samples, passive score and challenge evidence to the server.
6. Compare the embedding with the stored template and evaluate liveness. The default AND policy requires all three checks to pass.

The CNN path associates evidence with frame identity, capture time and generation. Stale or invalid evidence cannot substitute for a fresh observation. Camera interruption, face loss and invalid quality can invalidate the attempt. There is no automatic switch to LR when CNN inference fails.

## Backend components

| Module | Responsibility |
|---|---|
| `index.js` | Express routes and orchestration |
| `validation.js` | Request validation |
| `challenges.js` | Challenge issuance and lifecycle |
| `matching.js` | Embedding aggregation and distance functions |
| `lipSync.js` | Audio-visual synchronization analysis |
| `handGesture.js` | Hand challenge evidence checks |
| `decision.js` | Authentication decision and comparison scores |
| `db.js` | SQLite storage and retrieval |
| `config.js` | Thresholds and runtime configuration |

The application exposes enrollment, verification and challenge operations under `/api`. Local development uses the Vite proxy to reach the Express server on port 3000. The backend currently binds to loopback; a separate deployment configuration and security review are required before external access.

## Data and trust boundaries

Camera frames are processed in the browser. Numerical embeddings, scores and challenge evidence cross the client/server boundary. SQLite stores templates and attempt records, including derived audio and mouth-motion signals where applicable. These records are sensitive even without raw images or audio.

The server evaluates submitted evidence but does not independently authenticate its origin. A modified client can supply fabricated measurements. The prototype is therefore not a production authentication boundary. Do not expose participant databases, unrestricted research logging or enrollment management to the public.

## Offline evaluation

Python and JavaScript utilities under `evaluation/` support dataset audits, feature/classifier experiments, grouped evaluation, model comparison and synthetic regression tests. Raw recordings and private feature datasets remain outside version control. The default CNN uses separately obtained pretrained weights; LR uses the exported classifier JSON.

See the [evaluation protocol](evaluation-protocol.md) for reporting rules and limitations, and [third-party notices](../THIRD_PARTY_NOTICES.md) for model provenance.
