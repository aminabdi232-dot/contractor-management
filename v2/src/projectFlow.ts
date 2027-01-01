import type {TemplateClause} from "./contractLegalTemplates";
export type EstimateSource={id:string;revision:number;title:string;amount:string;projectId:string;parentId:string};
export type TenderDraft={type:string;scope:string;clauses:TemplateClause[]};
export type TenderSource={id:string;number:string;title:string;projectId:string;company:string;draft:TenderDraft;estimate?:EstimateSource};
