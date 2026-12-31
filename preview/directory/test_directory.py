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
        names=page.locator('article h2').all_text_contents()
        assert len(set(names))==28
        for kind,n in [('linked',24),('roadmap',3),('review',2),('all',28)]:
            page.click('[data-kind='+kind+']')
            assert cards.count()==n
            if kind in ('roadmap','review'):
                assert page.locator('.share').count()==0
        assert page.locator('.share').count()==23
        page.evaluate("Object.defineProperty(navigator,'share',{value:undefined,configurable:true})")
        page.click('[aria-label="Share Church"]')
        assert page.input_value('dialog input')=='https://church.domislink.com/'
        page.keyboard.press('Escape')
        assert not page.is_visible('dialog')
        page.keyboard.press('/')
        assert page.evaluate("document.activeElement.type==='search'")
        page.click('[data-kind=roadmap]')
        page.click('[type=reset]')
        assert cards.count()==28
        for title in names:
            page.fill('form input',title.upper())
            assert title in page.locator('article h2').all_text_contents()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.fill('form input','nonexistent')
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
        page.fill('form input','exam')
        assert page.locator('article h2').all_text_contents()==['WAEC Hub']
        page.click('article button')
        page.reload()
        page.click('#saved')
        assert page.locator('article h2').all_text_contents()==['WAEC Hub']
        page.click('article button')
        assert cards.count()==0
        page.click('[type=reset]')
        assert cards.count()==28
        page.evaluate("localStorage.setItem('domislink.directory.preview.v1','corrupt')")
        page.reload()
        assert cards.count()==28
        page.close()
        print(width,'passed')
    import subprocess, tempfile, json
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp)
        approvals=root/'approved.json'
        approvals.write_text(json.dumps([dict(app='church',service='svc-church',public=True)]))
        inventory=dict(services=[dict(id='svc-church',environment='production',lifecycle='ready',base_url='https://church.domislink.com')])
        html=subprocess.check_output(['node',str(Path(__file__).with_name('registry.mjs')),str(approvals)],input=json.dumps(inventory).encode())
        candidate=root/'candidate.html'
        candidate.write_bytes(html)
        page=browser.new_page()
        page.on('pageerror',lambda error:errors.append(str(error)))
        page.goto(candidate.as_uri())
        assert page.locator('article a').count()==1
        assert page.locator('article a').get_attribute('href')=='https://church.domislink.com/'
        assert page.locator('article .share').count()==1
        page.click('[data-kind=linked]')
        assert page.locator('article h2').all_text_contents()==['Church']
        page.close()
        print('Registry candidate passed')
    assert not errors,errors
    browser.close()
