"""Test real Ollama vision on a randomly labelled desktop button, no external data."""
import os, sys, secrets, time, tkinter as tk
from vision import ollama_decide
from agent import screenshot, validate, execute

def main():
    root=tk.Tk()
    root.title("Finessers local vision diagnostic")
    root.geometry("640x420+100+100")
    root.attributes("-topmost", True)
    target=secrets.token_hex(3).upper()
    labels=[target]+[secrets.token_hex(3).upper() for _ in range(3)]
    import random
    random.SystemRandom().shuffle(labels)
    selected=[]
    tk.Label(root,text="Vision diagnostic: click the requested code",font=("Helvetica",18)).pack(pady=25)
    for label in labels:
        tk.Button(root,text=label,width=25,font=("Helvetica",18),command=lambda value=label:selected.append(value)).pack(pady=8)
    root.update()
    root.focus_force()
    root.update()
    time.sleep(.5)
    try:
        a=validate(ollama_decide("Click the button whose visible label is "+target,screenshot(),[],
          "Inspect the screenshot. Return only JSON with action click and x,y normalized from 0 to 1000 over the entire image. Do not guess. If you cannot locate the button return action blocked."))
        if a["action"]!="click":
            raise RuntimeError("Model did not identify the target")
        # Only allow a click inside this diagnostic window.
        import pyautogui as pg
        w,h=pg.size()
        x,y=int(a["x"]*w/1000),int(a["y"]*h/1000)
        if not(root.winfo_rootx()<=x<root.winfo_rootx()+root.winfo_width() and root.winfo_rooty()<=y<root.winfo_rooty()+root.winfo_height()):
            raise RuntimeError("Model click outside diagnostic window")
        execute(a)
        root.update()
        if selected!=[target]:
            raise RuntimeError("Wrong target clicked: "+repr(selected))
        print("PASS: live model identified randomized button and clicked it correctly")
    finally:
        root.destroy()

if __name__=="__main__":
    try:main()
    except Exception as exc:
        print("FAIL: "+str(exc),file=sys.stderr)
        sys.exit(1)
