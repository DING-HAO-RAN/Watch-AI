package dev.wrist.ai;

import android.app.*;
import android.os.*;
import android.webkit.*;
import android.database.*;
import android.database.sqlite.*;
import android.content.*;
import android.graphics.*;
import android.net.Uri;
import android.provider.MediaStore;
import android.view.*;
import android.util.Base64;
import android.security.keystore.*;
import android.speech.tts.TextToSpeech;
import android.media.MediaRecorder;
import org.json.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.security.KeyStore;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import static java.nio.charset.StandardCharsets.UTF_8;

public class Main extends Activity {
    WebView web;
    Updates updates;
    Mihomo mihomo;
    boolean resumed;
    SQLiteDatabase db;
    static SecretKey key;
    TextToSpeech tts;
    MediaRecorder recorder;
    File recording;
    String export;
    final ExecutorService pool=Executors.newCachedThreadPool();
    final Map<String,HttpURLConnection> calls=new ConcurrentHashMap<>();
    final Set<String> startingRequests=ConcurrentHashMap.newKeySet();
    boolean alive=true;
    static final String ROOT="https://watch.invalid/";
    public void onCreate(Bundle state){
        super.onCreate(state);
        db=openOrCreateDatabase("watch.db",0,null);
        db.execSQL("CREATE TABLE IF NOT EXISTS records (k TEXT PRIMARY KEY,v TEXT)");
        initKey();
        updates=new Updates(this);
        mihomo=new Mihomo(this);
        startPage();
    }
    static synchronized void initKey(){
        if(key!=null)return;
        try{
            KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if(!ks.containsAlias("watch")){
                KeyGenerator gen=KeyGenerator.getInstance("AES","AndroidKeyStore");
                gen.init(new KeyGenParameterSpec.Builder("watch",3).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());
                gen.generateKey();
            }
            key=(SecretKey)ks.getKey("watch",null);
        }catch(Exception e){throw new IllegalStateException(e);}
    }
    void startPage(){
        web=new WebView(this);
        setContentView(web);
        web.setBackgroundColor(Color.BLACK);
        web.setVerticalScrollBarEnabled(false);
        WebSettings ws=web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(false);
        ws.setTextZoom(100);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(true);
        web.addJavascriptInterface(new Bridge(),"Watch");
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest req){
                String url=req.getUrl().toString();
                if(url.startsWith(ROOT)&&!url.contains("..")){
                    String f=url.substring(ROOT.length());
                    String mime=f.endsWith(".webp")?"image/webp":f.endsWith(".js")?"application/javascript":f.endsWith(".css")?"text/css":f.endsWith(".woff2")?"font/woff2":"text/html";
                    try{return new WebResourceResponse(mime,"UTF-8",getAssets().open(f));}catch(Exception ignored){}
                }
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        web.loadUrl(ROOT+"index.html");
    }
    void js(String code){runOnUiThread(()->{if(alive)web.evaluateJavascript(code,null);});}
    void signal(String type,String data){js("receive("+JSONObject.quote(type)+","+JSONObject.quote(data)+")");}
    public void onBackPressed(){js("back()");}
    public boolean dispatchGenericMotionEvent(MotionEvent e){
        if(e.getAction()==MotionEvent.ACTION_SCROLL){
            float d=e.getAxisValue(MotionEvent.AXIS_VSCROLL);
            if(d==0)d=e.getAxisValue(MotionEvent.AXIS_SCROLL);
            js("scrollList("+(-d*89)+")");return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }
    void releaseMic(){
        if(recorder!=null){recorder.release();recorder=null;KeepAlive.task(this,"microphone",false);}
        if(recording!=null)recording.delete();
    }
    protected void onDestroy(){
        alive=false;
        startingRequests.clear();
        KeepAlive.clear(this);
        if(dashboard!=null)dashboard.stop();
        if(preview!=null)preview.dismiss();
        if(editor!=null)editor.dismiss();
        if(tts!=null)tts.shutdown();
        releaseMic();
        for(HttpURLConnection c:calls.values())pool.execute(c::disconnect);
        pool.execute(mihomo::close);
        pool.shutdown();
        web.destroy();db.close();super.onDestroy();
    }
    static String crypt(String s,boolean encrypt)throws Exception{
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        if(encrypt){
            c.init(Cipher.ENCRYPT_MODE,key);
            return Base64.encodeToString(c.getIV(),2)+":"+Base64.encodeToString(c.doFinal(s.getBytes(UTF_8)),2);
        }
        String[] parts=s.split(":");
        c.init(Cipher.DECRYPT_MODE,key,new GCMParameterSpec(128,Base64.decode(parts[0],2)));
        return new String(c.doFinal(Base64.decode(parts[1],2)),UTF_8);
    }
    boolean speechReady;
    String speechId, speechText;
    float speechRate;
    void speakPending(){
        if(speechId==null||!speechReady)return;
        tts.setSpeechRate(speechRate);
        if(tts.speak(speechText,TextToSpeech.QUEUE_FLUSH,null,speechId)==TextToSpeech.ERROR)
            signal("speechError",speechId);
    }
    public void onRequestPermissionsResult(int request,String[] permissions,int[] results){
        super.onRequestPermissionsResult(request,permissions,results);
        if(request==9){
            if(results.length>0&&results[0]==0)signal("micGranted","");
            else signal("micError","请允许麦克风权限");
        }
    }
    void finishRecording(){
        if(recorder==null)return;
        try{
            recorder.stop();
            signal("audio",Base64.encodeToString(java.nio.file.Files.readAllBytes(recording.toPath()),2));
        }catch(Exception e){signal("micError","录音过短或麦克风不可用");}
        finally{releaseMic();}
    }
    protected void onResume(){
        super.onResume();
        resumed=true;
        updateDashboard();
        KeepAlive.sync(this);
        if(preview!=null)preview.resumePage();
        js("document.readyState !== 'loading' && window.updateState && Watch.update('resume')");
    }
    public void onPause(){resumed=false;updateDashboard();if(preview!=null)preview.pausePage();js("if(typeof save==='function'){thread.pos=position;save()}");super.onPause();}
    HtmlPreview preview;
    private PreviewSensors sensors,dashboard;
    private String dashboardFields="";
    private void updateDashboard(){
        if(alive && resumed && hasWindowFocus() && !dashboardFields.isEmpty()){
            if(dashboard==null)dashboard=new PreviewSensors(this,true);
            dashboard.start(web,dashboardFields);
        }else if(dashboard!=null)dashboard.stop();
    }
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        updateDashboard();
    }
    synchronized PreviewSensors sensors(){
        if(sensors==null)sensors=new PreviewSensors(this);
        return sensors;
    }
    WatchEditor editor;
    class Bridge{
        @JavascriptInterface public void showDashboard(boolean show,String fields){
            runOnUiThread(()->{dashboardFields=show?fields:"";updateDashboard();});
        }
        @JavascriptInterface public String coreState()throws JSONException{return mihomo.state();}
        @JavascriptInterface public void core(String action,String value){mihomo.configure(action,value);}
        @JavascriptInterface public String sensors()throws JSONException{return Main.this.sensors().status();}
        @JavascriptInterface public void allowSensor(String key,boolean enabled){Main.this.sensors().allow(key,enabled);}
        @JavascriptInterface public String keepMode(){return KeepAlive.mode(Main.this);}
        @JavascriptInterface public void setKeepMode(String mode){KeepAlive.choose(Main.this,mode);}
        @JavascriptInterface public void task(String id,boolean active){KeepAlive.task(Main.this,"web:"+id,active);}
        @JavascriptInterface public void haptic(boolean hold){
            runOnUiThread(()->{
                if(alive && resumed)web.performHapticFeedback(hold?HapticFeedbackConstants.LONG_PRESS:HapticFeedbackConstants.CLOCK_TICK);
            });
        }
        @JavascriptInterface public void update(String action){updates.action(action);}
        @JavascriptInterface public void previewHtml(String source,boolean square){
            if(source==null||source.length()>200000)return;
            runOnUiThread(()->{
                if(!alive||preview!=null)return;
                preview=new HtmlPreview(Main.this,source,square);
                preview.setOnDismissListener(d->preview=null);
                preview.show();
            });
        }
        @JavascriptInterface public boolean isRound(){return getResources().getConfiguration().isScreenRound();}
        @JavascriptInterface public void edit(int token,String text,String type,boolean square,boolean spaceBreak){
            runOnUiThread(()->{
                if(!alive||(editor!=null&&editor.isShowing()))return;
                editor=new WatchEditor(Main.this,token,text,type,square,spaceBreak);
                editor.setOnDismissListener(d->{if(editor==d)editor=null;});
                editor.show();
            });
        }
        @JavascriptInterface public String qr(String link)throws Exception{
            com.google.zxing.common.BitMatrix grid=new com.google.zxing.qrcode.QRCodeWriter().encode(link,com.google.zxing.BarcodeFormat.QR_CODE,250,250);
            Bitmap image=Bitmap.createBitmap(250,250,Bitmap.Config.RGB_565);
            for(int y=0;y<250;y++)for(int x=0;x<250;x++)image.setPixel(x,y,grid.get(x,y)?Color.BLACK:Color.WHITE);
            ByteArrayOutputStream out=new ByteArrayOutputStream();
            image.compress(Bitmap.CompressFormat.PNG,100,out);image.recycle();
            return "data:image/png;base64,"+Base64.encodeToString(out.toByteArray(),2);
        }
        @JavascriptInterface public String get(String k)throws Exception{
            try(Cursor c=db.rawQuery("SELECT v FROM records WHERE k=?",new String[]{k})){
                if(!c.moveToNext())return "";
                return k.startsWith("secret")?crypt(c.getString(0),false):c.getString(0);
            }
        }
        @JavascriptInterface public String keys(String prefix){
            JSONArray a=new JSONArray();
            try(Cursor c=db.rawQuery("SELECT k FROM records WHERE k LIKE ? ORDER BY k DESC",new String[]{prefix+"%"})){
                while(c.moveToNext())a.put(c.getString(0));
            }return a.toString();
        }
        @JavascriptInterface public void put(String k,String v)throws Exception{
            if(v.isEmpty())db.delete("records","k=?",new String[]{k});
            else db.execSQL("INSERT OR REPLACE INTO records VALUES(?,?)",new Object[]{k,k.startsWith("secret")?crypt(v,true):v});
        }
        @JavascriptInterface public void close(){runOnUiThread(()->{if(KeepAlive.needed(Main.this))moveTaskToBack(true);else finish();});}
        @JavascriptInterface public void copy(String s){runOnUiThread(()->getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Watch AI",s)));}
        @JavascriptInterface public void stopSpeaking(){runOnUiThread(()->{
            speechId=null;speechText=null;
            if(tts!=null&&speechReady)tts.stop();
        });}
        @JavascriptInterface public void speak(String text,float rate,String id){runOnUiThread(()->{
            speechId=id;speechText=text;speechRate=rate;
            if(tts!=null){speakPending();return;}
            tts=new TextToSpeech(Main.this,status->runOnUiThread(()->{
                if(!alive)return;
                if(status!=TextToSpeech.SUCCESS){
                    tts.shutdown();tts=null;
                    if(speechId!=null)signal("speechError",speechId);
                    return;
                }
                tts.setOnUtteranceProgressListener(new android.speech.tts.UtteranceProgressListener(){
                    public void onStart(String id){}
                    public void onDone(String id){signal("spoken",id);}
                    public void onError(String id){signal("speechError",id);}
                });
                speechReady=true;speakPending();
            }));
        });}
        @JavascriptInterface public void discardRecording(){runOnUiThread(Main.this::releaseMic);}
        @JavascriptInterface public void cancel(String id){
            startingRequests.remove(id);
            HttpURLConnection c=calls.remove(id);
            if(c!=null)pool.execute(c::disconnect);
        }
        @JavascriptInterface public void request(String id,String json){
            startingRequests.add(id);
            pool.execute(()->fetch(id,json));
        }
        @JavascriptInterface public void pick(String type){runOnUiThread(()->{
            try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type),1);}
            catch(Exception e){signal("error","文件选择器不可用");}
        });}
        @JavascriptInterface public void saveImage(String data){pool.execute(()->{
            ContentResolver resolver=getContentResolver();
            Uri uri=null;
            try{
                int split=data.indexOf(',');
                String prefix=data.substring(0,split);
                if(!prefix.matches("data:image/(png|jpeg|webp);base64"))throw new IOException();
                String mime=prefix.substring(5,prefix.indexOf(';'));
                byte[] bytes=Base64.decode(data.substring(split+1),Base64.DEFAULT);
                BitmapFactory.Options info=new BitmapFactory.Options();
                info.inJustDecodeBounds=true;
                BitmapFactory.decodeByteArray(bytes,0,bytes.length,info);
                if(info.outWidth<=0||!mime.equals(info.outMimeType))throw new IOException();
                ContentValues values=new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME,"WatchAI-"+System.currentTimeMillis()+"."+mime.substring(6));
                values.put(MediaStore.Images.Media.MIME_TYPE,mime);
                values.put(MediaStore.Images.Media.RELATIVE_PATH,"Pictures/WatchAI");
                values.put(MediaStore.Images.Media.IS_PENDING,1);
                uri=resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,values);
                if(uri==null)throw new IOException();
                try(OutputStream out=resolver.openOutputStream(uri)){out.write(bytes);}
                values.clear();
                values.put(MediaStore.Images.Media.IS_PENDING,0);
                if(resolver.update(uri,values,null,null)!=1)throw new IOException();
                signal("notice","已保存到 Pictures/WatchAI");
            }catch(Exception e){
                signal("notice","图片保存失败，请检查存储空间");
                if(uri!=null)resolver.delete(uri,null,null);
            }
        });}
        @JavascriptInterface public void save(String name,String data){runOnUiThread(()->{
            export=data;
            try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType(name.endsWith("json")?"application/json":"text/plain").putExtra(Intent.EXTRA_TITLE,name),2);}
            catch(Exception e){signal("error","无法创建文件");}
        });}
        @JavascriptInterface public void record(boolean start){runOnUiThread(()->{
            try{
                if(start){
                    if(checkSelfPermission("android.permission.RECORD_AUDIO")!=0){
                        requestPermissions(new String[]{"android.permission.RECORD_AUDIO"},9);return;
                    }
                    recording=new File(getCacheDir(),"voice.m4a");
                    recorder=new MediaRecorder();
                    KeepAlive.task(Main.this,"microphone",true);
                    recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
                    recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                    recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                    recorder.setAudioSamplingRate(16000);recorder.setMaxDuration(120000);
                    recorder.setOnInfoListener((r,what,extra)->{
                        if(r==recorder&&what==MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED)finishRecording();
                    });
                    recorder.setOutputFile(recording.toString());recorder.prepare();recorder.start();
                    signal("recording","");
                }else finishRecording();
            }catch(Exception e){releaseMic();signal("micError","录音失败，请检查麦克风或延长录音时间");}
        });}
    }
    protected void onActivityResult(int code,int result,Intent data){
        if(code==42){
            if(getPackageManager().canRequestPackageInstalls())updates.action("install");
            else js("notice('未允许安装，安装包已保留')");
            return;
        }
        if(result!=RESULT_OK||data==null){export=null;return;}
        Uri uri=data.getData();
        pool.execute(()->{
            try{
                if(code==2){
                    try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")){out.write(export.getBytes(UTF_8));}
                    export=null;signal("notice","已导出");return;
                }
                String type=getContentResolver().getType(uri);
                try(InputStream in=getContentResolver().openInputStream(uri)){
                    ByteArrayOutputStream buf=new ByteArrayOutputStream();
                    if(type!=null&&type.startsWith("image/")){
                        BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
                        try(InputStream bounds=getContentResolver().openInputStream(uri)){BitmapFactory.decodeStream(bounds,null,o);}
                        o.inSampleSize=1;while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>1600)o.inSampleSize*=2;
                        o.inJustDecodeBounds=false;
                        Bitmap b=BitmapFactory.decodeStream(in,null,o);
                        b.compress(Bitmap.CompressFormat.JPEG,78,buf);b.recycle();
                        signal("image","data:image/jpeg;base64,"+Base64.encodeToString(buf.toByteArray(),2));return;
                    }
                    byte[] chunk=new byte[8192];int n;
                    while((n=in.read(chunk))!=-1){if(buf.size()+n>8388608)throw new IOException("文件超过 8 MB");buf.write(chunk,0,n);}
                    if("application/pdf".equals(type))signal("pdf",Base64.encodeToString(buf.toByteArray(),2));
                    else signal("file",buf.toString("UTF-8"));
                }
            }catch(Exception e){signal("error","文件处理失败 "+e.getMessage());}
        });
    }
    void fetch(String id,String json){
        boolean leased=false,receivedStatus=false;
        HttpURLConnection c=null;
        try{
            JSONObject req=new JSONObject(json);
            URL url=new URL(req.getString("url"));
            boolean explicitHttp=url.getProtocol().equals("http")&&url.getPath().endsWith("/chat/completions")&&url.toString().equals(req.optString("approvedHttp"));
            if(!explicitHttp&&!url.getProtocol().equals("https")&&!(url.getProtocol().equals("http")&&url.getHost().matches("localhost|127\\.0\\.0\\.1|(?:10|192\\.168|172\\.(?:1[6-9]|2[0-9]|3[01]))\\.[0-9.]+")))throw new IOException("公网地址需要 HTTPS");
            boolean codex="https".equals(url.getProtocol())&&("chatgpt.com".equals(url.getHost())||"auth.openai.com".equals(url.getHost()));
            if(codex && mihomo.enabled()){
                Proxy proxy=mihomo.acquire();
                leased=true;
                c=(HttpURLConnection)url.openConnection(proxy);
            }else if(codex && req.has("proxy")){
                URI proxy=URI.create("http://"+req.getString("proxy"));
                c=(HttpURLConnection)url.openConnection(new Proxy(Proxy.Type.HTTP,new InetSocketAddress(proxy.getHost(),proxy.getPort())));
            }else c=(HttpURLConnection)url.openConnection();
            calls.put(id,c);
            if(!startingRequests.remove(id))return;
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(20000);c.setReadTimeout(req.optInt("timeout",120)*1000);
            JSONObject h=req.getJSONObject("headers");
            for(Iterator<String> it=h.keys();it.hasNext();){String k=it.next();c.setRequestProperty(k,h.getString(k));}
            if(req.has("body")){
                c.setDoOutput(true);
                if(req.has("audio"))c.setRequestProperty("Content-Type","multipart/form-data; boundary=WatchAiUpload");
                try(OutputStream out=c.getOutputStream()){
                    if(req.has("audio")){
                        String boundary="WatchAiUpload";

                        out.write(("--"+boundary+"\r\nContent-Disposition: form-data; name=\"model\"\r\n\r\n"+req.getString("body")+"\r\n--"+boundary+"\r\nContent-Disposition: form-data; name=\"file\"; filename=\"voice.m4a\"\r\nContent-Type: audio/mp4\r\n\r\n").getBytes(UTF_8));
                        out.write(Base64.decode(req.getString("audio"),2));out.write(("\r\n--"+boundary+"--\r\n").getBytes(UTF_8));
                    }else out.write(req.getString("body").getBytes(UTF_8));
                }
            }
            int status=c.getResponseCode();
            receivedStatus=true;
            boolean ok=status>=200&&status<300;
            InputStream input=ok?c.getInputStream():c.getErrorStream();
            if(ok && req.optBoolean("speech")){
                try(InputStream in=input;ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
                    byte[] block=new byte[8192];int n;
                    while((n=in.read(block))!=-1){
                        if(bytes.size()+n>4000000)throw new IOException("单段语音过大");
                        bytes.write(block,0,n);
                    }
                    signal(id,new JSONObject().put("audio",Base64.encodeToString(bytes.toByteArray(),2)).toString());
                    signal(id,"");return;
                }
            }
            if(ok && req.has("mcp")){
                String session=c.getHeaderField("Mcp-Session-Id");
                if(session!=null)signal(id,new JSONObject().put("mcpSession",session).toString());
                if(input!=null && !req.getString("mcp").equals("notify")){
                    try(BufferedReader source=new BufferedReader(new InputStreamReader(input,UTF_8))){
                        boolean stream=String.valueOf(c.getContentType()).startsWith("text/event-stream");
                        StringBuilder event=new StringBuilder();
                        String line;
                        while((line=source.readLine())!=null){
                            if(!calls.containsKey(id))return;
                            if(!stream)event.append(line);
                            else if(line.startsWith("data:"))event.append(line.substring(5)).append('\n');
                            if(event.length()>5000000)throw new IOException("MCP 响应过大");
                            if(stream&&line.isEmpty()&&event.length()>0){
                                JSONObject rpc=new JSONObject(event.toString());
                                event.setLength(0);
                                if(req.getString("mcp").equals(rpc.optString("id"))){signal(id,rpc.toString());break;}
                            }
                        }
                        if(event.length()>0)signal(id,event.toString());
                    }
                }else if(input!=null)input.close();
                signal(id,"");return;
            }
            StringBuilder buf=new StringBuilder();
            if(input!=null)try(BufferedReader reader=new BufferedReader(new InputStreamReader(input,UTF_8))){
                String line;
                while((line=reader.readLine())!=null){
                    if(!calls.containsKey(id))return;
                    if(ok&&req.optBoolean("ndjson")&&!line.isEmpty())signal(id,line);
                    else if(ok&&line.startsWith("data:")){String item=line.substring(5).trim();if(item.equals("[DONE]"))break;if(!item.isEmpty())signal(id,item);}
                    else if(!line.startsWith("event:")&&!line.startsWith(":"))buf.append(line).append('\n');
                    if(!ok&&buf.length()>2048)break;
                }
            }
            if(!ok)throw new IOException("HTTP "+status+" "+buf);
            if(buf.toString().trim().length()>0)signal(id,buf.toString());
            signal(id,"");
        }catch(Exception e){
            if(startingRequests.remove(id)||calls.containsKey(id)){
                String message=e.getMessage();
                if(leased && !receivedStatus && e instanceof IOException)
                    message="内置代理：连接失败，请切换节点或检查网络";
                signal("!"+id,message==null?"连接失败":message);
            }
        }
        finally{if(c!=null){calls.remove(id,c);c.disconnect();}if(leased)mihomo.release();}
    }
}
