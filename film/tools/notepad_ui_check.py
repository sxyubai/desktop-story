"""Compare the Win11 Notepad UI with the supplied 150% reference at both window widths."""
from io import BytesIO
from PIL import Image
from studio import FILM, Studio, sync_playwright

OUT=FILM/'out/studio/nt-note'
OUT.mkdir(exist_ok=True,parents=True)
TEXT='这是记事本的字体\n\n这样看着是比较舒服的\n\n你做的视频里的字号字体什么的，都很难受'


def check(p):
    errors=[]
    p.on("pageerror",lambda e:errors.append(e.stack))
    p.set_default_timeout(8000)
    f=Studio(p,['w11'],shoot=True,computers={'w11':{'os':'w11','theme':'dark','user':'林禾'}}).current()
    f.evaluate("desktop.apps.send('note','launch')")
    p.wait_for_timeout(570)
    win=f.locator('#notepadApp')
    note=f.locator('[data-control="note.input"]')
    def bounds(width,height):
        f.evaluate("""([width,height])=>{
          const l=desktop.saveLayout()
          Object.assign(l.native.find(v=>v.app==='note').geometry,
            {left:'80px',top:'56px',width:width+'px',height:height+'px'})
          desktop.restoreLayout(l)
        }""",[width,height])
        p.wait_for_timeout(470)
    def snap(name):
        note.focus()
        p.keyboard.press('Control+End')
        p.wait_for_timeout(110)
        p.mouse.move(40,40)
        g=win.evaluate("""w=>{
          const r=w.getBoundingClientRect()
          const data={}
          for(const sel of ['.appFullName','.topBar','.np-tools','.np-more','textarea','.np-status','.np-eol','.np-encoding',
            '.actbtns [data-control="note.min"] img','.actbtns [data-control="note.max"] img','.actbtns [data-control="note.close"] img']){
            const v=w.querySelector(sel),q=v.getBoundingClientRect(),s=getComputedStyle(v)
            data[sel]=[q.x-r.x,q.y-r.y,q.width,q.height].map(n=>Math.round(n*1.5))
          }
          const e=w.querySelector('textarea'),s=getComputedStyle(e),c=document.createElement('canvas').getContext('2d')
          c.font=s.font
          return {data,font:s.font,fontName:s.fontFamily,pad:s.padding,line:s.lineHeight,color:s.color,bg:s.backgroundColor,
                  clipped:[...w.querySelectorAll('.np-status button')].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.className),
                  width:c.measureText('这是记事本的字体').width*1.5}
        }""")
        print(name,g,flush=True)
        p.screenshot(path=OUT/(name+'.png'),clip=win.bounding_box(),caret='initial')
        return g
    bounds(1428,782)
    note.fill(TEXT.split('\n')[0])
    g=snap('wide')
    bounds(425.333,349.333)
    note.fill(TEXT)
    s=snap('narrow')
    for v in (s,g):
        assert abs(v['width']-176)<2,v
        assert v['pad']=='16px' and abs(float(v['line'][:-2])-18.667)<.1
        assert abs(v['data']['textarea'][1]-110)<=1
        assert abs(v['data']['.np-status'][3]-48)<=1
        assert v['color']=='rgb(255, 255, 255)' and v['bg']=='rgb(39, 39, 39)'
        assert not v['clipped'],v['clipped']
        for key,box in v['data'].items():
            if 'actbtns' in key:
                assert 14<=box[2]<=22 and box[2]==box[3],(key,box)
    assert abs(s['data']['.appFullName'][2]-239)<=1 and abs(g['data']['.appFullName'][2]-358)<=1
    assert g['data']['.np-more'][2]==0 and s['data']['.np-more'][2]>0
    assert win.locator('.appFullName').inner_text()==TEXT.split('\n')[0]
    assert win.locator('.appFullName').get_attribute('data-dirty')=='true'
    assert win.locator('.np-count').inner_text()==f'{len(TEXT)} 个字符'
    assert win.locator('.np-where').inner_text()==f"行 5，列 {len(TEXT.splitlines()[-1])+1}"
    def click(id):
        f.locator('[data-control="note.'+id+'"]:visible').first.click()
    def state():
        return f.evaluate("desktop.apps.send('note','state')")
    def value(key):
        return win.locator('.np-'+key).inner_text()
    def shot(name):
        p.screenshot(path=OUT/(name+'.png'),clip=win.bounding_box(),caret='initial')
    def buttons(name):
        p.mouse.move(45,150)
        p.wait_for_timeout(240)
        controls=win.locator('.actbtns')
        assert controls.evaluate("n=>[...n.children].map(b=>[b.offsetWidth,b.offsetHeight])")==[[46,28]]*3
        raw=controls.screenshot(path=OUT/(name+'.png'))
        marks=Image.open(BytesIO(raw)).convert('L').point(lambda x:255 if x>105 else 0)
        # Locator captures round the source rect outward in CSS pixels at 150%.
        assert abs(marks.width-207)<=2 and abs(marks.height-42)<=2,marks.size
        for i in range(3):
            tile=marks.crop((i*69,0,(i+1)*69,42))
            x,y,r,b=tile.getbbox()
            assert 13<=r-x<=17 and 24<=x<=29,(name,i,tile.getbbox())
            assert (1<=b-y<=2 if i==0 else 13<=b-y<=17),(name,i,tile.getbbox())
        return marks.crop((69,0,138,42)).tobytes()
    single=buttons('controls-normal')
    before=win.bounding_box()
    click('max')
    p.wait_for_timeout(650)
    assert win.get_attribute('data-size')=='full'
    assert abs(win.locator('.toolbar').first.bounding_box()['height']-32)<1
    assert buttons('controls-full')!=single
    click('max')
    p.wait_for_timeout(650)
    assert win.get_attribute('data-size')!='full'
    assert all(abs(win.bounding_box()[k]-v)<1 for k,v in before.items()),(before,win.bounding_box())
    buttons('controls-restored')
    note.focus()
    p.keyboard.press('Control+End')
    assert len(TEXT)==41 and value('where')=='行 5，列 20'
    p.keyboard.press('Shift+Home')
    assert value('where')=='行 5，列 1' and value('count')=='19 / 41 个字符'
    shot('selection')
    click('status.count')
    click('menu.all')
    f.wait_for_function("document.querySelector('.np-count').textContent==='41 / 41 个字符'")
    click('status.where')
    f.locator('[data-control="note.goto.line"]').fill('3')
    click('goto.ok')
    assert value('where')=='行 3，列 1'
    p.keyboard.press('Control+=')
    assert value('zoom')=='110%' and state()['zoom']==110
    assert abs(float(note.evaluate('n=>getComputedStyle(n).fontSize')[:-2])-16.133)<.02
    p.keyboard.press('Control+0')
    assert value('zoom')=='100%'
    note.hover()
    p.keyboard.down('Control')
    p.mouse.wheel(0,-110)
    p.keyboard.up('Control')
    f.wait_for_function("document.querySelector('.np-zoom').textContent==='110%'")
    click('status.zoom')
    click('menu.zoomOut')
    assert value('zoom')=='100%'
    click('view')
    f.locator('[data-control="note.menu.zoom"]').hover()
    click('menu.zoomIn')
    assert value('zoom')=='110%'
    click('status.zoom')
    click('menu.zoomReset')
    click('view')
    click('menu.status')
    assert not win.locator('.np-status').is_visible() and not state()['status']
    click('view')
    click('menu.status')
    assert win.locator('.np-status').is_visible()
    note.fill('席卡'*52)
    click('view')
    click('menu.wrap')
    assert not state()['wrap'] and note.evaluate('x=>x.scrollWidth>x.clientWidth')
    click('view')
    click('menu.wrap')
    assert state()['wrap'] and note.evaluate('x=>x.scrollWidth<=x.clientWidth+1')
    note.fill('两张')
    click('format.heading.arrow')
    shot('headings')
    for i in range(1,7):
        if i>1:click('format.heading')
        click('menu.h'+str(i))
        assert note.input_value()=='#'*i+' 两张'
    click('format.heading')
    click('menu.body')
    assert note.input_value()=='两张'
    note.fill('林建平\n姚庆山')
    note.select_text()
    click('format.list')
    click('menu.numbers')
    assert note.input_value()=='1. 林建平\n2. 姚庆山',note.input_value()
    click('format.list.arrow')
    click('menu.indent')
    assert note.input_value()=='    1. 林建平\n    2. 姚庆山'
    click('format.list')
    click('menu.outdent')
    click('format.list')
    click('menu.bullets')
    assert note.input_value()=='- 林建平\n- 姚庆山'
    note.fill('# 两张\n\n这是**两张**，<img title="test">')
    click('status.format')
    assert win.locator('.np-preview h1').inner_text()=='两张'
    assert win.locator('.np-preview strong').inner_text()=='两张'
    assert not win.locator('.np-preview img').count()
    shot('markdown')
    click('status.format')
    assert note.is_visible() and not state()['formatted']
    note.fill('林禾🙂\n新娘爸爸')
    p.keyboard.press('Control+End')
    p.keyboard.press('Shift+Home')
    assert value('count')=='4 / 8 个字符'
    click('format.more')
    shot('more')
    click('menu.bold')
    assert note.input_value()=='林禾🙂\n**新娘爸爸**'
    p.keyboard.press('Control+z')
    assert note.input_value()=='林禾🙂\n新娘爸爸'
    f.evaluate("""()=>{desktop.files.write('D:/主桌.txt','女方主桌 · 席卡\\r\\n\\r\\n林建平    新娘爸爸\\r\\n方　琴    新娘妈妈\\r\\n姚庆山    新娘爸爸')
               desktop.apps.send('note','open',{path:'D:/主桌.txt'})}""")
    f.locator('[data-control="note.confirm.discard"]').click()
    p.wait_for_timeout(400)
    assert win.locator('.appFullName').inner_text()=='主桌.txt'
    assert win.locator('.appFullName').get_attribute('data-dirty')=='false'
    assert win.locator('.np-eol').inner_text().startswith('Windows')
    snap('seating')
    p.keyboard.press('Backspace')
    assert win.locator('.appFullName').get_attribute('data-dirty')=='true'
    p.keyboard.press('Control+s')
    assert win.locator('.appFullName').get_attribute('data-dirty')=='false'
    content=note.input_value()
    def filebytes():
        return bytes(f.evaluate("Array.from(desktop.files.read('D:/主桌.txt'))"))
    def reopen():
        f.evaluate("desktop.apps.send('note','open',{path:'D:/主桌.txt'})")
        assert note.input_value()==content and not state()['dirty']
    for i,(name,end) in enumerate([('LF','\n'),('CR','\r'),('CRLF','\r\n')],1):
        click('status.eol')
        click('menu.eol.'+str(i%3))
        assert state()['dirty'] and state()['eol']==name
        p.keyboard.press('Control+s')
        assert filebytes()==content.replace('\n',end).encode()
        reopen()
        assert state()['eol']==name
    for i,(name,charset) in enumerate([('UTF-8 BOM','utf8'),('UTF-16 LE','utf-16le'),('UTF-16 BE','utf-16be'),('UTF-8','utf8')],1):
        click('status.encoding')
        click('menu.encoding.'+str(i%4))
        assert state()['dirty'] and value('encoding')==name
        p.keyboard.press('Control+s')
        expected=('' if name=='UTF-8' else '\ufeff')+content.replace('\n','\r\n')
        assert filebytes()==expected.encode(charset)
        reopen()
        assert state()['encoding']==name
    click('status.zoom')
    click('menu.zoomIn')
    click('status.eol')
    click('menu.eol.1')
    p.keyboard.press('Control+Home')
    p.keyboard.press('Shift+End')
    snapshot=f.evaluate('desktop.notepad.snapshot()')
    f.evaluate("doc=>desktop.notepad.restore(doc)",snapshot)
    assert state()['dirty'] and state()['zoom']==110 and state()['eol']=='LF'
    assert note.evaluate('n=>n.value.slice(n.selectionStart,n.selectionEnd)')==content.splitlines()[0]
    shot('resume')
    click('tab.add')
    assert state()['tab']==1 and state()['tabCount']==2 and not state()['dirty']
    assert note.input_value()=='' and value('count')=='0 个字符'
    note.fill('明早走东门')
    p.keyboard.press('Control+End')
    click('status.encoding')
    click('menu.encoding.1')
    tabs=f.evaluate('desktop.notepad.snapshot()')
    shot('two-tabs')
    assert not win.locator('.np-status').evaluate('n=>[...n.children].filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.className)')
    click('tab.back')
    assert state()['tab']==0 and state()['eol']=='LF' and value('zoom')=='110%'
    assert note.evaluate('n=>n.value.slice(n.selectionStart,n.selectionEnd)')==content.splitlines()[0]
    click('tab.forward')
    assert note.input_value()=='明早走东门' and value('where')=='行 1，列 6'
    assert value('encoding')=='UTF-8 BOM'
    click('tab.close')
    click('confirm.cancel')
    assert state()['tabCount']==2 and note.input_value()=='明早走东门'
    click('tab.close')
    click('confirm.discard')
    assert state()['tabCount']==1 and state()['tab']==0 and note.input_value()==content
    f.evaluate('doc=>desktop.notepad.restore(doc)',tabs)
    bounds(1100,525)
    assert state()['tabCount']==2 and state()['tab']==1 and note.input_value()=='明早走东门'
    click('tab.0')
    assert note.input_value()==content
    click('tab.1')
    assert note.input_value()=='明早走东门'
    shot('wide-tabs')
    click('close')
    click('confirm.discard')
    click('confirm.cancel')
    assert state()['dirty'] and state()['tabCount']==1 and note.input_value()==content
    print('PASS independent tab drafts, transitions, cursor, modified bytes, close/cancel and restore',flush=True)
    print('PASS selection, goto, keyboard/wheel/menu zoom, plain text/Markdown, 3 EOLs × 4 encodings, session',flush=True)
    assert not errors,errors
    print('PASS Win11 Notepad narrow/wide, measured font, caption, cursor, character count, file save',flush=True)


if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='msedge')
        try:
            check(b.new_page(viewport={'width':1708,'height':960},device_scale_factor=1.5,
                  color_scheme='dark',locale='zh-CN',service_workers='block'))
        finally:
            b.close()
