package dev.wrist.ai;

import android.app.*;
import android.content.*;
import android.content.pm.ServiceInfo;
import android.os.*;
import android.widget.Toast;
import java.util.HashSet;

public final class KeepAlive extends Service {
    private static final String CHANNEL="background";
    private static final int ID=31;
    // Only the main thread changes active work. A restarted process cannot resume WebView jobs.
    private static final HashSet<String> tasks=new HashSet<>();
    private static KeepAlive instance;
    private static boolean starting;
    private PowerManager.WakeLock cpu;
    private int shown=-1;

    static String mode(Context c){
        return c.getSharedPreferences(CHANNEL,MODE_PRIVATE).getString("mode","task");
    }

    static void choose(Main host,String mode){
        if(!mode.equals("off")&&!mode.equals("task")&&!mode.equals("always"))return;
        host.getSharedPreferences(CHANNEL,MODE_PRIVATE).edit().putString("mode",mode).apply();
        host.runOnUiThread(()->{
            if(!host.alive)return;
            sync(host);
            if(!mode.equals("off")&&Build.VERSION.SDK_INT>=33 &&
                    host.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=0)
                host.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},10);
        });
    }

    static void task(Main host,String id,boolean active){
        host.runOnUiThread(()->{
            if(!host.alive)return;
            boolean changed=active?tasks.add(id):tasks.remove(id);
            if(!changed)return;
            // Recording -> transcription and answer -> speech cross the asynchronous JS bridge.
            if(!active && tasks.isEmpty() && mode(host).equals("task")){
                host.web.postDelayed(()->{
                    if(host.alive && tasks.isEmpty())sync(host);
                },500);
            }else sync(host);
        });
    }

    static boolean needed(Context c){
        String mode=mode(c);
        return mode.equals("always")||(mode.equals("task")&&!tasks.isEmpty());
    }

    static void clear(Main host){
        tasks.clear();
        sync(host);
    }

    static void sync(Main host){
        if(instance!=null){
            instance.update();
        }else if(!starting && needed(host) && (host.resumed || Build.VERSION.SDK_INT<31)){
            try{
                host.startForegroundService(new Intent(host,KeepAlive.class));
                starting=true;
            }catch(IllegalStateException|SecurityException e){
                Toast.makeText(host,"系统未允许后台保活",Toast.LENGTH_SHORT).show();
            }
        }
    }

    @Override public void onCreate(){
        super.onCreate();
        instance=this;
        starting=false;
        NotificationChannel channel=new NotificationChannel(CHANNEL,"后台保活",NotificationManager.IMPORTANCE_LOW);
        channel.setShowBadge(false);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        cpu=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"WatchAI:task");
        cpu.setReferenceCounted(false);
    }

    @Override public int onStartCommand(Intent intent,int flags,int startId){
        // A startForegroundService request still requires promotion if the task ended.
        if(!needed(this)){
            promote(false,false,0);
            update();
            return START_NOT_STICKY;
        }
        update();
        return START_STICKY;
    }

    private void update(){
        if(!needed(this)){
            if(cpu.isHeld())cpu.release();
            stopForeground(STOP_FOREGROUND_REMOVE);
            instance=null;
            stopSelf();
            return;
        }
        boolean busy=!tasks.isEmpty();
        boolean mic=tasks.contains("microphone");
        int state=(busy?1:0)+(mic?2:0)+(mode(this).equals("always")?4:0);
        if(shown==state && (!busy || cpu.isHeld()))return;
        promote(busy,mic,state);
    }

    private void promote(boolean busy,boolean mic,int state){
        Intent open=new Intent(this,Main.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        Notification notification=new Notification.Builder(this,CHANNEL)
            .setSmallIcon(getApplicationInfo().icon)
            .setContentTitle("Watch AI")
            .setContentText(mic?"正在录音":busy?"正在执行任务":state==0?"任务已结束":"全天保活已开启")
            .setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false)
            .setContentIntent(PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE))
            .build();
        int type=Build.VERSION.SDK_INT>=34?ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE:0;
        if(mic)type|=ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE;
        try{
            startForeground(ID,notification,type);
            shown=state;
            if(busy && !cpu.isHeld())cpu.acquire(30*60*1000L);
            if(!busy && cpu.isHeld())cpu.release();
        }catch(IllegalStateException|SecurityException e){
            Toast.makeText(this,"系统未允许后台保活",Toast.LENGTH_SHORT).show();
            stopSelf();
        }
    }

    @Override public void onDestroy(){
        if(cpu.isHeld())cpu.release();
        if(instance==this)instance=null;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent){return null;}
}
