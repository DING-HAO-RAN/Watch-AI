$audio = if (Test-Path .build/mix.wav) { '.build/mix.wav' } else { 'dist/WatchAI.mp4' }
ffmpeg -y -loglevel error -i .build/film.mp4 -i $audio -i .build/foley.wav -filter_complex '[1:a][2:a]amix=inputs=2:normalize=0,alimiter=limit=0.91:level=false:latency=true[a]' -map 0:v -map '[a]' -c:v copy -c:a aac -b:a 256k -movflags +faststart dist/WatchAI-Motion.mp4
