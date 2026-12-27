/* LINGUA AI — interactive branching stories (phase 4). Original texts. */
window.LINGUA_STORIES = [
  {
    id: "design-studio", icon: "🎨", title: "The Graphic Design Studio", titleFa: "استودیوی طراحی گرافیک", level: "A2",
    start: "s1",
    nodes: {
      s1: { text: "It's Monday morning. Nika arrives at a small graphic design studio for her first day as an apprentice. The manager, Mr Karimi, smiles and says: \"Welcome! Today we have a new poster project.\"", fa: "دوشنبه صبح است. نیکا برای اولین روز کارآموزی به یک استودیوی کوچک طراحی گرافیک می‌رسد. مدیر، آقای کریمی، لبخند می‌زند و می‌گوید: «خوش آمدی! امروز یک پروژهٔ پوستر جدید داریم.»",
        choices: [ { en: "Ask about the poster project.", fa: "دربارهٔ پروژهٔ پوستر بپرس.", next: "s2" }, { en: "Offer to make coffee for everyone first.", fa: "پیشنهاد بده اول برای همه قهوه درست کنی.", next: "s3" } ] },
      s2: { text: "\"The poster is for a music festival,\" Mr Karimi explains. \"We need bright colours and a big, clear title.\" He shows Nika three sketches.", fa: "آقای کریمی توضیح می‌دهد: «پوستر برای یک جشنوارهٔ موسیقی است. به رنگ‌های روشن و یک عنوان بزرگ و واضح نیاز داریم.» او سه طرح اولیه به نیکا نشان می‌دهد.",
        choices: [ { en: "Choose the sketch with bold yellow letters.", fa: "طرحی را که حروف زرد درشت دارد انتخاب کن.", next: "s4" }, { en: "Choose the sketch with a dark blue background.", fa: "طرحی را که پس‌زمینهٔ آبی تیره دارد انتخاب کن.", next: "s5" } ] },
      s3: { text: "Everyone is happy to get a warm coffee. A designer named Sara says: \"Thank you! Come and sit next to me. I'll show you our design software.\"", fa: "همه از گرفتن یک قهوهٔ گرم خوشحال می‌شوند. طراحی به نام سارا می‌گوید: «ممنون! بیا کنار من بنشین. نرم‌افزار طراحی‌مان را نشانت می‌دهم.»",
        choices: [ { en: "Sit next to Sara and learn the software.", fa: "کنار سارا بنشین و نرم‌افزار را یاد بگیر.", next: "s2" } ] },
      s4: { text: "\"Good choice!\" says Mr Karimi. \"Yellow letters are easy to read from far away.\" Nika starts working on the computer. After two hours, the poster looks great.", fa: "آقای کریمی می‌گوید: «انتخاب خوبی است! حروف زرد از دور راحت خوانده می‌شوند.» نیکا کار با کامپیوتر را شروع می‌کند. بعد از دو ساعت، پوستر عالی به نظر می‌رسد.",
        choices: [ { en: "Ask Sara to check the spelling.", fa: "از سارا بخواه املا را بررسی کند.", next: "s6" }, { en: "Send the poster to the client immediately.", fa: "پوستر را فوراً برای مشتری بفرست.", next: "s7" } ] },
      s5: { text: "Mr Karimi looks carefully. \"The dark background is elegant, but the title is hard to see. Can you make the letters lighter?\"", fa: "آقای کریمی با دقت نگاه می‌کند. «پس‌زمینهٔ تیره شیک است، اما عنوان سخت دیده می‌شود. می‌توانی حروف را روشن‌تر کنی؟»",
        choices: [ { en: "Change the letters to white.", fa: "حروف را سفید کن.", next: "s4" } ] },
      s6: { text: "Sara finds a small spelling mistake in the date. Nika corrects it. The client loves the poster and orders two more designs. Nika feels proud.", fa: "سارا یک اشتباه املایی کوچک در تاریخ پیدا می‌کند. نیکا آن را اصلاح می‌کند. مشتری پوستر را خیلی دوست دارد و دو طرح دیگر سفارش می‌دهد. نیکا احساس غرور می‌کند.", end: true, good: true },
      s7: { text: "The client replies: \"The design is beautiful, but the date is spelled wrong.\" Nika learns an important lesson: always check your work before sending it.", fa: "مشتری جواب می‌دهد: «طرح زیباست، اما تاریخ اشتباه نوشته شده.» نیکا درس مهمی می‌گیرد: همیشه قبل از فرستادن، کارت را بررسی کن.", end: true, good: false }
    },
    quiz: [
      { q: "Why did Nika go to the studio?", options: ["For her first day as an apprentice", "To buy a poster", "To meet a musician"], answer: 0, fa: "چرا نیکا به استودیو رفت؟" },
      { q: "What was the poster for?", options: ["A music festival", "A football match", "A new café"], answer: 0, fa: "پوستر برای چه بود؟" },
      { q: "What is the lesson at the end?", options: ["Always check your work", "Never drink coffee", "Dark colours are always better"], answer: 0, fa: "درس پایان داستان چیست؟" }
    ]
  },
  {
    id: "first-trip", icon: "✈️", title: "The First Trip Abroad", titleFa: "اولین سفر خارجی", level: "A2",
    start: "s1",
    nodes: {
      s1: { text: "Lina is at the airport. It is her first trip abroad. She has a small suitcase, her passport and a ticket to Istanbul. Suddenly, she hears: \"Flight 245 to Istanbul is now boarding at gate B7.\"", fa: "لینا در فرودگاه است. این اولین سفر خارجی اوست. یک چمدان کوچک، گذرنامه و بلیت استانبول دارد. ناگهان می‌شنود: «پرواز ۲۴۵ به مقصد استانبول اکنون در گیت B7 سوار می‌شود.»",
        choices: [ { en: "Go to gate B7 quickly.", fa: "سریع به گیت B7 برو.", next: "s2" }, { en: "Buy a sandwich first.", fa: "اول یک ساندویچ بخر.", next: "s3" } ] },
      s2: { text: "At the gate, a woman checks Lina's passport and boarding pass. \"Window seat or aisle seat?\" Lina looks at her ticket. It says 14A, a window seat.", fa: "در گیت، زنی گذرنامه و کارت پرواز لینا را بررسی می‌کند. «صندلی کنار پنجره یا کنار راهرو؟» لینا به بلیتش نگاه می‌کند. روی آن نوشته ۱۴A، صندلی کنار پنجره.",
        choices: [ { en: "\"A window seat, please.\"", fa: "«صندلی کنار پنجره، لطفاً.»", next: "s4" } ] },
      s3: { text: "The sandwich shop is busy and the queue is long. When Lina finally arrives at gate B7, the door is almost closed. A staff member says: \"Hurry, please! You are the last passenger.\"", fa: "ساندویچ‌فروشی شلوغ است و صف طولانی است. وقتی لینا بالاخره به گیت B7 می‌رسد، در تقریباً بسته است. یکی از کارکنان می‌گوید: «لطفاً عجله کنید! شما آخرین مسافر هستید.»",
        choices: [ { en: "Apologise and show your boarding pass.", fa: "عذرخواهی کن و کارت پروازت را نشان بده.", next: "s2" } ] },
      s4: { text: "On the plane, Lina sits next to an old man from Turkey. He smiles and asks: \"Is this your first time in Istanbul?\"", fa: "در هواپیما، لینا کنار مرد مسنی از ترکیه می‌نشیند. او لبخند می‌زند و می‌پرسد: «اولین بار است به استانبول می‌روی؟»",
        choices: [ { en: "\"Yes! Can you recommend a place to visit?\"", fa: "«بله! می‌توانید جایی را برای دیدن پیشنهاد کنید؟»", next: "s5" }, { en: "\"Yes. I want to sleep now.\"", fa: "«بله. الان می‌خواهم بخوابم.»", next: "s6" } ] },
      s5: { text: "\"You must see the Grand Bazaar,\" he says, \"and try Turkish tea.\" He writes the names in her notebook. When the plane lands, Lina has a new friend and a list of places to visit.", fa: "او می‌گوید: «حتماً بازار بزرگ را ببین و چای ترکی را امتحان کن.» اسم‌ها را در دفترش می‌نویسد. وقتی هواپیما فرود می‌آید، لینا یک دوست جدید و فهرستی از جاهای دیدنی دارد.", end: true, good: true },
      s6: { text: "Lina sleeps during the flight. When she arrives, she doesn't know where to go, so she asks an information desk for help. Next time, she decides to talk to people more.", fa: "لینا در طول پرواز می‌خوابد. وقتی می‌رسد، نمی‌داند کجا برود، پس از باجهٔ اطلاعات کمک می‌خواهد. تصمیم می‌گیرد دفعهٔ بعد بیشتر با مردم صحبت کند.", end: true, good: false }
    },
    quiz: [
      { q: "Where is Lina flying?", options: ["To Istanbul", "To London", "To Tehran"], answer: 0, fa: "لینا به کجا پرواز می‌کند؟" },
      { q: "What is Lina's seat?", options: ["14A, a window seat", "7B, an aisle seat", "She has no seat"], answer: 0, fa: "صندلی لینا کدام است؟" },
      { q: "What does the old man recommend?", options: ["The Grand Bazaar and Turkish tea", "A sandwich shop", "The airport"], answer: 0, fa: "مرد مسن چه چیزی را پیشنهاد می‌کند؟" }
    ]
  },
  {
    id: "cafe-friends", icon: "☕", title: "A Café with Friends", titleFa: "کافه با دوستان", level: "A1",
    start: "s1",
    nodes: {
      s1: { text: "It's Friday afternoon. Mia and her friends, Omid and Sara, meet at a small café near the park. The waiter comes to their table.", fa: "جمعه بعدازظهر است. میا و دوستانش، امید و سارا، در یک کافهٔ کوچک نزدیک پارک همدیگر را می‌بینند. پیشخدمت سر میزشان می‌آید.",
        choices: [ { en: "\"Can I have a hot chocolate, please?\"", fa: "«می‌شود یک هات‌چاکلت بیاورید، لطفاً؟»", next: "s2" }, { en: "\"What cakes do you have?\"", fa: "«چه کیک‌هایی دارید؟»", next: "s3" } ] },
      s2: { text: "\"Of course,\" says the waiter. Omid orders orange juice and Sara orders tea. They talk about school and laugh a lot.", fa: "پیشخدمت می‌گوید: «حتماً.» امید آب‌پرتقال و سارا چای سفارش می‌دهد. آن‌ها دربارهٔ مدرسه حرف می‌زنند و زیاد می‌خندند.",
        choices: [ { en: "Suggest going to the park after the café.", fa: "پیشنهاد بده بعد از کافه به پارک بروید.", next: "s4" }, { en: "Suggest drawing together.", fa: "پیشنهاد بده با هم نقاشی کنید.", next: "s5" } ] },
      s3: { text: "\"We have chocolate cake, carrot cake and cheesecake,\" says the waiter. Mia chooses the chocolate cake and a hot chocolate.", fa: "پیشخدمت می‌گوید: «کیک شکلاتی، کیک هویج و چیزکیک داریم.» میا کیک شکلاتی و یک هات‌چاکلت انتخاب می‌کند.",
        choices: [ { en: "Share the cake with your friends.", fa: "کیک را با دوستانت تقسیم کن.", next: "s2" } ] },
      s4: { text: "In the park, the sun is going down. They take photos and play a word game in English. Mia says: \"This is the best Friday ever!\"", fa: "در پارک، خورشید در حال غروب است. آن‌ها عکس می‌گیرند و یک بازی کلمات انگلیسی انجام می‌دهند. میا می‌گوید: «این بهترین جمعهٔ عمرم است!»", end: true, good: true },
      s5: { text: "Sara takes out her sketchbook. They draw the café, the cups and each other. The waiter sees the drawings and puts one on the wall. Everyone is proud.", fa: "سارا دفتر طراحی‌اش را بیرون می‌آورد. آن‌ها کافه، فنجان‌ها و همدیگر را می‌کشند. پیشخدمت نقاشی‌ها را می‌بیند و یکی را روی دیوار می‌زند. همه احساس غرور می‌کنند.", end: true, good: true }
    },
    quiz: [
      { q: "What day is it?", options: ["Friday", "Monday", "Sunday"], answer: 0, fa: "چه روزی است؟" },
      { q: "Where is the café?", options: ["Near the park", "Near the airport", "In a school"], answer: 0, fa: "کافه کجاست؟" },
      { q: "What does Omid order?", options: ["Orange juice", "Tea", "Coffee"], answer: 0, fa: "امید چه سفارش می‌دهد؟" }
    ]
  },
  {
    id: "art-gallery", icon: "🖼️", title: "The Art Gallery Mystery", titleFa: "راز گالری هنری", level: "B1",
    start: "s1",
    nodes: {
      s1: { text: "On Saturday, a new art gallery opens in the city. Among the paintings, there is one empty frame with a note: \"The missing painting will be found by the person who solves three puzzles.\" A small crowd gathers around it.", fa: "شنبه، یک گالری هنری جدید در شهر افتتاح می‌شود. میان نقاشی‌ها، یک قاب خالی با یادداشتی هست: «نقاشی گمشده را کسی پیدا می‌کند که سه معما را حل کند.» جمعیت کوچکی دور آن جمع می‌شوند.",
        choices: [ { en: "Read the first puzzle on the wall.", fa: "معمای اول روی دیوار را بخوان.", next: "s2" }, { en: "Ask the gallery guide for help.", fa: "از راهنمای گالری کمک بخواه.", next: "s3" } ] },
      s2: { text: "The first puzzle says: \"I have colours but I am not a rainbow. Artists hold me. What am I?\"", fa: "معمای اول می‌گوید: «رنگ دارم اما رنگین‌کمان نیستم. هنرمندان مرا در دست می‌گیرند. من چه هستم؟»",
        choices: [ { en: "Answer: a palette.", fa: "جواب بده: پالت رنگ.", next: "s4" }, { en: "Answer: a window.", fa: "جواب بده: پنجره.", next: "s5" } ] },
      s3: { text: "The guide smiles. \"I can't give you the answers, but I can tell you that every puzzle is about art tools.\" She points to a room full of brushes and paints.", fa: "راهنما لبخند می‌زند. «نمی‌توانم جواب‌ها را به تو بدهم، اما می‌توانم بگویم هر معما دربارهٔ ابزارهای هنری است.» او به اتاقی پر از قلم‌مو و رنگ اشاره می‌کند.",
        choices: [ { en: "Thank her and read the first puzzle.", fa: "از او تشکر کن و معمای اول را بخوان.", next: "s2" } ] },
      s4: { text: "A light turns green. The second puzzle appears: \"I am thin, I have hair, and I help you paint lines. What am I?\" You answer: \"A brush!\" The third puzzle is a map of the gallery with a red circle around the sculpture garden.", fa: "چراغی سبز می‌شود. معمای دوم ظاهر می‌شود: «باریکم، مو دارم و به تو کمک می‌کنم خط بکشی. من چه هستم؟» جواب می‌دهی: «قلم‌مو!» معمای سوم نقشهٔ گالری است که دور باغ مجسمه‌ها دایرهٔ قرمز دارد.",
        choices: [ { en: "Go to the sculpture garden.", fa: "به باغ مجسمه‌ها برو.", next: "s6" }, { en: "Look behind the empty frame.", fa: "پشت قاب خالی را نگاه کن.", next: "s7" } ] },
      s5: { text: "The light stays red. You think again. Artists hold a palette with many colours. You try again.", fa: "چراغ قرمز می‌ماند. دوباره فکر می‌کنی. هنرمندان پالتی با رنگ‌های زیاد در دست می‌گیرند. دوباره امتحان می‌کنی.",
        choices: [ { en: "Answer: a palette.", fa: "جواب بده: پالت رنگ.", next: "s4" } ] },
      s6: { text: "In the sculpture garden, behind a stone lion, you find the missing painting: a beautiful view of the city at night. The gallery owner congratulates you and gives you a free art workshop ticket.", fa: "در باغ مجسمه‌ها، پشت یک شیر سنگی، نقاشی گمشده را پیدا می‌کنی: منظره‌ای زیبا از شهر در شب. صاحب گالری به تو تبریک می‌گوید و یک بلیت رایگان کارگاه هنری به تو می‌دهد.", end: true, good: true },
      s7: { text: "There is nothing behind the frame, only dust. You remember the map and walk to the sculpture garden, where the painting is waiting.", fa: "پشت قاب چیزی نیست، فقط گرد و خاک. نقشه را به یاد می‌آوری و به باغ مجسمه‌ها می‌روی، جایی که نقاشی منتظر است.",
        choices: [ { en: "Look behind the stone lion.", fa: "پشت شیر سنگی را نگاه کن.", next: "s6" } ] }
    },
    quiz: [
      { q: "What was unusual in the gallery?", options: ["An empty frame with a note", "A broken window", "A closed door"], answer: 0, fa: "چه چیز غیرعادی‌ای در گالری بود؟" },
      { q: "What was the answer to the first puzzle?", options: ["A palette", "A window", "A lion"], answer: 0, fa: "جواب معمای اول چه بود؟" },
      { q: "Where was the missing painting?", options: ["Behind a stone lion in the sculpture garden", "Behind the empty frame", "In the café"], answer: 0, fa: "نقاشی گمشده کجا بود؟" }
    ]
  }
];
