Add-Type -AssemblyName System.Speech
function Write-PilotVoice($id,$voice,$speed,$line){
$v=New-Object System.Speech.Synthesis.SpeechSynthesizer
$v.SelectVoice("Microsoft $voice")
$v.Rate=$speed
$v.SetOutputToWaveFile((Join-Path $PSScriptRoot "../out/ping/$id.wav"))
$v.Speak($line)
$v.Dispose()
}
Write-PilotVoice mom Huihui -1 '遥遥说，店里那个扫描仪，给他留着。他想把以前那些全班照都扫一遍。你明天去看爸爸，记得带花。'
Write-PilotVoice dad Kangkang -4 '黄豆，黄豆，躲进鞋口。'
Write-PilotVoice off Kangkang 0 '老许，关了。'
Write-PilotVoice fm Yaoyao 2 '今天夜间到明天白天，多云转阴，局部地区有阵雨，偏南风二到三级。'
Write-PilotVoice xu Yaoyao -1 '我当时以为，他明天还会接着唱。'
