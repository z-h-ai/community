"""Decode the QR code in an image file.

Usage: python3 qr-decode.py <image> [scale ...]

Prints the decoded text and exits 0. Subsequent numeric arguments re-run the
decode on a resized copy (0.5 = half size), simulating a phone further away;
the first scale that fails to decode ends the run with exit code 2. Requires
opencv-python (cv2); import failure exits 4 so callers can skip the check.
"""

import sys

try:
    import cv2
except ImportError:
    print("cv2 not installed", file=sys.stderr)
    sys.exit(4)


def decode(image):
    data, _, _ = cv2.QRCodeDetector().detectAndDecode(image)
    return data


def main():
    if len(sys.argv) < 2:
        print("usage: qr-decode.py <image> [scale ...]", file=sys.stderr)
        return 1
    image = cv2.imread(sys.argv[1])
    if image is None:
        print(f"cannot read image: {sys.argv[1]}", file=sys.stderr)
        return 3
    scales = [float(s) for s in sys.argv[2:]] or [1.0]
    for scale in scales:
        frame = image
        if scale != 1.0:
            frame = cv2.resize(
                image, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA
            )
        data = decode(frame)
        print(data or f"(decode failed at scale {scale})")
        if not data:
            return 2
    return 0


sys.exit(main())
