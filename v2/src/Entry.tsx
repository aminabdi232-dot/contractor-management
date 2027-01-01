import {useState,type FormEvent,type ReactNode} from "react";
import {ArrowLeft, Eye, EyeOff, KeyRound, UserRound, CircleAlert} from "lucide-react";
import {Recovery} from "./Recovery";

export function Identity(){
  return <div className="firm-brand"><img width="40" height="40" alt="" src="./brand-icon-192.png"/>سامانه فنی و مهندسی</div>;
}
export function CopyrightFooter({className=""}:{className?:string}){
 const year=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{year:"numeric",timeZone:"Asia/Tehran"}).format(new Date());
 return <footer className={"copyright-footer "+className}><span>© {year} سامانه فنی و مهندسی</span><span>تمامی حقوق مادی و معنوی محفوظ است.</span></footer>;
}
export function Entrance({children}:{children:ReactNode}){
  return <main className="entrance">
    <section className="entry-side">
      <Identity/>
      <div className="entry-body">{children}</div>
      <CopyrightFooter className="entry-copyright"/>
    </section>
    <div className="blueprint">
      <div className="plan-art" role="img" aria-label="تصویر گذار از ساخت‌وساز سنتی به مهندسی دیجیتال، مدل‌سازی اطلاعات ساختمان و شهرهای آینده"/>
      <div className="plan-key"><i aria-hidden="true"/><div><strong>از نقشه تا تحویل قطعی</strong><span>دفتر فنی هوشمند؛ مدیریت یکپارچه برآورد، پیمان و کنترل پروژه</span></div></div>
    </div>
  </main>
}
type Props={
  recovery:"request"|"reset"|null; recover:()=>void; close:()=>void;
  signup:boolean; toggle:()=>void; submit:(e:FormEvent<HTMLFormElement>)=>void;
  busy:boolean; error:string;
};
export function Account({recovery,recover,close,signup,toggle,submit,busy,error}:Props){
  const [reveal,setReveal]=useState(false);
  if(recovery)return <Entrance><Recovery reset={recovery==="reset"} close={close}/></Entrance>;
  const confirmed=error.startsWith("حساب ساخته شد");
  return <Entrance><div className="entry-form">
    <h1>{signup?"ایجاد حساب کاربری":"ورود به حساب کاربری"}</h1>
    <p>{signup?"اگر دعوت‌نامه دارید، با همان ایمیل ثبت‌نام کنید.":"برای ورود به فضای کاری شرکت، اطلاعات حساب خود را وارد کنید."}</p>
    <form onSubmit={submit}>
      <label htmlFor="login-id">{signup?"ایمیل":"شماره همراه یا ایمیل"}</label>
      <div className="entry-field"><UserRound size={19}/>
        <input id="login-id" name="identifier" type={signup?"email":"text"} dir="ltr" spellCheck={false}
          autoCapitalize="off" autoComplete="username" required placeholder={signup?"name@example.com":"09xxxxxxxxx"}/>
      </div>
      <div className="password-label"><label htmlFor="login-pass">رمز عبور</label>
        {!signup&&<button type="button" className="entry-link" disabled={busy} onClick={()=>{setReveal(false);recover()}}>رمز عبور را فراموش کرده‌ام</button>}</div>
      <div className="entry-field"><KeyRound size={19}/>
        <input id="login-pass" name="password" dir="ltr" type={reveal?"text":"password"}
          autoComplete={signup?"new-password":"current-password"} minLength={signup?8:undefined} required placeholder={signup?"حداقل ۸ نویسه":"••••••••"}/>
        <button type="button" aria-label={reveal?"پنهان کردن رمز":"نمایش رمز عبور"} aria-pressed={reveal} onClick={()=>setReveal(v=>!v)}>{reveal?<EyeOff size={19}/>:<Eye size={19}/>}</button>
      </div>
      {error&&<div className={confirmed?"entry-confirm":"entry-warning"} role={confirmed?"status":"alert"}><CircleAlert size={18}/>{error}</div>}
      <button type="submit" className="entry-submit" disabled={busy}>
        {busy?(signup?"در حال ساخت حساب…":"در حال ورود…"):(signup?"ایجاد حساب":"ورود به سامانه")} <ArrowLeft size={18}/>
      </button>
    </form>
    <div className="entry-alternate">{signup?"حساب کاربری دارید؟":"هنوز حساب ندارید؟"}
      <button type="button" className="entry-link" disabled={busy} onClick={()=>{setReveal(false);toggle()}}>{signup?"ورود به سامانه":"ثبت‌نام با ایمیل"}</button></div>
  </div></Entrance>;
}

export function authMessage(error:unknown){
  const code=(error as {code?:string})?.code;
  switch(code){
    case "invalid_credentials":return "شماره همراه، ایمیل یا رمز عبور صحیح نیست.";
    case "email_not_confirmed":return "ابتدا ایمیلتان را با پیوندی که دریافت کرده‌اید تأیید کنید.";
    case "weak_password":return "رمز عبور قوی‌تری انتخاب کنید.";
    case "over_request_rate_limit":case "over_email_send_rate_limit":return "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.";
    case "signup_disabled":return "ثبت‌نام در حال حاضر فعال نیست.";
    case "email_address_invalid":case "validation_failed":return "ایمیل یا شماره همراه را بررسی کنید.";
    default:return navigator.onLine?"درخواست انجام نشد. اطلاعات حساب و اتصال به سرور را بررسی کنید.":"اتصال اینترنت قطع است. پس از برقراری اتصال دوباره تلاش کنید.";
  }
}
