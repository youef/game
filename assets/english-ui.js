// English is the default UI locale. Add another dictionary to enable translations.
window.GameLocale={
 en:{
 'مغامرة البر':'Desert Frontier','استكشف عالمك على راحتك':'Explore the open world',
 'اللعب':'Play','المواقع':'Locations','الشخصية':'Character','العالم':'World','المعرض':'Garage',
 'المتجر':'Store','مخطط المدينة':'City plan','المهام':'Missions','إغلاق القائمة':'Close menu','فتح القائمة':'Open menu',
 'المخططات والأراضي':'Land plans & parcels','المخططات وترقيم الأراضي':'Land plans & parcels',
 'إغلاق':'Close','إظهار المخططات':'Show plans','إخفاء المخططات':'Hide plans',
 'حفظ التسمية':'Save label','الانتقال للقطعة':'Visit parcel','أرض متاحة':'Available parcel',
 'طريق شمال جنوب':'North–south road','طريق شرق غرب':'East–west road','إزالة الطريق':'Remove road',
 'اسم أو ملاحظة القطعة':'Parcel name or note','المدينة الحديثة':'Modern City','مخطط الوادي':'Valley district',
 'صحراء السكون':'Quiet Desert','برج اللؤلؤة · ساحة الإطلالة':'Pearl Tower · Coast Plaza',
 'ركوب':'Enter','نزول':'Exit','قفز':'Jump','ركض':'Run','تفحيط':'Drift','نيترو':'Nitro',
 'ركوب مع السائق [E]':'Ride with driver [E]','مقعد الراكب مشغول':'Passenger seat occupied',
 'زياد':'Ziyad','فواز':'Fawaz','عز':'Ezz','وتين':'Wateen','لوفي':'Luffy',
 'جي إم سي':'GMC','نيسان':'Nissan','سوق البر':'Desert Market',
 'حصاد الوسم':'Truffle Harvest','صائد الضبان':'Desert Wildlife','أول بيعة':'First Sale','رحلة البر':'Desert Drive',
 'زيارة السوق':'Market Visit','استخراج الفقع [H]':'Gather truffle [H]','إمساك الضب [H]':'Catch lizard [H]',
 'زيارة السوق وبيع المحصول [H]':'Sell harvest [H]','مهام البر والرزق':'Desert missions',
 'تم اختيار':'Selected','مكتملة':'Complete','جارية':'Active','مقفلة':'Locked',
 'اختر وجهتك التالية':'Choose a destination','انتقال':'Travel','الانتقال':'Travel',
 'إعدادات اللعبة':'Game settings','جودة العرض':'Graphics quality','حفظ الإعدادات':'Save settings',
 'اقتصادي':'Low','تلقائي':'Automatic','عالية':'High','الاسم':'Name','الشخصية المختارة':'Selected character',
 'معرض السيارات':'Vehicle showroom','استدعاء والركوب':'Summon and enter','متجر الألوان':'Paint store',
 'شراء':'Buy','اختيار اللون':'Select color','اللون المختار':'Selected color','اللون الأصلي':'Original color',
 'الرصيد':'Balance','ريال':'credits','الحقيبة':'Inventory','تتبع الهدف':'Track objective',
 'تتبع الهدف ظاهر':'Tracking on','التتبع مخفي':'Tracking off','الهدف':'Objective',
 'اقترب واضغط H للتفاعل. أسعار السوق 45 ريالاً للفقع و80 ريالاً للضب. يتجدد الجمع بعد 3 دقائق.':'Press H near a target to interact. Truffles sell for 45 credits and lizards for 80. Gathering refreshes after 3 minutes.',
 'تم بيع المحصول':'Harvest sold','جمعت حبة فقع':'Truffle gathered','أمسكت ضباً':'Lizard caught',
 'سوق البر · لا توجد بضائع للبيع':'Desert Market · No goods to sell','اكتملت مهمة':'Mission complete',
 'برج اللؤلؤة':'Pearl Tower','ساحة الإطلالة':'Coastal overlook','ساحة اللؤلؤة':'Pearl Plaza',
 'نقطة البداية':'Starting point','الشاطئ':'Beach','ملتقى الوادي':'Valley junction','قمة كثيب':'Dune summit',
 'كورنيش المدينة':'City waterfront','مرسى الشرق':'East Marina','مرسى العبّارات':'Ferry terminal',
 'الكورنيش الشرقي':'East Corniche','إغلاق المنيو':'Close menu','لعب':'Play',
 'متصل باللعب الجماعي':'Multiplayer connected','جارٍ الاتصال':'Connecting','الاتصال منقطع':'Disconnected',
 'ركبت مع السائق':'Passenger aboard','انتهت الرحلة':'Ride ended','لاعب':'Player'
 }
};
(function(){
 const dictionary=window.GameLocale.en;
 const keys=Object.keys(dictionary).sort((a,b)=>b.length-a.length);
 function translate(s){if(!s||!/[\u0600-\u06ff]/.test(s))return s;
  for(const k of keys)s=s.split(k).join(dictionary[k]);return s}
 function visit(node){
  if(node.nodeType===3){const t=translate(node.nodeValue);if(t!==node.nodeValue)node.nodeValue=t;return}
  if(node.nodeType!==1||['SCRIPT','STYLE','CANVAS','INPUT','TEXTAREA'].includes(node.tagName))return;
  for(const a of ['title','aria-label','placeholder'])if(node.hasAttribute(a)){const v=node.getAttribute(a),t=translate(v);if(v!==t)node.setAttribute(a,t)}
  for(const child of node.childNodes)visit(child);
 }
 window.addEventListener('DOMContentLoaded',()=>{
  document.documentElement.lang='en';document.documentElement.dir='ltr';
  visit(document.body);
  new MutationObserver(ms=>{for(const m of ms){if(m.type==='characterData')visit(m.target);else for(const n of m.addedNodes)visit(n)}}).observe(document.body,{subtree:true,childList:true,characterData:true});
 });
 const fill=CanvasRenderingContext2D.prototype.fillText;
 CanvasRenderingContext2D.prototype.fillText=function(text,...args){return fill.call(this,translate(String(text)),...args)};
})();
