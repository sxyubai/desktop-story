from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT
from pathlib import Path
import pypdfium2 as pdf
from PIL import Image
import sys,ast
out=Path('作品/陨星之茫/报平安/制作')
base=out/'报平安_分集配音台本_v02'
if '--proof' in sys.argv:
    doc=pdf.PdfDocument(str(base)+'.pdf')
    print('pages',len(doc))
    sheet=Image.new('RGB',(4*354,464*((len(doc)+3)//4)),'#ccc')
    for j,page in enumerate(doc):
        a=page.render(scale=1).to_pil()
        a.thumbnail((350,460))
        sheet.paste(a,(j%4*354,j//4*464))
        print(j+1,page.get_textpage().get_text_range()[:63])
    sheet.save('film/out/ping/proof2.png')
    if '--split' in sys.argv:
        for title,ids in [('选角单',[0]),('第一集_八月十二号',[0,1,2]),('第二集_他也在找你',[0,3,4,5]),('第三集_报平安',[0,6,7,8])]:
            sub=pdf.PdfDocument.new();sub.import_pages(doc,ids);sub.save(str(out/('配音_'+title+'.pdf')))
    sys.exit()
cues={}
for node in ast.parse(Path('film/out/ping/book.py').read_text(encoding='utf-8-sig')).body:
    if isinstance(node,ast.Expr) and isinstance(node.value,ast.Call) and getattr(node.value.func,'id','')=='cue':
        id,hint,line=[ast.literal_eval(n) for n in node.value.args]
        cues.setdefault(id[:3],(hint,line.replace('／','')))
d=Document()
s=d.sections[0];s.page_width=Inches(8.27);s.page_height=Inches(11.69)
s.left_margin=s.right_margin=Inches(.8);s.top_margin=s.bottom_margin=Inches(.78)
s.header_distance=s.footer_distance=Inches(.34)
roles={
'F':('爸爸·老许','A','CFE6FF','164A82','青叔音，听感 35–42 岁。照相馆老板，温和有耐心，会逗孩子。遇事先哄家人放心。要能轻声清唱，三集用同一个人。'),
'Z':('周恪','B','FFDCD0','883415','中年男声，听感 38–45 岁。周遥的父亲，找儿子六年，心细、多疑。嗓音略哑，越急越压低。“恪”读 kè。'),
'X':('许满','C','C9F0E4','125E54','26 岁，清亮的青年女声。反应快，习惯先把事情办完。听到爸爸时，气息先乱，话还能说稳。'),
'R':('天气播报','C','E3E8EE','3B4D61','成年女声，普通话清楚、稳定，像地方电台的晚间天气预报。许满的演员换成播音腔即可。'),
'C':('小满','D','FFE4ED','903356','8 岁女孩，许满小时候。机灵，爱抢答，忘词又怕丢脸。可找自然的童声或能演童声的演员，别刻意捏嗓。'),
'P':('门外警员','E','E6DEFF','51348C','成年男声。隔着卷帘门劝人放下刀，沉稳、清晰、有分寸，先让里面的人听懂下一步要做什么。'),
'D':('取件人','E','FFEBB5','704803','成年男声。跑最后一趟车，心急，带点日常口音。怕店主听不见，隔着玻璃喊。与警员的语速、口气拉开。')}
def run(p,t,size=12,bold=False,color='172637'):
    r=p.add_run(t);r.font.name='Times New Roman';r.font.size=Pt(size);r.bold=bold;r.font.color.rgb=RGBColor.from_string(color)
    r._element.get_or_add_rPr().rFonts.set(qn('w:eastAsia'),'微软雅黑')
    return r
def para(p,before=0,after=0):
    pf=p.paragraph_format;pf.space_before=Pt(before);pf.space_after=Pt(after);pf.line_spacing=1.0
    return p
def note(t):run(para(d.add_paragraph(),4,5),t,10.5,False,'394C5D')
def title(t,start=False):
    p=para(d.add_paragraph(style='Heading 1'),0,6)
    if start:p.paragraph_format.page_break_before=True
    run(p,t,18,True)
def h(t):run(para(d.add_paragraph(),7,3),t,13,True)
run(para(s.header.paragraphs[0]),'星茫工作室     /     陨星之茫      ·      第一部                                            报平安     /     录音本   02',9,True,'50667C')
p=para(s.footer.paragraphs[0]);p.alignment=1
run(p,'只读右侧黑色大字     ·     灰字是表演提示     ·     方括号只做动作                  ',9,False,'50667C')
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');p._p.append(fld)
def row(k,tag,hint,line='',cast=False):
    name,actor,bg,fg,_=roles[k]
    table=d.add_table(rows=1,cols=2)
    table.autofit=False;table.alignment=WD_TABLE_ALIGNMENT.CENTER
    table.rows[0]._tr.get_or_add_trPr().append(OxmlElement('w:cantSplit'))
    for i,w in enumerate([1.3,5.37]):
        c=table.cell(0,i);table.columns[i].width=c.width=Inches(w)
        c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
        sh=OxmlElement('w:shd');sh.set(qn('w:fill'),bg);c._tc.get_or_add_tcPr().append(sh)
        p=para(c.paragraphs[0],3,2)
        if i==0:
            p.alignment=1;run(p,name,11.5,True,fg)
            p=para(c.add_paragraph(),0,4);p.alignment=1;run(p,tag,9.5,True,fg)
        elif cast:run(p,hint,11)
        else:
            run(p,line,13,True,'111B27')
            run(para(c.add_paragraph(),0,3),hint,10,False,'34485A')
    pp=para(d.add_paragraph());pp.paragraph_format.line_spacing=Pt(4);run(pp,' ',1)
def cue(id,hint=None,line=None):
    a,b=cues.get(id,('',''))
    row('F' if id[0]=='S' else id[0],id,hint or a,line or b)
def scene(t,info):
    title(t,True);note(info)
title('《报平安》选角单   /   建议找 5 位演员')
run(para(d.add_paragraph(),1,4),'全片 7 个有声角色。两人兼配，分开录即可。',13,True)
note('先找 A、B、C 录第一集。第二集加 E，第三集加 D。全员不兼配则需 7 人。以下年龄指声音听感。角色和底色在后面每一集都一致。')
for k,(_,actor,_,_,bio) in roles.items():
    row(k,actor+'   ·   '+dict(F='全三集',Z='第1、2集',X='第2、3集',R='第1集',C='第3集',P='第2集',D='第3集')[k],bio,cast=True)
h('发给演员时怎么分')
note('第一集见第 2–3 页，第二集见第 4–6 页，第三集见第 7–9 页。第一轮只试第 2 页最上面的三条。文件名用录音号加遍次，例如 F01_01.wav。')
note('妈妈、遥哥、GPT 和许满的内心话均用文字呈现。键鼠声、扫描声、门声、回放由后期完成。需要许满代读的消息已单独列出。')

scene('第一集   八月十二号    /    01  七秒','本集共 3 人。A 演爸爸，B 演周恪，C 只录天气播报。第一轮先交下方三条，每条录两遍，分开交，不用自己混成七秒。')
h('照相馆打烊前，爸爸在耳麦里哄女儿')
cue('F01','约 4 秒。轻吸气。第一声像叫小动物，第二声像招它过来。“口”轻落，留着下一句的气。先笑着唱一遍，再边干活边随口哼一遍。')
cue('Z01','约 1.3 秒。叫完名字，等老许抬头，再让他关掉通话。第一遍压着急，第二遍更轻、更短。别吼。')
cue('R01','收音机从开头就在响，约 5 秒。匀速读完整句，尤其读清“到明天白天”。不要自行淡出。')
h('交给后期')
note('三轨叠放。先听见一口气，约第 4 秒停唱，约第 4.6 秒周恪开口。播报越过停唱处，第 7 秒硬切。许满和 GPT 回听时直接用这一条，不另录。')
note('演员交干声，不做电话滤镜或配乐。离麦一掌，头尾各留一秒，优先 WAV 单声道 48 kHz。用手机也可，保留原文件。')
h('02  同一天   /   旧课堂帮助页 · 可跳过')
note('默认用帮助页文字和铃声。只有确认要保留旧教学原声时才录以下两句，首轮不用录。')
cue('F09','对八岁的女儿演示。边指图标边说，等她自己点。','还没下课，有问题就点这个。')
cue('F10','她只顾看自己的音量条。带笑纠正她，录完整句，后期关声。','别光看自己这根绿条。')

scene('第一集   八月十二号    /    03  还差两张','录音顺序按柜台那头的通话排。老许的袖子被周恪攥住。周恪急着找儿子。')
for id in ['F02','Z02','F03','F04','Z03','F05','Z04']:cue(id)
note('许满在电脑上回“嗯”。周恪看到答复，低头看收条。')
cue('Z05')
cue('Z06','看见 0417，先承认她答对了。隔一拍，再侧头看老许。','对。……他自己也知道。')
note('结尾“八月十二号，我儿子叫什么？”从爸爸的 QQ 账号发出。只打字，别读。')

scene('第二集   他也在找你    /    01  四天前','本集共 4 人。A 演爸爸，B 演周恪，C 演许满，E 演门外警员。许满刚把“陈浩”打到 XP 上，周恪发现这个名字与自己手里的答案相同。')
for id in ['Z07','F06','Z08','X01']:cue(id)
h('02  右鞋   /   周恪临时换了问题')
cue('Z09a','脑中浮现儿子穿鞋的画面。话说一半停住，空两秒。','问他，左脚……')
cue('Z09b','想到更可靠的问法。把“右”说清楚，别暗示你已经知道答案。','算了。你问他我给他右鞋里缝过什么。')
cue('X02')
cue('Z10')
note('这里是整场的关键。藏住遥哥第二条消息，先让周恪自己说出“小眉剪”。留一拍，看许满选中那行字。')

scene('第二集   他也在找你    /    02  右鞋（续）','周恪说中了许满没念出的细节，却依然不敢相信。门外已经有人。许满最后一次请他换一个问题。')
for id in ['X03','Z11','X04','Z12','X05','Z13','Z14','P01','Z15']:cue(id)
note('Z15 另留一遍。像当真在跟老搭档约明天的时间。放刀声由后期另加。')
scene('第二集   他也在找你    /    门抬起来了','接上页。周恪刚说完“老许，明天你给我照一张吧”。柜台上传来一声金属轻响，老许才敢动。')
cue('F07')
cue('F08','卷帘门抬到一半，手疼了一下。短短漏一口气，不喊疼。','〔短促吸气，带一点“嘶”声〕')
cue('X06')
h('这一声“爸”怎么录')
note('许满先前一直称呼他“我爸”，像在说另一个人的事。耳机掉下去那一刻，她第一次直接叫他。话筒亮了，没人回答。')
note('第一遍，身子先往前探，声音比自己料想的还轻。第二遍，怕他听不见，抢在脚步声前喊。两个版本都只叫一次，尾部多留两秒安静。')
h('03  他也在找你   /   原声回放')
note('剪辑从第一集 Z02 里取“你现在就报”。许满要核对这句话与“陈浩”上屏的先后，不能让演员重新读一遍。')
h('04  第三十一格   /   原声回放')
note('从本集 Z15 里取“明天你给我照一张吧”。遥哥讲退信、邮票、寻人照片的消息只在 QQ 里出现。留足阅读时间，不录旁白。')
h('本集交件核对')
note('A 老许交 F06–F08。B 周恪交 Z07–Z15，Z09 分 a、b。C 许满交 X01–X06。E 警员交 P01。没有单独的遥哥声轨。')

scene('第三集   报平安    /    03  这一次唱完','本集共 4 人。A 演爸爸，C 演许满，D 演小满，E 演取件人。前两场用文字推进。本场从孩子点下试音开始，许满想让爸爸听不出自己刚哭过。')
cue('X07')
cue('F11')
cue('F12')
cue('X08','22:19:05，正想叫一声爸，听见敲玻璃。只录这口气。','〔吸气，收住〕')
cue('D01','同一时刻，门外。四秒以内，自然地催一声。念清“周遥”“搬”“开下门”，不要喊得像威胁。')
note('门外喊话据第二部听清的三个片段拟录。爸爸的问话和取件声分别保留干轨。许满在第 9 秒关麦，打字“听得见”。')
cue('F13')
cue('F14')
h('开唱前给爸爸的提示')
note('你只知道对面是个帮忙的姑娘。女儿就在旁边等你补完这首歌。尽管今天很累，找调子的时候还是有一点得意。22:19:20 接下页。')
h('给后期')
note('22:18:54–57 是许满的试音，叠两声扫描响。22:19:00 才开双轨。爸爸走本地轨，X08、敲玻璃和 D01 走接收轨。不要把试音混进双轨。')

scene('第三集   报平安    /    儿歌与告别','S01 清唱约 96 秒。爸爸先录一条连续版，给小满空出两处接话。以下分秒是试唱参考，旋律待定。22:20:56 唱完，歌后的问答单独录。')
cue('S01a','00–20 秒。沿用第一集 F01 的吸气和曲调。这一次，终于唱过“口”字。',cues['00–'][1])
cue('S01b','20–42 秒。叫两声小满，像点两下她的鼻子。',cues['20–'][1])
cue('S01c','42–56 秒。唱到这里停下，偏头等她接词。','下一段你编的，你来。')
cue('C01','想了一拍，贴着爸爸小声承认。','我忘了。')
cue('S01d','替她找回拍子。','那我提醒你。下雨啦——')
scene('第三集   报平安    /    接唱与告别','接上一页。爸爸刚提示“下雨啦”，小满想起了自己编的那一句。歌词录音号 S01a 至 S01f 属于同一首歌，整段连起来唱。')
cue('S01e','56–78 秒。轻轻摇着唱，最后一句留给她答。',cues['56–'][1])
cue('C02','“谁呀”尾音还没散就抢答，别冲麦。','我！')
cue('S01f','78–96 秒。笑一声再接，末尾留一点气。',cues['78–'][1])
h('歌停以后   /   对面的姑娘只打字')
cue('F15','随口一问。等屏幕上出现“26”。')
cue('F16','心算一下，回头看自己的女儿。')
cue('F17','看见“她会过得很好的”，把它当作一句真心的祝福收下。')
d.save(str(base)+'.docx')

