"""Run with Playwright Chromium or set CHROMIUM_PATH to its executable."""
import os,threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
prefix='/preview/directory/'
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if getattr(self.server,"offline",False):
            self.close_connection=True
            return
        if self.path not in [prefix+'OneLink-Directory.html',prefix+'directory-sw.js']:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8' if self.path.endswith('.html') else 'application/javascript')
        self.end_headers()
        self.wfile.write((root/self.path.split('/')[-1]).read_bytes())

with ThreadingHTTPServer(('127.0.0.1',0),Handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}'+prefix+'OneLink-Directory.html'
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    for width in (320,390,768,1366):
        ctx=browser.new_context(locale='fr-FR',viewport={'width':width,'height':850})
        page=ctx.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(5000)
        page.goto(url)
        page.wait_for_function("document.documentElement.lang==='fr' && navigator.serviceWorker.controller && document.querySelector('#connection').textContent.includes('disponible')")
        assert page.evaluate("async()=> (await caches.open('onelink-directory-preview-v1')).keys().then(rs=>rs.map(r=>r.url))")==[url]
        page.fill('form input','securite aerienne')
        assert page.locator('article h2').all_text_contents()==['Summit']
        page.click('article button')
        page.click('button[type=reset]')
        page.click('[data-lang=es]')
        ctx.set_offline(True)
        server.offline=True
        page.reload()
        assert page.locator('html').get_attribute('lang')=='es'
        assert 'Sin conexión' in page.inner_text('#connection')
        page.click('#saved')
        assert page.locator('article h2').all_text_contents()==['Summit']
        page.click('#saved')
        page.fill('form input','avion')
        assert page.locator('article h2').all_text_contents()==['Air Ticketing']
        page.click('button[type=reset]')
        descriptions=[]
        for lang in ('en','fr','es'):
            page.click('[data-lang='+lang+']')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            result=page.evaluate("""()=>{
             const field=document.querySelector('form input');
             const cards=()=>Array.from(document.querySelectorAll('article'),a=>[a.querySelector('h2').textContent,a.querySelector('p').textContent]);
             const list=cards();
             for(const [name,text] of list){
              field.value=text;field.dispatchEvent(new Event('input'));
              if(!cards().some(([title])=>title===name))throw Error(name);
             }
             field.value='';field.dispatchEvent(new Event('input'));
             return list.map(pair=>pair[1]);
            }""")
            assert len(result)==27
            descriptions.extend(result)
        assert len(set(descriptions))==81
        assert not errors,errors
        ctx.close()
        server.offline=False
        print(width,'offline, language persistence, favourites and 81 searches passed')
    browser.close()
    server.shutdown()
