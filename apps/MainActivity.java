package io.github.godsaengi.godsaengmung;

import android.app.Activity;
import android.os.*;
import android.content.*;
import android.graphics.Insets;
import android.net.Uri;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import android.util.Base64;
import java.io.*;


public final class MainActivity extends Activity {
    private WebView web;
    private byte[] pendingCard;
    private static final int EXPORT = 100;
    private static final String ORIGIN = "https://appassets.androidplatform.net/";
    private static final String HOME = ORIGIN + "index.html";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xfff5f8f6);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v,wi)->{
                Insets i=wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        getWindow().setStatusBarColor(0xfff5f8f6);
        getWindow().setNavigationBarColor(0xfff5f8f6);
        web = new WebView(this);
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient(){
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request){
                if (HOME.equals(request.getUrl().toString()) && request.isForMainFrame()) {
                    try {
                        return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));
                    } catch(IOException e){ return blocked(); }
                }
                return blocked();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req) {
                return !HOME.equals(req.getUrl().buildUpon().fragment(null).build().toString());
            }
            private WebResourceResponse blocked(){
                return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",null,new ByteArrayInputStream(new byte[0]));
            }
        });
        web.addJavascriptInterface(new LocalActions(),"MungApp");
        web.loadUrl(HOME);
    }
    private void notifyUser(String text) {
        Toast.makeText(this,text,Toast.LENGTH_SHORT).show();
    }
    private void launch(Intent intent) {
        try { startActivity(intent); } catch(ActivityNotFoundException e){ notifyUser("연결할 앱이 없어요."); }
    }
    public final class LocalActions {
        @JavascriptInterface public void share(int index) {
            if(index<0 || index>=19) return;
            runOnUiThread(()->launch(Intent.createChooser(new Intent(Intent.ACTION_SEND)
                .setType("text/plain").putExtra(Intent.EXTRA_TEXT,
                    "갓생멍 1분 CS 퀴즈 🐾 같이 풀어볼래?\nhttps://godsaengi.github.io/godsaengmung/?q="+index),"문제 공유")));
        }
        @JavascriptInterface public void instagram() {
            runOnUiThread(()->launch(new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.instagram.com/godsaeng.dog.ai/"))));
        }
        @JavascriptInterface public void saveCard(String base64) {
            if(base64==null || base64.length()>6000000) return;
            final byte[] bytes;
            try { bytes=Base64.decode(base64, Base64.DEFAULT); } catch(IllegalArgumentException e){return;}
            if(bytes.length<8 || bytes[0]!=(byte)137 || bytes[1]!=80 || bytes[2]!=78 || bytes[3]!=71) return;
            runOnUiThread(()->{
                if (pendingCard!=null) return;
                pendingCard=bytes;
                Intent intent=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("image/png").putExtra(Intent.EXTRA_TITLE,"godsaengmung-"+System.currentTimeMillis()+".png");
                try {startActivityForResult(intent,EXPORT);}
                catch(ActivityNotFoundException e){pendingCard=null;notifyUser("파일 앱을 열 수 없어요.");}
            });
        }
    }
    @Override protected void onActivityResult(int code,int result,Intent data) {
        super.onActivityResult(code,result,data);
        if(code!=EXPORT) return;
        byte[] card=pendingCard;
        pendingCard=null;
        if(result!=RESULT_OK || data==null || data.getData()==null || card==null) return;
        new Thread(()->{
            try(OutputStream dest=getContentResolver().openOutputStream(data.getData())) {
                if(dest==null) throw new IOException();
                dest.write(card);
            } catch(IOException|SecurityException e) {
                runOnUiThread(()->notifyUser("저장할 수 없어요. 다시 시도해 주세요."));return;
            }
            runOnUiThread(()->notifyUser("결과 카드를 저장했어요."));
        }).start();
    }
    @Override public void onBackPressed(){
        web.evaluateJavascript("typeof mungBack==='function' && mungBack()", value->{
            if(!"true".equals(value)) moveTaskToBack(true);
        });
    }
    @Override protected void onDestroy(){
        web.removeJavascriptInterface("MungApp");
        web.destroy();
        super.onDestroy();
    }
}
