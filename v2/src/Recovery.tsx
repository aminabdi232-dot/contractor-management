import {useState,type FormEvent} from "react";
import {supabase} from "./supabase";
export const callbackURL=()=>window.engineeringDesktop?undefined:new URL(".",document.baseURI).href;
export function Recovery({reset,close}:{reset:boolean;close:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[done,setDone]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();const fields=new FormData(e.currentTarget);
   const email=String(fields.get("email")||"").trim(),password=String(fields.get("password")||"");
   if(reset&&password!==fields.get("confirm")){setError("تکرار رمز یکسان نیست.");return}
   setBusy(true);setError("");
   try{
     const response=reset?await supabase.auth.updateUser({password}):await supabase.auth.resetPasswordForEmail(email,{redirectTo:callbackURL()});
     if(response.error)throw response.error;
     setDone(true);
   }catch{setError(reset?"تغییر رمز انجام نشد. از پیوند معتبر بازیابی استفاده کنید.":"ارسال درخواست انجام نشد. کمی بعد دوباره تلاش کنید.")}
   finally{setBusy(false)}
 }
 return <div className="auth-screen"><div className="auth-card"><h1>{reset?"رمز عبور جدید":"بازیابی رمز عبور"}</h1>
   {done?<p role="status">{reset?"رمز عبور تغییر کرد.":"اگر حسابی برای این ایمیل وجود داشته باشد، پیوند بازیابی ارسال می‌شود."}</p>:
   <form onSubmit={submit}>{reset?<><label>رمز جدید<input type="password" autoComplete="new-password" name="password" minLength={8} required/></label><label>تکرار رمز<input type="password" autoComplete="new-password" name="confirm" minLength={8} required/></label></>:<label>ایمیل حساب<input name="email" type="email" autoComplete="email" required/></label>}
   {error&&<p className="error" role="alert">{error}</p>}<button disabled={busy} className="primary full">{reset?"ذخیرهٔ رمز":"ارسال پیوند"}</button></form>}
   <button className="text-button" onClick={close} disabled={busy}>بازگشت به سامانه</button></div></div>
}
