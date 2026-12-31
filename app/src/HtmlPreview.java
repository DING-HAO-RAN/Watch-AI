package dev.wrist.ai;

import android.app.Dialog;
import android.content.res.AssetManager;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.util.TypedValue;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.io.*;

final class HtmlPreview extends Dialog {
    private final WebView browser;
    private final LinearLayout bar;
    private final Button toggle,code,move;
    private boolean moving;
    private final ScrollView scroll;
    private final TextView text;
    private final int size;
    private final String source;
    private String page,error;
    private boolean closed,paused,loaded;
    private final PreviewSensors sensors;
    private void updateSensors(){
        if(sensors==null)return;
        if(!closed && loaded && !paused && !reading() && hasFocus)sensors.start(browser);
        else sensors.stop();
    }
    private boolean hasFocus;
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        hasFocus=focused;
        updateSensors();
    }

    HtmlPreview(Main host,String source,boolean square){
        super(host,android.R.style.Theme_Material_NoActionBar_Fullscreen);
        this.source=source;
        sensors=source.contains("watchsensor")?host.sensors():null;
        paused=!host.resumed;
        var metrics=host.getResources().getDisplayMetrics();
        size=Math.min(metrics.widthPixels,metrics.heightPixels);
        FrameLayout root=new FrameLayout(host);
        root.setBackgroundColor(0xff101019);
        // Generated documents never share the trusted WebView or its native bridge.
        browser=new WebView(host);
        browser.setBackgroundColor(0xff101019);
        WebSettings settings=browser.getSettings();
        settings.setBlockNetworkLoads(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setJavaScriptEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setSupportZoom(false);
        settings.setDisplayZoomControls(false);
        browser.setWebViewClient(new WebViewClient(){
            @Override public void onPageFinished(WebView view,String url){
                loaded=true;
                updateSensors();
            }
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                if("data".equals(r.getUrl().getScheme()))return null;
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        browser.setDownloadListener((url,agent,disposition,type,bytes)->{});
        root.addView(browser);
        scroll=new ScrollView(host);
        scroll.setBackgroundColor(0xff11101b);
        text=new TextView(host);
        text.setTypeface(Typeface.MONOSPACE);
        text.setTextColor(0xffe7defc);
        text.setTextSize(TypedValue.COMPLEX_UNIT_PX,size*.038f);
        int side=square?size/20:size/7;
        text.setPadding(side,side,side,size/3);
        scroll.addView(text);
        scroll.setVisibility(View.GONE);
        root.addView(scroll);

        bar=new LinearLayout(host);
        bar.setGravity(Gravity.CENTER);
        bar.setBackground(pill(0xf5252133));
        bar.setOrientation(LinearLayout.VERTICAL);
        LinearLayout view=new LinearLayout(host),actions=new LinearLayout(host);
        move=button("移动",v->{
            moving=!moving;
            moveLabel();
            transform(moving?"move":"interact",1);
        });
        view.addView(move);
        view.addView(button("整页",v->transform("fit",square?.96f:.68f)));
        view.addView(button("复位",v->{
            moving=false;
            moveLabel();
            transform("reset",1);
        }));
        actions.addView(button("返回",v->dismiss()));
        actions.addView(button("重跑",v->runPage()));
        code=button("源码",v->{showSource(!reading());collapse();});
        actions.addView(code);
        bar.addView(view,size*66/100,size/8);
        bar.addView(actions,size*66/100,size/8);
        root.addView(bar,bottom(size*70/100,size*27/100,square?size/7:size/6));
        toggle=button("•••",v->{
            if(bar.isShown())collapse();
            else{
                bar.setVisibility(View.VISIBLE);
                ((Button)v).setText("⌄");
                v.setContentDescription("收起工具栏");
            }
        });
        toggle.setBackground(pill(0xe436304a));
        root.addView(toggle,bottom(size/5,size/9,size/38));
        collapse();
        setContentView(root);
        browser.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onConsoleMessage(ConsoleMessage m){
                String marker="WatchPreviewError:";
                if(!closed&&error==null&&m.message().startsWith(marker)){
                    error=m.message().substring(marker.length(),Math.min(300,m.message().length()));
                    if(!bar.isShown())collapse();
                }
                return true;
            }
        });
        host.pool.execute(()->{
            try{
                AssetManager assets=host.getAssets();
                StringBuilder html=new StringBuilder();
                appendAsset(html,assets,"preview.html");
                if(PreviewPage.usesThree(source)){
                    html.append("<script>\n");
                    appendAsset(html,assets,"three.min.js");
                    html.append("\n</script>\n");
                }
                String document=PreviewPage.assemble(source,html.toString());
                host.runOnUiThread(()->{if(!closed){page=document;runPage();}});
            }catch(IOException e){
                host.runOnUiThread(()->{if(!closed){error="离线组件加载失败";collapse();}});
            }
        });
    }

    private static void appendAsset(StringBuilder out,AssetManager assets,String name)throws IOException{
        try(Reader in=new InputStreamReader(assets.open(name),"UTF-8")){
            char[] buffer=new char[8192];
            int n;
            while((n=in.read(buffer))!=-1)out.append(buffer,0,n);
        }
    }

    private FrameLayout.LayoutParams bottom(int width,int height,int margin){
        FrameLayout.LayoutParams p=new FrameLayout.LayoutParams(width,height,Gravity.BOTTOM|Gravity.CENTER_HORIZONTAL);
        p.bottomMargin=margin;
        return p;
    }

    private GradientDrawable pill(int color){
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(color);
        bg.setCornerRadius(size);
        bg.setStroke(Math.max(1,size/300),0x557f71a0);
        return bg;
    }

    private Button button(String label,View.OnClickListener action){
        Button b=new Button(getContext(),null,android.R.attr.borderlessButtonStyle);
        b.setText(label);
        b.setPadding(0,0,0,0);
        b.setMinWidth(0);
        b.setMinHeight(0);
        b.setTextSize(TypedValue.COMPLEX_UNIT_PX,size*.046f);
        b.setTextColor(0xffede5ff);
        b.setLayoutParams(new LinearLayout.LayoutParams(size*22/100,-1));
        b.setOnClickListener(action);
        return b;
    }

    private void moveLabel(){
        move.setText(moving?"交互":"移动");
    }

    private void transform(String action,float margin){
        showSource(false);
        browser.evaluateJavascript("window.previewView && window.previewView('"+action+"',"+margin+")",null);
        collapse();
    }

    private void collapse(){
        bar.setVisibility(View.GONE);
        toggle.setText(error==null||reading()?(moving&&!reading()?"移动":"•••"):"报错");
        toggle.setTextColor(error==null||reading()?0xffede5ff:0xffffb6ab);
        toggle.setContentDescription(error==null?"展开工具栏":"展开工具栏，查看源码和报错");
    }

    private boolean reading(){return scroll.getVisibility()==View.VISIBLE;}

    private void showSource(boolean show){
        if(show==reading())return;
        scroll.setVisibility(show?View.VISIBLE:View.GONE);
        browser.setVisibility(show?View.INVISIBLE:View.VISIBLE);
        updateSensors();
        code.setText(show?"预览":"源码");
        if(show){
            browser.onPause();
            text.setText(error==null?source:"运行报错\n"+error+"\n\n"+source);
            scroll.scrollTo(0,0);
        }else{
            text.setText("");
            if(!paused)browser.onResume();
        }
    }

    void pausePage(){paused=true;updateSensors();browser.onPause();}
    void resumePage(){paused=false;if(!reading())browser.onResume();updateSensors();}

    private void runPage(){
        if(page==null)return;
        loaded=false;
        updateSensors();
        error=null;
        moving=false;
        moveLabel();
        showSource(false);
        collapse();
        // An insecure, offline origin prevents implicit access to secure-context sensor APIs.
        browser.loadDataWithBaseURL("http://preview.invalid/",page,"text/html","UTF-8",null);
    }

    @Override public void onBackPressed(){
        if(bar.isShown())collapse();
        else if(reading()){showSource(false);collapse();}
        else dismiss();
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e){
        if(e.getAction()==MotionEvent.ACTION_SCROLL){
            float delta=e.getAxisValue(MotionEvent.AXIS_VSCROLL);
            if(delta==0)delta=e.getAxisValue(MotionEvent.AXIS_SCROLL);
            (reading()?scroll:browser).scrollBy(0,Math.round(-delta*size/4));
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    @Override protected void onStop(){
        closed=true;
        updateSensors();
        ((ViewGroup)browser.getParent()).removeView(browser);
        browser.destroy();
        super.onStop();
    }
}
