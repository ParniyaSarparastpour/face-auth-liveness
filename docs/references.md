# Research background and references

## Research Foundation and Development Approach

The project began with a preliminary literature review
covering face recognition, facial landmark estimation,
presentation attack detection, and audio-visual processing.

This initial research established the theoretical foundation
for the system design and selection of candidate methods.
Development proceeded through system design, implementation,
experimental evaluation, comparative analysis, and iterative
refinement.

The literature review was expanded throughout the research
and documentation process to support the interpretation of
experimental findings and identify limitations.

The referenced studies provide scientific context rather
than implying that every published architecture, pretrained
model, or benchmark dataset was directly implemented or used.


This document maps selected scholarly literature to the Face Auth Liveness undergraduate research prototype. It distinguishes methodological background from the actual implementation and from alternative methods. The mapping is a literature-based interpretation of the implemented system, not a claim that every cited publication was used during development or reproduced experimentally.

## Literature-to-implementation map

| Research area | References | Relationship to this project |
|---|---|---|
| Texture descriptors | [1], [2] | The classical passive classifier uses a compact LBP histogram as part of a 22-feature vector. It does not reproduce the original multi-scale classifiers. |
| Print and screen presentation attacks | [3], [4] | These studies provide context for the limitations of texture cues and the use of colour information. The project combines LBP, frequency-domain and colour/statistical features with logistic regression; it does not reproduce the cited colour-texture pipeline. |
| Face verification | [5], [6] | FaceNet provides background for embedding-space distance-based verification. ArcFace is a related alternative training objective. The implemented model is the pretrained face-api recognition network, producing 128-dimensional descriptors compared using Euclidean distance; neither FaceNet nor ArcFace is implemented or trained in this project. |
| Facial geometry | [7] | The original facial-mesh research provides context for landmark-driven processing. The project uses MediaPipe Face Landmarker with 478 landmarks, rather than a reimplementation of the original 468-vertex model. Landmark coordinates are not direct physical depth measurements. |
| Audio-visual processing | [8], [9] | These studies motivate the relevance of audio-visual relationships. The implemented voice challenge measures temporal agreement between mouth opening and microphone energy with lagged correlation and activity gates; it does not implement a neural lip reader, SyncNet, speech transcription, digit-content verification or speaker recognition. |
| Deep face anti-spoofing and evaluation | [10] | The survey provides a framework for understanding deep PAD, domain shifts and evaluation protocols. The project integrates a pretrained MiniFASNet-V2-SE ONNX model and compares it with its own classical LR baseline. The survey is not the source of the model weights. |

## Interpretation and boundaries

- Face verification and presentation attack detection (PAD) are separate tasks. The final acceptance rule requires identity matching, passive liveness and the selected active challenge to pass.
- The classical LR model is retained as a research baseline. The CNN is the default in the integrated prototype. Neither the CNN nor the face-recognition network was trained from scratch as part of this project.
- The preliminary paired comparison contains 842 valid frames: 123 errors for LR and 3 for CNN. Consecutive frames are correlated; these observations do not establish population-level biometric accuracy, independent presentation-level PAD rates or generalization to unknown attack types.
- REPLAY-ATTACK and other public benchmark datasets discussed in the literature are background references, not claimed training or test datasets for the project's own LR experiments. Upstream pretrained model provenance is documented separately.
- The active hand challenge is a separate landmark-based challenge-response mechanism. The audio-visual references do not validate its performance. No cited paper establishes comprehensive replay, deepfake or client-manipulation resistance for this prototype.
- Further independent subject-, device- and attack-disjoint evaluation would be needed before making broad performance or security claims.

## Scientific references

Numbered references below use an IEEE-style presentation. Corresponding citation records are available in [references.bib](references.bib).

[1] T. Ojala, M. Pietikäinen, and T. Mäenpää, “Multiresolution gray-scale and rotation invariant texture classification with local binary patterns,” *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 24, no. 7, pp. 971–987, 2002. [DOI](https://doi.org/10.1109/TPAMI.2002.1017623).

[2] J. Määttä, A. Hadid, and M. Pietikäinen, “Face spoofing detection from single images using micro-texture analysis,” in *2011 International Joint Conference on Biometrics (IJCB)*, 2011. [DOI](https://doi.org/10.1109/IJCB.2011.6117510).

[3] I. Chingovska, A. Anjos, and S. Marcel, “On the effectiveness of local binary patterns in face anti-spoofing,” in *2012 International Conference of the Biometrics Special Interest Group (BIOSIG)*, 2012. [Institutional publication record](https://publications.idiap.ch/publications/show/2447).

[4] Z. Boulkenafet, J. Komulainen, and A. Hadid, “Face spoofing detection using colour texture analysis,” *IEEE Transactions on Information Forensics and Security*, vol. 11, no. 8, pp. 1818–1830, 2016. [DOI](https://doi.org/10.1109/TIFS.2016.2555286).

[5] F. Schroff, D. Kalenichenko, and J. Philbin, “FaceNet: A unified embedding for face recognition and clustering,” in *IEEE Conference on Computer Vision and Pattern Recognition (CVPR)*, 2015. [Publisher](https://ieeexplore.ieee.org/document/7298682).

[6] J. Deng, J. Guo, J. Yang, N. Xue, I. Kotsia, and S. Zafeiriou, “ArcFace: Additive angular margin loss for deep face recognition,” *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 44, no. 10, pp. 5962–5979, 2022. [DOI](https://doi.org/10.1109/TPAMI.2021.3087709). This is the extended journal version, not the four-author CVPR 2019 paper.

[7] Y. Kartynnik, A. Ablavatski, I. Grishchenko, and M. Grundmann, “Real-time facial surface geometry from monocular video on mobile GPUs,” *arXiv preprint arXiv:1907.06724*, 2019. [Preprint](https://arxiv.org/abs/1907.06724).

[8] J. S. Chung, A. Senior, O. Vinyals, and A. Zisserman, “Lip reading sentences in the wild,” in *IEEE Conference on Computer Vision and Pattern Recognition (CVPR)*, 2017. [Publisher](https://ieeexplore.ieee.org/document/8099850).

[9] J. S. Chung and A. Zisserman, “Out of time: Automated lip sync in the wild,” in *Computer Vision – ACCV 2016 Workshops*, 2017. [DOI](https://doi.org/10.1007/978-3-319-54427-4_19). The workshop took place in 2016; the proceedings were published in 2017.

[10] Z. Yu, Y. Qin, X. Li, C. Zhao, Z. Lei, and G. Zhao, “Deep learning for face anti-spoofing: A survey,” *IEEE Transactions on Pattern Analysis and Machine Intelligence*, vol. 45, no. 5, pp. 5609–5631, 2023. [DOI](https://doi.org/10.1109/TPAMI.2022.3215850).

## Implementation and model sources

- [MediaPipe Face Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker) and [Hand Landmarker](https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker)
- [face-api](https://github.com/vladmandic/face-api)
- [face-antispoof-onnx v1.0.0](https://github.com/facenox/face-antispoof-onnx/releases/tag/v1.0.0): source of the integrated CNN release artifact
- [ONNX Runtime Web](https://onnxruntime.ai/docs/get-started/with-javascript/web.html)
- [Third-party notices](../THIRD_PARTY_NOTICES.md): model provenance, attribution and distribution considerations
- [Algorithms](algorithms.md) · [Architecture](architecture.md) · [Evaluation protocol](evaluation-protocol.md) · [Security](security.md)

Scientific citation and model licensing are distinct. A citation does not grant permission to redistribute model weights or datasets.
