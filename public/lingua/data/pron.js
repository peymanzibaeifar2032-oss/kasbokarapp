/* LINGUA AI — pronunciation lab data (phase 3). Difficult sounds for Persian speakers. */
window.LINGUA_PRON = {
  sounds: [
    {
      id: "th-voiceless", group: "th", titleFa: "صدای TH بی‌صدا", ipa: "/θ/", symbol: "θ",
      examples: ["think", "three", "thank", "Thursday", "bath"],
      guideFa: [
        "نوک زبان را کمی بیرون بیاور و بین دندان‌های بالا و پایین بگذار. نوک زبان باید به دندان‌های بالا بخورد یا کمی از بین آن‌ها دیده شود.",
        "هوا را آرام از بین زبان و دندان‌ها بیرون بده. صدا شبیه فوت کردن ملایم است.",
        "تارهای صوتی نمی‌لرزند؛ اگر دست را روی گلو بگذاری، لرزشی حس نمی‌کنی.",
        "اشتباه رایج: فارسی‌زبانان معمولاً آن را «ت» یا «س» تلفظ می‌کنند (think ← تینک/سینک). در این حالت زبان پشت دندان‌هاست، نه بین آن‌ها."
      ],
      diagram: "th",
      pairs: [
        { a: "think", b: "sink", aFa: "فکر کردن", bFa: "سینک ظرفشویی", aIpa: "/θɪŋk/", bIpa: "/sɪŋk/" },
        { a: "three", b: "tree", aFa: "سه", bFa: "درخت", aIpa: "/θriː/", bIpa: "/triː/" },
        { a: "thin", b: "tin", aFa: "نازک، لاغر", bFa: "قوطی حلبی", aIpa: "/θɪn/", bIpa: "/tɪn/" },
        { a: "mouth", b: "mouse", aFa: "دهان", bFa: "موش", aIpa: "/maʊθ/", bIpa: "/maʊs/" },
        { a: "thank", b: "tank", aFa: "تشکر کردن", bFa: "مخزن، تانک", aIpa: "/θæŋk/", bIpa: "/tæŋk/" }
      ],
      sentences: [
        { en: "Thank you for three things.", fa: "برای سه چیز ممنونم." },
        { en: "I think Thursday is a good day.", fa: "فکر می‌کنم پنجشنبه روز خوبی است." }
      ]
    },
    {
      id: "th-voiced", group: "th", titleFa: "صدای TH صدادار", ipa: "/ð/", symbol: "ð",
      examples: ["this", "that", "mother", "brother", "the"],
      guideFa: [
        "جای زبان مثل TH بی‌صداست: نوک زبان بین دندان‌ها.",
        "تفاوت این است که اینجا تارهای صوتی می‌لرزند. دست را روی گلو بگذار؛ باید لرزش حس کنی.",
        "اشتباه رایج: گفتن «د» یا «ز» به جای آن (this ← دیس/زیس)."
      ],
      diagram: "th",
      pairs: [
        { a: "they", b: "day", aFa: "آن‌ها", bFa: "روز", aIpa: "/ðeɪ/", bIpa: "/deɪ/" },
        { a: "then", b: "den", aFa: "سپس", bFa: "لانه", aIpa: "/ðen/", bIpa: "/den/" },
        { a: "breathe", b: "breed", aFa: "نفس کشیدن", bFa: "نژاد، پرورش دادن", aIpa: "/briːð/", bIpa: "/briːd/" },
        { a: "those", b: "doze", aFa: "آن‌ها (دور)", bFa: "چرت زدن", aIpa: "/ðəʊz/", bIpa: "/dəʊz/" }
      ],
      sentences: [
        { en: "This is my mother and that is my brother.", fa: "این مادر من است و آن برادر من است." },
        { en: "They live there with their father.", fa: "آن‌ها آنجا با پدرشان زندگی می‌کنند." }
      ]
    },
    {
      id: "w-v", group: "wv", titleFa: "W در برابر V", ipa: "/w/ – /v/", symbol: "w/v",
      examples: ["wine", "vine", "west", "vest", "very", "water"],
      guideFa: [
        "برای /w/ لب‌ها را گرد و جلو بیاور، مثل وقتی می‌خواهی «او» بگویی، و بعد لب‌ها را باز کن. دندان‌ها به لب نمی‌خورند.",
        "برای /v/ دندان‌های بالا را روی لب پایین بگذار و هوا را با لرزش از بین آن‌ها بیرون بده. در فارسی «و» گاهی همین‌طور گفته می‌شود (مثل «میوه»).",
        "اشتباه رایج: فارسی‌زبانان W انگلیسی را مثل «و» فارسی با دندان و لب می‌گویند. برای W لب‌ها باید گرد شوند و دندان‌ها آزاد باشند."
      ],
      diagram: "wv",
      pairs: [
        { a: "west", b: "vest", aFa: "غرب", bFa: "جلیقه", aIpa: "/west/", bIpa: "/vest/" },
        { a: "wine", b: "vine", aFa: "شراب", bFa: "تاک", aIpa: "/waɪn/", bIpa: "/vaɪn/" },
        { a: "wet", b: "vet", aFa: "خیس", bFa: "دامپزشک", aIpa: "/wet/", bIpa: "/vet/" },
        { a: "worse", b: "verse", aFa: "بدتر", bFa: "بیت شعر", aIpa: "/wɜːs/", bIpa: "/vɜːs/" },
        { a: "whale", b: "veil", aFa: "نهنگ", bFa: "تور صورت", aIpa: "/weɪl/", bIpa: "/veɪl/" }
      ],
      sentences: [
        { en: "We went west in the winter.", fa: "در زمستان به سمت غرب رفتیم." },
        { en: "Victor is very well.", fa: "ویکتور خیلی خوب است." }
      ]
    },
    {
      id: "r-l", group: "rl", titleFa: "R در برابر L", ipa: "/r/ – /l/", symbol: "r/l",
      examples: ["right", "light", "red", "led", "rice", "lice"],
      guideFa: [
        "برای /l/ نوک زبان را پشت دندان‌های بالای جلو، روی برجستگی لثه بگذار و نگه دار. هوا از کناره‌های زبان بیرون می‌رود.",
        "برای /r/ انگلیسی نوک زبان به هیچ جا نمی‌چسبد. زبان کمی عقب می‌رود و کناره‌هایش به دندان‌های آسیا نزدیک می‌شود. لب‌ها کمی گرد می‌شوند.",
        "اشتباه رایج: «ر» فارسی با لرزش نوک زبان گفته می‌شود، ولی R انگلیسی نمی‌لرزد. همچنین R و L گاهی با هم اشتباه می‌شوند."
      ],
      diagram: "rl",
      pairs: [
        { a: "right", b: "light", aFa: "راست، درست", bFa: "نور، سبک", aIpa: "/raɪt/", bIpa: "/laɪt/" },
        { a: "red", b: "led", aFa: "قرمز", bFa: "هدایت کرد", aIpa: "/red/", bIpa: "/led/" },
        { a: "road", b: "load", aFa: "جاده", bFa: "بار", aIpa: "/rəʊd/", bIpa: "/ləʊd/" },
        { a: "correct", b: "collect", aFa: "درست", bFa: "جمع کردن", aIpa: "/kəˈrekt/", bIpa: "/kəˈlekt/" },
        { a: "fry", b: "fly", aFa: "سرخ کردن", bFa: "پرواز کردن", aIpa: "/fraɪ/", bIpa: "/flaɪ/" }
      ],
      sentences: [
        { en: "The red light is on the right.", fa: "چراغ قرمز سمت راست است." },
        { en: "Laura really likes long roads.", fa: "لورا واقعاً جاده‌های طولانی را دوست دارد." }
      ]
    },
    {
      id: "i-short-long", group: "vowel", titleFa: "مصوت کوتاه /ɪ/ در برابر بلند /iː/", ipa: "/ɪ/ – /iː/", symbol: "ɪ/iː",
      examples: ["ship", "sheep", "sit", "seat", "live", "leave"],
      guideFa: [
        "/iː/ (مثل sheep): لب‌ها مثل لبخند کشیده می‌شوند، زبان بالا و جلوست و صدا کشیده است: «ای».",
        "/ɪ/ (مثل ship): لب‌ها آرام‌ترند، زبان کمی پایین‌تر و عقب‌تر است و صدا کوتاه و شل است؛ چیزی بین «اِ» و «ای».",
        "اشتباه رایج: هر دو را «ای» گفتن. پس ship و sheep یکی شنیده می‌شوند. به کوتاهی و شل بودن /ɪ/ دقت کن."
      ],
      diagram: "i",
      pairs: [
        { a: "ship", b: "sheep", aFa: "کشتی", bFa: "گوسفند", aIpa: "/ʃɪp/", bIpa: "/ʃiːp/" },
        { a: "sit", b: "seat", aFa: "نشستن", bFa: "صندلی", aIpa: "/sɪt/", bIpa: "/siːt/" },
        { a: "live", b: "leave", aFa: "زندگی کردن", bFa: "ترک کردن", aIpa: "/lɪv/", bIpa: "/liːv/" },
        { a: "fill", b: "feel", aFa: "پر کردن", bFa: "احساس کردن", aIpa: "/fɪl/", bIpa: "/fiːl/" },
        { a: "bit", b: "beat", aFa: "کمی، تکه", bFa: "ضربه زدن", aIpa: "/bɪt/", bIpa: "/biːt/" }
      ],
      sentences: [
        { en: "Please sit on this seat.", fa: "لطفاً روی این صندلی بنشین." },
        { en: "The sheep is on the ship.", fa: "گوسفند روی کشتی است." }
      ]
    },
    {
      id: "ae-e", group: "vowel", titleFa: "مصوت /æ/ در برابر /e/", ipa: "/æ/ – /e/", symbol: "æ/e",
      examples: ["bad", "bed", "man", "men", "sat", "set"],
      guideFa: [
        "/æ/ (مثل bad): دهان را بیشتر باز کن، فک پایین می‌آید و زبان پایین و جلوست. صدا بین «اَ» و «اِ» است.",
        "/e/ (مثل bed): دهان کمتر باز است و زبان کمی بالاتر. شبیه «اِ» فارسی.",
        "اشتباه رایج: bad و bed هر دو «بِد» گفته می‌شوند. برای /æ/ دهان را بازتر کن."
      ],
      diagram: "ae",
      pairs: [
        { a: "bad", b: "bed", aFa: "بد", bFa: "تخت", aIpa: "/bæd/", bIpa: "/bed/" },
        { a: "man", b: "men", aFa: "مرد", bFa: "مردها", aIpa: "/mæn/", bIpa: "/men/" },
        { a: "sat", b: "set", aFa: "نشست", bFa: "گذاشتن، مجموعه", aIpa: "/sæt/", bIpa: "/set/" },
        { a: "pan", b: "pen", aFa: "ماهیتابه", bFa: "خودکار", aIpa: "/pæn/", bIpa: "/pen/" },
        { a: "had", b: "head", aFa: "داشت", bFa: "سر", aIpa: "/hæd/", bIpa: "/hed/" }
      ],
      sentences: [
        { en: "The man sat on the bed.", fa: "مرد روی تخت نشست." },
        { en: "Ten men had a bad pen.", fa: "ده مرد یک خودکار بد داشتند." }
      ]
    },
    {
      id: "u-short-long", group: "vowel", titleFa: "مصوت کوتاه /ʊ/ در برابر بلند /uː/", ipa: "/ʊ/ – /uː/", symbol: "ʊ/uː",
      examples: ["full", "fool", "pull", "pool", "look", "Luke"],
      guideFa: [
        "/uː/ (مثل fool): لب‌ها کاملاً گرد و جلو می‌آیند، زبان عقب و بالاست و صدا کشیده است: «او».",
        "/ʊ/ (مثل full): لب‌ها کمی گرد می‌شوند ولی شل‌ترند و صدا کوتاه است.",
        "اشتباه رایج: هر دو را «او» کشیده گفتن. full و fool را از هم جدا کن."
      ],
      diagram: "u",
      pairs: [
        { a: "full", b: "fool", aFa: "پر", bFa: "احمق", aIpa: "/fʊl/", bIpa: "/fuːl/" },
        { a: "pull", b: "pool", aFa: "کشیدن", bFa: "استخر", aIpa: "/pʊl/", bIpa: "/puːl/" },
        { a: "look", b: "Luke", aFa: "نگاه کردن", bFa: "لوک (اسم)", aIpa: "/lʊk/", bIpa: "/luːk/" }
      ],
      sentences: [
        { en: "Look at the pool. It is full.", fa: "به استخر نگاه کن. پر است." },
        { en: "Pull the door, Luke.", fa: "لوک، در را بکش." }
      ]
    }
  ]
};
