# Studio 本地素材

将自己准备好的素材放在这个目录或其子目录，用剧本中的 `{"importAsset":{"source":"文件名","destination":"C:/虚拟目录/文件名"}}` 显式导入到当前虚拟机。目标目录须存在，同名文件不会被覆盖。导入后由虚拟文件系统管理，删除、移动和传输不会改动原始素材。

支持 PNG、JPG、JPEG、WebP、BMP、GIF、WAV、MP3、FLAC、OGG、MP4、WebM、M4V、PDF、DOCX、XLSX、CSV、TXT、MD、SRT、JSON 和 LOG。导入上限 64 MiB。PDF、DOCX 和 XLSX 预览上限 24 MiB，后两种解压后上限 80 MiB。视频和音频解码取决于本机 Edge 支持的编码。
