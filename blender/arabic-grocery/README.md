# بقالة الواحة

نسخة معدلة من نموذج `supermarket.glb`، مع لوحة عربية وملصقات للمنتجات ولوحات للأقسام وصناديق فواكه أمامية.

- `ArabicGrocery.blend` ملف Blender قابل للتعديل، والخامات والصور مضمنة.
- `ArabicGrocery.glb` نسخة للتبادل مع محركات العرض.
- `Exterior.png` و`Interior.png` و`PantryPreview.png` معاينات من Blender.

توجد الإضافات في مجموعة **Arabic grocery | signs and produce**. مجموعة **Preview studio | excluded from GLB** تحتوي الكاميرات والإضاءة وأرضية المعاينة.

## إعادة البناء

يتطلب البناء ملف المصدر الأصلي في `model free/supermarket.glb` وإصدار Blender الذي يدعم إضافة glTF. لتعديل النصوص، غيّر `signs.json` أو `products.json` ثم شغّل من جذر المشروع على Windows

```powershell
./blender/arabic-grocery/make-signs.ps1
./blender/arabic-grocery/make-products.ps1
blender -b -P blender/arabic-grocery/build.py
```

ينشئ البناء ملفي Blender وGLB ويعيد تصيير المعاينات.

## داخل اللعبة

تظهر البقالة في المدينة الحديثة شمال ساحة المدينة. للوصول إليها اختر **بقالة الواحة** من قائمة المواقع. افتح الباب بزر E أو بالضغط على زر الباب، ثم تحرك عبر المدخل.

تستخدم اللعبة نسخة مبسطة من المجسم في `assets/models/arabic-grocery.glb` وتحملها عند الاقتراب من المدينة. تصادمات الرفوف مستخرجة من المشهد في ملف JSON المجاور.

بعد تعديل ملف Blender، أعد تصدير المجسم والتصادمات من جذر المشروع

```powershell
blender -b blender/arabic-grocery/ArabicGrocery.blend --python-exit-code 1 -P blender/arabic-grocery/export-game.py
blender -b blender/arabic-grocery/ArabicGrocery.blend --python-exit-code 1 -P blender/arabic-grocery/export-colliders.py
blender -b --python-exit-code 1 -P blender/arabic-grocery/check-game-export.py
node blender/arabic-grocery/test-game.cjs
```

يستثني التصدير باب Blender الأصلي لتستخدم اللعبة بابها التفاعلي.
