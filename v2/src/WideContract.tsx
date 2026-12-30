import {Building2, Copy, Eye, FileText, FolderKanban, Link2, Pencil, Trash2} from "lucide-react";
import "./wide-contracts.css";

type ContractCardProps = {
  row: {
    id: string;
    title?: string | null;
    status?: string | null;
    contract_no?: string | null;
    internal_no?: string | null;
    contract_data?: {sourceExcel?: {internalNo?: string; subject?: string; originalNo?: string}};
  };
  fields?: {key:string;label:string;value:React.ReactNode}[];
  status: string;
  amount: string;
  party?: string;
  project?: string;
  parent?: string;
  subcontract?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  readOnly?: boolean;
  statusControl?: React.ReactNode;
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCopy?: () => void;
};

export function WideContract({
  row, fields, status, amount, party, project, parent, subcontract,
  canEdit, canDelete, readOnly, statusControl, onView, onEdit, onDelete, onCopy
}: ContractCardProps) {
  const source = row.contract_data?.sourceExcel;
  const number = row.contract_no || source?.originalNo;
  const internal = row.internal_no || source?.internalNo;
  return (
    <article className="record-card wide-contract">
      <div className="wc-body">{fields?<div className="report-card-fields">{fields.map(f=><div key={f.key}><small>{f.label}</small>{f.key==="title"?<button type="button" className="wc-title" onClick={onView}>{f.value}</button>:<b className={f.key==="status"?"status-pill":undefined} data-state={f.key==="status"?row.status:undefined}>{f.value}</b>}</div>)}</div>:<>
        <div className="wc-ref">
          <span className="wc-no"><FileText size={17}/><bdi>{number || internal || "بدون شماره"}</bdi></span>
          {number && internal && internal !== number && (
            <span className="wc-internal">ثبت داخلی <bdi>{internal}</bdi></span>
          )}
          <span className="wc-state" data-status={row.status}>{status}</span>
        </div>
        <button type="button" className="wc-title" onClick={onView}>{row.title || source?.subject || "بدون عنوان"}</button>
        {(party || project || parent) && (
          <div className="wc-facts">
            {party && <span><Building2 size={15}/><span>{subcontract ? "پیمانکار" : "کارفرما"} · {party}</span></span>}
            {project && <span><FolderKanban size={15}/><span>پروژه · {project}</span></span>}
            {parent && <span><Link2 size={15}/><span>قرارداد مادر · <bdi>{parent}</bdi></span></span>}
          </div>
        )}
      </>}</div>
      <div className="wc-side">
        {!fields&&<div className="wc-price"><span>مبلغ قرارداد</span><bdi>{amount}</bdi></div>}
        <div className="wc-actions">{statusControl}
          <button type="button" className="wc-view" onClick={onView}><Eye size={16}/>مشاهده</button>
          {!readOnly && <>
            <button type="button" title="ویرایش" aria-label="ویرایش" disabled={!canEdit} onClick={onEdit}><Pencil size={16}/></button>
            {onCopy && <button type="button" title="کپی به قرارداد جدید" aria-label="کپی به قرارداد جدید" onClick={onCopy}><Copy size={16}/></button>}
            <button type="button" className="wc-delete" title="حذف" aria-label="حذف" disabled={!canDelete} onClick={onDelete}><Trash2 size={16}/></button>
          </>}
        </div>
      </div>
    </article>
  );
}
