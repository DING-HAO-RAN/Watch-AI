package dev.wrist.ai;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class PreviewPage {
    private static final Pattern VIEWPORT=Pattern.compile("(?i)<meta\\s+[^>]*\\bname\\s*=\\s*['\"]?viewport\\b[^>]*>");
    private static final Pattern HEAD=Pattern.compile("(?is)^(?:\\s++|<!--.*?-->)*+(?:<!doctype[^>]*>)?(?:\\s++|<!--.*?-->)*+(<html\\b[^>]*>)?\\s*(<head\\b[^>]*>)?");
    private static final Pattern THREE=Pattern.compile("\\b(THREE|OrbitControls)\\b|three(?:\\.module)?(?:\\.min)?\\.js");
    private static final Pattern CDN=Pattern.compile("(?i)<script\\b[^>]*\\bsrc\\s*=\\s*['\"][^'\"]*/(?:three(?:\\.module)?(?:\\.min)?|OrbitControls)\\.js(?:\\?[^'\"]*)?['\"][^>]*>\\s*</script\\s*>");
    private static final Pattern IMPORT=Pattern.compile("\\bimport\\s+(\\*\\s+as\\s+\\w+|\\{[\\w,\\s]+\\})\\s+from\\s+['\"](three|[^'\"]*/(?:three(?:\\.module)?(?:\\.min)?|OrbitControls)\\.js(?:\\?[^'\"]*)?)['\"]\\s*;?");

    static boolean usesThree(String html){return THREE.matcher(html).find();}

    static String assemble(String source,String head){
        String html=VIEWPORT.matcher(source).replaceAll("");
        if(usesThree(html)){
            html=CDN.matcher(html).replaceAll("");
            Matcher m=IMPORT.matcher(html);
            StringBuffer replaced=new StringBuffer();
            while(m.find()){
                String target=m.group(1);
                if(target.startsWith("*"))target=target.replaceFirst("^\\*\\s+as\\s+","");
                else target=target.replaceAll("\\s+as\\s+",":");
                m.appendReplacement(replaced,Matcher.quoteReplacement("const "+target+" = window.THREE;"));
            }
            html=m.appendTail(replaced).toString();
        }
        Matcher opening=HEAD.matcher(html);
        opening.find();
        String root=opening.group(1), header=opening.group(2);
        String body=html.substring(opening.end());
        if(header==null && !body.matches("(?is)^<(?:meta|link|title|style|body|base)\\b.*"))
            body="</head><body>"+body;
        return "<!doctype html>"+(root==null?"<html>":root)+(header==null?"<head>":header)+head+"\n"+body;
    }
}
