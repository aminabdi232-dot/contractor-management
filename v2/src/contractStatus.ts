export const contractStatuses = [
 ["draft","پیش‌نویس"],["active","فعال"],["suspended","تعلیق"],["completed","تکمیل‌شده"],["terminated","خاتمه‌یافته"],["closed","مختومه"],["temporary_handover","تحویل موقت"],["final_handover","تحویل قطعی"],["rescinded","فسخ"],["settled","تسویه"]
].map(([value,label])=>({value,label}));
export const contractStatusLabel=(status:string)=>contractStatuses.find(x=>x.value===status)?.label||status||"—";
