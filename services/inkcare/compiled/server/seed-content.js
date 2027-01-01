import { hashPassword } from "./auth.js";
export const DEFAULT_STUDIO_ID = "studio_peyman";
export const DEFAULT_TEMPLATE_ID = "tpl_peyman_standard";
export const DEFAULT_VERSION_ID = "ver_peyman_v1";
export const DEFAULT_ADMIN_ID = "admin_peyman";
const MEDICAL_WARNING_FA = "هشدار ایمنی: در صورت مشاهدهٔ قرمزی گسترش‌یابنده، درد فزاینده، ترشح چرکی (زرد یا سبز)، بوی نامطبوع، تورم شدید یا تب و لرز، فوراً به پزشک مراجعه کنید. این برنامه جایگزین تشخیص پزشکی نیست.";
const MEDICAL_WARNING_EN = "Safety Warning: If you notice spreading redness, worsening pain, pus (yellow/green discharge), foul odor, severe swelling, or fever/chills, see a doctor immediately. This app does not provide medical diagnosis.";
const PRE_SKIN_THEMES = [
    {
        fa: "مرطوب‌سازی روزانهٔ پوست ناحیهٔ تاتو",
        en: "Daily moisturizing of the tattoo area",
        bodyFa: "پوست ناحیه‌ای که قرار است تاتو شود را با مرطوب‌کنندهٔ ملایم و بدون عطر نرم نگه دارید. پوست سالم و آبرسانی‌شده رنگ را بهتر می‌پذیرد.",
        bodyEn: "Keep the planned tattoo area hydrated with a gentle, fragrance-free moisturizer. Healthy, hydrated skin accepts ink more evenly.",
    },
    {
        fa: "محافظت از پوست در برابر آفتاب و آفتاب‌سوختگی",
        en: "Protect the skin from sun and sunburn",
        bodyFa: "از قرار گرفتن مستقیم در برابر آفتاب شدید و سولاریوم خودداری کنید. روی پوست آفتاب‌سوخته نمی‌توان تاتو انجام داد.",
        bodyEn: "Avoid direct intense sunlight and tanning beds. Tattooing cannot be safely performed on sunburned skin.",
    },
    {
        fa: "پرهیز از لایه‌بردارهای قوی و محصولات محرک",
        en: "Avoid harsh exfoliants and irritating products",
        bodyFa: "روی ناحیهٔ تاتو از رتینول، اسیدهای قوی، اسکراب زبر یا کرم‌های معطر تحریک‌کننده استفاده نکنید تا سد دفاعی پوست آسیب نبیند.",
        bodyEn: "Avoid retinoids, strong acids, rough scrubs, or heavily fragranced creams on the tattoo area to keep the skin barrier intact.",
    },
    {
        fa: "مراقبت در برابر خراش، بریدگی و نیش حشرات",
        en: "Protect area from scratches, cuts, and insect bites",
        bodyFa: "از آسیب سطحی به پوست ناحیهٔ تاتو جلوگیری کنید. وجود زخم باز یا التهاب در محل تاتو ممکن است باعث به تعویق افتادن جلسه شود.",
        bodyEn: "Protect the area from scratches, cuts, or bug bites. Open wounds or irritation on the spot may require rescheduling.",
    },
    {
        fa: "شست‌وشوی ملایم پوست با آب ولرم",
        en: "Gentle cleansing with lukewarm water",
        bodyFa: "پوست را با شویندهٔ ملایم و آب ولرم بشویید و از آب بسیار داغ که پوست را خشک می‌کند پرهیز کنید.",
        bodyEn: "Wash the skin with a mild cleanser and lukewarm water; avoid very hot water that strips natural moisture.",
    },
];
const PRE_NUTRITION_THEMES = [
    {
        fa: "نوشیدن آب کافی در طول روز (حداقل ۸ لیوان)",
        en: "Drink enough water throughout the day (8+ glasses)",
        bodyFa: "آب‌رسانی داخلی، انعطاف‌پذیری پوست را بالا می‌برد و روند ترمیم بعد از تاتو را هموارتر می‌کند. نوشیدن آب را در طول روز پخش کنید.",
        bodyEn: "Internal hydration improves skin elasticity and supports smoother healing after your tattoo. Sip water steadily throughout the day.",
    },
    {
        fa: "مصرف میوه و سبزیجات سرشار از ویتامین C",
        en: "Eat vitamin C-rich fruits and vegetables",
        bodyFa: "خوراکی‌هایی مثل پرتقال، کیوی، فلفل دلمه‌ای و توت‌فرنگی به ساخت کلاژن و سلامت بافت پوست کمک می‌کنند.",
        bodyEn: "Foods like citrus fruits, kiwi, bell peppers, and berries support collagen production and skin tissue health.",
    },
    {
        fa: "وعدهٔ غذایی سرشار از پروتئین و روی (زینک)",
        en: "Balanced meal with lean protein and zinc",
        bodyFa: "پروتئین باکیفیت (تخم‌مرغ، مرغ، ماهی، حبوبات) و مغزها به تقویت سیستم ایمنی و بازسازی پوست کمک می‌کنند.",
        bodyEn: "Quality protein (eggs, poultry, fish, legumes) and nuts help support immune function and skin repair.",
    },
    {
        fa: "کاهش قندهای ساده و غذاهای بسیار چرب",
        en: "Reduce refined sugar and heavy greasy foods",
        bodyFa: "تغذیهٔ سبک و ضدالتهاب با سبزیجات تازه و غلات کامل، التهاب پوست را کم می‌کند و انرژی بدن را متعادل نگه می‌دارد.",
        bodyEn: "Light, whole-food meals with fresh greens and whole grains help keep inflammation low and energy steady.",
    },
    {
        fa: "پرهیز از نوشیدنی‌های الکلی و کاهش کافئین اضافی",
        en: "Avoid alcohol and limit excess caffeine",
        bodyFa: "الکل و کافئین زیاد باعث کم‌آبی بدن و رقیق شدن خون می‌شوند. توجه: هرگز داروی تجویز‌شدهٔ پزشک را بدون مشورت پزشک قطع نکنید.",
        bodyEn: "Alcohol and excess caffeine dehydrate the body and can increase bleeding. Note: never stop prescribed medication without consulting your doctor.",
    },
];
const PRE_TIP_THEMES = [
    {
        fa: "خواب منظم و باکیفیت شبانه (۷ تا ۸ ساعت)",
        en: "Quality sleep routine (7–8 hours)",
        bodyFa: "بدن خسته تحمل درد کمتری دارد و سیستم ایمنی ضعیف‌تر عمل می‌کند. ساعت خوابتان را منظم نگه دارید.",
        bodyEn: "A rested body handles tattoo sessions much better and supports healthy recovery. Keep a steady sleep schedule.",
    },
    {
        fa: "آماده‌سازی وسایل مراقبت بعد از تاتو در منزل",
        en: "Prepare aftercare supplies at home",
        bodyFa: "شویندهٔ ملایم بدون عطر، دستمال کاغذی یک‌بارمصرف تمیز و ملحفهٔ تمیز برای بعد از جلسه آماده داشته باشید.",
        bodyEn: "Have a fragrance-free gentle cleanser, clean disposable paper towels, and fresh bedsheets ready at home.",
    },
    {
        fa: "بررسی لباس راحت و گشاد برای روز جلسه",
        en: "Plan loose, comfortable clothing for session day",
        bodyFa: "لباسی انتخاب کنید که دسترسی به محل تاتو را آسان کند، تنگ نباشد و به پوست تازه تاتو‌شده ساییده نشود.",
        bodyEn: "Choose loose, soft clothing that gives easy access to the tattoo area and won't rub against fresh ink.",
    },
    {
        fa: "مدیریت استرس و تنفس آرام",
        en: "Stress management and calm breathing",
        bodyFa: "چند دقیقه تنفس عمیق روزانه و کاهش استرس، ضربان قلب و تنش عضلانی شما را برای جلسهٔ تاتو متعادل می‌کند.",
        bodyEn: "A few minutes of calm breathing each day helps lower stress and muscle tension ahead of your session.",
    },
    {
        fa: "مرور نکات بهداشتی و پرسیدن سؤال‌ها از تاتوآرتیست",
        en: "Review hygiene notes and ask your artist any questions",
        bodyFa: "اگر دربارهٔ نوع پوست، حساسیت‌ها یا روش پانسمان سؤالی دارید، یادداشت کنید تا پیش از جلسه با تاتوآرتیست در میان بگذارید.",
        bodyEn: "Write down any questions about your skin sensitivities or dressing method so you can discuss them with your artist beforehand.",
    },
];
const POST_LONG_SKIN = [
    {
        fa: "شست‌وشوی ملایم و خشک کردن بدون مالش",
        en: "Gentle wash and pat dry (no rubbing)",
        bodyFa: "محل تاتو را با دست تمیز، آب ولرم و شویندهٔ ملایم بدون عطر بشویید و با دستمال کاغذی تمیز به‌آرامی خشک کنید.",
        bodyEn: "Wash gently with clean hands, lukewarm water, and mild fragrance-free cleanser, then pat dry with a clean paper towel.",
    },
    {
        fa: "لایهٔ بسیار نازک مرطوب‌کنندهٔ بدون عطر",
        en: "Apply a very thin layer of fragrance-free moisturizer",
        bodyFa: "فقط یک لایهٔ نازک از مرطوب‌کنندهٔ سبک و بدون عطر بزنید تا پوست نفس بکشد. کرم زیاد می‌تواند منافذ را ببندد.",
        bodyEn: "Apply only a very thin layer of light, fragrance-free moisturizer so the skin can breathe. Heavy layers can clog pores.",
    },
    {
        fa: "نخاراندن و نکندن پوسته‌ها و دلمه‌ها",
        en: "Do not scratch or pick peeling skin or scabs",
        bodyFa: "خارش و پوسته‌ریزی بخشی طبیعی از ترمیم است. کندن پوسته‌ها می‌تواند باعث خالی شدن رنگ و ایجاد اسکار شود. در صورت خارش، ضربهٔ بسیار آرام بزنید.",
        bodyEn: "Itching and flaking are normal parts of healing. Picking can pull out ink and cause scarring. Gently pat if itchy.",
    },
    {
        fa: "دوری از استخر، سونا، جکوزی و وان آب",
        en: "Avoid pools, saunas, hot tubs, and soaking baths",
        bodyFa: "تا پایان ترمیم کامل سطح پوست، تاتو را در آب غوطه‌ور نکنید. دوش کوتاه با آب ولرم کافی است.",
        bodyEn: "Do not submerge the tattoo in pools, tubs, or saunas until surface healing is complete. Short lukewarm showers are fine.",
    },
    {
        fa: "محافظت کامل در برابر نور خورشید و UV",
        en: "Protect healing tattoo from sunlight & UV",
        bodyFa: "تاتو را با لباس نخی گشاد از آفتاب بپوشانید. پس از بسته شدن کامل پوست، استفاده از ضدآفتاب مناسب به ماندگاری رنگ کمک می‌کند.",
        bodyEn: "Keep the tattoo shaded with loose cotton clothing. Once the skin is fully healed, sunscreen helps preserve ink vibrancy.",
    },
];
const POST_LONG_NUTRITION = [
    {
        fa: "ادامهٔ آب‌رسانی روزانه (۸ لیوان آب)",
        en: "Maintain daily hydration (8+ glasses of water)",
        bodyFa: "پوست در حال بازسازی به آب کافی نیاز دارد تا خشکی و کشیدگی کمتری داشته باشد.",
        bodyEn: "Healing skin needs steady hydration to reduce dryness and tightness.",
    },
    {
        fa: "وعدهٔ غذایی ترمیم‌کننده (پروتئین + سبزیجات)",
        en: "Skin-repair meal (protein + vegetables)",
        bodyFa: "مصرف پروتئین سالم، ویتامین C و روی (زینک) در وعده‌های روزانه از بازسازی طبیعی پوست حمایت می‌کند.",
        bodyEn: "Healthy protein, vitamin C, and zinc in your daily meals support natural skin renewal.",
    },
    {
        fa: "کاهش الکل و خوراکی‌های التهاب‌زا",
        en: "Limit alcohol and inflammatory foods",
        bodyFa: "کاهش مصرف الکل و قند زیاد به عملکرد بهتر سیستم ایمنی و ترمیم یکنواخت‌تر پوست کمک می‌کند.",
        bodyEn: "Limiting alcohol and excess sugar supports immune balance and smoother skin healing.",
    },
];
const POST_LONG_TIPS = [
    {
        fa: "پوشیدن لباس نخی، تمیز و گشاد",
        en: "Wear clean, loose, breathable cotton clothing",
        bodyFa: "اصطکاک لباس تنگ یا پلاستیکی می‌تواند پوسته‌ها را زودتر بکند و باعث التهاب شود.",
        bodyEn: "Tight or synthetic fabric can rub off healing flakes early and irritate the skin.",
    },
    {
        fa: "پرهیز از تعریق شدید و تماس با سطوح آلوده",
        en: "Avoid heavy sweating and unclean surfaces",
        bodyFa: "از تکیه دادن محل تاتو به دستگاه‌های ورزشی یا سطوح مشترک و همچنین تماس حیوانات خانگی با تاتو خودداری کنید.",
        bodyEn: "Avoid leaning the tattoo on shared gym equipment or letting pets touch the healing area.",
    },
    {
        fa: "بررسی روزانهٔ روند ترمیم و علائم هشدار",
        en: "Daily visual check of healing & warning signs",
        bodyFa: "هر روز ظاهر پوست را بررسی کنید. اگر قرمزی در حال گسترش، ترشح چرکی یا تب دیدید، سریعاً به پزشک مراجعه کنید.",
        bodyEn: "Check your skin each day. If you see spreading redness, pus, or fever, seek medical attention promptly.",
    },
];
export function buildFullSeedTasks() {
    const tasks = [];
    // 1. Full 30 days BEFORE session (-30..-1): each day has skin_care + nutrition + tip
    for (let d = -30; d <= -1; d++) {
        const daysLeft = Math.abs(d);
        const idx = Math.abs(d);
        const skin = PRE_SKIN_THEMES[idx % PRE_SKIN_THEMES.length];
        const nut = PRE_NUTRITION_THEMES[idx % PRE_NUTRITION_THEMES.length];
        const tip = PRE_TIP_THEMES[idx % PRE_TIP_THEMES.length];
        // Special focus for final 3 days before session
        const skinTitleFa = daysLeft === 1
            ? "پوست تمیز و بدون آسیب (۱ روز مانده)"
            : daysLeft === 2
                ? "پرهیز از اصلاح خشن و آفتاب (۲ روز مانده)"
                : `روز ${daysLeft} مانده: ${skin.fa}`;
        const skinTitleEn = daysLeft === 1
            ? "Clean, calm skin (1 day left)"
            : daysLeft === 2
                ? "Avoid harsh shaving & sun (2 days left)"
                : `${daysLeft} days left: ${skin.en}`;
        const nutTitleFa = daysLeft <= 2
            ? `روز ${daysLeft} مانده: قطع کامل الکل و آب‌رسانی عالی`
            : `روز ${daysLeft} مانده: ${nut.fa}`;
        const nutTitleEn = daysLeft <= 2
            ? `${daysLeft} days left: Zero alcohol & strong hydration`
            : `${daysLeft} days left: ${nut.en}`;
        tasks.push({
            id: `task_pre_${daysLeft}_skin`,
            stage_type: "pre_day",
            day_offset: d,
            domain: "skin_care",
            title_fa: skinTitleFa,
            title_en: skinTitleEn,
            body_fa: skin.bodyFa,
            body_en: skin.bodyEn,
            importance_fa: "آمادگی سد دفاعی پوست برای پذیرش یکنواخت رنگ",
            importance_en: "Prepares the skin barrier for smooth ink absorption",
            points: 10,
            weight: 2,
            sort_order: 1,
        }, {
            id: `task_pre_${daysLeft}_nutrition`,
            stage_type: "pre_day",
            day_offset: d,
            domain: "nutrition",
            title_fa: nutTitleFa,
            title_en: nutTitleEn,
            body_fa: nut.bodyFa,
            body_en: nut.bodyEn,
            importance_fa: "تغذیه و آب‌رسانی مستقیم روی تحمل جلسه و سرعت ترمیم اثر دارد",
            importance_en: "Nutrition and hydration directly support comfort and healing",
            points: 10,
            weight: 2,
            sort_order: 2,
        }, {
            id: `task_pre_${daysLeft}_tip`,
            stage_type: "pre_day",
            day_offset: d,
            domain: "tip",
            title_fa: `نکتهٔ روز (${daysLeft} روز مانده): ${tip.fa}`,
            title_en: `Daily tip (${daysLeft} days left): ${tip.en}`,
            body_fa: tip.bodyFa,
            body_en: tip.bodyEn,
            importance_fa: "آمادگی ذهنی و عملی برای تجربه‌ای آرام‌تر",
            importance_en: "Practical readiness for a calmer session",
            points: 5,
            weight: 1,
            sort_order: 3,
        });
    }
    // 2. Night Before special checklist (stage_type: night_before, day_offset: -1)
    tasks.push({
        id: "task_night_before_skin",
        stage_type: "night_before",
        day_offset: -1,
        domain: "skin_care",
        title_fa: "چک‌لیست شب قبل: دوش ملایم و مرطوب‌سازی سبک",
        title_en: "Night before: Gentle shower & light moisturizer",
        body_fa: "دوش آب ولرم بگیرید، پوست ناحیهٔ تاتو را تمیز کنید و در صورت خشکی فقط مرطوب‌کنندهٔ سبک بدون عطر بزنید. بدون هماهنگی با تاتوآرتیست از کرم بی‌حسی استفاده نکنید.",
        body_en: "Take a lukewarm shower, clean the tattoo area, and use only light fragrance-free lotion if dry. Do not apply numbing cream without discussing with your artist.",
        importance_fa: "پوست تمیز و آرام در صبح روز اجرا بسیار حیاتی است",
        importance_en: "Clean, calm skin on session morning is essential",
        checklist: [
            { fa: "دوش با آب ولرم و شویندهٔ ملایم", en: "Lukewarm shower with mild cleanser" },
            { fa: "بررسی نبود خراش یا التهاب روی محل تاتو", en: "Confirm no scratches or irritation on the area" },
        ],
        points: 15,
        weight: 3,
        sort_order: 10,
    }, {
        id: "task_night_before_nutrition",
        stage_type: "night_before",
        day_offset: -1,
        domain: "nutrition",
        title_fa: "چک‌لیست شب قبل: شام سالم، آب کافی و صفر الکل",
        title_en: "Night before: Healthy dinner, plenty of water, zero alcohol",
        body_fa: "امشب مطلقاً الکل مصرف نکنید، کافئین آخر شب را حذف کنید، شام سبک و مغذی بخورید و به اندازهٔ کافی آب بنوشید.",
        body_en: "Zero alcohol tonight, skip late caffeine, eat a balanced dinner, and hydrate well.",
        importance_fa: "کاهش خونریزی حین کار و حفظ انرژی برای فردا",
        importance_en: "Reduces excess bleeding and keeps energy steady tomorrow",
        points: 15,
        weight: 2,
        sort_order: 11,
    }, {
        id: "task_night_before_tip",
        stage_type: "night_before",
        day_offset: -1,
        domain: "tip",
        title_fa: "چک‌لیست شب قبل: خواب کامل و آماده‌کردن کیف فردا",
        title_en: "Night before: Full sleep & pack essentials for tomorrow",
        body_fa: "لباس گشاد و راحت، بطری آب، خوراکی شیرین سبک (مثل موز یا آبمیوه) و شارژر گوشی را آماده کنید و حداقل ۸ ساعت بخوابید.",
        body_en: "Set out loose comfortable clothes, a water bottle, a light snack, and aim for 8 hours of sleep.",
        importance_fa: "خواب کافی تحمل جلسه را به‌طور چشمگیری بهتر می‌کند",
        importance_en: "Good sleep significantly improves session comfort",
        points: 10,
        weight: 2,
        sort_order: 12,
    });
    // 3. Tattoo Day (stage_type: tattoo_day, day_offset: 0)
    tasks.push({
        id: "task_day0_skin",
        stage_type: "tattoo_day",
        day_offset: 0,
        domain: "skin_care",
        title_fa: "روز اجرا: پوست کاملاً تمیز و بدون کرم سنگین",
        title_en: "Tattoo day: Clean skin with no heavy lotions",
        body_fa: "صبح جلسه دوش بگیرید و روی محل تاتو کرم، روغن، عطر یا ضدآفتاب نزنید تا استنسیل به‌درستی روی پوست بنشیند.",
        body_en: "Shower before your appointment and leave the tattoo area free of heavy lotions, oils, or fragrances so the stencil transfers cleanly.",
        importance_fa: "آمادگی استاندارد پوست قبل از شروع کار",
        importance_en: "Standard skin readiness before tattooing begins",
        points: 20,
        weight: 3,
        sort_order: 1,
    }, {
        id: "task_day0_nutrition",
        stage_type: "tattoo_day",
        day_offset: 0,
        domain: "nutrition",
        title_fa: "روز اجرا: وعدهٔ کامل ۱ تا ۲ ساعت قبل از جلسه + آب و میان‌وعده",
        title_en: "Tattoo day: Full meal 1–2h before + water & snack",
        body_fa: "هرگز با معدهٔ خالی به جلسه نروید! یک وعدهٔ کامل شامل کربوهیدرات پیچیده و پروتئین بخورید و برای جلوگیری از افت قند، آب و یک میان‌وعدهٔ سبک همراه ببرید.",
        body_en: "Never arrive on an empty stomach! Eat a full meal with complex carbs and protein, and bring water plus a light snack to keep blood sugar steady.",
        importance_fa: "پیشگیری از سرگیجه و افت قند خون حین تاتو",
        importance_en: "Prevents lightheadedness and blood sugar drops",
        points: 20,
        weight: 3,
        sort_order: 2,
    }, {
        id: "task_day0_tip",
        stage_type: "tattoo_day",
        day_offset: 0,
        domain: "tip",
        title_fa: "روز اجرا: لباس راحت، آرامش و دریافت دستور پانسمان",
        title_en: "Tattoo day: Loose clothes, stay calm & confirm dressing plan",
        body_fa: "لباس گشاد و تیره بپوشید، در طول کار آرام نفس بکشید و هر زمان نیاز به استراحت داشتید به تاتوآرتیست بگویید. در پایان جلسه، زمان دقیق پایان و نوع پانسمان را در اپ ثبت کنید.",
        body_en: "Wear loose dark clothing, breathe steadily, tell your artist if you need a break, and record your session end time and dressing instructions in the app.",
        importance_fa: "شروع دقیق شمارش مراقبت ۴ روز اول بعد از تاتو",
        importance_en: "Starts the accurate 4-day post-tattoo countdown",
        points: 15,
        weight: 2,
        sort_order: 3,
    });
    // 4. First 4 Days After Tattoo (4 independent dedicated pages: after_day_1..4)
    const afterFour = [
        {
            day: 1,
            stage: "after_day_1",
            skinTitleFa: "روز ۱ بعد از تاتو: مدیریت پانسمان و اولین شست‌وشوی ملایم",
            skinTitleEn: "Day 1 aftercare: Dressing care & first gentle wash",
            skinBodyFa: "پانسمان را دقیقاً طبق دستور تاتوآرتیست (پانسمان معمولی یا سکنداسکین) نگه دارید یا در زمان توصیه‌شده باز کنید. قبل از هر تماس، دست‌ها را کامل بشویید؛ با آب ولرم و شویندهٔ ملایم بدون عطر بشویید و با دستمال کاغذی تمیز به‌آرامی خشک کنید.",
            skinBodyEn: "Follow your artist's exact dressing instructions (standard wrap or second skin). Always wash hands first; cleanse gently with lukewarm water and fragrance-free soap, then pat dry with a clean paper towel.",
            nutTitleFa: "روز ۱ بعد از تاتو: آب‌رسانی بالا و غذای مقوی ضدالتهاب",
            nutTitleEn: "Day 1 aftercare: High hydration & nourishing meal",
            nutBodyFa: "بدن در ۲۴ ساعت اول بیشترین انرژی را صرف شروع ترمیم می‌کند. آب کافی بنوشید، وعدهٔ سرشار از پروتئین و ویتامین C بخورید و از الکل پرهیز کنید.",
            nutBodyEn: "Your body works hard in the first 24 hours. Drink plenty of water, eat protein + vitamin C, and avoid alcohol.",
            tipTitleFa: "روز ۱ بعد از تاتو: استراحت، ملحفهٔ تمیز و پرهیز از لمس اضافه",
            tipTitleEn: "Day 1 aftercare: Rest, clean sheets & avoid touching",
            tipBodyFa: "وجود کمی قرمزی، گرمی ملایم یا ترشح شفاف پلاسما در روز اول طبیعی است. روی ملحفهٔ تمیز بخوابید و اجازه ندهید دیگران یا حیوانات خانگی محل تاتو را لمس کنند.",
            tipBodyEn: "Mild redness, warmth, or clear plasma oozing is normal on Day 1. Sleep on clean sheets and keep others and pets away from the area.",
        },
        {
            day: 2,
            stage: "after_day_2",
            skinTitleFa: "روز ۲ بعد از تاتو: شست‌وشوی منظم و لایهٔ بسیار نازک مرطوب‌کننده",
            skinTitleEn: "Day 2 aftercare: Regular gentle wash & thin moisturizer",
            skinBodyFa: "۲ تا ۳ بار در روز با دست تمیز و آب ولرم بشویید و خشک کنید. طبق روش پانسمان خود، در صورت باز بودن پوست، یک لایهٔ بسیار نازک از پماد یا لوسیون توصیه‌شدهٔ بدون عطر بزنید.",
            skinBodyEn: "Wash gently 2–3 times daily with clean hands and lukewarm water, pat dry, and if uncovered, apply a very thin layer of recommended fragrance-free ointment/lotion.",
            nutTitleFa: "روز ۲ بعد از تاتو: پروتئین، سبزیجات تازه و کاهش کافئین/قند",
            nutTitleEn: "Day 2 aftercare: Protein, fresh greens & low sugar",
            nutBodyFa: "تغذیهٔ سالم با پروتئین و سبزیجات و نوشیدن آب فراوان به کاهش تورم روز دوم کمک می‌کند.",
            nutBodyEn: "Protein, leafy greens, and steady water intake help ease Day 2 swelling.",
            tipTitleFa: "روز ۲ بعد از تاتو: دوری از ورزش سنگین، تعریق و لباس تنگ",
            tipTitleEn: "Day 2 aftercare: Skip heavy workouts, sweat & tight clothes",
            tipBodyFa: "از ورزش سنگین، استخر، سونا و لباس تنگ روی محل تاتو خودداری کنید. دوش کوتاه با آب ولرم و بدون برخورد مستقیم فشار آب کافی است.",
            tipBodyEn: "Avoid intense workouts, pools, saunas, and tight clothing. Take brief lukewarm showers without direct water pressure on the tattoo.",
        },
        {
            day: 3,
            stage: "after_day_3",
            skinTitleFa: "روز ۳ بعد از تاتو: کنترل خشکی اولیه و پرهیز از کندن پوسته",
            skinTitleEn: "Day 3 aftercare: Manage early dryness & never pick",
            skinBodyFa: "پوست ممکن است کمی خشک یا سفت شود و شروع پوسته‌ریزی خفیف دیده شود. به شست‌وشوی ملایم و مرطوب‌سازی بسیار نازک ادامه دهید و هیچ پوسته‌ای را نکنید.",
            skinBodyEn: "Skin may feel tight or start light flaking. Continue gentle washing and very thin moisturizing; never pick or peel.",
            nutTitleFa: "روز ۳ بعد از تاتو: ویتامین C، روی (زینک) و آب کافی",
            nutTitleEn: "Day 3 aftercare: Vitamin C, zinc & steady hydration",
            nutBodyFa: "مغزها، حبوبات، مرکبات و آب کافی به ساخت لایهٔ جدید پوست کمک می‌کنند.",
            nutBodyEn: "Nuts, legumes, citrus fruits, and ample water support new skin layer formation.",
            tipTitleFa: "روز ۳ بعد از تاتو: بررسی علائم هشدار و هواخوری پوست",
            tipTitleEn: "Day 3 aftercare: Check warning signs & let skin breathe",
            tipBodyFa: "قرمزی و تورم باید به‌تدریج رو به کاهش باشد. اگر برعکس، قرمزی بیشتر شده یا ترشح چرکی و تب دارید، فوراً به پزشک مراجعه کنید.",
            tipBodyEn: "Redness and tenderness should gradually ease. If redness spreads or you notice pus or fever, consult a doctor right away.",
        },
        {
            day: 4,
            stage: "after_day_4",
            skinTitleFa: "روز ۴ بعد از تاتو: گذار به مرطوب‌کنندهٔ سبک و مدیریت خارش",
            skinTitleEn: "Day 4 aftercare: Transition to light lotion & itch care",
            skinBodyFa: "با پایان ۹۶ ساعت اول، اگر پانسمان برداشته شده و پوست شروع به پوسته‌ریزی کرده، از لوسیون سبک و بدون عطر به مقدار کم استفاده کنید و از خاراندن خودداری کنید.",
            skinBodyEn: "As the first 96 hours conclude and flaking begins, use a light fragrance-free lotion sparingly and resist scratching.",
            nutTitleFa: "روز ۴ بعد از تاتو: ادامهٔ آب‌رسانی و تغذیهٔ متعادل",
            nutTitleEn: "Day 4 aftercare: Keep up hydration & balanced meals",
            nutBodyFa: "ادامهٔ نوشیدن آب و وعده‌های سرشار از ویتامین و پروتئین، کیفیت ترمیم هفته‌های آینده را بالا می‌برد.",
            nutBodyEn: "Steady hydration and nutrient-rich meals support strong healing in the weeks ahead.",
            tipTitleFa: "روز ۴ بعد از تاتو: آمادگی برای ورود به مراقبت ادامه‌دار",
            tipTitleEn: "Day 4 aftercare: Ready for long-term aftercare phase",
            tipBodyFa: "چهار روز حیاتی اول را پشت سر گذاشتید! از فردا (پس از ۹۶ ساعت) برنامهٔ مراقبت ادامه‌دار تا روز ۳۰ فعال می‌شود تا پوست کاملاً ترمیم شود.",
            tipBodyEn: "You've completed the critical first 4 days! Starting tomorrow (after 96h), your Long-Term Aftercare schedule runs through Day 30.",
        },
    ];
    for (const a of afterFour) {
        tasks.push({
            id: `task_after_${a.day}_skin`,
            stage_type: a.stage,
            day_offset: a.day,
            domain: "skin_care",
            title_fa: a.skinTitleFa,
            title_en: a.skinTitleEn,
            body_fa: a.skinBodyFa,
            body_en: a.skinBodyEn,
            importance_fa: "مراقبت دقیق در چهار روز اول کلید ترمیم سالم تاتو است",
            importance_en: "Careful first-4-day hygiene is key to healthy healing",
            warning_fa: MEDICAL_WARNING_FA,
            warning_en: MEDICAL_WARNING_EN,
            points: 20,
            weight: 3,
            sort_order: 1,
        }, {
            id: `task_after_${a.day}_nutrition`,
            stage_type: a.stage,
            day_offset: a.day,
            domain: "nutrition",
            title_fa: a.nutTitleFa,
            title_en: a.nutTitleEn,
            body_fa: a.nutBodyFa,
            body_en: a.nutBodyEn,
            importance_fa: "حمایت درونی از بازسازی بافت پوست",
            importance_en: "Internal support for skin tissue repair",
            points: 15,
            weight: 2,
            sort_order: 2,
        }, {
            id: `task_after_${a.day}_tip`,
            stage_type: a.stage,
            day_offset: a.day,
            domain: "tip",
            title_fa: a.tipTitleFa,
            title_en: a.tipTitleEn,
            body_fa: a.tipBodyFa,
            body_en: a.tipBodyEn,
            importance_fa: "جلوگیری از عفونت و آسیب مکانیکی به تاتو",
            importance_en: "Prevents infection and mechanical irritation",
            warning_fa: MEDICAL_WARNING_FA,
            warning_en: MEDICAL_WARNING_EN,
            points: 15,
            weight: 2,
            sort_order: 3,
        });
    }
    // 5. Days 5..30 AFTER tattoo (Long-Term Tattoo Aftercare, 26 daily stages -> full 30 post-days)
    for (let d = 5; d <= 30; d++) {
        const skin = POST_LONG_SKIN[(d - 5) % POST_LONG_SKIN.length];
        const nut = POST_LONG_NUTRITION[(d - 5) % POST_LONG_NUTRITION.length];
        const tip = POST_LONG_TIPS[(d - 5) % POST_LONG_TIPS.length];
        tasks.push({
            id: `task_post_${d}_skin`,
            stage_type: "long_term",
            day_offset: d,
            domain: "skin_care",
            title_fa: `روز ${d} مراقبت: ${skin.fa}`,
            title_en: `Day ${d} care: ${skin.en}`,
            body_fa: skin.bodyFa,
            body_en: skin.bodyEn,
            importance_fa: "حفظ سلامت پوست در حال ترمیم و ماندگاری رنگ تاتو",
            importance_en: "Protects healing skin and ink longevity",
            warning_fa: d <= 14 ? MEDICAL_WARNING_FA : "",
            warning_en: d <= 14 ? MEDICAL_WARNING_EN : "",
            points: 10,
            weight: 2,
            sort_order: 1,
        }, {
            id: `task_post_${d}_nutrition`,
            stage_type: "long_term",
            day_offset: d,
            domain: "nutrition",
            title_fa: `روز ${d} تغذیه: ${nut.fa}`,
            title_en: `Day ${d} nutrition: ${nut.en}`,
            body_fa: nut.bodyFa,
            body_en: nut.bodyEn,
            importance_fa: "آب‌رسانی و تغذیهٔ مداوم برای ترمیم کامل لایه‌های پوست",
            importance_en: "Sustained hydration & nutrition for deep skin recovery",
            points: 10,
            weight: 2,
            sort_order: 2,
        }, {
            id: `task_post_${d}_tip`,
            stage_type: "long_term",
            day_offset: d,
            domain: "tip",
            title_fa: `نکتهٔ روز ${d}: ${tip.fa}`,
            title_en: `Day ${d} tip: ${tip.en}`,
            body_fa: tip.bodyFa,
            body_en: tip.bodyEn,
            importance_fa: "عادت‌های ساده برای نتیجه‌ای تمیز و ماندگار",
            importance_en: "Simple daily habits for clean, lasting results",
            points: 5,
            weight: 1,
            sort_order: 3,
        });
    }
    return tasks;
}
export async function seedInitialData(db, adminEmail, adminPassword) {
    // Check if default studio exists
    const existing = await db.query("SELECT id FROM studios WHERE id = $1", [DEFAULT_STUDIO_ID]);
    if (existing.rows.length > 0)
        return;
    await db.query(`INSERT INTO studios (id, slug, name_fa, name_en, tagline_fa, tagline_en, primary_color, accent_color, timezone, default_aftercare_days, long_term_after_hours, contact_phone, contact_instagram, contact_telegram)
     VALUES ($1, $2, $3, $4, $5, $6, '#10b981', '#d4af37', 'Asia/Tehran', 30, 96, '09216812852', 'peyman_zibaeifar_tattoo', 'Peyman_ART')`, [
        DEFAULT_STUDIO_ID,
        "peyman-zibaeifar",
        "پیمان زیبائی‌فر",
        "Peyman Zibaeifar",
        "تاتوی تو. مراقبت تو. مسیر تو.",
        "Your Tattoo. Your Care. Your Journey.",
    ]);
    const email = (adminEmail || process.env.ADMIN_DEFAULT_EMAIL || "admin@inkcare.local").toLowerCase();
    const password = adminPassword || process.env.ADMIN_DEFAULT_PASSWORD || "InkCare-Test-2027!";
    await db.query(`INSERT INTO admin_users (id, studio_id, email, password_hash, full_name, role)
     VALUES ($1, $2, $3, $4, $5, 'studio_owner')`, [DEFAULT_ADMIN_ID, DEFAULT_STUDIO_ID, email, hashPassword(password), "پیمان زیبائی‌فر"]);
    // Content categories (all 12 from Section 14)
    const categories = [
        ["cat_skin_prep", "skin_prep", "آماده‌سازی پوست", "Skin Preparation", 1],
        ["cat_pre_tattoo", "pre_tattoo", "مراقبت قبل از تاتو", "Pre-Tattoo Care", 2],
        ["cat_night_before", "night_before", "شب قبل از اجرا", "Night Before", 3],
        ["cat_tattoo_day", "tattoo_day", "روز اجرا", "Tattoo Day", 4],
        ["cat_dressing", "dressing", "پانسمان", "Dressing & Wrap", 5],
        ["cat_washing", "washing", "شست‌وشو", "Washing & Hygiene", 6],
        ["cat_moisturizing", "moisturizing", "مرطوب‌سازی", "Moisturizing", 7],
        ["cat_healing", "healing", "ترمیم", "Healing Process", 8],
        ["cat_itching", "itching", "خارش و پوسته‌ریزی", "Itching & Peeling", 9],
        ["cat_sun", "sun", "محافظت در برابر آفتاب", "Sun Protection", 10],
        ["cat_long_term", "long_term", "مراقبت بلندمدت", "Long-Term Care", 11],
        ["cat_warnings", "warnings", "علائم هشدار", "Warning Signs", 12],
    ];
    for (const [id, code, fa, en, order] of categories) {
        await db.query(`INSERT INTO content_categories (id, studio_id, code, title_fa, title_en, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`, [id, DEFAULT_STUDIO_ID, code, fa, en, order]);
    }
    // Default template + published v1
    await db.query(`INSERT INTO care_plan_templates (id, studio_id, code, name_fa, name_en, description_fa, description_en, is_default)
     VALUES ($1, $2, 'standard-60', 'برنامه کامل ۶۰ روزه مراقبت تاتو', 'Complete 60-Day Tattoo Care Program',
       '۳۰ روز آماده‌سازی قبل از اجرا، شب قبل، روز اجرا، ۴ روز حیاتی و مراقبت روزانه تا روز ۳۰',
       '30 days pre-tattoo prep, night before, tattoo day, critical first 4 days, and daily aftercare through Day 30', TRUE)`, [DEFAULT_TEMPLATE_ID, DEFAULT_STUDIO_ID]);
    await db.query(`INSERT INTO care_plan_versions (id, studio_id, template_id, version_number, status, notes, created_by, published_at)
     VALUES ($1, $2, $3, 1, 'published', 'نسخهٔ اولیهٔ کامل استودیو پیمان زیبائی‌فر', $4, NOW())`, [DEFAULT_VERSION_ID, DEFAULT_STUDIO_ID, DEFAULT_TEMPLATE_ID, DEFAULT_ADMIN_ID]);
    // Seed all daily tasks (30 pre + night_before + tattoo_day + 4 after + 26 long_term = 62 stages x 3 domains = 186 completable tasks!)
    const tasks = buildFullSeedTasks();
    for (const t of tasks) {
        await db.query(`INSERT INTO care_tasks (
        id, studio_id, template_id, stage_type, day_offset, domain,
        title_fa, title_en, body_fa, body_en, importance_fa, importance_en,
        checklist_json, warning_fa, warning_en,
        notification_title_fa, notification_title_en, notification_body_fa, notification_body_en,
        points, weight, status, current_version, sort_order, updated_by
      ) VALUES (
        $1,$2,$3,$4,$5,$6,
        $7,$8,$9,$10,$11,$12,
        $13::jsonb,$14,$15,
        $16,$17,$18,$19,
        $20,$21,'published',1,$22,$23
      )`, [
            t.id, DEFAULT_STUDIO_ID, DEFAULT_TEMPLATE_ID, t.stage_type, t.day_offset, t.domain,
            t.title_fa, t.title_en, t.body_fa, t.body_en, t.importance_fa, t.importance_en,
            JSON.stringify(t.checklist ?? []), t.warning_fa ?? "", t.warning_en ?? "",
            t.title_fa, t.title_en, t.body_fa.slice(0, 120), t.body_en.slice(0, 120),
            t.points, t.weight, t.sort_order, DEFAULT_ADMIN_ID,
        ]);
        await db.query(`INSERT INTO care_task_versions (id, studio_id, task_id, version_number, snapshot_json, status, change_summary, edited_by, edited_by_name)
       VALUES ($1, $2, $3, 1, $4::jsonb, 'published', 'انتشار اولیه', $5, 'پیمان زیبائی‌فر')`, [`ver_${t.id}_1`, DEFAULT_STUDIO_ID, t.id, JSON.stringify(t), DEFAULT_ADMIN_ID]);
    }
    // Seed Education Library (12 articles covering all 12 categories)
    const eduArticles = [
        ["edu_1", "cat_skin_prep", "چطور پوست را از یک ماه قبل آماده کنیم؟", "How to Prep Your Skin 30 Days Ahead",
            "مرطوب‌سازی، محافظت از آفتاب و تغذیهٔ مناسب پایهٔ یک تاتوی تمیز است.", "Hydration, sun protection, and nutrition build the base for a clean tattoo.",
            "از ۳۰ روز قبل از جلسه، هر روز پوست محل تاتو را با مرطوب‌کنندهٔ ملایم و بدون عطر نرم نگه دارید، آب کافی بنوشید و از آفتاب‌سوختگی یا لایه‌برداری شیمیایی روی محل تاتو خودداری کنید.",
            "Starting 30 days ahead, moisturize daily with fragrance-free lotion, stay hydrated, and avoid sunburn or harsh chemical exfoliants on the tattoo site."],
        ["edu_2", "cat_dressing", "روش‌های مختلف پانسمان بعد از تاتو", "Different Tattoo Dressing Methods",
            "نوع پانسمان برای هر مشتری و هر تاتو توسط تاتوآرتیست مشخص می‌شود.", "Your tattoo artist chooses the best dressing for your specific session.",
            "پانسمان می‌تواند به شکل پانسمان استریل معمولی، فیلم شفاف محافظ (Second Skin) یا روش اختصاصی تاتوآرتیست باشد. یک نسخهٔ یکسان برای همه وجود ندارد؛ همیشه طبق یادداشت اختصاصی جلسهٔ خودتان در داشبورد عمل کنید.",
            "Dressings vary between standard sterile wraps, breathable adhesive film (second skin), or custom artist guidance. There is no one-size-fits-all wrap—always follow your session's specific artist notes."],
        ["edu_3", "cat_washing", "اصول شست‌وشوی ایمن تاتوی تازه", "Safe Washing for a Fresh Tattoo",
            "شستن دست‌ها قبل از لمس تاتو مهم‌ترین قدم پیشگیری از عفونت است.", "Washing your hands before touching the tattoo is the #1 step against infection.",
            "همیشه اول دست‌ها را کامل بشویید. سپس با آب ولرم و مقدار کمی شویندهٔ ملایم بدون عطر و بدون لیف، به‌آرامی محل تاتو را بشویید و با دستمال کاغذی یک‌بارمصرف تمیز خشک کنید.",
            "Always wash your hands first. Cleanse gently with lukewarm water and mild fragrance-free soap (no washcloths), then pat dry with a clean disposable paper towel."],
        ["edu_4", "cat_itching", "خارش و پوسته‌ریزی: چه چیزی طبیعی است؟", "Itching & Peeling: What Is Normal?",
            "پوسته‌ریزی بین روزهای ۴ تا ۱۴ طبیعی است؛ هرگز نکنید!", "Flaking between days 4–14 is normal—never pick or scratch!",
            "در هفتهٔ اول و دوم، لایهٔ سطحی پوست می‌ریزد و خارش ایجاد می‌شود. خاراندن یا کندن پوسته‌ها می‌تواند رنگ را خارج کند و جای زخم بگذارد. استفاده از لایهٔ بسیار نازک مرطوب‌کنندهٔ بدون عطر به آرام شدن خارش کمک می‌کند.",
            "During weeks 1–2, surface flaking and itching are normal. Scratching or picking can remove ink and cause scarring. A very thin layer of fragrance-free lotion helps soothe dryness."],
        ["edu_5", "cat_sun", "محافظت از تاتو در برابر آفتاب و UV", "Protecting Your Tattoo from Sun & UV",
            "اشعهٔ UV دشمن اصلی ماندگاری رنگ تاتو است.", "UV rays are the main cause of tattoo fading over time.",
            "تا زمان بسته شدن کامل پوست از ضدآفتاب روی زخم باز استفاده نکنید و محل تاتو را با لباس نخی گشاد بپوشانید. پس از ترمیم کامل، استفاده از ضدآفتاب SPF 30 به بالا رنگ تاتو را سال‌ها زنده نگه می‌دارد.",
            "Avoid sunscreen on open healing skin—shade it with loose cotton instead. Once fully healed, broad-spectrum SPF 30+ keeps ink vibrant for years."],
        ["edu_6", "cat_warnings", "علائم هشدار: چه زمانی باید به پزشک مراجعه کرد؟", "Warning Signs: When to See a Doctor",
            "شناخت تفاوت ترمیم طبیعی با علائم عفونت.", "Knowing the difference between normal healing and infection signs.",
            MEDICAL_WARNING_FA + " از مصرف خودسرانهٔ آنتی‌بیوتیک یا پمادهای دارویی بدون تجویز پزشک خودداری کنید.",
            MEDICAL_WARNING_EN + " Avoid self-medicating with antibiotics or prescription creams without medical advice."],
    ];
    for (let i = 0; i < eduArticles.length; i++) {
        const [id, catId, tFa, tEn, sFa, sEn, bFa, bEn] = eduArticles[i];
        await db.query(`INSERT INTO educational_contents (id, studio_id, category_id, title_fa, title_en, summary_fa, summary_en, body_fa, body_en, status, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'published',$10)`, [id, DEFAULT_STUDIO_ID, catId, tFa, tEn, sFa, sEn, bFa, bEn, i + 1]);
    }
    // Seed Research Sources + Pending Suggestions (Admin must review before publishing!)
    await db.query(`INSERT INTO research_sources (id, studio_id, name, url, source_type, credibility_score)
     VALUES
       ('src_aad', $1, 'American Academy of Dermatology (AAD)', 'https://www.aad.org/public/everyday-care/skin-care-basics/tattoos/caring-for-tattooed-skin', 'dermatology_guide', 98),
       ('src_nhs', $1, 'NHS — Tattoo Safety & Aftercare', 'https://www.nhs.uk/conditions/body-piercing-and-tattoos/', 'health_org', 97),
       ('src_cdc', $1, 'CDC — Hand Hygiene & Skin Infection Prevention', 'https://www.cdc.gov/clean-hands/', 'health_org', 98)`, [DEFAULT_STUDIO_ID]);
    await db.query(`INSERT INTO research_suggestions (
      id, studio_id, source_id, title_fa, title_en, suggested_text_fa, suggested_text_en,
      source_name, source_url, rationale_fa, credibility_level, cautions_fa,
      category_code, target_stage, target_day_offset, target_domain, status
    ) VALUES
      (
        'res_sug_1', $1, 'src_aad',
        'استفاده از مرطوب‌کنندهٔ بر پایهٔ آب و بدون عطر در دورهٔ پوسته‌ریزی',
        'Water-based fragrance-free moisturizer during peeling',
        'انجمن متخصصین پوست آمریکا (AAD) توصیه می‌کند پس از روزهای اولیه، برای کاهش خشکی و خارش از مرطوب‌کنندهٔ ملایم و بدون عطر به مقدار کم استفاده شود تا پوست بدون بسته‌شدن منافذ ترمیم شود.',
        'The AAD recommends applying a gentle, fragrance-free moisturizer sparingly during peeling to soothe dryness without clogging pores.',
        'American Academy of Dermatology (AAD)',
        'https://www.aad.org/public/everyday-care/skin-care-basics/tattoos/caring-for-tattooed-skin',
        'منبع تخصصی معتبر درماتولوژی با تمرکز بر کاهش تحریک پوستی',
        'high',
        'در صورت حساسیت پوستی یا بروز جوش و التهاب، مصرف قطع و با پزشک مشورت شود.',
        'moisturizing', 'long_term', 6, 'skin_care', 'pending'
      ),
      (
        'res_sug_2', $1, 'src_nhs',
        'پرهیز از شنا و غوطه‌وری در آب تا تکمیل ترمیم سطحی',
        'Avoid swimming and soaking until surface healing completes',
        'طبق راهنمای بهداشتی NHS، قرار دادن تاتوی تازه در استخر، جکوزی یا وان آب خطر ورود باکتری به پوست در حال ترمیم را افزایش می‌دهد. دوش کوتاه با آب ولرم ایمن‌تر است.',
        'Per NHS guidance, submerging a healing tattoo in pools, hot tubs, or baths raises infection risk. Short lukewarm showers are safer.',
        'NHS — Tattoo Safety & Aftercare',
        'https://www.nhs.uk/conditions/body-piercing-and-tattoos/',
        'راهنمای رسمی سلامت عمومی برای پیشگیری از عفونت',
        'high',
        'مدت دقیق به اندازه و محل تاتو بستگی دارد و باید توسط تاتوآرتیست تنظیم شود.',
        'washing', 'long_term', 7, 'tip', 'pending'
      )`, [DEFAULT_STUDIO_ID]);
    // Seed Rewards / Badges
    const rewards = [
        ["rew_first", "first_step", "اولین قدم مراقبت", "First Care Step", "تکمیل اولین وظیفهٔ مراقبتی", "Completed your very first care task", "sparkles", 20, "completions", 1],
        ["rew_10", "steady_10", "همراه منظم", "Steady Care", "تکمیل ۱۰ وظیفهٔ مراقبتی", "Completed 10 care tasks", "award", 50, "completions", 10],
        ["rew_30", "prep_master", "آمادهٔ تاتو", "Prep Master", "تکمیل ۳۰ وظیفه در مسیر مراقبت", "Completed 30 care tasks", "shield", 100, "completions", 30],
        ["rew_nutrition", "nutrition_pro", "قهرمان تغذیه و آب‌رسانی", "Hydration & Nutrition Pro", "تکمیل ۱۵ وظیفهٔ تغذیه و آب‌رسانی", "Completed 15 nutrition & hydration tasks", "droplets", 60, "nutrition_completions", 15],
    ];
    for (const [id, code, tFa, tEn, dFa, dEn, icon, bonus, rule, thresh] of rewards) {
        await db.query(`INSERT INTO rewards (id, studio_id, code, title_fa, title_en, description_fa, description_en, icon, bonus_points, rule_type, rule_threshold)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING`, [id, DEFAULT_STUDIO_ID, code, tFa, tEn, dFa, dEn, icon, bonus, rule, thresh]);
    }
    // Default AppSettings
    await db.query(`INSERT INTO app_settings (id, studio_id, setting_key, setting_value_json)
     VALUES
       ('set_1', $1, 'aftercare_policy', '{"default_aftercare_days": 30, "long_term_after_hours": 96, "allow_guest_recovery_code": true}'::jsonb),
       ('set_2', $1, 'notification_defaults', '{"default_hour": 10, "night_before_hour": 20, "quiet_hours_start": 22, "quiet_hours_end": 8}'::jsonb)`, [DEFAULT_STUDIO_ID]);
}
