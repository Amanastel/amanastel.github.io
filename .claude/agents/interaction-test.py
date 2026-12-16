import json,sys
from playwright.sync_api import sync_playwright
A=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8766/index.html'
def run(pg,name,touch,w,h):
    res={}; errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
    pg.goto(URL); pg.wait_for_timeout(4500)
    act=(lambda sel: pg.tap(sel)) if touch else (lambda sel: pg.click(sel))
    def into(sel):
        pg.evaluate("(s)=>{const e=document.querySelector(s);const r=e.getBoundingClientRect();window.scrollTo(0,r.top+scrollY-innerHeight*0.45)}",sel); pg.wait_for_timeout(1500)
    ev=lambda js: pg.evaluate(js)
    res['hero entrance finished']=ev("getComputedStyle(document.querySelector('.hero__copy')).visibility==='visible' && [...document.querySelectorAll('.hero__title .wi')].every(e=>Math.abs(new DOMMatrix(getComputedStyle(e).transform).m42)<1)")
    res['3D scene running']=ev("document.documentElement.classList.contains('has-webgl')")
    # hero pulse + drag
    act('.hero__pulse'); pg.wait_for_timeout(200); res['hero: Send a task pulses scene']=ev("document.querySelector('#scene-caption').classList.contains('is-fired')")
    box=pg.locator('#hero-stage').bounding_box(); cx=box['x']+box['width']*0.2; cy=box['y']+box['height']*0.25
    if touch:
        c=pg.context.new_cdp_session(pg)
        c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy}]})
        for i in range(1,9): c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx+i*14,'y':cy}]})
        res['hero: graph follows a finger drag']=ev("document.querySelector('#hero-stage').classList.contains('is-dragging')")
        c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    else:
        pg.mouse.move(cx,cy); pg.mouse.down(); pg.mouse.move(cx+120,cy,steps=8)
        res['hero: graph follows a mouse drag']=ev("document.querySelector('#hero-stage').classList.contains('is-dragging')")
        pg.mouse.up()
    pg.wait_for_timeout(300); res['hero: drag releases']=ev("!document.querySelector('#hero-stage').classList.contains('is-dragging')")
    # hero copy stays readable while its buttons are on screen
    into('.hero__actions'); res['hero text readable beside its buttons']=ev("parseFloat(getComputedStyle(document.querySelector('.hero__copy')).opacity)>0.6")
    # facts counted up
    res['stats finished counting']=ev("[...document.querySelectorAll('.facts dd')].map(d=>d.textContent).join(',')")=='4+,45%,99.99%,50+'
    # scene stops (small screens)
    stops=ev("[...document.querySelectorAll('[data-scene-stop]')].filter(e=>e.offsetHeight>0).length")
    if stops:
        for n in ['1','2','4']:
            into(f'[data-scene-stop="{n}"]'); ev("document.querySelector('#scene-caption').classList.remove('is-fired')")
            act(f'[data-scene-stop="{n}"] .scene-stop__btn'); pg.wait_for_timeout(200)
            res[f'scene stage {n}: Send a signal']=ev("document.querySelector('#scene-caption').classList.contains('is-fired')")
    else:
        into('#focus'); ev("document.querySelector('#scene-caption').classList.remove('is-fired')")
        if ev("getComputedStyle(document.querySelector('#scene-caption')).display!=='none'"):
            act('#scene-caption'); pg.wait_for_timeout(200); res['scene chip: Send signal']=ev("document.querySelector('#scene-caption').classList.contains('is-fired')")
    # focus cards
    into('.focus'); pg.evaluate("document.querySelector('.stack').scrollIntoView({block:'end'})"); pg.wait_for_timeout(2600); res['focus cards settled flat']=ev("[...document.querySelectorAll('.focus__item')].every(e=>getComputedStyle(e).transform==='none'&&getComputedStyle(e).opacity==='1')")
    n=ev("document.querySelectorAll('.focus__more').length"); ok=True
    for i in range(n):
        pg.evaluate("(i)=>document.querySelectorAll('.focus__more')[i].scrollIntoView({block:'center'})",i); pg.wait_for_timeout(350)
        (pg.locator('.focus__more').nth(i).tap() if touch else pg.locator('.focus__more').nth(i).click()); pg.wait_for_timeout(150)
        ok=ok and ev(f"!document.querySelector('#focus-where-{i}').hidden")
    res[f'focus cards: all {n} "Where I did this" open']=ok
    # portrait
    into('.portrait'); pg.wait_for_timeout(1500); res['portrait revealed']=ev("(()=>{const m=document.querySelector('.portrait__mask');const c=getComputedStyle(m).clipPath;return (c==='none'||/inset\\(0/.test(c)) && document.querySelector('.portrait__img').naturalWidth>0})()")
    # evaluation card
    into('#evalrun'); pg.wait_for_timeout(4200); res['Pass@5 run plays on arrival']=ev("document.querySelector('#evalrun-state').textContent")=='complete'
    before=ev("document.querySelector('#evalrun-sum').textContent"); act('#evalrun-btn'); pg.wait_for_timeout(300)
    res['Run again restarts']=ev("document.querySelector('#evalrun-state').textContent")=='running'; pg.wait_for_timeout(3600)
    act('[data-view="doc"]'); res['Documented results tab']=ev("!document.querySelector('#evalrun-doc').hidden"); act('[data-view="sim"]'); res['Simulated run tab']=ev("!document.querySelector('#evalrun-sim').hidden")
    # experience
    into('.job__more'); h0=ev("document.documentElement.scrollHeight"); act('.job__more'); pg.wait_for_timeout(500)
    res['experience: Show more expands']=ev("document.querySelector('.job__more').getAttribute('aria-expanded')")=='true' and ev("document.documentElement.scrollHeight")>h0
    into('#timeline'); res['timeline rail fills']=ev("parseFloat(getComputedStyle(document.querySelector('#timeline')).getPropertyValue('--progress'))>0")
    # skills
    into('.skillmap'); pg.evaluate('window.scrollBy(0,400)'); pg.wait_for_timeout(3000); res['skill cards settled']=ev("[...document.querySelectorAll('.skillmap__item')].slice(0,3).every(e=>getComputedStyle(e).transform==='none')")
    # projects
    horiz=ev("document.documentElement.classList.contains('is-horizontal')")
    y=ev("document.querySelector('#projects').getBoundingClientRect().top+scrollY")
    def show(nm):
        if horiz:
            i=['pipe','sdlc','rag','sup','cal','meet'].index(nm); d=ev("document.querySelector('#projects-track').scrollWidth-innerWidth")
            pg.evaluate(f"window.scrollTo(0,{y}+{d}*{i}/5)"); pg.wait_for_timeout(1500)
        else:
            pg.evaluate("(s)=>document.querySelector(s).scrollIntoView({block:'center'})",f'[data-demo={nm}]'); pg.wait_for_timeout(900)
    def vis(nm): return ev(f"(()=>{{const r=document.querySelector('[data-demo={nm}]').getBoundingClientRect();return r.left>=-2&&r.right<=innerWidth+2&&parseFloat(getComputedStyle(document.querySelector('[data-demo={nm}]').closest('.project')).opacity)>0.9}})()")
    show('pipe'); onscr=vis('pipe'); act('[data-demo=pipe] [data-stage="1"]'); c1=ev("document.querySelector('[data-demo=pipe] .demo__cap').textContent").startswith('Knowledge')
    act('[data-demo=pipe] [data-act=run]'); pg.wait_for_timeout(5600); res['demo 1 pipeline: stage select and run']=onscr and c1 and ev("document.querySelectorAll('.pipe__grid i.is-on').length")==60
    show('sdlc'); onscr=vis('sdlc'); act('[data-demo=sdlc] [data-step="2"]'); c1='story' in ev("document.querySelector('[data-demo=sdlc] .demo__cap').textContent").lower()
    act('[data-demo=sdlc] [data-act=run]'); pg.wait_for_timeout(6600); res['demo 2 SDLC: step select and run']=onscr and c1 and ev("document.querySelectorAll('.flow__out li.is-on').length")==4
    show('rag'); onscr=vis('rag'); act('[data-demo=rag] [data-k="4"]'); act('[data-demo=rag] [data-act=run]'); pg.wait_for_timeout(5200); res['demo 3 RAG: choose 4 sources and ask']=onscr and ev("document.querySelectorAll('.rag__docs .is-hit').length")==4 and ev("document.querySelectorAll('.rag__trace .is-on').length")==4
    show('sup'); onscr=vis('sup'); r=[]
    for i in range(3):
        act(f'[data-demo=sup] [data-req="{i}"]'); pg.wait_for_timeout(150); r.append(ev(f"document.querySelector('[data-worker=\"{i}\"]').classList.contains('is-on') && document.querySelector('[data-w=\"{i}\"]').classList.contains('is-on')"))
    res['demo 4 supervisor: all three routes']=onscr and all(r)
    show('cal'); onscr=vis('cal'); act('[data-demo=cal] [data-act=run]'); pg.wait_for_timeout(2800); act('[data-demo=cal] [data-t="45"]'); pg.wait_for_timeout(300)
    res['demo 5 scheduling: schedule, then change travel']=onscr and '11:45' in ev("document.querySelector('[data-demo=cal] .demo__cap').textContent")
    show('meet'); onscr=vis('meet'); act('[data-demo=meet] [data-act=run]'); pg.wait_for_timeout(5600); act('[data-demo=meet] [data-tab="2"]'); pg.wait_for_timeout(200)
    res['demo 6 meeting: play, then open CRM output']=onscr and 'HubSpot' in ev("document.querySelector('.meet__dest').textContent")
    res['all demo buttons re-enabled']=ev("[...document.querySelectorAll('[data-demo] [data-act=run]')].every(b=>!b.disabled)")
    # AI core
    into('#core-stage'); pg.wait_for_timeout(2600)
    res['AI core: running and revealed']=ev("document.documentElement.classList.contains('has-core') && parseFloat(getComputedStyle(document.querySelector('#core-stage')).opacity)>0.95")
    p0=ev("getComputedStyle(document.querySelector('.core__node')).left"); pg.wait_for_timeout(50)
    ok=True
    for i in range(6):
        pg.evaluate("(i)=>document.querySelectorAll('.core__node')[i].scrollIntoView({block:'center'})",i); pg.wait_for_timeout(250)
        (pg.locator('.core__node').nth(i).tap() if touch else pg.locator('.core__node').nth(i).click(force=True)); pg.wait_for_timeout(250)
        ok=ok and ev(f"document.querySelectorAll('.core__node')[{i}].getAttribute('aria-pressed')==='true' && document.querySelector('#core-status').textContent==='Stream {i+1} active' && !document.querySelector('#core-open').hidden")
    res['AI core: all six stream nodes select']=ok
    pg.evaluate("document.querySelector('.core__list').scrollIntoView({block:'center'})"); pg.wait_for_timeout(400)
    act('.core__list [data-core="0"]'); pg.wait_for_timeout(200); res['AI core: project list selects']=ev("document.querySelector('#core-title').textContent")=='AI Task Benchmark Pipeline'
    pg.evaluate("document.querySelector('#core-hit').scrollIntoView({block:'center'})"); pg.wait_for_timeout(400)
    act('#core-hit'); pg.wait_for_timeout(150); res['AI core: tap sends a signal']=ev("document.querySelector('#core-hit').classList.contains('is-fired') && document.querySelector('#core-status').textContent.startsWith('Signal')")
    if not touch:
        bx=pg.locator('#core-stage').bounding_box(); pg.mouse.move(bx['x']+bx['width']*0.12,bx['y']+bx['height']*0.12); pg.mouse.down(); pg.mouse.move(bx['x']+bx['width']*0.32,bx['y']+bx['height']*0.12,steps=6)
        res['AI core: drag turns it']=ev("document.querySelector('#core-stage').classList.contains('is-dragging')"); pg.mouse.up()
    pg.evaluate("document.querySelector('#core-open').scrollIntoView({block:'center'})"); pg.wait_for_timeout(400)
    act('#core-open'); pg.wait_for_timeout(2600)
    res['AI core: Open the demo goes to that project']=ev("(()=>{const r=document.querySelector('[data-demo=pipe]').getBoundingClientRect();return r.top<innerHeight&&r.bottom>0&&r.left<innerWidth*0.6&&r.right>0})()")
    # terminal
    into('#term'); pg.wait_for_timeout(2500); act('#term-keys [data-cmd="agents"]'); pg.wait_for_timeout(250); a=ev("document.querySelectorAll('#term-out .term__repo').length")
    act('.term__list [data-cmd="eval"]'); pg.wait_for_timeout(250)
    pg.fill('#term-input','help'); pg.press('#term-input','Enter'); pg.wait_for_timeout(200)
    res['terminal: shortcut, row and typed command']=a==2 and ev("document.querySelectorAll('#term-out .term__repo').length")==4 and ev("document.querySelectorAll('#term-out .term__echo').length")==3
    pg.wait_for_timeout(1500)
    res['terminal lines printed']=ev("[...document.querySelectorAll('#term .term__line')].every(e=>parseFloat(getComputedStyle(e).opacity)>0.9)")
    # contact + footer
    into('.footer'); pg.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)"); pg.wait_for_timeout(2000)
    res['footer revealed with live clock']=ev("[...document.querySelectorAll('.footer__brand > *, .footer__col, .footer__base')].every(e=>parseFloat(getComputedStyle(e).opacity)>0.9) && /\\d\\d:\\d\\d/.test(document.querySelector('#footer-time').textContent)")
    res['footer links are 44px tall']=ev("[...document.querySelectorAll('.footer a')].every(a=>a.getBoundingClientRect().height>=43.5)")
    act('.footer__col a[href="#skills"]'); pg.wait_for_timeout(2200); res['footer link scrolls to its section']=ev("Math.abs(document.querySelector('#skills').getBoundingClientRect().top)<innerHeight*0.6")
    pg.evaluate("window.scrollTo(0,document.documentElement.scrollHeight)"); pg.wait_for_timeout(1200); act('.footer__top'); pg.wait_for_timeout(2600); res['Back to top']=ev("scrollY<80")
    if w<=760:
        act('#nav-toggle'); pg.wait_for_timeout(600); o=ev("getComputedStyle(document.querySelector('#nav-menu')).visibility==='visible'")
        act('#nav-menu a[href="#projects"]'); pg.wait_for_timeout(2200); res['mobile menu opens and navigates']=o and ev("!document.querySelector('#nav-menu').classList.contains('is-open')") and ev("Math.abs(document.querySelector('#projects').getBoundingClientRect().top)<innerHeight*0.6")
    res['no sideways scroll']=ev('document.documentElement.scrollWidth<=innerWidth')
    res['no script errors']=(len(errs)==0) or errs[:2]
    fails=[k for k,v in res.items() if v is not True]
    print(f"{name}: {len(res)-len(fails)}/{len(res)} passed"); [print('   FAIL',k,'->',res[k]) for k in fails]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=A)
    only=sys.argv[2] if len(sys.argv)>2 else ''
    for name,w,h,touch in [c for c in [('phone 390x844 (touch)',390,844,True),('tablet 820x1180 (touch)',820,1180,True),('desktop 1440x900 (mouse)',1440,900,False)] if only in c[0]]:
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch); pg=ctx.new_page()
        try: run(pg,name,touch,w,h)
        except Exception as e: print(name,'TEST ERROR',str(e)[:300])
    b.close()
