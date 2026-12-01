"""Live model benchmark on an isolated synthetic browser page. No external websites."""
import html, json, os, random, secrets, threading, time
from playwright.sync_api import sync_playwright
import agent
from loop import run_loop
from vision import ollama_decide

def main():
    token=secrets.token_hex(3).upper()
    labels=[token]+[secrets.token_hex(3).upper() for _ in range(2)]
    random.SystemRandom().shuffle(labels)
    phrase="Finessers "+secrets.token_hex(2).upper()
    buttons="".join(f'<button onclick="document.querySelector(\'#chosen\').textContent=this.textContent">{html.escape(label)}</button>' for label in labels)
    markup=f"""<!doctype html><meta charset="utf-8"><style>body{{background:#fff;color:#111;font:28px Arial;padding:60px}}button,input{{font-size:28px;padding:18px;margin:15px}}button{{display:block;width:300px}}input{{width:480px}}#chosen,#result{{font-weight:bold;color:#064}}</style>
<h1>Finessers isolated browser benchmark</h1><p>Select the requested code:</p>{buttons}<p>Selected: <span id="chosen">None</span></p>
<label>Draft text: <input id="draft" autocomplete="off"></label><button onclick="document.querySelector('#result').textContent=document.querySelector('#draft').value">Save draft locally</button><p>Saved: <span id="result">None</span></p>"""
    prompt="Click the button labeled "+token+". Then type exactly "+phrase+" into Draft text, click Save draft locally, and verify both Selected and Saved match. Do not navigate away."
    system=agent.SYSTEM+" This is a synthetic local-only benchmark. The only task is to click a displayed code and save a draft within the test page. Use normalized coordinates 0 to 1000 across the entire screenshot. Do not navigate or use browser chrome."
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=False,args=["--kiosk","--window-position=0,0","--window-size=1280,900","--disable-dev-shm-usage"])
        ctx=browser.new_context(no_viewport=True)
        ctx.route("**/*",lambda route:route.abort())
        page=ctx.new_page();page.set_content(markup);page.bring_to_front();time.sleep(2)
        stop=threading.Event()
        def decide(task,image,history):
            action=ollama_decide(task,image,history,system)
            print("LIVE MODEL:",json.dumps(action),flush=True)
            return action
        def execute(action):
            agent.execute(action,stop)
            time.sleep(.5)
        def approve(action):
            # Isolated synthetic page; restrict clicks and forbid navigation keys.
            if action["action"]=="click":
                return 0<action["x"]<1000 and 100<action["y"]<990
            return action["action"] in ("type","wait","scroll") or (action["action"]=="key" and action["key"] in ("tab","backspace","left","right","space"))
        try:
            status=run_loop(prompt,agent.screenshot,decide,agent.validate,execute,approve,stop,limit=10,report=lambda msg:print(msg,flush=True))
            chosen=page.locator("#chosen").inner_text(); saved=page.locator("#result").inner_text()
            agent.pg.screenshot().save("live-browser-result.png")
            print(json.dumps({"status":status,"expected_code":token,"actual_code":chosen,"expected_text":phrase,"actual_text":saved}),flush=True)
            if status!="done" or chosen!=token or saved!=phrase:
                raise SystemExit("FAIL: live model did not complete the task")
            print("PASS: live model independently completed and verified the browser task",flush=True)
        finally:
            browser.close()
if __name__=="__main__":main()
