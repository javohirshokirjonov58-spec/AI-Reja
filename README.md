# VaqtReja — Shaxsiy vaqt va vazifalarni AI yordamida rejalashtirish

VaqtReja vazifalar, muddatlar (deadline), davomiylik, ustuvorlik va band vaqtlar asosida avtomatik kunlik reja tuzuvchi hamda kechikish xavfini hisoblovchi veb-ilovadir.

## Asosiy imkoniyatlar
- **Vazifalar boshqaruvi**: Vazifa nomi, muddat, davomiylik (daqiqa), ustuvorlik (`Juda muhim`, `Yuqori`, `O‘rta`, `Past`) va toifa maydonlari bilan CRUD.
- **Band vaqtlar va ish kuni chegaralari**: Uchrashuvlar, darslar va kundalik takrorlanuvchi band vaqtlarni kiritish hamda ish kuni sozlamalari.
- **Deadline va Priority bo‘yicha saralash**: Muddati o‘tgan va yaqinlashayotgan ustuvor vazifalarni avtomatik birinchi o‘ringa chiqarish.
- **Avtomatik kunlik reja generatori**: Bo‘sh oraliqlarni hisoblab, vazifalarni tanaffus bilan joylashtirish va kechikish xavfini (`Xavfsiz`, `Tig‘iz muddat`, `Kechikish xavfi`, `Muddati o‘tgan`) aniqlash.
- **Statistika va bildirishnomalar**: Bajarilgan/kechikkan vazifalar statistikasi, ustuvorlik bo‘yicha taqsimot va real vaqtdagi ogohlantirishlar paneli.
- **AI yordamchi**: Oddiy o‘zbek tilidagi matndan vazifa maydonlarini ajratish (`/api/ai/parse-task`) va kunlik reja bo‘yicha tavsiyalar (`/api/ai/schedule-insight`).
- **Ma’lumotlarni saqlash**: Mehmon rejimida `localStorage`, Google orqali kirilganda esa Firebase Firestore orqali bulutda saqlash.

## Ishga tushirish
```bash
npm install
npm run dev
```
Testlarni ishga tushirish:
```bash
npx --yes tsx --test src/utils/scheduler.test.ts
```
