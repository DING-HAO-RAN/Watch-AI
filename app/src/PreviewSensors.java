package dev.wrist.ai;

import android.content.*;
import android.hardware.*;
import android.webkit.WebView;
import java.util.*;
import org.json.*;

final class PreviewSensors implements SensorEventListener {
    private static final Map<Integer,String> types=new LinkedHashMap<>();
    static {
        types.put(Sensor.TYPE_ACCELEROMETER,"acceleration");
        types.put(Sensor.TYPE_MAGNETIC_FIELD,"magnetic");
        types.put(Sensor.TYPE_GYROSCOPE,"gyro");
        types.put(Sensor.TYPE_GRAVITY,"gravity");
        types.put(Sensor.TYPE_LINEAR_ACCELERATION,"linear");
        types.put(Sensor.TYPE_LIGHT,"light");
        types.put(Sensor.TYPE_PRESSURE,"pressure");
        types.put(Sensor.TYPE_PROXIMITY,"proximity");
        types.put(Sensor.TYPE_AMBIENT_TEMPERATURE,"temperature");
        types.put(Sensor.TYPE_RELATIVE_HUMIDITY,"humidity");
    }

    private final SensorManager manager;
    private final SharedPreferences prefs;
    private final Map<String,Sensor> available=new LinkedHashMap<>();
    private final Map<String,float[]> values=new HashMap<>();
    private WebView target;
    private boolean pending;
    private final boolean dashboard;

    PreviewSensors(Context context){this(context,false);}

    PreviewSensors(Context context,boolean dashboard){
        this.dashboard=dashboard;
        manager=context.getSystemService(SensorManager.class);
        prefs=context.getSharedPreferences("previewSensors",Context.MODE_PRIVATE);
        for(Map.Entry<Integer,String> item:types.entrySet()){
            Sensor sensor=manager.getDefaultSensor(item.getKey());
            if(sensor!=null)available.put(item.getValue(),sensor);
        }
    }

    String status()throws JSONException{
        JSONObject state=new JSONObject();
        for(String key:available.keySet())state.put(key,prefs.getBoolean(key,false));
        return state.toString();
    }

    void allow(String key,boolean enabled){
        if(available.containsKey(key))prefs.edit().putBoolean(key,enabled).apply();
        else if(!enabled && key.equals("all"))prefs.edit().clear().apply();
    }

    void start(WebView view){
        if(target==view)return;
        target=view;
        for(String key:available.keySet())
            if(dashboard||prefs.getBoolean(key,false))manager.registerListener(this,available.get(key),100000);
    }

    void stop(){
        if(target==null)return;
        manager.unregisterListener(this);
        target.removeCallbacks(publish);
        target=null;
        values.clear();
        pending=false;
    }

    @Override public void onSensorChanged(SensorEvent event){
        if(target==null)return;
        String key=types.get(event.sensor.getType());
        if(key==null||(!dashboard&&!prefs.getBoolean(key,false)))return;
        for(float v:event.values)if(!Float.isFinite(v))return;
        values.put(key,event.values.clone());
        if(!pending){
            pending=true;
            target.postDelayed(publish,100);
        }
    }

    private final Runnable publish=()->{
        pending=false;
        if(target==null)return;
        String data=new JSONObject(values).toString();
        target.evaluateJavascript("window.dispatchEvent(new CustomEvent('watchsensor',{detail:"+data+"}))",null);
    };

    @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
}
