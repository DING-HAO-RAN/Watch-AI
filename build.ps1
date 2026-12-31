#requires -Version 7
param([string]$Sdk=$env:ANDROID_HOME,[ValidateSet('armeabi-v7a','arm64-v8a')][string]$Abi='armeabi-v7a')
$ErrorActionPreference="Stop"
$PSNativeCommandUseErrorActionPreference=$true
Set-Location $PSScriptRoot
if(!$Sdk){throw 'Set ANDROID_HOME or pass -Sdk'}
$bt="$Sdk/build-tools/35.0.1"
$jar="$Sdk/platforms/android-35/android.jar"
$env:Path="$env:JAVA_HOME/bin;$env:Path"
$env:TEMP="$PWD/.build"
$env:TMP=$env:TEMP
New-Item -ItemType Directory -Force .build,dist,.build/assets/fonts,.build/classes | Out-Null
Copy-Item app/assets/* .build/assets/
foreach($file in 'marked/marked.min.js','katex/dist/katex.min.js','katex/dist/katex.min.css','katex/dist/contrib/mhchem.min.js','dompurify/dist/purify.min.js','@highlightjs/cdn-assets/highlight.min.js','@highlightjs/cdn-assets/styles/github-dark.min.css','mermaid/dist/mermaid.min.js'){
 Copy-Item "node_modules/$file" .build/assets/
}
node -e "const es=require('esbuild');es.buildSync({entryPoints:['node_modules/marked/marked.min.js'],target:'chrome83',format:'iife',minify:true,outfile:'.build/assets/marked.min.js'})"
node tools/build-preview.cjs
& ./tools/mihomo.ps1 -Abi $Abi
Copy-Item node_modules/katex/dist/fonts/*.woff2 .build/assets/fonts/
foreach($lib in 'marked','katex','dompurify','@highlightjs/cdn-assets','mermaid','three'){
 Get-ChildItem "node_modules/$lib/LICENSE*" -File | ForEach-Object {Copy-Item $_.FullName (".build/assets/"+($lib.Split('/')[-1])+"-LICENSE.txt")}
}
& "$bt/aapt2.exe" compile --dir app/res -o .build/res.zip
& "$bt/aapt2.exe" link -I $jar --manifest app/AndroidManifest.xml -o .build/base.apk .build/res.zip
$qr=(Get-ChildItem "$env:GRADLE_USER_HOME/caches/modules-2/files-2.1/com.google.zxing/core/3.5.4" -Filter core-3.5.4.jar -Recurse | Select-Object -First 1).FullName
if(!$qr){throw 'ZXing core 3.5.4 missing'}
javac -encoding UTF-8 --release 11 -classpath "$jar;$qr" -d .build/classes (Get-ChildItem app/src/*.java).FullName
jar cf .build/native.jar -C .build/classes .
java -cp "$bt/lib/d8.jar" com.android.tools.r8.D8 --lib $jar --min-api 30 --output .build .build/native.jar $qr
# Windows aapt2 emits backslashes for nested assets. jar preserves URL separators.
jar uf .build/base.apk -C .build classes.dex -C .build assets -C .build "lib/$Abi/libmihomo.so"
& "$bt/zipalign.exe" -f 4 .build/base.apk .build/aligned.apk
if(!(Test-Path .build/watch.jks)){
 $secret=[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
 Set-Content .build/watch.pass $secret
 keytool -genkeypair -keystore .build/watch.jks -storepass:file .build/watch.pass -alias watch -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Watch AI'
}
$apk=if($Abi -eq 'arm64-v8a'){'dist/WatchAI-arm64.apk'}else{'dist/WatchAI.apk'}
java -jar "$bt/lib/apksigner.jar" sign --ks .build/watch.jks --ks-pass file:.build/watch.pass --out $apk .build/aligned.apk
java -jar "$bt/lib/apksigner.jar" verify --verbose $apk
& "$bt/aapt.exe" dump badging $apk | Select-String 'package:|sdkVersion|launchable'
