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
    private String requested="";
    private float peak;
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

    void start(WebView view){start(view,"");}

    void start(WebView view,String fields){
        if(target==view && requested.equals(fields))return;
        stop();
        target=view;
        requested=fields;
        List<String> keys=Arrays.asList(fields.split(","));
        for(String key:available.keySet()){
            if(dashboard ? fields.equals("*")||keys.contains(key) : prefs.getBoolean(key,false))
                manager.registerListener(this,available.get(key),vibration()?20000:100000);
        }
    }

    private boolean vibration(){return dashboard && requested.equals("linear");}

    void stop(){
        if(target==null)return;
        manager.unregisterListener(this);
        target.removeCallbacks(publish);
        target=null;
        values.clear();
        peak=0;
        pending=false;
    }

    @Override public void onSensorChanged(SensorEvent event){
        if(target==null)return;
        String key=types.get(event.sensor.getType());
        if(key==null||(!dashboard&&!prefs.getBoolean(key,false)))return;
        for(float v:event.values)if(!Float.isFinite(v))return;
        if(vibration()){
            // Retain the largest sampled impulse between two UI frames.
            float[] v=event.values;
            float power=v[0]*v[0]+v[1]*v[1]+v[2]*v[2];
            if(power<peak)return;
            peak=power;
        }
        float[] reading=event.values.clone();
        // Dashboard and HTML expose device axes. The physical dials follow the displayed watch face.
        if(dashboard && !requested.equals("*") && reading.length>=3 && target.getDisplay()!=null){
            float x=reading[0],y=reading[1];
            switch(target.getDisplay().getRotation()){
                case android.view.Surface.ROTATION_90: reading[0]=-y;reading[1]=x;break;
                case android.view.Surface.ROTATION_180: reading[0]=-x;reading[1]=-y;break;
                case android.view.Surface.ROTATION_270: reading[0]=y;reading[1]=-x;break;
            }
        }
        values.put(key,reading);
        if(!pending){
            pending=true;
            target.postDelayed(publish,100);
        }
    }

    private final Runnable publish=()->{
        pending=false;
        if(target==null)return;
        peak=0;
        String data=new JSONObject(values).toString();
        target.evaluateJavascript("window.dispatchEvent(new CustomEvent('watchsensor',{detail:"+data+"}))",null);
    };

    @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
}
