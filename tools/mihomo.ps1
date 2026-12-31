param([string]$Abi)
$ErrorActionPreference='Stop'
$version='v1.19.36'
$cache='.build/mihomo'
New-Item -Type Directory -Force $cache,".build/lib/$Abi" | Out-Null
function Get-MihomoAsset($name,$url,$hash){
    $file=Join-Path $cache $name
    if(!(Test-Path -LiteralPath $file)){
        $proxy=[System.Net.WebRequest]::GetSystemWebProxy().GetProxy([uri]$url)
        if($proxy.AbsoluteUri -ne $url){$env:HTTPS_PROXY=$proxy.AbsoluteUri}
        curl.exe -fsSL --retry 2 $url -o "$file.part"
        if($LASTEXITCODE){throw "Download failed: $name"}
        Move-Item -LiteralPath "$file.part" -Destination $file
    }
    if((Get-FileHash $file).Hash -ne $hash){throw "Unexpected Mihomo asset: $name"}
    return $file
}
if($Abi -eq 'armeabi-v7a'){
    $arch='armv7'
    $hash='ed1c3b6199142379de0826dd1b9e2c275662fe5b0769a261370bcd24ffa335a3'
}else{
    $arch='arm64-v8'
    $hash='940699606b2e00110db6190615cac44201b7bc58ad3dac9bf5e0466a112782e2'
}
$name="mihomo-android-$arch-$version.gz"
$file=Get-MihomoAsset $name "https://github.com/MetaCubeX/mihomo/releases/download/$version/$name" $hash
$license=Get-MihomoAsset 'LICENSE' "https://raw.githubusercontent.com/MetaCubeX/mihomo/$version/LICENSE" '3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986'
Copy-Item $license .build/assets/mihomo-LICENSE.txt
$inputStream=[IO.File]::OpenRead((Resolve-Path $file))
$gz=[IO.Compression.GZipStream]::new($inputStream,[IO.Compression.CompressionMode]::Decompress)
$outputStream=[IO.File]::Create("$PWD/.build/lib/$Abi/libmihomo.so")
try{$gz.CopyTo($outputStream)}finally{$outputStream.Dispose();$gz.Dispose()}
