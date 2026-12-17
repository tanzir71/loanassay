"""Read the Bengal Ledger transaction export in memory. Keep only the aggregate signals."""

import csv
import datetime as dt
import hashlib
import io
import re
import statistics
from decimal import Decimal, InvalidOperation

from .files import DIGITS, MB, scan
from .store import require

HEADER = "date,time,amount,currency,country,type,source,description,from_account,from_sender,vendor_or_website,notes".split(
    ","
)


def parse_date(s):
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%d/%m/%Y", "%d-%m-%Y"):
        try:
            return dt.datetime.strptime(s[:10], fmt).date()
        except ValueError:
            continue
    raise ValueError()


def read(raw):
    require(0 < len(raw) <= 8 * MB, "Use a Bengal Ledger CSV up to 8 MB", 422)
    scan(raw)
    try:
        reader = csv.reader(io.StringIO(raw.decode("utf-8-sig")), strict=True)
        require(next(reader) == HEADER, "Unexpected Bengal Ledger columns", 422)
        months = {}
        groups = {
            "Rent and home": r"\brent\b|housing|ভাড়া",
            "Food and groceries": r"grocer|restaurant|food|খাবার",
            "Transport": r"ride|transport|fuel|taxi|বাস ভাড়া",
            "Loan EMIs": r"\bemi\b|loan instal|কিস্তি",
            "Bills and phone": r"\b(bill|utility|electricity)\b|বিল|mobile recharge",
            "Mobile wallet cash-out": r"cash[- ]?out|ক্যাশ আউট",
            "Shopping": r"shopping|purchase|retail|কেনাকাটা",
        }
        spending = {k: 0.0 for k in [*groups, "Other"]}
        seen = set()
        dates = []
        for n, row in enumerate(reader, 2):
            require(n <= 50001 and len(row) == len(HEADER), f"Check CSV row {n}", 422)
            r = dict(zip(HEADER, row, strict=True))
            day = parse_date(r["date"].strip().translate(DIGITS))
            value = abs(Decimal(r["amount"].strip().replace(",", "").translate(DIGITS)))
            require(
                value.is_finite()
                and 0 <= value <= 10**12
                and r["currency"].strip().upper() in ("BDT", "৳", "TK")
                and r["type"].strip().lower() in ("income", "expense"),
                f"Check BDT amount or type at row {n}",
                422,
            )
            text = " ".join(
                r[k] for k in ("source", "description", "vendor_or_website", "notes")
            ).casefold()
            amount = float(value)
            key = day.strftime("%Y-%m")
            m = months.setdefault(
                key,
                dict(
                    label=key,
                    days=set(),
                    income=0,
                    out=0,
                    salary=0,
                    emi=0,
                    bills=False,
                    late=False,
                ),
            )
            m["days"].add(day.day)
            if r["type"].strip().lower() == "income":
                m["income"] += amount
                if re.search(r"\b(salary|payroll|wages)\b|বেতন", text):
                    m["salary"] += amount
            else:
                m["out"] += amount
                category = next(
                    (k for k, p in groups.items() if re.search(p, text)), "Other"
                )
                spending[category] += amount
                if re.search(r"\bemi\b|loan instal|কিস্তি", text):
                    m["emi"] += amount
                if re.search(r"\b(bill|utility|electricity)\b|বিল", text):
                    m["bills"] = True
            if re.search(r"late fee|overdue|bounc|বকেয়া", text):
                m["late"] = True
            dates.append(day)
            seen.add(tuple(row))
        require(dates, "No transaction rows", 422)
        start, end = min(dates), max(dates)
        span = 1 + (end.year - start.year) * 12 + end.month - start.month
        require(span <= 12, "Export no more than twelve calendar months", 422)
        sequence = []
        for i in range(span):
            k = start.month - 1 + i
            name = f"{start.year + k // 12:04}-{k % 12 + 1:02}"
            m = months.get(
                name,
                dict(
                    label=name,
                    days=set(),
                    income=0,
                    out=0,
                    salary=0,
                    emi=0,
                    bills=False,
                    late=False,
                ),
            )
            m.update(days=len(m["days"]))
            sequence.append(m)
        salaries = [m["salary"] for m in sequence if m["salary"]]
        return dict(
            hash=hashlib.sha256(raw).hexdigest(),
            rows=len(dates),
            months=sequence,
            coverage=len(months),
            spending={k: round(v / span, 2) for k, v in spending.items()},
            duplicates=len(dates) - len(seen),
            ordered=dates == sorted(dates) or dates == sorted(dates, reverse=True),
            future=end > dt.date.today(),
            salary=statistics.median(salaries) if salaries else 0,
            emi=round(statistics.mean(m["emi"] for m in sequence), 2),
        )
    except (
        ValueError,
        InvalidOperation,
        csv.Error,
        StopIteration,
        OverflowError,
    ):
        require(False, "Check the Bengal Ledger dates, amounts and CSV encoding", 422)
