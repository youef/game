// Game text is authored in Arabic or English. Keep the original text for each
// DOM node so changing language repeatedly never translates a translation.
(function(){
 const arabicToEnglish={
  'واحة أهل البر':'Pastoral Oasis','معيله':'Maela','جلسات نهر معيله':'Maela riverside majlis','مجلس معيله':'Maela Bedouin majlis','بئر معيله':'Maela well','مجلس الشرق · معيله':'East majlis · Maela','مجلس الغرب · معيله':'West majlis · Maela','مجلس الوسط · معيله':'Central majlis · Maela','مجلس الربيع · معيله':'Spring majlis · Maela','مرعى الإبل والغنم':'Camel & sheep pasture','بئر الواحة':'Oasis well','مجلس الشرق · الواحة':'East majlis · Oasis','مجلس الغرب · الواحة':'West majlis · Oasis','مجلس الوسط · الواحة':'Central majlis · Oasis','مجلس الربيع · الواحة':'Spring majlis · Oasis',
  'جلسات واستلقاء':'Sit and recline','اضغط مطولاً على الانحناء أو J ثم اضغط للتبديل · تحرّك للوقوف':'Hold crouch or press J, tap to switch, move to stand',
  'جلوس':'Sit','تربّع':'Cross legs','جلسة جانبية':'Side sit','استلقاء':'Lie down','تسلّق للأعلى':'Pull up',
  'قفز للجدار المقابل إن وجد · ارجع للإفلات':'Jump to an opposite wall if available · Move back to drop',
  'مخططات الأراضي':'Land plans','استعراض القطع والطرق':'Browse plots and roads',
  'الشخصيات':'Explorers','شاشة البداية':'Lobby','الإعدادات':'Settings','مغامرة البر':'QAFAR',
  'جودة الرسوم':'Graphics','الخامات والظلال ومعدل الإطارات':'Materials, shadows and frame rate',
  'سلسة':'Smooth','تلقائية':'Automatic','فائقة':'Ultra','إطار/ثانية':'FPS','الحد المستهدف':'Target frame rate',
  'دقة أخف وبدون ظلال الشمس':'Reduced resolution without sun shadows',
  'تضبط الدقة حسب أداء جهازك':'Adjusts resolution to your device',
  'ظلال أوضح وخشونة ونتوءات الأسفلت':'Sharper shadows and asphalt surface detail',
  'أعلى تفاصيل للطرق والظلال · تستهلك طاقة أكثر':'Maximum road and shadow detail · Higher power use',
  'الأماكن السرية':'Hidden places','تتبّع المواقع والحبال وبدلة الطيران':'Track locations, ropes and the wingsuit',
  'انحناء':'Crouch','زحف':'Crawl','وقوف':'Stand','إفلات الحبل':'Release rope','تشغيل الكشّاف':'Flashlight on',
  'إطفاء الكشّاف':'Flashlight off','الكشّاف يعمل':'Flashlight on','أطفأت الكشّاف':'Flashlight off',
  'حطام السفينة':'Sunken ship','قاعدة الرادار':'Radar base','قرية السراب':'Mirage village','حطام الطائرة':'Plane wreck',
  'غرفة البرج':'Tower vault','كنز السفينة':'Ship treasure','فتح كنز القرية':'Village treasure','تفتيش الحطام':'Search wreck',
  'فتحة سرية':'Secret hatch','دخول الكهف':'Enter cave','نزول للقاعدة':'Enter base','صعود بالحبل':'Climb rope',
  'نزول بالحبل':'Descend rope','غوص':'Dive','الصعود للسطح':'Surface','الأكسجين':'Oxygen','فتح الصندوق':'Open chest',
  'تسلّق الجدار':'Climb wall','تخطّي الحاجز':'Vault','طيران شراعي':'Glide','الخروج':'Exit','كهف':'Cave','حبل':'Rope',
  'L للكشّاف · C للانحناء والزحف · X للتفاعل':'L light · C stance · X interact',
  'اغطس عند العوامة البرتقالية':'Dive by the orange buoy','البدلة جاهزة عند القمم':'Wingsuit ready at a summit',
  'اصعد بالمصعد واقترب من العلم':'Take the lift and approach the flag','يتطلب كشّافًا':'Flashlight required',
  'يتغيّر موقعه كل ٢٠ دقيقة':'Relocates every 20 min','اصعد من المرساة البرتقالية':'Climb at the orange anchor',
  'تتبّعه على الخريطة':'Track on map','يعود الصندوق بعد':'Chest returns in','انتظر حتى تستعيد أنفاسك':'Catch your breath first',
  'ابحث عن الصندوق ثم ارجع للباب المضيء':'Find the chest, then return to the lit door',
  'حصلت على بدلة طيران نادرة · انطلق من قمة جبل':'Rare wingsuit acquired · Launch from a summit',
  'وجّه البدلة بعصا الحركة · الهبوط تلقائي':'Steer to glide · Automatic landing',
  'نفد الأكسجين · صعود اضطراري':'Out of air · Emergency ascent','هبوط ناجح · استُخدمت البدلة':'Landed · Wingsuit spent',
  'تضاريس مغامرات يوسف':'QAFAR','مغامرة البر':'QAFAR','استكشف عالمك على راحتك':'Explore the open world',
  'اللعب':'Play','المواقع':'Locations','الشخصية':'Character','العالم':'World','المعرض':'Garage','المتجر':'Store',
  'مخطط المدينة':'City plan','المهام':'Missions','إغلاق القائمة':'Close menu','فتح القائمة':'Open menu',
  'قائمة اللعبة':'Game menu','أقسام القائمة':'Menu sections','إغلاق المنيو':'Close menu','لعب':'Play',
  'المخططات والأراضي':'Land plans & parcels','المخططات وترقيم الأراضي':'Land plans & parcels',
  'إغلاق':'Close','إظهار المخططات':'Show plans','إخفاء المخططات':'Hide plans','حفظ التسمية':'Save label',
  'الانتقال للقطعة':'Visit parcel','أرض متاحة':'Available parcel','طريق شمال جنوب':'North–south road',
  'طريق شرق غرب':'East–west road','إزالة الطريق':'Remove road','اسم أو ملاحظة القطعة':'Parcel name or note',
  'المدينة الحديثة':'Modern City','مخطط الوادي':'Valley district','صحراء السكون':'Quiet Desert',
  'دوار الساعة · عرعر':'Clock Roundabout · Arar','برج اللؤلؤة · ساحة الإطلالة':'Pearl Tower · Coast Plaza','عودة للعالم':'Return to world',
  'المصعد · النزول':'Lift · Go down','المصعد · إلى السطح':'Lift · Go to roof',
  'ركوب المركبة':'Enter vehicle','ركوب مركبة':'Enter vehicle','النزول من المركبة':'Exit vehicle',
  'اترك المركبة الحالية':'Exit your current vehicle','اقترب من سيارة للركوب':'Move closer to a vehicle',
  'اقترب من أي سيارة ثم اضغط زر الركوب':'Approach a vehicle and press Enter',
  'ركوب مع السائق [E]':'Ride with driver [E]','مقعد الراكب مشغول':'Passenger seat occupied',
  'ركبت مع السائق':'Passenger aboard','انتهت الرحلة':'Ride ended',
  'ركوب':'Enter','نزول':'Exit','قفز':'Jump','ركض / نيترو':'Run / Nitro','ركض':'Run','تفحيط':'Drift','نيترو':'Nitro',
  'زياد':'Ziyad','فواز':'Fawaz','عز':'Ezz','وتين':'Wateen','لوفي':'Luffy','قبعة القش':'Straw hat',
  'شخصية المغامر':'Adventurer','شخصية المستكشف':'Explorer','شخصية الرحّال':'Traveler','مستكشف الصحراء':'Desert explorer',
  'جي إم سي':'GMC','نيسان':'Nissan','شيفروليه بليزر':'Chevrolet Blazer','شيفروليه كورفيت':'Chevrolet Corvette',
  'بورش 911':'Porsche 911','شيفروليه كودياك':'Chevrolet Kodiak',
  'إعدادات اللعبة':'Game settings','جودة العرض':'Graphics quality','حفظ الإعدادات':'Save settings',
  'اقتصادي':'Low','تلقائي':'Automatic','عالية':'High','خفيفة':'Low','الاسم':'Name',
  'الشخصية المختارة':'Selected character','اختر الشخصية التي تريد اللعب بها':'Choose your character',
  'جارٍ تحميل المجسم…':'Loading model…','الشخصية المستخدمة':'Current character',
  'يتم تبديل الشخصية مع الحفاظ على موقعك وحركة اللعب.':'Switch characters while keeping your position and progress.',
  'تم اختيار':'Selected','تعذر تحميل الشخصية':'Could not load character','تعذر تحميل':'Could not load',
  '؛ تحقق من الملفات وافتح اللعبة عبر خادم محلي':' · Check the files and open the game through a local server',
  'بسكليت جبلي':'Mountain bike','استعادة وركوب':'Recall and ride','تمت استعادة الدراجة':'Bike recalled','الدراجة مستخدمة الآن':'Bike is in use','لا توجد مساحة كافية لاستعادة الدراجة':'No space nearby to recall the bike','معرض السيارات':'Vehicle showroom','استدعاء والركوب':'Summon and enter','متجر الألوان':'Paint store',
  'شراء':'Buy','اختيار اللون':'Select color','اللون المختار':'Selected color','اللون الأصلي':'Original color',
  'أزرق بحري':'Ocean blue','أخضر داكن':'Forest green','أحمر ياقوتي':'Ruby red','أبيض لؤلؤي':'Pearl white',
  'لا توجد مساحة كافية لاستدعاء السيارة':'Not enough space to summon a vehicle','تم استدعاء':'Vehicle summoned:',
  'الرصيد غير كافٍ':'Insufficient credits','تم اختيار اللون':'Color selected',
  'تُكتسب وحدة رصيد لكل 100 متر قيادة. تُطبق الألوان على السيارات المستدعاة.':'Earn one credit per 100 meters driven. Paint applies to summoned vehicles.',
  'المخطط العام للمدينة الحديثة':'Modern City master plan','مخطط مناطق المدينة':'City districts map',
  'شبكة شوارع متعامدة تربط الأحياء بالممشى والميناء.':'A street grid connects neighborhoods to the promenade and port.',
  'الألوان تشير إلى الاستخدامات المقترحة للسكن والتجارة والحدائق والمكاتب.':'Colors indicate proposed residential, commercial, park and office areas.',
  'مراحل التطوير المستقبلية المقترحة':'Proposed future development',
  'توسعة النقل العام ومسارات المشاة.':'Expand public transit and walking routes.',
  'توسعة الميناء ومحطات العبّارات.':'Expand the port and ferry terminals.',
  'الرصيد':'Balance','ريال':'credits','الحقيبة':'Inventory','تتبع الهدف':'Track objective',
  'تتبع الهدف ظاهر':'Tracking on','التتبع ظاهر':'Tracking on','التتبع مخفي':'Tracking off','الهدف':'Objective',
  'حصاد الوسم':'Truffle Harvest','اجمع 3 حبات فقع':'Gather 3 truffles','صائد الضبان':'Desert Wildlife',
  'أمسك ضبّين في البر':'Catch 2 desert lizards','أول بيعة':'First Sale','بع محصولاً في سوق البر':'Sell a harvest at Desert Market',
  'رحلة البر':'Desert Drive','قد السيارة لمسافة 500 متر':'Drive 500 meters','زيارة السوق':'Market Visit',
  'ارجع إلى سوق البر وتفاعل معه':'Return to Desert Market and interact','سوق البر':'Desert Market',
  'مهام البر والرزق':'Desert missions','مكتملة':'Complete','جارية':'Active','مقفلة':'Locked',
  'اقترب واضغط H للتفاعل. أسعار السوق 45 ريالاً للفقع و80 ريالاً للضب. يتجدد الجمع بعد 3 دقائق.':'Press H near a target to interact. Truffles sell for 45 credits and lizards for 80. Gathering refreshes after 3 minutes.',
  'تم بيع المحصول':'Harvest sold','جمعت حبة فقع':'Truffle gathered','أمسكت ضباً':'Lizard caught',
  'سوق البر · لا توجد بضائع للبيع':'Desert Market · No goods to sell','اكتملت مهمة':'Mission complete',
  'زيارة السوق وبيع المحصول [H]':'Sell harvest [H]','استخراج الفقع [H]':'Gather truffle [H]',
  'إمساك الضب [H]':'Catch lizard [H]','الحقيبة ممتلئة · بع المحصول في سوق البر':'Inventory full · Sell your harvest at Desert Market',
  'أكملت جميع المهام':'All missions completed','أكمل المهام السابقة أولاً':'Complete previous missions first',
  'الفقع':'Truffles','الضبان':'Lizards','سعة الحقيبة':'Bag capacity',
  'برج اللؤلؤة':'Pearl Tower','ساحة الإطلالة':'Coastal overlook','ساحة اللؤلؤة':'Pearl Plaza',
  'نقطة البداية':'Starting point','الشاطئ':'Beach','ملتقى الوادي':'Valley junction','قمة كثيب':'Dune summit',
  'الطريق الغربي':'West road','المطلات':'Overlooks','الطريق':'Road','جسر الوادي':'Valley bridge',
  'البر  ↓':'Desert ↓','كورنيش المدينة':'City waterfront','مرسى الشرق':'East Marina',
  'مرسى العبّارات':'Ferry terminal','الكورنيش الشرقي':'East Corniche','ساحة المدينة':'City plaza',
  'تقاطع البر والمدينة':'Desert–city junction','ممر الجبال':'Mountain pass','بيت شعر':'Bedouin tent',
  'بقالة الواحة':'Oasis Grocery','نوفا للتقنية':'Nova Technology','آورا للتطوير':'Aura Development',
  'مرسى المدينة':'City Marina','لومن للضيافة':'Lumen Hospitality','منزل':'Home','مطعم المذاق':'Taste Restaurant',
  'كوفي نوفا':'Nova Café','مول مرسى':'Marsa Mall','فتح الباب':'Open door','إغلاق الباب':'Close door',
  'نوفا للتقنية':'Nova Technology','المناطق البرية':'Wilderness','لاعب':'Player',
  'مواقف السيارات':'Parking','السوبرماركت':'Supermarket','مبنى المكاتب':'Office','مبنى المدينة':'City building',
  'شجرة البانيان':'Banyan tree','شجرة البلوط':'Oak tree','نخلة':'Palm tree','شجرة طحلبية':'Mossy tree','تكوين الصخور':'Rock formation',
  'اختر وجهتك التالية':'Choose a destination','انتقال':'Travel','الانتقال':'Travel',
  'اختيار موقع ينقلك إليه مباشرةً. استخدم الخريطة المصغرة بعد تفعيلها من قسم العالم.':'Travel directly to a location. Enable the minimap in World to see your position.',
  'العودة للمنظور القريب':'Return to third person','العودة إلى منظور اللعب':'Return to game view',
  'استكشف التضاريس من الأعلى':'Explore the terrain from above','نظرة علوية':'Overhead view',
  'عاصفة ثلجية':'Blizzard','ثلج ليلي':'Night snow','ثلوج':'Snow','تساقط وتراكم على الأسطح المكشوفة':'Snowfall and buildup on exposed surfaces',
  'تبديل تلقائي':'Automatic weather','يدوي':'Manual','كل دقيقتين':'Every 2 minutes','كل 5 دقائق':'Every 5 minutes','كل 10 دقائق':'Every 10 minutes',
  'اضغط لتغيير المدة أو إيقاف التبديل':'Tap to change interval or turn off','اختر الأجواء':'Choose conditions',
  'مطر رعدي':'Thunderstorm','عاصفة ترابية':'Dust storm','ليل ممطر':'Rainy night','فجر':'Dawn','ضباب صباحي':'Morning mist',
  'شمس ورؤية واضحة':'Sunshine and clear views','ضوء ناعم وغيوم':'Soft light and clouds','برق ورعد وشوارع مبللة':'Thunder, lightning and wet roads',
  'رياح وغبار ورؤية محدودة':'Wind, dust and low visibility','إضاءة ذهبية':'Golden light','نجوم وإنارة الطرق':'Stars and street lights',
  'رعد وانعكاسات أضواء المدينة':'Thunder and city reflections','شروق ناعم وألوان الفجر':'Soft sunrise colours','ضباب يتدرج مع المسافة':'Mist thickens with distance',
  'تغيير الطقس':'Change weather','تبديل بين الأجواء':'Cycle weather','صحـو':'Clear','صحو':'Clear',
  'غيوم':'Cloudy','مطر':'Rain','غروب':'Sunset','ليل':'Night','شمال غربي':'Northwest',
  'شمال شرقي':'Northeast','جنوب شرقي':'Southeast','جنوب غربي':'Southwest','شمال':'North',
  'جنوب':'South','شرق':'East','غرب':'West',
  'المطر يطفئ النيران':'Rain extinguishes fires','المطر يمنع إشعال النار':'Rain prevents lighting fires',
  'تم إشعال النار':'Fire lit','تم إطفاء النار':'Fire extinguished','إطفاء نار المخيم':'Extinguish campfire',
  'إشعال نار المخيم':'Light campfire','نار المخيم':'Campfire','إطفاء النار':'Extinguish fire','إشعال النار':'Light fire',
  'إشعال':'Light','إطفاء':'Extinguish','تظهر عند الاقتراب من نار':'Available near a fire',
  'اقترب من نار مخيم لاستخدامها':'Approach a campfire to use it',
  'إيقاف مؤقت':'Paused','اضغط ESC أو P للمتابعة':'Press ESC or P to resume','متابعة المغامرة':'Resume adventure',
  'تجميد الحركة والعالم':'Pause movement and the world','إخفاء الخريطة':'Hide map','إظهار الخريطة':'Show map',
  'عرض موقعك والطرق والمخيمات':'Show your location, roads and camps','إخفاء البوصلة':'Hide compass',
  'إظهار البوصلة':'Show compass','عرض اتجاه الشخصية على الشاشة':'Show your heading on screen',
  'أماكن العالم':'World locations','انتقل إلى الشاطئ أو المخيمات':'Travel to the beach or camps',
  'طريقة اللعب':'How to play','WASD للحركة · E للسيارة · F للنار':'WASD to move · E for vehicles · F for fire',
  'الحركة: WASD أو الأسهم · الركض: Shift · القفز: Space':'Move: WASD or arrows · Run: Shift · Jump: Space',
  'إعادة الجو إلى الصحو':'Reset to clear weather','إلغاء الليل والطقس الحالي':'Clear night and weather',
  'تمت إعادة الطقس إلى الصحو':'Weather reset to clear','تظل أدوات الحركة الأساسية ظاهرة. افتح القائمة مرة أخرى لإغلاقها.':'Movement controls remain visible. Open the menu again to close it.',
  'يمكن إظهار وإخفاء عناصر الواجهة من هنا في أي وقت.':'Show or hide interface elements here at any time.',
  'فتح الكنز':'Open treasure','وجدت كنزاً!':'Treasure found!','بدء السباق':'Start race',
  'اتبع الحلقات بالترتيب':'Follow the rings in order','قفزة الجزيرة':'Island jump','قفزة!':'Jump!',
  'أكملت سباق الجزيرة!':'Island race complete!','جزيرة الأنشطة':'Activity Island','الكنوز':'Treasures',
  'السباق':'Race','أفضل وقت':'Best time','السباق متاح':'Race available','م':'m','ث':'s','البر':'Desert',
  'ضيف':'Guest','جارٍ الاتصال':'Connecting','غرف اللعب':'Game rooms','السيرفر':'Server','غرفة':'Room',
  'متصل باللعب الجماعي':'Multiplayer connected','متصل':'Connected','لاعب':'Player','غرف اللعب الجماعي':'Multiplayer rooms',
  'اسمك في اللعبة':'Your player name','اسم اللاعب':'Player name','حفظ الاسم':'Save name','الحالية':'Current',
  'رمز غرفة خاصة من 6 أحرف':'Private room code (6 characters)','رمز الغرفة الخاصة':'Private room code',
  'دخول الغرفة الخاصة':'Join private room','أدخل 6 أحرف أو أرقام':'Enter 6 letters or numbers',
  'إنشاء غرفة خاصة':'Create private room','شارك الرمز مع أصدقائك':'Share the code with friends',
  'نسخ رابط الدعوة':'Copy invite link','تم نسخ الرابط':'Link copied','إعادة الاتصال':'Reconnect',
  'خدمة الاتصال غير متاحة':'Connection service unavailable','الاتصال منقطع':'Disconnected',
  'تعذر الاتصال':'Could not connect','تعذر تحميل خدمة الاتصال':'Could not load connection service',
  'يتم تجهيز التضاريس والمباني والشخصيات.':'Preparing terrain, buildings and characters.',
  'نصيحة: اختر الجودة التلقائية للحصول على توازن أفضل.':'Tip: Automatic quality balances performance and detail.',
  'يتم تحميل تفاصيل البيئة لأول مرة على هذا الجهاز.':'Environment details are loading for the first time on this device.',
  'اترك اللعبة مفتوحة حتى يكتمل تجهيز العالم.':'Keep the game open while the world is prepared.',
  'اكتمل تجهيز العالم، استمتع برحلتك!':'World ready. Enjoy your journey!','العالم جاهز':'World ready',
  'جارٍ تجهيز العالم':'Preparing world','جارٍ تحضير العالم':'Preparing world'
 };
 // Text used by the English-authored lobby and showroom.
 const englishToArabic={
  'DESERT FRONTIER':'قفار','DESERT':'مغامرة','FRONTIER':'البر','OPEN WORLD EXPERIENCE':'تجربة عالم مفتوح',
  'WORLD ONLINE':'العالم متصل','Settings':'الإعدادات','Choose your explorer, customize their outfit, and begin your journey.':'اختر مستكشفك وخصص ملابسه وابدأ رحلتك.',
  '01 / CHARACTER':'٠١ / الشخصية','Select explorer':'اختر المستكشف','02 / WARDROBE':'٠٢ / الملابس','Outfit skin':'نمط الملابس',
  'Confirm character':'اعتماد الشخصية','ENTER WORLD':'دخول العالم','EXPLORER PREVIEW':'معاينة المستكشف',
  'Character selection':'اختيار الشخصية','SESSION':'الجلسة','WASD · Move':'WASD · حركة','E · Interact':'E · تفاعل','M · Menu':'M · القائمة',
  'CONTROL CENTER':'مركز التحكم','Close settings':'إغلاق الإعدادات','General':'عام','Graphics':'الرسوم','World tools':'أدوات العالم',
  'Language':'اللغة','Interface language':'لغة الواجهة','Player profile':'ملف اللاعب','Display name':'اسم العرض','Multiplayer':'اللعب الجماعي','Public session':'جلسة عامة',
  'Server':'الخادم','Private room code':'رمز الغرفة الخاصة','6 letters or numbers':'٦ أحرف أو أرقام',
  'Join private room':'دخول غرفة خاصة','Joined private room':'تم دخول الغرفة الخاصة',
  'Enter a six-character code.':'أدخل رمزًا من ستة أحرف أو أرقام.','Display':'العرض','Quality':'الجودة',
  'Low':'اقتصادي','Automatic':'تلقائي','Ultra':'فائقة','High':'عالية','Frame rate':'معدل الإطارات',
  'Manage land parcels and road plans.':'إدارة قطع الأراضي ومخططات الطرق.','Land plans & parcels':'المخططات والأراضي',
  'SAVE SETTINGS':'حفظ الإعدادات','Original':'أصلي','Desert':'صحراوي','Forest':'غابي','Arctic':'قطبي','Night':'ليلي',
  'Ziyad':'زياد','Fawaz':'فواز','Ezz':'عز','Wateen':'وتين','Luffy':'لوفي',
  'Confirm your selection to enter the world.':'اعتمد اختيارك لدخول العالم.','Preparing character…':'جارٍ تجهيز الشخصية…',
  'Character confirmed. Ready to enter.':'تم اعتماد الشخصية. يمكنك دخول العالم.',
  'Could not load character. Try again.':'تعذر تحميل الشخصية. حاول مجددًا.',
  'Preview could not be loaded. Select another character.':'تعذر تحميل المعاينة. اختر شخصية أخرى.',
  'Connected':'متصل','Connecting':'جارٍ الاتصال','Private':'خاص',
  'Chevrolet Blazer':'شيفروليه بليزر','Chevrolet Corvette':'شيفروليه كورفيت','Porsche 911':'بورش 911',
  'Chevrolet Kodiak':'شيفروليه كودياك','Parking':'مواقف السيارات','Supermarket':'السوبرماركت',
  'Office':'مبنى المكاتب','City building':'مبنى المدينة','Banyan tree':'شجرة البانيان','Oak tree':'شجرة البلوط',
  'Palm tree':'نخلة','Mossy tree':'شجرة طحلبية','Rock formation':'تكوين الصخور'
 };
 const escape=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
 const arabicWord='[ء-يً-ٟ٠-٩]';
 function matcher(dict,arabic){
  const keys=Object.keys(dict).sort((a,b)=>b.length-a.length);
  const parts=keys.map(k=>{
   const word=arabic?/[ء-يً-ٟ٠-٩]/:/[A-Za-z0-9]/;
   const boundary=arabic?arabicWord:'[A-Za-z0-9]';
   return (word.test(k[0])?'(?<!'+boundary+')':'')+escape(k)+(word.test(k[k.length-1])?'(?!'+boundary+')':'');
  });
  return new RegExp(parts.join('|'),'g');
 }
 const enPattern=matcher(arabicToEnglish,true),arPattern=matcher(englishToArabic,false);
 const cache=new Map(),textState=new WeakMap(),attrState=new WeakMap(),canvases=new Set();
 let language='en';
 try{language=localStorage.getItem('frontier-language')||''}catch{}
 if(!['ar','en'].includes(language))language=/^ar\b/i.test(navigator.language||'')?'ar':'en';
 function translate(value,lobby=false){
  if(typeof value!=='string'||!value)return value;
  if(language==='ar'&&!lobby||language==='en'&&!/[\u0600-\u06ff]/.test(value))return value;
  const key=language+'|'+(lobby?'1':'0')+'|'+value;
  if(cache.has(key))return cache.get(key);
  let result=value;
  if(language==='en'&&/[\u0600-\u06ff]/.test(value))result=value.replace(enPattern,k=>arabicToEnglish[k]);
  if(language==='ar'&&lobby)result=value.replace(arPattern,k=>englishToArabic[k]);
  if(cache.size>2000)cache.clear();cache.set(key,result);return result;
 }
 function updateText(node,lobby){
  const current=node.nodeValue;let state=textState.get(node);
  if(!state||current!==state.rendered){state={source:current,rendered:current};textState.set(node,state)}
  const result=translate(state.source,lobby);
  state.rendered=result;if(current!==result)node.nodeValue=result;
 }
 function updateAttributes(el,lobby){
  let states=attrState.get(el);if(!states){states={};attrState.set(el,states)}
  for(const attr of ['title','aria-label','placeholder']){
   if(!el.hasAttribute(attr))continue;
   const current=el.getAttribute(attr);let state=states[attr];
   if(!state||current!==state.rendered)state=states[attr]={source:current,rendered:current};
   const result=translate(state.source,lobby);state.rendered=result;
   if(current!==result)el.setAttribute(attr,result);
  }
 }
 function visit(node,lobby=false){
  if(node.nodeType===3){updateText(node,lobby);return}
  if(node.nodeType!==1||['SCRIPT','STYLE','CANVAS','TEXTAREA'].includes(node.tagName)||node.hasAttribute('data-no-i18n'))return;
  lobby=lobby||node.id==='frontierLobby';
  updateAttributes(node,lobby);
  for(const child of node.childNodes)visit(child,lobby);
 }
 function isLobby(node){const el=node.nodeType===1?node:node.parentElement;return !!el?.closest('#frontierLobby')}
 function apply(){
  document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
  const lobby=document.getElementById('frontierLobby');if(lobby)lobby.dir=document.documentElement.dir;
  if(document.body)visit(document.body);
  if(document.querySelector('title'))visit(document.querySelector('title'));
 }
 function set(value){
  if(!['ar','en'].includes(value)||value===language)return;
  language=value;try{localStorage.setItem('frontier-language',value)}catch{}
  apply();for(const {texture,draw} of canvases){draw();texture.needsUpdate=true}
  window.dispatchEvent(new CustomEvent('frontier-language-change',{detail:value}));
 }
 function bindCanvas(texture,draw){draw();texture.needsUpdate=true;canvases.add({texture,draw});return texture}
 window.GameI18n={get:()=>language,set,translate,bindCanvas,t:(ar,en)=>language==='ar'?ar:en};
 document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';
 const fill=CanvasRenderingContext2D.prototype.fillText,stroke=CanvasRenderingContext2D.prototype.strokeText;
 CanvasRenderingContext2D.prototype.fillText=function(text,...args){return fill.call(this,translate(String(text)),...args)};
 CanvasRenderingContext2D.prototype.strokeText=function(text,...args){return stroke.call(this,translate(String(text)),...args)};
 function start(){
  apply();
  new MutationObserver(records=>{
   for(const record of records){
    const host=record.target.nodeType===1?record.target:record.target.parentElement;
    if(host?.closest?.('[data-no-i18n]'))continue;
    if(record.type==='characterData')visit(record.target,isLobby(record.target));
    else if(record.type==='attributes')updateAttributes(record.target,isLobby(record.target));
    else for(const node of record.addedNodes)visit(node,isLobby(record.target));
   }
  }).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder']});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
