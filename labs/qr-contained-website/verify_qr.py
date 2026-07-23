from __future__ import annotations

import csv
import hashlib
import importlib.metadata
import json
import platform
import sys
from pathlib import Path

import cv2
import numpy as np
import zxingcpp


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "outputs"
LEVELS = ("L", "M", "Q", "H")


def decode_opencv(image: np.ndarray) -> str:
    value, _points, _straight = cv2.QRCodeDetector().detectAndDecode(image)
    return value


def decode_zxing(image: np.ndarray) -> str:
    values = zxingcpp.read_barcodes(image, formats=zxingcpp.BarcodeFormat.QRCode)
    return values[0].text if values else ""


def result_row(
    decoder: str,
    level: str,
    test: str,
    parameter: str,
    decoded: str,
    expected: str,
) -> dict[str, object]:
    return {
        "decoder": decoder,
        "level": level,
        "test": test,
        "parameter": parameter,
        "decoded": bool(decoded),
        "exact_match": decoded == expected,
        "decoded_bytes": len(decoded.encode("utf-8")),
    }


def main() -> None:
    expected = (OUTPUT / "payload.txt").read_text(encoding="utf-8")
    manifest = json.loads((OUTPUT / "manifest.json").read_text(encoding="utf-8"))
    if hashlib.sha256(expected.encode("utf-8")).hexdigest() != manifest["payload_sha256"]:
        raise SystemExit("payload hash does not match the build manifest")

    rows: list[dict[str, object]] = []
    exact_decodes: dict[tuple[str, str], str] = {}

    for level in LEVELS:
        image = cv2.imread(str(OUTPUT / f"website-qr-{level}.png"), cv2.IMREAD_GRAYSCALE)
        if image is None:
            raise SystemExit(f"missing QR image for level {level}")

        for decoder_name, decoder in (
            ("OpenCV", decode_opencv),
            ("ZXing", decode_zxing),
        ):
            baseline = decoder(image)
            rows.append(
                result_row(
                    decoder_name,
                    level,
                    "baseline",
                    "10px_per_module",
                    baseline,
                    expected,
                )
            )
            if baseline == expected:
                exact_decodes[(decoder_name, level)] = baseline

        modules = next(
            item["rendered_modules_with_border"]
            for item in manifest["outputs"]
            if item["level"] == level
        )
        for pixels_per_module in (1, 2, 3, 4, 6, 8):
            size = int(modules) * pixels_per_module
            resized = cv2.resize(image, (size, size), interpolation=cv2.INTER_AREA)
            for decoder_name, decoder in (
                ("OpenCV", decode_opencv),
                ("ZXing", decode_zxing),
            ):
                decoded = decoder(resized)
                rows.append(
                    result_row(
                        decoder_name,
                        level,
                        "resolution",
                        f"{pixels_per_module}px_per_module",
                        decoded,
                        expected,
                    )
                )

        for side_ratio in (0.05, 0.10, 0.15, 0.20, 0.25):
            damaged = image.copy()
            side = max(1, round(image.shape[0] * side_ratio))
            start = (image.shape[0] - side) // 2
            damaged[start : start + side, start : start + side] = 255
            for decoder_name, decoder in (
                ("OpenCV", decode_opencv),
                ("ZXing", decode_zxing),
            ):
                decoded = decoder(damaged)
                rows.append(
                    result_row(
                        decoder_name,
                        level,
                        "center_occlusion",
                        f"{side_ratio:.0%}_side_{side_ratio * side_ratio:.2%}_area",
                        decoded,
                        expected,
                    )
                )
            if level == "M" and side_ratio == 0.20:
                cv2.imwrite(str(OUTPUT / "website-qr-M-center-occlusion.png"), damaged)

    if not exact_decodes:
        raise SystemExit("no baseline QR image decoded to the exact payload")

    consensus_levels = [
        level
        for level in LEVELS
        if ("OpenCV", level) in exact_decodes and ("ZXing", level) in exact_decodes
    ]
    if not consensus_levels:
        raise SystemExit("OpenCV and ZXing did not agree on any baseline QR payload")
    preferred_level = "M" if "M" in consensus_levels else consensus_levels[0]
    decoded_payload = exact_decodes[("ZXing", preferred_level)]
    (OUTPUT / "decoded-payload.txt").write_text(decoded_payload, encoding="utf-8")

    csv_path = OUTPUT / "benchmark.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)

    summary = {
        "format": "qr-contained-website-verification/v1",
        "python": platform.python_version(),
        "opencv": cv2.__version__,
        "zxing_cpp": importlib.metadata.version("zxing-cpp"),
        "numpy": np.__version__,
        "payload_bytes": len(expected.encode("utf-8")),
        "baseline_exact_levels": {
            decoder: [
                level for level in LEVELS if (decoder, level) in exact_decodes
            ]
            for decoder in ("OpenCV", "ZXing")
        },
        "baseline_consensus_levels": consensus_levels,
        "browser_input_level": preferred_level,
        "tests": len(rows),
        "exact_matches": sum(bool(row["exact_match"]) for row in rows),
        "benchmark": csv_path.name,
    }
    (OUTPUT / "qr-verification.json").write_text(
        json.dumps(summary, indent=2) + "\n", encoding="utf-8"
    )
    json.dump(summary, sys.stdout, indent=2)
    print()


if __name__ == "__main__":
    main()
