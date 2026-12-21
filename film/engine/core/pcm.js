// Read original PCM metadata without decoding or resampling at the browser's output rate.
window.inspectPCM=function(bytes,bins=0,range=null){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const word=i=>view.getUint16(i,true),uint=i=>view.getUint32(i,true)
  const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4))
  if(bytes.length<12||tag(0)!=='RIFF'||tag(8)!=='WAVE')throw Error('无法识别 WAV 文件头')
  const end=uint(4)+8
  if(end>bytes.length)throw Error('WAV 文件不完整')
  let format,length,offset
  for(let i=12;i<end;){
    if(end-i<8)throw Error('WAV 数据块不完整')
    const type=tag(i),size=uint(i+4),start=i+8
    if(size>end-start)throw Error('WAV 数据块越界')
    if(type==='fmt '){
      if(format||size<16||word(start)!==1)throw Error('仅支持标准 PCM WAV')
      const channels=word(start+2),sampleRate=uint(start+4),bits=word(start+14)
      const align=word(start+12)
      if(!channels||!sampleRate||![8,16,24,32].includes(bits)||align!==channels*bits/8||
         uint(start+8)!==sampleRate*align)throw Error('WAV 格式字段不一致')
      format={channels,sampleRate,bits,align}
    }
    if(type==='data'){
      if(length!==undefined)throw Error('暂不支持多个音频数据块')
      offset=start;length=size
    }
    i=start+size+(size%2)
  }
  if(!format||!length||length%format.align)throw Error('缺少完整的 PCM 音频帧')
  const {channels,sampleRate,bits,align}=format,frames=length/align
  const result={channels,sampleRate,bits,frames,seconds:frames/sampleRate}
  if(bins){
    if(!Number.isInteger(bins)||bins<1||bins>2048)throw Error('无效的波形宽度')
    const peaks=Array(bins).fill(0)
    let first=0,last=frames
    if(range!==null){
      if(!Array.isArray(range)||range.length!==2||!range.every(Number.isFinite)||
         range[0]<0||range[1]>result.seconds)throw Error('音频区间越界')
      first=Math.round(range[0]*sampleRate);last=Math.round(range[1]*sampleRate)
      if(last<=first)throw Error('请选择至少一帧音频')
    }
    for(let f=first;f<last;f++){
      const bin=Math.floor((f-first)*bins/(last-first))
      for(let c=0;c<channels;c++){
        const pos=offset+f*align+c*bits/8
        const sample=bits===8?view.getUint8(pos)-128:bits===16?view.getInt16(pos,true):
          bits===24?(view.getInt8(pos+2)<<16)|view.getUint16(pos,true):view.getInt32(pos,true)
        peaks[bin]=Math.max(peaks[bin],Math.abs(sample)/2**(bits-1))
      }
    }
    result.peaks=peaks
  }
  return result
}
