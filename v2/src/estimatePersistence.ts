import {initialSettings,type EstimateSettings} from "./estimateBook";
import type {Measurement,EstimateLine} from "./priceBooks";

export type EstimateStage="specs"|"output"|"books"|"factors"|"entry"|"results";
export type EstimateReviewState={settings:EstimateSettings;dismissed:string[];addonQuantities:Record<string,string>;area:{ground:string;basement:string;upper:string;lower:string;upperCount?:number;lowerCount?:number}};
export const initialReviewState=():EstimateReviewState=>({settings:initialSettings(),dismissed:[],addonQuantities:{},area:{ground:"",basement:"",upper:"",lower:"",upperCount:0,lowerCount:0}});
export type EstimateSnapshot={drawing?:import("./takeoff/Takeoff").Drawing;version:1;priceYear:1404;disciplines:string[];catalogVersions:Record<string,string>;inputs:Measurement[];lines:EstimateLine[];review:EstimateReviewState;importSource:string;entryMode:"manual"|"file";stage:EstimateStage;manuallySelected:boolean};
export type SavedEstimateMeta={id:string;company_id:string;project_id:string|null;contract_id:string|null;title:string;price_year:number;revision:number;created_at:string;updated_at:string};
export const META_COLUMNS="id,company_id,project_id,contract_id,title,price_year,revision,created_at,updated_at";
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
export function restoreEstimate(value:unknown):EstimateSnapshot{
 if(!object(value)||value.version!==1||value.priceYear!==1404||!Array.isArray(value.disciplines)||!value.disciplines.every(x=>typeof x==="string"&&/^\d{2,3}$/.test(x))||!Array.isArray(value.inputs)||!Array.isArray(value.lines)||value.inputs.length>1000||value.lines.length>5000||!object(value.review)||!object(value.review.settings)||!object(value.catalogVersions))throw Error("ساختار برآورد ذخیره‌شده معتبر نیست یا به نسخه دیگری تعلق دارد.");
 const s=value as unknown as EstimateSnapshot;
 const validRow=(x:Measurement)=>object(x)&&[x.id,x.code,x.description,x.unit,x.quantity].every(t=>typeof t==="string");
 if(!s.inputs.every(validRow)||!s.lines.every(x=>validRow(x)&&Array.isArray(x.candidates)&&typeof x.accepted==="boolean")||!Array.isArray(s.review.dismissed)||!object(s.review.addonQuantities)||!object(s.review.area)||!["specs","books","factors","entry","results","output"].includes(s.stage)||!["manual","file"].includes(s.entryMode)||typeof s.importSource!=="string")throw Error("اطلاعات متره یا تنظیمات ذخیره‌شده نامعتبر است.");
 const d=s.drawing;
 if(d!==undefined&&(!d||!Array.isArray(d.sheets)||!Array.isArray(d.marks)||!Array.isArray(d.ignored)||d.marks.length>1000||
  !d.sheets.every(sh=>sh&&sh.width>0&&sh.height>0&&Array.isArray(sh.shapes)&&(sh.image===undefined||typeof sh.image==="string"&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(sh.image)))||
  !d.marks.every(m=>m&&m.shape&&Array.isArray(m.shape.points)&&d.sheets.some(sh=>sh.id===m.sheet))))throw Error("اطلاعات نقشه ذخیره‌شده معتبر نیست.");
 // Preserve stored historical row prices, not prices from the current catalog.
 return structuredClone(s);
}
export function snapshotText(s:EstimateSnapshot){return JSON.stringify(s)}

export const floorCount=(value:unknown)=>Math.max(0,Math.min(100,Math.trunc(Number(value)||0)));
export const floorValues=(text:string,count:number)=>Array.from({length:count},(_,i)=>String(text||"").split(/[؛;\n]/)[i]||"");
export function floorCounts(area:EstimateReviewState["area"]){
 const up=area.upper.trim()?area.upper.split(/[؛;\n]/).length:0;
 const down=(area.basement.trim()?1:0)+(area.lower.trim()?area.lower.split(/[؛;\n]/).length:0);
 return {upper:floorCount(area.upperCount??up),lower:floorCount(area.lowerCount??down)}
}
