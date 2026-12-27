/* LINGUA AI 3.1.0 — real-life conversation missions.
   goals: [fa, en, offline keywords]; steps: [tutorEn, tutorFa, goal index or -1, [simple hint, natural hint], [fa, fa]] */
window.LINGUA_MISSIONS = [
 {
  "id": "immigration",
  "icon": "🛂",
  "kind": "adult",
  "level": "A1",
  "fa": "فرودگاه و مأمور مهاجرت",
  "en": "Airport & immigration",
  "sceneFa": "تازه از هواپیما پیاده شده‌ای و مأمور مهاجرت پاسپورتت را می‌بیند. آرام و کوتاه جواب بده.",
  "role": "an immigration officer at the airport (polite, asks short clear questions)",
  "goals": [
   [
    "دلیل سفرت را بگو",
    "Say why you came",
    [
     "visit",
     "work",
     "job",
     "holiday",
     "travel",
     "live",
     "move",
     "family",
     "study",
     "immigra"
    ]
   ],
   [
    "بگو چه مدت می‌مانی",
    "Say how long you will stay",
    [
     "week",
     "month",
     "year",
     "day",
     "permanent",
     "forever"
    ]
   ],
   [
    "نشانی یا محل اقامتت را بگو",
    "Say where you will stay",
    [
     "hotel",
     "house",
     "home",
     "friend",
     "address",
     "street",
     "apartment",
     "stay at",
     "with my"
    ]
   ]
  ],
  "steps": [
   [
    "Good morning. Passport, please. Why are you here?",
    "صبح بخیر. لطفاً پاسپورت. برای چه آمده‌اید؟",
    0,
    [
     "I am here to work.",
     "I came here to work and live with my family."
    ],
    [
     "برای کار آمده‌ام.",
     "آمده‌ام اینجا کار کنم و با خانواده‌ام زندگی کنم."
    ]
   ],
   [
    "I see. How long will you stay?",
    "متوجه شدم. چه مدت می‌مانید؟",
    1,
    [
     "I will stay for one year.",
     "I plan to stay for at least a year."
    ],
    [
     "یک سال می‌مانم.",
     "قصد دارم حداقل یک سال بمانم."
    ]
   ],
   [
    "Where will you stay?",
    "کجا اقامت می‌کنید؟",
    2,
    [
     "I will stay at a hotel.",
     "I will stay with a friend in Houston."
    ],
    [
     "در هتل می‌مانم.",
     "پیش دوستی در هیوستون می‌مانم."
    ]
   ],
   [
    "Thank you. Everything is fine. Welcome!",
    "ممنون. همه‌چیز درست است. خوش آمدید!",
    -1,
    [
     "Thank you very much.",
     "Thank you. Have a nice day."
    ],
    [
     "خیلی ممنون.",
     "ممنون. روز خوبی داشته باشید."
    ]
   ]
  ]
 },
 {
  "id": "hotel",
  "icon": "🏨",
  "kind": "both",
  "level": "A1",
  "fa": "پذیرش هتل",
  "en": "Hotel check-in",
  "sceneFa": "به هتل رسیده‌ای و می‌خواهی اتاقت را بگیری.",
  "role": "a friendly hotel receptionist",
  "goals": [
   [
    "بگو رزرو داری",
    "Say you have a reservation",
    [
     "reservation",
     "booked",
     "booking",
     "reserved"
    ]
   ],
   [
    "ساعت صبحانه را بپرس",
    "Ask about breakfast",
    [
     "breakfast"
    ]
   ],
   [
    "رمز وای‌فای را بپرس",
    "Ask for the Wi-Fi password",
    [
     "wifi",
     "wi fi",
     "password",
     "internet"
    ]
   ]
  ],
  "steps": [
   [
    "Good evening! How can I help you?",
    "عصر بخیر! چطور می‌توانم کمکتان کنم؟",
    0,
    [
     "I have a reservation.",
     "Hello, I have a reservation under the name Peyman."
    ],
    [
     "رزرو دارم.",
     "سلام، به اسم پیمان رزرو دارم."
    ]
   ],
   [
    "Great. Here is your key. Do you have any questions?",
    "عالی. این کلید شماست. سؤالی دارید؟",
    1,
    [
     "What time is breakfast?",
     "Could you tell me what time breakfast starts?"
    ],
    [
     "صبحانه چه ساعتی است؟",
     "می‌شود بگویید صبحانه چه ساعتی شروع می‌شود؟"
    ]
   ],
   [
    "Breakfast is from seven to ten. Anything else?",
    "صبحانه از هفت تا ده است. چیز دیگری؟",
    2,
    [
     "What is the Wi-Fi password?",
     "Could I have the Wi-Fi password, please?"
    ],
    [
     "رمز وای‌فای چیست؟",
     "می‌شود لطفاً رمز وای‌فای را بدهید؟"
    ]
   ],
   [
    "It is on your card. Enjoy your stay!",
    "روی کارتتان نوشته شده. اقامت خوشی داشته باشید!",
    -1,
    [
     "Thank you!",
     "Thank you for your help."
    ],
    [
     "ممنون!",
     "ممنون از کمکتان."
    ]
   ]
  ]
 },
 {
  "id": "doctor",
  "icon": "🩺",
  "kind": "adult",
  "level": "A2",
  "fa": "مطب دکتر",
  "en": "At the doctor",
  "sceneFa": "حالت خوب نیست و باید مشکل را برای دکتر توضیح بدهی.",
  "role": "a calm family doctor (role-play only, never give real medical advice)",
  "goals": [
   [
    "بگو کجایت درد می‌کند",
    "Say what hurts",
    [
     "hurt",
     "pain",
     "ache",
     "headache",
     "sore",
     "sick",
     "fever",
     "cough"
    ]
   ],
   [
    "بگو از کِی شروع شده",
    "Say when it started",
    [
     "since",
     "ago",
     "days",
     "yesterday",
     "week",
     "morning",
     "night",
     "for"
    ]
   ],
   [
    "بپرس دارو را چطور بخوری",
    "Ask how to take the medicine",
    [
     "how often",
     "how many",
     "medicine",
     "take it",
     "tablet",
     "pill",
     "times a day"
    ]
   ]
  ],
  "steps": [
   [
    "Hello. What is the problem today?",
    "سلام. امروز مشکل چیست؟",
    0,
    [
     "I have a headache.",
     "I have a bad headache and my throat hurts."
    ],
    [
     "سردرد دارم.",
     "سردرد شدیدی دارم و گلویم درد می‌کند."
    ]
   ],
   [
    "I'm sorry to hear that. When did it start?",
    "متأسفم. از کِی شروع شد؟",
    1,
    [
     "It started two days ago.",
     "I have had it for two days."
    ],
    [
     "دو روز پیش شروع شد.",
     "دو روز است که این‌طورم."
    ]
   ],
   [
    "OK. I will give you some medicine.",
    "باشه. به شما دارو می‌دهم.",
    2,
    [
     "How often should I take the medicine?",
     "How many times a day should I take it?"
    ],
    [
     "هر چند وقت دارو را بخورم؟",
     "روزی چند بار باید بخورمش؟"
    ]
   ],
   [
    "Twice a day after food. Get some rest!",
    "روزی دو بار بعد از غذا. استراحت کنید!",
    -1,
    [
     "Thank you, doctor.",
     "Thank you, doctor. I will rest."
    ],
    [
     "ممنون دکتر.",
     "ممنون دکتر. استراحت می‌کنم."
    ]
   ]
  ]
 },
 {
  "id": "job-interview",
  "icon": "💼",
  "kind": "adult",
  "level": "A2",
  "fa": "مصاحبهٔ کاری در استودیوی تتو",
  "en": "Job interview at a tattoo studio",
  "sceneFa": "برای کار به‌عنوان تتوآرتیست مقیم با مدیر استودیو مصاحبه می‌کنی.",
  "role": "the manager of a tattoo studio interviewing a resident tattoo artist",
  "goals": [
   [
    "بگو چند سال تجربه داری",
    "Say your experience",
    [
     "years",
     "experience",
     "since",
     "worked"
    ]
   ],
   [
    "بگو چه سبکی کار می‌کنی",
    "Say your tattoo style",
    [
     "style",
     "realism",
     "portrait",
     "black",
     "color",
     "colour",
     "line",
     "traditional",
     "japanese",
     "realistic"
    ]
   ],
   [
    "دربارهٔ کار یا ویزا یک سؤال بپرس",
    "Ask about the job or visa",
    [
     "visa",
     "sponsor",
     "salary",
     "hours",
     "schedule",
     "start",
     "contract",
     "percent",
     "commission"
    ]
   ]
  ],
  "steps": [
   [
    "Nice to meet you. Tell me about your experience.",
    "از آشنایی با شما خوشحالم. از تجربه‌تان بگویید.",
    0,
    [
     "I have ten years of experience.",
     "I have worked as a tattoo artist for more than ten years."
    ],
    [
     "ده سال تجربه دارم.",
     "بیش از ده سال است که تتوآرتیست هستم."
    ]
   ],
   [
    "Great. What is your style?",
    "عالی. سبک شما چیست؟",
    1,
    [
     "My style is realism.",
     "I specialize in realistic black and grey portraits."
    ],
    [
     "سبک من رئالیسم است.",
     "تخصصم پرترهٔ رئالیستی سیاه و خاکستری است."
    ]
   ],
   [
    "Very nice. Do you have any questions for me?",
    "خیلی خوب. سؤالی از من دارید؟",
    2,
    [
     "Can you help me with a visa?",
     "Do you offer visa sponsorship for artists?"
    ],
    [
     "می‌توانید برای ویزا کمکم کنید؟",
     "برای هنرمندان حمایت ویزایی دارید؟"
    ]
   ],
   [
    "We can talk about that. Can you show me your portfolio?",
    "می‌توانیم درباره‌اش صحبت کنیم. نمونه‌کارتان را نشان می‌دهید؟",
    -1,
    [
     "Yes, here is my portfolio.",
     "Of course. These are some of my recent tattoos."
    ],
    [
     "بله، این نمونه‌کار من است.",
     "حتماً. این‌ها چندتا از تتوهای اخیرم است."
    ]
   ]
  ]
 },
 {
  "id": "tattoo-client",
  "icon": "🖋️",
  "kind": "adult",
  "level": "A2",
  "fa": "مشاوره با مشتری تتو",
  "en": "Tattoo client consultation",
  "sceneFa": "مشتری وارد استودیوی تو شده و یک طرح می‌خواهد. این بار تو سؤال می‌پرسی!",
  "role": "a client who wants a small tattoo and is a little nervous (the learner is the tattoo artist)",
  "goals": [
   [
    "بپرس چه طرحی می‌خواهد",
    "Ask what design they want",
    [
     "what design",
     "design",
     "what kind",
     "what would you like",
     "idea",
     "what do you want"
    ]
   ],
   [
    "بپرس کجای بدن و چه اندازه",
    "Ask where and what size",
    [
     "where",
     "size",
     "big",
     "large",
     "small",
     "arm",
     "how big"
    ]
   ],
   [
    "قیمت یا مدت کار را بگو",
    "Say the price or time",
    [
     "dollar",
     "price",
     "cost",
     "hour",
     "takes",
     "hundred"
    ]
   ]
  ],
  "steps": [
   [
    "Hi! I want a tattoo, but it is my first one.",
    "سلام! یک تتو می‌خواهم، ولی اولین بارم است.",
    0,
    [
     "What design do you want?",
     "Welcome! What kind of design do you have in mind?"
    ],
    [
     "چه طرحی می‌خواهید؟",
     "خوش آمدید! چه جور طرحی در ذهن دارید؟"
    ]
   ],
   [
    "I like a small lion.",
    "یک شیر کوچک دوست دارم.",
    1,
    [
     "Where do you want it?",
     "Where would you like it, and how big should it be?"
    ],
    [
     "کجا می‌خواهیدش؟",
     "کجا دوست دارید باشد و چه اندازه‌ای؟"
    ]
   ],
   [
    "On my arm, about ten centimeters. How much is it?",
    "روی بازویم، حدود ده سانتی‌متر. قیمتش چقدر است؟",
    2,
    [
     "It costs two hundred dollars.",
     "It takes about two hours and costs two hundred dollars."
    ],
    [
     "دویست دلار می‌شود.",
     "حدود دو ساعت طول می‌کشد و دویست دلار می‌شود."
    ]
   ],
   [
    "Great! Does it hurt?",
    "عالی! درد دارد؟",
    -1,
    [
     "It hurts a little.",
     "It hurts a little, but we can take breaks."
    ],
    [
     "کمی درد دارد.",
     "کمی درد دارد، ولی می‌توانیم وسطش استراحت کنیم."
    ]
   ]
  ]
 },
 {
  "id": "tattoo-aftercare",
  "icon": "🧴",
  "kind": "adult",
  "level": "A2",
  "fa": "توضیح مراقبت بعد از تتو",
  "en": "Explaining tattoo aftercare",
  "sceneFa": "کار تتو تمام شده و باید مراقبت بعد از آن را برای مشتری توضیح بدهی.",
  "role": "a client who has just got a new tattoo and asks how to look after it (the learner is the tattoo artist)",
  "goals": [
   [
    "بگو چطور تمیزش کند",
    "Say how to clean it",
    [
     "wash",
     "clean",
     "water",
     "soap"
    ]
   ],
   [
    "بگو از چه کاری دوری کند",
    "Say what to avoid",
    [
     "don't",
     "do not",
     "avoid",
     "no swimming",
     "sun",
     "scratch",
     "never"
    ]
   ],
   [
    "بگو اگر مشکلی بود چه کند",
    "Say what to do if there is a problem",
    [
     "call",
     "message",
     "come back",
     "contact",
     "doctor",
     "text me"
    ]
   ]
  ],
  "steps": [
   [
    "Wow, I love it! How do I clean it?",
    "وای، عاشقش شدم! چطور تمیزش کنم؟",
    0,
    [
     "Wash it with warm water.",
     "Wash it gently with warm water and mild soap."
    ],
    [
     "با آب گرم بشویش.",
     "آرام با آب گرم و صابون ملایم بشویش."
    ]
   ],
   [
    "OK. Can I swim this week?",
    "باشه. این هفته می‌توانم شنا کنم؟",
    1,
    [
     "No, don't swim this week.",
     "No, please avoid swimming and direct sun for a few weeks."
    ],
    [
     "نه، این هفته شنا نکن.",
     "نه، لطفاً چند هفته از شنا و آفتاب مستقیم دوری کن."
    ]
   ],
   [
    "And what if my skin gets very red?",
    "اگر پوستم خیلی قرمز شد چه؟",
    2,
    [
     "Call me, please.",
     "If it gets worse, call me or see a doctor."
    ],
    [
     "لطفاً به من زنگ بزن.",
     "اگر بدتر شد، به من زنگ بزن یا برو دکتر."
    ]
   ],
   [
    "Perfect. Thank you so much!",
    "عالی. خیلی ممنون!",
    -1,
    [
     "You're welcome!",
     "You're welcome. Enjoy your new tattoo!"
    ],
    [
     "خواهش می‌کنم!",
     "خواهش می‌کنم. مبارکت باشد!"
    ]
   ]
  ]
 },
 {
  "id": "apartment",
  "icon": "🏠",
  "kind": "adult",
  "level": "A2",
  "fa": "اجارهٔ خانه",
  "en": "Renting an apartment",
  "sceneFa": "برای خانوادهٔ سه‌نفره‌ات دنبال خانه هستی و با صاحب‌خانه حرف می‌زنی.",
  "role": "a landlord showing an apartment",
  "goals": [
   [
    "بگو چه خانه‌ای می‌خواهی",
    "Say what you need",
    [
     "bedroom",
     "apartment",
     "family",
     "three people",
     "need",
     "looking for"
    ]
   ],
   [
    "قیمت اجاره را بپرس",
    "Ask about the rent",
    [
     "how much",
     "rent",
     "price",
     "per month",
     "a month"
    ]
   ],
   [
    "زمان اسباب‌کشی را بپرس یا بگو",
    "Talk about the move-in date",
    [
     "when",
     "move",
     "available",
     "next week",
     "next month"
    ]
   ]
  ],
  "steps": [
   [
    "Hello! What kind of apartment do you need?",
    "سلام! چه جور آپارتمانی لازم دارید؟",
    0,
    [
     "I need two bedrooms.",
     "I'm looking for a two-bedroom apartment for my family."
    ],
    [
     "دو اتاق‌خواب لازم دارم.",
     "برای خانواده‌ام دنبال آپارتمان دوخوابه هستم."
    ]
   ],
   [
    "This one has two bedrooms and a big kitchen.",
    "این یکی دو اتاق‌خواب و آشپزخانهٔ بزرگ دارد.",
    1,
    [
     "How much is the rent?",
     "It looks nice. How much is the rent per month?"
    ],
    [
     "اجاره‌اش چقدر است؟",
     "قشنگ است. اجاره‌اش ماهی چقدر است؟"
    ]
   ],
   [
    "It is twelve hundred dollars a month.",
    "ماهی هزار و دویست دلار است.",
    2,
    [
     "When can we move in?",
     "When is it available? We would like to move in next month."
    ],
    [
     "کِی می‌توانیم اسباب‌کشی کنیم؟",
     "کِی خالی می‌شود؟ دوست داریم ماه بعد بیاییم."
    ]
   ],
   [
    "You can move in on the first of the month.",
    "اول ماه می‌توانید بیایید.",
    -1,
    [
     "That's great. Thank you.",
     "That works for us. Thank you."
    ],
    [
     "عالی است. ممنون.",
     "برای ما مناسب است. ممنون."
    ]
   ]
  ]
 },
 {
  "id": "friends",
  "icon": "🤝",
  "kind": "both",
  "level": "A1",
  "fa": "دوست پیدا کردن",
  "en": "Making friends",
  "sceneFa": "در یک مهمانی کوچک با کسی تازه آشنا می‌شوی.",
  "role": "a friendly person at a small party who wants to get to know the learner",
  "goals": [
   [
    "خودت را معرفی کن",
    "Introduce yourself",
    [
     "my name",
     "i'm",
     "i am",
     "from"
    ]
   ],
   [
    "از علاقه‌ات بگو",
    "Say what you like",
    [
     "like",
     "love",
     "enjoy",
     "hobby",
     "hobbies",
     "interested"
    ]
   ],
   [
    "یک سؤال از او بپرس",
    "Ask a question back",
    [
     "what do you",
     "do you",
     "where are you",
     "how about you",
     "and you",
     "what about you"
    ]
   ]
  ],
  "steps": [
   [
    "Hi! I'm Alex. What's your name?",
    "سلام! من الکس هستم. اسم شما چیست؟",
    0,
    [
     "My name is Peyman.",
     "Hi Alex, I'm Peyman. I'm from Iran."
    ],
    [
     "اسم من پیمان است.",
     "سلام الکس، من پیمانم. اهل ایرانم."
    ]
   ],
   [
    "Nice to meet you! What do you like to do?",
    "از آشنایی خوشحالم! چه کاری دوست داری؟",
    1,
    [
     "I like drawing.",
     "I love drawing and listening to music."
    ],
    [
     "نقاشی دوست دارم.",
     "عاشق نقاشی و موسیقی گوش دادنم."
    ]
   ],
   [
    "Cool! I like music too.",
    "چه خوب! من هم موسیقی دوست دارم.",
    2,
    [
     "What do you do?",
     "What kind of music do you like?"
    ],
    [
     "کارت چیست؟",
     "چه سبک موسیقی دوست داری؟"
    ]
   ],
   [
    "I'm a teacher. We should have coffee sometime!",
    "من معلمم. باید یک وقت با هم قهوه بخوریم!",
    -1,
    [
     "That sounds great!",
     "That sounds great! What's your number?"
    ],
    [
     "عالی می‌شود!",
     "عالی می‌شود! شماره‌ات چند است؟"
    ]
   ]
  ]
 },
 {
  "id": "school",
  "icon": "🎒",
  "kind": "teen",
  "level": "A2",
  "fa": "روز اول مدرسهٔ جدید",
  "en": "First day at a new school",
  "sceneFa": "روز اول مدرسهٔ جدید است و هم‌کلاسی‌ات سر صحبت را باز می‌کند.",
  "role": "a friendly 17-year-old classmate",
  "goals": [
   [
    "بگو اهل کجایی و کلاس چندمی",
    "Say where you are from and your grade",
    [
     "from",
     "grade",
     "iran",
     "moved",
     "year"
    ]
   ],
   [
    "دربارهٔ درس موردعلاقه‌ات بگو",
    "Say your favourite subject",
    [
     "favorite",
     "favourite",
     "like",
     "art",
     "design",
     "subject",
     "love"
    ]
   ],
   [
    "راه کلاس یا سالن غذاخوری را بپرس",
    "Ask for directions",
    [
     "where",
     "how do i get",
     "which room",
     "cafeteria",
     "find"
    ]
   ]
  ],
  "steps": [
   [
    "Hey! Are you new here?",
    "سلام! تازه اومدی اینجا؟",
    0,
    [
     "Yes, I'm from Iran.",
     "Yes, I just moved here from Iran. I'm in eleventh grade."
    ],
    [
     "آره، اهل ایرانم.",
     "آره، تازه از ایران اومدم. کلاس یازدهمم."
    ]
   ],
   [
    "Cool! What's your favorite subject?",
    "چه باحال! درس موردعلاقه‌ات چیه؟",
    1,
    [
     "My favorite subject is art.",
     "I'm really into graphic design, so art is my favorite."
    ],
    [
     "درس موردعلاقه‌ام هنره.",
     "خیلی به طراحی گرافیک علاقه دارم، برای همین هنر رو بیشتر دوست دارم."
    ]
   ],
   [
    "Nice! Our art teacher is great.",
    "عالی! معلم هنرمون فوق‌العاده‌ست.",
    2,
    [
     "Where is the art room?",
     "How do I get to the art room from here?"
    ],
    [
     "کلاس هنر کجاست؟",
     "از اینجا چطور برم کلاس هنر؟"
    ]
   ],
   [
    "Upstairs, on the left. Let's go together!",
    "طبقهٔ بالا، سمت چپ. بیا با هم بریم!",
    -1,
    [
     "Thanks a lot!",
     "Thanks! That's really kind of you."
    ],
    [
     "خیلی ممنون!",
     "ممنون! خیلی لطف داری."
    ]
   ]
  ]
 },
 {
  "id": "art-class",
  "icon": "🎨",
  "kind": "teen",
  "level": "B1",
  "fa": "نقد کار در کلاس هنر",
  "en": "Art class critique",
  "sceneFa": "کارت را در کلاس نشان می‌دهی و معلم دربارهٔ تصمیم‌های طراحی‌ات سؤال می‌پرسد.",
  "role": "an encouraging art and graphic-design teacher in a class critique",
  "goals": [
   [
    "ایدهٔ کارت را توضیح بده",
    "Explain your idea",
    [
     "idea",
     "inspired",
     "about",
     "shows",
     "want to show",
     "represent"
    ]
   ],
   [
    "یک انتخاب رنگ یا فونت را توجیه کن",
    "Justify a colour or font choice",
    [
     "because",
     "color",
     "colour",
     "font",
     "contrast",
     "so that"
    ]
   ],
   [
    "نظر یا پیشنهاد بخواه",
    "Ask for feedback",
    [
     "what do you think",
     "feedback",
     "suggest",
     "improve",
     "better",
     "advice"
    ]
   ]
  ],
  "steps": [
   [
    "This poster is interesting. What is the idea?",
    "این پوستر جالبه. ایده‌اش چیه؟",
    0,
    [
     "It is about nature.",
     "It was inspired by nature, and it shows how cities change."
    ],
    [
     "دربارهٔ طبیعته.",
     "از طبیعت الهام گرفته و نشون می‌ده شهرها چطور تغییر می‌کنن."
    ]
   ],
   [
    "I see. Why did you choose these colors?",
    "متوجه شدم. چرا این رنگ‌ها رو انتخاب کردی؟",
    1,
    [
     "Because they have good contrast.",
     "I chose them because the contrast makes the title easy to read."
    ],
    [
     "چون کنتراست خوبی دارن.",
     "انتخابشون کردم چون کنتراست باعث می‌شه عنوان راحت خونده بشه."
    ]
   ],
   [
    "Good reason. Is there anything you want to ask?",
    "دلیل خوبیه. چیزی می‌خوای بپرسی؟",
    2,
    [
     "What do you think about the font?",
     "Do you have any advice on how I could improve the layout?"
    ],
    [
     "نظرتون دربارهٔ فونت چیه؟",
     "پیشنهادی دارین که چیدمان رو چطور بهتر کنم؟"
    ]
   ],
   [
    "Try a bigger title and more empty space.",
    "عنوان بزرگ‌تر و فضای خالی بیشتر رو امتحان کن.",
    -1,
    [
     "Good idea. I will try it.",
     "That makes sense. I'll try that in the next version."
    ],
    [
     "فکر خوبیه. امتحانش می‌کنم.",
     "منطقیه. تو نسخهٔ بعدی امتحانش می‌کنم."
    ]
   ]
  ]
 },
 {
  "id": "coffee-shop",
  "icon": "☕",
  "kind": "both",
  "level": "A1",
  "fa": "کافی‌شاپ",
  "en": "Coffee shop",
  "sceneFa": "در صف کافی‌شاپی و نوبت سفارش توست.",
  "role": "a barista in a coffee shop",
  "goals": [
   [
    "یک نوشیدنی سفارش بده",
    "Order a drink",
    [
     "coffee",
     "latte",
     "tea",
     "cappuccino",
     "i'd like",
     "can i have",
     "could i",
     "hot chocolate"
    ]
   ],
   [
    "اندازه یا جزئیات را بگو",
    "Give size or details",
    [
     "small",
     "medium",
     "large",
     "milk",
     "sugar",
     "ice",
     "iced"
    ]
   ],
   [
    "قیمت را بپرس یا پرداخت کن",
    "Ask the price or pay",
    [
     "how much",
     "pay",
     "card",
     "cash",
     "here you are"
    ]
   ]
  ],
  "steps": [
   [
    "Hi there! What can I get you?",
    "سلام! چی براتون بیارم؟",
    0,
    [
     "Can I have a coffee, please?",
     "Hi! I'd like a latte, please."
    ],
    [
     "می‌شه لطفاً یک قهوه بدین؟",
     "سلام! یک لاته می‌خوام، لطفاً."
    ]
   ],
   [
    "Sure! What size?",
    "حتماً! چه اندازه‌ای؟",
    1,
    [
     "A small one, please.",
     "Medium, please, with oat milk."
    ],
    [
     "کوچیک، لطفاً.",
     "متوسط، لطفاً، با شیر جو دوسر."
    ]
   ],
   [
    "Anything else?",
    "چیز دیگه‌ای؟",
    2,
    [
     "No, thanks. How much is it?",
     "That's all, thanks. Can I pay by card?"
    ],
    [
     "نه، ممنون. چقدر می‌شه؟",
     "همین، ممنون. می‌تونم با کارت پرداخت کنم؟"
    ]
   ],
   [
    "That's four fifty. Here you go!",
    "چهار دلار و پنجاه سنت. بفرمایید!",
    -1,
    [
     "Thank you!",
     "Thanks! Have a good day."
    ],
    [
     "ممنون!",
     "ممنون! روز خوبی داشته باشین."
    ]
   ]
  ]
 },
 {
  "id": "travel",
  "icon": "🧭",
  "kind": "teen",
  "level": "A2",
  "fa": "گم شدن در سفر",
  "en": "Lost while travelling",
  "sceneFa": "در شهر جدیدی راه را گم کرده‌ای و از یک رهگذر کمک می‌خواهی.",
  "role": "a helpful local person on the street",
  "goals": [
   [
    "مؤدبانه کمک بخواه",
    "Ask politely for help",
    [
     "excuse me",
     "sorry",
     "could you",
     "can you help",
     "help me"
    ]
   ],
   [
    "بگو کجا می‌خواهی بروی",
    "Say where you want to go",
    [
     "station",
     "museum",
     "hotel",
     "to the",
     "get to",
     "looking for"
    ]
   ],
   [
    "دربارهٔ فاصله یا وسیله بپرس",
    "Ask about distance or transport",
    [
     "how far",
     "how long",
     "bus",
     "walk",
     "train",
     "metro",
     "taxi",
     "minutes"
    ]
   ]
  ],
  "steps": [
   [
    "Hello. You look lost. Are you OK?",
    "سلام. انگار راه رو گم کردی. خوبی؟",
    0,
    [
     "Excuse me, can you help me?",
     "Excuse me, could you help me, please? I'm lost."
    ],
    [
     "ببخشید، می‌شه کمکم کنید؟",
     "ببخشید، می‌شه لطفاً کمکم کنید؟ گم شدم."
    ]
   ],
   [
    "Of course! Where do you want to go?",
    "البته! کجا می‌خوای بری؟",
    1,
    [
     "I want to go to the museum.",
     "I'm looking for the art museum."
    ],
    [
     "می‌خوام برم موزه.",
     "دنبال موزهٔ هنر می‌گردم."
    ]
   ],
   [
    "OK. Go straight and turn right at the bank.",
    "خب. مستقیم برو و کنار بانک بپیچ راست.",
    2,
    [
     "How far is it?",
     "Can I walk there, or should I take a bus?"
    ],
    [
     "چقدر دوره؟",
     "می‌شه پیاده رفت یا باید اتوبوس سوار بشم؟"
    ]
   ],
   [
    "It's only five minutes on foot.",
    "پیاده فقط پنج دقیقه‌ست.",
    -1,
    [
     "Thank you so much!",
     "Thank you so much for your help!"
    ],
    [
     "خیلی ممنون!",
     "از کمکتون خیلی ممنونم!"
    ]
   ]
  ]
 },
 {
  "id": "debate",
  "icon": "🎬",
  "kind": "teen",
  "level": "B1",
  "fa": "بحث دربارهٔ فیلم و طراحی",
  "en": "Debating movies & design",
  "sceneFa": "با دوستت سر این بحث می‌کنید که فیلم انیمیشن بهتر است یا فیلم واقعی.",
  "role": "a friend who politely disagrees and defends live-action movies against animated ones",
  "goals": [
   [
    "نظرت را بگو",
    "Give your opinion",
    [
     "i think",
     "in my opinion",
     "i believe",
     "i prefer",
     "better"
    ]
   ],
   [
    "با دلیل دفاع کن",
    "Support it with a reason",
    [
     "because",
     "for example",
     "since",
     "reason",
     "so"
    ]
   ],
   [
    "مؤدبانه مخالفت کن",
    "Disagree politely",
    [
     "i see your point",
     "but",
     "i don't agree",
     "disagree",
     "maybe",
     "however",
     "i'm not sure"
    ]
   ]
  ],
  "steps": [
   [
    "I think live-action movies are better than animated ones. What about you?",
    "به نظرم فیلم‌های واقعی از انیمیشن بهترن. نظر تو چیه؟",
    0,
    [
     "I think animated movies are better.",
     "In my opinion, animated movies are more creative."
    ],
    [
     "به نظرم انیمیشن‌ها بهترن.",
     "به نظر من انیمیشن‌ها خلاقانه‌ترن."
    ]
   ],
   [
    "Really? Why?",
    "واقعاً؟ چرا؟",
    1,
    [
     "Because the art is beautiful.",
     "Because artists can design a whole world. For example, look at the colors."
    ],
    [
     "چون هنرش زیباست.",
     "چون هنرمندها می‌تونن یک دنیای کامل طراحی کنن. مثلاً رنگ‌ها رو ببین."
    ]
   ],
   [
    "But real actors show real feelings.",
    "ولی بازیگرهای واقعی احساس واقعی نشون می‌دن.",
    2,
    [
     "Maybe, but I don't agree.",
     "I see your point, but good animation can show feelings too."
    ],
    [
     "شاید، ولی موافق نیستم.",
     "حرفت رو می‌فهمم، ولی انیمیشن خوب هم می‌تونه احساس رو نشون بده."
    ]
   ],
   [
    "Fair enough. Which movie should I watch first?",
    "قبوله. اول کدوم فیلم رو ببینم؟",
    -1,
    [
     "You should watch Spirited Away.",
     "You should start with Spirited Away. The design is amazing."
    ],
    [
     "باید «شهر اشباح» رو ببینی.",
     "با «شهر اشباح» شروع کن. طراحیش فوق‌العاده‌ست."
    ]
   ]
  ]
 }
];
