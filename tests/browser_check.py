"""Run after npm run build:app. Creates a disposable server and uses Chromium."""

from contextlib import contextmanager
from pathlib import Path
import os
import socket
import subprocess
import sys
import tempfile
import time
from urllib.request import urlopen
from playwright.sync_api import sync_playwright
import pyotp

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
        admin = enter("EMP-10021")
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
