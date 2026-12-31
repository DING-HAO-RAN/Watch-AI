package dev.wrist.ai;

import android.content.*;
import android.content.pm.*;
import android.net.*;
import android.provider.Settings;
import java.io.*;
import java.net.*;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

final class Updates {
    private static final String RELEASES="https://github.com/DING-HAO-RAN/Watch-AI/releases/";
    private static final String VERSION="[0-9]{1,8}(\\.[0-9]{1,8}){2}";
    private static final int LIMIT=32*1024*1024;
    private static final AtomicBoolean busy=new AtomicBoolean();
    private final Main host;
    private final SharedPreferences prefs;
    private final ConnectivityManager networks;
    private final PackageInfo local;
    private final File apk;
    private String latest;
    private boolean ready;

    Updates(Main host){
        this.host=host;
        prefs=host.getSharedPreferences("updates",Context.MODE_PRIVATE);
        networks=host.getSystemService(ConnectivityManager.class);
        apk=UpdateFile.file(host);
        try{
            local=host.getPackageManager().getPackageInfo(host.getPackageName(),PackageManager.GET_SIGNING_CERTIFICATES);
        }catch(PackageManager.NameNotFoundException e){throw new IllegalStateException(e);}
        latest=prefs.getString("latest","");
        if(!latest.isEmpty() && !newer(latest,local.versionName)){
            latest="";
            prefs.edit().remove("latest").apply();
            apk.delete();
        }
        ready=!latest.isEmpty() && apk.isFile();
    }

    static boolean newer(String candidate,String current){
        if(!candidate.matches(VERSION))return false;
        String[] a=candidate.split("\\."), b=current.split("\\.");
        for(int i=0;i<3;i++){
            int delta=Integer.parseInt(a[i])-Integer.parseInt(b[i]);
            if(delta!=0)return delta>0;
        }
        return false;
    }

    private boolean auto(){return prefs.getBoolean("auto",true);}
    private void report(String message,boolean working){
        host.js("window.updateState && updateState("+JSONObject.quote(local.versionName)+","+
            JSONObject.quote(latest)+","+auto()+","+ready+","+working+","+JSONObject.quote(message)+","+JSONObject.quote(prefs.getString("checked",""))+")");
    }

    void action(String action){
        if(!busy.compareAndSet(false,true))return;
        host.pool.execute(()->{
            String message="";
            boolean installRequested=false;
            try{
                latest=prefs.getString("latest","");
                ready=!latest.isEmpty() && apk.isFile();
                if(action.equals("toggle")){
                    prefs.edit().putBoolean("auto",!auto()).apply();
                    if(!auto())return;
                    checkRelease(false);
                }else if(action.equals("install")){
                    if(!ready || !valid(apk)){
                        ready=false;
                        apk.delete();
                        message="安装包无效，请重新下载";
                    }else installRequested=true;
                }else if(action.equals("download")){
                    if(!latest.isEmpty() && !ready)download(null);
                }else if(action.equals("check") || (action.equals("resume") && auto())){
                    checkRelease(action.equals("check"));
                }
            }catch(Exception e){
                message=e instanceof SecurityException ? "安装包校验失败" : "更新失败，请检查网络后重试";
            }finally{
                if(message.isEmpty() && auto() && latest.isEmpty()
                        && !prefs.getString("attempt","").equals(prefs.getString("checked","")))
                    message="未能连接 GitHub，请手动重试";
                busy.set(false);
                report(message,false);
                if(installRequested)host.runOnUiThread(this::install);
            }
        });
    }

    private void checkRelease(boolean manual)throws Exception{
        String today=LocalDate.now().toString();
        Network active=networks.getActiveNetwork();
        if(active==null){
            if(manual || !today.equals(prefs.getString("checked","")))throw new IOException();
            return;
        }
        boolean check=manual || !today.equals(prefs.getString("attempt",""));
        if(check){
            report("正在检查 GitHub…",true);
            prefs.edit().putString("attempt",today).apply();
            String version=releaseVersion();
            String next=newer(version,local.versionName)?version:"";
            if(!latest.equals(next)){
                apk.delete();
                ready=false;
                latest=next;
            }
            prefs.edit().putString("latest",latest).putString("checked",today).apply();
        }
        if(!auto() || latest.isEmpty() || ready)return;
        NetworkCapabilities caps=networks.getNetworkCapabilities(active);
        if(caps!=null && caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                && !caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                && (check || !latest.equals(prefs.getString("tried","")))){
            prefs.edit().putString("tried",latest).apply();
            download(active);
        }
    }

    private HttpURLConnection open(URL url,Network network)throws IOException{
        if(!"https".equals(url.getProtocol()))throw new IOException();
        HttpURLConnection c=(HttpURLConnection)(network==null?url.openConnection():network.openConnection(url));
        c.setInstanceFollowRedirects(false);
        c.setUseCaches(false);
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setRequestProperty("User-Agent","Watch-AI/"+local.versionName);
        return c;
    }

    // GitHub's stable release redirect avoids shared anonymous API rate limits.
    private String releaseVersion()throws IOException{
        HttpURLConnection c=open(new URL(RELEASES+"latest"),null);
        try{
            int status=c.getResponseCode();
            String location=c.getHeaderField("Location");
            if(status<300 || status>=400 || location==null)throw new IOException();
            String link=new URL(c.getURL(),location).toString();
            String prefix=RELEASES+"tag/v";
            if(!link.startsWith(prefix))throw new IOException();
            String version=link.substring(prefix.length());
            if(!version.matches(VERSION))throw new IOException();
            return version;
        }finally{c.disconnect();}
    }

    private void download(Network network)throws Exception{
        report("正在下载 v"+latest+"…",true);
        File tmp=new File(host.getCacheDir(),"WatchAI.part.apk");
        String name=android.os.Process.is64Bit()?"WatchAI-arm64.apk":"WatchAI.apk";
        URL url=new URL(RELEASES+"download/v"+latest+"/"+name);
        KeepAlive.task(host,"download",true);
        try{
            for(int i=0;i<5;i++){
                HttpURLConnection c=open(url,network);
                try{
                    int status=c.getResponseCode();
                    if(status>=300 && status<400){
                        url=new URL(url,c.getHeaderField("Location"));
                        String domain=url.getHost();
                        if(!domain.equals("github.com") && !domain.endsWith(".githubusercontent.com"))throw new IOException();
                        continue;
                    }
                    if(status!=200 || c.getContentLengthLong()>LIMIT)throw new IOException();
                    try(InputStream in=c.getInputStream(); OutputStream out=new FileOutputStream(tmp)){
                        byte[] buffer=new byte[32768];
                        int n,total=0;
                        while((n=in.read(buffer))!=-1){
                            if((total+=n)>LIMIT)throw new IOException();
                            out.write(buffer,0,n);
                        }
                    }
                    if(!valid(tmp))throw new SecurityException();
                    if(!tmp.renameTo(apk))throw new IOException();
                    ready=true;
                    return;
                }finally{c.disconnect();}
            }
            throw new IOException();
        }finally{KeepAlive.task(host,"download",false);tmp.delete();}
    }

    private boolean valid(File file){
        PackageInfo p=host.getPackageManager().getPackageArchiveInfo(file.getPath(),PackageManager.GET_SIGNING_CERTIFICATES);
        return p!=null && local.packageName.equals(p.packageName) && latest.equals(p.versionName)
            && p.getLongVersionCode()>local.getLongVersionCode() && p.signingInfo!=null
            && Arrays.equals(local.signingInfo.getApkContentsSigners(),p.signingInfo.getApkContentsSigners());
    }

    private void install(){
        if(!host.alive || !host.resumed)return;
        try{
            if(!host.getPackageManager().canRequestPackageInstalls()){
                host.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:"+host.getPackageName())),42);
                return;
            }
            host.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(UpdateFile.URI,UpdateFile.MIME)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        }catch(ActivityNotFoundException | SecurityException e){
            report("系统未提供安装权限或安装器",false);
        }
    }
}
