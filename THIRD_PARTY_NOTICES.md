# Third-Party Notices

The MIT license of this repository applies to the project's original source code. Third-party components remain subject to their respective licensing terms.

## MediaPipe Hand Landmarker

- Provider: Google
- Format: Float16
- Model version: 1
- Size: 7,819,105 bytes
- Local file: client/public/models/hand_landmarker.task

### Source

https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task

### SHA-256

FBC2A30080C3C557093B5DDFC334698132EB341044CCEE322CCF8BCF3607CDE1

### References

- https://github.com/google-ai-edge/mediapipe
- https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker
- https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full

The hand landmark model is downloaded separately from its upstream source and is not included in this repository.

## Other third-party dependencies

- MediaPipe Face Landmarker
- MediaPipe Tasks Vision
- @vladmandic/face-api
- TensorFlow.js
- Vite
- Express
- scikit-learn

Refer to the corresponding upstream repositories and distributed license files for applicable licensing terms.

All third-party software and pretrained models remain attributable to their respective authors and copyright holders.

## CNN Passive Liveness Model

- Architecture: MiniFASNet-V2-SE
- Upstream project: face-antispoof-onnx
- Release: v1.0.0
- Original asset: best_model.onnx
- Local file: client/public/models/minifasnet-v2-se.onnx
- Size: 1,912,594 bytes

### Source

https://github.com/facenox/face-antispoof-onnx/releases/tag/v1.0.0

### SHA-256

AF2381B88F38769222ED93379E12444E2A50814575DE1C46170DE570C55A42B6

The pretrained weights are excluded from Git.
Model redistribution rights have not been independently verified.

## ONNX Runtime

- Browser runtime: ONNX Runtime Web
- Python runtime: ONNX Runtime
- Source: https://github.com/microsoft/onnxruntime

## OpenCV

- Used for CNN preprocessing reference tests.
- Source: https://github.com/opencv/opencv

## MediaPipe Face Landmarker

- Provider: Google
- Format: Float16
- Model version: 1
- Size: 3,758,596 bytes
- Local file: client/public/models/face_landmarker.task

### Source

https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task

### SHA-256

64184E229B263107BC2B804C6625DB1341FF2BB731874B0BCC2FE6544E0BC9FF

## Direct JavaScript Dependency Licenses

| Package | Version | Declared license |
|---|---|---|
| @mediapipe/tasks-vision | 1.1.1 | Apache-2.0 |
| @tensorflow/tfjs-backend-wasm | 4.22.0 | Apache-2.0 |
| @vladmandic/face-api | 1.7.15 | MIT |
| onnxruntime-web | 1.31.1 | MIT |
| vite | 8.3.5 | MIT |
| express | 5.2.1 | MIT |

Package licenses do not independently establish
redistribution rights for every pretrained model asset.

Public distribution requires separate verification
of model licensing and applicable third-party notices.

## Face Recognition Model

- Package: @vladmandic/face-api@1.7.15
- Declared package license: MIT
- Asset: face_recognition_model.bin
- Size: 6,444,032 bytes
- Weights attributed to Davis King in upstream documentation.

References:
- https://github.com/vladmandic/face-api
- https://github.com/vladmandic/face-api/blob/master/TUTORIAL.md
- https://github.com/davisking/dlib

## Distribution Status

The original application source code is MIT-licensed.

Package licenses, pretrained model licenses, and training
dataset permissions must be considered separately.

Public hosting of generated frontend assets and public
repository visibility remain subject to model rights
verification. Excluding weights from Git does not by
itself establish redistribution permission.

## Publication and license scope

The MIT license applies to the original source code of this
research project. Third-party components and pretrained
models remain subject to their respective license terms.

The bundled MediaPipe Face Landmarker model is attributed
to Google and the MediaPipe project.

Apache License 2.0 reference:
https://www.apache.org/licenses/LICENSE-2.0

A copy of the license is included in
`licenses/Apache-2.0.txt`.

The corresponding model is also available at:
https://huggingface.co/litert-community/MediaPipe-FaceLandmarker

The included license text does not independently establish
redistribution rights for every component of the model bundle.

Participant data, face embeddings, private evaluation
datasets, and local authentication databases are not
intended for public distribution.

This project is an academic research prototype and is
not intended for production authentication.

## Face Landmarker upstream model references

Provider: Google / MediaPipe.

Official documentation:
https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker

Upstream model cards:

- BlazeFace Short Range
- MediaPipe Face Mesh V2
- MediaPipe Blendshape V2

The model cards are linked from the official documentation
and are also available in the LiteRT community model repository:

https://huggingface.co/litert-community/MediaPipe-FaceLandmarker

License reference: Apache-2.0.
