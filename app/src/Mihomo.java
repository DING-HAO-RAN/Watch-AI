package dev.wrist.ai;

import android.content.*;
import android.os.Handler;
import android.os.Looper;
import org.json.*;
import java.io.*;
import java.net.*;
import java.nio.file.Files;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import static java.nio.charset.StandardCharsets.UTF_8;

final class Mihomo {
    private final Main host;
    private final SharedPreferences prefs;
    private final File home;
    private final Handler timer=new Handler(Looper.getMainLooper());
    private final Runnable idle=this::scheduleStop;
    private Process process;
    private int clients,port,control;
    private String secret;
    private boolean closed;

    Mihomo(Main host){
        this.host=host;
        prefs=host.getSharedPreferences("mihomo",Context.MODE_PRIVATE);
        home=new File(host.getCacheDir(),"mihomo");
    }

    private void scheduleStop(){if(host.alive)host.pool.execute(this::idleStop);}
    boolean enabled(){return prefs.getBoolean("enabled",false);}
    String state()throws JSONException{
        return new JSONObject().put("enabled",enabled())
            .put("subscription",prefs.contains("url"))
            .put("selected",prefs.getString("selected",""))
            .put("nodes",new JSONArray(prefs.getString("names","[]"))).toString();
    }

    void configure(String action,String value){
        boolean downloading="subscribe".equals(action)||"refresh".equals(action);
        if(downloading)KeepAlive.task(host,"mihomo-config",true);
        host.pool.execute(()->{
            String message;
            try{
                String source=null,url="";
                if(action.equals("refresh"))url=Main.crypt(prefs.getString("url",""),false);
                if(action.equals("subscribe"))url=value;
                if(downloading)source=download(url);
                if(action.equals("import"))source=value;
                message=apply(action,value,source,url);
            }catch(ProxyFailure e){
                message=e.getMessage();
            }catch(Exception e){
                message="未能载入，请检查订阅、节点格式与网络";
            }finally{
                if(downloading)KeepAlive.task(host,"mihomo-config",false);
            }
            host.signal("mihomo",message);
        });
    }

    static int importSubscription(Context context,JSONObject data)throws Exception{
        String url=data.getString("url"),selected=data.getString("selected");
        if(!"https".equals(new URL(url).getProtocol()))throw new IOException();
        JSONArray nodes=data.getJSONArray("proxies"),names=new JSONArray();
        boolean found=false;
        for(int i=0;i<nodes.length();i++){
            String name=nodes.getJSONObject(i).getString("name");
            names.put(name);
            if(selected.equals(name))found=true;
        }
        if(!found)throw new IOException();
        String source=new JSONObject().put("proxies",nodes).toString();
        if(source.getBytes(UTF_8).length>4194304)throw new IOException();
        save(context.getSharedPreferences("mihomo",Context.MODE_PRIVATE),source,url,names,selected);
        return names.length();
    }

    private static void save(SharedPreferences prefs,String source,String url,JSONArray names,String selected)throws Exception{
        if(!prefs.edit().putString("source",Main.crypt(source,true))
            .putString("url",url.isEmpty()?null:Main.crypt(url,true))
            .putString("names",names.toString()).putString("selected",selected)
            .putBoolean("enabled",true).commit())throw new IOException();
    }

    private synchronized String apply(String action,String value,String source,String url)throws Exception{
        if(closed || clients!=0)return "请在 Codex 请求结束后再修改";
        stop();
        if(action.equals("clear")){
            prefs.edit().clear().apply();
            return "已移除节点与订阅";
        }
        if(source!=null){
            try{
                JSONArray names=start(source);
                String selected=names.getString(0);
                String old=prefs.getString("selected","");
                for(int i=0;i<names.length();i++)if(names.getString(i).equals(old))selected=old;
                save(prefs,source,url,names,selected);
                return "已启用 · "+names.length()+" 个节点";
            }finally{stop();}
        }
        if(!prefs.contains("source"))return "请先导入节点";
        if(action.equals("select")){
            JSONArray names=new JSONArray(prefs.getString("names","[]"));
            prefs.edit().putString("selected",names.getString(Integer.parseInt(value))).apply();
            return "已选择节点";
        }
        if(action.equals("toggle"))prefs.edit().putBoolean("enabled",!enabled()).apply();
        return enabled()?"已启用内置代理":"已关闭内置代理";
    }

    private static String download(String url)throws Exception{
        for(int i=0;i<5;i++){
            URL target=new URL(url);
            if(!"https".equals(target.getProtocol()))throw new IOException();
            HttpURLConnection c=(HttpURLConnection)target.openConnection();
            try{
                c.setRequestProperty("User-Agent","clash.meta/1.19.36");
                c.setConnectTimeout(15000);
                c.setReadTimeout(20000);
                c.setInstanceFollowRedirects(false);
                int status=c.getResponseCode();
                if(status>=300 && status<400){url=new URL(target,c.getHeaderField("Location")).toString();continue;}
                if(status!=200)throw new IOException();
                return read(c.getInputStream());
            }finally{c.disconnect();}
        }
        throw new IOException();
    }

    private static String read(InputStream stream)throws IOException{
        try(InputStream in=stream){
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            byte[] block=new byte[8192];
            int n;
            while((n=in.read(block))!=-1){
                if(bytes.size()+n>4*1024*1024)throw new IOException();
                bytes.write(block,0,n);
            }
            return bytes.toString("UTF-8");
        }
    }

    private static int freePort()throws IOException{
        try(ServerSocket socket=new ServerSocket(0,1,InetAddress.getByName("127.0.0.1"))){
            return socket.getLocalPort();
        }
    }

    private String controller(String selection)throws Exception{
        URL api=new URL("http://127.0.0.1:"+control+"/proxies/WatchAI");
        HttpURLConnection c=(HttpURLConnection)api.openConnection(Proxy.NO_PROXY);
        c.setConnectTimeout(500);
        c.setReadTimeout(2000);
        c.setInstanceFollowRedirects(false);
        c.setRequestProperty("Authorization","Bearer "+secret);
        try{
            if(selection!=null){
                c.setRequestMethod("PUT");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type","application/json");
                try(OutputStream out=c.getOutputStream()){
                    out.write(new JSONObject().put("name",selection).toString().getBytes(UTF_8));
                }
                if(c.getResponseCode()!=204)throw new IOException();
                return "";
            }
            return read(c.getInputStream());
        }finally{c.disconnect();}
    }

    private static final class ProxyFailure extends IOException {
        ProxyFailure(String reason){super("内置代理："+reason);}
    }

    private JSONArray start(String source)throws Exception{
        if(source.trim().isEmpty()||source.getBytes(UTF_8).length>4194304)throw new IOException();
        if(!home.isDirectory()&&!home.mkdirs())throw new IOException();
        port=freePort();
        do{control=freePort();}while(port==control);
        secret=UUID.randomUUID().toString();
        // Imported YAML is provider data only. It cannot replace our listeners, DNS or routing rules.
        String config=read(host.getAssets().open("mihomo.yaml"))
            .replace("PROXY_PORT",String.valueOf(port)).replace("CONTROL_PORT",String.valueOf(control))
            .replace("CONTROL_SECRET",secret);
        File nodes=new File(home,"nodes.yaml"),settings=new File(home,"config.yaml");
        try{
            // Android JSONObject escapes slashes. Mihomo's YAML reader rejects that JSON escape.
            // Normalize the compact provider object saved by importSubscription, including prior imports.
            if(source.startsWith("{\"proxies\":[") && source.contains("\\/"))
                source=new JSONObject(source).toString().replace("\\/","/");
            Files.write(nodes.toPath(),source.getBytes(UTF_8));
            Files.write(settings.toPath(),config.getBytes(UTF_8));
            File exe=new File(host.getApplicationInfo().nativeLibraryDir,"libmihomo.so");
            if(!exe.canExecute())throw new ProxyFailure("无法运行内核，请检查安装包架构");
            ProcessBuilder builder=new ProcessBuilder(exe.getAbsolutePath(),"-d",home.getAbsolutePath());
            builder.directory(home).redirectErrorStream(true).redirectOutput(new File("/dev/null"));
            builder.environment().put("GOMAXPROCS","2");
            builder.environment().put("GOMEMLIMIT","32MiB");
            builder.environment().put("HOME",home.getAbsolutePath());
            process=builder.start();
            boolean connected=false;
            long deadline=android.os.SystemClock.elapsedRealtime()+8000;
            while(process.isAlive() && android.os.SystemClock.elapsedRealtime()<deadline){
                try{
                    JSONArray names=new JSONObject(controller(null)).getJSONArray("all");
                    connected=true;
                    // The controller can come up before the file provider has populated the selector.
                    if(names.length()>1 || names.length()==1 && !"COMPATIBLE".equals(names.optString(0)))return names;
                }catch(ConnectException|FileNotFoundException|SocketTimeoutException pending){}
                Thread.sleep(80);
            }
            if(!process.isAlive())throw new ProxyFailure("内核已退出，请检查安装包和节点配置");
            throw new ProxyFailure(connected?"未载入节点，请更新订阅":"内核启动超时，请重试");
        }finally{
            nodes.delete();
            settings.delete();
        }
    }

    synchronized Proxy acquire()throws IOException{
        if(closed || !enabled())throw new IOException("内置代理未启用");
        timer.removeCallbacks(idle);
        if(process==null||!process.isAlive()){
            try{
                start(Main.crypt(prefs.getString("source",""),false));
                try{controller(prefs.getString("selected",""));}
                catch(IOException e){throw new ProxyFailure("节点选择失败，请重新选择或更新订阅");}
            }catch(Exception e){
                stop();
                if(e instanceof ProxyFailure)throw (ProxyFailure)e;
                throw new ProxyFailure("启动失败，请重新导入节点");
            }
        }
        clients++;
        return new Proxy(Proxy.Type.HTTP,new InetSocketAddress("127.0.0.1",port));
    }

    synchronized void release(){
        if(--clients==0 && !closed)timer.postDelayed(idle,15000);
    }

    private synchronized void idleStop(){if(clients==0)stop();}

    private void stop(){
        timer.removeCallbacks(idle);
        if(process!=null){
            process.destroy();
            try{if(!process.waitFor(400,TimeUnit.MILLISECONDS))process.destroyForcibly();}
            catch(InterruptedException e){process.destroyForcibly();Thread.currentThread().interrupt();}
            process=null;
        }
    }

    synchronized void close(){closed=true;stop();}
}
