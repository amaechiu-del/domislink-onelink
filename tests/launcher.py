"""Run after the frontend build with Python Playwright and Chromium installed."""
import os, json, shutil, subprocess, tempfile, threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright

def smoke(browser, directory, fixture):
    server = ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(directory)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    context = browser.new_context(viewport={"width":360,"height":780},has_touch=True)
    page = context.new_page()
    errors = []
    page.on("pageerror",lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.wait_for_function("document.querySelector('#filter').options.length > 0")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.keyboard.press("Tab")
    assert page.locator(".logo").evaluate("el => el.matches(':focus-visible')")
    page.locator("#language").select_option("fr")
    assert page.locator("html").get_attribute("lang") == "fr"
    page.locator("#lite").tap()
    assert page.locator("#lite").get_attribute("aria-pressed") == "true"
    cards = page.locator("#cards-grid a")
    assert cards.count() == 4 * int(fixture)
    if fixture:
        for alias in ("Dab","Dabo","AIBiz","AI Business"):
            page.fill("#query",alias)
            assert cards.count() == 1 and "AIBiz" in cards.first.inner_text()
            assert cards.first.get_attribute("href") == "https://aibiz.domislink.com/"
        page.fill("#query","wrong")
        assert not cards.count()
        page.fill("#query","store commerce")
        assert cards.count() == 1
        page.fill("#query","I want to buy")
        assert cards.count() == 1
        page.locator("#cards-grid button").first.tap()
        page.locator("#cards-grid button").last.tap()
        assert page.input_value("#share input") == page.url + "#app=store"
        assert page.locator("canvas").evaluate("el=>el.width===208 && el.toDataURL().length>500")
        page.keyboard.press("Escape")
        page.locator("#pins button").first.tap()
        page.wait_for_url("**/#app=store")
        assert cards.first.get_attribute("href") == "https://webstore.domislink.com/"
        page.evaluate("location.hash='app=https://example.org'")
        page.wait_for_function("!document.querySelector('#cards-grid a')")
        page.locator("#home").tap()
        assert cards.count() == 4
        page.fill("#query","create website")
        page.locator("#cards-grid button").first.tap()
        page.locator("#cards-grid button").nth(1).tap()
        assert "Builder" in page.inner_text("#pins button:first-of-type")
        page.locator("#cards-grid button").first.tap()
        page.reload()
        assert page.input_value("#language") == "fr"
        assert page.locator("#lite").get_attribute("aria-pressed") == "true"
        page.select_option("#filter",index=1)
        assert cards.count() == 1
        cards.first.evaluate("a=>a.addEventListener('click',e=>e.preventDefault())")
        cards.first.tap()
        page.select_option("#filter",index=2)
        assert cards.count() == 1
    page.wait_for_function("navigator.serviceWorker.ready.then(r=>!!r.active)")
    page.reload()
    page.select_option("#language",value="en")
    context.set_offline(True)
    page.wait_for_function("!navigator.onLine")
    page.reload()
    page.wait_for_function("!navigator.onLine && navigator.serviceWorker.controller !== null")
    page.locator("#verification-status").filter(has_text="Offline").or_(
        page.locator("#verification-status").filter(has_text="Hors ligne")
    ).or_(page.locator("#verification-status").filter(has_text="Sin conexión")).wait_for()
    assert not page.locator("#cards-grid a[href]").count()
    context.set_offline(False)
    page.wait_for_function("navigator.onLine")
    page.reload()
    assert cards.count() == 4 * int(fixture)
    assert not errors, errors
    page.screenshot(path="launcher-fixture.png" if fixture else "launcher.png",full_page=True)
    context.close()
    server.shutdown()

with sync_playwright() as pw, tempfile.TemporaryDirectory() as temp:
    browser = pw.chromium.launch(executable_path=os.getenv("ONELINK_BROWSER"))
    print(browser.version)
    smoke(browser,Path("frontend/dist"),False)
    root = Path(temp)/"frontend"
    shutil.copytree("frontend",root,ignore=shutil.ignore_patterns("node_modules","dist"))
    (root/"node_modules").symlink_to(Path("frontend/node_modules").resolve())
    data = root/"src/data"
    file = data/"approved-public-catalog.json"
    catalog = json.loads(file.read_text())
    catalog["activeApps"] = json.loads((data/"public-app-registry.json").read_text())["publicApps"]
    catalog["pendingAppIds"] = []
    catalog["counts"].update(active=4,pending=0)
    file.write_text(json.dumps(catalog))
    subprocess.run(["npm","run","build"],cwd=root,check=True)
    smoke(browser,root/"dist",True)
    browser.close()
