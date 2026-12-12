# Evaluation Protocol

## Scope

This project evaluates a research prototype for face verification
with passive and active liveness detection.

## Participant Consent

Participation was voluntary. Verbal consent was obtained
from the participants. No separate written consent forms
were collected.

## Experimental Conditions

Record the following information for each evaluation session:

- Anonymous participant identifier
- Session identifier
- Enrollment template version
- Device and lighting conditions
- Passive liveness model
- Active liveness method
- Decision thresholds
- Expected and observed outcomes

## Evaluation Scenarios

- Genuine face verification
- Impostor verification
- Printed photograph presentation
- Screen presentation
- Invalid voice and lip synchronization
- Invalid hand gestures
- Face loss and camera interruption

These scenarios define the evaluation scope.
They do not imply that every scenario was independently
validated across multiple participants.

## Metrics

Face matching:

- False Acceptance Rate (FAR)
- False Rejection Rate (FRR)
- Approximate Equal Error Rate (EER)

Passive liveness:

- Attack Presentation Classification Error Rate (APCER)
- Bona Fide Presentation Classification Error Rate (BPCER)
- Average Classification Error Rate (ACER)

The development implementation calculates ACER using
the maximum attack-specific APCER.

Performance:

- Mean latency
- Median latency
- P95 latency using the nearest-rank method

Matching metrics and final authentication metrics must
be reported separately.

Only explicitly labeled genuine and impostor attempts
should be used for identity verification error rates.

Presentation attacks must be analyzed separately.

Interrupted operations and unavailable evidence must be
reported separately from completed authentication decisions.

## Metrics Implementation

The authentication metrics utility is available at:

evaluation/auth_metrics.py

Run its synthetic unit tests with:

    python evaluation/test_auth_metrics.py

The EER implementation uses the observed distance thresholds
and selects the operating point with the smallest absolute
difference between FAR and FRR.

Synthetic tests validate the calculations, not biometric accuracy.

## Data Protection

Biometric templates, participant recordings, extracted features,
and private evaluation logs must remain outside the repository.

Participant identities and individual biometric records must
not be included in public documentation.

## Limitations

- Limited participant diversity
- Limited independent authentication attempts
- Correlated frame-level observations
- Exploratory threshold calibration
- No established population-level FAR, FRR, or EER
- No established comprehensive replay resistance

The results must be interpreted as preliminary research findings.
