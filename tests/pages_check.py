"""Check local Vite, built Pages or the live deployment with Playwright Chromium."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = (sys.argv[1] if len(sys.argv)>1 else "http://127.0.0.1:4173/loanassay/").rstrip("/")+"/"
pages = ["document-intake","policy-training","brand-voice"]
snapshots = Path(".qa")
snapshots.mkdir(exist_ok=True)


def check_training(page, language, width):
    section = page.locator("#training")
    cards = section.locator(".sx-training > .sx-panel")
    bounds = cards.evaluate_all("els => els.map(e => e.getBoundingClientRect().toJSON())")
    assert len(bounds) == 4
    columns = 4 if width >= 1100 else 2 if width >= 720 else 1
    for i, card in enumerate(bounds):
        if i % columns:
            assert card["top"] == bounds[i - 1]["top"]
            assert abs(card["left"] - bounds[i - 1]["right"] - 16) < 1
        elif i:
            assert card["top"] >= bounds[i - columns]["bottom"] + 15
    if width == 1440:
        assert [round(card["width"]) for card in bounds] == [300, 360, 340, 232]
        assert all(abs(card["height"] - 366) < 1 for card in bounds)
        if language == "en":
            top = section.bounding_box()["y"]
            assert abs(bounds[0]["top"] - top - 286) < 1
            assert section.locator(".lp-sec__lead").bounding_box()["width"] == 680
            assert abs(section.locator(".sx-foot").bounding_box()["y"] - top - 692) < 1
        bars = section.locator(".la-branch i").evaluate_all(
            "els => els.map(e => Math.round(e.getBoundingClientRect().top - els[0].getBoundingClientRect().top))"
        )
        assert bars == [0, 46, 92, 138]


with sync_playwright() as pw:
    browser=pw.chromium.launch()
    page=browser.new_page(viewport={"width":1440,"height":960},device_scale_factor=0.5)
    page.set_default_timeout(10000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("response",lambda r:errors.append((r.url,r.status)) if r.status>=400 else None)
    def layouts(name):
        page.evaluate("document.fonts.ready")
        for width in (1440,1280,1100,1024,861,720,390,320):
            page.set_viewport_size({"width":width,"height":960})
            page.wait_for_timeout(50)
            spans=page.evaluate("""() => [...document.querySelectorAll('body *')].filter(n=>n.getBoundingClientRect().right>innerWidth+1 && !n.closest('.lp-retail__phones,.lp-hero__art,pre')).map(n=>n.className).slice(0,6)""")
            if page.evaluate("document.documentElement.scrollWidth") > width or spans:
                errors.append((name, width,spans))
            if width in (1440,1280) and name in ("en","bn"):
                assert page.locator(".lp-nav").bounding_box()["height"]<100
            if name in ("en","bn"):
                check_training(page, name, width)
            if width in (1440,390):
                if name=='en' or name=='bn':
                    for section in (["retail","intake","capture","training","industries"] if name=='en' else ["retail","capture"]):
                        page.locator("#"+section).screenshot(path=snapshots/f"{name}-{section}-{width}.png")
                else:
                    page.screenshot(path=snapshots/f"{name}-{width}.png",full_page=True)
            if width in (1024,390):
                page.locator(".lp-menu").click()
                expect(page.locator(".lp-links a").first).to_be_visible()
                page.keyboard.press("Escape")
                expect(page.locator(".lp-links")).to_be_hidden()
        page.set_viewport_size({"width":1440,"height":960})
        print(name,errors[-2:],flush=True)

    for language in ("en","bn","hi"):
        page.goto(root+"?lang="+language)
        expect(page.locator("html")).to_have_attribute("lang", language)
        page.locator(".lp-hero h1").wait_for()
        page.eval_on_selector_all(".lp img","imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()}))")
        if language!="hi":
            nums=page.locator(".lp-num").all_inner_texts()
            assert [int(n[:2]) for n in nums[:10]]==list(range(1,11)),nums
            assert page.locator(".lp-links a").evaluate_all("a=>a.map(n=>n.hash.slice(1))")==["how","retail","evidence","screens","intake","industries","setup","roadmap"]
            assert page.locator("#retail img").count()==3
            assert page.locator("#intake .la-extract").count()==6
            assert page.locator("#capture .la-capture-item").count()==6
            assert page.locator("#training .la-branch").count()==4
            choices=page.locator("#training [role=radio]")
            choices.nth(0).click()
            page.keyboard.press("ArrowRight")
            expect(choices.nth(1)).to_have_attribute("aria-checked","true")
            for i,name in enumerate(pages):
                assert page.locator("#industries a").nth(i).evaluate("e=>e.href")==root+"industries/"+name+"/"
        else:
            assert page.locator(".lp-num").count()==6
            assert not page.locator("#retail,#capture,#intake,#training,#industries").count()
        layouts(language)
    for name in pages:
        response = page.goto(root+"industries/"+name+"/")
        assert response.status==200
        heading=page.locator("h1").inner_text()
        assert heading in page.title()
        assert page.locator(".lp-lead").inner_text()==page.locator("meta[name=description]").get_attribute("content")
        assert page.locator("[aria-current=page]").evaluate("n=>n.href")==page.url
        assert page.locator(".ip-tile").count()==4
        assert page.locator(".sx-facts article").count()==3
        layouts(name)
    browser.close()
    assert not errors, errors
    print("All layouts passed",root)
