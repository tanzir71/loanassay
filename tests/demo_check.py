"""Run against a Vite preview or the published GitHub Pages URL with Playwright."""

import json
import sys
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

site = (
    sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173/loanassay/"
).rstrip("/") + "/"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 940})
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda e: errors.append(e.text) if e.type == "error" else None)
    page.on("dialog", lambda dialog: dialog.accept())

    def check_request(request):
        if "/api/" in request.url or request.resource_type in (
            "xhr",
            "fetch",
            "websocket",
        ):
            errors.append(request.url)

    page.on("request", check_request)
    page.on(
        "response",
        lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None,
    )

    def button(label):
        return page.get_by_role("button", name=label, exact=True)

    def open_queue():
        page.locator(".demo-info a[href='#cases']").click()
        expect(page.locator("h1")).to_have_text("Cases")

    page.goto(site + "?market=BD&lang=en")
    selector = page.locator("select.country")
    selector.wait_for()
    codes = selector.locator("option").evaluate_all(
        "options => options.slice(1).map(o => o.value)"
    )
    assert len(codes) == 21
    for code in codes:
        selector.select_option(code)
        link = page.locator(".lp-hero .lp-demo")
        href = urlsplit(link.get_attribute("href"))
        assert href.path == urlsplit(site).path + "demo/"
        assert parse_qs(href.query) == {
            "market": [code],
            "lang": [page.locator("html").get_attribute("lang")],
        }
        assert link.inner_text().strip()
        page.set_viewport_size({"width": 320, "height": 740})
        assert page.evaluate("document.documentElement.scrollWidth") <= 320
        page.set_viewport_size({"width": 1440, "height": 940})

    for country, lang, label in [
        ("BD", "bn", "লাইভ ডেমো দেখুন"),
        ("PK", "ur", "لائیو ڈیمو دیکھیں"),
        ("BD", "en", "Try live demo"),
    ]:
        page.goto(f"{site}?market={country}&lang={lang}")
        link = page.locator(".lp-hero .lp-demo")
        expect(link).to_have_text(label)
        assert link.get_attribute("href") == page.locator(
            ".lp-inline-demo"
        ).get_attribute("href")
        link.click()
        page.wait_for_url(site + "demo/**")
        expect(page.locator("h1")).to_have_text("Cases")
        expect(page.locator("tbody tr")).to_have_count(14)
        csp = page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute(
            "content"
        )
        assert "connect-src 'none'" in csp and "form-action 'none'" in csp
        back = page.locator(".demo-back").get_attribute("href")
        assert parse_qs(urlsplit(back).query) == {"market": [country], "lang": [lang]}
        assert not page.locator(
            "input[type=file], input[type=password], a[href^='/api']"
        ).count()
        if lang != "en":
            page.locator(".demo-back").click()
            expect(page.locator("html")).to_have_attribute("lang", lang)

    search = page.get_by_label("Search cases")
    search.fill("Nizam")
    expect(page.locator("tbody tr")).to_have_count(1)
    page.locator("tbody tr").first.click()
    expect(page.locator("h1")).to_contain_text("Nizam")
    page.get_by_role("tab", name="CIB").click()
    expect(page.locator(".party")).to_have_count(4)
    page.locator(".party").nth(1).click()
    button("Edit report").click()
    button("Save CIB report").click()
    expect(page.get_by_role("dialog")).not_to_be_visible()
    page.get_by_role("tab", name="Statements & cash flow").click()
    page.locator('input[name="net"]').fill("1250000")
    button("Save financial inputs").click()
    page.get_by_role("tab", name="Documents").click()
    expect(page.get_by_text("৳ 10,32,450", exact=True)).to_be_visible()
    assert not page.locator("a[href^='/api/']").count()
    page.get_by_role("tab", name="Forensics").click()
    page.locator("input[name=reason]").first.fill("Sample evidence checked")
    button("Record review").first.click()
    expect(
        page.get_by_text("Confirmed · Sample evidence checked", exact=False)
    ).to_be_visible()
    page.get_by_role("tab", name="Decision").click()
    expect(button("Send to checker")).to_be_visible()
    page.locator("select[name=state]").select_option(label="Escalate")
    page.locator("textarea[name=reason]").fill("Sample recommendation")
    button("Send to checker").click()
    button("Review as checker →").click()
    expect(button("Record decision")).to_be_visible()
    expect(
        page.locator("select[name=state] option[disabled]", has_text="Approve")
    ).to_have_count(1)
    page.locator("select[name=state]").select_option(label="Return")
    page.locator("textarea[name=reason]").fill("Request updated statements")
    button("Record decision").click()
    expect(page.get_by_text("Request updated statements", exact=True)).to_be_visible()
    page.get_by_role("tab", name="Audit").click()
    expect(page.locator("tbody")).to_contain_text("Request updated statements")
    button("Decide as checker").click()
    expect(page.locator("h1")).to_contain_text("Rahman")
    page.locator("select[name=state]").select_option(label="Approve")
    page.locator("textarea[name=reason]").fill("Sample checks complete")
    button("Record decision").click()
    expect(page.locator(".case-head")).to_contain_text("Approved")
    button("Reset demo").click()
    expect(page.get_by_label("View as")).to_have_value("Maker")
    expect(page.locator("tbody tr").nth(1)).to_contain_text("With checker")
    button("Customize metrics").click()
    button("Save layout").click()
    button("Create case").click()
    button("Load sample documents").click()
    expect(page.locator("#field-name")).to_have_value("Sundarban Foods")
    button("Create case").click()
    expect(page.locator("h1")).to_have_text("Sundarban Foods")
    open_queue()
    button("Bulk import").click()
    button("Load sample sheet").click()
    button("Check 3 rows").click()
    button("Create 3 cases").click()
    expect(page.locator("tbody tr")).to_have_count(18)
    with page.expect_download() as returned:
        button("Export").click()
    assert "application_id,reference,revision" in returned.value.path().read_text(
        encoding="utf-8-sig"
    ).replace('"', "")
    button("Manual sync").click()
    assert page.locator("input[type=file]").count() == 0
    button("Check sample return").click()
    expect(page.locator(".panel").last).to_contain_text("2 changes · 0 errors")
    button("Apply 2 changes").click()
    expect(page.locator("tbody tr")).to_have_count(18)
    with page.expect_download() as reports:
        button("Review JSON").click()
    data = json.loads(reports.value.path().read_text(encoding="utf-8-sig"))
    assert data["demo"]
    assert (
        sum(
            any(entry["operation"] == "manual" for entry in c["history"])
            for c in data["reviews"]
        )
        == 2
    )
    button("Pull now").click()
    expect(page.locator("tbody tr")).to_have_count(21)
    button("Pull now").click()
    expect(page.locator("tbody tr")).to_have_count(21)
    page.reload()
    expect(page.locator("tbody tr")).to_have_count(14)
    page.set_viewport_size({"width": 320, "height": 740})
    assert page.evaluate("document.documentElement.scrollWidth") <= 320
    button("Menu").click()
    button("Trace a balance break").click()
    expect(page.locator("h1")).to_contain_text("Nizam")
    assert page.evaluate("document.documentElement.scrollWidth") <= 320
    page.set_viewport_size({"width": 1440, "height": 900})
    page.goto(site + "demo/?sample=document-intake")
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
    page.get_by_label("View as").select_option("Checker")
    button("Sign off").click()
    with page.expect_download():
        button("Export CSV").click()
    page.set_viewport_size({"width": 320, "height": 740})
    assert page.evaluate("document.documentElement.scrollWidth") <= 320
    page.goto(site + "demo/?sample=policy-training")
    page.get_by_role("radio").first.focus()
    page.keyboard.press("ArrowRight")
    button("Submit answers").click()
    button("View certificate").click()
    expect(page.locator(".certificate")).to_contain_text("100%")
    button("Completion").click()
    expect(page.locator("tbody")).to_contain_text("Passed")
    assert page.evaluate("document.documentElement.scrollWidth") <= 320
    page.set_viewport_size({"width": 1440, "height": 940})
    button("Try the sample").click()
    button("Send to Compliance").click()
    expect(page.locator(".work")).to_contain_text("Waiting for an independent")
    page.get_by_label("View as").select_option("Checker")
    button("Record review").click()
    button("Assign course").click()
    expect(page.locator("tbody")).to_contain_text("Pending")
    page.goto(site + "demo/?sample=brand-voice")
    page.locator(".la-flagged").first.wait_for()
    page.locator("textarea[name=copy]").fill("Demo Bank has a list.")
    button("Save and check").click()
    button("Send for review").click()
    expect(page.locator(".work")).to_contain_text("in review")
    page.get_by_label("View as").select_option("Checker")
    button("Record review").click()
    with page.expect_download():
        button("Export approved copy").click()
    page.set_viewport_size({"width": 320, "height": 740})
    assert page.evaluate("document.documentElement.scrollWidth") <= 320
    page.goto(site + "demo/?sample=retail")
    page.get_by_text("Nusrat Jahan", exact=True).click()
    button("Bengal Ledger file").click()
    expect(page.locator(".la-check")).to_have_count(7)
    button("All retail loans").click()
    page.set_viewport_size({"width": 390, "height": 844})
    button("Try applicant view").click()
    for add_file in (True, False):
        button("Continue").click()
        for _ in range(4):
            button("Add").first.click()
        button("Continue").click()
        button("Use sample CSV" if add_file else "Skip, use documents only").click()
        page.locator(".apply-consent input").check()
        assert page.evaluate("document.documentElement.scrollWidth") <= 390
        button("Send with my application").click()
        button("Preview officer-confirmed offer").click()
        button("Accept and read the agreement").click()
        button("I accept this agreement").click()
        expect(page.locator(".apply")).to_contain_text("Agreement accepted")
        if add_file:
            page.goto(site + "demo/?sample=applicant")
    assert not errors, errors
    print(
        "Passed localized entry, case review, decisions, audit, intake, bulk import, CSV and JSON downloads, reconciliation, sync, reset, signed intake exports, training, certificate, approved copy and mobile layout.",
        site,
    )
    browser.close()
