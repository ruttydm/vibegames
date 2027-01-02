"""Steps between points, as in Google's polylines."""


def encode(points):
    """Encode integer (x, y) coordinates as a polyline string."""
    out, x, y = '', 0, 0
    for px, py in points:
        for step in (px - x, py - y):
            step = ~(step << 1) if step < 0 else step << 1
            while step >= 0x20:
                out += chr((0x20 | (step & 0x1f)) + 63)
                step >>= 5
            out += chr(step + 63)
        x, y = px, py
    return out
