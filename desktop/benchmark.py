"""20 scripted GUI scenarios. Not a live-model benchmark."""
import base64, io, threading, tkinter as tk
from PIL import Image
import agent
from loop import run_loop

def main():
    root=tk.Tk(); root.geometry('600x500+100+100'); root.title('Finessers isolated benchmark')
    entries=[tk.Entry(root,width=36) for _ in range(3)]
    for entry in entries: entry.pack(pady=4)
    check=tk.BooleanVar(root); cb=tk.Checkbutton(root,text='Enable option',variable=check); cb.pack()
    choice=tk.StringVar(root); radios=[tk.Radiobutton(root,text=x,variable=choice,value=x) for x in ('A','B')]
    for r in radios:r.pack()
    lb=tk.Listbox(root,height=4,exportselection=False)
    for x in ('Alpha','Beta','Gamma','Delta'):lb.insert('end',x)
    lb.pack()
    state=tk.StringVar(root); button=tk.Button(root,text='Apply locally',command=lambda:state.set('|'.join(e.get() for e in entries)));button.pack()
    tk.Label(root,textvariable=state).pack()
    root.update();root.focus_force();root.update()
    agent.pg.PAUSE=.04
    def click(widget,dy=None):
        w,h=agent.pg.size(); return {'action':'click','x':1000*(widget.winfo_rootx()+widget.winfo_width()/2)/w,'y':1000*(widget.winfo_rooty()+(widget.winfo_height()/2 if dy is None else dy))/h}
    def typ(s):return {'action':'type','text':s}
    def key(s):return {'action':'key','key':s}
    def reset():
        for e in entries:e.delete(0,'end')
        check.set(False);choice.set('');lb.selection_clear(0,'end');state.set('');root.update()
    def observe():
        root.update();s=agent.screenshot()
        with Image.open(io.BytesIO(base64.b64decode(s))) as im: assert im.width>0 and im.height>0
        return s
    def execute(a):agent.execute(a);root.update()
    e,f,g=entries
    cases=[
      ('name entry',[click(e),typ('Alex')],lambda:e.get()=='Alex'),
      ('email entry',[click(e),typ('alex@example.com')],lambda:e.get()=='alex@example.com'),
      ('phone entry',[click(e),typ('555-0100')],lambda:e.get()=='555-0100'),
      ('currency entry',[click(e),typ('125.50')],lambda:e.get()=='125.50'),
      ('date entry',[click(e),typ('2026-11-30')],lambda:e.get()=='2026-11-30'),
      ('correct typo',[click(e),typ('catx'),key('backspace')],lambda:e.get()=='cat'),
      ('insert text',[click(e),typ('ac'),key('left'),typ('b')],lambda:e.get()=='abc'),
      ('keyboard space',[click(e),typ('A'),key('space'),typ('B')],lambda:e.get()=='A B'),
      ('tab navigation',[click(e),typ('one'),key('tab'),typ('two')],lambda:e.get()=='one' and f.get()=='two'),
      ('two fields',[click(e),typ('First'),click(f),typ('Last')],lambda:e.get()=='First' and f.get()=='Last'),
      ('three fields',[click(e),typ('X'),click(f),typ('Y'),click(g),typ('Z')],lambda:[x.get() for x in entries]==['X','Y','Z']),
      ('enable checkbox',[click(cb)],lambda:check.get()),
      ('toggle checkbox twice',[click(cb),click(cb)],lambda:not check.get()),
      ('choose radio A',[click(radios[0])],lambda:choice.get()=='A'),
      ('choose radio B',[click(radios[1])],lambda:choice.get()=='B'),
      ('change radio choice',[click(radios[0]),click(radios[1])],lambda:choice.get()=='B'),
      ('select list item',[click(lb,lb.bbox(1)[1]+lb.bbox(1)[3]/2)],lambda:lb.curselection()==(1,)),
      ('keyboard list navigation',[click(lb,lb.bbox(1)[1]+lb.bbox(1)[3]/2),key('down')],lambda:lb.curselection()==(2,)),
      ('apply local draft',[click(e),typ('Draft'),click(button)],lambda:state.get()=='Draft||'),
      ('apply complete form',[click(e),typ('A'),click(f),typ('B'),click(g),typ('C'),click(cb),click(button)],lambda:state.get()=='A|B|C' and check.get()),
    ]
    count=0
    for name,actions,verify in cases:
        reset();queue=iter(actions)
        def decide(*args):
            action=next(queue,None)
            return action if action else {'action':'done' if verify() else 'blocked'}
        outcome=run_loop(name,observe,decide,agent.validate,execute,lambda a:True,threading.Event())
        passed=outcome=='done' and verify();count+=passed
        print(f'{"PASS" if passed else "FAIL"}: {name} ({outcome})',flush=True)
    agent.pg.screenshot().save('benchmark.png');root.destroy()
    print(f'{count}/{len(cases)} scripted GUI scenarios passed',flush=True)
    if count!=len(cases):raise SystemExit(1)
if __name__=='__main__':main()
