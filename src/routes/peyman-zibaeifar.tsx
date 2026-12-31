import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, Calendar, Download, ExternalLink, Instagram, MessageCircle, Phone, Send, Sparkles } from "lucide-react";
import { Shell } from "@/components/layout/shell";

export const Route = createFileRoute("/peyman-zibaeifar")({
  head: () => ({
    meta: [
      {
        title: "پیمان زیبائی فر | تاتو آرتیست کرمانشاه - مقام سوم آلانیا ۲۰۲۱",
      },
      {
        name: "description",
        content:
          "پیمان زیبائی فر – تاتو آرتیست حرفه‌ای کرمانشاه. بیش از یک دهه تجربه، مقام سوم مسابقات بین‌المللی تاتو آلانیا ۲۰۲۱ (Cleopatra Ink). سازنده اپلیکیشن‌های نقطه‌خط، رادار، تقویم نوبت و آموزش تاتو. طراحی رئال، بلک‌اندگری، کاور و مینیمال. رزرو نوبت و مشاوره.",
      },
      { property: "og:title", content: "پیمان زیبائی فر | تاتو آرتیست کرمانشاه" },
      {
        property: "og:description",
        content: "تاتو آرتیست کرمانشاه با بیش از یک دهه تجربه. مقام سوم آلانیا ۲۰۲۱. سازنده اپ‌های نقطه‌خط، رادار و ابزارهای تخصصی تاتو.",
      },
      { property: "og:type", content: "profile" },
      { property: "og:url", content: "https://kasbokarapp.com/peyman-zibaeifar" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "پیمان زیبائی فر | تاتو آرتیست کرمانشاه" },
      { name: "keywords", content: "تاتو, تتو, خالکوبی, تاتو کرمانشاه, تاتو رئال, تاتو بلک اند گری, تاتو مینیمال, تاتو پرتره, تاتو کاور, پیمان زیبائی فر, Peyman Zibaeifar, tattoo, tattoo artist, Kermanshah tattoo, realistic tattoo, black and grey tattoo, dövme, dövme sanatçısı, Alanya dövme, وشم, وشم كرمانشاه, tattoo Kermanshah, Tattoo Iran" },
      { property: "og:locale", content: "fa_IR" },
      { property: "og:locale:alternate", content: "en_US" },
      { property: "og:locale:alternate", content: "tr_TR" },
      { property: "og:locale:alternate", content: "ar_AR" },
      { property: "og:locale:alternate", content: "de_DE" },
    ],
    links: [
      { rel: "canonical", href: "https://kasbokarapp.com/peyman-zibaeifar" },
    ],
  }),
  component: PeymanBio,
});

const PHONE = "09216812852";
const PHONE_FA = "۰۹۲۱۶۸۱۲۸۵۲";
const WA = `https://wa.me/98${PHONE.slice(1)}`;
const IG = "https://www.instagram.com/peyman_zibaeifar_tattoo/";
const TG = "https://t.me/Peyman_ART";
const PINTEREST = "https://pin.it/5OMjDGMiD";
const DHA = "https://www.dha.com.tr/gundem/dovme-sanatcilari-yaristi-1870315";
const CNN_TURK = "https://www.cnnturk.com/yerel-haberler/antalya/alanya/dovme-sanatcilari-yaristi-1742189";
const YENI_ALANYA = "https://www.yenialanya.com/cleopatra-inkten-dikkat-ceken-etkinlik";
const ANTALYA_GUNCEL = "https://www.antalyaguncelhaber.com/alanya-haberleri-dovme-sanatcilari-yaristi-70480.html";
const INSTAGRAM_REEL = "https://www.instagram.com/reel/CYCAtGts__M/?knvt=azU3bThzMTk2YWd2";
const CLEOPATRA_KOCAELI = "https://www.instagram.com/cleopatraink.kocaeli/";

function PeymanBio() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: {
      "@type": "Person",
      name: "پیمان زیبائی‌فر",
      alternateName: ["Peyman Zibaeifar", "Peyman Zibaifar", "پیمان زیبائی فر", "پیمان زیبایی فر"],
      jobTitle: "Tattoo Artist",
      description: "تاتو آرتیست حرفه‌ای کرمانشاه با بیش از یک دهه تجربه. مقام سوم مسابقات بین‌المللی تاتو آلانیا ۲۰۲۱. متخصص تاتو رئال، بلک‌اندگری، پرتره، کاور و مینیمال.",
      url: "https://kasbokarapp.com/peyman-zibaeifar",
      image: "https://kasbokarapp.com/og.jpg",
      address: {
        "@type": "PostalAddress",
        addressLocality: "کرمانشاه",
        addressCountry: "IR",
      },
      sameAs: [
        "https://www.instagram.com/peyman_zibaeifar_tattoo/",
        "https://t.me/Peyman_ART",
      ],
      knowsAbout: ["Realistic Tattoo", "Black and Grey Tattoo", "Portrait Tattoo", "Cover-up Tattoo", "Minimal Tattoo", "تاتو رئال", "تاتو بلک اند گری", "تاتو پرتره", "خالکوبی", "تتو", "dövme", "وشم"],
    },
  };

  return (
    <Shell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <div className="mx-auto max-w-4xl pb-10">
        {/* Hero */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-cyan-600 to-blue-700 p-6 text-white shadow-xl sm:p-10">
          <div className="absolute -right-16 -top-16 size-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 -left-10 size-72 rounded-full bg-amber-400/20 blur-3xl" />
          <div className="relative">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur">
              <Award className="size-3.5" />
              مقام سوم مسابقات بین‌المللی تاتو آلانیا ۲۰۲۱
            </div>
            <h1 className="text-3xl font-black leading-tight sm:text-5xl">پیمان زیبائی‌فر</h1>
            <p className="mt-2 text-lg font-medium text-white/90 sm:text-xl">تاتو آرتیست حرفه‌ای کرمانشاه</p>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-white/85 sm:text-base">
              بیش از یک دهه تجربه در طراحی و اجرای تاتوهای اختصاصی. از مسیر یادگیری و مسابقات بین‌المللی تا ساخت اپلیکیشن‌های تخصصی برای هنرمندان تاتو.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={IG} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-bold text-teal-700 shadow-md hover:bg-white/90">
                <Instagram className="size-4" /> اینستاگرام
              </a>
              <a href={WA} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-emerald-600">
                <MessageCircle className="size-4" /> واتساپ
              </a>
              <a href={TG} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-2xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-white shadow-md hover:bg-sky-600">
                <Send className="size-4" /> تلگرام
              </a>
            </div>
          </div>
        </div>

        {/* Biography FA */}
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Sparkles className="size-6 text-teal-600" />
            مسیر و زندگی‌نامه
          </h2>
          <div className="mt-4 space-y-4 text-base leading-8 text-fg/90">
            <p>
              پیمان زیبائی‌فر، تاتوآرتیست کرمانشاهی با بیش از یک دهه تجربه مستمر است. او از سال‌های نوجوانی به طراحی و هنرهای تجسمی علاقه داشت و این علاقه به‌تدریج به سمت تاتو هدایت شد. با تمرین مداوم روی پوست مصنوعی، مطالعه تکنیک‌های رئال و بلک‌اندگری، و کار در استودیوهای حرفه‌ای، مسیر خود را به‌عنوان هنرمند مستقل ساخت.
            </p>
            <p>
              هر طرح را بر اساس فرم بدن، داستان شخصی و نیاز مشتری طراحی می‌کند و با رعایت کامل بهداشت و استانداردهای حرفه‌ای اجرا می‌نماید. تجربه او شامل اجرا در استودیوهای ترکیه، حضور در مسابقات بین‌المللی و طراحی اختصاصی برای مشتریان ایرانی و خارجی است.
            </p>
            <p>
              علاوه بر کار هنری، پیمان به ساخت ابزارهای دیجیتال برای جامعه تاتو نیز پرداخته است. او اپلیکیشن‌های تخصصی برای مدیریت نوبت و آموزش تاتو طراحی و منتشر کرده تا هنرمندان و هنرجویان بتوانند کار خود را حرفه‌ای‌تر و منظم‌تر پیش ببرند.
            </p>
          </div>
        </section>

        {/* English Bio */}
        <section className="mt-8 rounded-2xl border border-teal-200 bg-teal-50/50 p-5 dark:border-teal-900 dark:bg-teal-950/30">
          <h2 className="text-xl font-bold text-teal-800 dark:text-teal-200">Biography (English)</h2>
          <div className="mt-3 space-y-3 text-sm leading-7 text-fg/90" dir="ltr">
            <p>
              Peyman Zibaeifar is a professional tattoo artist based in Kermanshah, Iran, with over a decade of continuous experience. From an early interest in visual arts and design, he dedicated himself to realistic and black & grey tattooing through persistent practice on synthetic skin, technical study, and work in professional studios.
            </p>
            <p>
              He creates custom designs tailored to each client’s body form, personal story, and needs, while strictly following hygiene and professional standards. His background includes work in Turkish studios, participation in international competitions, and custom projects for Iranian and international clients.
            </p>
            <p>
              Beyond tattooing, Peyman has developed specialized digital tools for the tattoo community, including appointment calendar and tattoo education applications, to help artists and students manage their work more professionally.
            </p>
            <p>
              In December 2021 he placed third in the Minimal category at the Cleopatra Ink Life Tattoo Gallery competition in Alanya, Turkey. The result was reported by DHA, CNN Türk, and other Turkish outlets, and was also published in the Inkjection tattoo magazine. The moment his name was announced is available on his Instagram.
            </p>
          </div>
        </section>

        {/* Turkish Bio */}
        <section className="mt-6 rounded-2xl border border-red-200 bg-red-50/40 p-5 dark:border-red-900 dark:bg-red-950/20">
          <h2 className="text-xl font-bold text-red-800 dark:text-red-200">Biyografi (Türkçe)</h2>
          <div className="mt-3 space-y-3 text-sm leading-7 text-fg/90" dir="ltr">
            <p>
              Peyman Zibaeifar, İran'ın Kermanshah şehrinde yaşayan profesyonel bir dövme sanatçısıdır. On yılı aşkın deneyimiyle gerçekçi (realistik) ve siyah-gri dövmelerde uzmanlaşmıştır. 2021 yılında Alanya'daki Cleopatra Ink Life Tattoo Gallery yarışmasında Minimal kategorisinde üçüncü olmuştur. DHA, CNN Türk ve diğer Türk medya kuruluşları bu sonucu haberleştirmiştir.
            </p>
            <p>
              Her tasarımı müşterinin vücut formuna, kişisel hikayesine ve ihtiyaçlarına göre özel olarak hazırlar. Hijyen ve profesyonel standartlara sıkı sıkıya bağlıdır. Türkiye'deki stüdyolarda çalışma deneyimi ve uluslararası yarışmalara katılımı bulunmaktadır.
            </p>
          </div>
        </section>

        {/* Arabic Bio */}
        <section className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 dark:border-emerald-900 dark:bg-emerald-950/20">
          <h2 className="text-xl font-bold text-emerald-800 dark:text-emerald-200">السیرة الذاتیة (العربیة)</h2>
          <div className="mt-3 space-y-3 text-sm leading-7 text-fg/90" dir="rtl">
            <p>
              پیمان زیبائی‌فر فنان وشم محترف من مدینة كرمانشاه في إيران. لدیه أكثر من عقد من الخبرة في الوشم الواقعي والأسود والرمادي. حصل على المركز الثالث في فئة المینیمال في مسابقة Cleopatra Ink Life Tattoo Gallery في ألانيا بتركیا عام 2021. تم توثیق هذه النتیجة في تقاریر إخباریة ترکیة مستقلة ومجلة Inkjection.
            </p>
            <p>
              یصمم کل عمل بناءً على شکل الجسم وقصة العمیل الشخصیة، مع الالتزام الصارم بمعاییر النظافة والاحتراف. لدیه خبرة في العمل في استودیوهات ترکیة ومشارکة في مسابقات دولیة.
            </p>
          </div>
        </section>

        {/* German Bio */}
        <section className="mt-6 rounded-2xl border border-yellow-200 bg-yellow-50/40 p-5 dark:border-yellow-900 dark:bg-yellow-950/20">
          <h2 className="text-xl font-bold text-yellow-800 dark:text-yellow-200">Biografie (Deutsch)</h2>
          <div className="mt-3 space-y-3 text-sm leading-7 text-fg/90" dir="ltr">
            <p>
              Peyman Zibaeifar ist ein professioneller Tattoo-Künstler aus Kermanshah, Iran, mit über einem Jahrzehnt Erfahrung in realistischen und Schwarz-Grau-Tattoos. Im Dezember 2021 belegte er den dritten Platz in der Minimal-Kategorie beim Cleopatra Ink Life Tattoo Gallery Wettbewerb in Alanya, Türkei. Das Ergebnis wurde von DHA, CNN Türk und anderen türkischen Medien sowie im Inkjection-Magazin dokumentiert.
            </p>
            <p>
              Er erstellt individuelle Designs, die auf die Körperform, die persönliche Geschichte und die Bedürfnisse jedes Kunden zugeschnitten sind, und hält sich streng an Hygiene- und professionelle Standards. Seine Erfahrung umfasst Arbeit in türkischen Studios und die Teilnahme an internationalen Wettbewerben.
            </p>
          </div>
        </section>


        {/* Achievements */}
        <section className="mt-12">
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Award className="size-6 text-amber-500" />
            افتخارات بین‌المللی
          </h2>
          <div className="mt-4 rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-50 to-orange-50 p-6 dark:from-amber-950/40 dark:to-orange-950/30">
            <h3 className="text-lg font-bold">مقام سوم سبک مینیمال – Cleopatra Ink Life Tattoo Gallery ۲۰۲۱</h3>
            <p className="mt-2 text-sm leading-7 text-muted">
              آلانیا، ترکیه – دسامبر ۲۰۲۱. نتیجهٔ مقام سوم سبک مینیمال در گزارش‌های مستقل خبری ترکیه (DHA، CNN Türk و سایر منابع) و همچنین در مجلهٔ صنعت تاتو Inkjection ثبت شده است. اعلام رسمی نام توسط برند Cleopatra Ink نیز در اینستاگرام منتشر شد.
            </p>
            <p className="mt-1 text-sm leading-7 text-muted" dir="ltr">
              Alanya, Turkey – December 2021. 3rd place in the Minimal category, documented in independent Turkish news (DHA, CNN Türk, and others) and in the Inkjection tattoo industry magazine. Official announcement by Cleopatra Ink was also published on Instagram.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={INSTAGRAM_REEL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-3 py-1.5 text-sm font-medium text-white hover:opacity-90"
              >
                لحظهٔ اعلام اسم (اینستاگرام)
                <ExternalLink className="size-4" />
              </a>
              <a
                href={DHA}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700"
              >
                گزارش DHA
                <ExternalLink className="size-4" />
              </a>
              <a
                href={CNN_TURK}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
              >
                CNN Türk
                <ExternalLink className="size-4" />
              </a>
              <a
                href={YENI_ALANYA}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
              >
                Yeni Alanya
                <ExternalLink className="size-4" />
              </a>
              <a
                href={ANTALYA_GUNCEL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 px-3 py-1.5 text-sm font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40"
              >
                Antalya Güncel
                <ExternalLink className="size-4" />
              </a>
            </div>
            <p className="mt-3 text-xs text-muted">
              پوشش در مجله Inkjection (مجلهٔ صنعت تاتو مرتبط با Cleopatra Ink) و اعلام رسمی توسط حساب اینستاگرام Cleopatra Ink Kocaeli.
            </p>
            <p className="mt-1 text-xs text-muted" dir="ltr">
              Coverage in Inkjection magazine (Cleopatra Ink’s tattoo industry magazine) and official announcement by the Cleopatra Ink Kocaeli Instagram account.
            </p>

            {/* Award photos */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <figure className="overflow-hidden rounded-xl border border-amber-300/50">
                <img src="/bio/trophy.jpg" alt="کاپ مقام سوم Life Tattoo Gallery 2021" className="h-40 w-full object-cover" />
                <figcaption className="bg-amber-50 px-2 py-1 text-center text-xs dark:bg-amber-950/40">کاپ مقام سوم</figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-amber-300/50">
                <img src="/bio/with-trophy.jpg" alt="پیمان زیبائی‌فر با کاپ" className="h-40 w-full object-cover" />
                <figcaption className="bg-amber-50 px-2 py-1 text-center text-xs dark:bg-amber-950/40">با کاپ در مسابقه</figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-amber-300/50">
                <img src="/bio/magazine.jpg" alt="صفحه مجله Inkjection با نام پیمان زیبائی‌فر" className="h-40 w-full object-cover" />
                <figcaption className="bg-amber-50 px-2 py-1 text-center text-xs dark:bg-amber-950/40">مجله Inkjection</figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-amber-300/50">
                <img src="/bio/announcement.jpg" alt="اعلام رسمی Cleopatra Ink" className="h-40 w-full object-cover" />
                <figcaption className="bg-amber-50 px-2 py-1 text-center text-xs dark:bg-amber-950/40">اعلام رسمی کلئوپاترا</figcaption>
              </figure>
              <figure className="overflow-hidden rounded-xl border border-amber-300/50">
                <img src="/bio/heisenberg.jpg" alt="تاتو هایزنبرگ ۱۰ سانتی‌متری" className="h-40 w-full object-cover" />
                <figcaption className="bg-amber-50 px-2 py-1 text-center text-xs dark:bg-amber-950/40">تاتو هایزنبرگ (۱۰cm)</figcaption>
              </figure>
            </div>
            <p className="mt-3 text-xs text-muted" dir="ltr">
              3rd Place in Minimal Category at Cleopatra Ink Life Tattoo Gallery 2021, Alanya, Turkey.
            </p>
          </div>
          <div className="mt-4 rounded-2xl border border-teal-400/40 bg-gradient-to-br from-teal-50 to-cyan-50 p-6 dark:from-teal-950/40 dark:to-cyan-950/30">
            <h3 className="text-lg font-bold">شرکت در سومین جشنواره بین‌المللی تاتوی مارماریس ۲۰۲۳</h3>
            <p className="mt-2 text-sm leading-7 text-muted">
              مارماریس، ترکیه – ۶ تا ۸ اکتبر ۲۰۲۳. حضور در سومین جشنوارهٔ بین‌المللی تاتوی مارماریس، برگزارشده در هتل گرین نیچر دایموند.
            </p>
            <p className="mt-1 text-sm leading-7 text-muted" dir="ltr">
              Marmaris, Turkey – 6–8 October 2023. Participant at the 3rd Marmaris International Tattoo Festival, held at Green Nature Diamond Hotel.
            </p>
          </div>
          <ul className="mt-4 space-y-2 text-sm text-fg/80">
            <li>• سابقه اجرا در استودیوهای حرفه‌ای ترکیه</li>
            <li>• حضور در مسابقات بین‌المللی تاتو مارماریس</li>
            <li>• طراحی اختصاصی برای مشتریان ایرانی و بین‌المللی</li>
          </ul>
        </section>

        {/* Event photos */}
        <section className="mt-10">
          <h2 className="text-2xl font-bold">تصاویر</h2>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 sm:items-start">
            <figure className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
              <img
                src="/bio/festival-photo.webp"
                alt="پیمان زیبائی‌فر در جشنواره تاتو"
                width={447}
                height={447}
                loading="lazy"
                decoding="async"
                className="h-auto w-full"
              />
              <figcaption className="px-3 py-3">
                <p className="text-sm leading-7 text-fg/90">پیمان زیبائی‌فر در جشنواره تاتو</p>
                <p className="mt-1 break-words text-xs leading-6 text-muted" dir="ltr">
                  Peyman Zibaeifar at a tattoo festival
                </p>
              </figcaption>
            </figure>
            <figure className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
              <img
                src="/bio/alanya-2021-stage.webp"
                alt="پیمان زیبائی‌فر (شماره ۱۴) در جشنواره آلانیا ۲۰۲۱، همراه تندیس مقام سوم"
                width={1280}
                height={1552}
                loading="lazy"
                decoding="async"
                className="h-auto w-full"
              />
              <figcaption className="px-3 py-3">
                <p className="text-sm leading-7 text-fg/90">
                  پیمان زیبائی‌فر (شماره ۱۴) در جشنواره آلانیا ۲۰۲۱ — همراه تندیس مقام سوم
                </p>
                <p className="mt-1 break-words text-xs leading-6 text-muted" dir="ltr">
                  Peyman Zibaeifar (badge 14) at the 2021 Alanya festival,
                  with the 3rd-place Life Tattoo Gallery trophy
                </p>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* Styles */}
        <section className="mt-10">
          <h2 className="text-2xl font-bold">سبک‌های تخصصی</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["رئال و پرتره", "جزئیات دقیق، کنتراست بالا و شباهت واقعی"],
              ["بلک‌اندگری", "سایه‌های نرم، عمق و حس هنری"],
              ["کاور و بازطراحی", "پوشش حرفه‌ای تاتوهای قبلی"],
              ["مینیمال و فاین‌لاین", "خطوط ظریف و طرح‌های ساده و شیک"],
              ["طراحی شخصی", "بر اساس فرم بدن و داستان مشتری"],
            ].map(([title, desc]) => (
              <div key={title} className="rounded-2xl border border-border bg-surface p-4">
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-muted">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Apps */}
        <section className="mt-12">
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <Calendar className="size-6 text-blue-600" />
            اپلیکیشن‌ها
          </h2>
          <p className="mt-1 text-sm font-medium text-fg/80" dir="ltr">
            Apps by Peyman Zibaeifar
          </p>
          <p className="mt-3 text-sm leading-7 text-fg/90">
            ابزارهایی که پیمان طراحی و منتشر کرده — هم برای هنرمندان تاتو، هم یک فضای کاری شخصی و آفلاین.
          </p>
          <p className="mt-2 text-sm leading-7 text-muted" dir="ltr">
            Apps designed and published by Peyman — tools for tattoo artists, and a personal offline workspace.
          </p>

          <div className="mt-6 space-y-6">
            <FeaturedApp
              title="نقطه‌خط"
              titleEn="Noghte-Khat"
              icon="/bio/apps/noghte-khat-icon.webp"
              iconAlt="آیکون اپ نقطه‌خط"
              color="from-violet-600 to-fuchsia-500"
              descFa="نقطه‌خط عکس را بدون نوشتن پرامپت به اسکیچ استنسیل تاتو تبدیل می‌کند: خط‌های دور واضح و سایه‌های نقطه‌چین، آمادهٔ پرینتر حرارتی. تبدیل به‌صورت آفلاین روی گوشی انجام می‌شود و در صورت تمایل می‌توان هوش مصنوعی اختیاری را هم روشن کرد. خروجی PNG سیاه‌وسفید است؛ عرض را به سانتی‌متر، کیفیت را با DPI یا برگه A4 انتخاب می‌کنی. حالت آینه‌ای برای انتقال روی پوست دارد و پیش‌نمایش هنگام تنظیم خط و سایه جلوی چشم می‌ماند."
              descEn="Noghte-Khat turns a photo into a tattoo stencil without writing a prompt: clean outlines and stipple shading, ready for a thermal printer. Conversion runs offline on the phone, with optional AI if you choose to connect it. The export is a pure black-and-white PNG — pick a width in centimetres, a DPI, or an A4 sheet. A mirror option helps with skin transfer, and the live preview stays on screen while you adjust lines and shade."
              chips={[
                "آفلاین / Offline",
                "هوش مصنوعی اختیاری / Optional AI",
                "پرینتر حرارتی / Thermal printer",
                "پیش‌نمایش زنده / Live preview",
                "آینه‌ای / Mirror",
              ]}
              shots={[
                { src: "/bio/apps/noghte-khat-home.webp", w: 780, h: 1688, fa: "صفحهٔ آغاز", en: "Home" },
                { src: "/bio/apps/noghte-khat-editor.webp", w: 780, h: 1688, fa: "پیش‌نمایش زنده و تنظیمات", en: "Live preview and controls" },
              ]}
              extra={
                <figure className="mt-4 overflow-hidden rounded-2xl border border-border bg-white">
                  <img
                    src="/bio/apps/noghte-khat-lion.webp"
                    alt="نمونه تبدیل نقطه‌خط: عکس آزمایشی شیر در کنار استنسیل با خط واضح و سایه نقطه‌چین"
                    width={1200}
                    height={446}
                    loading="lazy"
                    decoding="async"
                    className="h-auto w-full"
                  />
                  <figcaption className="px-3 py-2">
                    <p className="text-xs leading-6 text-fg/80">نمونه تبدیل (عکس آزمایشی شیر) — عکس اصلی و استنسیل</p>
                    <p className="text-xs leading-6 text-muted" dir="ltr">Sample conversion (test photo of a lion) — original and stencil</p>
                  </figcaption>
                </figure>
              }
              href="/api/noghte-khat-apk"
              versionFa="نسخه ۰.۵.۸ · ۶۵۶ کیلوبایت"
              versionEn="Version 0.5.8 · 656 KB"
            />

            <FeaturedApp
              title="رادار"
              titleEn="RADAR"
              icon="/bio/apps/radar-icon.webp"
              iconAlt="آیکون اپ رادار"
              color="from-slate-900 to-cyan-700"
              descFa="رادار ۱.۸.۰ دستیار شخصی پیمان برای کار، پروژه‌ها، فرصت‌ها و مالی است و یک چت هوش مصنوعی هم دارد. در چت می‌توانی سؤال بپرسی و جواب بگیری، تصویر بسازی یا طرح تاتو را اصلاح کنی، با صدا حرف بزنی و جواب را با صدا بشنوی، در وب جست‌وجو کنی، و عکس از گالری یا فایل را همراه پیام بفرستی. با «استنسیل / اسکیچ» یک طرح به استنسیل تاتو با خطوط واضح و سایه‌های نقطه‌چین تبدیل می‌شود. اطلاعات شخصی روی خود گوشی می‌ماند. استفاده از چت هوش مصنوعی با ورود و تأیید مدیر است. رادار هم به‌صورت اپ اندروید و هم نسخهٔ وب برای آیفون در دسترس است."
              descEn="RADAR 1.8.0 is Peyman's personal assistant for work, projects, opportunities and finances, and it also includes an AI chat. In the chat you can ask questions, generate images or edit a tattoo design, talk by voice and hear spoken answers, search the web, and attach a photo from the gallery or a file to your message. The “Stencil / Sketch” option turns a design into a tattoo stencil with clear lines and stippled shading. Personal data stays on the phone. Using the AI chat requires sign-in and admin approval. RADAR is available as an Android app and as a web app for iPhone."
              chips={[
                "چت هوش مصنوعی / AI chat",
                "ساخت تصویر / Image generation",
                "گفتگوی صوتی / Voice",
                "جست‌وجوی وب / Web search",
                "پیوست عکس و فایل / Photo & file attach",
                "استنسیل تاتو / Tattoo stencil",
                "پروژه‌ها و مالی / Projects & finances",
                "اندروید و آیفون / Android & iPhone",
              ]}
              shots={[
                { src: "/bio/apps/radar-chat-176.webp", w: 780, h: 1688, fa: "چت هوش مصنوعی رادار", en: "RADAR AI chat" },
                { src: "/bio/apps/radar-attach-176.webp", w: 780, h: 1688, fa: "پیوست عکس و فایل، گالری و دوربین", en: "Attach a photo or file, gallery and camera" },
                { src: "/bio/apps/radar-stencil-176.webp", w: 780, h: 1688, fa: "ساخت استنسیل نقطه‌ای از طرح (نمونه)", en: "Stipple stencil made from a design (sample)" },
                { src: "/bio/apps/radar-voice-176.webp", w: 780, h: 1688, fa: "مکالمه صوتی و جست‌وجوی وب", en: "Voice conversation and web search" },
              ]}
              shotNoteFa="تصویرها از نسخهٔ وب رادار (نسخهٔ آیفون) با محتوای نمونهٔ آزمایشی گرفته شده‌اند، نه از اطلاعات شخصی."
              shotNoteEn="Screenshots are from the RADAR web app (iPhone version) with sample test content, not personal records."
              href="/download/radar.apk"
              versionFa="نسخه ۱.۸.۰ · ۳٫۱ مگابایت"
              versionEn="Version 1.8.0 · 3.1 MB"
            />

            <FeaturedApp
              title="LINGUA AI"
              titleEn="AI-Powered English Learning App (Pre-A1 to C2)"
              icon="/bio/apps/lingua-ai-icon.webp"
              iconAlt="آیکون اپ LINGUA AI"
              color="from-indigo-600 via-blue-600 to-sky-500"
              descFa="LINGUA AI اپلیکیشن هوشمند آموزش زبان انگلیسی برای فارسی‌زبانان است، با مسیر کامل از سطح Pre-A1 تا C2. نسخهٔ ۳.۹.۲ مرکز تمرین مکالمه و گفتار دارد؛ هنگام پخش، صفحه جملهٔ فعال را دنبال می‌کند و می‌توانید با دکمهٔ میکروفون پاسخ دهید. مشکل ضبط ماهانهٔ صدا هم برطرف شده است؛ ضبط‌ها فقط روی همان گوشی ذخیره می‌شوند. برنامهٔ روزانهٔ ۲۰ دقیقه‌ای، نقشهٔ شهر و داستان دنباله‌دار همچنان در دسترس است. نسخهٔ اندروید و نسخهٔ وب برای آیفون در دسترس است."
              descEn="LINGUA AI is an AI-powered English learning app for Persian speakers, with a full path from Pre-A1 to C2. Version 3.9.2 includes a voice and conversation hub; during playback, the page follows the active sentence, and you can answer with the microphone button. The monthly voice recording issue has also been fixed; recordings are stored only on your device. The 20-minute daily plan, city map and serial story remain available. Available as an Android app and as a web app for iPhone."
              chips={[
                "مرکز تمرین مکالمه و گفتار / Voice & conversation hub",
                "دنبال کردن خودکار جمله هنگام پخش / Auto-follow during playback",
                "برنامهٔ روزانهٔ ۲۰ دقیقه‌ای / 20-minute daily plan",
                "نقشهٔ شهر و داستان / City map & story",
                "مسیر Pre-A1 تا C2 / Pre-A1 to C2 path",
                "آزمون تعیین سطح / Placement test",
                "معلم هوشمند / Smart tutor",
                "آزمایشگاه تلفظ / Pronunciation lab",
                "لهجهٔ آمریکایی و بریتانیایی / US & UK accents",
                "اصطلاحات و گرامر عمیق / Idioms & deep grammar",
                "پروفایل بزرگسال و نوجوان / Adult & teen profiles",
                "اندروید و آیفون / Android & iPhone",
              ]}
              shots={[
                { src: "/bio/apps/lingua-370-home.webp", w: 780, h: 1688, fa: "خانهٔ جدید و برنامهٔ روزانه", en: "New home and daily plan" },
                { src: "/bio/apps/lingua-370-city-map.webp", w: 780, h: 1688, fa: "نقشهٔ شهر", en: "City map" },
                { src: "/bio/apps/lingua-370-story.webp", w: 780, h: 1688, fa: "داستان دنباله‌دار", en: "Serial story" },
              ]}
              href="/lingua-ai/LINGUA-AI-3.9.2.apk"
              downloadLabel="دانلود نسخهٔ اندروید (APK v3.9.2)"
              pwaHref="https://kasbokarapp.com/lingua/"
              versionFa="نسخه ۳.۹.۲ · ۲٫۰۹ مگابایت"
              versionEn="Version 3.9.2 · 2.09 MB"
            />
          </div>


          {/* Latest versions of all apps */}
          <div className="mt-10 rounded-3xl border border-border bg-surface p-5 shadow-sm">
            <h3 className="text-lg font-bold">اپ‌های من — آخرین نسخه‌ها</h3>
            <p className="mt-1 text-sm font-medium text-fg/80" dir="ltr">My Apps — latest versions</p>
            <p className="mt-2 text-sm leading-7 text-muted">
              همهٔ اپ‌هایی که ساخته‌ایم، با آخرین نسخهٔ منتشرشده و لینک دانلود یا باز کردن.
            </p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {LATEST_APPS.map((app) => (
                <li key={app.href} className="flex flex-col rounded-2xl border border-border bg-muted/10 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">{app.name}</p>
                      <p className="text-xs text-muted" dir="ltr">{app.nameEn}</p>
                    </div>
                    <span className="shrink-0 rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg/80">
                      {app.versionFa}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-7 text-fg/80">{app.desc}</p>
                  {app.note ? <p className="text-xs leading-6 text-muted">{app.note}</p> : null}
                  <a
                    href={app.href}
                    {...(app.open ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="mt-3 inline-flex min-h-10 items-center gap-2 self-start rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-fg"
                  >
                    {app.open ? <ExternalLink className="size-4" /> : <Download className="size-4" />}
                    {app.open ? "باز کردن" : "دانلود اندروید"}
                    <span className="text-xs opacity-80" dir="ltr">{app.open ? "Open" : "Download"}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <h3 className="mt-10 text-lg font-bold">اپلیکیشن‌های ساخته‌شده برای تاتو</h3>
          <p className="mt-2 text-sm text-muted">
            ابزارهای تخصصی که پیمان برای هنرمندان و هنرجویان تاتو طراحی و منتشر کرده است.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <AppCard
              title="تقویم نوبت رنگی"
              titleEn="Colorful Appointment Calendar"
              desc="اپلیکیشن مدیریت نوبت‌های تاتو با تقویم شمسی، ثبت اطلاعات مشتری، سبک کار، محل بدن و وضعیت پرداخت. مناسب برای استودیوها و هنرمندان مستقل."
              href="https://kasbokarapp.com/pocket/taghvim-nobat-colorful-1.17.0-test.apk"
              color="from-blue-500 to-cyan-500"
            />
            <AppCard
              title="آموزش تاتو رنگی (TattooHub)"
              titleEn="Tattoo Education App"
              desc="اپلیکیشن آموزشی ساختاریافته برای یادگیری اصول تاتو، تکنیک‌ها، بهداشت و مسیر حرفه‌ای شدن. مناسب هنرجویان و علاقه‌مندان."
              href="/downloads/tattoohub-1.2.1.apk"
              color="from-violet-500 to-fuchsia-500"
            />
          </div>
        </section>

        {/* Gallery */}
        <section className="mt-12">
          <h2 className="text-2xl font-bold">گالری نمونه کارها</h2>
          <p className="mt-2 text-sm text-muted">
            برای دیدن طرح‌ها و کارهای اجراشده، اینستاگرام و آلبوم پینترست را ببینید.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <GalleryCard label="رئال و پرتره" href={IG} />
            <GalleryCard label="بلک‌اندگری" href={IG} />
            <GalleryCard label="کاور و بازطراحی" href={IG} />
            <GalleryCard label="مینیمال" href={IG} />
            <GalleryCard label="آلبوم پینترست" href={PINTEREST} external />
            <GalleryCard label="اینستاگرام" href={IG} external />
          </div>
        </section>

        {/* Contact */}
        <section className="mt-12 rounded-3xl border border-border bg-gradient-to-br from-surface to-teal-50/30 p-6 dark:from-surface dark:to-teal-950/20">
          <h2 className="text-2xl font-bold">راه‌های ارتباطی</h2>
          <p className="mt-1 text-sm text-muted">برای مشاوره، نوبت‌دهی و همکاری</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <ContactLink href={`tel:+98${PHONE.slice(1)}`} icon={Phone} label="تماس" value={PHONE_FA} />
            <ContactLink href={WA} icon={MessageCircle} label="واتساپ" value={PHONE_FA} />
            <ContactLink href={IG} icon={Instagram} label="اینستاگرام" value="@peyman_zibaeifar_tattoo" />
            <ContactLink href={TG} icon={Send} label="تلگرام" value="@Peyman_ART" />
          </div>
          <div className="mt-5">
            <Link to="/studio/request" className="inline-flex items-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-fg">
              ثبت درخواست نوبت از سایت
            </Link>
          </div>
        </section>

        <p className="mt-10 text-center text-xs text-muted">آخرین به‌روزرسانی: دسامبر ۲۰۲۶</p>
      </div>
    </Shell>
  );
}

const LATEST_APPS: { name: string; nameEn: string; versionFa: string; desc: string; note?: string; href: string; open?: boolean }[] = [
  {
    name: "رادار — اندروید",
    nameEn: "RADAR for Android",
    versionFa: "نسخه ۱.۸.۰",
    desc: "دستیار شخصی کار، پروژه، فرصت‌ها و مالی، همراه با چت هوش مصنوعی و ساخت استنسیل.",
    note: "بخش تحقیق رادار نیاز به تأیید دارد.",
    href: "/download/radar.apk",
  },
  {
    name: "رادار — آیفون (نسخهٔ وب)",
    nameEn: "RADAR for iPhone (web app)",
    versionFa: "نسخهٔ وب",
    desc: "چت هوش مصنوعی رادار در مرورگر آیفون؛ می‌توان آن را به صفحهٔ اصلی اضافه کرد.",
    note: "استفاده نیاز به تأیید دارد.",
    href: "/radar-web/chat.html",
    open: true,
  },
  {
    name: "LINGUA AI — اندروید",
    nameEn: "LINGUA AI for Android",
    versionFa: "نسخه ۳.۹.۲",
    desc: "آموزش زبان انگلیسی از Pre-A1 تا C2، با مرکز تمرین مکالمه و گفتار، دنبال کردن خودکار جملهٔ فعال هنگام پخش و پاسخ با میکروفون.",
    href: "/lingua-ai/LINGUA-AI-3.9.2.apk",
  },
  {
    name: "LINGUA AI — آیفون (نسخهٔ وب)",
    nameEn: "LINGUA AI for iPhone (web app)",
    versionFa: "نسخهٔ وب",
    desc: "همان اپ آموزش زبان در مرورگر آیفون؛ می‌توان آن را به صفحهٔ اصلی اضافه کرد.",
    href: "https://kasbokarapp.com/lingua/",
    open: true,
  },
  {
    name: "نقطه‌خط",
    nameEn: "Noghte-Khat",
    versionFa: "نسخه ۰.۵.۸",
    desc: "تبدیل عکس به استنسیل تاتو با خط واضح و سایهٔ نقطه‌چین.",
    href: "/api/noghte-khat-apk",
  },
  {
    name: "تقویم نوبت رنگی",
    nameEn: "Colorful Appointment Calendar",
    versionFa: "نسخه ۱.۱۷.۰",
    desc: "مدیریت نوبت‌های تاتو با تقویم شمسی.",
    href: "https://kasbokarapp.com/pocket/taghvim-nobat-colorful-1.17.0-test.apk",
  },
  {
    name: "آموزش تاتو (کلاس آموزش تاتو)",
    nameEn: "Tattoo Class",
    versionFa: "نسخه ۱.۶.۱",
    desc: "دورهٔ آموزشی تاتو برای هنرجویان.",
    href: "https://kasbokarapp.netlify.app/downloads/tattoo-class-1.6.1.apk",
  },
  {
    name: "تاتوهاب",
    nameEn: "TattooHub",
    versionFa: "نسخه ۱.۲.۱",
    desc: "شبکهٔ اجتماعی و آموزش تاتوآرتیست‌ها.",
    href: "/downloads/tattoohub-1.2.1.apk",
  },
  {
    name: "حسابداری فروشگاه تاتو",
    nameEn: "Tattoo Shop Accounting",
    versionFa: "نسخه ۰.۳.۰",
    desc: "حسابداری و مدیریت فروشگاه لوازم تاتو.",
    href: "https://github.com/peymanzibaeifar2032-oss/kasbokarapp/releases/download/shop-acc-v0.3.0/shop-acc-0.3.0.apk",
  },
  {
    name: "موتور جستجوی منابع",
    nameEn: "Resource Search Engine",
    versionFa: "نسخه ۱.۰.۰",
    desc: "جستجوی ویدیوهای یوتیوب، اپ‌های گیت‌هاب و منابع آموزشی رایگان.",
    href: "/downloads/search-engine-1.0.0.apk",
  },
  {
    name: "پژواک",
    nameEn: "Echo",
    versionFa: "نسخه ۰.۱.۰",
    desc: "بازی پازل آرام و آفلاین با موج نور.",
    href: "https://kasbokarapp.netlify.app/downloads/echo-0.1.0.apk",
  },
];

type AppShot = { src: string; w: number; h: number; fa: string; en: string };

function FeaturedApp({
  title,
  titleEn,
  icon,
  iconAlt,
  color,
  descFa,
  descEn,
  chips,
  shots,
  extra,
  shotNoteFa,
  shotNoteEn,
  href,
  downloadLabel,
  pwaHref,
  versionFa,
  versionEn,
}: {
  title: string;
  titleEn: string;
  icon: string;
  iconAlt: string;
  color: string;
  descFa: string;
  descEn: string;
  chips: string[];
  shots: AppShot[];
  extra?: ReactNode;
  shotNoteFa?: string;
  shotNoteEn?: string;
  href: string;
  downloadLabel?: string;
  pwaHref?: string;
  versionFa: string;
  versionEn: string;
}) {
  return (
    <article className="overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
      <div className={`flex items-center gap-3 bg-gradient-to-r ${color} px-5 py-4 text-white`}>
        <img src={icon} alt={iconAlt} width={56} height={56} className="size-14 rounded-2xl bg-white/10 shadow-md" />
        <div>
          <h3 className="text-xl font-black">{title}</h3>
          <p className="text-sm text-white/85" dir="ltr">{titleEn}</p>
        </div>
      </div>
      <div className="p-5">
        <p className="text-sm leading-7 text-fg/90">{descFa}</p>
        <p className="mt-3 text-sm leading-7 text-muted" dir="ltr">{descEn}</p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <li
              key={chip}
              className="rounded-full border border-border bg-muted/20 px-3 py-1 text-xs leading-6 text-fg/80"
            >
              {chip}
            </li>
          ))}
        </ul>
        <div className="-mx-5 mt-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:thin]">
          {shots.map((shot) => (
            <figure key={shot.src} className="w-36 shrink-0 sm:w-44">
              <img
                src={shot.src}
                alt={`${shot.fa} — ${shot.en}`}
                width={shot.w}
                height={shot.h}
                loading="lazy"
                decoding="async"
                className="h-auto w-full rounded-2xl border border-border bg-black/5 shadow-sm"
              />
              <figcaption className="mt-2 px-0.5 text-right">
                <p className="text-xs leading-5 text-fg/80">{shot.fa}</p>
                <p className="text-xs leading-5 text-muted" dir="ltr">{shot.en}</p>
              </figcaption>
            </figure>
          ))}
        </div>
        {shotNoteFa ? (
          <div className="mt-3 space-y-1">
            <p className="text-xs leading-6 text-muted">{shotNoteFa}</p>
            <p className="text-xs leading-6 text-muted" dir="ltr">{shotNoteEn}</p>
          </div>
        ) : null}
        {extra}
        <div className="mt-5 flex flex-wrap gap-3">
          <a
            href={href}
            className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-bold text-primary-fg"
          >
            <Download className="size-4" />
            {downloadLabel ?? "دانلود اندروید"}
          </a>
          {pwaHref ? (
            <a
              href={pwaHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-primary/40 bg-primary/10 px-5 py-2.5 text-sm font-bold text-primary"
            >
              <ExternalLink className="size-4" />
              اجرای نسخهٔ آیفون و وب (PWA)
            </a>
          ) : null}
        </div>
        {pwaHref ? (
          <div className="mt-3 space-y-1">
            <p className="text-xs leading-6 text-muted">
              کاربران آیفون: لینک نسخهٔ آیفون را در Safari باز کن، دکمهٔ اشتراک‌گذاری (Share) را بزن و «Add to Home Screen» (افزودن به صفحهٔ اصلی) را انتخاب کن.
            </p>
            <p className="text-xs leading-6 text-muted" dir="ltr">
              iPhone users: open the iPhone version in Safari, tap Share, then choose “Add to Home Screen”.
            </p>
          </div>
        ) : null}
        <p className="mt-3 text-sm font-medium text-fg/80">{versionFa}</p>
        <p className="text-xs text-muted" dir="ltr">{versionEn}</p>
        <p className="mt-3 text-xs leading-6 text-muted">
          برای نصب روی اندروید، فایل APK را باز کن. اگر پیام «منبع ناشناس» آمد، در تنظیمات اجازهٔ نصب از این منبع را بده.
        </p>
        <p className="text-xs leading-6 text-muted" dir="ltr">
          To install on Android, open the APK. If you are asked to allow installs from unknown sources, permit this source in Settings.
        </p>
      </div>
    </article>
  );
}

function AppCard({ title, titleEn, desc, href, color }: { title: string; titleEn: string; desc: string; href: string; color: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-sm">
      <div className={`bg-gradient-to-r ${color} px-4 py-3 text-white`}>
        <h3 className="font-bold">{title}</h3>
        <p className="text-xs opacity-90" dir="ltr">{titleEn}</p>
      </div>
      <div className="p-4">
        <p className="text-sm leading-7 text-fg/80">{desc}</p>
        <a
          href={href}
          download
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-fg"
        >
          <Download className="size-4" />
          دانلود مستقیم
        </a>
      </div>
    </div>
  );
}

function GalleryCard({ label, href, external }: { label: string; href: string; external?: boolean }) {
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="group relative flex aspect-square items-end overflow-hidden rounded-2xl bg-gradient-to-br from-teal-500 via-cyan-500 to-blue-600 p-3 text-white shadow-md transition hover:scale-[1.02]"
    >
      <span className="relative z-10 text-sm font-bold">{label}</span>
      <div className="absolute inset-0 bg-black/20 transition group-hover:bg-black/10" />
    </a>
  );
}

function ContactLink({ href, icon: Icon, label, value }: { href: string; icon: typeof Phone; label: string; value: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 hover:border-primary/40">
      <div className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-xs text-muted">{label}</p>
        <p className="font-medium" dir="ltr">{value}</p>
      </div>
    </a>
  );
}
