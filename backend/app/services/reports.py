"""
PDF report for one assessment (ReportLab).

Contents: workspace header, synthetic-data disclaimer, patient information, assessment
details, predicted category with risk index and model scores (vector chart), measurements
with typical ranges, the explanation (vector diverging bar chart + summary), general
guidance, notes, and model version. Every page footer repeats the not-for-clinical-use notice.

Built-in PDF fonts have no glyphs for some characters (₂, ², −), so all text passes
through `_t()` which substitutes plain equivalents.
"""
from __future__ import annotations

from datetime import datetime
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.graphics.shapes import Drawing, Line, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..models import Assessment
from .serializers import as_utc

INK = colors.HexColor("#15222b")
INK2 = colors.HexColor("#4a5966")
INK3 = colors.HexColor("#74828d")
LINE = colors.HexColor("#e2e7ea")
SUNKEN = colors.HexColor("#f3f5f6")
BRAND = colors.HexColor("#0e5e5a")
RISK_COLORS = {"low": colors.HexColor("#3a7bc8"), "moderate": colors.HexColor("#c98500"), "high": colors.HexColor("#c2413a")}
RISK_SOFT = {"low": colors.HexColor("#e8f0fa"), "moderate": colors.HexColor("#fbf2df"), "high": colors.HexColor("#fbe9e7")}
RISK_LABEL = {"low": "Low risk", "moderate": "Moderate risk", "high": "High risk"}

PAGE_W, PAGE_H = A4
MARGIN = 18 * mm
CONTENT_W = PAGE_W - 2 * MARGIN

TYPICAL = {
    "systolic": (90, 139, "mmHg"), "diastolic": (60, 89, "mmHg"), "heartRate": (60, 100, "bpm"),
    "spo2": (95, 100, "%"), "glucose": (70, 140, "mg/dL"), "sleepHours": (7, 9, "h/night"), "bmi": (18.5, 24.9, "kg/m2"),
}

_SUBS = {"₂": "2", "²": "2", "−": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "→": "->", "≥": ">=", "≤": "<="}


def _t(text) -> str:
    s = "" if text is None else str(text)
    for a, b in _SUBS.items():
        s = s.replace(a, b)
    return s


def _p(text, style) -> Paragraph:
    return Paragraph(escape(_t(text)), style)


S = {
    "org": ParagraphStyle("org", fontName="Helvetica", fontSize=9, textColor=INK3, leading=12),
    "title": ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=18, textColor=INK, leading=22),
    "sub": ParagraphStyle("sub", fontName="Helvetica", fontSize=9.5, textColor=INK2, leading=13),
    "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=11.5, textColor=INK, leading=15, spaceBefore=10, spaceAfter=5),
    "body": ParagraphStyle("body", fontName="Helvetica", fontSize=9.5, textColor=INK, leading=13.5, alignment=TA_LEFT),
    "small": ParagraphStyle("small", fontName="Helvetica", fontSize=8.5, textColor=INK3, leading=11.5),
    "label": ParagraphStyle("label", fontName="Helvetica", fontSize=8.5, textColor=INK3, leading=11),
    "value": ParagraphStyle("value", fontName="Helvetica-Bold", fontSize=9.5, textColor=INK, leading=12.5),
    "disclaimer": ParagraphStyle("disc", fontName="Helvetica", fontSize=8.5, textColor=colors.HexColor("#8a5a00"), leading=12),
    "gtitle": ParagraphStyle("gtitle", fontName="Helvetica-Bold", fontSize=9.5, textColor=INK, leading=12.5),
}


def explanation_sentence(contributions: list[dict]) -> str:
    """Same wording as the frontend's explanationSentence()."""
    ups = [c for c in contributions if c["contribution"] >= 1][:2]
    downs = [c for c in contributions if c["contribution"] <= -1][:2]
    fmt = lambda items: " and ".join(f"{c['label'].lower()} ({c['displayValue']})" for c in items)  # noqa: E731
    parts = []
    if ups:
        parts.append(f"The factors that raised this result most were {fmt(ups)}.")
    if downs:
        text = fmt(downs)
        parts.append(f"{text[0].upper()}{text[1:]} lowered it.")
    return " ".join(parts) or "No single factor moved this result much from the average."


def _kv_table(pairs: list[tuple[str, str]], cols: int = 2) -> Table:
    """Label/value grid, `cols` pairs per row."""
    rows, row = [], []
    for label, value in pairs:
        row += [_p(label, S["label"]), _p(value, S["value"])]
        if len(row) == cols * 2:
            rows.append(row)
            row = []
    if row:
        rows.append(row + [""] * (cols * 2 - len(row)))
    w = CONTENT_W / cols
    t = Table(rows, colWidths=[w * 0.38, w * 0.62] * cols)
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
    ]))
    return t


def _scores_chart(probabilities: dict, category: str) -> Drawing:
    w, row_h = CONTENT_W * 0.48, 16
    d = Drawing(w, row_h * 3 + 4)
    label_w, pct_w = 62, 34
    bar_w = w - label_w - pct_w - 8
    for i, k in enumerate(["low", "moderate", "high"]):
        y = d.height - (i + 1) * row_h
        d.add(String(0, y + 4, k.capitalize(), fontName="Helvetica-Bold" if k == category else "Helvetica", fontSize=8.5, fillColor=INK))
        d.add(Rect(label_w, y + 3, bar_w, 7, fillColor=SUNKEN, strokeColor=None))
        d.add(Rect(label_w, y + 3, max(bar_w * probabilities.get(k, 0), 0.5), 7, fillColor=RISK_COLORS[k], strokeColor=None))
        d.add(String(w, y + 4, f"{round(probabilities.get(k, 0) * 100)}%", fontName="Helvetica", fontSize=8.5, fillColor=INK, textAnchor="end"))
    return d


def _index_bar(value: float, category: str, previous: float | None) -> Drawing:
    w = CONTENT_W * 0.46
    d = Drawing(w, 30)
    d.add(Rect(0, 12, w, 8, fillColor=SUNKEN, strokeColor=LINE, strokeWidth=0.4))
    d.add(Rect(0, 12, w * max(0, min(100, value)) / 100, 8, fillColor=RISK_COLORS[category], strokeColor=None))
    if previous is not None:
        x = w * max(0, min(100, previous)) / 100
        d.add(Line(x, 9, x, 23, strokeColor=INK2, strokeWidth=1.2))
    d.add(String(0, 0, "0", fontName="Helvetica", fontSize=7.5, fillColor=INK3))
    d.add(String(w, 0, "100", fontName="Helvetica", fontSize=7.5, fillColor=INK3, textAnchor="end"))
    return d


def _explanation_chart(contributions: list[dict], top: int = 10) -> Drawing:
    rows = contributions[:top]
    row_h, label_w, val_w = 17, 170, 40
    w = CONTENT_W
    bar_area = w - label_w - val_w - 10
    mid = label_w + bar_area / 2
    max_abs = max((abs(c["contribution"]) for c in contributions), default=1) or 1
    d = Drawing(w, row_h * len(rows) + 6)
    d.add(Line(mid, 0, mid, d.height, strokeColor=colors.HexColor("#cfd6db"), strokeWidth=0.6))
    for i, c in enumerate(rows):
        y = d.height - (i + 1) * row_h
        label = _t(f"{c['label']} ({c['displayValue']})")
        if len(label) > 42:
            label = label[:41] + "..."
        d.add(String(0, y + 5, label, fontName="Helvetica", fontSize=8.3, fillColor=INK))
        v = c["contribution"]
        bw = abs(v) / max_abs * (bar_area / 2)
        x = mid if v >= 0 else mid - bw
        d.add(Rect(x, y + 3, max(bw, 0.6), 9, fillColor=RISK_COLORS["high"] if v > 0 else RISK_COLORS["low"], strokeColor=None))
        d.add(String(w, y + 5, f"{'+' if v > 0 else '-' if v < 0 else ''}{abs(v):.1f}", fontName="Helvetica-Bold", fontSize=8.3, fillColor=INK, textAnchor="end"))
    return d


def _status(key: str, value) -> str:
    if value is None or key not in TYPICAL:
        return ""
    lo, hi, _ = TYPICAL[key]
    return "Below typical" if value < lo else "Above typical" if value > hi else "Within typical"


def _footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 7.5)
    canvas.setFillColor(INK3)
    canvas.drawString(MARGIN, 10 * mm, "Synthetic demo data. Academic prototype, not for clinical use. Model output, not a diagnosis.")
    canvas.drawRightString(PAGE_W - MARGIN, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


def build_assessment_pdf(a: Assessment, previous: Assessment | None, workspace: dict, generated_at: datetime) -> bytes:
    p, v, m = a.patient, a.vitals, a.model_input
    when = as_utc(a.assessed_at).astimezone()
    story = []

    # Header
    header = Table(
        [[
            [_p(workspace["organizationName"], S["org"]), _p("Health risk assessment report", S["title"]),
             _p(f"{p.name}, {p.code}. Assessed {when:%d %b %Y at %H:%M}.", S["sub"])],
            _p("SYNTHETIC DEMO DATA", ParagraphStyle("tag", parent=S["small"], fontName="Helvetica-Bold", textColor=BRAND, alignment=2)),
        ]],
        colWidths=[CONTENT_W * 0.72, CONTENT_W * 0.28],
    )
    header.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                                ("LINEBELOW", (0, 0), (-1, 0), 1.2, BRAND), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
    story += [header, Spacer(1, 8)]

    disclaimer = Table([[_p(
        "Academic prototype. All records are synthetic. The result below is the output of a machine learning model trained on "
        "synthetic data. It is not a diagnosis, not a clinically validated probability, and must not be used for clinical decisions.",
        S["disclaimer"])]], colWidths=[CONTENT_W])
    disclaimer.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#fbf2df")), ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#e9cf96")),
                                    ("LEFTPADDING", (0, 0), (-1, -1), 8), ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                                    ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6)]))
    story += [disclaimer]

    # Patient
    story.append(_p("Patient information", S["h2"]))
    story.append(_kv_table([
        ("Name", p.name), ("Patient ID", p.code),
        ("Age at assessment", f"{m['age']} years"), ("Gender", m["gender"]),
        ("Height", f"{p.height_cm:g} cm"), ("Medications", f"{m['medication_count']}" + (f": {', '.join(p.medications)}" if p.medications else "")),
        ("Conditions", ", ".join(p.conditions) or "None recorded"), ("Smoking / alcohol", f"{m['smoking_status']} / {m['alcohol_use']}"),
        ("Lives alone", "Yes" if m["lives_alone"] else "No"), ("Uses a mobility aid", "Yes" if m["uses_mobility_aid"] else "No"),
    ]))

    # Result
    cat = a.category
    change = "First assessment for this patient."
    if previous:
        diff = a.risk_index - previous.risk_index
        change = (f"Previous assessment on {as_utc(previous.assessed_at).astimezone():%d %b %Y}: {RISK_LABEL[previous.category].lower()}, "
                  f"index {previous.risk_index:.0f} ({'+' if diff >= 0 else '-'}{abs(diff):.0f}).")
    result_left = [
        _p("Predicted risk category", S["label"]),
        Paragraph(f'<font color="#{RISK_COLORS[cat].hexval()[2:]}">{RISK_LABEL[cat]}</font>',
                  ParagraphStyle("cat", parent=S["title"], fontSize=20, leading=24)),
        Spacer(1, 4),
        _p(f"Risk index {a.risk_index:.0f} / 100", S["value"]),
        _index_bar(a.risk_index, cat, previous.risk_index if previous else None),
        _p(change, S["small"]),
    ]
    result_right = [
        _p("Model scores", S["label"]), Spacer(1, 3), _scores_chart(a.probabilities, cat), Spacer(1, 4),
        _p("Category = highest score. Risk index = 50 x Moderate + 100 x High. Scores are model outputs, not clinical probabilities.", S["small"]),
    ]
    result = Table([[result_left, result_right]], colWidths=[CONTENT_W * 0.5, CONTENT_W * 0.5])
    result.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("BACKGROUND", (0, 0), (0, 0), RISK_SOFT[cat]),
                                ("BOX", (0, 0), (-1, -1), 0.5, LINE), ("LINEAFTER", (0, 0), (0, 0), 0.5, LINE),
                                ("LEFTPADDING", (0, 0), (-1, -1), 9), ("RIGHTPADDING", (0, 0), (-1, -1), 9),
                                ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8)]))
    story += [_p("Assessment result", S["h2"]), result, Spacer(1, 4),
              _p(f"Assessed {when:%d %b %Y at %H:%M}. Model version {a.model_version}. Prepared by {workspace['preparedBy'] or 'not specified'}. "
                 f"Report generated {generated_at.astimezone():%d %b %Y at %H:%M}.", S["small"])]

    # Measurements
    def fmt(x, unit=""):
        return "Not recorded" if x is None else f"{x:g} {unit}".strip() if isinstance(x, (int, float)) else str(x)

    rows = [["Reading", "Value", "Typical adult range", "Context"]]
    readings = [
        ("Blood pressure", f"{v['systolic']}/{v['diastolic']} mmHg" if v.get("systolic") is not None else "Not recorded", "90-139 / 60-89 mmHg",
         _status("systolic", v.get("systolic")) if _status("systolic", v.get("systolic")) != "Within typical" else _status("diastolic", v.get("diastolic"))),
        ("Heart rate", fmt(v.get("heartRate"), "bpm"), "60-100 bpm", _status("heartRate", v.get("heartRate"))),
        ("Oxygen saturation (SpO2)", fmt(v.get("spo2"), "%"), "95-100 %", _status("spo2", v.get("spo2"))),
        ("Blood glucose", fmt(v.get("glucose"), "mg/dL"), "70-140 mg/dL", _status("glucose", v.get("glucose"))),
        ("Weight / BMI", f"{fmt(v.get('weightKg'), 'kg')}, BMI {fmt(v.get('bmi'))}", "BMI 18.5-24.9", _status("bmi", v.get("bmi"))),
        ("Sleep", fmt(v.get("sleepHours"), "h/night"), "7-9 h/night", _status("sleepHours", v.get("sleepHours"))),
        ("Falls, past 12 months", fmt(v.get("falls12m")), "", ""),
        ("Activity level", v.get("activity") or "Not recorded", "", ""),
    ]
    rows += [[_p(r[0], S["body"]), _p(r[1], S["value"]), _p(r[2], S["small"]), _p(r[3], S["small"])] for r in readings]
    mt = Table(rows, colWidths=[CONTENT_W * 0.3, CONTENT_W * 0.25, CONTENT_W * 0.25, CONTENT_W * 0.2], repeatRows=1)
    mt.setStyle(TableStyle([("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"), ("FONTSIZE", (0, 0), (-1, 0), 8.5), ("TEXTCOLOR", (0, 0), (-1, 0), INK3),
                            ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE), ("LEFTPADDING", (0, 0), (-1, -1), 0),
                            ("TOPPADDING", (0, 0), (-1, -1), 3.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5), ("VALIGN", (0, 0), (-1, -1), "MIDDLE")]))
    story += [_p("Measurements used", S["h2"]), mt,
              _p("Typical ranges are general adult references for context only, not diagnostic thresholds. Blank readings were imputed by the model.", S["small"])]

    # Explanation
    exp = a.explanation
    if exp:
        block = [
            _p("Why this result (model explanation)", S["h2"]),
            _p(explanation_sentence(exp["contributions"]), S["body"]), Spacer(1, 4),
            _p(f"Average synthetic patient {exp['baseValue']:.1f} + this patient's factors "
               f"{'+' if exp['outputValue'] >= exp['baseValue'] else '-'}{abs(exp['outputValue'] - exp['baseValue']):.1f} = risk index {exp['outputValue']:.1f}. "
               "Top 10 factors, in risk-index points: red raises the index, blue lowers it.", S["small"]),
            Spacer(1, 6), _explanation_chart(exp["contributions"]), Spacer(1, 4),
            _p("Computed with SHAP (permutation method). It describes how the model reached its result, not the causal effect of changing a factor.", S["small"]),
        ]
        story.append(KeepTogether(block))

    # Guidance
    story.append(_p("General preventive guidance", S["h2"]))
    for g in a.guidance:
        item = [_p(g["title"], S["gtitle"]), _p(g["detail"], S["body"])]
        if g["id"] != "professional-review":
            item.append(_p(f"Because: {g['trigger']}", S["small"]))
        story.append(KeepTogether(item + [Spacer(1, 5)]))

    if a.notes:
        story += [_p("Notes", S["h2"]), _p(a.notes, S["body"])]

    buf = BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=MARGIN, rightMargin=MARGIN, topMargin=16 * mm, bottomMargin=18 * mm,
                            title=_t(f"Health risk assessment - {p.name} - {when:%Y-%m-%d}"), author=_t(workspace["organizationName"]),
                            subject="Synthetic demo data. Not for clinical use.")
    doc.build(story, onFirstPage=_footer, onLaterPages=_footer)
    return buf.getvalue()


def report_filename(a: Assessment) -> str:
    return f"{a.patient.code}_assessment_{as_utc(a.assessed_at).astimezone():%Y-%m-%d}.pdf"
