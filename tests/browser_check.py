"""Run after npm run build:app. Creates a disposable server and uses Chromium."""

import json
import os
import socket
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.request import urlopen

import pyotp
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def workspace():
    with tempfile.TemporaryDirectory() as bank:
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = str(sock.getsockname()[1])
        url = "http://127.0.0.1:" + port
        env = {
            **os.environ,
            "LOANASSAY_DATA": bank,
            "PUBLIC_URL": url,
            "PYTHONUTF8": "1",
            "CLAMD_HOST": "",
            "REQUIRE_SCAN": "0",
            "LOS_SYSTEM": "",
            "SAML_IDP_URL": "",
        }
        output = subprocess.check_output(
            [sys.executable, "-m", "server.init", "--sample"], cwd=ROOT, env=env
        ).decode()
        codes = {line.split()[-2]: line.split()[-1] for line in output.splitlines()[1:]}
        server = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                "server.main:app",
                "--port",
                port,
                "--no-access-log",
            ],
            cwd=ROOT,
            env=env,
        )
        try:
            for _ in range(100):
                try:
                    with urlopen(url + "/api/info", timeout=2):
                        break
                except OSError:
                    time.sleep(0.15)
            else:
                raise RuntimeError("Server did not start")
            yield url, codes
        finally:
            server.terminate()
            server.wait(timeout=15)


def click(page, label):
    page.get_by_role("button", name=label, exact=True).first.click()


def main():
    with workspace() as (url, codes), sync_playwright() as pw:
        browser = pw.chromium.launch()
        errors = []

        def enter(staff):
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.set_default_timeout(10000)
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(url)
            page.fill("[name=login]", staff)
            page.fill("[name=password]", codes[staff])
            click(page, "Sign in")
            page.fill("[name=replacement]", os.urandom(24).hex())
            seed = page.locator("fieldset code").inner_text()
            page.fill("[name=code]", pyotp.TOTP(seed).now())
            click(page, "Sign in")
            page.locator(".topbar").wait_for()
            return page

        page = enter("EMP-20417")
        click(page, "Load sample cases")
        page.locator(".queue tbody tr").first.wait_for()
        assert page.locator(".queue tbody tr").count() == 14
        click(page, "Customize metrics")
        click(page, "Remove")
        click(page, "+ Approval rate")
        click(page, "Save layout")
        page.get_by_text("Approval rate", exact=True).first.wait_for()
        page.get_by_text("LN-26-0381", exact=True).click()
        page.locator(".gauge").wait_for()
        page.get_by_role("tab", name="CIB").click()
        click(page, "Edit report")
        click(page, "Save CIB report")
        page.locator("[role=dialog]").wait_for(state="hidden")
        click(page, "Decide")
        page.select_option("select[name=state]", "Escalate")
        page.fill("[name=reason]", "Synthetic example")
        click(page, "Send to checker")
        page.get_by_text("Recommended by", exact=False).wait_for()
        checker = enter("EMP-30114")
        checker.goto(page.url)
        checker.on("dialog", lambda d: d.accept())
        checker.select_option("select[name=state]", "Return")
        checker.fill("[name=reason]", "Complete evidence")
        click(checker, "Record decision")
        checker.get_by_text("Waiting for a maker", exact=False).wait_for()
        click(page, "Bulk upload")
        with page.expect_file_chooser() as chosen:
            click(page, "Choose file")
        chosen.value.set_files(
            dict(
                name="loans.csv",
                mimeType="text/csv",
                buffer=b"application_id,business_name,amount,branch_code,product\nQA1,Sample Foods,800000,0112,WC",
            )
        )
        click(page, "Check 1 row")
        click(page, "Create 1 case")
        page.get_by_text("Sample Foods", exact=True).wait_for()
        import csv
        import io

        page.locator(".queue tbody tr").filter(has_text="Sample Foods").locator(
            "input"
        ).first.check()
        with page.expect_download() as reviews:
            click(page, "Review JSON")
        bundle = json.loads(reviews.value.path().read_bytes())
        assert (
            len(bundle["reviews"]) == 1
            and bundle["reviews"][0]["case"]["name"] == "Sample Foods"
        )
        with page.expect_download() as dl:
            click(page, "Export 1")
        records = list(
            csv.DictReader(io.StringIO(dl.value.path().read_text(encoding="utf-8-sig")))
        )
        assert len(records) == 1 and records[0]["application_id"] == "QA1"
        records[0].update(amount=860000, reason="Sample manual adjustment")
        fp = io.StringIO()
        writer = csv.DictWriter(fp, fieldnames=records[0])
        writer.writeheader()
        writer.writerows(records)
        click(page, "Manual sync")
        page.locator("input[name=file]").set_input_files(
            dict(name="sync.csv", mimeType="text/csv", buffer=fp.getvalue().encode())
        )
        click(page, "Check returned file")
        click(page, "Apply 1 change")
        page.get_by_text("Sample Foods", exact=True).wait_for()
        click(page, "Document intake")
        click(page, "Try the sample")
        page.get_by_text("4 to review", exact=True).wait_for()
        page.locator(".doc-link").first.click()
        page.locator(".doc-paper > span").wait_for()
        for n, idx in enumerate([0, 0, 1, 2]):
            page.get_by_label("File", exact=True).select_option(str(idx))
            page.get_by_role("button", name="Review", exact=True).first.click()
            if n == 1:
                page.fill("[name=value]", "12400")
            page.fill("[name=reason]", "Verified against sample")
            page.get_by_role("button", name="Save review").click()
            page.get_by_text(f"{3 - n} to review", exact=True).wait_for()
        assert page.get_by_role("button", name="Sign off").is_disabled()
        checker.goto(page.url)
        click(checker, "Sign off")
        with checker.expect_download():
            click(checker, "Export JSON")
        admin = enter("EMP-10021")
        click(admin, "Modules")
        admin.get_by_role("switch", name="Policy training").check()
        admin.get_by_role("switch", name="Brand voice").check()
        click(admin, "Request second approval")
        admin.get_by_text(
            "Waiting for a different administrator.", exact=True
        ).wait_for()
        second = enter("EMP-10022")
        click(second, "Modules")
        click(second, "Approve settings")
        second.get_by_text("Current settings · v1", exact=True).wait_for()
        author = enter("TRAIN-01")
        click(author, "Try the sample")
        click(author, "Send to Compliance")
        author.get_by_text("Waiting for an independent Compliance reviewer.").wait_for()
        compliance = enter("COMP-01")
        click(compliance, "Open quiz")
        compliance.get_by_label("Accept Bangla translations").check()
        click(compliance, "Record review")
        compliance.select_option("select[name=target]", "EMP-20417")
        click(compliance, "Assign course")
        compliance.get_by_text("Pending", exact=True).wait_for()
        click(compliance, "Remind 1 person")
        page.reload()
        click(page, "My training")
        click(page, "Start quiz")
        page.get_by_role("radio").first.focus()
        page.keyboard.press("ArrowRight")
        click(page, "Submit answers")
        click(page, "View certificate")
        page.get_by_text("Certificate of completion", exact=True).wait_for()
        compliance.reload()
        compliance.get_by_text("Passed", exact=True).wait_for()
        writer = enter("WRITE-01")
        click(writer, "Try the sample")
        writer.locator(".la-flagged").first.wait_for()
        writer.fill("textarea[name=copy]", "Demo Bank has a list.")
        click(writer, "Save and check")
        click(writer, "Send for review")
        writer.get_by_text("in review", exact=True).wait_for()
        editor = enter("EDIT-01")
        click(editor, "Open draft")
        click(editor, "Record review")
        with editor.expect_download():
            click(editor, "Export approved copy")
        sys.path.insert(0, str(ROOT))
        from server.ledger import HEADER
        from server.samples import sample_pdf

        click(page, "Retail loans")
        click(page, "Send apply link")
        page.fill(".retail-drawer input[name=name]", "Sample Applicant")
        page.fill(".retail-drawer input[name=contact]", "sample@example.test")
        click(page, "Create private link")
        page.get_by_text("Link ready", exact=False).wait_for()
        link = page.locator(".retail-drawer .apply-dark p").inner_text().split()[-1]
        click(page, "Done")
        phone = browser.new_page(viewport={"width": 390, "height": 844})
        phone.on("pageerror", lambda e: errors.append(str(e)))
        transmissions = []
        phone.on(
            "request",
            lambda r: (
                transmissions.append(1) if r.url.endswith("/retail/send") else None
            ),
        )
        phone.goto(link)
        click(phone, "Continue")
        for i in range(4):
            with phone.expect_file_chooser() as select:
                click(phone, "Add")
            select.value.set_files(
                dict(
                    name=f"sample{i}.pdf",
                    mimeType="application/pdf",
                    buffer=sample_pdf(["SAMPLE " + str(i)]),
                )
            )
        click(phone, "Continue")
        with phone.expect_file_chooser() as select:
            click(phone, "Upload the CSV file")
        body = (
            ",".join(HEADER) + "\n2025-01-01,12:00,62400,BDT,BD,Income,Bank,Salary,,,,"
        )
        select.value.set_files(
            dict(name="sample.csv", mimeType="text/csv", buffer=body.encode())
        )
        phone.locator(".apply-consent input").check()
        assert not transmissions
        assert phone.evaluate("document.documentElement.scrollWidth") <= 390
        click(phone, "Send with my application")
        phone.get_by_text("Application received", exact=True).wait_for()
        assert len(transmissions) == 1
        page.reload()
        page.get_by_text("Sample Applicant", exact=True).click()
        click(page, "Bengal Ledger file")
        page.get_by_text("Not seen on another application", exact=True).wait_for()
        click(page, "Review evidence")
        for key, value in (("salary", "62400"), ("emi", "8500"), ("score", "78")):
            page.fill(f"input[name={key}]", value)
        page.select_option("select[name=cib]", "Clear")
        page.check("input[name=matched]")
        page.check("input[name=documents]")
        page.fill("textarea[name=reason]", "Synthetic documents checked")
        click(page, "Save evidence")
        page.get_by_text("Within product limits", exact=False).wait_for()
        checker.goto(page.url)
        checker.select_option("select[name=action]", "offer")
        checker.fill("textarea[name=reason]", "Sample evidence confirmed")
        click(checker, "Record retail decision")
        checker.get_by_text("Offered", exact=True).wait_for()
        click(phone, "Refresh status")
        click(phone, "Accept and read the agreement")
        click(phone, "I accept this agreement")
        phone.get_by_text("Agreement accepted", exact=True).wait_for()
        phone.goto(link)
        phone.get_by_text("Application link unavailable", exact=True).wait_for()
        click(admin, "Connectors")
        admin.get_by_role("button", name="Sample", exact=False).first.click()
        click(admin, "Continue")
        click(admin, "Run test pull")
        admin.get_by_text("Test pull passed").wait_for()
        click(admin, "Continue")
        click(admin, "Save connection")
        click(admin, "Pull now")
        admin.get_by_text("3 created", exact=False).first.wait_for()
        assert not errors, errors
        browser.close()
        print("Workspace browser check passed")


if __name__ == "__main__":
    main()
