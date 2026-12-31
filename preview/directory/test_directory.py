import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url=Path(__file__).with_name('OneLink-Directory.html').resolve().as_uri()
expected=set('travel airticket learn lessons teachmaster waechub biz finance jobs property news community events health music blog support store webstore summit sec aviationmemoir church meet'.split())
with sync_playwright() as engine:
    browser=engine.chromium.launch(headless=True, executable_path=os.getenv('CHROMIUM_PATH'))
    errors=[]
    for width in (320,390,768,1366):
        page=browser.new_page(viewport={'width':width,'height':850})
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(url)
        cards=page.locator('article')
        assert cards.count()==28
        urls=page.locator('article a').evaluate_all('(list)=>list.map(a=>a.href)')
        assert len(urls)==24 and set(urls)=={'https://'+x+'.domislink.com/' for x in expected}
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        names=page.locator('h2').all_text_contents()
        assert len(set(names))==28
        for title in names:
            page.fill('input',title.upper())
            assert title in page.locator('h2').all_text_contents()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.fill('input','nonexistent')
        assert cards.count()==0
        page.click('[type=reset]')
        assert cards.count()==28
        total=0
        for category in page.locator('option').all_text_contents()[1:]:
            page.select_option('select',label=category)
            assert cards.count()>0
            assert all(x==category for x in page.locator('article > div:first-child small').all_text_contents())
            total+=cards.count()
        assert total==28
        page.select_option('select',label='Education')
        page.fill('input','exam')
        assert page.locator('h2').all_text_contents()==['WAEC Hub']
        page.click('article button')
        page.reload()
        page.click('#saved')
        assert page.locator('h2').all_text_contents()==['WAEC Hub']
        page.click('article button')
        assert cards.count()==0
        page.click('[type=reset]')
        assert cards.count()==28
        page.evaluate("localStorage.setItem('domislink.directory.preview.v1','corrupt')")
        page.reload()
        assert cards.count()==28
        page.close()
        print(width,'passed')
    assert not errors,errors
    browser.close()
