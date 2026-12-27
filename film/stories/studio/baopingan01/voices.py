"""《报平安》谁按了那声铃 · 试剪对白。仅用项目本机 Qwen 预设说话人。"""
from pathlib import Path
import os, json, sys, time, wave
import numpy as np

FILM = Path(__file__).resolve().parents[3]
RAW = FILM/'assets_audio_src/报平安/谁按了那声铃'
CAST = {
    'dad':('Aiden',88,'三十多岁的父亲，普通话，嗓音温暖松弛，正在自己教女儿上电脑课，生活化，有笑意。'),
    'xu':('Serena',97,'二十六岁的年轻女生许满，普通话。贴着电脑麦克风话说得有点急，声音清楚，努力让自己冷静。'),
    'zhou':('Uncle_Fu',137,'四十多岁的男性，在嘈杂的雨中给熟人打电话。普通话，声音有些沙哑，有点着急，干脆利落，说得清楚。'),
    'mom':('Vivian',251,'三十多岁的妈妈，在电话里和熟人说话，普通话，急了但要镇定，咬字清楚，去掉播音腔。'),
    'girl':('Ono_Anna',177,'小女孩，清脆的童声，普通话，和自己的爸爸撒娇，轻松自然。'),
    'boy':('Ryan',417,'少年清亮的男声，用普通话隔着雨大声喊人，很着急。'),
    'hurt':('Aiden',88,'三十多岁的爸爸，普通话，刚刚脱险，喘着气，气息不稳，一边咳一边叫身边的人小心。'),
    'sing':('Aiden',88,'温柔的中低音男声，带着笑意，给女儿轻轻地唱哄睡的童谣，慵懒松弛，慢悠悠，每个字唱半秒，普通话，清唱，旋律平缓，有呼吸感。'),
}
LINES = [
('teacher','dad','今天轮到你找老师的错。你找着了就举手，我回来认。'),
('find','boy','里面有人啊！'),
('hold','hurt','你站上面。手松开，板能撑住。'),
('pull','boy','叔！抓我！'),
('sleeve','hurt','哎哟，你袖子……'),
('old','boy','没事，早就有的。'),
('bag','hurt','书包！书包别落了。'),
('seen','zhou','我看见他了！挨着那个背书包的。老许！他把一只鞋穿手上了，另一只鞋掉下面了。'),
('leave','xu','让他先走。别捡了。'),
('where','girl','你要是在下面呢？'),
('radio','dad','前台听得见。她拿手台叫我。'),
('singplease','girl','你唱着，我做。'),
('hiding','xu','你把黄豆从大黄肚子里掏出来了。藏雨鞋里，怕它冷。'),
('water','xu','叫我姐姐。把电脑给妈妈，马上。展馆下面要进水了！'),
('coach','xu','海风班二十六个孩子。不要走汽车坡道。找领队，快！'),
('police','mom','老周，你那边水到了没有？你先报警，我打给老师。'),
('count','zhou','末排睡着一个，老师把她抱起来了。二十六个，齐！车从上面走了，我站桥边看它走的。'),
('below','zhou','他下楼前把相机递给我了。人没上来。他去拿最后一包照片。里边楼梯刚塌了，桥也断了。我隔着玻璃喊，他听不见。'),
('missing','zhou','我还在找一个十四岁的孩子，下午走丢的，没进海风班名单。蓝包，橘袖箍。老许说看见就给我拍一张。'),
('lamp','zhou','我看见灯亮了。你等一下。'),
('empty','zhou','没人。两边都空了。卖冰棍的也在我这头。'),
('again','mom','老周，你把话再说一遍。'),
('bus','zhou','我刚刚跟车上老师通完话。人不在！相机还在我手里呢。'),
('clock','zhou','收银台那块钟跟叫号机是一个钟。我今早一起对过。'),
('wall','zhou','梯子去年拆了。我还帮他们糊过这面墙。'),
('two','zhou','末两张我拍的。他把机器给我才下的梯。'),
('cabinet','zhou','在。我俩上午抬坏了一只。'),
('lift','zhou','周哥，举高点！'),
('yes','dad','好！'),
('hello','mom','喂？后面有人吗？'),
('tap','mom','老许就爱这么敲。他进暗房怕人开灯，先敲三下。'),
('other','zhou','对岸就他一个。背着包，往西边车站走。'),
('west','zhou','我先往西边看。蓝包在那边，东窗隔着玻璃看不清。'),
('stay','xu','周叔，别跟着它走。你站在能同时拍到两边的位置。'),
('turn','zhou','那我留在桥头。车已经在掉头了。'),
('wait','zhou','先别按，他还隔着两道玻璃。出来才听得见。'),
('waterq','xu','他脚底下有水吗？'),
('dry','zhou','他站的是连廊上层。下面积水，上面还是干的。往回到东窗口六七米。我看得见他鞋底。'),
('line','mom','板子旁边就印着，站在黄线外，抬起取件。他不用下去。'),
('mute','xu','妈妈，关麦。周叔，盯住孩子。不要让他再往西。'),
('twice','mom','我没按第二下。'),
('one','xu','这不是第二条线。'),
('report','zhou','这孩子不是海风班的。我先把图交给失踪人口那边，等他家里来认。'),
('back','dad','喂？这是不是我自己的课啊？怎么现在我成学生了？'),
('thanks','dad','行，谢谢老师。'),
('yellow','dad','给老师唱黄豆啊？我没穿鞋，黄豆今天得住哪儿？'),
('howold','dad','姑娘，你多大了？'),
('years','dad','那比我们满满大十八岁。她长大了不知道什么样。'),
('shoes','dad','那可不行。明天我先带她去换鞋。你也别老让着她，画三只鞋算怎么回事？'),
('laugh','dad','哈哈哈……'),
('s01','sing','留条尾巴在外头。'),('s02','sing','大黄找了一下午，'),('s03','sing','急得咬住自己的手。'),
('s04','sing','小满小满，别笑它。'),('s05','sing','明天你也长大一点点。'),('s06','sing','鞋子小了换一双，'),('s07','sing','旧的留给黄豆住。'),
('s08','sing','下雨啦，下雨啦，'),('s09','sing','两只鞋子两条船。'),('s10','sing','一只坐着小黄豆，'),('s11','sing','一只坐着谁呀？'),
('s12','sing','小满小满，明天你也长大一点点。')
]
def main():
    os.environ.update(HF_HUB_OFFLINE='1',TRANSFORMERS_OFFLINE='1',HF_HUB_DISABLE_TELEMETRY='1',TOKENIZERS_PARALLELISM='false')
    RAW.mkdir(exist_ok=True,parents=True)
    device=os.environ.get('BPA_DEVICE','cpu')
    cpu_lib=FILM/'out/studio/baopingan01/processor'
    if device=='cpu' and (cpu_lib/'torch').is_dir():
        sys.path.insert(0,str(cpu_lib))
    import torch
    torch.set_num_threads(4)
    torch.set_num_interop_threads(1)
    from qwen_tts import Qwen3TTSModel
    path=Path(os.environ['LOCALAPPDATA'])/'Xgram/tts/Qwen3-TTS-12Hz-1.7B-CustomVoice'
    print(torch.__version__,device,flush=True)
    m=Qwen3TTSModel.from_pretrained(str(path),device_map=device,dtype=torch.bfloat16,attn_implementation='sdpa',local_files_only=True)
    if device=='cpu':
        # Load BF16 by memory map, convert individual projections in place. No
        # weight files or shared Python packages are changed by this audition.
        from torch.ao.quantization import default_dynamic_qconfig
        from torch.ao.nn.quantized.dynamic import Linear
        class Compact(torch.nn.Module):
            def __init__(self,layer):
                super().__init__()
                layer.qconfig=default_dynamic_qconfig
                self.op=Linear.from_float(layer.float())
            def forward(self,x):
                return self.op(x.float()).to(x.dtype)
        def compact(mod):
            for key,v in tuple(mod.named_children()):
                if type(v) is torch.nn.Linear and key.endswith('_proj'):
                    setattr(mod,key,Compact(v))
                else:
                    compact(v)
        compact(m.model.talker)
        print('int8 projections', flush=True)
    print('loaded',flush=True)
    for k,person,text in LINES:
        f=RAW/(k+'.wav')
        if f.is_file() or (len(sys.argv)>1 and k not in sys.argv[1:]): continue
        speaker,seed,style=CAST[person]
        seed=int(os.environ.get('BPA_SEED',seed))
        torch.manual_seed(seed)
        start=time.time()
        with torch.inference_mode():
            y,sr=m.generate_custom_voice(text=text, language='Chinese',speaker=speaker,instruct=style,max_new_tokens=212 if person=='sing' else min(270,42+len(text)*6),temperature=.73 if person=='sing' else .71,top_p=.95)
        x=np.asarray(y[0],np.float32).reshape(-1)
        if not np.isfinite(x).all() or len(x)<sr*.23 or max(abs(x))<.001:raise ValueError(k)
        pcm=np.rint(x/max(1.,np.max(abs(x)))*32760).astype('<i2')
        with wave.open(str(f),'wb') as w:
            w.setparams((1,2,sr,0,'NONE',''));w.writeframes(pcm.tobytes())
        data=dict(id=k,text=text,role=person,model=path.name,speaker=speaker,seed=seed,instruct=style,device=device,seconds=round(len(x)/sr,3),t=round(time.time()-start,2))
        f.with_suffix('.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
        print(k, text, data['seconds'],data['t'],flush=True)
if __name__=='__main__':main()
