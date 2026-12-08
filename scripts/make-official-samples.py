"""Build the demo samples on the real Indiana PO-0100 (Rev. 07/2026) form.

Every person, place, case, and address below is made up. Each sample is the
official Word form filled the way a person would type into it, converted to
PDF with LibreOffice. The scan sample is the same PDF rasterized to grayscale
page images, so the app must read it with OCR.

Usage: python3 scripts/make-official-samples.py [output_dir]
Needs python-docx, Pillow, numpy, LibreOffice (soffice), pdftoppm, and pikepdf or pypdf
(to strip Author and creator from the PDFs).
"""

import os
import random
import re
import shutil
import subprocess
import sys
import tempfile

import docx
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
BLANK = os.path.join(HERE, "official", "po0100-blank.docx")
OUT = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(HERE, "..", "e2e", "fixtures", "samples")
NOTICE = "FICTIONAL SAMPLE FOR PRACTICE. Not a real case. Every name, place, and number is made up."

# Paragraph index of each line on the official form (see po0100 label map).
GROUND = {"domestic": 19, "sex-offense": 20, "stalking": 21, "harassment": 22}
REL = {"spouse": 27, "former-spouse": 28, "resided-intimate": 29, "child-in-common": 30, "dating": 31}
NOT_FAMILY = {"stalking": 49, "sex-offense": 50, "harassment": 51}
ACT = {
    "attempted-harm": 81, "threatened-harm": 82, "caused-harm": 83, "fear-of-harm": 84,
    "stalking": 87, "sex-offense": 88, "repeated-harassment": 93,
}
VENUE = {"respondent": 70, "act": 71, "petitioner": 73}
RELIEF = {"no-violence-me": 127, "no-contact": 138, "stay-away-me": 141, "no-firearms": 231}
INCIDENT = [
    {"date": 98, "place": 99, "what": 101, "what_inline": True, "people": 103, "people_inline": True},
    {"date": 105, "place": 106, "what": 108, "what_inline": False, "people": 111, "people_inline": False},
    {"date": 114, "place": 115, "what": 116, "what_inline": True, "people": 119, "people_inline": False},
]

PERSONAS = {
    "dana": {
        "county": "Marion", "court": "MARION SUPERIOR COURT",
        "petitioner": "Dana Morales", "respondent": "Alex Quinn", "age": "34",
        "grounds": ["stalking"], "rel": None, "not_family": ["stalking"], "acts": ["stalking"],
        "venue": ["act", "petitioner"], "address": "PO Box 0000, Indianapolis, IN 46200 (fictional)",
        "relief": ["no-contact", "stay-away-me"], "knowledge": "personal",
        "incidents": [
            ("March 3, 2026, about 5:40 p.m.",
             "Bus stop in front of the public library in Indianapolis",
             "He followed me from the library doors to the bus stop and stood close behind me for several minutes. I was frightened and asked him to leave me alone. He did not answer and stayed there until the bus came.",
             "Dana Morales"),
        ],
    },
    "riley": {
        "county": "", "court": None,
        "petitioner": "Riley Santos", "respondent": "Jordan Hale", "age": "36",
        "grounds": ["domestic"], "rel": None, "not_family": [], "acts": ["threatened-harm"],
        "venue": [], "address": "PO Box 0000, Indianapolis, IN 46200 (fictional)",
        "relief": ["no-contact"], "knowledge": "information-belief",
        "incidents": [("many times", "around", "He was abusive and threatened me.", "a neighbor")],
    },
    "casey": {
        "county": "Allen", "court": "ALLEN SUPERIOR COURT",
        "petitioner": "Casey Nguyen", "respondent": "Taylor Brooks", "age": "29",
        "grounds": ["harassment"], "rel": None, "not_family": ["harassment"], "acts": ["repeated-harassment"],
        "venue": ["act", "petitioner"], "address": "PO Box 0000, Fort Wayne, IN 46800 (fictional)",
        "relief": ["no-contact", "no-firearms"], "knowledge": "personal",
        "incidents": [
            ("January 8, 2026, about 9:15 p.m.",
             "Parking lot of the grocery store on Coliseum Boulevard in Fort Wayne",
             "Taylor sent me 47 text messages after I asked them to stop. The messages called me names and said they were outside my work. I felt frightened and did not leave the building until a coworker walked me to my car.",
             "Casey Nguyen, a coworker"),
            ("January 11, 2026, about 7:05 a.m.",
             "Sidewalk outside my apartment building in Fort Wayne",
             "Taylor was waiting by the door when I left for work and followed me for two blocks while filming me on a phone. I went back inside and called a friend to walk with me.",
             "Casey Nguyen"),
        ],
    },
    "morgan": {
        "county": "Monroe", "court": "MONROE CIRCUIT COURT",
        "petitioner": "Morgan Ellis", "respondent": "Sam Patel", "age": "41",
        "grounds": ["domestic"], "rel": "spouse", "not_family": [], "acts": ["caused-harm", "fear-of-harm"],
        "venue": ["act", "petitioner"], "address": "PO Box 0000, Bloomington, IN 47400 (fictional)",
        "relief": ["no-violence-me", "no-contact", "stay-away-me"], "knowledge": "personal",
        "incidents": [
            ("April 2, 2026, about 8:30 p.m.",
             "Kitchen of our apartment on the 400 block of Oak Street in Bloomington",
             "Sam pushed me into the kitchen wall and slapped my face. I was afraid he would hit me again. My sister was in the next room and came in when she heard me yell.",
             "Morgan Ellis, my sister"),
            ("April 18, 2026, about 6:10 p.m.",
             "Parking area behind the apartment on the 400 block of Oak Street in Bloomington",
             "Sam blocked the car door with his body so I could not leave, then grabbed my wrist hard enough that it hurt the next day. I was frightened and went to a friend's house afterward.",
             "Morgan Ellis"),
        ],
    },
}


def fill(persona, dest):
    d = docx.Document(BLANK)
    P = d.paragraphs

    def setp(i, text):
        p = P[i]
        if not p.runs:
            p.add_run(text)
            return
        p.runs[0].text = text
        for r in p.runs[1:]:
            r.text = ""

    def check(i):
        setp(i, re.sub(r"^(\s*)_{3,5}\s*", r"\1X  ", P[i].text, count=1))

    def typed(i, value, keep_label=None):
        """Put what a person typed in plain 11 pt text, after the form's own label if any."""
        p = P[i]
        for r in p.runs:
            r.text = ""
        if keep_label is not None and p.runs:
            p.runs[0].text = keep_label
            run = p.add_run(value)
        elif p.runs:
            p.runs[0].text = value
            run = p.runs[0]
        else:
            run = p.add_run(value)
        run.font.size = docx.shared.Pt(11)
        run.font.bold = False

    def after_label(i, value):
        label = P[i].text.split(":", 1)[0]
        typed(i, value, keep_label=f"{label}: ")

    if persona["court"]:
        setp(0, f"STATE OF INDIANA\t)\t\tIN THE {persona['court']}")
    if persona["county"]:
        setp(2, f"COUNTY OF {persona['county'].upper()}\t)")
    setp(6, f"{persona['petitioner']},\t)")
    setp(9, f"{persona['respondent']},\t)")
    for g in persona["grounds"]:
        check(GROUND[g])
    if persona["rel"]:
        check(REL[persona["rel"]])
    for g in persona["not_family"]:
        check(NOT_FAMILY[g])
    setp(53, f"How old is the Respondent? {persona['age']} years old.")
    setp(58, "None")
    for v in persona["venue"]:
        check(VENUE[v])
    # Keep the form's note after the address blank; only the underscores are replaced.
    blank = next(r for r in P[76].runs if set(r.text) == {"_"})
    blank.text = persona["address"]
    blank.font.size = docx.shared.Pt(11)
    blank.font.bold = False
    blank.add_break()
    for a in persona["acts"]:
        check(ACT[a])
    for slot, (when, place, what, people) in zip(INCIDENT, persona["incidents"]):
        if when:
            after_label(slot["date"], when)
        after_label(slot["place"], place)
        if slot["what_inline"]:
            after_label(slot["what"], what)
        else:
            typed(slot["what"], what)
        if slot["people_inline"]:
            typed(slot["people"], people, keep_label="must include your own name if you were present: ")
        else:
            typed(slot["people"], people)
    for r in persona["relief"]:
        check(RELIEF[r])
    k = persona["knowledge"]
    setp(276, ("X  " if k in ("personal", "both") else "___ ") + P[276].text)
    setp(277, ("X  " if k in ("information-belief", "both") else "___ ") + P[277].text)
    setp(279, "DATE: (practice sample, not signed)\t\t\t___________________________________")
    for section in d.sections:
        header = section.header.paragraphs[0]
        header.text = NOTICE
        for run in header.runs:
            run.font.size = docx.shared.Pt(8)
            run.font.bold = True
    d.core_properties.author = ""
    d.core_properties.last_modified_by = ""
    d.save(dest)


def strip_pdf_identity(path):
    """Blank Author and XMP creator so a rebuild cannot restore names from the template."""
    try:
        import pikepdf
    except ImportError:
        pikepdf = None
    if pikepdf is not None:
        with pikepdf.open(path) as pdf:
            pdf.docinfo["/Author"] = ""
            with pdf.open_metadata() as meta:
                if "dc:creator" in meta:
                    del meta["dc:creator"]
                try:
                    meta["dc:creator"] = []
                except Exception:
                    pass
            pdf.save(path + ".stripped")
        os.replace(path + ".stripped", path)
        return
    try:
        from pypdf import PdfReader, PdfWriter
    except ImportError:
        raise SystemExit(
            "strip_pdf_identity needs pikepdf or pypdf so a rebuild cannot restore names in the PDF"
        )
    reader = PdfReader(path)
    writer = PdfWriter()
    writer.append(reader)
    meta = dict(reader.metadata or {})
    meta["/Author"] = ""
    writer.add_metadata(meta)
    # Drop the XMP stream so dc:creator cannot keep a name the Info dict no longer has.
    root = getattr(writer, "_root_object", None) or getattr(writer, "root_object", None)
    if root is not None and "/Metadata" in root:
        del root["/Metadata"]
    tmp = path + ".stripped"
    with open(tmp, "wb") as fh:
        writer.write(fh)
    os.replace(tmp, path)


def to_pdf(docx_path, out_dir):
    subprocess.run(
        ["soffice", "--headless", "--convert-to", "pdf", "--outdir", out_dir, docx_path],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    pdf = os.path.join(out_dir, os.path.splitext(os.path.basename(docx_path))[0] + ".pdf")
    strip_pdf_identity(pdf)
    return pdf


def scan(pdf_path, dest, work):
    """Grayscale 200 dpi pages with a slight tilt and light paper noise, saved as an image-only PDF."""
    subprocess.run(["pdftoppm", "-r", "200", "-gray", "-png", pdf_path, os.path.join(work, "pg")], check=True)
    rng = random.Random(7)
    pages = []
    for name in sorted(f for f in os.listdir(work) if f.startswith("pg") and f.endswith(".png")):
        img = Image.open(os.path.join(work, name)).convert("L")
        img = img.rotate(rng.uniform(-0.3, 0.3), resample=Image.BICUBIC, fillcolor=255, expand=False)
        noise = Image.effect_noise(img.size, 12).point(lambda v: 255 if v > 110 else 242)
        img = Image.composite(img, noise, img.point(lambda v: 255 if v < 200 else 0))
        pages.append(img)
    pages[0].save(dest, "PDF", save_all=True, append_images=pages[1:], resolution=200, quality=75)
    strip_pdf_identity(dest)


def main():
    os.makedirs(OUT, exist_ok=True)
    work = tempfile.mkdtemp(prefix="po0100-")
    try:
        for name, persona in PERSONAS.items():
            path = os.path.join(work, f"{name}.docx")
            fill(persona, path)
            pdf = to_pdf(path, work)
            shutil.copy(pdf, os.path.join(OUT, f"{name}.pdf"))
            if name == "dana":
                scan_dir = os.path.join(work, "scan")
                os.makedirs(scan_dir)
                scan(pdf, os.path.join(OUT, "dana-scan.pdf"), scan_dir)
            print("wrote", name)
    finally:
        shutil.rmtree(work, ignore_errors=True)


if __name__ == "__main__":
    main()
