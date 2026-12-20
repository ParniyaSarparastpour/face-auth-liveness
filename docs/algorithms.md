# Algorithms and decision rules

[Back to README](../README.md) · [Architecture](architecture.md) · [Evaluation protocol](evaluation-protocol.md)

## Face detection and quality

MediaPipe Face Landmarker estimates facial landmarks. Quality checks require a single face, acceptable bounding box, face size, head pose, brightness and sharpness. Sharpness is estimated using Laplacian variance. Alignment produces a 160-pixel face crop for embedding extraction.

The quality gate controls the suitability of input; passing it does not demonstrate identity or liveness.

## Identity verification

The face recognition network produces a 128-dimensional embedding. Enrollment aggregates multiple embeddings using their component-wise mean. Verification compares the aggregated embedding with the stored template using Euclidean distance:

```math
 d(x,t)=\sqrt{\sum_{i=1}^{128}(x_i-t_i)^2}
```

The configured matching threshold is 0.4: a distance at or below it passes matching. This is a 1:1 comparison with a claimed identity, not a 1:N identification search.

## Passive liveness: CNN (default)

The pretrained MiniFASNet-V2-SE model runs in ONNX Runtime Web. The implementation uses an expanded face bounding box, reflected padding where necessary, RGB resizing to 128 × 128, normalization by 255, and a float32 channel-first tensor. Area-based downsampling and Lanczos-style upsampling approximate the upstream OpenCV preprocessing.

For real and spoof logits `z_real` and `z_spoof`, the two-class softmax real score can be expressed as:

```math
 p_{real}=\frac{1}{1+\exp(z_{spoof}-z_{real})}
```

This score is not a calibrated probability of genuine presence. Browser/reference preprocessing agreement is approximate, particularly for upsampling.

The evidence controller uses a nominal 250 ms inference interval, a three-score rolling mean, a 500 ms maximum observation gap and a 1,200 ms maximum evidence age. Frame identity, generation and camera/quality validity prevent stale predictions from being reused. Attempt-level evidence uses the minimum valid rolling score observed during the attempt, combined with capture evidence; missing or invalid required evidence does not count as a successful passive check.

## Passive liveness: logistic regression (alternative)

The LR path extracts 22 handcrafted features, covering local binary pattern texture, FFT frequency statistics, chrominance, saturation, specular response, contrast and log sharpness. A fitted classifier exported as JSON runs in the browser. In general, logistic regression applies a sigmoid to a weighted sum of preprocessed features:

```math
 p=\frac{1}{1+\exp[-(w^Tx+b)]}
```

Feature extraction and classifier preprocessing must match training. Random forest and other candidate classifiers are retained for offline research comparisons, not as the default authentication model.

CNN and LR use different feature representations and their scores should not be interpreted as interchangeable calibrated probabilities.

## Active liveness: voice and lip synchronization

The server issues a six-digit challenge with a 20-second lifetime. The browser measures mouth opening using facial landmarks and microphone energy using an AudioWorklet. The microphone measurement is root mean square (RMS):

```math
 RMS=\sqrt{\frac{1}{N}\sum_{i=1}^{N}a_i^2}
```

Mouth and audio observations are aligned on a 50 ms grid. The server checks speech activity, mouth motion and correlation of temporal rhythm signals across candidate lags up to 200 ms. Pearson correlation measures the linear relationship of the paired rhythm samples:

```math
 r=\frac{\sum_i(x_i-\bar{x})(y_i-\bar{y})}{\sqrt{\sum_i(x_i-\bar{x})^2\sum_i(y_i-\bar{y})^2}}
```

The audio timestamp uses the center of the RMS sample window mapped to the browser performance clock. This reduces message-delivery timing bias but does not establish exact hardware synchronization.

The method does not recognize spoken digits, verify speaker identity, or establish comprehensive replay resistance.

## Active liveness: hand gesture

The server selects a number from one to five. MediaPipe hand landmarks support geometric finger counting. The user must present the requested count consistently using one hand. The server checks the submitted challenge evidence, including hold duration, sample count and sample continuity. The method does not require microphone access.

## Default configuration

| Parameter | Value |
|---|---:|
| Embedding dimensions | 128 |
| Face distance threshold | 0.4 |
| Passive liveness threshold | 0.5 |
| Challenge lifetime | 20,000 ms |
| Voice grid interval | 50 ms |
| Voice maximum lag | 200 ms |
| Voice minimum RMS floor | 0.003 |
| Voice noise factor | 3 |
| Minimum speech ratio | 0.2 |
| Minimum mouth motion | 0.02 |
| Minimum correlation | 0.30 |
| Hand target | 1–5 fingers |
| Hand minimum hold | 1,000 ms |
| Hand response window | 5,000 ms |
| Hand minimum samples | 5 |
| Hand maximum sample gap | 350 ms |

Server configuration is defined in `server/src/config.js`. CNN evidence configuration is maintained in the client. Thresholds are development settings, not validated security guarantees.

## Decision fusion

```text
accepted = matched AND passiveLive AND activeLive
```

Both liveness methods are alternatives; only the selected active method is required. The weighted decision is retained for comparison, not as an override of the default AND policy. High face similarity must not compensate for failed liveness.

## Evaluation and limitations

Face matching error rates and final authentication error rates are distinct. EER is approximated by a discrete distance-threshold sweep in `evaluation/auth_metrics.py`. Passive evaluation reports attack-specific APCER, BPCER and ACER using maximum attack-specific APCER. Frame-level observations from a recording are correlated and are not independent authentication attempts.

The model comparison motivated the default CNN choice under the observed development conditions. It does not establish population-level performance. Synthetic tests validate software behavior and numerical calculations rather than biometric accuracy.

## Scientific background

The implemented algorithms are grounded in the research
literature on facial representations, landmark estimation,
texture-based anti-spoofing, deep learning, and audio-visual
processing.

The system adapts these concepts to browser-based biometric
verification. Published alternative methods are distinguished
from the models and algorithms actually implemented.

See [scientific references](references.md) for the detailed
mapping between research literature and implementation.
