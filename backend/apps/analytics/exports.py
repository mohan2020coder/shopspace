import csv
import io
from xml.sax.saxutils import escape

from django.utils import timezone

SUPPORTED_FORMATS = {"csv", "xlsx", "pdf"}
CONTENT_TYPES = {
    "csv": "text/csv; charset=utf-8",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "pdf": "application/pdf",
}
EXTENSIONS = {"csv": "csv", "xlsx": "xlsx", "pdf": "pdf"}


def _label(value: str) -> str:
    return value.replace("_", " ").strip().title()


def _summary_rows(data: dict, scope: str) -> list[list[str]]:
    rows = [
        ["Metric", "Value"],
        ["Scope", _label(scope)],
        ["Range - Days", str(data["range"]["days"])],
        ["Range - Start", data["range"]["start"]],
        ["Range - End", data["range"]["end"]],
    ]
    for key, value in data["summary"].items():
        label = _label(key)
        if isinstance(value, dict):
            for child, child_value in value.items():
                rows.append([f"{label} - {_label(child)}", str(child_value)])
        elif isinstance(value, list):
            if not value:
                rows.append([label, ""])
            for bucket in value:
                currency = bucket.get("currency", "")
                for child, child_value in bucket.items():
                    if child == "currency":
                        continue
                    rows.append(
                        [f"{label} - {currency} - {_label(child)}", str(child_value)]
                    )
        else:
            rows.append([label, "" if value is None else str(value)])
    return rows


def _tables(data: dict, scope: str) -> dict[str, list[list[str]]]:
    tables = {
        "Summary": _summary_rows(data, scope),
        "Sales": [["Date", "Currency", "Orders", "Units", "Revenue"]]
        + [
            [row["date"], row["currency"], str(row["orders"]), str(row["units"]), row["revenue"]]
            for row in data["sales"]
        ],
        "Top Products": [
            ["Product", "SKU", "Seller", "Currency", "Units", "Orders", "Revenue"]
        ]
        + [
            [
                row["name"],
                row["sku"],
                row["seller_name"],
                row["currency"],
                str(row["units"]),
                str(row["order_count"]),
                row["revenue"],
            ]
            for row in data["top_products"]
        ],
        "Order Status": [["Status", "Label", "Count"]]
        + [[row["status"], row["label"], str(row["count"])] for row in data["order_statuses"]],
        "Payment Status": [["Status", "Label", "Count"]]
        + [[row["status"], row["label"], str(row["count"])] for row in data["payment_statuses"]],
    }
    if scope == "admin":
        tables["Top Sellers"] = [
            ["Seller", "Email", "Currency", "Orders", "Units", "Revenue", "Commission", "Earnings"]
        ] + [
            [
                row["store_name"],
                row["email"],
                row["currency"],
                str(row["order_count"]),
                str(row["units"]),
                row["revenue"],
                row["commission_amount"],
                row["seller_earning"],
            ]
            for row in data["top_sellers"]
        ]
    return tables


def build_csv(data: dict, scope: str) -> bytes:
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\n")
    for name, rows in _tables(data, scope).items():
        writer.writerow([name])
        writer.writerows(rows)
        writer.writerow([])
    return output.getvalue().encode("utf-8-sig")


def build_xlsx(data: dict, scope: str) -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Font

    workbook = Workbook()
    workbook.remove(workbook.active)
    for name, rows in _tables(data, scope).items():
        sheet = workbook.create_sheet(title=name[:31])
        for row in rows:
            sheet.append(row)
        for cell in sheet[1]:
            cell.font = Font(bold=True)
        if rows:
            sheet.freeze_panes = "A2"
            sheet.auto_filter.ref = sheet.dimensions
            for column in sheet.columns:
                width = max(
                    (len(str(cell.value or "")) for cell in column), default=8
                )
                sheet.column_dimensions[column[0].column_letter].width = min(
                    max(width + 2, 10), 42
                )
    output = io.BytesIO()
    workbook.save(output)
    return output.getvalue()


def build_pdf(data: dict, scope: str) -> bytes:
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_LEFT
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

    styles = getSampleStyleSheet()
    cell_style = ParagraphStyle(
        "AnalyticsCell",
        parent=styles["BodyText"],
        fontSize=7,
        leading=9,
        alignment=TA_LEFT,
        spaceAfter=0,
    )
    page_size = landscape(A4)
    available_width = page_size[0] - 72

    def _footer(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 7)
        canvas.setFillColor(colors.HexColor("#64748b"))
        canvas.drawString(36, 18, "ShopSphere analytics report")
        canvas.drawRightString(page_size[0] - 36, 18, f"Page {doc.page}")
        canvas.restoreState()

    def _table(rows: list[list[str]]):
        columns = max((len(row) for row in rows), default=1)
        width = available_width / columns
        body = [[str(cell) for cell in rows[0]]] if rows else []
        body.extend(
            [
                [Paragraph(escape(str(cell)), cell_style) for cell in row]
                for row in rows[1:]
            ]
        )
        table = Table(body, colWidths=[width] * columns, repeatRows=1, hAlign="LEFT")
        table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, 0), 7),
                    ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#cbd5e1")),
                    (
                        "ROWBACKGROUNDS",
                        (0, 1),
                        (-1, -1),
                        [colors.white, colors.HexColor("#f8fafc")],
                    ),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("LEFTPADDING", (0, 0), (-1, -1), 4),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                    ("TOPPADDING", (0, 0), (-1, -1), 3),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ]
            )
        )
        return table

    output = io.BytesIO()
    document = SimpleDocTemplate(
        output,
        pagesize=page_size,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36,
        title="ShopSphere Analytics Report",
    )
    story = [
        Paragraph("ShopSphere Analytics Report", styles["Title"]),
        Paragraph(
            f"Scope: {_label(scope)} &nbsp;|&nbsp; Days: {data['range']['days']} "
            f"&nbsp;|&nbsp; {data['range']['start']} to {data['range']['end']} "
            f"&nbsp;|&nbsp; Generated: {timezone.now().strftime('%Y-%m-%d %H:%M UTC')}",
            styles["Normal"],
        ),
        Spacer(1, 12),
    ]
    for name, rows in _tables(data, scope).items():
        story.append(Paragraph(name, styles["Heading2"]))
        story.append(_table(rows))
        story.append(Spacer(1, 10))
    document.build(story, onFirstPage=_footer, onLaterPages=_footer)
    return output.getvalue()


def build_export(report_format: str, data: dict, scope: str) -> tuple[bytes, str, str]:
    report_format = report_format.lower()
    if report_format not in SUPPORTED_FORMATS:
        raise ValueError(f"Unsupported export format: {report_format}")
    if report_format == "csv":
        return build_csv(data, scope), CONTENT_TYPES["csv"], EXTENSIONS["csv"]
    if report_format == "xlsx":
        return build_xlsx(data, scope), CONTENT_TYPES["xlsx"], EXTENSIONS["xlsx"]
    return build_pdf(data, scope), CONTENT_TYPES["pdf"], EXTENSIONS["pdf"]
