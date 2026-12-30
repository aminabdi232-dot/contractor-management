import React from "react";
import ReactDOM from "react-dom/client";
import {initializeRuntimeConfig} from "./runtimeConfig";
import "./styles.css";
import "./workspace.css";
const root=ReactDOM.createRoot(document.getElementById("root")!);
async function start(){
  try{
    await initializeRuntimeConfig();
    const {default:App}=await import("./App");
    root.render(<React.StrictMode><App/></React.StrictMode>);
  }catch(error){
    root.render(<main dir="rtl" style={{maxWidth:620,margin:"4rem auto",padding:24}} role="alert">
      <h1>اتصال به سامانه ممکن نیست</h1>
      <p>{error instanceof Error?error.message:"خطا در راه‌اندازی سامانه"}</p>
      <p>تنظیمات نصب را بررسی کنید و دوباره وارد شوید.</p>
      <button onClick={()=>location.reload()}>تلاش مجدد</button>
    </main>);
  }
}
void start();
