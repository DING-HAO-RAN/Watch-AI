package dev.wrist.ai;

import android.content.*;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.net.Uri;
import android.os.*;
import org.json.*;
import java.io.*;


public final class AccountImport extends ContentProvider {
    private volatile String status="idle";
    private void shellOnly(){
        if(Binder.getCallingUid()!=2000)throw new SecurityException();
    }
    public boolean onCreate(){return true;}
    public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
        shellOnly();
        boolean subscription="/mihomo".equals(uri.getPath());
        if(!mode.startsWith("w")||(!subscription&&!"/accounts".equals(uri.getPath())))throw new FileNotFoundException();
        try{
            ParcelFileDescriptor[] pipe=ParcelFileDescriptor.createPipe();
            status="receiving";
            new Thread(()->{
                try(InputStream in=new ParcelFileDescriptor.AutoCloseInputStream(pipe[0])){
                    ByteArrayOutputStream buf=new ByteArrayOutputStream();
                    byte[] chunk=new byte[4096];int n;
                    while((n=in.read(chunk))!=-1){
                        if(buf.size()+n>(subscription?5242880:262144))throw new IOException();
                        buf.write(chunk,0,n);
                    }
                    if(subscription){
                        Main.initKey();
                        int count=Mihomo.importSubscription(getContext(),new JSONObject(buf.toString("UTF-8")));
                        status="subscription-imported-"+count;
                    }else merge(new JSONArray(buf.toString("UTF-8")));
                }catch(Exception e){status="failed-"+e.getClass().getSimpleName();}
            }).start();
            return pipe[1];
        }catch(IOException e){throw new FileNotFoundException();}
    }
    private synchronized void merge(JSONArray incoming)throws Exception{
        Main.initKey();
        try(SQLiteDatabase db=getContext().openOrCreateDatabase("watch.db",0,null)){
            db.execSQL("CREATE TABLE IF NOT EXISTS records (k TEXT PRIMARY KEY,v TEXT)");
            db.beginTransaction();
            try{
                JSONArray list=new JSONArray();
                try(Cursor c=db.rawQuery("SELECT v FROM records WHERE k='secret.providers'",null)){
                    if(c.moveToFirst())list=new JSONArray(Main.crypt(c.getString(0),false));
                }
                int added=0;
                boolean syncCn=incoming.length()>0 && "cn".equals(incoming.getJSONObject(0).optString("syncRegion"));
                java.util.Set<String> active=new java.util.HashSet<>();
                for(int i=0;i<incoming.length();i++){
                    JSONObject p=incoming.getJSONObject(i);
                    p.remove("syncRegion");
                    if(syncCn && (!"work".equals(p.optString("kind")) || !"https://copilot.tencent.com/v2".equals(p.optString("base")) || !p.optString("id").startsWith("dsh-work-cn-")))throw new IOException();
                    if("work".equals(p.optString("kind"))&&p.has("appendModels")){
                        JSONArray models=p.getJSONArray("appendModels");
                        for(int j=0;j<list.length();j++){
                            JSONObject account=list.getJSONObject(j);
                            if(!"work".equals(account.optString("kind")))continue;
                            JSONArray saved=account.getJSONArray("models");
                            java.util.Set<String> ids=new java.util.HashSet<>();
                            for(int k=0;k<saved.length();k++)ids.add(saved.getString(k));
                            for(int k=0;k<models.length();k++){
                                String id=models.getString(k).trim();
                                if(!id.isEmpty()&&ids.add(id))saved.put(id);
                            }
                            added++;
                        }
                        continue;
                    }
                    String kind=p.getString("kind"),base=p.getString("base");
                    if(kind.equals("custom")){
                        java.net.URI endpoint=new java.net.URI(base);
                        if(endpoint.getHost()==null||endpoint.getUserInfo()!=null||
                           !("http".equals(endpoint.getScheme())||"https".equals(endpoint.getScheme()))||
                           !endpoint.getPath().endsWith("/chat/completions")||p.getString("name").isEmpty()||
                           p.getString("key").isEmpty()||p.getJSONArray("models").length()==0)throw new IOException();
                        JSONObject profile=new JSONObject().put("kind",kind).put("base",base)
                            .put("name",p.getString("name")).put("key",p.getString("key"))
                            .put("models",p.getJSONArray("models")).put("stream",true)
                            .put("id",java.util.UUID.randomUUID().toString());
                        int j=0;
                        for(;j<list.length();j++){
                            JSONObject old=list.getJSONObject(j);
                            if(kind.equals(old.optString("kind"))&&base.equals(old.optString("base"))&&p.getString("name").equals(old.optString("name"))){
                                profile.put("id",old.getString("id"));break;
                            }
                        }
                        list.put(j,profile);added++;continue;
                    }
                    if(!(kind.equals("codex")&&base.equals("https://chatgpt.com/backend-api/codex")||
                         kind.equals("work")&&(base.equals("https://copilot.tencent.com/v2")||base.equals("https://www.workbuddy.ai/v2")||base.equals("https://www.codebuddy.ai/v2"))))throw new IOException();
                    if(p.has("refresh")||p.getString("key").isEmpty()||!p.getString("id").startsWith("dsh-"))throw new IOException();
                    int j=0;
                    while(j<list.length()){
                        JSONObject prior=list.getJSONObject(j);
                        if(prior.optString("id").equals(p.getString("id")))break;
                        if(kind.equals("work") && kind.equals(prior.optString("kind")) &&
                            base.equals(prior.optString("base")) && prior.optString("id").startsWith("dsh-work-") &&
                            !p.optString("uid").isEmpty() && p.optString("uid").equals(prior.optString("uid")) &&
                            p.optString("enterpriseId").equals(prior.optString("enterpriseId")))break;
                        j++;
                    }
                    if(j<list.length()){
                        JSONObject old=list.getJSONObject(j);
                        if(old.has("refresh"))continue;
                        old.remove("previousImport");
                        active.add(old.getString("id"));
                        for(String field:new String[]{"key","expires","username","domain","uid","enterpriseId","account","base"})
                            if(p.has(field))old.put(field,p.get(field));
                    }else {
                        list.put(p);
                        active.add(p.getString("id"));
                    }
                    added++;
                }
                if(syncCn)for(int i=0;i<list.length();i++){
                    JSONObject prior=list.getJSONObject(i);
                    String id=prior.optString("id");
                    if(id.startsWith("dsh-work-cn-") && !prior.has("refresh") && !active.contains(id))
                        prior.put("previousImport",true);
                }
                db.execSQL("INSERT OR REPLACE INTO records VALUES('secret.providers',?)",new Object[]{Main.crypt(list.toString(),true)});
                db.setTransactionSuccessful();
                status="committing-"+added;
            }finally{db.endTransaction();}
            status=status.replace("committing-","imported-");
        }
    }
    public Bundle call(String method,String arg,Bundle extras){
        shellOnly();
        Bundle b=new Bundle();b.putString("status",status);return b;
    }
    public Cursor query(Uri u,String[] p,String s,String[] a,String o){throw new SecurityException();}
    public String getType(Uri u){return null;}
    public Uri insert(Uri u,ContentValues v){throw new SecurityException();}
    public int delete(Uri u,String s,String[] a){throw new SecurityException();}
    public int update(Uri u,ContentValues v,String s,String[] a){throw new SecurityException();}
}
