# راه‌اندازی backend یارا AI

## انتخاب فنی
- API: Cloudflare Workers
- حساب کاربری و پایگاه داده: Supabase
- کد و نسخه‌بندی: همین مخزن GitHub

این فایل‌ها فقط زیرساخت اولیه‌اند؛ تا زمانی که حساب‌ها ساخته، secrets تنظیم، SQL اجرا و endpointها آزمایش نشوند، backend فعال محسوب نمی‌شود.

## ۱) ساخت پروژه Supabase
1. در https://supabase.com یک پروژه جدید بساز.
2. از SQL Editor محتوای `backend/supabase/schema.sql` را اجرا کن.
3. از Project Settings / API مقادیر Project URL و anon key را بردار.
4. service_role key محرمانه است؛ فقط در Cloudflare Worker secret ذخیره شود و هرگز در سایت یا GitHub قرار نگیرد.

## ۲) ساخت Cloudflare Worker
1. در https://dash.cloudflare.com وارد حساب شو.
2. Workers & Pages → Create → Worker را انتخاب کن.
3. کد `backend/cloudflare-worker/src/index.js` را به‌عنوان Worker بارگذاری کن، یا مخزن را با Workers Builds متصل کن.
4. در Settings → Variables and Secrets این مقادیر را تنظیم کن:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (به‌صورت Secret)
   - `ALLOWED_ORIGIN` (مبدأ دقیق سایت منتشرشده، بدون مسیر)\n   - `TURNSTILE_SECRET_KEY` (Secret؛ برای جلوگیری از ارسال رباتی فرم)\n6. یک KV namespace بساز و با نام `LEAD_RATE_LIMIT` به Worker متصل کن؛ محدودیت اولیه هر IP پنج درخواست در ساعت است.\n7. یک سایت Cloudflare Turnstile بساز و ویجت آن را بعداً به فرم سایت وصل کن؛ تا آن زمان فرم عمومی عمداً درخواست را نمی‌پذیرد.
5. فایل `wrangler.toml` فقط تنظیم اولیه است؛ مبدأ مجاز را پس از انتقال سایت به میزبان نهایی دقیق کن.

## ۳) آزمایش\n- برای ثبت سرنخ، Cloudflare Turnstile و KV باید تنظیم شده باشند؛ این محافظت عمداً fail-closed است.
- `GET /health` باید پاسخ ok بدهد.
- `POST /v1/leads` فقط درخواست اولیه را ثبت می‌کند؛ سفارش، قرارداد یا پرداخت ایجاد نمی‌کند.
- `GET /v1/orders` فقط برای کاربر واردشده با access token معتبر قابل استفاده است.

## ۴) مواردی که هنوز فعال نیستند
- ورود/ثبت‌نام کامل و پنل مدیریت
- بارگذاری خصوصی عکس و ویدئو
- هوش مصنوعی زنده و تولید عکس/ویدئو
- مذاکره خودکار و ارسال ایمیل/واتساپ
- قرارداد الکترونیکی و امضای معتبر
- پرداخت و تسویه بانکی یا رمزارزی

## قانون قیمت‌گذاری مالک
- مبلغ قرارداد مشتری خارجی هرگز کمتر از ۱۰۰ دلار آمریکا نباشد.
- قیمت بالاتر بر اساس محدوده کار، خروجی، تعداد، فوریت و اصلاحات تعیین شود.
- اگر بودجه کمتر است، دامنه خدمات کوچک شود؛ مبلغ زیر ۱۰۰ دلار پیشنهاد نشود.
- قیمت‌گذاری مشتری داخل ایران جداگانه و قابل تنظیم است.

## ایمنی مالی و حقوقی
پرداخت واقعی تا زمان تأیید ارائه‌دهنده مجاز برای کشورها و ذی‌نفعان مربوط فعال نمی‌شود. هیچ راهکار دور زدن تحریم، پنهان‌کردن ذی‌نفع یا وانمودکردن به تسویه بانکی در این پروژه پیاده‌سازی نمی‌شود. کلیدها و رمزها را در چت یا فایل عمومی ارسال نکن.


## وضعیت اجرای واقعی (۷ دسامبر ۲۰۲۶)

- پروژه Supabase ساخته و فعال شده است: `yara-ai`
- Project ref: `tubdtfzeibqhvtguankk`
- Project URL: `https://tubdtfzeibqhvtguankk.supabase.co`
- منطقه: `us-east-1`
- مهاجرت اولیه `yara_initial_schema` اجرا شده و چهار جدول `leads`، `orders`، `order_messages` و `payment_events` با RLS فعال تأیید شده‌اند.
- دسترسی Data API به‌صورت حداقلی تنظیم شده؛ کلید service role هرگز نباید در مرورگر یا مخزن GitHub قرار گیرد.
- Cloudflare Worker هنوز deploy نشده و secrets، Turnstile و KV هنوز پیکربندی نشده‌اند؛ بنابراین API سایت و ثبت lead عمومی هنوز عملیاتی نیست.
