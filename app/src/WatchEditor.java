package dev.wrist.ai;

import android.app.Dialog;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.text.InputType;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.*;
import android.view.inputmethod.*;
import android.widget.*;
import org.json.JSONObject;

final class WatchEditor extends Dialog {
    private final Main host;
    private final EditText input;
    private final int token;

    WatchEditor(Main activity, int id, String text, String type, boolean square, boolean spaceBreak) {
        super(activity, android.R.style.Theme_Material_NoActionBar_Fullscreen);
        host=activity;
        token=id;
        int width=activity.getResources().getDisplayMetrics().widthPixels;
        LinearLayout box=new LinearLayout(activity);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.BLACK);
        input=new EditText(activity);
        input.setTextColor(Color.WHITE);
        input.setTextSize(13);
        input.setGravity(Gravity.START|Gravity.TOP);
        input.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        int flags=InputType.TYPE_CLASS_TEXT;
        if(type.equals("key"))flags|=InputType.TYPE_TEXT_VARIATION_PASSWORD|InputType.TYPE_TEXT_FLAG_MULTI_LINE;
        else if(type.equals("number"))flags=InputType.TYPE_CLASS_NUMBER|InputType.TYPE_NUMBER_FLAG_DECIMAL;
        else if(type.equals("textarea"))flags|=InputType.TYPE_TEXT_FLAG_MULTI_LINE;
        input.setInputType(flags);
        input.setImeOptions(EditorInfo.IME_ACTION_DONE|EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        input.setText(text);
        input.setSelection(input.length());
        if(spaceBreak && type.equals("textarea"))input.addTextChangedListener(new SpaceBreak());
        GradientDrawable bg=new GradientDrawable();
        bg.setColor(0xff211c30);
        bg.setCornerRadius(width*.06f);
        bg.setStroke(2,0xffb898ed);
        input.setBackground(bg);
        int pad=width/24;
        input.setPadding(pad,pad,pad,pad);
        box.addView(input,width*(square?92:72)/100,width*40/100);
        LinearLayout buttons=new LinearLayout(activity);
        for(String label:new String[]{"取消","完成"}){
            Button button=new Button(activity);
            button.setText(label);
            button.setTextColor(label.equals("完成")?0xffdbc5ff:0xffd9d2e5);
            button.setTextSize(12);
            button.setOnClickListener(v->{if(label.equals("完成"))commit();else cancel();});
            buttons.addView(button,width*(square?42:28)/100,width/6);
        }
        buttons.setGravity(Gravity.CENTER);
        box.addView(buttons);
        setContentView(box);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING);
        input.setOnEditorActionListener((v,action,event)->{
            if(action!=EditorInfo.IME_ACTION_DONE)return false;
            input.post(this::commit);
            return true;
        });
        input.requestFocus();
    }
    private static final class SpaceBreak implements TextWatcher {
        private int next=-1, spaces;
        public void beforeTextChanged(CharSequence s,int start,int count,int after){}
        public void onTextChanged(CharSequence s,int start,int before,int count){
            if(start!=next || before!=0)spaces=0;
            next=start+count;
            // Count only adjacent single insertions, never indentation in a pasted block.
            if(before==0 && count==1 && s.charAt(start)==' ')spaces++;
            else spaces=0;
        }
        public void afterTextChanged(Editable s){
            if(spaces!=3)return;
            spaces=0;
            if(BaseInputConnection.getComposingSpanStart(s)<0)s.replace(next-3,next,"\n");
        }
    }
    private boolean opened;
    @Override public void onWindowFocusChanged(boolean focused){
        super.onWindowFocusChanged(focused);
        if(focused&&!opened){
            opened=true;
            input.post(()->{
                if(isShowing()&&input.hasWindowFocus())
                    host.getSystemService(InputMethodManager.class).showSoftInput(input,0);
            });
        }
    }
    private void commit(){
        if(!isShowing())return;
        String value=input.getText().toString();
        dismiss();
        host.js("finishEdit("+token+","+JSONObject.quote(value)+")");
    }
}
