"""Generate synthetic CNN preprocessing reference cases."""

import json
import os
import runpy
from pathlib import Path

import cv2
import numpy as np
import onnxruntime as ort


ROOT = Path(__file__).resolve().parents[1]

REFERENCE = (
    Path(os.environ["LOCALAPPDATA"])
    / "face-auth-references"
    / "minifasnet-v1"
)

MODEL = (
    ROOT
    / "client/public/models/minifasnet-v2-se.onnx"
)

OUTPUT = ROOT / "client/public/cnn-parity-reference.json"

reference = runpy.run_path(
    str(REFERENCE / "src/inference/preprocess.py")
)

crop = reference["crop"]
preprocess = reference["preprocess"]

SIZE = 128
WIDTH = 640
HEIGHT = 480

session = ort.InferenceSession(
    str(MODEL),
    providers=["CPUExecutionProvider"],
)

input_name = session.get_inputs()[0].name

y, x = np.indices((HEIGHT, WIDTH))

constant = np.empty(
    (HEIGHT, WIDTH, 3),
    dtype=np.uint8,
)

constant[:] = [32, 128, 224]

gradient = np.stack(
    [
        x % 256,
        y % 256,
        (x + y) % 256,
    ],
    axis=-1,
).astype(np.uint8)

pattern = ((x // 8 + y // 8) % 2) * 255

checker = np.stack(
    [
        pattern,
        255 - pattern,
        pattern,
    ],
    axis=-1,
).astype(np.uint8)

cases = [
    ("T01", "constant", constant, (200, 120, 200, 240)),
    ("T02", "gradient", gradient, (200, 120, 200, 240)),
    ("T03", "checker", checker, (200, 120, 200, 240)),
    ("T04", "gradient", gradient, (5, 20, 200, 240)),
    ("T05", "gradient", gradient, (250, 180, 64, 70)),
    ("T06", "checker", checker, (130, 40, 380, 400)),
]

results = []

for case_id, pattern_name, image, bbox in cases:
    bx, by, bw, bh = bbox

    cropped = crop(
        image,
        (bx, by, bx + bw, by + bh),
        1.5,
    )

    tensor = preprocess(cropped, SIZE)

    assert tensor.shape == (3, SIZE, SIZE)
    assert np.isfinite(tensor).all()
    assert tensor.min() >= 0
    assert tensor.max() <= 1

    logits = session.run(
        None,
        {input_name: tensor[None, ...]},
    )[0][0]

    assert logits.shape == (2,)
    assert np.isfinite(logits).all()

    difference = float(logits[0]) - float(logits[1])
    score = 1.0 / (1.0 + np.exp(-difference))

    result = {
        "id": case_id,
        "pattern": pattern_name,
        "width": WIDTH,
        "height": HEIGHT,
        "bbox": {
            "x": bx,
            "y": by,
            "width": bw,
            "height": bh,
        },
        "expectedTensor": tensor.flatten().tolist(),
        "expectedLogits": logits.tolist(),
        "expectedScore": float(score),
    }

    results.append(result)

    print(
        f"{case_id}: {pattern_name}, "
        f"crop={cropped.shape}, "
        f"logits={logits.tolist()}, "
        f"score={score:.8f}"
    )

OUTPUT.write_text(
    json.dumps({"cases": results}, allow_nan=False),
    encoding="utf-8",
)

print("OpenCV:", cv2.__version__)
print("ONNX Runtime:", ort.__version__)
print("Cases:", len(results))
print("Output:", OUTPUT)
print("Bytes:", OUTPUT.stat().st_size)
print("Reference generation: PASS")
