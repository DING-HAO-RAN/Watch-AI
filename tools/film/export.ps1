$font = ($env:WINDIR.Replace('\','/').Replace(':','\:')) + '/Fonts/msyh.ttc'
$note = "drawtext=fontfile='$font':text='麦克风需接入语音转写服务':fontcolor=0xacc7e0:fontsize=32:x=1026:y=845:enable='between(t,45,49.7)'"
ffmpeg -y -loglevel error -i .build/film.mp4 -i .build/mix.wav -vf $note -c:v libx264 -preset veryfast -crf 16 -c:a aac -b:a 256k -movflags +faststart dist/WatchAI.mp4
