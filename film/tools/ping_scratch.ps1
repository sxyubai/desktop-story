# Temporary voices for episode three. Run in Windows PowerShell.
Add-Type -AssemblyName System.Speech
$dir=Join-Path $PSScriptRoot '../out/ping/series'
New-Item -ItemType Directory -Force $dir | Out-Null
function Write-ScratchLine($name,$voice,$rate,$line){
  $speaker=New-Object System.Speech.Synthesis.SpeechSynthesizer
  try {
    $speaker.SelectVoice("Microsoft $voice")
    $speaker.Rate=$rate
    $speaker.SetOutputToWaveFile((Join-Path $dir "$name.wav"))
    $speaker.Speak($line)
  } finally { $speaker.Dispose() }
}
Write-ScratchLine 'test' 'Yaoyao' -2 '听得出来我哭过吗？'
Write-ScratchLine 'hello' 'Kangkang' -3 '喂？听得见吗？'
Write-ScratchLine 'outside' 'Kangkang' 0 '周遥叫我来搬，开下门。'
$lyrics=@('留条尾巴在外头。','大黄找了一下午，','急得咬住自己的手。','小满小满，别笑它，','明天你也长大一点点。','鞋子小了换一双，','旧的留给黄豆住。','下雨啦，下雨啦，','两只鞋子两条船。','一只坐着小黄豆，','一只坐着谁呀？','小满，小满，','明天长大一点点。')
for ($i=0;$i -lt $lyrics.Length;$i++) {Write-ScratchLine "song$i" 'Kangkang' -6 $lyrics[$i]}
