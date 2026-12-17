"""Editable illustrative policies. All results are review signals, never loan decisions."""

from .store import get, now

TYPES = [
    "NID",
    "Trade licence",
    "e-TIN",
    "Bank statement",
    "Audited financials",
    "CIB report",
    "Rent agreement",
    "Land papers",
    "RJSC documents",
    "Partnership deed",
    "BIN / VAT",
    "Other",
]
CODES = ["UC", "SMA", "SS", "DF", "BL", "BLW"]
PRODUCTS = [
    "CMSME · Working capital",
    "CMSME · Term loan",
    "Women entrepreneur",
    "Refinance scheme · 4% fund",
    "Agri SME",
    "Corporate · Group",
]
WEIGHTS = {
    "Liability status": 37,
    "Credit performance": 38,
    "Requested facilities": 7,
    "Performance under PG role": 6,
    "Terminated facilities": 8,
    "Loan and security mix": 4,
}
DEFAULT_RULES = {
    "weights": WEIGHTS,
    "threshold": 40,
    "maxAge": 30,
    "version": 1,
    "reject": ["DF", "BL", "BLW"],
    "refer": ["SS"],
    "bands": [40, 60, 80],
    "parameters": [
        ["Worst classification", 0, 1, 8, 4],
        ["Highest NPI", 0, 3, 6, 3],
        ["Overdue contracts %", 25, 50, 5, 3],
        ["Overdue long-term %", 5, 10, 6, 3],
        ["Overdue short-term %", 2, 5, 6, 3],
        ["Rescheduled", 0, 0, 4, 0],
        ["NPI in six months", 0, 0, 3, 0],
    ],
}


def products(db):
    return get(
        db,
        "products",
        {
            name: dict(
                name=name,
                tenor=12,
                minimum=0,
                maximum=10**10,
                cover=1.5,
                checklist=[
                    dict(
                        kind=k,
                        party=p,
                        condition=c,
                        source=s,
                        checks=x,
                        days=d,
                        enabled=k != "BIN / VAT",
                    )
                    for k, p, c, s, x, d in zip(
                        TYPES,
                        [
                            "Owner, guarantors",
                            "Applicant",
                            "Applicant",
                            "Applicant",
                            "Applicant",
                            "Applicant, PG, concerns",
                            "Applicant",
                            "Mortgagor",
                            "Company",
                            "Firm",
                            "Applicant",
                        ],
                        [
                            "Always",
                            "Always",
                            "Above 5 lakh",
                            "Always",
                            "Above 40 lakh",
                            "Always",
                            "Always",
                            "Secured only",
                            "Limited company",
                            "Partnership",
                            "Optional",
                        ],
                        [
                            "EC gateway",
                            "Call-back",
                            "NBR return",
                            "Issuer template",
                            "ICAB DVS",
                            "CIB Online",
                            "Manual",
                            "Land record",
                            "RJSC",
                            "Manual",
                            "Manual",
                        ],
                        [
                            "OCR · photo match",
                            "Template · QR",
                            "Name · TIN · year",
                            "Forensics · cash flow",
                            "Turnover cross-check",
                            "Parse · scorecard",
                            "Address match",
                            "QR · encumbrance",
                            "Signature · directors",
                            "Partners",
                            "Name · address",
                        ],
                        [0, 365, 365, 30, 365, 30, 0, 0, 0, 0, 0],
                    )
                ],
            )
            for name in PRODUCTS
        },
    )


def checklist(case):
    conditions = {
        "Always": True,
        "Above 5 lakh": case["amount"] > 500000,
        "Above 40 lakh": case["amount"] > 4000000,
        "Secured only": case["secured"],
        "Limited company": case["legal"] == "Limited company",
        "Partnership": case["legal"] == "Partnership",
        "Optional": False,
    }
    return [
        r["kind"]
        for r in case["policy"]["checklist"]
        if r["enabled"] and conditions.get(r["condition"], False)
    ]


def score_party(party, rules):
    facilities = party["facilities"]
    limit = sum(f["limit"] for f in facilities)
    balance = sum(f["outstanding"] for f in facilities)
    overdue = sum(f["overdue"] for f in facilities)
    worst = max([party["code"], *[f["code"] for f in facilities]], key=CODES.index)

    def ratio(prefix):
        group = [f for f in facilities if f["kind"].startswith(prefix)]
        return (
            100
            * sum(f["overdue"] for f in group)
            / max(1, sum(f["limit"] for f in group))
        )

    inputs = [
        CODES.index(worst),
        party["npi"],
        100 * sum(f["overdue"] > 0 for f in facilities) / max(len(facilities), 1),
        ratio("Long"),
        ratio("Short"),
        party["rescheduled"],
        party["recentNpi"],
    ]
    inputs.extend(party.get("extra", {}).get(r[0], 0) for r in rules["parameters"][7:])
    earned = [
        r[3] if v <= r[1] else r[4] if v <= r[2] else 0
        for r, v in zip(rules["parameters"], inputs)
    ]
    values = [
        max(0, 100 - 100 * overdue / max(balance, 1) - 15 * CODES.index(worst)),
        100 * sum(earned) / max(1, sum(r[3] for r in rules["parameters"])),
        max(0, 100 - party["requests"] * 12),
        max(0, 100 - 25 * party["pg"]),
        max(0, 100 - 20 * party["terminated"]),
        100 - min(100, 50 * balance / max(limit, 1)),
    ]
    score = round(
        sum(s * rules["weights"][name] for name, s in zip(WEIGHTS, values)) / 100
    )
    return dict(
        score=score,
        balance=balance,
        limit=limit,
        overdue=overdue,
        worst=worst,
        points=earned,
        values=inputs,
    )


def assess(case):
    docs = case["documents"]
    latest = [d for d in docs if not d.get("superseded")]
    rules = case["rules"]
    needed = checklist(case)
    missing = [k for k in needed if not any(d["kind"] == k for d in latest)]
    flags = []
    occurrences = {}

    def flag(source, code, level, message):
        key = source + ":" + code
        occurrences[key] = occurrences.get(key, 0) + 1
        if occurrences[key] > 1:
            key += ":" + str(occurrences[key])
        flags.append(
            dict(
                id=key,
                source=source,
                code=code,
                level=level,
                message=message,
                review=case["reviews"].get(key),
            )
        )

    for d in latest:
        for code, severity, message in d["signals"]:
            flag(d["id"], code, severity, message)
        if d["kind"] == "CIB report" and not case["parties"]:
            flag(
                d["id"],
                "cib.unparsed",
                "High",
                "Add the CIB report details for manual review",
            )
        if d.get("verified") == "Mismatch":
            flag(
                d["id"],
                "issuer.mismatch",
                "Critical",
                "Issuer disagrees with the submitted document",
            )
        for key in ["tin", "nid"]:
            if case[key] and d["fields"].get(key) and d["fields"][key] != case[key]:
                flag(
                    d["id"],
                    key + ".conflict",
                    "High",
                    "Different " + key.upper() + " on file",
                )
        days = next(
            (r["days"] for r in case["policy"]["checklist"] if r["kind"] == d["kind"]),
            0,
        )
        if days and d["date"] and now() - d["date"] > days * 86400:
            flag(d["id"], "age", "High", f"{d['kind']} is older than {days} days")
    parties = [score_party(p, rules) for p in case["parties"]]
    worst = max((p["worst"] for p in parties), key=CODES.index, default=None)
    cib = min((p["score"] for p in parties), default=None)
    for i, p in enumerate(case["parties"]):
        code = parties[i]["worst"]
        if code in rules["reject"] + rules["refer"]:
            flag(
                str(i),
                "cib.class",
                "Critical" if code in rules["reject"] else "High",
                p["type"] + " · " + code,
            )
        if not p["date"] or now() - p["date"] > rules["maxAge"] * 86400:
            flag(str(i), "cib.stale", "High", "Refresh CIB · " + p["type"])
        if p["stay"] or p["forced"]:
            flag(
                str(i),
                "cib.exception",
                "High",
                "Stay order or forced loan · " + p["type"],
            )
    financial = case["financial"]
    credits = sum(r["credit"] for r in case["flows"])
    if credits and financial["turnover"] > 2 * credits:
        flag(
            "flows",
            "turnover.mismatch",
            "High",
            "Turnover exceeds statement credits by more than 2×",
        )
    if financial["tax"] and financial["turnover"] > 2 * financial["tax"]:
        flag(
            "flows",
            "tax.mismatch",
            "High",
            "Turnover exceeds reported tax income by more than 2×",
        )
    dscr = round(financial["net"] / financial["debt"], 2) if financial["debt"] else None
    cover = round(financial["collateral"] / case["amount"], 2)
    auth = min((d["score"] for d in latest if d["score"] is not None), default=None)
    cash = round(min(100, max(0, (dscr or 0) * 54))) if dscr is not None else None
    if case.get("sampleScores"):
        auth, cib, cash = case["sampleScores"]
    factors = [
        auth,
        cib,
        cash,
        round(min(100, cover * 50)) if cover else None,
        financial["sector"],
        financial["management"],
    ]
    weights = [30, 20, 20, 15, 10, 5]
    risk = (
        None
        if None in factors[:3]
        else round(100 - sum((x or 0) * w for x, w in zip(factors, weights)) / 100)
    )
    if risk is not None and auth < rules["threshold"]:
        risk = max(risk, 71)
    grade = None if risk is None else "ABCDE"[sum(risk >= v for v in (15, 30, 55, 80))]
    return dict(
        missing=missing,
        needed=needed,
        flags=flags,
        cib=cib,
        worst=worst,
        auth=auth,
        cash=cash,
        dscr=dscr,
        factors=factors,
        weights=weights,
        risk=risk,
        grade=grade,
        cover=cover,
        partyScores=parties,
        referral=(auth is not None and auth < rules["threshold"])
        or any(p["stay"] for p in case["parties"])
        or any(p["worst"] in rules["refer"] for p in parties),
        blocked=any(f["code"] == "cib.stale" for f in flags)
        or any(p["worst"] in rules["reject"] for p in parties),
    )
