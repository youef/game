# قفار | QAFAR — إصدار iOS المستقل

مشروع Xcode لتشغيل ملفات اللعبة كاملة داخل التطبيق، وليس مجرد رابط الموقع. يعتمد على WebKit (نفس محرك Safari على الآيفون) مع خادم قراءة محلي محصور في 127.0.0.1، ويدعم ملفات GLB والصوت والفيديو عبر HTTP المحلي.

- يتم نسخ الملفات فقط من قائمة `offline-manifest.json`، والتحقق من SHA-256 وGit SHA-1 وحجم كل ملف قبل البناء. تبقى الأصول الأصلية وسجلات الصوت دون تعديل. يضاف تعديلان محليان فقط للواجهة لكي تعرف أن الحزمة مضمّنة وتمنع تنزيلها مجددًا.
- اللعب الفردي يبدأ دون إنترنت مع حفظ منفصل. الحساب واللعب الجماعي يتطلبان اتصالًا، ويجب اختبارهما على جهاز فعلي. لا يُعد تسجيل الدخول أو الأداء أو ثبات WebGL على جهاز حقيقي مؤكدًا بمجرد نجاح بناء Xcode.
- شاشة أفقية كاملة، أيقونة قفار المعتمدة، مقدمة اللعبة المضمنة، معالجة إنهاء عملية WebKit وإعادة تحميل اللعبة عند الضرورة.
- لا تُنشر شهادات التوقيع أو ملفات provisioning أو مفاتيح سرية في GitHub العام.

## البناء

على جهاز macOS مع Xcode وXcodeGen: `bash ios/build.sh unsigned /path/to/game` (المسار نسبي لمجلد ios أو مطلق). الناتج `ios/build/QAFAR-UNSIGNED-NOT-INSTALLABLE.ipa` **غير قابل للتثبيت** إلى حين توقيعه. يستخدم مسار GitHub Actions على فرع `qafar-ios-build` للتحقق من البناء بدون مفاتيح خاصة.

## التوقيع الفعلي

اختر فريق Apple Developer وتطبيقًا مسجّلًا (`com.youef.qafar` اقتراح فقط، يمكن تغييره)، وشهادة Apple Development/Distribution مع مفتاحها الخاص مثبتة في Keychain، وملف provisioning صالح لنفس Bundle ID والجهاز أو طريقة التوزيع. جهّز ExportOptions.plist عبر Xcode Archive > Distribute App حسب طريقة التوزيع المصرح بها. عيّن متغيرات البيئة `IOS_TEAM_ID`, `IOS_BUNDLE_ID`, `IOS_PROFILE_NAME`, `IOS_SIGN_IDENTITY`, `IOS_EXPORT_OPTIONS` ثم شغّل `bash ios/build.sh signed /path/to/game`. يتحقق السكربت من التوقيع بعد التصدير. استخدم Xcode أو TestFlight أو توزيعًا للأجهزة المسجلة حسب ملف التوزيع. لا ترسل كلمة المرور أو المفتاح الخاص في الدردشة ولا تضعه في مستودع عام.

مراجعة Apple: https://developer.apple.com/documentation/xcode/distributing-apps-to-your-development-devices
