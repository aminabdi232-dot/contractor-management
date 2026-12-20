# Contractor Management V2

سامانه تحت وب فارسی برای مدیریت شرکت‌های پیمانکاری و پروژه‌ها.

## اجرا
```bash
npm install
npm run dev
```

## ساخت نسخه انتشار
```bash
npm run build
```

## زیرساخت
- React + TypeScript + Vite
- Supabase Auth + PostgreSQL + Row Level Security
- رابط فارسی RTL و طراحی ماژولار

کلید استفاده‌شده در فرانت‌اند از نوع Publishable است و مجوز دسترسی واقعی را سیاست‌های RLS دیتابیس تعیین می‌کنند. هرگز کلید Secret یا Service Role را در مرورگر قرار ندهید.

نسخه دوم در پوشه `v2` ساخته می‌شود تا فایل‌های نسخه قبلی در ریشه مخزن دست‌نخورده بمانند.