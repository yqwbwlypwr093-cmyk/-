const photo=document.getElementById('photo'),
preview=document.getElementById('preview'),
hint=document.getElementById('fileHint');
photo.addEventListener('change',
()=>{
const f=photo.files&&photo.files[0];
if(!f)return;
const allowed=['image/jpeg','image/png','image/webp'];
if(!allowed.includes(f.type)){
photo.value='';preview.removeAttribute('src');preview.style.display='none';
hint.textContent='فقط فایل JPG، PNG یا WebP مجاز است.';
return;
}
if(f.size>8*1024*1024){
photo.value='';preview.removeAttribute('src');preview.style.display='none';
hint.textContent='حجم عکس باید کمتر از ۸ مگابایت باشد.';
return;
}
if(preview.dataset.objectUrl)URL.revokeObjectURL(preview.dataset.objectUrl);
const objectUrl=URL.createObjectURL(f);preview.dataset.objectUrl=objectUrl;
preview.src=objectUrl;
preview.style.display='block';
hint.textContent=f.name+' · '+(f.size/1024/1024).toFixed(1)+' MB';
}
);
document.getElementById('orderForm').addEventListener('submit', async e=>{
e.preventDefault();
const form=e.currentTarget;
const msg=document.getElementById('formmsg');
const apiBase=(document.documentElement.dataset.apiBase||'').replace(/\\/$/,'');
const button=form.querySelector('button[type="submit"]');
msg.style.display='block';
if(!apiBase){
msg.textContent='درگاه هنوز به سرور متصل نشده است. ابتدا باید اطلاعات پذیرنده زرین‌پال و تنظیمات امن سرور ثبت و تأیید شود؛ هیچ مبلغی دریافت نشده است.';
return;
}
const payload={
name:document.getElementById('customer').value.trim(),
contact:document.getElementById('contact').value.trim(),
details:document.getElementById('details').value.trim(),
plan:document.getElementById('paymentPlan').value
};
button.disabled=true;
button.textContent='در حال اتصال امن به درگاه...';
try{
const response=await fetch(apiBase+'/v1/payments/create',{
method:'POST',
headers:{'content-type':'application/json',...(sessionStorage.getItem('yara_customer_session')?{authorization:'Bearer '+JSON.parse(sessionStorage.getItem('yara_customer_session')).access_token}:{})},
body:JSON.stringify(payload)
});
const data=await response.json();
if(!response.ok) throw new Error(data.message||data.error||'payment_setup_failed');
if(!data.redirect_url) throw new Error('payment_url_missing');
msg.textContent='سفارش اولیه ایجاد شد؛ در حال انتقال به درگاه بانکی...';
window.location.assign(data.redirect_url);
}catch(error){
msg.textContent=error.message==='plan_not_configured'?'قیمت این بسته هنوز توسط مدیریت تنظیم نشده است.':error.message==='rate_limited'?'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کن.':'درخواست پرداخت انجام نشد؛ هیچ پولی کسر نشده است. ('+error.message+')';
button.disabled=false;
button.textContent='ثبت سفارش و پرداخت';
}
});


(()=>{
const dict={
en:{
how:"How it works",
samples:"Portfolio",
order:"Place an order",
faq:"FAQ",
start:"Start order",
eyebrow:"✦ AI advertising studio",
headline:"Show us your product,<br><span class='grad'>get a stunning ad</span>",
lead:"Create professional advertising visuals and content for your product with Yara AI. Simple, fast, and no design skills required.",
try:"Try an order",
view:"View portfolio",
howtitle:"Three steps to your product ad",
howdesc:"We've made ordering simple.",
step1:"Upload your product photo",
step1d:"Choose a clear product photo and select the type of ad you need.",
step2:"Choose an advertising style",
step2d:"Tell us your preferred colors, background, and creative direction.",
step3:"Review your result",
step3d:"Preview the result, request revisions, and receive your final file when production is enabled.",
sampletitle:"A glimpse into Yara",
sampledesc:"Concept examples for different product categories",
orderTitle:"Create a distinctive ad for your product",
orderDesc:"Enter your initial details. This demo form only previews locally; it does not yet send an order or collect payment.",
name:"Name or store",
contact:"Contact information",
kind:"Output type",
details:"Description and preferred style",
photo:"Product photo",
choose:"Choose a product image",
submit:"Preview order",
faqtitle:"Frequently asked questions",
footer:"Creative studio for product advertising"}
,
ar:{
how:"كيف نعمل",
samples:"أعمالنا",
order:"اطلب الآن",
faq:"الأسئلة",
start:"ابدأ الطلب",
eyebrow:"✦ استوديو إعلانات ذكي",
headline:"أرسل منتجك،<br><span class='grad'>واستلم إعلاناً مميزاً</span>",
lead:"أنشئ صوراً ومحتوى إعلانياً احترافياً لمنتجك مع يارا AI بسهولة وسرعة.",
try:"ابدأ طلباً تجريبياً",
view:"شاهد الأعمال",
howtitle:"ثلاث خطوات لإعلان منتجك",
howdesc:"جعلنا الطلب بسيطاً.",
step1:"أرسل صورة المنتج",
step1d:"اختر صورة واضحة وحدد نوع الإعلان المطلوب.",
step2:"اختر أسلوب الإعلان",
step2d:"اكتب الألوان والخلفية والفكرة التي تفضلها.",
step3:"راجع النتيجة",
step3d:"شاهد المعاينة واطلب التعديلات واستلم الملف النهائي عند تفعيل الإنتاج.",
sampletitle:"لمحة من عالم يارا",
sampledesc:"أمثلة تصميمية لفئات منتجات مختلفة",
orderTitle:"أنشئ إعلاناً مميزاً لمنتجك",
orderDesc:"هذا النموذج تجريبي محلي ولا يرسل طلباً أو يستقبل مدفوعات بعد.",
name:"الاسم أو اسم المتجر",
contact:"وسيلة التواصل",
kind:"نوع الملف",
details:"التفاصيل والأسلوب المفضل",
photo:"صورة المنتج",
choose:"اختر صورة المنتج",
submit:"معاينة الطلب",
faqtitle:"الأسئلة الشائعة",
footer:"استوديو إبداعي لإعلانات المنتجات"}
,
es:{
how:"Cómo funciona",
samples:"Portafolio",
order:"Hacer un pedido",
faq:"Preguntas",
start:"Empezar pedido",
eyebrow:"✦ Estudio de publicidad con IA",
headline:"Muéstranos tu producto,<br><span class='grad'>recibe un anuncio increíble</span>",
lead:"Crea imágenes y contenido publicitario profesional para tu producto con Yara AI, de forma sencilla y rápida.",
try:"Pedido de prueba",
view:"Ver portafolio",
howtitle:"Tres pasos para anunciar tu producto",
howdesc:"Hemos simplificado el proceso.",
step1:"Sube la foto de tu producto",
step1d:"Elige una foto clara y selecciona el tipo de anuncio.",
step2:"Elige el estilo del anuncio",
step2d:"Indica los colores, el fondo y la idea que prefieres.",
step3:"Revisa el resultado",
step3d:"Previsualiza, solicita cambios y recibe el archivo final cuando la producción esté activa.",
sampletitle:"Un vistazo a Yara",
sampledesc:"Ejemplos conceptuales para distintas categorías",
orderTitle:"Crea un anuncio único para tu producto",
orderDesc:"Este formulario de demostración solo funciona localmente; todavía no envía pedidos ni cobra pagos.",
name:"Nombre o tienda",
contact:"Datos de contacto",
kind:"Tipo de resultado",
details:"Detalles y estilo preferido",
photo:"Foto del producto",
choose:"Elige una imagen",
submit:"Vista previa del pedido",
faqtitle:"Preguntas frecuentes",
footer:"Estudio creativo de publicidad de productos"}
,
fr:{
how:"Fonctionnement",
samples:"Portfolio",
order:"Commander",
faq:"FAQ",
start:"Commencer",
eyebrow:"✦ Studio publicitaire IA",
headline:"Présentez votre produit,<br><span class='grad'>recevez une publicité remarquable</span>",
lead:"Créez facilement des visuels et contenus publicitaires professionnels avec Yara AI.",
try:"Commande test",
view:"Voir le portfolio",
howtitle:"Trois étapes pour votre publicité",
howdesc:"Nous avons simplifié la commande.",
step1:"Ajoutez la photo du produit",
step1d:"Choisissez une photo nette et le type de publicité souhaité.",
step2:"Choisissez un style publicitaire",
step2d:"Indiquez vos couleurs, votre arrière-plan et votre idée.",
step3:"Vérifiez le résultat",
step3d:"Prévisualisez, demandez des modifications et recevez le fichier final lorsque la production sera activée.",
sampletitle:"Découvrez Yara",
sampledesc:"Exemples conceptuels par catégorie de produits",
orderTitle:"Créez une publicité unique pour votre produit",
orderDesc:"Ce formulaire de démonstration fonctionne localement et n'envoie pas encore de commande ni de paiement.",
name:"Nom ou boutique",
contact:"Coordonnées",
kind:"Type de résultat",
details:"Détails et style souhaité",
photo:"Photo du produit",
choose:"Choisir une image",
submit:"Aperçu de la commande",
faqtitle:"Questions fréquentes",
footer:"Studio créatif de publicité produit"}
,
tr:{
how:"Nasıl çalışır",
samples:"Portföy",
order:"Sipariş ver",
faq:"SSS",
start:"Siparişe başla",
eyebrow:"✦ Yapay zekâ reklam stüdyosu",
headline:"Ürününü göster,<br><span class='grad'>etkileyici reklamını al</span>",
lead:"Yara AI ile ürününüz için profesyonel reklam görselleri ve içerikleri kolayca oluşturun.",
try:"Deneme siparişi",
view:"Portföyü gör",
howtitle:"Ürün reklamınız için üç adım",
howdesc:"Sipariş sürecini kolaylaştırdık.",
step1:"Ürün fotoğrafını yükle",
step1d:"Net bir fotoğraf seçin ve reklam türünü belirleyin.",
step2:"Reklam stilini seç",
step2d:"Renkleri, arka planı ve istediğiniz fikri belirtin.",
step3:"Sonucu incele",
step3d:"Önizleyin, düzenleme isteyin ve üretim açıldığında son dosyayı alın.",
sampletitle:"Yara dünyasından bir bakış",
sampledesc:"Farklı ürün kategorileri için örnek tasarımlar",
orderTitle:"Ürününüz için farklı bir reklam oluşturun",
orderDesc:"Bu demo formu yalnızca yerel önizleme yapar; henüz sipariş göndermez veya ödeme almaz.",
name:"Ad veya mağaza",
contact:"İletişim bilgisi",
kind:"Çıktı türü",
details:"Açıklama ve tercih edilen stil",
photo:"Ürün fotoğrafı",
choose:"Ürün görseli seçin",
submit:"Siparişi önizle",
faqtitle:"Sık sorulan sorular",
footer:"Ürün reklamları için yaratıcı stüdyo"}
,
de:{
how:"So funktioniert es",
samples:"Portfolio",
order:"Bestellen",
faq:"FAQ",
start:"Bestellung starten",
eyebrow:"✦ KI-Werbestudio",
headline:"Zeigen Sie Ihr Produkt,<br><span class='grad'>erhalten Sie eine starke Anzeige</span>",
lead:"Erstellen Sie mit Yara AI einfach und schnell professionelle Werbebilder und Inhalte für Ihr Produkt.",
try:"Testbestellung",
view:"Portfolio ansehen",
howtitle:"In drei Schritten zur Produktwerbung",
howdesc:"Wir haben den Bestellprozess vereinfacht.",
step1:"Produktfoto hochladen",
step1d:"Wählen Sie ein klares Foto und die gewünschte Werbeart.",
step2:"Werbestil auswählen",
step2d:"Geben Sie Farben, Hintergrund und Ihre Idee an.",
step3:"Ergebnis prüfen",
step3d:"Vorschau ansehen, Änderungen anfordern und nach Aktivierung der Produktion die finale Datei erhalten.",
sampletitle:"Ein Einblick in Yara",
sampledesc:"Konzeptbeispiele für verschiedene Produktkategorien",
orderTitle:"Erstellen Sie eine besondere Werbung für Ihr Produkt",
orderDesc:"Dieses Demoformular funktioniert nur lokal und sendet noch keine Bestellung und nimmt keine Zahlung entgegen.",
name:"Name oder Geschäft",
contact:"Kontaktinformationen",
kind:"Ausgabeart",
details:"Details und gewünschter Stil",
photo:"Produktf foto",
choose:"Produktbild auswählen",
submit:"Bestellung ansehen",
faqtitle:"Häufige Fragen",
footer:"Kreativstudio für Produktwerbung"}
}
;
const original={
}
;
document.querySelectorAll("[data-t]").forEach(el=>original[el.dataset.t]=el.innerHTML);
const selectors={
eyebrow:".hero .eyebrow",
headline:".hero h1",
lead:".hero .lead",
try:".hero-actions .primary",
view:".hero-actions .soft",
howtitle:"#how h2",
howdesc:"#how .section-title p",
step1:"#how .tile:nth-child(1) h3",
step1d:"#how .tile:nth-child(1) p",
step2:"#how .tile:nth-child(2) h3",
step2d:"#how .tile:nth-child(2) p",
step3:"#how .tile:nth-child(3) h3",
step3d:"#how .tile:nth-child(3) p",
sampletitle:"#samples h2",
sampledesc:"#samples .section-title p",
orderTitle:".order h2",
orderDesc:".order>div p",
faqtitle:"#faq h2",
footer:"footer .wrap>p"}
;
function setLang(lang){
const d=dict[lang]||dict.en;
document.documentElement.lang=lang;
document.document.documentElement.dir=lang==="fa"||lang==="ar"?"rtl":"ltr";
document.querySelectorAll("[data-t]").forEach(el=>el.innerHTML=lang==="fa"?original[el.dataset.t]:d[el.dataset.t]||original[el.dataset.t]);
for(const [k,
s] of Object.entries(selectors)){
const el=document.querySelector(s);
if(el&&d[k])el.innerHTML=d[k];
}
const labels=document.querySelectorAll("#orderForm label");
const keys=["name",
"contact",
"kind",
"details",
"photo"];
labels.forEach((el,
i)=>{
if(d[keys[i]])el.textContent=d[keys[i]]}
);
const hint=document.getElementById("fileHint");
if(hint)hint.textContent=d.choose||"Choose a product image";
const btn=document.querySelector("#orderForm button");
if(btn)btn.textContent=d.submit||"Preview order";
}
document.getElementById("languageSwitch").addEventListener("change",
e=>setLang(e.target.value));
const detected=(navigator.language||"en").slice(0,
2);
const supported=["fa",
"en",
"ar",
"es",
"fr",
"tr",
"de"];
const initial=supported.includes(detected)?detected:"en";
document.getElementById("languageSwitch").value=initial;
setLang(initial);
}
)();

(()=>{
const needs=document.getElementById('needsForm');
if(needs) needs.addEventListener('submit',e=>{
 e.preventDefault();
 const goal=document.getElementById('goal').value;
 const market=document.getElementById('market').value.trim();
 const deliverable=document.getElementById('deliverable').value;
 const budget=document.getElementById('budget').value.trim();
 const goals={local:'مسیر پیشنهادی: تبلیغات محلی و هدف‌گیری مخاطبان همان شهر یا منطقه.',national:'مسیر پیشنهادی: کمپین سراسری با انتخاب کانال‌های متناسب با مخاطب داخل کشور.',global:'مسیر پیشنهادی: تبلیغات بین‌المللی؛ کشور، زبان، قوانین بازار و روش پرداخت باید بررسی شوند.',brand:'مسیر پیشنهادی: محتوای معرفی برند و کمپین آگاهی از برند.',sales:'مسیر پیشنهادی: تبلیغات متمرکز بر فروش و تبدیل مخاطب به مشتری.'};
 const outputs={poster:'نوع خدمت: تولید پوستر و عکس تبلیغاتی.',video:'نوع خدمت: تولید ویدئو یا ریلز تبلیغاتی.',both:'نوع خدمت: بسته ترکیبی عکس و ویدئو.',campaign:'نوع خدمت: طراحی مسیر کمپین؛ اجرای تبلیغات نیازمند تأیید کانال‌ها و دسترسی‌هاست.',unsure:'نوع خدمت: مشاوره برای انتخاب خروجی مناسب.'};
 const out=document.getElementById('needsResult');
 out.style.display='block';
 out.textContent=goals[goal]+'\n'+outputs[deliverable]+'\nبازار هدف: '+(market||'هنوز مشخص نشده')+'\nبودجه: '+(budget||'اعلام نشده')+'\nاین تحلیل اولیه است؛ پیش از ثبت سفارش نهایی، جزئیات با مشتری تأیید می‌شود.';
});
const consult=document.getElementById('consultForm');
if(consult) consult.addEventListener('submit',e=>{
 e.preventDefault();
 const q=document.getElementById('consultQuestion').value.trim();
 const out=document.getElementById('consultResult');
 out.style.display='block';
 out.textContent='سؤال شما ثبت شد: «'+q+'»\nبرای پاسخ دقیق و مستند، مشاور هوشمند باید به مدل زبانی و جست‌وجوی وب متصل باشد. این اتصال هنوز در نسخه نمایشی فعال نیست؛ بنابراین پاسخ ساختگی یا تأییدنشده ارائه نمی‌کنیم.';
});
})();


// Yara customer account: Supabase Auth REST API. Only the public publishable key is used here.
(()=> {
 const projectUrl='https://tubdtfzeibqhvtguankk.supabase.co';
 const publishableKey='sb_publishable_cwGeOFnKk8xKTrQFgAIYoQ_KzPGIY3y';
 const form=document.getElementById('authForm');
 if(!form)return;
 const $=id=>document.getElementById(id);
 let mode='login';
 const readSession=()=>{try{return JSON.parse(sessionStorage.getItem('yara_customer_session')||'null')}catch{return null}};
 const saveSession=s=>{if(s&&s.access_token)sessionStorage.setItem('yara_customer_session',JSON.stringify(s));};
 const clearSession=()=>sessionStorage.removeItem('yara_customer_session');
 const showMessage=(message,isError=false)=>{ $('authMessage').hidden=false;$('authMessage').textContent=message;$('authMessage').classList.toggle('is-error',isError); };
 const authRequest=async(path,body)=>{
   const response=await fetch(projectUrl+'/auth/v1/'+path,{method:'POST',headers:{'content-type':'application/json','apikey':publishableKey},body:JSON.stringify(body)});
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(data.msg||data.message||data.error_description||data.error||'درخواست ورود انجام نشد.');
   return data;
 };
 const setMode=next=>{
   mode=next;
   $('authName').hidden=mode!=='signup';
   $('authName').required=mode==='signup';
   $('authPassword').autocomplete=mode==='signup'?'new-password':'current-password';
   $('authSubmit').textContent=mode==='signup'?'ساخت حساب':'ورود به حساب';
   $('authModeLogin').className='btn '+(mode==='login'?'primary':'soft');
   $('authModeSignup').className='btn '+(mode==='signup'?'primary':'soft');
 };
 const loadOrders=async()=>{
   const session=readSession(), base=(document.documentElement.dataset.apiBase||'').replace(/\/$/,'');
   if(!session?.access_token){$('customerOrders').textContent='برای مشاهده سفارش‌ها ابتدا وارد شوید.';return;}
   if(!base){$('customerOrders').textContent='حساب شما فعال است؛ فهرست سفارش‌ها پس از استقرار API یارا نمایش داده می‌شود. در حال حاضر سفارش واقعی ثبت نمی‌شود.';return;}
   $('customerOrders').textContent='در حال دریافت سفارش‌ها...';
   try{
     const response=await fetch(base+'/v1/orders',{headers:{authorization:'Bearer '+session.access_token}});
     const data=await response.json();
     if(!response.ok)throw new Error(data.error||'orders_unavailable');
     if(!data.orders?.length){$('customerOrders').textContent='هنوز سفارشی برای این حساب ثبت نشده است.';return;}
     $('customerOrders').replaceChildren();
     data.orders.forEach(order=>{
       const item=document.createElement('div');item.className='tile';
       const title=document.createElement('b');title.textContent=order.service_type||'سفارش یارا';
       const status=document.createElement('p');status.textContent='وضعیت: '+order.status+' · مبلغ: '+order.total_amount+' '+order.currency;
       item.append(title,status);$('customerOrders').append(item);
     });
   }catch(e){$('customerOrders').textContent='دریافت سفارش‌ها ممکن نشد. پس از استقرار و اتصال API دوباره تلاش کنید.';}
 };
 const renderSession=()=>{
   const s=readSession();
   $('customerDashboard').style.display=s?'block':'none';
   form.style.display=s?'none':'block';
   if(s){$('customerEmail').textContent=s.user?.email||'حساب مشتری';loadOrders();}
 };
 $('authModeLogin').addEventListener('click',()=>setMode('login'));
 $('authModeSignup').addEventListener('click',()=>setMode('signup'));
 form.addEventListener('submit',async e=>{
   e.preventDefault();$('authSubmit').disabled=true;
   try{
     const email=$('authEmail').value.trim(),password=$('authPassword').value;
     if(mode==='signup'){
       const data=await authRequest('signup',{email,password,data:{full_name:$('authName').value.trim()}});
       if(data.access_token){saveSession(data);showMessage('حساب ساخته شد و وارد شدید.');renderSession();}
       else showMessage('درخواست ثبت‌نام ثبت شد. اگر تأیید ایمیل فعال باشد، لینک تأیید به ایمیل شما ارسال می‌شود؛ سپس وارد شوید.');
     }else{
       const data=await authRequest('token?grant_type=password',{email,password});
       saveSession(data);showMessage('ورود موفق بود.');renderSession();
     }
   }catch(err){showMessage(err.message||'خطا در ورود یا ثبت‌نام.',true);}
   finally{$('authSubmit').disabled=false;}
 });
 $('refreshOrders').addEventListener('click',loadOrders);
 $('authSignout').addEventListener('click',async()=>{const s=readSession();if(s?.access_token){try{await fetch(projectUrl+'/auth/v1/logout',{method:'POST',headers:{apikey:publishableKey,authorization:'Bearer '+s.access_token}});}catch{}}clearSession();form.reset();setMode('login');renderSession();showMessage('از حساب خارج شدید.');});
 setMode('login');renderSession();
})();
