/* LINGUA AI — offline tutor data (phase 3): personas, guided conversations, grammar rules. */
window.LINGUA_TUTOR = {
  personas: [
    { id: "sara", name: "سارا", nameEn: "Sara", icon: "👩‍🏫", descFa: "معلم صبور و دقیق" },
    { id: "alex", name: "الکس", nameEn: "Alex", icon: "🧑‍🏫", descFa: "معلم پرانرژی و شوخ‌طبع" },
    { id: "emma", name: "اِما", nameEn: "Emma", icon: "👩‍💼", descFa: "معلم رسمی و منظم" }
  ],
  tones: [
    { id: "friendly", fa: "دوستانه" },
    { id: "formal", fa: "رسمی" },
    { id: "encouraging", fa: "تشویق‌کننده" }
  ],
  /* Each scenario: band = difficulty group. steps: tutor line + expected answer patterns (regex, case-insensitive). */
  scenarios: [
    { id: "intro", group: "daily", bands: ["low"], titleFa: "معرفی خود", icon: "👋", for: "both",
      steps: [
        { t: "Hello! I'm your tutor. What is your name?", fa: "سلام! من معلم تو هستم. اسمت چیست؟", expect: ["\\b(my name is|i am|i'm)\\s+[a-z]+", "^[a-z]+$"], hint: "My name is ..." },
        { t: "Nice to meet you! How are you today?", fa: "از آشنایی‌ات خوشحالم! امروز حالت چطور است؟", expect: ["\\b(i am|i'm|fine|good|great|ok|okay|well|tired|happy)\\b"], hint: "I'm fine, thank you." },
        { t: "Where are you from?", fa: "اهل کجا هستی؟", expect: ["\\b(i am|i'm)\\s+from\\s+[a-z]+", "\\bfrom\\s+[a-z]+", "^(iran|kermanshah)$"], hint: "I'm from Iran." },
        { t: "What do you like to do in your free time?", fa: "در وقت آزادت دوست داری چه کار کنی؟", expect: ["\\b(i like|i love|i enjoy)\\b"], hint: "I like reading books." },
        { t: "Great! Thank you for talking with me. See you next time!", fa: "عالی! ممنون که با من صحبت کردی. تا دفعهٔ بعد!", end: true }
      ] },
    { id: "cafe", group: "daily", bands: ["low", "mid"], titleFa: "سفارش در کافه", icon: "☕", for: "both",
      steps: [
        { t: "Good morning! Welcome to our café. What would you like to drink?", fa: "صبح بخیر! به کافهٔ ما خوش آمدید. چه نوشیدنی‌ای میل دارید؟", expect: ["\\b(i would like|i'd like|can i have|could i have|i want)\\b", "\\b(tea|coffee|water|juice|milk)\\b"], hint: "I'd like a cup of tea, please." },
        { t: "Sure. Would you like something to eat?", fa: "حتماً. چیزی برای خوردن میل دارید؟", expect: ["\\b(yes|no|cake|sandwich|cookie|bread)\\b", "\\b(i would like|i'd like|can i have)\\b"], hint: "Yes, a cake, please. / No, thank you." },
        { t: "Here you are. Anything else?", fa: "بفرمایید. چیز دیگری هم می‌خواهید؟", expect: ["\\b(no|yes|that's all|that is all|thank)\\b"], hint: "No, that's all. Thank you." },
        { t: "That will be five dollars, please.", fa: "لطفاً پنج دلار می‌شود.", expect: ["\\b(here|thank|card|cash|pay)\\b"], hint: "Here you are. Thank you!" },
        { t: "Thank you! Have a nice day!", fa: "ممنون! روز خوبی داشته باشید!", end: true }
      ] },
    { id: "doctor", group: "daily", bands: ["mid"], titleFa: "پیش دکتر", icon: "🩺", for: "both",
      steps: [
        { t: "Hello, please sit down. What's the problem?", fa: "سلام، لطفاً بنشینید. مشکل چیست؟", expect: ["\\b(i have|i've got|i feel|my)\\b.*\\b(headache|pain|cold|fever|cough|sore|hurt|sick|ill|stomach)\\b", "\\b(headache|pain|cold|fever|cough)\\b"], hint: "I have a headache and a sore throat." },
        { t: "I see. How long have you felt like this?", fa: "متوجه شدم. چند وقت است این‌طور هستید؟", expect: ["\\b(for|since)\\b", "\\b(day|days|week|weeks|yesterday|morning)\\b"], hint: "For two days." },
        { t: "Do you have a fever?", fa: "تب دارید؟", expect: ["\\b(yes|no|i think|a little|don't|do not)\\b"], hint: "Yes, a little." },
        { t: "OK. Take this medicine twice a day and drink lots of water. Do you have any questions?", fa: "خب. این دارو را روزی دو بار بخورید و آب زیاد بنوشید. سؤالی دارید؟", expect: ["\\b(no|yes|how|when|thank|should)\\b"], hint: "No, thank you, doctor." },
        { t: "Good. Get well soon! Goodbye.", fa: "خوب است. زود خوب شوید! خداحافظ.", end: true }
      ] },
    { id: "airport", group: "travel", bands: ["low", "mid"], titleFa: "در فرودگاه", icon: "✈️", for: "both",
      steps: [
        { t: "Good afternoon. May I see your passport, please?", fa: "بعدازظهر بخیر. ممکن است گذرنامه‌تان را ببینم؟", expect: ["\\b(here|yes|sure|of course|passport)\\b"], hint: "Yes, here it is." },
        { t: "Thank you. Where are you flying today?", fa: "ممنون. امروز به کجا پرواز می‌کنید؟", expect: ["\\b(i am|i'm)\\s+(flying|going|travelling|traveling)\\s+to\\b", "\\bto\\s+[a-z]+", "^[a-z]+$"], hint: "I'm flying to Istanbul." },
        { t: "Are you checking any bags?", fa: "چمدانی برای تحویل دارید؟", expect: ["\\b(yes|no|one|two|bag|bags|suitcase)\\b"], hint: "Yes, one suitcase." },
        { t: "Window seat or aisle seat?", fa: "صندلی کنار پنجره یا کنار راهرو؟", expect: ["\\b(window|aisle)\\b"], hint: "A window seat, please." },
        { t: "Here is your boarding pass. Your gate is B12. Have a good flight!", fa: "این کارت پرواز شماست. گیت شما B12 است. پرواز خوبی داشته باشید!", end: true }
      ] },
    { id: "hotel", group: "travel", bands: ["mid", "high"], titleFa: "مشکل رزرو هتل", icon: "🏨", for: "both",
      steps: [
        { t: "Good evening. Welcome to the Grand Hotel. How can I help you?", fa: "عصر بخیر. به هتل گرند خوش آمدید. چه کمکی از دستم برمی‌آید؟", expect: ["\\b(i have|i've|i booked|reservation|booking|booked|check in|check-in)\\b"], hint: "Hello, I have a reservation for two nights." },
        { t: "I'm sorry, I can't find your booking. Could you spell your last name?", fa: "متأسفم، رزرو شما را پیدا نمی‌کنم. ممکن است نام خانوادگی‌تان را با حروف بگویید؟", expect: ["^[a-z]([\\s\\-]+[a-z])+$", "\\b(it is|it's|sure|yes)\\b"], hint: "Z-I-B-A-E-I" },
        { t: "Ah, here it is. I'm sorry about that. Would you like a room with a city view?", fa: "آهان، پیدایش کردم. بابت آن عذر می‌خواهم. اتاقی با منظرهٔ شهر می‌خواهید؟", expect: ["\\b(yes|no|sure|please|that would be|sounds)\\b"], hint: "Yes, that would be great." },
        { t: "Breakfast is served from 7 to 10. Is there anything else I can do for you?", fa: "صبحانه از ساعت ۷ تا ۱۰ سرو می‌شود. کار دیگری هست که بتوانم برایتان انجام دهم؟", expect: ["\\b(no|yes|wifi|wi-fi|password|where|what time|could|can)\\b"], hint: "Could you tell me the Wi-Fi password?" },
        { t: "Enjoy your stay! Here is your key card.", fa: "از اقامتتان لذت ببرید! این کارت کلید شماست.", end: true }
      ] },
    { id: "travel-plan", group: "travel", bands: ["high"], titleFa: "برنامه‌ریزی سفر (پیشرفته)", icon: "🗺️", for: "both",
      steps: [
        { t: "I've heard you're planning a trip abroad. What made you choose that destination?", fa: "شنیده‌ام قصد سفر به خارج داری. چه چیزی باعث شد آن مقصد را انتخاب کنی؟", expect: ["\\b(because|since|as|the reason)\\b", ".{25,}"], hint: "I chose it because ..." },
        { t: "Interesting. If you could stay there for a year, what would you do first?", fa: "جالب است. اگر می‌توانستی یک سال آنجا بمانی، اول چه کار می‌کردی؟", expect: ["\\b(would|'d)\\b"], hint: "I would ..." },
        { t: "Some people say travelling changes the way we see ourselves. Do you agree?", fa: "بعضی‌ها می‌گویند سفر نگاه ما به خودمان را تغییر می‌دهد. موافقی؟", expect: ["\\b(agree|disagree|think|believe|depends|partly)\\b"], hint: "I partly agree, because ..." },
        { t: "That's a thoughtful answer. What advice would you give someone travelling for the first time?", fa: "جواب فکرشده‌ای بود. به کسی که برای اولین بار سفر می‌کند چه توصیه‌ای می‌کنی؟", expect: ["\\b(should|would|advise|recommend|make sure|don't|do not)\\b"], hint: "I would recommend ..." },
        { t: "Thanks for sharing your thoughts. It was a pleasure talking with you.", fa: "ممنون که نظرت را گفتی. صحبت با تو لذت‌بخش بود.", end: true }
      ] },
    /* adult: tattoo studio */
    { id: "tattoo-client", group: "tattoo", bands: ["low", "mid"], titleFa: "مشتری در استودیو تتو", icon: "🖋️", for: "adult",
      steps: [
        { t: "Hi! I saw your work on Instagram. I'd like to get a tattoo.", fa: "سلام! کارهایتان را در اینستاگرام دیدم. می‌خواهم تتو بزنم.", expect: ["\\b(welcome|hello|hi|great|sure|thanks|thank|happy|what|of course)\\b"], hint: "Welcome! What kind of tattoo would you like?" },
        { t: "I want a small rose on my arm. How much does it cost?", fa: "یک گل رز کوچک روی بازویم می‌خواهم. قیمتش چقدر است؟", expect: ["\\b(it|the price|cost|costs)\\b", "\\b(depends|dollars|price)\\b", "\\d"], hint: "It depends on the size. It costs about ... dollars." },
        { t: "OK. How long will it take?", fa: "باشه. چقدر طول می‌کشد؟", expect: ["\\b(hour|hours|minutes|it takes|it will take|about)\\b"], hint: "It will take about one hour." },
        { t: "Does it hurt?", fa: "درد دارد؟", expect: ["\\b(a little|yes|no|not|depends|hurt|pain)\\b"], hint: "It hurts a little, but it's OK." },
        { t: "Great. Can I book an appointment for Saturday?", fa: "عالی. می‌توانم برای شنبه وقت بگیرم؟", expect: ["\\b(yes|sure|of course|saturday|available|sorry|time)\\b"], hint: "Yes, Saturday at 3 pm is available." },
        { t: "Perfect, see you on Saturday!", fa: "عالیه، شنبه می‌بینمتان!", end: true }
      ] },
    { id: "tattoo-consult", group: "tattoo", bands: ["mid", "high"], titleFa: "مشاورهٔ طرح تتو با مشتری", icon: "🎨", for: "adult",
      steps: [
        { t: "Hi, I'm looking for a custom tattoo. Do you design custom pieces?", fa: "سلام، دنبال یک تتوی اختصاصی هستم. طرح اختصاصی هم طراحی می‌کنید؟", expect: ["\\b(yes|sure|of course|i do|design|custom)\\b"], hint: "Yes, I design custom pieces for every client." },
        { t: "I'd like something meaningful about my family. What would you suggest?", fa: "چیزی معنادار دربارهٔ خانواده‌ام می‌خواهم. چه پیشنهادی دارید؟", expect: ["\\b(i would suggest|i suggest|i recommend|you could|how about|maybe|we could)\\b"], hint: "I would suggest ..." },
        { t: "That sounds nice. How should I take care of it after the session?", fa: "خوب به نظر می‌رسد. بعد از جلسه چطور از آن مراقبت کنم؟", expect: ["\\b(keep|wash|cream|clean|avoid|don't|do not|should)\\b"], hint: "Keep it clean and ..." },
        { t: "Could you explain how the deposit works?", fa: "می‌شود توضیح دهید بیعانه چطور کار می‌کند؟", expect: ["\\b(deposit|pay|before|appointment|book)\\b"], hint: "You pay a deposit to book the appointment." },
        { t: "Thanks for the detailed explanation. I'll think about it and get back to you.", fa: "ممنون از توضیح کامل. درباره‌اش فکر می‌کنم و خبرتان می‌کنم.", end: true }
      ] },
    { id: "tattoo-festival", group: "tattoo", bands: ["high"], titleFa: "گفتگو در جشنوارهٔ تتو", icon: "🏆", for: "adult",
      steps: [
        { t: "Your piece is impressive. How would you describe your style?", fa: "کارت چشمگیر است. سبکت را چطور توصیف می‌کنی؟", expect: [".{20,}", "\\b(style|i work|realistic|black|colou?r|fine line|traditional)\\b"], hint: "My style is ..." },
        { t: "What has influenced your work the most over the years?", fa: "در طول سال‌ها چه چیزی بیشترین تأثیر را روی کارت گذاشته است؟", expect: ["\\b(influenced|influence|inspired|artists|art|culture)\\b", ".{20,}"], hint: "... has influenced my work." },
        { t: "If you were to teach an apprentice, what would you emphasize first?", fa: "اگر قرار بود به یک شاگرد آموزش بدهی، اول روی چه چیزی تأکید می‌کردی؟", expect: ["\\b(would|'d)\\b"], hint: "I would emphasize ..." },
        { t: "Where do you see tattooing as an art form in the next ten years?", fa: "تتو را به‌عنوان یک شکل هنری در ده سال آینده کجا می‌بینی؟", expect: ["\\b(will|think|believe|expect|might)\\b"], hint: "I believe ..." },
        { t: "Thank you for the conversation. Good luck with the competition!", fa: "ممنون از گفتگو. در مسابقه موفق باشی!", end: true }
      ] },
    /* teen: art / graphic design & school */
    { id: "school-day", group: "school", bands: ["low", "mid"], titleFa: "یک روز در مدرسه", icon: "🏫", for: "teen",
      steps: [
        { t: "Hi! What subjects do you study at school?", fa: "سلام! در مدرسه چه درس‌هایی می‌خوانی؟", expect: ["\\b(i study|i have|i learn)\\b", "\\b(art|math|english|design|science|drawing)\\b"], hint: "I study graphic design, English and math." },
        { t: "What is your favourite subject?", fa: "درس مورد علاقه‌ات چیست؟", expect: ["\\b(my favou?rite subject|i like|i love)\\b", "\\b(art|design|drawing|painting)\\b"], hint: "My favourite subject is art." },
        { t: "Why do you like it?", fa: "چرا آن را دوست داری؟", expect: ["\\b(because|it's|it is|i like|i love)\\b"], hint: "Because I love drawing." },
        { t: "What do you usually do after school?", fa: "معمولاً بعد از مدرسه چه کار می‌کنی؟", expect: ["\\b(i|after school)\\b.*\\b(go|do|draw|study|practice|practise|watch|play|help)\\b"], hint: "After school I practise drawing." },
        { t: "That's great! Keep practising. See you!", fa: "عالیه! به تمرین ادامه بده. می‌بینمت!", end: true }
      ] },
    { id: "art-class", group: "school", bands: ["low", "mid", "high"], titleFa: "در کلاس طراحی و گرافیک", icon: "🖌️", for: "teen",
      steps: [
        { t: "Hello! What are you drawing today?", fa: "سلام! امروز چه چیزی می‌کشی؟", expect: ["\\b(i am|i'm)\\s+(drawing|painting|designing|making)\\b", "\\b(drawing|painting|poster|logo|portrait)\\b"], hint: "I'm drawing a portrait." },
        { t: "Nice! Which colours do you like to use?", fa: "قشنگه! دوست داری از چه رنگ‌هایی استفاده کنی؟", expect: ["\\b(i like|i love|i use)\\b", "\\b(blue|red|green|yellow|black|white|purple|pink|orange|colou?rs)\\b"], hint: "I like blue and purple." },
        { t: "Do you use a tablet or paper for your designs?", fa: "برای طرح‌هایت از تبلت استفاده می‌کنی یا کاغذ؟", expect: ["\\b(tablet|paper|both|computer|ipad)\\b"], hint: "I use a tablet." },
        { t: "Can you tell me about a project you are proud of?", fa: "می‌توانی دربارهٔ پروژه‌ای که به آن افتخار می‌کنی برایم بگویی؟", expect: ["\\b(i|my project|project)\\b", ".{15,}"], hint: "I made a poster for ..." },
        { t: "Wonderful work! Keep creating. Bye!", fa: "کار فوق‌العاده‌ای است! به خلق کردن ادامه بده. خداحافظ!", end: true }
      ] },
    { id: "portfolio", group: "school", bands: ["mid", "high"], titleFa: "ارائهٔ پورتفولیو برای دانشگاه هنر", icon: "📁", for: "teen",
      steps: [
        { t: "Welcome. Please tell me a little about yourself and why you want to study graphic design.", fa: "خوش آمدی. لطفاً کمی دربارهٔ خودت بگو و اینکه چرا می‌خواهی طراحی گرافیک بخوانی.", expect: ["\\b(because|i want|i have|i am|i'm|since)\\b", ".{25,}"], hint: "I want to study graphic design because ..." },
        { t: "Which piece in your portfolio best represents your style?", fa: "کدام اثر در پورتفولیویت بهترین نمایندهٔ سبک توست؟", expect: ["\\b(this|the|my)\\b", ".{15,}"], hint: "This illustration shows my style because ..." },
        { t: "How do you usually develop an idea from a sketch to a final design?", fa: "معمولاً چطور یک ایده را از طرح اولیه به طرح نهایی می‌رسانی؟", expect: ["\\b(first|then|after|finally|start|sketch)\\b"], hint: "First I sketch ..., then ..." },
        { t: "What would you like to achieve during your studies here?", fa: "دوست داری در طول تحصیل اینجا به چه چیزی برسی؟", expect: ["\\b(would like|want|hope|improve|learn)\\b"], hint: "I would like to improve ..." },
        { t: "Thank you. It was a pleasure meeting you. We will be in touch.", fa: "ممنون. آشنایی با تو باعث خوشحالی بود. با تو در تماس خواهیم بود.", end: true }
      ] },
    { id: "free", group: "free", bands: ["low", "mid", "high"], titleFa: "گفتگوی آزاد با معلم", icon: "💬", for: "both", steps: [] }
  ],
  freeTopics: {
    adult: [
      { t: "Tell me about your work. What do you enjoy most about it?", fa: "دربارهٔ کارت بگو. از چه چیزی در آن بیشتر لذت می‌بری؟" },
      { t: "What did you do last weekend?", fa: "آخر هفتهٔ گذشته چه کار کردی؟" },
      { t: "What are your plans for the future?", fa: "برای آینده چه برنامه‌هایی داری؟" },
      { t: "Describe a place you would like to visit.", fa: "جایی را که دوست داری ببینی توصیف کن." },
      { t: "What kind of music or films do you like?", fa: "چه نوع موسیقی یا فیلمی دوست داری؟" }
    ],
    teen: [
      { t: "Tell me about your favourite drawing or design.", fa: "دربارهٔ نقاشی یا طراحی مورد علاقه‌ات بگو." },
      { t: "What did you do after school yesterday?", fa: "دیروز بعد از مدرسه چه کار کردی؟" },
      { t: "Which artist or designer do you admire? Why?", fa: "کدام هنرمند یا طراح را تحسین می‌کنی؟ چرا؟" },
      { t: "What do you want to be in the future?", fa: "در آینده می‌خواهی چه کاره شوی؟" },
      { t: "Describe your best friend.", fa: "بهترین دوستت را توصیف کن." }
    ]
  }
};
