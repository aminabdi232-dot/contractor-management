export type Sheet={name:string;rows:Record<number,Record<string,string>>;formulas:Record<string,string>};
export type ContractEntry = {
 id:string; parentId:string|null; project:string; internalNo:string; originalNo:string; subject:string;
 start:string; end:string; duration:string; employer:string; contractor:string; currency:"IRR"|"USD"|"IRT"|"EUR";
 amount:number|null; amountText:string; timeAmendment:string; tenderNo:string;
 advance:number|null; advanceRate:number|null; retention:string; priceList:string; adjustmentBase:string;
 coefficients:string; deductions:string; contractType:string; notes:string; reserved:boolean;
 projectName?:string; source?:string; warnings?:string[];
};
export type BillEntry = {
 id:string; block:string; kind:"work"|"adjustment"; no:number; related:string;
 start:string; end:string; sent:string; notified:string; claimed:number|null; approved:number|null;
 formulaApproval:boolean; status:string; paymentDate:string; paid:number|null; materials:number|null;
 projectName?:string; source?:string; warnings?:string[];
 cached?:{claimedPeriod?:number;approvedPeriod?:number;paidTotal?:number;withoutTotal?:number;withoutPeriod?:number};
};
export type ParseResult<T>={rows:T[];warnings:string[]};
export type LedgerProps<T>={
 rows:T[];onChange:(rows:T[])=>void|boolean;onEditing?:(value:boolean)=>void;
 canCreate:boolean;canUpdate:boolean;canDelete:boolean;
 notify:(message:string)=>void;
};
