"""Real Chromium DOM fixtures, not live sites or live AI. Run from repo root."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
source=(Path(__file__).resolve().parents[1]/'extension/operator.js').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':960,'height':700})
    page.route('https://fixture.test/**',lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'))
    passed=[]
    def setup(markup):
        page.goto('about:blank')
        page.set_content('<!doctype html><base href="https://fixture.test/"><title>Fixture</title>'+markup)
        page.add_script_tag(content=source)
    def call(req):return page.evaluate('(r)=>pageOperator(r)',req)
    def scan():return call({'action':'scan'})
    def act(s,action='click',target=0,**kw):
        return call({'action':action,'token':s['token'],'url':s['url'],'target':s['targets'][target] if s['targets'] else None,**kw})
    def test(name,fn):
        fn();passed.append(name);print('PASS',name)
    def detect(markup,n=1):
        setup(markup);assert len(scan()['targets'])==n
    def click(markup,selector='button'):
        setup(markup);page.locator(selector).evaluate("e=>e.addEventListener('click',event=>{event.preventDefault();window.clicked=true})");s=scan();assert 'message' in act(s);assert page.evaluate('window.clicked')
    def search():
        setup('<input type=search placeholder="Search topics">');s=scan();assert 'message' in act(s,'search',text='biology');assert page.locator('input').input_value()=='biology'
    def scroll(direction):
        setup('<div style="height:3000px"></div>');s=scan();
        if direction=='up':page.evaluate('scrollTo(0,1500)')
        old=page.evaluate('scrollY');assert 'message' in act(s,'scroll',direction=direction);new=page.evaluate('scrollY');assert (new>old if direction=='down' else new<old)
    def stale(mutation):
        setup('<button>Courses</button>');s=scan();page.evaluate(mutation);assert 'error' in act(s)
    def replay():
        setup('<button>Courses</button>');s=scan();assert 'message' in act(s);assert 'error' in act(s)
    def rescan():
        setup('<button>Courses</button>');s=scan();scan();assert 'error' in act(s)
    def duplicate():
        setup('<button>Courses</button><button>Courses</button>');s=scan();r=page.evaluate('(t)=>commandPlan("click Courses",t)',s['targets']);assert 'error' in r
    def covered():
        setup('<button>Courses</button><div style="position:fixed;inset:0;background:black;z-index:99"></div>');s=scan();assert 'error' in act(s)
    def limit():detect('<button>Courses</button>'*110,100)
    test('01 button click',lambda:click('<button>Courses</button>'))
    test('02 role button click',lambda:click('<div role=button>Library</div>','div'))
    test('03 link click',lambda:click('<a href="#target">Library</a>','a'))
    test('04 search typing',search)
    test('05 scroll down',lambda:scroll('down'))
    test('06 scroll up',lambda:scroll('up'))
    for i,(name,markup) in enumerate([
      ('hidden','<button hidden>Courses</button>'),('disabled','<button disabled>Courses</button>'),('aria disabled','<button aria-disabled=true>Courses</button>'),('inert ancestor','<div inert><button>Courses</button></div>'),('hidden ancestor','<div aria-hidden=true><button>Courses</button></div>'),('zero opacity','<button style="opacity:0">Courses</button>'),('pointer disabled','<button style="pointer-events:none">Courses</button>'),('password field','<input type=password placeholder=Password>'),('readonly search','<input type=search readonly>'),('sensitive search','<input type=search autocomplete=username>'),('submit button','<button>Submit assignment</button>'),('form button','<form><button type=button>Courses</button></form>'),('payment link','<a href="/checkout">Continue</a>'),('download link','<a href="/file" download>File</a>'),('javascript link','<a href="javascript:void(0)">Library</a>')],7):
        test(f'{i:02} reject {name}',lambda m=markup:detect(m,0))
    test('22 replaced DOM node',lambda:stale("document.querySelector('button').outerHTML='<button>Courses</button>'"))
    test('23 changed label',lambda:stale("document.querySelector('button').textContent='Library'"))
    test('24 disabled after scan',lambda:stale("document.querySelector('button').disabled=true"))
    test('25 changed URL',lambda:stale("location.hash='changed'"))
    test('26 replay rejected',replay)
    test('27 stale scan rejected',rescan)
    test('28 ambiguous command',duplicate)
    test('29 covered control',covered)
    test('30 control count limit',limit)
    browser.close()
    print(f'{len(passed)}/30 real Chromium fixture tests passed')
