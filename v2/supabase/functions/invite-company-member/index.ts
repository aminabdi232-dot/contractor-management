import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.0";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const url=Deno.env.get("SUPABASE_URL")!,anonKey=Deno.env.get("SUPABASE_ANON_KEY")!,serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader=req.headers.get("Authorization");if(!authHeader)return json({error:"ورود به حساب لازم است."},401);
  const caller=createClient(url,anonKey,{global:{headers:{Authorization:authHeader}}});
  const {data:{user},error:userError}=await caller.auth.getUser();if(userError||!user)return json({error:"نشست کاربر معتبر نیست."},401);
  const admin=createClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
  const redirectTo=Deno.env.get("APP_INVITATION_REDIRECT_URL");
  if(!redirectTo)return json({error:"نشانی بازگشت دعوت‌نامه تنظیم نشده است."},503);
  const redirectUrl=new URL(redirectTo);
  if(redirectUrl.username||redirectUrl.password||redirectUrl.hash||redirectUrl.search||(redirectUrl.protocol!=="https:" && !(redirectUrl.protocol==="http:" && ["localhost","127.0.0.1"].includes(redirectUrl.hostname))))return json({error:"نشانی بازگشت نامعتبر است."},503);
  const body=await req.json(),companyId=String(body.company_id||""),email=String(body.email||"").trim().toLowerCase(),role=String(body.role||"staff");
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"نشانی ایمیل معتبر نیست."},400);
  const allowed=["project_manager","technical_manager","finance_manager","contract_manager","staff","viewer","company_admin"];
  if(!allowed.includes(role))return json({error:"نقش انتخاب‌شده مجاز نیست."},400);
  const {data:membership,error:membershipError}=await admin.from("company_memberships").select("role").eq("company_id",companyId).eq("user_id",user.id).eq("is_active",true).maybeSingle();
  if(membershipError||!membership||!["owner","company_admin"].includes(membership.role))return json({error:"فقط مالک یا مدیر شرکت می‌تواند عضو اضافه کند."},403);
  if(role==="company_admin"&&membership.role!=="owner")return json({error:"ایجاد مدیر شرکت فقط توسط مالک امکان‌پذیر است."},403);
  // Existing authenticated accounts can be attached directly; new accounts receive a Supabase Auth invitation.
  let existingUser:any;
  for(let page=1;;page++){
   const {data:userPage,error:listError}=await admin.auth.admin.listUsers({page,perPage:1000});
   if(listError)throw listError;
   existingUser=userPage.users.find((u:any)=>(u.email||"").toLowerCase()===email);
   if(existingUser||userPage.users.length<1000)break;
  }
  if(existingUser){
   const {data:existingMembership,error:existingMembershipError}=await admin.from("company_memberships").select("id,is_active").eq("company_id",companyId).eq("user_id",existingUser.id).maybeSingle();
   if(existingMembershipError)throw existingMembershipError;
   if(existingMembership?.is_active)return json({error:"این کاربر از قبل عضو فعال شرکت است."},409);
   const change=existingMembership
    ? await admin.from("company_memberships").update({email,role,is_active:true}).eq("id",existingMembership.id)
    : await admin.from("company_memberships").insert({company_id:companyId,user_id:existingUser.id,email,role,is_active:true});
   if(change.error)throw change.error;
   return json({ok:true,added_existing:true,message:"کاربر موجود به شرکت اضافه یا عضویت غیرفعال او فعال شد."});
  }
  const now=new Date().toISOString();
  const {error:expireError}=await admin.from("company_invitations").update({status:"expired"}).eq("company_id",companyId).eq("email",email).eq("status","pending").lte("expires_at",now);
  if(expireError)throw expireError;
  const {data:pending,error:pendingError}=await admin.from("company_invitations").select("id").eq("company_id",companyId).eq("email",email).eq("status","pending").gt("expires_at",now).maybeSingle();
  if(pendingError)throw pendingError;if(pending)return json({error:"برای این ایمیل دعوت‌نامه فعال وجود دارد."},409);
  const {data:invitation,error:insertError}=await admin.from("company_invitations").insert({company_id:companyId,email,role,invited_by:user.id}).select("id").single();
  if(insertError)throw insertError;
  const {error:inviteError}=await admin.auth.admin.inviteUserByEmail(email,{redirectTo});
  if(inviteError){await admin.from("company_invitations").update({status:"failed"}).eq("id",invitation.id);throw inviteError;}
  return json({ok:true,invitation_id:invitation.id,message:"دعوت‌نامه ارسال شد؛ کاربر باید با همین ایمیل وارد سامانه شود."});
 }catch(error){return json({error:error instanceof Error?error.message:"خطای نامشخص در ارسال دعوت‌نامه."},400);}
});
function json(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});}
