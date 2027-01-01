-- Expand the allowed company template types without modifying existing rows or permissions.
alter table public.company_contract_templates
 drop constraint company_contract_templates_contract_type_check,
 add constraint company_contract_templates_contract_type_check check (contract_type in ('اجرایی','دستمزدی','تهیه و اجرا','تأمین تجهیزات','خرید کالا','اجاره ماشین‌آلات','خدمات','مدیریت پیمان','EPC','مشاوره','سایر','پیمان با شرایط عمومی','اجاره جرثقیل','اجاره آمبولانس','تأمین خودرو رفت‌وبرگشت','تأمین خودرو در اختیار','اجاره خودرو بدون راننده'));
