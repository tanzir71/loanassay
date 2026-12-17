"""Explicitly opt-in fictional training data, kept separate from imported cases."""

from .cases import Application, Party, create_case, save
from .policy import PRODUCTS
from .store import now, require

SAMPLES = [
    (
        "Nizam & Brothers Feed Mills",
        45,
        34,
        "SMA",
        58,
        "Under review",
        "Balance break · 15→18 Nov",
    ),
    ("Rahman Agro Processing", 120, 92, "UC", 86, "With checker", ""),
    (
        "Sylhet Tea Traders",
        30,
        68,
        "UC",
        74,
        "Awaiting docs",
        "Licence call-back pending",
    ),
    ("Meghna Packaging", 75, 41, "SS", 44, "Under review", "Font subset split · p.3"),
    ("Karim Textiles", 15, 88, "UC", 91, "Approved", ""),
    ("Bogura Cold Storage", 240, 61, "BL", 22, "Rejected", "BL under PG role"),
    (
        "Chattogram Steel Works",
        90,
        57,
        "UC",
        69,
        "Under review",
        "Turnover 2.1× statements",
    ),
    ("Dhaka Pharma Distributors", 50, 95, "UC", 88, "Approved", ""),
    (
        "Jessore Jute Crafts",
        22,
        70,
        "SMA",
        61,
        "Awaiting docs",
        "Statement > 30 days old",
    ),
    (
        "Khulna Shrimp Exports",
        110,
        29,
        "DF",
        30,
        "Flagged",
        "Page rewritten after issue",
    ),
    ("Rangpur Rice Mills", 60, 84, "UC", 82, "With checker", ""),
    ("Comilla Furniture House", 18, 66, "UC", 71, "Under review", "Round deposits 34%"),
    ("Narayanganj Knit Fabrics", 85, 90, "UC", 90, "Approved", ""),
    (
        "Gazipur Poultry Farm",
        12,
        48,
        "SMA",
        55,
        "Awaiting docs",
        "Account opened 9 days ago",
    ),
]


def example_parties(name, code, first):
    facilities = [
        dict(
            kind=kind,
            lender=lender,
            limit=limit,
            outstanding=amount,
            overdue=due,
            code="SMA" if due else "UC",
            history=["UC"] * (24 - months) + ["SMA"] * months,
        )
        for kind, lender, limit, amount, due, months in [
            ("Long-term · installment", "Teesta Bank", 120, 96.2, 0, 0),
            ("Long-term · installment", "Karnaphuli", 60, 25.2, 0, 0),
            ("Short-term · CC", "Dhaleshwari", 78, 74.5, 6.8, 5),
            ("Short-term · OD", "Rupsha", 32, 30.3, 0, 1),
            ("Non-funded · LC", "Teesta Bank", 30, 14.9, 0, 0),
            ("Guarantee · PG", "Surma Trust", 25, 22.3, 0, 4),
        ]
    ]
    return [
        Party(
            type="Applicant",
            name=name,
            date=now() - 9 * 86400,
            code=code,
            facilities=facilities if first else [],
            npi=1,
            requests=3,
            forced=first,
            emi=9.6,
            days=47,
            terminated=1,
            vintages=[290, 260, 241],
        ).model_dump(),
        *(
            [
                Party(type=t, name=n, date=now() - d * 86400, code=s).model_dump()
                for t, n, d, s in [
                    ("Proprietor", "Individual · ••7781", 9, "UC"),
                    ("Guarantor 1", "Individual · ••2290", 9, "SMA"),
                    ("Sister concern", "Nizam Hatchery", 49, "UC"),
                ]
            ]
            if first
            else []
        ),
    ]


def load_samples(db, me):
    require(
        not db.execute("SELECT 1 FROM cases WHERE ref='LN-26-0381'").fetchone(),
        "Sample cases already loaded",
        409,
    )
    for i in reversed(range(len(SAMPLES))):
        name, lakh, auth, code, cib, stage, signal = SAMPLES[i]
        app = Application(
            name=name,
            branch="0112",
            product=PRODUCTS[[0, 1, 3, 0, 2, 1, 0][i % 7]],
            amount=lakh * 100000,
            tin="447109382211" if not i else "",
            nid="0000007781" if not i else "",
            cif=str(516789 + i),
            secured=True,
        )
        ref = f"LN-26-{381 - i * 3:04d}"
        c = create_case(db, me, app, "Sample", ref)
        c.update(
            stage=stage,
            created=now() - (i % 6 + 1) * 86400,
            sampleScores=[auth, cib, 63 if not i else min(99, cib + 6)],
            parties=example_parties(name, code, i == 0),
            financial=dict(
                turnover=58e6 if i in (0, 6) else 18e6,
                tax=12e6,
                net=1180000,
                debt=1000000,
                collateral=6.48e6,
                sector=55,
                icrrs=4 if not i else 0,
                management=86,
            ),
            flows=[
                dict(
                    month=f"2026-{m:02d}",
                    credit=1800000 + m * 70000,
                    debit=1540000 + m * 85000,
                    balance=600000 + m * 20000,
                )
                for m in range(1, 13)
            ],
        )
        if not i:
            c["policy"]["checklist"] = [
                {**r, "condition": "Always"} if j < 9 else r
                for j, r in enumerate(c["policy"]["checklist"])
            ]
        if stage == "With checker":
            c["recommendation"] = dict(
                by=me["id"], reason="Sample review", state="Approve", at=now()
            )
        for j, k in enumerate(
            [
                "Bank statement",
                "Bank statement",
                "Trade licence",
                "e-TIN",
                "NID",
                "Audited financials",
                "Land papers",
                "Other",
                "CIB report",
            ]
        ):
            if stage == "Awaiting docs" and j > 4:
                break
            signals = []
            if signal and j == 0:
                signals.append(
                    [
                        "content.balance_break" if not i else "manual.signal",
                        "Critical",
                        signal,
                    ]
                )
            if not i and j == 0:
                signals.append(
                    ["structure.font_split", "High", "Font subset changes on page 3"]
                )
            if not i and j == 2:
                signals.append(
                    [
                        "issuer.unconfirmed",
                        "Medium",
                        "Trade licence not found in register",
                    ]
                )
            c["documents"].append(
                dict(
                    id=f"sample-{j}",
                    sha=f"sample-{j}",
                    kind=k,
                    version=1,
                    file=[
                        "DBBL · Jul–Dec",
                        "Core banking · Jul–Dec",
                        "Trade licence 2026",
                        "TIN certificate",
                        "NID · proprietor",
                        "Audited accounts FY25",
                        "Khatian",
                        "Stock report · Nov",
                        "CIB report · December",
                    ][j],
                    fields={},
                    signals=signals,
                    score=auth if j == 0 else [0, 97, 66, 91, 94, 71, 88, 82, 76][j],
                    pages=1,
                    date=c["created"],
                    verified="Pending",
                    reader="Sample",
                    text="Synthetic training example",
                    source="Bank pull" if j == 1 else "Applicant",
                )
            )
        c["history"] = [
            dict(
                by=me["id"],
                at=c["created"] + (6 + i) * 60,
                operation="attach",
                reason="Sample intake",
                state="",
            )
        ]
        if stage in ("Approved", "Rejected", "With checker"):
            c["history"].append(
                dict(
                    by=me["id"],
                    at=c["created"] + 2400,
                    operation="recommend",
                    reason="Sample review",
                    state="Reject" if stage == "Rejected" else "Approve",
                )
            )
        if stage in ("Approved", "Rejected"):
            c["history"].append(
                dict(
                    by="Training checker",
                    at=c["created"] + 3600,
                    operation="decision",
                    reason="Synthetic example",
                    state=stage,
                )
            )
        save(db, c, me["id"], "Sample file reviewed · " + stage)
    return "LN-26-0381"


INTAKE = [
    (
        f"Sample invoice {n}.pdf",
        [
            "SAMPLE INVOICE",
            f"Invoice no: INV-{n:03d}",
            "Supplier: Sample Paper Works",
            "Date: 2025-02-15",
            f"BIN: 12345678{n}",
            "Item 1    8200",
            "Item 2    4200",
            "Total: " + ("12900" if n == 1 else "12400"),
        ],
    )
    for n in range(1, 4)
] + [
    (
        "Sample contract.pdf",
        [
            "SAMPLE CONTRACT",
            "Parties: Demo Bank and Sample Paper Works",
            "Start date: 2025-01-01",
            "Renewal: Annual",
            "Notice period: 30 days",
            "Termination: Written notice",
        ],
    )
]


def sample_pdf(lines):
    """Small ASCII text layer for fictional documents, no PDF writer dependency."""
    content = (
        "BT /F 18 Tf 54 755 Td "
        + " 0 -42 Td ".join("(" + line + ") Tj" for line in lines)
        + " ET"
    )
    objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        f"<< /Length {len(content)} >>\nstream\n{content}\nendstream",
    ]
    pdf = "%PDF-1.4\n"
    entries = ""
    for n, obj in enumerate(objects, 1):
        entries += f"{len(pdf):010} 00000 n \n"
        pdf += f"{n} 0 obj\n{obj}\nendobj\n"
    return (
        pdf
        + f"xref\n0 6\n0000000000 65535 f \n{entries}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{len(pdf)}\n%%EOF\n"
    ).encode()


TRAINING = [
    "SAMPLE POLICY - Staff practice only",
    "1.1 Record a reason for every correction.",
    "1.2 A different checker must sign the reviewed file.",
    "2.1 Keep originals on the bank server.",
]
QUESTION = dict(
    clause="1.2",
    question="Who signs after a maker changes a value?",
    options=["The same maker", "A different checker", "The applicant", "Any visitor"],
    correct=1,
    quote="A different checker",
    bn=dict(
        question="মেকার তথ্য পরিবর্তন করলে কে স্বাক্ষর করবেন?",
        options=["একই মেকার", "অন্য একজন চেকার", "আবেদনকারী", "যেকোনো দর্শনার্থী"],
    ),
)

GUIDE = dict(
    id="sample",
    name="Sample · Demo Bank",
    tone="Use plain words. Name the service and explain the next step.",
    banned={
        "hassle-free": "simple",
        "revolutionary": "",
        "instant approval": "a decision after review",
    },
    required=["Demo Bank"],
    claims=[r"\brisk[- ]free\b"],
    reading=55,
    limits=dict(post=280, email=1500, page=4500, release=3000),
)
COPY = dict(
    guide="sample",
    brief=dict(
        format="post",
        audience="Small business owners",
        points="Invite owners to review the list of documents.",
        sources="Sample product sheet, section 1",
    ),
    text="demo bank offers the fastest hassle-free loans. Get guaranteed approval in 2 days.",
)
