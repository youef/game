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

ينشئ البناء ملفي Blender وGLB ويعيد تصيير المعاينات. النموذج مستقل ولم يُدمج في ملف اللعبة `index.html`.
