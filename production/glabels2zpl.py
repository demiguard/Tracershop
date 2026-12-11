#!/usr/bin/env python3
"""
Convert a simple text-only gLabels template + CSV merge data into ZPL.
 
Usage:
    python3 glabels2zpl.py test_zlabels.glabels ydrelabel.txt > label.zpl
    lp -d krogsgaard -o raw label.zpl
 
One ^XA...^XZ label is emitted per CSV row. Merge fields are numbered from 1
(first CSV column = field 1), matching the template.
"""
import csv
import gzip
import re
import sys
import xml.etree.ElementTree as ET
 
DPI = 300          # Zebra TLP 3844-Z
BOLD_HACK = True   # ZPL font 0 has no bold: print bold text twice, 1 dot apart
Y_NUDGE = 0        # dots; adjust if everything prints slightly too high/low
X_NUDGE = 0        # dots; adjust if everything prints slightly left/right
 
NS = "{http://glabels.org/xmlns/3.0/}"
UNIT = {"in": 1.0, "mm": 1 / 25.4, "cm": 1 / 2.54, "pt": 1 / 72, "pc": 1 / 6}
 
 
def inches(s):
    m = re.fullmatch(r"\s*(-?[\d.]+)\s*([a-z]*)\s*", s)
    return float(m.group(1)) * UNIT[m.group(2) or "in"]
 
 
def dots(inch):
    return round(inch * DPI)
 
 
def zpl_escape(text):
    """Escape for ^FH\\ : non-ASCII becomes \\XX hex in code page 850 (printer default)."""
    out = []
    for ch in text:
        if ch.isascii() and ch.isprintable() and ch not in "^~\\":
            out.append(ch)
        else:
            for b in ch.encode("cp850", errors="replace"):
                out.append("\\%02X" % b)
    return "".join(out)
 
 
def load(path):
    raw = open(path, "rb").read()
    if raw[:2] == b"\x1f\x8b":  # .glabels is normally gzipped XML
        raw = gzip.decompress(raw)
    return ET.fromstring(raw)
 
 
def span_text(span, row):
    parts = [span.text or ""]
    for child in span:
        if child.tag == NS + "Field":
            parts.append(row.get(child.get("name"), ""))
        parts.append(child.tail or "")
    return " ".join("".join(parts).split())
 
 
def build_label(root, row):
    tpl = root.find(NS + "Template")
    w = dots(inches(tpl.get("width")))
    h = dots(inches(tpl.get("height")))
    z = ["^XA", f"^PW{w}", f"^LL{h}", "^LH0,0", "^CI0"]
 
    for obj in root.find(NS + "Objects").findall(NS + "Object-text"):
        x = dots(inches(obj.get("x"))) + X_NUDGE
        y = dots(inches(obj.get("y"))) + Y_NUDGE
        for span in obj.findall(NS + "Span"):
            text = span_text(span, row)
            if not text:
                continue
            fh = round(float(span.get("font_size")) / 72 * DPI)
            bold = span.get("font_weight", "").lower() == "bold"
            for dx in (0, 1) if (bold and BOLD_HACK) else (0,):
                z.append(f"^FO{x + dx},{y}^A0N,{fh}^FH\\^FD{zpl_escape(text)}^FS")
 
    z += ["^PQ1", "^XZ"]
    return "\n".join(z)
 
 
def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    root = load(sys.argv[1])
    with open(sys.argv[2], newline="", encoding="utf-8-sig") as f:
        for rec in csv.reader(f):
            if not rec:
                continue
            row = {str(i + 1): v.strip() for i, v in enumerate(rec)}
            print(build_label(root, row))
 
 
if __name__ == "__main__":
    main()
