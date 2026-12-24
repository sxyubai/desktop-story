"""Serve the local Win11React_CN build in an isolated Playwright context."""
import mimetypes
from urllib.parse import unquote, urlsplit

from studio_paths import FILM

ROOT = FILM.parent / "references/clone/win11-clone-cn/build"
ORIGIN = "https://win11.xgram.invalid"


def mount(ctx, *, isolated=True, origin=ORIGIN):
    if not (ROOT / "index.html").is_file():
        raise FileNotFoundError(ROOT / "index.html")

    def serve(route):
        url = urlsplit(route.request.url)
        if (url.scheme, url.netloc) != ("https", urlsplit(origin).netloc):
            return route.abort()
        path = (ROOT / (unquote(url.path).lstrip("/") or "index.html")).resolve()
        if not path.is_relative_to(ROOT.resolve()) or not path.is_file():
            return route.fulfill(status=404, body="")
        mime = {".js":"text/javascript", ".css":"text/css", ".json":"application/json"}
        route.fulfill(path=path, content_type=mime.get(path.suffix) or
                      mimetypes.guess_type(path.name)[0] or "application/octet-stream")

    if isolated:
        ctx.route("**/*", lambda route: route.abort())
    ctx.route(origin + "/**", serve)
    ctx.add_init_script("""
      if(location.origin==='https://win11.xgram.invalid'){
        localStorage.setItem('locked','false')
        localStorage.setItem('wps','1')
        localStorage.setItem('i18nextLng','zh')
        localStorage.setItem('taskbar-align','left')
        localStorage.setItem('closeAbout','true')
        localStorage.setItem('desktop',JSON.stringify(['此电脑','回收站','文件资源管理器','Microsoft Edge','记事本']))
        localStorage.setItem('taskbar',JSON.stringify(['文件资源管理器','Microsoft Edge','设置','记事本']))
        localStorage.setItem('pinned',JSON.stringify(['Microsoft Edge','设置','文件资源管理器','记事本','计算器','终端','任务管理器','邮件','相机']))
      }
    """.replace(ORIGIN,origin))
    return origin + "/"


def ready(page):
    page.locator('.aboutApp .okbtn [data-allow=true]').click()
    page.locator('body[data-theme=dark] .taskbar').wait_for()
    page.add_script_tag(path=str(ROOT.parents[3]/"film/site/ping/desktop.js"))
    page.add_style_tag(content="""
      /* Hidden windows can extend below the workspace. Never scroll the whole
         desktop when focus moves. Explorer panes keep their own scrollbars. */
      .App .appwrap .desktop {overflow:clip!important}
      .dskApp[data-demo],.taskDate > * {display:none!important}
      .taskDate::after {content:attr(data-clock);white-space:pre;text-align:right;font-size:12px}
      .floatTab[data-hide] {
        transition-property:transform,visibility!important;
        transition-timing-function:cubic-bezier(.2,.7,.2,1),linear!important;
        transition-duration:var(--open-time,190ms),0s!important;
        transform-origin:center!important;
      }
      .floatTab[data-hide=true] {
        visibility:hidden;transform:scale(.962)!important;
        transition:none!important;
      }
      .floatTab[data-hide=false] {opacity:1!important}
      .floatTab[data-max=false][data-size=full] {top:0!important}
      .floatTab[data-max=false][data-hide=false] {
        visibility:hidden;
        transform:translate(var(--to-x,0px),var(--to-y,65vh)) scale(.06)!important;
        transition-duration:140ms,0s!important;
        transition-delay:0s,140ms!important;
        transition-timing-function:cubic-bezier(.55,0,1,.5),linear!important;
      }
    """)
    page.evaluate("""()=>{
      const names={STARTOGG:'start',STARTSRC:'search',WIDGTOGG:'widgets',EXPLORER:'files',MSEDGE:'browser',
        SETTINGS:'settings',NOTEPAD:'note',CALNTOGG:'clock',PANETOGG:'panel'}
      for(const [key,name] of Object.entries(names)){
        const node=document.querySelector('.taskbar [data-action="'+key+'"]')
        if(node) node.dataset.control='task.'+name
      }
      for(const node of document.querySelectorAll('.dskApp')){
        const icon=node.querySelector('[data-action]')
        if(icon) icon.dataset.control='desktop.'+(names[icon.dataset.action]||icon.dataset.action.toLowerCase())
      }
      function tidy(){
        for(const node of document.querySelectorAll('.dskApp'))
          node.toggleAttribute('data-demo',node.textContent.trim()==='Buy me a coffee')
        const clock=document.querySelector('.taskDate'),now=new Date()
        const hour=String(now.getHours()).padStart(document.body.dataset.taskAlign==='center'?2:1,'0')
        if(clock) clock.dataset.clock=hour+':'+String(now.getMinutes()).padStart(2,'0')
          +'\\n'+now.toLocaleDateString('zh-CN')
      }
      tidy()
      setInterval(tidy,1000)
      for(const win of document.querySelectorAll('.floatTab[data-hide]')){
        new MutationObserver(()=>{
          if(win.dataset.hide==='true'){
            win.style.setProperty('--open-time','190ms')
          }else if(win.dataset.max==='false'){
            const icon=Array.from(document.querySelectorAll('.tsbar [value]'))
              .find(item=>item.getAttribute('value')+'App'===win.id)
            if(!icon)return
            const r=icon.getBoundingClientRect()
            win.style.setProperty('--to-x',r.left+r.width/2-win.offsetLeft-win.offsetWidth/2+'px')
            win.style.setProperty('--to-y',r.top+r.height/2-win.offsetTop-win.offsetHeight/2+'px')
            win.style.setProperty('--open-time','220ms')
          }
        }).observe(win,{attributes:true,attributeFilter:['data-max','data-hide']})
      }
    }""")
