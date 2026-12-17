# Kunlik reja va kechikish xavfi algoritmi

## 1. Vazifalarni saralash (`sortTasksByDeadlineAndPriority`)
Har bir bajarilmagan vazifa uchun ustuvorlik vazni (`critical: 4, high: 3, medium: 2, low: 1`) va muddatgacha qolgan soatlar asosida ball hisoblanadi. Muddati o‘tgan vazifalar eng yuqori ustuvorlikka ega bo‘ladi.

## 2. Bo‘sh vaqt oraliqlarini aniqlash (`generateDailySchedule`)
1. Ish kuni chegarasi `[workStart, workEnd]` aniqlanadi.
2. Tanlangan kun uchun tegishli barcha band vaqtlar (`BusySlot`) kesishmalari birlashtiriladi (`mergeBusyIntervals`).
3. Qolgan oraliqlar bo‘sh intervallar ro‘yxatiga ajratiladi.
4. Tartiblangan vazifalar ketma-ket eng birinchi sig‘adigan bo‘sh intervalga joylashtiriladi va vazifadan keyin `breakMinutes` tanaffus qoldiriladi.

## 3. Kechikish xavfi (`evaluateTaskRisk`)
- `overdue`: Muddat joriy vaqtdan o‘tib ketgan.
- `at_risk`: Rejalashtirilgan tugash vaqti muddatdan kech yoki kunlik bo‘sh vaqt yetarli emas.
- `tight`: Tugash vaqti va muddat orasida 60 daqiqadan kam zaxira mavjud.
- `safe`: Muddatdan 60 daqiqadan ko‘proq oldin yakunlanadi.
