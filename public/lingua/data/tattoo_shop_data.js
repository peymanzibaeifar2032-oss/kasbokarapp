/* LINGUA AI v3.10.0 — Tattoo Shop English Track Data («انگلیسی تاتوشاپ»)
 * Unique namespace: tshop-u01..tshop-u12. Global name intentionally does NOT start with LINGUA_
 * so existing speaking bank counts (8,749 sentences / 146 dialogues) stay 100% untouched.
 */
window.TATTOO_SHOP_TRACK_DATA = {
  "version": "3.10.0",
  "namespace": "tshop",
  "titleFa": "انگلیسی تاتوشاپ",
  "titleEn": "Tattoo Shop English",
  "units": [
    {
      "id": "tshop-u01",
      "num": 1,
      "level": "A1",
      "icon": "👋",
      "titleFa": "خوش‌آمدگویی به مشتری و گفت‌وگوی کوتاه",
      "titleEn": "Greeting a Walk-In Client & Small Talk",
      "descFa": "احوالپرسی گرم، پرسیدن اینکه آیا وقت قبلی دارند یا حضوری آمده‌اند و شروع یک گفت‌وگوی راحت.",
      "descEn": "Warm greetings, asking about walk-ins vs. appointments, and easy small talk.",
      "vocab": [
        {
          "id": "tshop-u01-v01",
          "en": "walk-in",
          "fa": "مشتری حضوری (بدون وقت قبلی)",
          "exampleEn": "We take walk-ins every afternoon.",
          "exampleFa": "ما هر بعدازظهر مشتری حضوری می‌پذیریم."
        },
        {
          "id": "tshop-u01-v02",
          "en": "appointment",
          "fa": "وقت قبلی / نوبت",
          "exampleEn": "Do you have an appointment today?",
          "exampleFa": "امروز وقت قبلی دارید؟"
        },
        {
          "id": "tshop-u01-v03",
          "en": "first tattoo",
          "fa": "اولین تاتو",
          "exampleEn": "Is this your first tattoo?",
          "exampleFa": "این اولین تاتوی شماست؟"
        },
        {
          "id": "tshop-u01-v04",
          "en": "have a seat",
          "fa": "بفرمایید بنشینید",
          "exampleEn": "Please have a seat in the lobby.",
          "exampleFa": "لطفاً در سالن انتظار بنشینید."
        },
        {
          "id": "tshop-u01-v05",
          "en": "artist",
          "fa": "تاتوکار / هنرمند",
          "exampleEn": "I am one of the resident artists here.",
          "exampleFa": "من یکی از تاتوکارهای ثابت این استودیو هستم."
        },
        {
          "id": "tshop-u01-v06",
          "en": "welcome in",
          "fa": "خوش آمدید (اصطلاح رایج آمریکایی)",
          "exampleEn": "Hey, welcome in! How can I help you today?",
          "exampleFa": "سلام، خوش آمدید! امروز چطور می‌توانم کمکتان کنم؟"
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u01-d01",
          "titleFa": "مشتری حضوری وارد مغازه می‌شود",
          "titleEn": "A Walk-In Client Enters the Shop",
          "lines": [
            {
              "id": "tshop-u01-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Hey, welcome in! How are you doing today?",
              "fa": "سلام، خوش آمدید! امروز حالتان چطور است؟"
            },
            {
              "id": "tshop-u01-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Hi! I am doing great. Do you guys take walk-ins today?",
              "fa": "سلام! خیلی خوبم. امروز مشتری حضوری قبول می‌کنید؟"
            },
            {
              "id": "tshop-u01-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Yes, we do! I have an open spot right now.",
              "fa": "بله، حتماً! الان دقیقاً یک وقت آزاد دارم."
            },
            {
              "id": "tshop-u01-d01-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Awesome! I want to get a small tattoo on my wrist.",
              "fa": "عالیه! می‌خواهم یک تاتوی کوچک روی مچ دستم بزنم."
            },
            {
              "id": "tshop-u01-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Sounds good. My name is Peyman. Please have a seat and show me your idea.",
              "fa": "خیلی خوبه. اسم من پیمان است. بفرمایید بنشینید و ایده‌تان را نشانم بدهید."
            }
          ]
        },
        {
          "id": "tshop-u01-d02",
          "titleFa": "گفت‌وگوی کوتاه قبل از شروع کار",
          "titleEn": "Friendly Small Talk Before Starting",
          "lines": [
            {
              "id": "tshop-u01-d02-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "So, is this your first tattoo or do you already have a few?",
              "fa": "خب، این اولین تاتوی شماست یا قبلاً هم چند تا زده‌اید؟"
            },
            {
              "id": "tshop-u01-d02-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "It is my first one, so I am a little nervous.",
              "fa": "اولین بارمه، برای همین یک کم استرس دارم."
            },
            {
              "id": "tshop-u01-d02-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "That is totally normal. Do not worry, we will go slow.",
              "fa": "کاملاً طبیعی است. نگران نباشید، آرام جلو می‌رویم."
            },
            {
              "id": "tshop-u01-d02-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Thanks, that makes me feel a lot better.",
              "fa": "ممنون، این باعث شد خیلی خیالم راحت‌تر شود."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u01-p01",
          "en": "Hey, welcome in! How can I help you today?",
          "fa": "سلام، خوش آمدید! امروز چطور می‌توانم کمکتان کنم؟",
          "tipFa": "در مغازه‌های آمریکا «Welcome in» خیلی صمیمی و رایج است."
        },
        {
          "id": "tshop-u01-p02",
          "en": "Do you have an appointment, or are you looking for a walk-in?",
          "fa": "وقت قبلی دارید یا برای کار حضوری آمده‌اید؟",
          "tipFa": "جملهٔ استاندارد پذیرش در تاتوشاپ‌های آمریکا."
        },
        {
          "id": "tshop-u01-p03",
          "en": "Can I get you some water while you wait?",
          "fa": "تا منتظرید برایتان کمی آب بیاورم؟",
          "tipFa": "احترام ساده که مشتری را راحت می‌کند."
        },
        {
          "id": "tshop-u01-p04",
          "en": "Take your time and look through my portfolio.",
          "fa": "عجله نکنید و نمونه‌کارهایم را ببینید.",
          "tipFa": "وقتی مشتری هنوز مردد است."
        },
        {
          "id": "tshop-u01-p05",
          "en": "I will be right with you in two minutes.",
          "fa": "دو دقیقهٔ دیگر خدمتتان هستم.",
          "tipFa": "وقتی دستت بند است و مشتری تازه وارد شده."
        }
      ],
      "roleplay": {
        "titleFa": "تمرین خوش‌آمدگویی به مشتری حضوری",
        "titleEn": "Greeting a Walk-In Client",
        "turns": [
          {
            "id": "tshop-u01-r01",
            "clientEn": "Hi! Is anyone available for a walk-in tattoo today?",
            "clientFa": "سلام! امروز کسی برای تاتوی حضوری آزاد است؟",
            "suggestedEn": "Hey, welcome in! Yes, I have time right now.",
            "suggestedFa": "سلام، خوش آمدید! بله، همین الان وقت دارم."
          },
          {
            "id": "tshop-u01-r02",
            "clientEn": "Great! This is my first time in this shop.",
            "clientFa": "عالیه! اولین بار است که به این مغازه می‌آیم.",
            "suggestedEn": "Welcome! Please have a seat and tell me what you have in mind.",
            "suggestedFa": "خوش آمدید! بفرمایید بنشینید و بگویید چه طرحی در ذهن دارید."
          },
          {
            "id": "tshop-u01-r03",
            "clientEn": "I am a bit nervous because it is my first tattoo.",
            "clientFa": "کمی استرس دارم چون اولین تاتوی من است.",
            "suggestedEn": "Do not worry, that is totally normal. We will take it easy.",
            "suggestedFa": "نگران نباشید، کاملاً طبیعی است. خیلی آرام انجامش می‌دهیم."
          },
          {
            "id": "tshop-u01-r04",
            "clientEn": "Thank you! What is your name?",
            "clientFa": "ممنون! اسم شما چیست؟",
            "suggestedEn": "My name is Peyman. Nice to meet you!",
            "suggestedFa": "اسم من پیمان است. از آشنایی با شما خوشبختم!"
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u01-q01",
          "promptFa": "مشتری بدون وقت قبلی وارد مغازه می‌شود. در آمریکا به او چه می‌گویند؟",
          "promptEn": "A client comes in without booking ahead. What is this called?",
          "options": [
            "A walk-in",
            "A touch-up",
            "A deposit",
            "A stencil"
          ],
          "answer": 0,
          "explainFa": "به مشتری بدون وقت قبلی «walk-in» می‌گویند.",
          "targetEn": "We take walk-ins every afternoon.",
          "targetFa": "ما هر بعدازظهر مشتری حضوری می‌پذیریم."
        },
        {
          "id": "tshop-u01-q02",
          "promptFa": "کدام جمله برای خوش‌آمدگویی صمیمی در تاتوشاپ آمریکایی طبیعی‌تر است؟",
          "promptEn": "Which greeting sounds most natural in a US tattoo shop?",
          "options": [
            "Hey, welcome in! How can I help you today?",
            "Sit down and wait silently.",
            "What do you want from me?",
            "Go out and book online."
          ],
          "answer": 0,
          "explainFa": "«Hey, welcome in! How can I help you today?» گرم، مودبانه و کاملاً رایج است.",
          "targetEn": "Hey, welcome in! How can I help you today?",
          "targetFa": "سلام، خوش آمدید! امروز چطور می‌توانم کمکتان کنم؟"
        },
        {
          "id": "tshop-u01-q03",
          "promptFa": "مشتری می‌گوید استرس دارد چون اولین تاتویش است. بهترین پاسخ چیست؟",
          "promptEn": "The client says they are nervous for their first tattoo. Best reply?",
          "options": [
            "That is totally normal. Do not worry, we will go slow.",
            "You should not get a tattoo then.",
            "It hurts a lot, be ready.",
            "Why are you nervous?"
          ],
          "answer": 0,
          "explainFa": "آرامش دادن به مشتری با «That is totally normal» اعتماد می‌سازد.",
          "targetEn": "That is totally normal. Do not worry, we will go slow.",
          "targetFa": "کاملاً طبیعی است. نگران نباشید، آرام جلو می‌رویم."
        },
        {
          "id": "tshop-u01-q04",
          "promptFa": "معنی «I will be right with you in two minutes» چیست؟",
          "promptEn": "What does 'I will be right with you in two minutes' mean?",
          "options": [
            "دو دقیقهٔ دیگر خدمتتان هستم",
            "دو ساعت دیگر برگردید",
            "امروز وقت ندارم",
            "مغازه دو دقیقهٔ دیگر بسته می‌شود"
          ],
          "answer": 0,
          "explainFa": "یعنی خیلی زود (دو دقیقهٔ دیگر) سراغشان می‌آیی.",
          "targetEn": "I will be right with you in two minutes.",
          "targetFa": "دو دقیقهٔ دیگر خدمتتان هستم."
        }
      ]
    },
    {
      "id": "tshop-u02",
      "num": 2,
      "level": "A1",
      "icon": "🎨",
      "titleFa": "مشاورهٔ طرح، سبک، اندازه و محل تاتو",
      "titleEn": "Consultation: Design, Size, Placement & Style",
      "descFa": "پرسیدن جزئیات طرح، دیدن عکس مرجع، سبک‌های تاتو (رئالیسم، فاین‌لاین، بلک‌اندگری، رنگی) و محل روی بدن.",
      "descEn": "Asking about references, style (fine line, realism, traditional, black & grey, color), size, and placement.",
      "vocab": [
        {
          "id": "tshop-u02-v01",
          "en": "placement",
          "fa": "محل قرارگیری تاتو روی بدن",
          "exampleEn": "Where are you thinking for the placement?",
          "exampleFa": "برای محل تاتو کجای بدن را در نظر دارید؟"
        },
        {
          "id": "tshop-u02-v02",
          "en": "reference photo",
          "fa": "عکس مرجع / نمونه",
          "exampleEn": "Do you have any reference photos on your phone?",
          "exampleFa": "عکس مرجع روی گوشی‌تان دارید؟"
        },
        {
          "id": "tshop-u02-v03",
          "en": "black and grey",
          "fa": "سیاه و سایه (بلک‌اندگری)",
          "exampleEn": "Do you want this in black and grey or color?",
          "exampleFa": "این طرح را سیاه و سایه می‌خواهید یا رنگی؟"
        },
        {
          "id": "tshop-u02-v04",
          "en": "fine line",
          "fa": "فاین‌لاین (خطوط ظریف)",
          "exampleEn": "Fine line tattoos look very clean and delicate.",
          "exampleFa": "تاتوهای فاین‌لاین خیلی تمیز و ظریف به نظر می‌رسند."
        },
        {
          "id": "tshop-u02-v05",
          "en": "realism",
          "fa": "سبک رئالیسم (واقع‌گرایانه)",
          "exampleEn": "Realism portraits are my favorite style to tattoo.",
          "exampleFa": "پرتره‌های رئالیسم سبک مورد علاقهٔ من برای تاتو هستند."
        },
        {
          "id": "tshop-u02-v06",
          "en": "forearm",
          "fa": "ساعد دست",
          "exampleEn": "The outer forearm is a great spot for this piece.",
          "exampleFa": "قسمت بیرونی ساعد جای فوق‌العاده‌ای برای این طرح است."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u02-d01",
          "titleFa": "جلسهٔ مشاوره برای طرح رئالیسم",
          "titleEn": "Consultation for a Realism Piece",
          "lines": [
            {
              "id": "tshop-u02-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Tell me about the tattoo you want. Do you have any reference photos?",
              "fa": "دربارهٔ تاتویی که می‌خواهید برایم بگویید. عکس مرجع دارید؟"
            },
            {
              "id": "tshop-u02-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Yes, here on my phone. I want a lion with a rose.",
              "fa": "بله، اینجا روی گوشی‌ام است. یک شیر همراه با گل رز می‌خواهم."
            },
            {
              "id": "tshop-u02-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Nice choice! Do you want it in black and grey realism or traditional style?",
              "fa": "انتخاب قشنگیه! به سبک رئالیسم سیاه و سایه می‌خواهید یا تردیشنال؟"
            },
            {
              "id": "tshop-u02-d01-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Definitely black and grey realism, on my upper arm.",
              "fa": "حتماً رئالیسم سیاه و سایه، روی بازوی بالایی‌ام."
            },
            {
              "id": "tshop-u02-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "About how big are you thinking? Maybe six inches tall?",
              "fa": "حدوداً چه اندازه‌ای در نظر دارید؟ مثلاً شش اینچ ارتفاع؟"
            },
            {
              "id": "tshop-u02-d01-l06",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Yeah, six inches sounds perfect.",
              "fa": "آره، شش اینچ عالی به نظر می‌رسد."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u02-p01",
          "en": "Do you have any reference photos you can show me?",
          "fa": "عکس مرجعی دارید که نشانم بدهید؟",
          "tipFa": "همیشه اول عکس مرجع بخواه تا سلیقهٔ مشتری دقیق معلوم شود."
        },
        {
          "id": "tshop-u02-p02",
          "en": "Where on your body do you want to put it?",
          "fa": "کجای بدنتان می‌خواهید بزنید؟",
          "tipFa": "ساده و مستقیم برای پرسیدن محل تاتو."
        },
        {
          "id": "tshop-u02-p03",
          "en": "Are you thinking black and grey, or full color?",
          "fa": "سیاه و سایه در نظر دارید یا تمام رنگی؟",
          "tipFa": "«full color» یعنی تمام رنگی."
        },
        {
          "id": "tshop-u02-p04",
          "en": "How big do you want it, in inches?",
          "fa": "چه اندازه‌ای می‌خواهید، به اینچ؟",
          "tipFa": "در آمریکا اندازه را با اینچ (inch) می‌گویند؛ هر اینچ حدود ۲.۵ سانتی‌متر است."
        },
        {
          "id": "tshop-u02-p05",
          "en": "Is this a cover-up or fresh skin?",
          "fa": "این کار کاورآپ است یا پوست خالی؟",
          "tipFa": "کاورآپ (cover-up) یعنی پوشاندن تاتوی قدیمی."
        }
      ],
      "roleplay": {
        "titleFa": "مشاورهٔ طرح با مشتری",
        "titleEn": "Design Consultation with a Client",
        "turns": [
          {
            "id": "tshop-u02-r01",
            "clientEn": "I want to get a rose tattoo, maybe on my arm.",
            "clientFa": "می‌خواهم یک تاتوی گل رز بزنم، شاید روی دستم.",
            "suggestedEn": "Awesome! Do you have any reference photos on your phone?",
            "suggestedFa": "عالیه! عکس مرجع روی گوشی‌تان دارید؟"
          },
          {
            "id": "tshop-u02-r02",
            "clientEn": "Yes, I like this one. I want it very detailed.",
            "clientFa": "بله، از این یکی خوشم می‌آید. می‌خواهم جزئیاتش زیاد باشد.",
            "suggestedEn": "Do you want it in black and grey realism or color?",
            "suggestedFa": "رئالیسم سیاه و سایه می‌خواهید یا رنگی؟"
          },
          {
            "id": "tshop-u02-r03",
            "clientEn": "Black and grey. Where do you think it fits best?",
            "clientFa": "سیاه و سایه. به نظرتان کجا بهتر می‌نشیند؟",
            "suggestedEn": "The outer forearm is a great placement for this design.",
            "suggestedFa": "قسمت بیرونی ساعد محل فوق‌العاده‌ای برای این طرح است."
          },
          {
            "id": "tshop-u02-r04",
            "clientEn": "Sounds good! Should we make it about five inches?",
            "clientFa": "خوبه! حدود پنج اینچ بزنیمش؟",
            "suggestedEn": "Yes, five inches will hold all the fine details nicely.",
            "suggestedFa": "بله، پنج اینچ همهٔ جزئیات ظریف را خیلی خوب نگه می‌دارد."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u02-q01",
          "promptFa": "وقتی می‌خواهی از مشتری بپرسی تاتو را کجای بدنش می‌زند، از چه کلمه‌ای استفاده می‌کنی؟",
          "promptEn": "Which word refers to where the tattoo goes on the body?",
          "options": [
            "Placement",
            "Ointment",
            "Autoclave",
            "Deposit"
          ],
          "answer": 0,
          "explainFa": "«Placement» یعنی محل قرارگیری تاتو روی بدن.",
          "targetEn": "Where are you thinking for the placement?",
          "targetFa": "برای محل تاتو کجای بدن را در نظر دارید؟"
        },
        {
          "id": "tshop-u02-q02",
          "promptFa": "در آمریکا اندازهٔ تاتو را معمولاً با کدام واحد می‌گویند؟",
          "promptEn": "Which unit is commonly used for tattoo size in the US?",
          "options": [
            "Inches",
            "Meters",
            "Kilograms",
            "Liters"
          ],
          "answer": 0,
          "explainFa": "در آمریکا اندازهٔ تاتو را با اینچ (inches) می‌گویند.",
          "targetEn": "How big do you want it, in inches?",
          "targetFa": "چه اندازه‌ای می‌خواهید، به اینچ؟"
        },
        {
          "id": "tshop-u02-q03",
          "promptFa": "معنی «Is this a cover-up or fresh skin?» چیست؟",
          "promptEn": "What does 'Is this a cover-up or fresh skin?' mean?",
          "options": [
            "این کار پوشاندن تاتوی قدیمی است یا پوست خالی؟",
            "آیا پوستتان خشک است؟",
            "آیا تاتوی رنگی می‌خواهید؟",
            "آیا پلاستیک محافظ می‌خواهید؟"
          ],
          "answer": 0,
          "explainFa": "«cover-up» به معنی پوشاندن تاتوی قبلی و «fresh skin» یعنی پوست بدون تاتوی قبلی.",
          "targetEn": "Is this a cover-up or fresh skin?",
          "targetFa": "این کار کاورآپ است یا پوست خالی؟"
        },
        {
          "id": "tshop-u02-q04",
          "promptFa": "چطور می‌پرسی «عکس مرجع دارید؟»",
          "promptEn": "How do you ask for reference photos?",
          "options": [
            "Do you have any reference photos?",
            "Do you have a bandage?",
            "Do you have an autoclave?",
            "Do you have a receipt?"
          ],
          "answer": 0,
          "explainFa": "«reference photos» یعنی عکس‌های نمونه یا مرجع.",
          "targetEn": "Do you have any reference photos on your phone?",
          "targetFa": "عکس مرجع روی گوشی‌تان دارید؟"
        }
      ]
    },
    {
      "id": "tshop-u03",
      "num": 3,
      "level": "A1",
      "icon": "✏️",
      "titleFa": "توضیح ایدهٔ طراحی و پیشنهاد اصلاح",
      "titleEn": "Explaining Your Design Ideas & Suggesting Changes",
      "descFa": "پیشنهاد اندازهٔ بهتر، جهت درست طرح روی بدن، جابه‌جایی استنسیل و توضیح اینکه طرح چطور بعد از بهبود می‌ماند.",
      "descEn": "Suggesting better sizing, body flow, stencil adjustments, and how the tattoo will age.",
      "vocab": [
        {
          "id": "tshop-u03-v01",
          "en": "stencil",
          "fa": "استنسیل (طرح منتقل‌شده روی پوست)",
          "exampleEn": "Let me put the stencil on so you can check it in the mirror.",
          "exampleFa": "اجازه بدهید استنسیل را بزنم تا در آینه ببینیدش."
        },
        {
          "id": "tshop-u03-v02",
          "en": "custom design",
          "fa": "طرح اختصاصی",
          "exampleEn": "I can draw a custom design based on your references.",
          "exampleFa": "می‌توانم بر اساس عکس‌های مرجعتان یک طرح اختصاصی بکشم."
        },
        {
          "id": "tshop-u03-v03",
          "en": "flow with the muscle",
          "fa": "هم‌جهت با فرم عضله بودن",
          "exampleEn": "If we tilt it slightly, it will flow with your arm better.",
          "exampleFa": "اگر کمی کجش کنیم، بهتر با فرم دستتان هماهنگ می‌شود."
        },
        {
          "id": "tshop-u03-v04",
          "en": "age well",
          "fa": "در طول سال‌ها خوب ماندن",
          "exampleEn": "Making it a little bigger will help it age much better.",
          "exampleFa": "کمی بزرگ‌تر زدنش کمک می‌کند سال‌ها بعد خیلی بهتر بماند."
        },
        {
          "id": "tshop-u03-v05",
          "en": "shading",
          "fa": "سایه‌زنی",
          "exampleEn": "I will add soft shading around the edges for depth.",
          "exampleFa": "دور لبه‌ها سایهٔ نرم می‌زنم تا عمق بگیرد."
        },
        {
          "id": "tshop-u03-v06",
          "en": "adjust",
          "fa": "تنظیم / اصلاح کردن",
          "exampleEn": "We can adjust the size as many times as you need.",
          "exampleFa": "هر چند بار بخواهید می‌توانیم اندازه را تنظیم کنیم."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u03-d01",
          "titleFa": "چک کردن استنسیل در آینه و پیشنهاد اندازهٔ بهتر",
          "titleEn": "Checking the Stencil & Suggesting a Better Size",
          "lines": [
            {
              "id": "tshop-u03-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Here is the design I drew for you. What do you think?",
              "fa": "این طرحی است که برایتان کشیدم. نظرتان چیست؟"
            },
            {
              "id": "tshop-u03-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "I love it! Can we make it a little smaller, like two inches?",
              "fa": "عاشقش شدم! می‌توانیم کمی کوچک‌ترش کنیم، مثلاً دو اینچ؟"
            },
            {
              "id": "tshop-u03-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "I can do that, but with this much detail, two inches might blur over time.",
              "fa": "می‌توانم، اما با این همه جزئیات، دو اینچ ممکن است به مرور محو شود."
            },
            {
              "id": "tshop-u03-d01-l04",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "If we go with three and a half inches, it will stay crisp and age really well.",
              "fa": "اگر سه و نیم اینچ بزنیم، تمیز می‌ماند و سال‌ها بعد هم عالی است."
            },
            {
              "id": "tshop-u03-d01-l05",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "That makes sense. Let us try the three and a half inch stencil.",
              "fa": "منطقیه. بیایید استنسیل سه و نیم اینچی را امتحان کنیم."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u03-p01",
          "en": "Take a look in the mirror with your arm relaxed.",
          "fa": "در حالی که دستتان کاملاً آزاد است در آینه نگاه کنید.",
          "tipFa": "وقتی دست خم یا منقبض است، استنسیل کج به نظر می‌رسد."
        },
        {
          "id": "tshop-u03-p02",
          "en": "We can move the stencil up or down until you love it.",
          "fa": "می‌توانیم استنسیل را بالا یا پایین ببریم تا دقیقاً همان‌طور که دوست دارید شود.",
          "tipFa": "به مشتری اطمینان می‌دهد عجله‌ای نیست."
        },
        {
          "id": "tshop-u03-p03",
          "en": "If it is too small, the tiny lines can blur over time.",
          "fa": "اگر خیلی کوچک باشد، خطوط ریز به مرور زمان پخش می‌شوند.",
          "tipFa": "توضیح حرفه‌ای برای قانع کردن مشتری دربارهٔ اندازه."
        },
        {
          "id": "tshop-u03-p04",
          "en": "I suggest facing the design toward the center of your body.",
          "fa": "پیشنهاد می‌کنم جهت طرح به سمت مرکز بدنتان باشد.",
          "tipFa": "قانون طلایی جهت‌گیری در تاتو."
        },
        {
          "id": "tshop-u03-p05",
          "en": "Do not hesitate to tell me if you want any changes.",
          "fa": "اگر تغییری می‌خواهید اصلاً تعارف نکنید و بگویید.",
          "tipFa": "جلوگیری از پشیمانی بعدی مشتری."
        }
      ],
      "roleplay": {
        "titleFa": "تنظیم طرح و استنسیل با مشتری",
        "titleEn": "Adjusting the Design & Stencil",
        "turns": [
          {
            "id": "tshop-u03-r01",
            "clientEn": "Can we shrink this portrait down to two inches?",
            "clientFa": "می‌توانیم این پرتره را تا دو اینچ کوچک کنیم؟",
            "suggestedEn": "With this much detail, two inches may blur over time. I recommend four inches.",
            "suggestedFa": "با این همه جزئیات، دو اینچ ممکن است به مرور محو شود. من چهار اینچ پیشنهاد می‌کنم."
          },
          {
            "id": "tshop-u03-r02",
            "clientEn": "Okay, let us try four inches. How does the stencil look?",
            "clientFa": "باشه، چهار اینچ را امتحان کنیم. استنسیل چطور شد؟",
            "suggestedEn": "Stand up and check it in the mirror with your arm relaxed.",
            "suggestedFa": "بلند شوید و با دست آزاد در آینه نگاهش کنید."
          },
          {
            "id": "tshop-u03-r03",
            "clientEn": "Could we move it just a little bit higher?",
            "clientFa": "می‌شود فقط یک ذره بالاتر ببریمش؟",
            "suggestedEn": "Of course! I will wipe it off and place it a little higher.",
            "suggestedFa": "حتماً! پاکش می‌کنم و کمی بالاتر می‌گذارم."
          },
          {
            "id": "tshop-u03-r04",
            "clientEn": "Now it looks amazing! I am ready.",
            "clientFa": "الان فوق‌العاده شد! آماده‌ام.",
            "suggestedEn": "Awesome, let me get my station set up for you.",
            "suggestedFa": "عالیه، الان میزم را برایتان آماده می‌کنم."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u03-q01",
          "promptFa": "وقتی به مشتری می‌گویی «with your arm relaxed» در آینه نگاه کند، یعنی چه؟",
          "promptEn": "What does 'with your arm relaxed' mean?",
          "options": [
            "با دست آزاد و بدون انقباض",
            "با دست مشت‌شده",
            "با دست بالا برده",
            "با دست خم‌شده"
          ],
          "answer": 0,
          "explainFa": "برای چک کردن استنسیل، دست باید در حالت طبیعی و آزاد باشد.",
          "targetEn": "Take a look in the mirror with your arm relaxed.",
          "targetFa": "در حالی که دستتان کاملاً آزاد است در آینه نگاه کنید."
        },
        {
          "id": "tshop-u03-q02",
          "promptFa": "معنی «the tiny lines can blur over time» چیست؟",
          "promptEn": "What does 'the tiny lines can blur over time' mean?",
          "options": [
            "خطوط ریز به مرور زمان محو یا پخش می‌شوند",
            "خطوط ریز خیلی گران هستند",
            "خطوط ریز سریع‌تر خشک می‌شوند",
            "خطوط ریز درد ندارند"
          ],
          "answer": 0,
          "explainFa": "«blur over time» یعنی به مرور زمان محو و پخش شدن جوهر.",
          "targetEn": "If it is too small, the tiny lines can blur over time.",
          "targetFa": "اگر خیلی کوچک باشد، خطوط ریز به مرور زمان پخش می‌شوند."
        },
        {
          "id": "tshop-u03-q03",
          "promptFa": "کدام کلمه به معنی «طرح اختصاصی» است؟",
          "promptEn": "Which phrase means a one-of-a-kind drawing made for the client?",
          "options": [
            "Custom design",
            "Walk-in",
            "Touch-up",
            "Consent form"
          ],
          "answer": 0,
          "explainFa": "«custom design» یعنی طرح اختصاصی که برای همان مشتری کشیده می‌شود.",
          "targetEn": "I can draw a custom design based on your references.",
          "targetFa": "می‌توانم بر اساس عکس‌های مرجعتان یک طرح اختصاصی بکشم."
        },
        {
          "id": "tshop-u03-q04",
          "promptFa": "مشتری می‌خواهد استنسیل را کمی جابه‌جا کند. پاسخ حرفه‌ای چیست؟",
          "promptEn": "The client wants to move the stencil slightly. Best response?",
          "options": [
            "We can move the stencil until you love it.",
            "No, it is too much work.",
            "I already printed it, sorry.",
            "Just leave it there."
          ],
          "answer": 0,
          "explainFa": "تاتو دائمی است، پس جابه‌جایی استنسیل با حوصله نشانهٔ حرفه‌ای بودن است.",
          "targetEn": "We can move the stencil up or down until you love it.",
          "targetFa": "می‌توانیم استنسیل را بالا یا پایین ببریم تا دقیقاً همان‌طور که دوست دارید شود."
        }
      ]
    },
    {
      "id": "tshop-u04",
      "num": 4,
      "level": "A2",
      "icon": "💵",
      "titleFa": "قیمت، بیعانه و پرداخت",
      "titleEn": "Price, Deposit, Payment & Quotes",
      "descFa": "اعلام نرخ ساعتی، حداقل قیمت مغازه، قانون بیعانهٔ غیرقابل استرداد و روش‌های پرداخت در آمریکا.",
      "descEn": "Giving quotes, hourly rates, shop minimums, non-refundable deposits, and payment options.",
      "vocab": [
        {
          "id": "tshop-u04-v01",
          "en": "hourly rate",
          "fa": "نرخ ساعتی",
          "exampleEn": "My hourly rate is one hundred fifty dollars an hour.",
          "exampleFa": "نرخ ساعتی من صد و پنجاه دلار در ساعت است."
        },
        {
          "id": "tshop-u04-v02",
          "en": "shop minimum",
          "fa": "حداقل قیمت مغازه",
          "exampleEn": "Our shop minimum is one hundred dollars.",
          "exampleFa": "حداقل قیمت مغازهٔ ما صد دلار است."
        },
        {
          "id": "tshop-u04-v03",
          "en": "deposit",
          "fa": "بیعانه",
          "exampleEn": "I require a fifty dollar deposit to lock in your spot.",
          "exampleFa": "برای قطعی کردن نوبتتان پنجاه دلار بیعانه لازم است."
        },
        {
          "id": "tshop-u04-v04",
          "en": "non-refundable",
          "fa": "غیرقابل استرداد",
          "exampleEn": "The deposit is non-refundable, and it goes toward the final price.",
          "exampleFa": "بیعانه غیرقابل استرداد است و از مبلغ نهایی کم می‌شود."
        },
        {
          "id": "tshop-u04-v05",
          "en": "quote",
          "fa": "برآورد قیمت",
          "exampleEn": "Based on the size, my quote is around four hundred dollars.",
          "exampleFa": "بر اساس اندازه، برآورد قیمت من حدود چهارصد دلار است."
        },
        {
          "id": "tshop-u04-v06",
          "en": "day rate",
          "fa": "نرخ تمام‌روز (فول‌دی)",
          "exampleEn": "For a full sleeve session, I also offer a day rate.",
          "exampleFa": "برای جلسهٔ کامل آستین، نرخ تمام‌روز هم دارم."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u04-d01",
          "titleFa": "توضیح قیمت و بیعانه به مشتری",
          "titleEn": "Explaining Price & Deposit to a Client",
          "lines": [
            {
              "id": "tshop-u04-d01-l01",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "How much would a piece this size cost?",
              "fa": "یک طرح به این اندازه چقدر هزینه دارد؟"
            },
            {
              "id": "tshop-u04-d01-l02",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "It will take about three hours. My rate is one fifty an hour, so around four fifty total.",
              "fa": "حدود سه ساعت طول می‌کشد. نرخ من ساعتی صد و پنجاه دلار است، پس جمعاً حدود چهارصد و پنجاه دلار می‌شود."
            },
            {
              "id": "tshop-u04-d01-l03",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Okay, that sounds fair. Do I need to leave a deposit today?",
              "fa": "باشه، منصفانه به نظر می‌رسد. امروز باید بیعانه بدهم؟"
            },
            {
              "id": "tshop-u04-d01-l04",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Yes, a one hundred dollar deposit holds your appointment and comes off the final price.",
              "fa": "بله، صد دلار بیعانه نوبتتان را نگه می‌دارد و از مبلغ نهایی کم می‌شود."
            },
            {
              "id": "tshop-u04-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Just so you know, deposits are non-refundable if you cancel last minute.",
              "fa": "فقط در جریان باشید که اگر لحظهٔ آخر لغو کنید، بیعانه قابل برگشت نیست."
            },
            {
              "id": "tshop-u04-d01-l06",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Got it! Do you take card or cash?",
              "fa": "متوجه شدم! کارت قبول می‌کنید یا نقد؟"
            },
            {
              "id": "tshop-u04-d01-l07",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Cash is preferred, or you can use Zelle or card.",
              "fa": "نقد ترجیح داده می‌شود، ولی زِل (Zelle) یا کارت هم می‌شود."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u04-p01",
          "en": "Our shop minimum is one hundred dollars.",
          "fa": "حداقل قیمت مغازهٔ ما صد دلار است.",
          "tipFa": "حتی برای تاتوهای خیلی کوچک به‌خاطر لوازم استریل یکبارمصرف."
        },
        {
          "id": "tshop-u04-p02",
          "en": "The deposit goes toward the final price of your tattoo.",
          "fa": "بیعانه از مبلغ نهایی تاتوی شما کم می‌شود.",
          "tipFa": "«goes toward» یعنی به حساب مبلغ نهایی منظور می‌شود."
        },
        {
          "id": "tshop-u04-p03",
          "en": "Deposits are non-refundable, but you can reschedule with 48 hours notice.",
          "fa": "بیعانه‌ها غیرقابل استردادند، اما با ۴۸ ساعت اطلاع قبلی می‌توانید وقتتان را جابه‌جا کنید.",
          "tipFa": "قانون استاندارد اکثر تاتوشاپ‌های آمریکا."
        },
        {
          "id": "tshop-u04-p04",
          "en": "I only charge for actual tattooing time, not drawing or breaks.",
          "fa": "من فقط برای زمان واقعی تاتو زدن حساب می‌کنم، نه طراحی یا استراحت.",
          "tipFa": "این شفافیت خیلی اعتماد مشتری را بالا می‌برد."
        },
        {
          "id": "tshop-u04-p05",
          "en": "Cash is preferred, and we also accept card and Zelle.",
          "fa": "پرداخت نقدی ترجیح داده می‌شود، و کارت و زِل هم قبول می‌کنیم.",
          "tipFa": "در آمریکا Zelle خیلی بین تاتوکارها رایج است."
        }
      ],
      "roleplay": {
        "titleFa": "اعلام قیمت و بیعانه",
        "titleEn": "Giving a Quote & Explaining Deposit",
        "turns": [
          {
            "id": "tshop-u04-r01",
            "clientEn": "How much for a tiny star behind my ear?",
            "clientFa": "یک ستارهٔ خیلی کوچک پشت گوش چقدر می‌شود؟",
            "suggestedEn": "Our shop minimum is one hundred dollars, which covers all sterile setup.",
            "suggestedFa": "حداقل قیمت مغازهٔ ما صد دلار است که کل لوازم استریل را پوشش می‌دهد."
          },
          {
            "id": "tshop-u04-r02",
            "clientEn": "And how much is a bigger forearm piece?",
            "clientFa": "و یک طرح بزرگ‌تر روی ساعد چقدر می‌شود؟",
            "suggestedEn": "My hourly rate is one fifty, so a three hour piece is about four fifty.",
            "suggestedFa": "نرخ ساعتی من صد و پنجاه دلار است، پس کار سه ساعته حدود چهارصد و پنجاه دلار می‌شود."
          },
          {
            "id": "tshop-u04-r03",
            "clientEn": "Does the deposit come off the total?",
            "clientFa": "بیعانه از مبلغ کل کم می‌شود؟",
            "suggestedEn": "Yes, the deposit goes toward the final price, and it is non-refundable.",
            "suggestedFa": "بله، بیعانه از مبلغ نهایی کم می‌شود و غیرقابل استرداد است."
          },
          {
            "id": "tshop-u04-r04",
            "clientEn": "What payment methods do you take?",
            "clientFa": "چه روش‌های پرداختی قبول می‌کنید؟",
            "suggestedEn": "Cash is preferred, or you can pay with card or Zelle.",
            "suggestedFa": "نقد ترجیح داده می‌شود، یا می‌توانید با کارت یا زِل پرداخت کنید."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u04-q01",
          "promptFa": "معنی «The deposit goes toward the final price» چیست؟",
          "promptEn": "What does 'The deposit goes toward the final price' mean?",
          "options": [
            "بیعانه از مبلغ نهایی کم می‌شود",
            "بیعانه جدا از قیمت نهایی است",
            "بیعانه دو برابر می‌شود",
            "بیعانه رایگان است"
          ],
          "answer": 0,
          "explainFa": "«goes toward» یعنی جزو مبلغ نهایی حساب می‌شود و از آن کسر می‌گردد.",
          "targetEn": "The deposit goes toward the final price of your tattoo.",
          "targetFa": "بیعانه از مبلغ نهایی تاتوی شما کم می‌شود."
        },
        {
          "id": "tshop-u04-q02",
          "promptFa": "اصطلاح «non-refundable» به چه معناست؟",
          "promptEn": "What does 'non-refundable' mean?",
          "options": [
            "غیرقابل استرداد (برگشت داده نمی‌شود)",
            "قابل تخفیف",
            "قسطی",
            "نقدی"
          ],
          "answer": 0,
          "explainFa": "اگر مشتری نیاید یا دیر لغو کند، بیعانه برگردانده نمی‌شود.",
          "targetEn": "The deposit is non-refundable, and it goes toward the final price.",
          "targetFa": "بیعانه غیرقابل استرداد است و از مبلغ نهایی کم می‌شود."
        },
        {
          "id": "tshop-u04-q03",
          "promptFa": "به «حداقل قیمت مغازه» به انگلیسی چه می‌گویند؟",
          "promptEn": "How do you say 'minimum charge at the shop'?",
          "options": [
            "Shop minimum",
            "Hourly rate",
            "Day rate",
            "Tip jar"
          ],
          "answer": 0,
          "explainFa": "«shop minimum» حداقل مبلغی است که برای هر تاتو (حتی خیلی کوچک) گرفته می‌شود.",
          "targetEn": "Our shop minimum is one hundred dollars.",
          "targetFa": "حداقل قیمت مغازهٔ ما صد دلار است."
        },
        {
          "id": "tshop-u04-q04",
          "promptFa": "اگر بخواهی بگویی «فقط زمان واقعی تاتو را حساب می‌کنم»، کدام درست است؟",
          "promptEn": "How do you say you only charge for tattooing time?",
          "options": [
            "I only charge for actual tattooing time.",
            "I charge for waiting time.",
            "I charge extra for breaks.",
            "I never charge hourly."
          ],
          "answer": 0,
          "explainFa": "«actual tattooing time» یعنی زمان واقعی کار با دستگاه.",
          "targetEn": "I only charge for actual tattooing time, not drawing or breaks.",
          "targetFa": "من فقط برای زمان واقعی تاتو زدن حساب می‌کنم، نه طراحی یا استراحت."
        }
      ]
    },
    {
      "id": "tshop-u05",
      "num": 5,
      "level": "A2",
      "icon": "📅",
      "titleFa": "نوبت‌دهی، جابه‌جایی و پیام به مشتری",
      "titleEn": "Booking, Rescheduling, Cancellations & Messages",
      "descFa": "ست کردن نوبت، پاسخ به دایرکت و ایمیل، جابه‌جا کردن زمان و یادآوری روز قبل از جلسه.",
      "descEn": "Scheduling appointments, answering DMs/emails, rescheduling, and sending reminders.",
      "vocab": [
        {
          "id": "tshop-u05-v01",
          "en": "reschedule",
          "fa": "جابه‌جا کردن نوبت",
          "exampleEn": "No problem, we can reschedule you for next Thursday.",
          "exampleFa": "مشکلی نیست، می‌توانیم نوبتتان را برای پنجشنبهٔ آینده جابه‌جا کنیم."
        },
        {
          "id": "tshop-u05-v02",
          "en": "availability",
          "fa": "وقت‌های آزاد",
          "exampleEn": "Let me check my availability for this month.",
          "exampleFa": "بگذارید وقت‌های آزادم را برای این ماه چک کنم."
        },
        {
          "id": "tshop-u05-v03",
          "en": "no-show",
          "fa": "حاضر نشدن بدون اطلاع",
          "exampleEn": "A no-show will forfeit the deposit.",
          "exampleFa": "حاضر نشدن بدون اطلاع باعث از دست رفتن بیعانه می‌شود."
        },
        {
          "id": "tshop-u05-v04",
          "en": "48 hours notice",
          "fa": "۴۸ ساعت اطلاع قبلی",
          "exampleEn": "Please give me at least 48 hours notice if you need to move it.",
          "exampleFa": "اگر نیاز به جابه‌جایی دارید لطفاً حداقل ۴۸ ساعت قبل خبر بدهید."
        },
        {
          "id": "tshop-u05-v05",
          "en": "confirm",
          "fa": "تأیید کردن",
          "exampleEn": "Just texting to confirm your appointment tomorrow at two PM.",
          "exampleFa": "فقط پیام دادم تا نوبت فردا ساعت ۲ بعدازظهر را تأیید کنم."
        },
        {
          "id": "tshop-u05-v06",
          "en": "cancellation",
          "fa": "لغو نوبت",
          "exampleEn": "I just had a last-minute cancellation for Friday afternoon.",
          "exampleFa": "همین الان یک لغو لحظهٔ آخری برای عصر جمعه داشتم."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u05-d01",
          "titleFa": "مشتری تماس می‌گیرد تا نوبتش را جابه‌جا کند",
          "titleEn": "Client Calls to Reschedule",
          "lines": [
            {
              "id": "tshop-u05-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Hello, this is Peyman at the tattoo shop. How can I help you?",
              "fa": "سلام، پیمان هستم از تاتوشاپ. چطور می‌توانم کمکتان کنم؟"
            },
            {
              "id": "tshop-u05-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Hi Peyman! I am booked for Thursday, but something came up at work. Can I reschedule?",
              "fa": "سلام پیمان! برای پنجشنبه نوبت دارم، ولی سر کار مشکلی پیش آمد. می‌توانم جابه‌جا کنم؟"
            },
            {
              "id": "tshop-u05-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Thanks for letting me know early! Since it is more than 48 hours ahead, your deposit rolls over.",
              "fa": "ممنون که زود خبر دادید! چون بیشتر از ۴۸ ساعت مانده، بیعانه‌تان منتقل می‌شود."
            },
            {
              "id": "tshop-u05-d01-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Oh great! Do you have anything open next Saturday?",
              "fa": "اوه عالیه! شنبهٔ هفتهٔ بعد وقت آزادی دارید؟"
            },
            {
              "id": "tshop-u05-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Yes, I have one PM open on Saturday. I will text you the confirmation.",
              "fa": "بله، شنبه ساعت ۱ بعدازظهر آزادم. پیام تأیید را برایتان می‌فرستم."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u05-p01",
          "en": "Thanks for reaching out! Send me your idea, size, and placement.",
          "fa": "ممنون که پیام دادید! ایده، اندازه و محل تاتو را برایم بفرستید.",
          "tipFa": "بهترین پاسخ اولیه برای دایرکت اینستاگرام یا ایمیل."
        },
        {
          "id": "tshop-u05-p02",
          "en": "My books are currently open for next month.",
          "fa": "نوبت‌دهی من الان برای ماه آینده باز است.",
          "tipFa": "«My books are open» یعنی الان نوبت می‌گیرم."
        },
        {
          "id": "tshop-u05-p03",
          "en": "Your deposit will roll over to the new date.",
          "fa": "بیعانه‌تان به تاریخ جدید منتقل می‌شود.",
          "tipFa": "«roll over» یعنی انتقال پیدا کردن بدون سوخت شدن."
        },
        {
          "id": "tshop-u05-p04",
          "en": "Please eat a good meal and stay hydrated before your session.",
          "fa": "لطفاً قبل از جلسه غذای خوب بخورید و آب کافی بنوشید.",
          "tipFa": "توصیهٔ مهم در پیام یادآوری روز قبل از تاتو."
        },
        {
          "id": "tshop-u05-p05",
          "en": "Please let me know if you are running more than 15 minutes late.",
          "fa": "اگر بیشتر از ۱۵ دقیقه دیر می‌رسید لطفاً خبرم کنید.",
          "tipFa": "مدیریت زمان محترمانه."
        }
      ],
      "roleplay": {
        "titleFa": "پاسخ به پیام نوبت‌دهی و جابه‌جایی",
        "titleEn": "Handling a Booking & Reschedule",
        "turns": [
          {
            "id": "tshop-u05-r01",
            "clientEn": "Hey! Are your books open for next week?",
            "clientFa": "سلام! برای هفتهٔ آینده نوبت خالی دارید؟",
            "suggestedEn": "Hey, thanks for reaching out! Yes, I have a few spots open next week.",
            "suggestedFa": "سلام، ممنون که پیام دادید! بله، هفتهٔ آینده چند وقت آزاد دارم."
          },
          {
            "id": "tshop-u05-r02",
            "clientEn": "Awesome, what do you need from me to book?",
            "clientFa": "عالیه، برای رزرو چه چیزهایی از من لازم دارید؟",
            "suggestedEn": "Please send me your reference photos, size, placement, and a fifty dollar deposit.",
            "suggestedFa": "لطفاً عکس‌های مرجع، اندازه، محل تاتو و پنجاه دلار بیعانه بفرستید."
          },
          {
            "id": "tshop-u05-r03",
            "clientEn": "What if I need to move my appointment later?",
            "clientFa": "اگر بعداً لازم شد نوبتم را جابه‌جا کنم چه؟",
            "suggestedEn": "Just give me 48 hours notice and your deposit will roll over.",
            "suggestedFa": "فقط ۴۸ ساعت قبل خبر بدهید تا بیعانه‌تان منتقل شود."
          },
          {
            "id": "tshop-u05-r04",
            "clientEn": "Any tips before I come in?",
            "clientFa": "نکته‌ای هست قبل از آمدن رعایت کنم؟",
            "suggestedEn": "Please eat a good meal, drink water, and bring your ID.",
            "suggestedFa": "لطفاً غذای خوب بخورید، آب بنوشید و کارت شناسایی همراه بیاورید."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u05-q01",
          "promptFa": "معنی اصطلاح «My books are open» در تاتوشاپ چیست؟",
          "promptEn": "What does 'My books are open' mean?",
          "options": [
            "الان نوبت جدید قبول می‌کنم",
            "کتاب می‌فروشم",
            "مغازه بسته است",
            "فقط مشاوره می‌دهم"
          ],
          "answer": 0,
          "explainFa": "تاتوکارها وقتی نوبت‌دهی را باز می‌کنند می‌گویند «My books are open».",
          "targetEn": "My books are currently open for next month.",
          "targetFa": "نوبت‌دهی من الان برای ماه آینده باز است."
        },
        {
          "id": "tshop-u05-q02",
          "promptFa": "اگر مشتری بدون خبر دادن اصلاً به جلسه‌اش نیاید، به آن چه می‌گویند؟",
          "promptEn": "What is it called when a client does not show up without notice?",
          "options": [
            "A no-show",
            "A walk-in",
            "A touch-up",
            "A shade"
          ],
          "answer": 0,
          "explainFa": "«no-show» یعنی نیامدن به جلسه بدون اطلاع قبلی.",
          "targetEn": "A no-show will forfeit the deposit.",
          "targetFa": "حاضر نشدن بدون اطلاع باعث از دست رفتن بیعانه می‌شود."
        },
        {
          "id": "tshop-u05-q03",
          "promptFa": "معنی «Your deposit will roll over» چیست؟",
          "promptEn": "What does 'Your deposit will roll over' mean?",
          "options": [
            "بیعانه‌تان به تاریخ جدید منتقل می‌شود",
            "بیعانه‌تان سوخت می‌شود",
            "باید دوباره بیعانه بدهید",
            "بیعانه نقدی برمی‌گردد"
          ],
          "answer": 0,
          "explainFa": "«roll over» یعنی انتقال بیعانه به نوبت جدید.",
          "targetEn": "Your deposit will roll over to the new date.",
          "targetFa": "بیعانه‌تان به تاریخ جدید منتقل می‌شود."
        },
        {
          "id": "tshop-u05-q04",
          "promptFa": "توصیهٔ مهم روز قبل از جلسه به مشتری کدام است؟",
          "promptEn": "Which is a key reminder before a tattoo session?",
          "options": [
            "Please eat a good meal and stay hydrated.",
            "Do not eat anything all day.",
            "Go swimming right before.",
            "Leave your ID at home."
          ],
          "answer": 0,
          "explainFa": "خوردن غذا و نوشیدن آب از افت قند و سرگیجه جلوگیری می‌کند.",
          "targetEn": "Please eat a good meal and stay hydrated before your session.",
          "targetFa": "لطفاً قبل از جلسه غذای خوب بخورید و آب کافی بنوشید."
        }
      ]
    },
    {
      "id": "tshop-u06",
      "num": 6,
      "level": "A2",
      "icon": "📋",
      "titleFa": "فرم رضایت، کارت شناسایی و سوالات پزشکی",
      "titleEn": "Consent Form, ID Check (18+) & Health Questions",
      "descFa": "درخواست کارت شناسایی معتبر (+۱۸)، پر کردن فرم رضایت‌نامه و پرسیدن دربارهٔ آلرژی، دارو و وضعیت پوست.",
      "descEn": "Checking government ID (18+), filling out the consent form, and asking about allergies, medications, and skin conditions.",
      "vocab": [
        {
          "id": "tshop-u06-v01",
          "en": "consent form",
          "fa": "فرم رضایت‌نامه",
          "exampleEn": "Please fill out and sign this consent form before we start.",
          "exampleFa": "لطفاً قبل از شروع این فرم رضایت‌نامه را پر و امضا کنید."
        },
        {
          "id": "tshop-u06-v02",
          "en": "government-issued ID",
          "fa": "کارت شناسایی رسمی دولتی",
          "exampleEn": "I need to see a valid government-issued photo ID.",
          "exampleFa": "باید یک کارت شناسایی عکس‌دار معتبر دولتی ببینم."
        },
        {
          "id": "tshop-u06-v03",
          "en": "allergies",
          "fa": "حساسیت‌ها / آلرژی‌ها",
          "exampleEn": "Do you have any allergies to latex, adhesives, or certain inks?",
          "exampleFa": "آیا به لاتکس، چسب پانسمان یا جوهر خاصی حساسیت دارید؟"
        },
        {
          "id": "tshop-u06-v04",
          "en": "blood thinners",
          "fa": "داروهای رقیق‌کنندهٔ خون",
          "exampleEn": "Are you taking any blood thinners or prescription medications?",
          "exampleFa": "آیا داروی رقیق‌کنندهٔ خون یا داروی تجویزی مصرف می‌کنید؟"
        },
        {
          "id": "tshop-u06-v05",
          "en": "skin condition",
          "fa": "بیماری یا وضعیت پوستی",
          "exampleEn": "Do you have any skin conditions like eczema in this area?",
          "exampleFa": "آیا در این ناحیه مشکل پوستی مثل اگزما دارید؟"
        },
        {
          "id": "tshop-u06-v06",
          "en": "initial here",
          "fa": "اینجا حروف اول اسمتان را بنویسید",
          "exampleEn": "Please initial here and sign at the bottom.",
          "exampleFa": "لطفاً اینجا حروف اول اسمتان را بزنید و پایین را امضا کنید."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u06-d01",
          "titleFa": "چک کردن کارت شناسایی و سوالات پزشکی قبل از کار",
          "titleEn": "ID Check & Health Screening Before Tattooing",
          "lines": [
            {
              "id": "tshop-u06-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Before we get started, can I see your photo ID and have you fill out this consent form?",
              "fa": "قبل از شروع، می‌شود کارت شناسایی عکس‌دارتان را ببینم و این فرم رضایت را پر کنید؟"
            },
            {
              "id": "tshop-u06-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Sure, here is my Texas driver license.",
              "fa": "حتماً، بفرمایید این گواهینامهٔ تگزاس من است."
            },
            {
              "id": "tshop-u06-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Thank you. Do you have any allergies to latex or medical tape?",
              "fa": "ممنون. آیا به لاتکس یا چسب پزشکی حساسیت دارید؟"
            },
            {
              "id": "tshop-u06-d01-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "I am slightly sensitive to adhesive bandages, actually.",
              "fa": "راستش به چسب زخم کمی حساسیت دارم."
            },
            {
              "id": "tshop-u06-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Good thing I asked! We will skip the adhesive film and use regular wrap instead.",
              "fa": "خوب شد پرسیدم! پس از پانسمان چسبی استفاده نمی‌کنیم و سلفون معمولی می‌بندیم."
            },
            {
              "id": "tshop-u06-d01-l06",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Also, have you eaten today and are you on any blood thinners?",
              "fa": "همچنین، امروز غذا خورده‌اید و داروی رقیق‌کنندهٔ خون مصرف نمی‌کنید؟"
            },
            {
              "id": "tshop-u06-d01-l07",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Yes, I just had lunch, and no medications.",
              "fa": "بله، همین الان ناهار خوردم و دارویی مصرف نمی‌کنم."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u06-p01",
          "en": "By law, you must be 18 or older with a valid photo ID.",
          "fa": "طبق قانون، باید ۱۸ سال یا بیشتر باشید و کارت شناسایی عکس‌دار معتبر داشته باشید.",
          "tipFa": "در تگزاس و اکثر ایالت‌های آمریکا قانون بسیار سخت‌گیرانه‌ای است."
        },
        {
          "id": "tshop-u06-p02",
          "en": "Please read every line carefully before signing.",
          "fa": "لطفاً قبل از امضا هر خط را با دقت بخوانید.",
          "tipFa": "از نظر قانونی خیلی مهم است."
        },
        {
          "id": "tshop-u06-p03",
          "en": "I cannot tattoo over sunburned, broken, or irritated skin.",
          "fa": "نمی‌توانم روی پوست آفتاب‌سوخته، زخمی یا ملتهب تاتو بزنم.",
          "tipFa": "حفظ سلامت مشتری و کیفیت کار."
        },
        {
          "id": "tshop-u06-p04",
          "en": "Are you pregnant or nursing? We cannot tattoo if so.",
          "fa": "آیا باردار یا شیرده هستید؟ در این صورت نمی‌توانیم تاتو بزنیم.",
          "tipFa": "سوال استاندارد فرم رضایت در آمریکا."
        },
        {
          "id": "tshop-u06-p05",
          "en": "We cannot tattoo anyone under the influence of alcohol.",
          "fa": "نمی‌توانیم برای کسی که الکل مصرف کرده تاتو بزنیم.",
          "tipFa": "الکل خون را رقیق می‌کند و قانونی هم ممنوع است."
        }
      ],
      "roleplay": {
        "titleFa": "بررسی مدارک و سوالات ایمنی قبل از تاتو",
        "titleEn": "ID Check & Health Questions",
        "turns": [
          {
            "id": "tshop-u06-r01",
            "clientEn": "I am ready to start! Do you need anything first?",
            "clientFa": "آمادهٔ شروعم! اول چیزی لازم دارید؟",
            "suggestedEn": "Yes, I need your government-issued photo ID and this consent form signed.",
            "suggestedFa": "بله، کارت شناسایی عکس‌دار دولتی و امضای این فرم رضایت را لازم دارم."
          },
          {
            "id": "tshop-u06-r02",
            "clientEn": "Here is my ID. What should I know about the form?",
            "clientFa": "این کارت شناسایی من. دربارهٔ فرم چه چیزی باید بدانم؟",
            "suggestedEn": "Please answer the health questions, initial each box, and sign at the bottom.",
            "suggestedFa": "لطفاً سوالات پزشکی را جواب بدهید، کنار هر کادر حروف اول اسمتان را بزنید و پایین را امضا کنید."
          },
          {
            "id": "tshop-u06-r03",
            "clientEn": "I have mild allergies to latex gloves.",
            "clientFa": "به دستکش لاتکس حساسیت خفیف دارم.",
            "suggestedEn": "No worries at all, I only use latex-free nitrile gloves.",
            "suggestedFa": "اصلاً نگران نباشید، من فقط از دستکش نیتریل بدون لاتکس استفاده می‌کنم."
          },
          {
            "id": "tshop-u06-r04",
            "clientEn": "Also, I got a bad sunburn on my shoulder yesterday.",
            "clientFa": "راستی، دیروز شانه‌ام بدجور آفتاب‌سوخته شد.",
            "suggestedEn": "We cannot tattoo over sunburned skin, so let us wait until it fully heals.",
            "suggestedFa": "نمی‌توانیم روی پوست آفتاب‌سوخته تاتو بزنیم، پس صبر می‌کنیم تا کاملاً خوب شود."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u06-q01",
          "promptFa": "قبل از شروع تاتو در آمریکا چه دو چیزی الزامی است؟",
          "promptEn": "What two things are required before starting a tattoo in the US?",
          "options": [
            "Valid photo ID and a signed consent form",
            "Only a phone number",
            "Only a reference photo",
            "A social media handle"
          ],
          "answer": 0,
          "explainFa": "کارت شناسایی معتبر (+۱۸) و فرم رضایت امضاشده در آمریکا قانونی و الزامی است.",
          "targetEn": "Please fill out and sign this consent form before we start.",
          "targetFa": "لطفاً قبل از شروع این فرم رضایت‌نامه را پر و امضا کنید."
        },
        {
          "id": "tshop-u06-q02",
          "promptFa": "معنی «blood thinners» چیست؟",
          "promptEn": "What are 'blood thinners'?",
          "options": [
            "داروهای رقیق‌کنندهٔ خون",
            "پمادهای پوستی",
            "رنگ‌های تاتو",
            "دستکش‌های پزشکی"
          ],
          "answer": 0,
          "explainFa": "رقیق‌کننده‌های خون باعث خونریزی بیشتر حین تاتو می‌شوند و باید حتماً پرسیده شوند.",
          "targetEn": "Are you taking any blood thinners or prescription medications?",
          "targetFa": "آیا داروی رقیق‌کنندهٔ خون یا داروی تجویزی مصرف می‌کنید؟"
        },
        {
          "id": "tshop-u06-q03",
          "promptFa": "وقتی روی فرم می‌گویی «Please initial here»، مشتری باید چه کار کند؟",
          "promptEn": "What should the client do when you say 'Please initial here'?",
          "options": [
            "حروف اول نام و نام خانوادگی‌اش را بنویسد",
            "شماره تلفنش را بنویسد",
            "تاریخ تولدش را بنویسد",
            "طرح را بکشد"
          ],
          "answer": 0,
          "explainFa": "«initial» در فرم‌های آمریکایی یعنی نوشتن حروف اول اسم برای تأیید هر بند.",
          "targetEn": "Please initial here and sign at the bottom.",
          "targetFa": "لطفاً اینجا حروف اول اسمتان را بزنید و پایین را امضا کنید."
        },
        {
          "id": "tshop-u06-q04",
          "promptFa": "اگر پوست مشتری آفتاب‌سوخته (sunburned) باشد چه باید گفت؟",
          "promptEn": "What should you say if the client's skin is sunburned?",
          "options": [
            "I cannot tattoo over sunburned skin.",
            "Sunburn makes the ink brighter.",
            "No problem, let us start right away.",
            "Just put lotion on it now."
          ],
          "answer": 0,
          "explainFa": "تاتو روی پوست آفتاب‌سوخته به پوست آسیب می‌زند و رنگ را خراب می‌کند.",
          "targetEn": "I cannot tattoo over sunburned, broken, or irritated skin.",
          "targetFa": "نمی‌توانم روی پوست آفتاب‌سوخته، زخمی یا ملتهب تاتو بزنم."
        }
      ]
    },
    {
      "id": "tshop-u07",
      "num": 7,
      "level": "A2",
      "icon": "🪑",
      "titleFa": "حین جلسه: راحتی، درد و استراحت",
      "titleEn": "During the Session: Comfort, Breaks, Pain & Positioning",
      "descFa": "چک کردن حال مشتری حین کار، تنظیم وضعیت بدن، مدیریت درد یا سرگیجه و دادن استراحت کوتاه.",
      "descEn": "Checking client comfort, positioning, managing pain or lightheadedness, and taking breaks.",
      "vocab": [
        {
          "id": "tshop-u07-v01",
          "en": "comfortable",
          "fa": "راحت",
          "exampleEn": "Are you comfortable in this position?",
          "exampleFa": "در این حالت راحت هستید؟"
        },
        {
          "id": "tshop-u07-v02",
          "en": "lightheaded",
          "fa": "سرگیجه / سیاهی رفتن چشم",
          "exampleEn": "Tell me right away if you feel dizzy or lightheaded.",
          "exampleFa": "اگر احساس سرگیجه یا ضعف کردید همان لحظه بهم بگویید."
        },
        {
          "id": "tshop-u07-v03",
          "en": "stretch the skin",
          "fa": "کشیدن پوست (برای خط صاف)",
          "exampleEn": "I am going to stretch the skin here so the line stays clean.",
          "exampleFa": "پوست این قسمت را می‌کشم تا خط کاملاً صاف دربیاید."
        },
        {
          "id": "tshop-u07-v04",
          "en": "take a break",
          "fa": "استراحت کوتاه کردن",
          "exampleEn": "Let us take a five-minute break so you can stretch your legs.",
          "exampleFa": "بیایید پنج دقیقه استراحت کنیم تا کمی پایتان را بکشید."
        },
        {
          "id": "tshop-u07-v05",
          "en": "armrest",
          "fa": "تکیه‌گاه دست (آرم‌رست)",
          "exampleEn": "Go ahead and rest your forearm flat on the armrest.",
          "exampleFa": "بفرمایید ساعدتان را صاف روی تکیه‌گاه دست بگذارید."
        },
        {
          "id": "tshop-u07-v06",
          "en": "almost done",
          "fa": "تقریباً تمام شد",
          "exampleEn": "You are doing awesome, we are almost done with the shading.",
          "exampleFa": "فوق‌العاده خوب تحمل می‌کنید، سایه‌زنی تقریباً تمام است."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u07-d01",
          "titleFa": "مراقبت از راحتی مشتری در طول جلسه",
          "titleEn": "Checking In on the Client Mid-Session",
          "lines": [
            {
              "id": "tshop-u07-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "I am going to start with one small test line so you can feel how it is.",
              "fa": "با یک خط آزمایشی کوچک شروع می‌کنم تا حسش دستتان بیاید."
            },
            {
              "id": "tshop-u07-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Oh, that is not nearly as bad as I thought!",
              "fa": "اوه، اصلاً به بدیِ چیزی که فکر می‌کردم نیست!"
            },
            {
              "id": "tshop-u07-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Great! Keep breathing nice and steady, and try to keep your arm still.",
              "fa": "عالیه! آرام و منظم نفس بکشید و سعی کنید دستتان را ثابت نگه دارید."
            },
            {
              "id": "tshop-u07-d01-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Actually, this spot near the elbow is getting a little spicy.",
              "fa": "راستش این قسمت نزدیک آرنج یک کم سوزش و دردش بیشتر شده."
            },
            {
              "id": "tshop-u07-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Yeah, near the bone is always tender. Do you want to take a quick water break?",
              "fa": "آره، نزدیک استخوان همیشه حساس‌تر است. می‌خواهید یک استراحت کوتاه برای آب بخورید؟"
            },
            {
              "id": "tshop-u07-d01-l06",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Yes please, just two minutes would help.",
              "fa": "بله لطفاً، فقط دو دقیقه خیلی کمک می‌کند."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u07-p01",
          "en": "Let me know anytime if you need a break or some water.",
          "fa": "هر وقت نیاز به استراحت یا آب داشتید بهم بگویید.",
          "tipFa": "مشتری را مطمئن می‌کند که کنترل دست خودش است."
        },
        {
          "id": "tshop-u07-p02",
          "en": "Take a deep breath in, and breathe out slowly.",
          "fa": "یک نفس عمیق بکشید و آرام بیرون بدهید.",
          "tipFa": "برای لحظه‌های حساس نزدیک استخوان یا دنده."
        },
        {
          "id": "tshop-u07-p03",
          "en": "If you feel dizzy, hot, or nauseous, tell me immediately.",
          "fa": "اگر احساس سرگیجه، گرگرفتگی یا حالت تهوع کردید فوراً بگویید.",
          "tipFa": "پیشگیری از غش کردن مشتری."
        },
        {
          "id": "tshop-u07-p04",
          "en": "Can you turn your shoulder slightly toward me?",
          "fa": "می‌توانید شانه‌تان را کمی به سمت من بچرخانید؟",
          "tipFa": "برای تنظیم زاویهٔ کار."
        },
        {
          "id": "tshop-u07-p05",
          "en": "The outline is all done; now we are moving on to shading.",
          "fa": "لاین‌گیری کاملاً تمام شد؛ حالا می‌رویم سراغ سایه‌زنی.",
          "tipFa": "دادن حس پیشرفت به مشتری در جلسه‌های طولانی."
        }
      ],
      "roleplay": {
        "titleFa": "مدیریت جلسه و راحتی مشتری",
        "titleEn": "Managing Client Comfort During the Session",
        "turns": [
          {
            "id": "tshop-u07-r01",
            "clientEn": "Where should I put my arm so it is easiest for you?",
            "clientFa": "دستم را کجا بگذارم که برای شما راحت‌تر باشد؟",
            "suggestedEn": "Go ahead and rest your forearm flat on the armrest, nice and relaxed.",
            "suggestedFa": "ساعدتان را صاف و کاملاً راحت روی تکیه‌گاه دست بگذارید."
          },
          {
            "id": "tshop-u07-r02",
            "clientEn": "Hold on, I am starting to feel a little lightheaded.",
            "clientFa": "صبر کنید، دارم کمی احساس سرگیجه می‌کنم.",
            "suggestedEn": "Let us pause right away. Lean back, drink some water, and take a break.",
            "suggestedFa": "همین الان متوقف می‌شویم. تکیه بدهید، کمی آب بنوشید و استراحت کنید."
          },
          {
            "id": "tshop-u07-r03",
            "clientEn": "Thanks, I feel much better now. How much longer do we have?",
            "clientFa": "ممنون، الان خیلی بهترم. چقدر دیگر کار داریم؟",
            "suggestedEn": "The outline is done, and we have about thirty minutes of soft shading left.",
            "suggestedFa": "خطوط اصلی تمام شده و حدود سی دقیقه سایه‌زنی نرم باقی مانده."
          },
          {
            "id": "tshop-u07-r04",
            "clientEn": "Awesome, I can definitely finish that!",
            "clientFa": "عالیه، حتماً می‌توانم تا آخرش ادامه بدهم!",
            "suggestedEn": "You are doing great! Just keep breathing steady and let me know if you need anything.",
            "suggestedFa": "عالی پیش می‌روید! فقط آرام نفس بکشید و هر چیزی لازم بود بگویید."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u07-q01",
          "promptFa": "اگر مشتری بگوید «I feel lightheaded»، یعنی چه احساسی دارد؟",
          "promptEn": "What does 'I feel lightheaded' mean?",
          "options": [
            "احساس سرگیجه و ضعف دارد",
            "احساس سرما می‌کند",
            "خیلی خوشحال است",
            "پوستش می‌خارد"
          ],
          "answer": 0,
          "explainFa": "«lightheaded» یعنی سرگیجه یا افت فشار که باید فوراً استراحت و آب و قند داد.",
          "targetEn": "Tell me right away if you feel dizzy or lightheaded.",
          "targetFa": "اگر احساس سرگیجه یا ضعف کردید همان لحظه بهم بگویید."
        },
        {
          "id": "tshop-u07-q02",
          "promptFa": "در اصطلاح محاوره‌ای تاتوشاپ آمریکا، وقتی مشتری می‌گوید «this spot is spicy»، منظورش چیست؟",
          "promptEn": "When a client says 'this spot is spicy', what do they mean?",
          "options": [
            "این نقطه درد و سوزش زیادی دارد",
            "این نقطه بی‌حس است",
            "این طرح تند و قرمز است",
            "این قسمت تمام شده"
          ],
          "answer": 0,
          "explainFa": "«spicy» اصطلاح محاوره‌ای رایج در آمریکا برای قسمت‌های پردرد تاتو است.",
          "targetEn": "Yeah, near the bone is always tender. Do you want to take a quick water break?",
          "targetFa": "آره، نزدیک استخوان همیشه حساس‌تر است. می‌خواهید یک استراحت کوتاه برای آب بخورید؟"
        },
        {
          "id": "tshop-u07-q03",
          "promptFa": "کدام جمله به مشتری می‌گوید «لاین‌گیری تمام شد، می‌رویم سراغ سایه‌زنی»؟",
          "promptEn": "How do you say the outline is finished and shading is next?",
          "options": [
            "The outline is all done; now we are moving on to shading.",
            "We are starting the stencil now.",
            "Please sign the consent form.",
            "Put the wrap on now."
          ],
          "answer": 0,
          "explainFa": "«outline» یعنی خط‌کشی دور طرح و «shading» یعنی سایه‌زنی.",
          "targetEn": "The outline is all done; now we are moving on to shading.",
          "targetFa": "لاین‌گیری کاملاً تمام شد؛ حالا می‌رویم سراغ سایه‌زنی."
        },
        {
          "id": "tshop-u07-q04",
          "promptFa": "به تکیه‌گاه مخصوص دست در تاتوشاپ چه می‌گویند؟",
          "promptEn": "What is the stand for resting the client's arm called?",
          "options": [
            "Armrest",
            "Autoclave",
            "Stencil",
            "Ointment"
          ],
          "answer": 0,
          "explainFa": "«armrest» یعنی تکیه‌گاه دست.",
          "targetEn": "Go ahead and rest your forearm flat on the armrest.",
          "targetFa": "بفرمایید ساعدتان را صاف روی تکیه‌گاه دست بگذارید."
        }
      ]
    },
    {
      "id": "tshop-u08",
      "num": 8,
      "level": "A2",
      "icon": "🧴",
      "titleFa": "مراقبت بعد از تاتو و ترمیم",
      "titleEn": "Aftercare Instructions & Touch-Ups",
      "descFa": "آموزش کامل پانسمان (سنیدرم یا سلفون)، شستشو، پماد بدون عطر، ممنوعیت آفتاب و استخر، دورهٔ ترمیم و تاچ‌آپ.",
      "descEn": "Wrap/Saniderm removal, washing, unscented lotion, avoiding sun/swimming, healing timeline, and touch-ups.",
      "vocab": [
        {
          "id": "tshop-u08-v01",
          "en": "aftercare",
          "fa": "مراقبت بعد از تاتو",
          "exampleEn": "Good aftercare is half the quality of a healed tattoo.",
          "exampleFa": "مراقبت درست بعد از کار نصف کیفیت یک تاتوی خوب است."
        },
        {
          "id": "tshop-u08-v02",
          "en": "unscented lotion",
          "fa": "لوسیون بدون عطر",
          "exampleEn": "Apply a very thin layer of unscented lotion twice a day.",
          "exampleFa": "روزی دو بار یک لایهٔ خیلی نازک لوسیون بدون عطر بزنید."
        },
        {
          "id": "tshop-u08-v03",
          "en": "pat dry",
          "fa": "با ضربهٔ آرام خشک کردن (نکشیدن)",
          "exampleEn": "Gently pat it dry with a clean paper towel.",
          "exampleFa": "به آرامی با دستمال کاغذی تمیز ضربه‌ای خشکش کنید."
        },
        {
          "id": "tshop-u08-v04",
          "en": "peeling",
          "fa": "پوسته‌پوسته شدن",
          "exampleEn": "Light peeling and itching are normal; never pick or scratch it.",
          "exampleFa": "پوسته‌ریزی و خارش خفیف طبیعی است؛ هرگز نکنیدش و نخارانید."
        },
        {
          "id": "tshop-u08-v05",
          "en": "soak",
          "fa": "خیساندن در آب (وان / استخر)",
          "exampleEn": "Do not soak the tattoo in pools, hot tubs, or baths for two weeks.",
          "exampleFa": "تا دو هفته تاتو را در استخر، جکوزی یا وان خیس نکنید."
        },
        {
          "id": "tshop-u08-v06",
          "en": "touch-up",
          "fa": "ترمیم (تاچ‌آپ)",
          "exampleEn": "Once it fully heals in four weeks, we can check if it needs a touch-up.",
          "exampleFa": "وقتی بعد از چهار هفته کامل خوب شد، چک می‌کنیم اگر نیاز به ترمیم داشت بزنیم."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u08-d01",
          "titleFa": "توضیح مراقبت‌های بعد از تاتو در پایان جلسه",
          "titleEn": "Explaining Aftercare at the End of the Session",
          "lines": [
            {
              "id": "tshop-u08-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "All finished! I put a protective bandage on it. Leave this wrap on for about three hours.",
              "fa": "کار کاملاً تمام شد! یک پانسمان محافظ رویش گذاشتم. حدود سه ساعت این پوشش را نگه دارید."
            },
            {
              "id": "tshop-u08-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Okay! How should I wash it after I take the wrap off?",
              "fa": "باشه! بعد از اینکه پوشش را باز کردم چطور بشویمش؟"
            },
            {
              "id": "tshop-u08-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Wash it gently with lukewarm water and mild unscented soap, then pat dry with a clean paper towel.",
              "fa": "به آرامی با آب ولرم و صابون ملایم بدون عطر بشویید و با دستمال کاغذی تمیز ضربه‌ای خشکش کنید."
            },
            {
              "id": "tshop-u08-d01-l04",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Put a very thin layer of unscented ointment or lotion on it—do not drown it.",
              "fa": "یک لایهٔ خیلی نازک پماد یا لوسیون بدون عطر بزنید—زیادی چربش نکنید."
            },
            {
              "id": "tshop-u08-d01-l05",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Can I go to the pool or the beach this weekend?",
              "fa": "آخر این هفته می‌توانم استخر یا ساحل بروم؟"
            },
            {
              "id": "tshop-u08-d01-l06",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "No swimming, hot tubs, or direct sun for at least two to three weeks. Showers are totally fine.",
              "fa": "تا حداقل دو تا سه هفته استخر، جکوزی و آفتاب مستقیم ممنوع است. دوش گرفتن کاملاً مشکلی ندارد."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u08-p01",
          "en": "Always wash your hands before touching your fresh tattoo.",
          "fa": "همیشه قبل از دست زدن به تاتوی تازه دست‌هایتان را بشویید.",
          "tipFa": "مهم‌ترین نکته برای جلوگیری از عفونت."
        },
        {
          "id": "tshop-u08-p02",
          "en": "Apply a very thin layer—the skin still needs to breathe.",
          "fa": "لایهٔ خیلی نازکی بزنید—پوست هنوز نیاز دارد نفس بکشد.",
          "tipFa": "پماد زیاد باعث بسته شدن منافذ و خراب شدن رنگ می‌شود."
        },
        {
          "id": "tshop-u08-p03",
          "en": "Do not pick at the scabs or pull off peeling skin.",
          "fa": "پوسته‌ها و زخم‌های ریز را نکنید و نکشید.",
          "tipFa": "کندن پوسته باعث کنده شدن جوهر می‌شود."
        },
        {
          "id": "tshop-u08-p04",
          "en": "Keep it out of direct sunlight, and use sunscreen once it is fully healed.",
          "fa": "از آفتاب مستقیم دور نگه دارید و بعد از بهبود کامل ضدآفتاب بزنید.",
          "tipFa": "آفتاب دشمن اصلی ماندگاری تاتو است."
        },
        {
          "id": "tshop-u08-p05",
          "en": "Send me a healed photo in four weeks, and your first touch-up is free within 90 days.",
          "fa": "چهار هفته دیگر عکس بهبودیافته‌اش را بفرستید؛ اولین ترمیم تا ۹۰ روز رایگان است.",
          "tipFa": "سیاست رایج و حرفه‌ای بسیاری از تاتوکارها در آمریکا."
        }
      ],
      "roleplay": {
        "titleFa": "آموزش مراقبت بعد از تاتو به مشتری",
        "titleEn": "Walking a Client Through Aftercare",
        "turns": [
          {
            "id": "tshop-u08-r01",
            "clientEn": "How long should I keep this wrap on?",
            "clientFa": "این پانسمان را چقدر باید نگه دارم؟",
            "suggestedEn": "Leave it on for about three hours, then wash it gently with lukewarm water and unscented soap.",
            "suggestedFa": "حدود سه ساعت نگه دارید، بعد به آرامی با آب ولرم و صابون بدون عطر بشویید."
          },
          {
            "id": "tshop-u08-r02",
            "clientEn": "What kind of lotion should I use?",
            "clientFa": "چه نوع لوسیونی باید استفاده کنم؟",
            "suggestedEn": "Use a mild unscented lotion in a very thin layer twice a day.",
            "suggestedFa": "از لوسیون ملایم بدون عطر در یک لایهٔ خیلی نازک روزی دو بار استفاده کنید."
          },
          {
            "id": "tshop-u08-r03",
            "clientEn": "Is it normal if it starts peeling and itching next week?",
            "clientFa": "اگر هفتهٔ آینده شروع به پوسته‌ریزی و خارش کرد طبیعی است؟",
            "suggestedEn": "Yes, light peeling is totally normal. Just do not scratch or pick at it.",
            "suggestedFa": "بله، پوسته‌ریزی خفیف کاملاً طبیعی است. فقط نخارانیدش و پوسته‌ها را نکنید."
          },
          {
            "id": "tshop-u08-r04",
            "clientEn": "What if a tiny spot fades while healing?",
            "clientFa": "اگر یک نقطهٔ کوچک موقع خوب شدن کمرنگ شد چه؟",
            "suggestedEn": "No problem! Once it is fully healed in four weeks, come back for a quick touch-up.",
            "suggestedFa": "مشکلی نیست! وقتی چهار هفته دیگر کامل خوب شد، برای یک ترمیم سریع بیایید."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u08-q01",
          "promptFa": "بعد از شستن تاتوی تازه، چطور باید آن را خشک کرد؟",
          "promptEn": "How should a client dry a fresh tattoo after washing?",
          "options": [
            "Gently pat dry with a clean paper towel",
            "Rub hard with a bath towel",
            "Use a hot hair dryer",
            "Leave it soaking wet"
          ],
          "answer": 0,
          "explainFa": "«pat dry» یعنی با ضربهٔ ملایم دستمال کاغذی تمیز خشک کردن تا پوست تحریک نشود.",
          "targetEn": "Gently pat it dry with a clean paper towel.",
          "targetFa": "به آرامی با دستمال کاغذی تمیز ضربه‌ای خشکش کنید."
        },
        {
          "id": "tshop-u08-q02",
          "promptFa": "کدام نوع لوسیون برای مراقبت بعد از تاتو مناسب است؟",
          "promptEn": "What kind of lotion is recommended for tattoo aftercare?",
          "options": [
            "Unscented lotion in a very thin layer",
            "Heavy perfumed body butter",
            "Sunscreen on day one",
            "Alcohol-based gel"
          ],
          "answer": 0,
          "explainFa": "لوسیون بدون عطر (unscented) و در لایهٔ خیلی نازک.",
          "targetEn": "Apply a very thin layer of unscented lotion twice a day.",
          "targetFa": "روزی دو بار یک لایهٔ خیلی نازک لوسیون بدون عطر بزنید."
        },
        {
          "id": "tshop-u08-q03",
          "promptFa": "معنی «Do not soak the tattoo for two weeks» چیست؟",
          "promptEn": "What does 'Do not soak the tattoo for two weeks' mean?",
          "options": [
            "تا دو هفته در استخر، وان یا جکوزی نروید",
            "تا دو هفته اصلاً دوش نگیرید",
            "تا دو هفته آب ننوشید",
            "تا دو هفته دستتان را نشویید"
          ],
          "answer": 0,
          "explainFa": "دوش کوتاه اشکال ندارد، اما خیساندن (soak) در وان و استخر ممنوع است.",
          "targetEn": "Do not soak the tattoo in pools, hot tubs, or baths for two weeks.",
          "targetFa": "تا دو هفته تاتو را در استخر، جکوزی یا وان خیس نکنید."
        },
        {
          "id": "tshop-u08-q04",
          "promptFa": "اصطلاح «touch-up» در تاتو به چه معناست؟",
          "promptEn": "What is a 'touch-up' in tattooing?",
          "options": [
            "ترمیم نقاط کمرنگ بعد از بهبود کامل",
            "پاک کردن کامل تاتو",
            "طراحی اولیه روی کاغذ",
            "گرفتن بیعانه"
          ],
          "answer": 0,
          "explainFa": "«touch-up» یعنی ترمیم و شارژ رنگ بعد از خوب شدن پوست.",
          "targetEn": "Once it fully heals in four weeks, we can check if it needs a touch-up.",
          "targetFa": "وقتی بعد از چهار هفته کامل خوب شد، چک می‌کنیم اگر نیاز به ترمیم داشت بزنیم."
        }
      ]
    },
    {
      "id": "tshop-u09",
      "num": 9,
      "level": "B1",
      "icon": "🤝",
      "titleFa": "برخورد محترمانه با مشتری ناراضی و نه گفتن",
      "titleEn": "Handling Difficult Clients Politely & Saying No",
      "descFa": "چطور محترمانه به درخواست‌های غیرممکن یا تخفیف‌های غیرمنطقی نه بگویی و سوءتفاهم‌ها را با آرامش حل کنی.",
      "descEn": "Politely declining unsafe requests, standing firm on pricing, and calming unhappy clients professionally.",
      "vocab": [
        {
          "id": "tshop-u09-v01",
          "en": "realistic expectations",
          "fa": "انتظارات واقع‌بینانه",
          "exampleEn": "I want to be honest and set realistic expectations for this cover-up.",
          "exampleFa": "می‌خواهم صادق باشم و انتظارات واقع‌بینانه برای این کاورآپ بدهم."
        },
        {
          "id": "tshop-u09-v02",
          "en": "copy another artist",
          "fa": "کپی کردن کار تاتوکار دیگر",
          "exampleEn": "I do not copy other artists' custom work, but I can design something inspired by it.",
          "exampleFa": "کار اختصاصی تاتوکارهای دیگر را کپی نمی‌کنم، اما می‌توانم طرحی با الهام از آن بکشم."
        },
        {
          "id": "tshop-u09-v03",
          "en": "firm on my rates",
          "fa": "ثابت بودن روی قیمت‌ها",
          "exampleEn": "I appreciate you asking, but I stay firm on my rates.",
          "exampleFa": "ممنون که پرسیدید، اما قیمت‌های من ثابت است."
        },
        {
          "id": "tshop-u09-v04",
          "en": "fade quickly",
          "fa": "سریع کمرنگ شدن",
          "exampleEn": "Finger and palm tattoos fade quickly and often need touch-ups.",
          "exampleFa": "تاتوهای انگشت و کف دست سریع کمرنگ می‌شوند و اغلب نیاز به ترمیم دارند."
        },
        {
          "id": "tshop-u09-v05",
          "en": "not my specialty",
          "fa": "تخصص من نیست",
          "exampleEn": "That style is not my specialty, so I can recommend another artist here.",
          "exampleFa": "آن سبک تخصص من نیست، پس می‌توانم تاتوکار دیگری همین‌جا معرفی کنم."
        },
        {
          "id": "tshop-u09-v06",
          "en": "make it right",
          "fa": "جبران کردن / درست کردن مشکل",
          "exampleEn": "Let me look at it healed, and we will figure out how to make it right.",
          "exampleFa": "بگذارید بعد از خوب شدن ببینمش تا ببینیم چطور درستش کنیم."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u09-d01",
          "titleFa": "پاسخ محترمانه به درخواست تخفیف و کپی طرح",
          "titleEn": "Politely Declining a Discount & Direct Copy",
          "lines": [
            {
              "id": "tshop-u09-d01-l01",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Hey, my friend got this exact tattoo from another shop. Can you copy it for half the price?",
              "fa": "هی، دوستم دقیقاً همین تاتو را جای دیگری زده. می‌توانی با نصف قیمت دقیقاً کپی‌اش کنی؟"
            },
            {
              "id": "tshop-u09-d01-l02",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "I appreciate you coming in, man. I do not copy another artist's custom piece, because you deserve something unique.",
              "fa": "ممنون که آمدی رفیق. من کار اختصاصی تاتوکار دیگر را کپی نمی‌کنم، چون تو لایق یک طرح منحصربه‌فردی."
            },
            {
              "id": "tshop-u09-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "As for pricing, I stay firm on my rates because of the quality and sterile materials we use.",
              "fa": "دربارهٔ قیمت هم روی نرخم ثابت می‌مانم به‌خاطر کیفیت و لوازم استریلی که استفاده می‌کنیم."
            },
            {
              "id": "tshop-u09-d01-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "m",
              "en": "Okay, I respect that. Could we work within my budget if we adjust the size?",
              "fa": "باشه، بهش احترام می‌گذارم. اگر اندازه را تغییر بدهیم می‌شود با بودجهٔ من هماهنگش کرد؟"
            },
            {
              "id": "tshop-u09-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "For sure! Tell me your budget and we can design a great custom piece that fits it.",
              "fa": "حتماً! بودجه‌ات را بگو تا یک طرح اختصاصی عالی متناسب با آن طراحی کنیم."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u09-p01",
          "en": "I want to be upfront with you so there are no surprises later.",
          "fa": "می‌خواهم از اول با شما روراست باشم تا بعداً غافلگیر نشوید.",
          "tipFa": "عالی برای شروع یک توضیح صادقانه."
        },
        {
          "id": "tshop-u09-p02",
          "en": "I do not do face or neck tattoos on first-time clients.",
          "fa": "برای مشتریانی که اولین تاتویشان است، روی صورت یا گردن کار نمی‌کنم.",
          "tipFa": "خط قرمز اخلاقی رایج در تاتوشاپ‌های حرفه‌ای آمریکا."
        },
        {
          "id": "tshop-u09-p03",
          "en": "Let us find a design that fits your budget without cutting corners on quality.",
          "fa": "بیایید طرحی پیدا کنیم که با بودجهٔ شما جور باشد بدون اینکه از کیفیت کم بگذاریم.",
          "tipFa": "«cutting corners» یعنی کم گذاشتن از کیفیت."
        },
        {
          "id": "tshop-u09-p04",
          "en": "I hear your concern—let me take a close look and see what we can do.",
          "fa": "نگرانی شما را می‌فهمم—بگذارید از نزدیک ببینم و ببینیم چه کاری می‌توانیم انجام بدهیم.",
          "tipFa": "آرام کردن مشتری ناراضی بدون حالت تدافعی."
        },
        {
          "id": "tshop-u09-p05",
          "en": "I think another artist in our shop would be a better match for this style.",
          "fa": "فکر می‌کنم تاتوکار دیگری در مغازهٔ ما برای این سبک گزینهٔ بهتری باشد.",
          "tipFa": "نه گفتن حرفه‌ای و همدلانه."
        }
      ],
      "roleplay": {
        "titleFa": "نه گفتن محترمانه به درخواست‌های سخت",
        "titleEn": "Saying No Politely & Setting Boundaries",
        "turns": [
          {
            "id": "tshop-u09-r01",
            "clientEn": "Can you copy this exact Instagram tattoo line for line?",
            "clientFa": "می‌توانید دقیقاً همین تاتوی اینستاگرام را خط‌به‌خط کپی کنید؟",
            "suggestedEn": "I do not copy other artists' work, but I can create a custom design inspired by it.",
            "suggestedFa": "کار تاتوکارهای دیگر را کپی نمی‌کنم، اما می‌توانم با الهام از آن یک طرح اختصاصی برایتان بکشم."
          },
          {
            "id": "tshop-u09-r02",
            "clientEn": "My friend said he can do it for fifty dollars. Can you match that?",
            "clientFa": "دوستم گفت با پنجاه دلار می‌زند. شما هم همین قیمت می‌زنید؟",
            "suggestedEn": "I stay firm on my rates because we use medical-grade sterile equipment and professional quality.",
            "suggestedFa": "من روی قیمت‌هایم ثابت می‌مانم چون از تجهیزات استریل پزشکی و کیفیت حرفه‌ای استفاده می‌کنیم."
          },
          {
            "id": "tshop-u09-r03",
            "clientEn": "I want a super detailed portrait on the side of my finger.",
            "clientFa": "یک پرترهٔ خیلی پرجزئیات روی کنارهٔ انگشتم می‌خواهم.",
            "suggestedEn": "I want to be honest—finger tattoos fade and blur fast, so a portrait will not hold well there.",
            "suggestedFa": "می‌خواهم صادق باشم—تاتوی انگشت سریع کمرنگ و محو می‌شود، پس پرتره آنجا خوب نمی‌ماند."
          },
          {
            "id": "tshop-u09-r04",
            "clientEn": "Okay, I appreciate your honesty! Where would you suggest instead?",
            "clientFa": "باشه، از صداقتتان ممنونم! به جایش کجا را پیشنهاد می‌کنید؟",
            "suggestedEn": "Your forearm or upper arm would hold all those portrait details beautifully.",
            "suggestedFa": "ساعد یا بازویتان همهٔ آن جزئیات پرتره را به زیبایی نگه می‌دارد."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u09-q01",
          "promptFa": "مشتری می‌خواهد دقیقاً کار یک تاتوکار دیگر را کپی کنی. حرفه‌ای‌ترین پاسخ چیست؟",
          "promptEn": "A client asks you to copy another artist's tattoo exactly. Best reply?",
          "options": [
            "I do not copy other artists' work, but I can design something custom inspired by it.",
            "Sure, I copy everything.",
            "Get out of my shop.",
            "That artist is terrible anyway."
          ],
          "answer": 0,
          "explainFa": "حفظ احترام حرفه‌ای در حالی که راه‌حل بهتر (طرح اختصاصی) پیشنهاد می‌دهی.",
          "targetEn": "I do not copy other artists' custom work, but I can design something inspired by it.",
          "targetFa": "کار اختصاصی تاتوکارهای دیگر را کپی نمی‌کنم، اما می‌توانم طرحی با الهام از آن بکشم."
        },
        {
          "id": "tshop-u09-q02",
          "promptFa": "معنی اصطلاح «without cutting corners» چیست؟",
          "promptEn": "What does 'without cutting corners' mean?",
          "options": [
            "بدون کم گذاشتن از کیفیت و استاندارد",
            "بدون بریدن کاغذ استنسیل",
            "بدون سایه‌زنی",
            "بدون بیعانه"
          ],
          "answer": 0,
          "explainFa": "«cut corners» یعنی کار را سرسری انجام دادن برای صرفه‌جویی در وقت یا هزینه.",
          "targetEn": "Let us find a design that fits your budget without cutting corners on quality.",
          "targetFa": "بیایید طرحی پیدا کنیم که با بودجهٔ شما جور باشد بدون اینکه از کیفیت کم بگذاریم."
        },
        {
          "id": "tshop-u09-q03",
          "promptFa": "وقتی می‌گویی «I stay firm on my rates»، منظورت چیست؟",
          "promptEn": "What does 'I stay firm on my rates' mean?",
          "options": [
            "قیمت‌هایم ثابت است و تخفیف نمی‌دهم",
            "قیمت‌هایم را هر روز عوض می‌کنم",
            "رایگان کار می‌کنم",
            "هنوز قیمت ندارم"
          ],
          "answer": 0,
          "explainFa": "«stay firm» یعنی محکم و ثابت ماندن روی نرخ خودت با لحن مودبانه.",
          "targetEn": "I appreciate you asking, but I stay firm on my rates.",
          "targetFa": "ممنون که پرسیدید، اما قیمت‌های من ثابت است."
        },
        {
          "id": "tshop-u09-q04",
          "promptFa": "چرا به مشتری می‌گویند «finger tattoos fade quickly»؟",
          "promptEn": "Why do artists warn clients that 'finger tattoos fade quickly'?",
          "options": [
            "چون پوست انگشت سریع‌تر رنگ را از دست می‌دهد و کمرنگ می‌شود",
            "چون جوهر انگشت گران‌تر است",
            "چون انگشت نیازی به مراقبت ندارد",
            "چون انگشت سریع‌تر خشک می‌شود"
          ],
          "answer": 0,
          "explainFa": "دادن انتظار واقع‌بینانه قبل از کار از نارضایتی بعدی جلوگیری می‌کند.",
          "targetEn": "Finger and palm tattoos fade quickly and often need touch-ups.",
          "targetFa": "تاتوهای انگشت و کف دست سریع کمرنگ می‌شوند و اغلب نیاز به ترمیم دارند."
        }
      ]
    },
    {
      "id": "tshop-u10",
      "num": 10,
      "level": "B1",
      "icon": "🧼",
      "titleFa": "بهداشت، ایمنی و ابزار استریل",
      "titleEn": "Hygiene, Safety & Sterile Equipment",
      "descFa": "واژگان ضروری بهداشت و استانداردهای ادارهٔ سلامت آمریکا: سوزن یکبارمصرف، دستکش نیتریل، اتوکلاو، سطل شارپس و ضدعفونی.",
      "descEn": "Essential US health-department vocabulary: single-use needles, nitrile gloves, autoclave, sharps container, and barrier film.",
      "vocab": [
        {
          "id": "tshop-u10-v01",
          "en": "single-use needles",
          "fa": "سوزن‌های یکبارمصرف",
          "exampleEn": "Every needle cartridge is sterile and single-use, opened right in front of you.",
          "exampleFa": "هر کارتریج سوزن استریل و یکبارمصرف است و دقیقاً جلوی چشم خودتان باز می‌شود."
        },
        {
          "id": "tshop-u10-v02",
          "en": "sharps container",
          "fa": "سطل زبالهٔ نوک‌تیز (سیفتی‌باکس)",
          "exampleEn": "Used needles go straight into the biohazard sharps container.",
          "exampleFa": "سوزن‌های استفاده‌شده مستقیم داخل سیفتی‌باکس زبالهٔ عفونی می‌روند."
        },
        {
          "id": "tshop-u10-v03",
          "en": "cross-contamination",
          "fa": "آلودگی متقاطع",
          "exampleEn": "We wrap every surface with barrier film to prevent cross-contamination.",
          "exampleFa": "همهٔ سطوح را با نایلون محافظ می‌پوشانیم تا از آلودگی متقاطع جلوگیری شود."
        },
        {
          "id": "tshop-u10-v04",
          "en": "autoclave",
          "fa": "اتوکلاو (دستگاه استریل بخار)",
          "exampleEn": "All reusable metal tools are sterilized in a hospital-grade autoclave.",
          "exampleFa": "همهٔ ابزارهای فلزی چندبارمصرف در اتوکلاو بیمارستانی استریل می‌شوند."
        },
        {
          "id": "tshop-u10-v05",
          "en": "bloodborne pathogens",
          "fa": "عوامل بیماری‌زای منتقله از خون",
          "exampleEn": "Every artist here is certified in bloodborne pathogens safety.",
          "exampleFa": "همهٔ تاتوکارهای اینجا گواهی ایمنی بیماری‌های منتقله از خون دارند."
        },
        {
          "id": "tshop-u10-v06",
          "en": "disinfect",
          "fa": "ضدعفونی کردن",
          "exampleEn": "I disinfect the entire station before and after every single client.",
          "exampleFa": "کل ایستگاه کار را قبل و بعد از هر مشتری کاملاً ضدعفونی می‌کنم."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u10-d01",
          "titleFa": "اطمینان دادن به مشتری دربارهٔ بهداشت و استریل بودن لوازم",
          "titleEn": "Reassuring a Client About Hygiene & Sterilization",
          "lines": [
            {
              "id": "tshop-u10-d01-l01",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Can I ask how you guys sterilize your equipment? I am really careful about hygiene.",
              "fa": "می‌شود بپرسم ابزارتان را چطور استریل می‌کنید؟ من روی بهداشت خیلی حساسم."
            },
            {
              "id": "tshop-u10-d01-l02",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "I am glad you asked! Safety is our number one priority here.",
              "fa": "خوشحالم که پرسیدید! ایمنی اولویت شمارهٔ یک ما در اینجاست."
            },
            {
              "id": "tshop-u10-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "All of our needles and ink caps are brand-new, single-use, and sealed. I will open them right in front of you.",
              "fa": "همهٔ سوزن‌ها و کاپ‌های رنگ کاملاً نو، یکبارمصرف و پلمپ هستند. دقیقاً جلوی چشم خودتان بازشان می‌کنم."
            },
            {
              "id": "tshop-u10-d01-l04",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "That is super reassuring. What about the chair and the machine?",
              "fa": "این خیلی خیال‌آرام‌کن است. صندلی و دستگاه چطور؟"
            },
            {
              "id": "tshop-u10-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "We wipe everything down with hospital-grade disinfectant and wrap the machine and cables in fresh barrier film.",
              "fa": "همه‌چیز را با ضدعفونی‌کنندهٔ بیمارستانی پاک می‌کنیم و دستگاه و کابل‌ها را با کاور محافظ تازه می‌پوشانیم."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u10-p01",
          "en": "Watch me open these sealed, single-use needle cartridges.",
          "fa": "ببینید این کارتریج‌های سوزن پلمپ و یکبارمصرف را همین الان باز می‌کنم.",
          "tipFa": "باز کردن سوزن جلوی مشتری استاندارد طلایی در آمریکاست."
        },
        {
          "id": "tshop-u10-p02",
          "en": "I always change my nitrile gloves whenever I touch anything outside the sterile area.",
          "fa": "هر وقت به چیزی بیرون از محدودهٔ استریل دست بزنم، فوراً دستکش نیتریلم را عوض می‌کنم.",
          "tipFa": "مهم برای جلوگیری از آلودگی متقاطع."
        },
        {
          "id": "tshop-u10-p03",
          "en": "I am certified in bloodborne pathogens and follow Texas health department rules.",
          "fa": "من گواهی ایمنی خون دارم و قوانین ادارهٔ بهداشت تگزاس را رعایت می‌کنم.",
          "tipFa": "در تگزاس و هیوستون، گواهی BBP برای هر تاتوکار الزامی است."
        },
        {
          "id": "tshop-u10-p04",
          "en": "We clean the skin with green soap and alcohol before placing the stencil.",
          "fa": "قبل از زدن استنسیل، پوست را با گرین‌سوپ و الکل تمیز می‌کنیم.",
          "tipFa": "«green soap» صابون ضدعفونی استاندارد تاتوشاپ‌هاست."
        },
        {
          "id": "tshop-u10-p05",
          "en": "Every single disposable item goes into biohazard waste right after the session.",
          "fa": "همهٔ لوازم یکبارمصرف بلافاصله بعد از جلسه داخل سطل زبالهٔ عفونی می‌روند.",
          "tipFa": "«biohazard waste» یعنی زبالهٔ عفونی پزشکی."
        }
      ],
      "roleplay": {
        "titleFa": "توضیح استانداردهای بهداشتی به مشتری و بازرس",
        "titleEn": "Explaining Hygiene Standards",
        "turns": [
          {
            "id": "tshop-u10-r01",
            "clientEn": "Are the needles brand new for every client?",
            "clientFa": "آیا سوزن‌ها برای هر مشتری کاملاً نو هستند؟",
            "suggestedEn": "Yes, every needle is sterile, sealed, and single-use, and I open it right in front of you.",
            "suggestedFa": "بله، هر سوزن استریل، پلمپ و یکبارمصرف است و دقیقاً جلوی خودتان بازش می‌کنم."
          },
          {
            "id": "tshop-u10-r02",
            "clientEn": "How do you prevent cross-contamination during the tattoo?",
            "clientFa": "حین تاتو چطور از آلودگی متقاطع جلوگیری می‌کنید؟",
            "suggestedEn": "I wrap the machine and station in barrier film and change my nitrile gloves whenever needed.",
            "suggestedFa": "دستگاه و میز را با کاور محافظ می‌پوشانم و هر وقت لازم باشد دستکش نیتریلم را عوض می‌کنم."
          },
          {
            "id": "tshop-u10-r03",
            "clientEn": "Where do the used needles go when we finish?",
            "clientFa": "وقتی کار تمام شد سوزن‌های استفاده‌شده کجا می‌روند؟",
            "suggestedEn": "They go straight into the locked biohazard sharps container.",
            "suggestedFa": "مستقیم داخل سیفتی‌باکس قفل‌دار زبالهٔ عفونی می‌روند."
          },
          {
            "id": "tshop-u10-r04",
            "clientEn": "Do you have a health and safety certification?",
            "clientFa": "آیا گواهی بهداشت و ایمنی دارید؟",
            "suggestedEn": "Yes, I am certified in bloodborne pathogens and follow all state health rules.",
            "suggestedFa": "بله، گواهی ایمنی بیماری‌های خونی دارم و همهٔ قوانین بهداشتی ایالت را رعایت می‌کنم."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u10-q01",
          "promptFa": "سوزن‌های استفاده‌شده دقیقاً باید کجا انداخته شوند؟",
          "promptEn": "Where must used tattoo needles be disposed of?",
          "options": [
            "In the biohazard sharps container",
            "In the regular trash can",
            "In the sink",
            "Back in the drawer"
          ],
          "answer": 0,
          "explainFa": "«sharps container» سطل مخصوص زباله‌های نوک‌تیز و عفونی است.",
          "targetEn": "Used needles go straight into the biohazard sharps container.",
          "targetFa": "سوزن‌های استفاده‌شده مستقیم داخل سیفتی‌باکس زبالهٔ عفونی می‌روند."
        },
        {
          "id": "tshop-u10-q02",
          "promptFa": "معنی «cross-contamination» چیست؟",
          "promptEn": "What does 'cross-contamination' mean?",
          "options": [
            "آلودگی متقاطع (انتقال آلودگی از یک سطح به سطح دیگر)",
            "مخلوط کردن دو رنگ جوهر",
            "کشیدن استنسیل روی پوست",
            "جابه‌جا کردن نوبت"
          ],
          "answer": 0,
          "explainFa": "جلوگیری از آلودگی متقاطع مهم‌ترین اصل بهداشت در تاتوشاپ است.",
          "targetEn": "We wrap every surface with barrier film to prevent cross-contamination.",
          "targetFa": "همهٔ سطوح را با نایلون محافظ می‌پوشانیم تا از آلودگی متقاطع جلوگیری شود."
        },
        {
          "id": "tshop-u10-q03",
          "promptFa": "گواهی «bloodborne pathogens» مربوط به چیست؟",
          "promptEn": "What is the 'bloodborne pathogens' certification about?",
          "options": [
            "ایمنی در برابر بیماری‌های منتقله از طریق خون",
            "طراحی دیجیتال روی آیپد",
            "حسابداری مغازه",
            "عکاسی برای اینستاگرام"
          ],
          "answer": 0,
          "explainFa": "این گواهی (BBP) برای کار در تاتوشاپ‌های آمریکا ضروری است.",
          "targetEn": "Every artist here is certified in bloodborne pathogens safety.",
          "targetFa": "همهٔ تاتوکارهای اینجا گواهی ایمنی بیماری‌های منتقله از خون دارند."
        },
        {
          "id": "tshop-u10-q04",
          "promptFa": "کدام نوع دستکش بدون لاتکس در تاتوشاپ‌های آمریکا استاندارد است؟",
          "promptEn": "Which latex-free gloves are standard in US tattoo shops?",
          "options": [
            "Nitrile gloves",
            "Wool gloves",
            "Cotton gloves",
            "Plastic bags"
          ],
          "answer": 0,
          "explainFa": "دستکش نیتریل (nitrile gloves) ضدحساسیت و مقاوم است.",
          "targetEn": "I always change my nitrile gloves whenever I touch anything outside the sterile area.",
          "targetFa": "هر وقت به چیزی بیرون از محدودهٔ استریل دست بزنم، فوراً دستکش نیتریلم را عوض می‌کنم."
        }
      ]
    },
    {
      "id": "tshop-u11",
      "num": 11,
      "level": "B1",
      "icon": "🏆",
      "titleFa": "مصاحبهٔ کاری در تاتوشاپ و معرفی پورتفولیو",
      "titleEn": "Job Interview at a Tattoo Shop, Portfolio & Sponsorship",
      "descFa": "معرفی تجربهٔ کاری، سبک تخصصی، افتخارات جشنواره‌ها (آلانیا ۲۰۲۱ و مارماریس ۲۰۲۳)، همکاری به‌عنوان تاتوکار ثابت و بحث ویزا و اسپانسرشیپ.",
      "descEn": "Presenting your portfolio, experience, festival awards (Alanya 2021 3rd place, Marmaris 2023), resident artist terms, and visa sponsorship.",
      "vocab": [
        {
          "id": "tshop-u11-v01",
          "en": "resident artist",
          "fa": "تاتوکار ثابت استودیو",
          "exampleEn": "I am looking for a full-time resident artist position in Houston.",
          "exampleFa": "به دنبال موقعیت تاتوکار ثابت تمام‌وقت در هیوستون هستم."
        },
        {
          "id": "tshop-u11-v02",
          "en": "portfolio",
          "fa": "پورتفولیو (مجموعه نمونه‌کار)",
          "exampleEn": "Here is my portfolio showing both fresh and healed pieces.",
          "exampleFa": "این پورتفولیوی من است که هم کارهای تازه و هم بهبودیافته را نشان می‌دهد."
        },
        {
          "id": "tshop-u11-v03",
          "en": "booth rent / percentage split",
          "fa": "اجارهٔ صندلی / درصدی کار کردن",
          "exampleEn": "Does your shop work on booth rent or a percentage split?",
          "exampleFa": "استودیوی شما به صورت اجارهٔ صندلی کار می‌کند یا درصدی؟"
        },
        {
          "id": "tshop-u11-v04",
          "en": "international tattoo festival",
          "fa": "جشنوارهٔ بین‌المللی تاتو",
          "exampleEn": "I placed third at the Alanya festival in 2021 and competed at Marmaris in 2023.",
          "exampleFa": "در جشنوارهٔ آلانیا ۲۰۲۱ مقام سوم آوردم و در مارماریس ۲۰۲۳ هم شرکت کردم."
        },
        {
          "id": "tshop-u11-v05",
          "en": "work visa sponsorship",
          "fa": "اسپانسرشیپ ویزای کاری",
          "exampleEn": "I am currently relocating and would need work visa sponsorship.",
          "exampleFa": "الان در حال برنامه‌ریزی برای مهاجرتم و به اسپانسرشیپ ویزای کاری نیاز دارم."
        },
        {
          "id": "tshop-u11-v06",
          "en": "healed work",
          "fa": "کار بهبودیافته (هیل‌شده)",
          "exampleEn": "Healed photos show how cleanly the shading settles into the skin.",
          "exampleFa": "عکس‌های بهبودیافته نشان می‌دهند سایه‌ها چقدر تمیز در پوست می‌نشینند."
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u11-d01",
          "titleFa": "مصاحبهٔ آنلاین با صاحب تاتوشاپ در هیوستون",
          "titleEn": "Interview with a Tattoo Shop Owner in Houston",
          "lines": [
            {
              "id": "tshop-u11-d01-l01",
              "sp": "Shop Owner",
              "spFa": "صاحب مغازه",
              "gender": "m",
              "en": "Thanks for sending your portfolio, Peyman! Tell me a little about your background and style.",
              "fa": "ممنون که پورتفولیویت را فرستادی پیمان! کمی دربارهٔ سابقه و سبکت بگو."
            },
            {
              "id": "tshop-u11-d01-l02",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Thank you for your time! I specialize in detailed black and grey realism and custom pieces.",
              "fa": "ممنون بابت وقتتان! تخصص من رئالیسم سیاه و سایهٔ پرجزئیات و طرح‌های اختصاصی است."
            },
            {
              "id": "tshop-u11-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "I also placed third at the Alanya tattoo convention in 2021 and participated in the Marmaris International Tattoo Festival in 2023.",
              "fa": "همچنین در فستیوال تاتوی آلانیا ۲۰۲۱ مقام سوم آوردم و در سومین جشنوارهٔ بین‌المللی تاتوی مارماریس ۲۰۲۳ شرکت کردم."
            },
            {
              "id": "tshop-u11-d01-l04",
              "sp": "Shop Owner",
              "spFa": "صاحب مغازه",
              "gender": "m",
              "en": "Impressive! Your healed work looks very clean. What kind of setup are you looking for?",
              "fa": "تحسین‌برانگیزه! کارهای بهبودیافته‌ات خیلی تمیز است. دنبال چه نوع همکاری هستی؟"
            },
            {
              "id": "tshop-u11-d01-l05",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "I am looking for a long-term resident artist role, and I would love to discuss work visa sponsorship options if we are a good fit.",
              "fa": "دنبال همکاری بلندمدت به‌عنوان تاتوکار ثابت هستم و اگر برای هم مناسب بودیم، خوشحال می‌شوم دربارهٔ گزینه‌های اسپانسرشیپ ویزای کاری صحبت کنیم."
            },
            {
              "id": "tshop-u11-d01-l06",
              "sp": "Shop Owner",
              "spFa": "صاحب مغازه",
              "gender": "m",
              "en": "I appreciate you being upfront. Let us talk through the details and how our shop operates.",
              "fa": "از روراستی‌ات ممنونم. بیایید دربارهٔ جزئیات و نحوهٔ کار استودیوی ما صحبت کنیم."
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u11-p01",
          "en": "My English is still improving, so please let me know if you need me to repeat anything.",
          "fa": "انگلیسی من هنوز در حال پیشرفت است، پس اگر نیاز بود چیزی را تکرار کنم لطفاً بگویید.",
          "tipFa": "صداقت با اعتمادبه‌نفس همیشه تأثیر مثبت می‌گذارد."
        },
        {
          "id": "tshop-u11-p02",
          "en": "I placed third at Alanya in 2021 and competed at the Marmaris International Tattoo Festival in 2023.",
          "fa": "در آلانیا ۲۰۲۱ مقام سوم آوردم و در جشنوارهٔ بین‌المللی تاتوی مارماریس ۲۰۲۳ شرکت کردم.",
          "tipFa": "افتخار واقعی خودت برای مصاحبه و ایمیل کاری."
        },
        {
          "id": "tshop-u11-p03",
          "en": "I am reliable, clean, punctual, and respectful with clients and teammates.",
          "fa": "من قابل اعتماد، تمیز، وقت‌شناس و محترمانه با مشتریان و همکارانم رفتار می‌کنم.",
          "tipFa": "دقیقاً ویژگی‌هایی که صاحب تاتوشاپ آمریکایی دنبالشان است."
        },
        {
          "id": "tshop-u11-p04",
          "en": "How does your shop handle booking, supplies, and commission split?",
          "fa": "استودیوی شما نوبت‌دهی، لوازم مصرفی و درصد همکاری را چطور مدیریت می‌کند؟",
          "tipFa": "سوال هوشمندانه و حرفه‌ای در مصاحبه."
        },
        {
          "id": "tshop-u11-p05",
          "en": "I am committed to building a long-term career and clientele in Houston.",
          "fa": "من متعهد هستم که یک مسیر شغلی بلندمدت و مشتریان ثابت در هیوستون بسازم.",
          "tipFa": "نشان می‌دهد دنبال کار جدی و ماندگار هستی."
        }
      ],
      "roleplay": {
        "titleFa": "شبیه‌سازی مصاحبه با صاحب تاتوشاپ در آمریکا",
        "titleEn": "Mock Interview with a US Shop Owner",
        "turns": [
          {
            "id": "tshop-u11-r01",
            "clientEn": "So Peyman, what styles of tattooing are you strongest in?",
            "clientFa": "خب پیمان، در چه سبک‌هایی از تاتو قوی‌تر هستی؟",
            "suggestedEn": "I specialize in black and grey realism, fine detail, and custom designs.",
            "suggestedFa": "تخصص من رئالیسم سیاه و سایه، جزئیات ظریف و طرح‌های اختصاصی است."
          },
          {
            "id": "tshop-u11-r02",
            "clientEn": "Have you competed in any tattoo conventions or festivals?",
            "clientFa": "آیا در جشنواره یا مسابقات تاتو هم شرکت کرده‌ای؟",
            "suggestedEn": "Yes, I placed third at Alanya in 2021 and participated at Marmaris in 2023.",
            "suggestedFa": "بله، در آلانیا ۲۰۲۱ سوم شدم و در مارماریس ۲۰۲۳ هم شرکت کردم."
          },
          {
            "id": "tshop-u11-r03",
            "clientEn": "What makes you a good fit for a busy American shop?",
            "clientFa": "چه چیزی تو را گزینهٔ خوبی برای یک تاتوشاپ شلوغ آمریکایی می‌کند؟",
            "suggestedEn": "I am punctual, strict about hygiene, and very patient with every client.",
            "suggestedFa": "من وقت‌شناسم، روی بهداشت سخت‌گیرم و با هر مشتری بسیار باحوصله رفتار می‌کنم."
          },
          {
            "id": "tshop-u11-r04",
            "clientEn": "Do you have any questions for me about the shop?",
            "clientFa": "سوالی از من دربارهٔ استودیو داری؟",
            "suggestedEn": "Yes, do you work on booth rent or percentage split, and are you open to visa sponsorship?",
            "suggestedFa": "بله، به صورت اجارهٔ صندلی کار می‌کنید یا درصدی، و آیا امکان اسپانسرشیپ ویزا دارید؟"
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u11-q01",
          "promptFa": "در تاتوشاپ‌های آمریکا، دو مدل رایج همکاری مالی چیست؟",
          "promptEn": "What are the two common financial arrangements in US tattoo shops?",
          "options": [
            "Booth rent or percentage split",
            "Only free work",
            "Daily lottery",
            "Unpaid trial forever"
          ],
          "answer": 0,
          "explainFa": "تاتوکارها در آمریکا یا اجارهٔ صندلی (booth rent) می‌دهند یا درصدی (percentage split) کار می‌کنند.",
          "targetEn": "Does your shop work on booth rent or a percentage split?",
          "targetFa": "استودیوی شما به صورت اجارهٔ صندلی کار می‌کند یا درصدی؟"
        },
        {
          "id": "tshop-u11-q02",
          "promptFa": "چرا صاحب مغازه می‌خواهد عکس‌های «healed work» را ببیند؟",
          "promptEn": "Why do shop owners want to see 'healed work' in a portfolio?",
          "options": [
            "تا ببینند تاتو بعد از خوب شدن پوست چقدر تمیز مانده است",
            "تا ببینند چند فالوور داری",
            "تا ببینند استودیویت کجاست",
            "تا قیمتت را حدس بزنند"
          ],
          "answer": 0,
          "explainFa": "کار بهبودیافته کیفیت واقعی تکنیک تاتوکار را نشان می‌دهد.",
          "targetEn": "Healed photos show how cleanly the shading settles into the skin.",
          "targetFa": "عکس‌های بهبودیافته نشان می‌دهند سایه‌ها چقدر تمیز در پوست می‌نشینند."
        },
        {
          "id": "tshop-u11-q03",
          "promptFa": "به «تاتوکار ثابت استودیو» به انگلیسی چه می‌گویند؟",
          "promptEn": "What is a full-time artist at a tattoo shop called?",
          "options": [
            "Resident artist",
            "Walk-in client",
            "Guest customer",
            "Receptionist"
          ],
          "answer": 0,
          "explainFa": "«resident artist» یعنی تاتوکار ثابت مغازه (در مقابل guest artist که مهمان است).",
          "targetEn": "I am looking for a full-time resident artist position in Houston.",
          "targetFa": "به دنبال موقعیت تاتوکار ثابت تمام‌وقت در هیوستون هستم."
        },
        {
          "id": "tshop-u11-q04",
          "promptFa": "کدام جمله افتخار آلانیا ۲۰۲۱ را دقیق و طبیعی بیان می‌کند؟",
          "promptEn": "Which sentence naturally states the Alanya 2021 award?",
          "options": [
            "I placed third at the Alanya festival in 2021.",
            "I bought third in Alanya 2021.",
            "I went three times to Alanya.",
            "I watched Alanya on TV."
          ],
          "answer": 0,
          "explainFa": "«placed third» اصطلاح استاندارد و طبیعی برای «مقام سوم آوردن» در مسابقه است.",
          "targetEn": "I placed third at the Alanya festival in 2021 and competed at Marmaris in 2023.",
          "targetFa": "در جشنوارهٔ آلانیا ۲۰۲۱ مقام سوم آوردم و در مارماریس ۲۰۲۳ هم شرکت کردم."
        }
      ]
    },
    {
      "id": "tshop-u12",
      "num": 12,
      "level": "B1",
      "icon": "📱",
      "titleFa": "اینستاگرام، کپشن و پاسخ به نظر مشتریان",
      "titleEn": "Social Media, Instagram Captions & Replying to Reviews",
      "descFa": "نوشتن کپشن‌های حرفه‌ای اینستاگرام، اعلام وقت‌های آزاد، تشکر از نظر ۵ ستاره و پاسخ آرام به نقد منفی در گوگل.",
      "descEn": "Writing clean Instagram captions, announcing open spots, thanking 5-star reviews, and responding calmly to critical reviews.",
      "vocab": [
        {
          "id": "tshop-u12-v01",
          "en": "books open",
          "fa": "نوبت‌دهی باز است",
          "exampleEn": "Books are open for next month—DM me to claim your spot!",
          "exampleFa": "نوبت‌دهی برای ماه آینده باز است—برای رزرو دایرکت بدهید!"
        },
        {
          "id": "tshop-u12-v02",
          "en": "DM for inquiries",
          "fa": "برای هماهنگی دایرکت بدهید",
          "exampleEn": "DM for booking inquiries with your idea and placement.",
          "exampleFa": "برای هماهنگی نوبت، ایده و محل تاتو را دایرکت بفرستید."
        },
        {
          "id": "tshop-u12-v03",
          "en": "sat like a rock",
          "fa": "خیلی عالی و بی‌حرکت تحمل کرد (اصطلاح تاتو)",
          "exampleEn": "Big thanks to my client today—you sat like a rock for five hours!",
          "exampleFa": "یک تشکر بزرگ از مشتری امروزم—پنج ساعت عین کوه بی‌حرکت و عالی تحمل کردی!"
        },
        {
          "id": "tshop-u12-v04",
          "en": "five-star review",
          "fa": "نظر پنج‌ستاره",
          "exampleEn": "Thank you so much for the five-star review and your trust!",
          "exampleFa": "خیلی ممنون بابت نظر پنج‌ستاره و اعتمادتان!"
        },
        {
          "id": "tshop-u12-v05",
          "en": "feedback",
          "fa": "بازخورد / نظر",
          "exampleEn": "Thank you for your honest feedback; we always want to improve.",
          "exampleFa": "ممنون بابت بازخورد صادقانه‌تان؛ همیشه می‌خواهیم بهتر شویم."
        },
        {
          "id": "tshop-u12-v06",
          "en": "tag me",
          "fa": "من را تگ کنید",
          "exampleEn": "Feel free to tag me when you post healed photos!",
          "exampleFa": "وقتی عکس بهبودیافته‌اش را پست کردید حتماً من را هم تگ کنید!"
        }
      ],
      "dialogues": [
        {
          "id": "tshop-u12-d01",
          "titleFa": "گرفتن عکس کار برای اینستاگرام و درخواست نظر در گوگل",
          "titleEn": "Taking a Portfolio Photo & Asking for a Review",
          "lines": [
            {
              "id": "tshop-u12-d01-l01",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Before I wrap it up, is it okay if I take a quick photo for my Instagram portfolio?",
              "fa": "قبل از اینکه پانسمانش کنم، اشکال ندارد یک عکس سریع برای پورتفولیوی اینستاگرامم بگیرم؟"
            },
            {
              "id": "tshop-u12-d01-l02",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "Of course! Can you send it to me too so I can post it?",
              "fa": "حتماً! برای من هم می‌فرستید تا پستش کنم؟"
            },
            {
              "id": "tshop-u12-d01-l03",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "Definitely! I will text it to you right now. Feel free to tag me if you post it.",
              "fa": "حتماً! همین الان برایتان می‌فرستم. اگر پست کردید خوشحال می‌شوم تگم کنید."
            },
            {
              "id": "tshop-u12-d01-l04",
              "sp": "Artist",
              "spFa": "تاتوکار",
              "gender": "m",
              "en": "And if you loved your experience today, a quick Google review really helps our shop grow.",
              "fa": "و اگر از تجربه‌تان امروز راضی بودید، یک نظر کوتاه در گوگل خیلی به رشد استودیوی ما کمک می‌کند."
            },
            {
              "id": "tshop-u12-d01-l05",
              "sp": "Client",
              "spFa": "مشتری",
              "gender": "f",
              "en": "I will definitely leave a five-star review tonight!",
              "fa": "حتماً امشب یک نظر پنج‌ستاره می‌گذارم!"
            }
          ]
        }
      ],
      "phrases": [
        {
          "id": "tshop-u12-p01",
          "en": "Black and grey realism piece from today. Thanks for trusting me with your skin!",
          "fa": "کار رئالیسم سیاه و سایهٔ امروز. ممنون که پوستتان را به من سپردید!",
          "tipFa": "کپشن فوق‌العاده طبیعی و حرفه‌ای برای اینستاگرام."
        },
        {
          "id": "tshop-u12-p02",
          "en": "I had a cancellation this Friday—DM me if you want to grab the spot!",
          "fa": "این جمعه یک کنسلی داشتم—اگر می‌خواهید این وقت را بگیرید دایرکت بدهید!",
          "tipFa": "عالی برای پر کردن وقت خالی استوری."
        },
        {
          "id": "tshop-u12-p03",
          "en": "Thank you so much for the kind review! It was a pleasure working with you.",
          "fa": "خیلی ممنون بابت این نظر پرمحبت! کار کردن با شما باعث افتخار بود.",
          "tipFa": "پاسخ حرفه‌ای به نظر مثبت گوگل."
        },
        {
          "id": "tshop-u12-p04",
          "en": "I am sorry to hear your visit did not meet expectations. Please message me directly so we can make it right.",
          "fa": "متأسفم که تجربه‌تان مطابق انتظار نبود. لطفاً مستقیم پیام بدهید تا جبران کنیم.",
          "tipFa": "پاسخ آرام و حرفه‌ای به نقد منفی که به بقیهٔ خواننده‌ها هم حس خوب می‌دهد."
        },
        {
          "id": "tshop-u12-p05",
          "en": "Can I take a quick photo of the finished tattoo for my portfolio?",
          "fa": "می‌شود یک عکس سریع از تاتوی تمام‌شده برای پورتفولیویم بگیرم؟",
          "tipFa": "همیشه قبل از عکس گرفتن از مشتری اجازه بگیر."
        }
      ],
      "roleplay": {
        "titleFa": "پاسخ به پیام‌ها و نظرات مشتریان",
        "titleEn": "Replying to Social Media & Reviews",
        "turns": [
          {
            "id": "tshop-u12-r01",
            "clientEn": "Hey, I loved my tattoo today! Where can I leave a review?",
            "clientFa": "سلام، عاشق تاتوی امروزم شدم! کجا می‌توانم نظر بگذارم؟",
            "suggestedEn": "Thank you so much! A quick Google review really helps us out.",
            "suggestedFa": "خیلی ممنون! یک نظر کوتاه در گوگل خیلی به ما کمک می‌کند."
          },
          {
            "id": "tshop-u12-r02",
            "clientEn": "Do you mind if I share the photo on Instagram?",
            "clientFa": "اشکالی ندارد عکسش را در اینستاگرام به اشتراک بگذارم؟",
            "suggestedEn": "Not at all! Please go ahead and tag me when you post it.",
            "suggestedFa": "اصلاً! حتماً بگذارید و وقتی پست کردید من را هم تگ کنید."
          },
          {
            "id": "tshop-u12-r03",
            "clientEn": "Online review: 'Great work, super clean shop, Peyman was so patient!'",
            "clientFa": "نظر آنلاین: «کار عالی، مغازه فوق‌العاده تمیز، پیمان خیلی باحوصله بود!»",
            "suggestedEn": "Thank you so much for the five-star review and your trust! See you for the next one.",
            "suggestedFa": "خیلی ممنون بابت نظر پنج‌ستاره و اعتمادتان! برای کار بعدی می‌بینمتان."
          },
          {
            "id": "tshop-u12-r04",
            "clientEn": "Online review: 'The wait was a bit longer than expected, though the tattoo turned out nice.'",
            "clientFa": "نظر آنلاین: «انتظار کمی طولانی‌تر از انتظار بود، هرچند خود تاتو خیلی خوب شد.»",
            "suggestedEn": "Thank you for your honest feedback! We are glad you love the tattoo and will improve our wait times.",
            "suggestedFa": "ممنون بابت بازخورد صادقانه‌تان! خوشحالیم که تاتو را دوست دارید و زمان انتظار را بهتر می‌کنیم."
          }
        ]
      },
      "quiz": [
        {
          "id": "tshop-u12-q01",
          "promptFa": "وقتی یک تاتوکار آمریکایی در کپشن می‌نویسد «You sat like a rock!»، منظورش چیست؟",
          "promptEn": "What does 'You sat like a rock!' mean in a tattoo caption?",
          "options": [
            "مشتری خیلی آرام، بی‌حرکت و عالی تحمل کرد",
            "مشتری وسط کار رفت",
            "پوست مشتری خیلی سفت بود",
            "کار خیلی سریع تمام شد"
          ],
          "answer": 0,
          "explainFa": "این یکی از رایج‌ترین تعریف‌های صمیمی تاتوکارها در آمریکا از مشتری خوب است.",
          "targetEn": "Big thanks to my client today—you sat like a rock for five hours!",
          "targetFa": "یک تشکر بزرگ از مشتری امروزم—پنج ساعت عین کوه بی‌حرکت و عالی تحمل کردی!"
        },
        {
          "id": "tshop-u12-q02",
          "promptFa": "بهترین پاسخ به یک نظر انتقادی در گوگل کدام است؟",
          "promptEn": "What is the most professional reply to a critical Google review?",
          "options": [
            "Thank you for your feedback. Please message me directly so we can make it right.",
            "You are wrong, delete your review.",
            "Never come back here.",
            "Ignore it angrily."
          ],
          "answer": 0,
          "explainFa": "پاسخ آرام و محترمانه نشان‌دهندهٔ حرفه‌ای بودن تو برای همهٔ مشتریان آینده است.",
          "targetEn": "I am sorry to hear your visit did not meet expectations. Please message me directly so we can make it right.",
          "targetFa": "متأسفم که تجربه‌تان مطابق انتظار نبود. لطفاً مستقیم پیام بدهید تا جبران کنیم."
        },
        {
          "id": "tshop-u12-q03",
          "promptFa": "معنی «DM for booking inquiries» در بیو یا کپشن اینستاگرام چیست؟",
          "promptEn": "What does 'DM for booking inquiries' mean?",
          "options": [
            "برای هماهنگی و گرفتن نوبت دایرکت بدهید",
            "فقط تماس تلفنی بگیرید",
            "نوبت‌دهی بسته است",
            "عکس نفرستید"
          ],
          "answer": 0,
          "explainFa": "«DM» مخفف Direct Message و «booking inquiries» یعنی پرس‌وجو برای رزرو نوبت.",
          "targetEn": "DM for booking inquiries with your idea and placement.",
          "targetFa": "برای هماهنگی نوبت، ایده و محل تاتو را دایرکت بفرستید."
        },
        {
          "id": "tshop-u12-q04",
          "promptFa": "قبل از عکس گرفتن از تاتوی تمام‌شده برای اینستاگرام چه باید گفت؟",
          "promptEn": "What should you ask before taking a photo for Instagram?",
          "options": [
            "Is it okay if I take a quick photo for my portfolio?",
            "Stand still, I am posting your face.",
            "Give me your Instagram password.",
            "Do not move for an hour."
          ],
          "answer": 0,
          "explainFa": "اجازه گرفتن محترمانه برای عکس گرفتن حرفه‌ای‌ترین رفتار است.",
          "targetEn": "Before I wrap it up, is it okay if I take a quick photo for my Instagram portfolio?",
          "targetFa": "قبل از اینکه پانسمانش کنم، اشکال ندارد یک عکس سریع برای پورتفولیوی اینستاگرامم بگیرم؟"
        }
      ]
    }
  ]
};
