package dev.wrist.ai;

import android.app.Dialog;
import android.graphics.Color;
import android.util.Base64;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.nio.charset.StandardCharsets;

final class HtmlPreview extends Dialog {
    private final WebView browser;
    private final String page;

    HtmlPreview(Main host,String source,boolean square){
        super(host,android.R.style.Theme_Material_NoActionBar_Fullscreen);
        int width=host.getResources().getDisplayMetrics().widthPixels;
        LinearLayout root=new LinearLayout(host);
        root.setBackgroundColor(Color.BLACK);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        int side=square?0:width/10;
        root.setPadding(side,square?0:width/9,side,square?0:width/14);

        // Generated documents must never share the chat WebView or its Java bridge.
        browser=new WebView(host);
        browser.setBackgroundColor(Color.BLACK);
        WebSettings settings=browser.getSettings();
        settings.setBlockNetworkLoads(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setJavaScriptEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        browser.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                if("data".equals(r.getUrl().getScheme()))return null;
                return new WebResourceResponse("text/plain","UTF-8",null);
            }
        });
        browser.setDownloadListener((url,agent,disposition,type,size)->{});
        String head="<!doctype html><meta charset=utf-8>"+
            "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'\">"+
            "<meta name=viewport content=\"width=360,user-scalable=no\">"+
            "<style>html{color-scheme:dark;background:#10151c;color:white;font:18px sans-serif}body{margin:8px;overflow-wrap:anywhere}img,canvas,svg{max-width:100%}button,input,select{font:inherit}</style>";
        page=Base64.encodeToString((head+source).getBytes(StandardCharsets.UTF_8),Base64.NO_WRAP);
        root.addView(browser,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout bar=new LinearLayout(host);
        for(String label:new String[]{"返回","重跑"}){
            Button button=new Button(host);
            button.setText(label);
            button.setTextSize(13);
            button.setTextColor(0xffdcc5ff);
            button.setOnClickListener(v->{if(label.equals("返回"))dismiss();else runPage();});
            bar.addView(button,width*29/100,width/7);
        }
        root.addView(bar);
        setContentView(root);
        runPage();
    }

    private void runPage(){
        browser.loadData(page,"text/html","base64");
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e){
        if(e.getAction()==MotionEvent.ACTION_SCROLL){
            float delta=e.getAxisValue(MotionEvent.AXIS_VSCROLL);
            if(delta==0)delta=e.getAxisValue(MotionEvent.AXIS_SCROLL);
            browser.scrollBy(0,Math.round(-delta*browser.getHeight()/4));
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    @Override protected void onStop(){
        ((ViewGroup)browser.getParent()).removeView(browser);
        browser.destroy();
        super.onStop();
    }
}
