import type { VolumeMetadata } from './types';

export const BRAND_SIGNATURE = 'ᗪᗩᖇᗩᑎᎥƳᗩ';
export const AUTHOR_SIGNATURE = 'ᗪᗩᖇƳOᑌᔕᕼ.ᖇ';

export const DATA_URLS = {
  manifest: 'https://daraniyaproject.github.io/daraniya-docs/data/manifest.json',
  vol3: 'https://daraniyaproject.github.io/daraniya-docs/data/vol3_charts_data.json',
  results: 'https://daraniyaproject.github.io/daraniya-docs/data/results.json',
  webData: 'https://daraniyaproject.github.io/daraniya-docs/data/web_data.json',
} as const;

export const ARTWORK_URLS = {
  hero: 'https://daraniyaproject.github.io/daraniya-docs/assets/hero.jpg',
  vol1: 'https://daraniyaproject.github.io/daraniya-docs/assets/vol1.jpg',
  vol2: 'https://daraniyaproject.github.io/daraniya-docs/assets/vol2.jpg',
  vol3: 'https://daraniyaproject.github.io/daraniya-docs/assets/vol3.jpg',
  vol4: 'https://daraniyaproject.github.io/daraniya-docs/assets/vol4.jpg',
} as const;

export const VOLUME_MARKDOWN_URLS = {
  vol1: 'https://raw.githubusercontent.com/daraniyaproject/daraniya-docs/main/src/data/DARANIYA_4Engines_Simple_Guide.md',
  vol2: 'https://raw.githubusercontent.com/daraniyaproject/daraniya-docs/main/src/data/DARANIYA_4Engines_Logic_Guide.md',
  vol3: 'https://raw.githubusercontent.com/daraniyaproject/daraniya-docs/main/src/data/DARANIYA_4Engines_Performance_Report.md',
  vol4: 'https://raw.githubusercontent.com/daraniyaproject/daraniya-docs/main/src/data/DARANIYA_Engine1_Clustering_Guide.md',
} as const;

/** Unified luxury obsidian palette tokens */
export const LUXURY_PALETTE = {
  obsidian: '#070B14',
  titanium: '#94A3B8',
  iceCyan: '#38BDF8',
  emeraldJade: '#10B981',
  champagneGold: '#D4AF37',
  amethyst: '#A78BFA',
} as const;

export const ENGINE_SPECS = [
  {
    id: 'E1',
    version: 'stage40.3',
    nameFa: 'موتور ۱ · موج‌سوار ساختاری',
    roleEn: 'Wave Rider',
    chartsCount: 10,
    accentHex: LUXURY_PALETTE.iceCyan,
    summary:
      'شناسایی روند و موج‌های پرقدرت ساختاری روی ۱۰ چارت زنده (طلا، نقره، یورو، نزدک، بیت‌کوین).',
  },
  {
    id: 'E2',
    version: 'v1.3',
    nameFa: 'موتور ۲ · بازگشت به تعادل',
    roleEn: 'Mean Reversion',
    chartsCount: 4,
    accentHex: LUXURY_PALETTE.emeraldJade,
    summary:
      'شکار کشیدگی‌های افراطی قیمت و بازگشت کشسان به میانگین با فیلتر همبستگی شاخص دلار.',
  },
  {
    id: 'E3',
    version: 'v1.3',
    nameFa: 'موتور ۳ · هم‌حرکتی جفتی',
    roleEn: 'Co-Movement',
    chartsCount: 4,
    accentHex: LUXURY_PALETTE.champagneGold,
    summary:
      'رصد هم‌زمانی و واگرایی دارایی‌های همبسته برای شکار حرکت‌های هماهنگ بازار.',
  },
  {
    id: 'E4',
    version: 'v1.2',
    nameFa: 'موتور ۴ · شتاب کریپتو',
    roleEn: 'Crypto Momentum',
    chartsCount: 5,
    accentHex: LUXURY_PALETTE.amethyst,
    summary:
      'تسخیر جهش‌های پرشتاب رمزارزها با مدیریت فشردگی نوسان و توقف پویا.',
  },
] as const;

export const VERIFIED_WINDOWS_HEADLINE = [
  { key: '3M', labelFa: 'سه ماهه (۳M)', returnPct: '+152.85%', pf: '1.94', maxDd: '7.89%', retDd: '19.37' },
  { key: '6M', labelFa: 'شش ماهه (۶M)', returnPct: '+189.81%', pf: '1.66', maxDd: '15.57%', retDd: '12.19' },
  { key: '1Y', labelFa: 'یک‌ساله ۲۰۲۶ (۱Y)', returnPct: '+308.65%', pf: '1.73', maxDd: '15.57%', retDd: '19.82' },
  { key: '2Y', labelFa: 'دوساله ۲۰۲۵–۲۰۲۶ (۲Y)', returnPct: '+391.86%', pf: '1.65', maxDd: '18.47%', retDd: '21.22' },
] as const;

export const VOLUMES_METADATA: VolumeMetadata[] = [
  {
    id: 'vol1',
    numberFa: 'جلد ۱',
    dateLabel: '۲ دی ۱۴۰۵ · ۲۳ دسامبر ۲۰۲۶',
    title: 'داستان و معماری چهار موتور',
    subtitle: 'هم‌افزایی چهار ذهن مستقل روی ۲۳ چارت زنده',
    description:
      'روایت شفاف چهار ذهن مستقل روی ۲۳ چارت زنده؛ هر موتور کی وارد صحنه می‌شود و چگونه از سرمایه نگهبانی می‌کند.',
    sceneCaption:
      'معماری چهارگانهٔ دارانیا: چهار استراتژی هم‌افزا گرد هستهٔ سرمایهٔ مشترک با انضباط ریسک مستقل.',
    sculptureLegend: [
      {
        code: 'E1',
        label: 'موج‌سوار (Wave Rider)',
        detail: '۱۰ چارت روندی · طلا، شاخص‌ها و کریپتو',
        accentHex: LUXURY_PALETTE.iceCyan,
      },
      {
        code: 'E2',
        label: 'بازگشت به میانگین',
        detail: '۴ چارت تعادلی با فیلتر شاخص دلار',
        accentHex: LUXURY_PALETTE.emeraldJade,
      },
      {
        code: 'E3',
        label: 'هم‌حرکتی (Co-Movement)',
        detail: '۴ چارت همگام‌سازی جفتی بازار',
        accentHex: LUXURY_PALETTE.champagneGold,
      },
      {
        code: 'E4',
        label: 'شتاب کریپتو',
        detail: '۵ چارت جهش و فشردگی نوسان رمزارزها',
        accentHex: LUXURY_PALETTE.amethyst,
      },
    ],
    highlights: [
      { label: 'چارت‌های زنده', value: '23', sublabel: 'پراکنده روی ۴ موتور مستقل' },
      { label: 'سرمایهٔ مبنا', value: '$2,000', sublabel: 'موتور سرمایهٔ مجازی ماهانه' },
      { label: 'نسخهٔ سبد', value: 'stage40.3', sublabel: 'E1 + E2 v1.3 + E3 v1.3 + E4 v1.2' },
    ],
  },
  {
    id: 'vol2',
    numberFa: 'جلد ۲',
    dateLabel: '۳ دی ۱۴۰۵ · ۲۴ دسامبر ۲۰۲۶',
    title: 'منطق محاسباتی چهار موتور',
    subtitle: 'خط‌کش‌های مشترک نوسان، میانگین‌ها و Z-Score',
    description:
      'کالبدشکافی خط‌کش‌های مشترک ATR، میانگین‌ها و Z-Score، و منطق ورود و خروج هر یک از چهار موتور زنده.',
    sceneCaption:
      'هستهٔ محاسباتی یکپارچه: نرمال‌سازی ریسک با ATR و تبدیل ۱۹ ویژگی ساختاری به تصمیم‌های ورود و خروج دقیق.',
    sculptureLegend: [
      {
        code: 'ATR',
        label: 'خط‌کش نوسان',
        detail: 'مقیاس‌بندی یکسان ریسک در همهٔ نمادها',
        accentHex: LUXURY_PALETTE.iceCyan,
      },
      {
        code: 'EMA',
        label: 'میانگین‌های متحرک',
        detail: 'هم‌راستایی ساختار روند سریع و کند',
        accentHex: LUXURY_PALETTE.emeraldJade,
      },
      {
        code: 'Z-SC',
        label: 'امتیاز استاندارد Z-Score',
        detail: 'سنجش انحراف آماری و کشیدگی قیمت',
        accentHex: LUXURY_PALETTE.champagneGold,
      },
      {
        code: 'DCH',
        label: 'کانال دونچیان و شندلیر',
        detail: 'شکست ساختاری و حد ضرر تعقیبی پویا',
        accentHex: LUXURY_PALETTE.amethyst,
      },
    ],
    highlights: [
      { label: 'خط‌کش مشترک', value: 'ATR', sublabel: 'نرمال‌سازی ریسک در همهٔ نمادها' },
      { label: 'ویژگی‌های تحلیلی', value: '19', sublabel: 'متغیر استانداردشده در مدل‌سازی' },
      { label: 'هستهٔ اجرا', value: '4 Core', sublabel: 'منطق ورود و خروج مجزا برای هر موتور' },
    ],
  },
  {
    id: 'vol3',
    numberFa: 'جلد ۳',
    dateLabel: '۷ دی ۱۴۰۵ · ۲۸ دسامبر ۲۰۲۶',
    title: 'گزارش بازدهی و کارنامه',
    subtitle: 'منحنی واقعی رشد تجمعی و چهار نقطهٔ عطف حسابرسی‌شدهٔ stage40.3',
    description:
      'کارنامهٔ حسابرسی‌شدهٔ بازدهی، اعتبار آماری و چهرهٔ ضررها در چهار موتور، به زبانی ساده و شفاف.',
    sceneCaption:
      'آثار استودیویی کارنامه همراه با منحنی تعاملی دوبعدی رشد سرمایه و چهار نقطهٔ عطف حسابرسی‌شده (3M، 6M، 1Y، 2Y).',
    sculptureLegend: [
      {
        code: '3M',
        label: 'سه‌ماهه اخیر',
        detail: '+152.85% بازدهی · PF 1.94 · DD 7.89%',
        accentHex: LUXURY_PALETTE.iceCyan,
      },
      {
        code: '6M',
        label: 'شش‌ماهه دوم ۲۰۲۶',
        detail: '+189.81% بازدهی · PF 1.66 · DD 15.57%',
        accentHex: LUXURY_PALETTE.emeraldJade,
      },
      {
        code: '1Y',
        label: 'سال کامل ۲۰۲۶',
        detail: '+308.65% بازدهی · PF 1.73 · Ret/DD 19.82',
        accentHex: LUXURY_PALETTE.champagneGold,
      },
      {
        code: '2Y',
        label: 'دوساله ۲۰۲۵–۲۰۲۶',
        detail: '+391.86% بازدهی · PF 1.65 · Ret/DD 21.22',
        accentHex: LUXURY_PALETTE.amethyst,
      },
    ],
    highlights: [
      { label: 'بازدهی ۲ ساله', value: '+391.86%', sublabel: 'بازهٔ مشترک ۲۰۲۵–۲۰۲۶' },
      { label: 'ضریب سود (PF)', value: '1.65', sublabel: 'نسبت بازدهی به افت ۲۱.۲۲' },
      { label: 'بیشینه افت سرمایه', value: '18.47%', sublabel: 'حسابرسی‌شده روی مبنای $2,000' },
    ],
  },
  {
    id: 'vol4',
    numberFa: 'جلد ۴',
    dateLabel: '۴ دی ۱۴۰۵ · ۲۵ دسامبر ۲۰۲۶',
    title: 'کالبدشکافی خوشه‌بندی موتور ۱',
    subtitle: 'پژوهش ۱٬۸۲۸ معامله و چهار خوشهٔ C0 تا C3',
    description:
      'راهنمای سادهٔ خوشه‌بندی ۱٬۸۲۸ معاملهٔ پژوهش stage40.2 و پاسخ این پرسش که آیا خوشهٔ سمیِ قابل‌حذف وجود دارد.',
    sceneCaption:
      'تشریح چهار خوشهٔ آماری (C0–C3) در فضای PCA با شباهت کسینوسی ۰.۹۷۰ میان ساختار برد و باخت.',
    sculptureLegend: [
      {
        code: 'C0',
        label: 'خوشهٔ C0',
        detail: 'هم‌جهت با CRS · OOS PF 2.16',
        accentHex: LUXURY_PALETTE.iceCyan,
      },
      {
        code: 'C1',
        label: 'خوشهٔ C1',
        detail: 'ساختار متعادل و پایدار در هر دو دوره',
        accentHex: LUXURY_PALETTE.emeraldJade,
      },
      {
        code: 'C2',
        label: 'خوشهٔ C2',
        detail: 'دامنهٔ بازگشتی با بازده مثبت خارج از نمونه',
        accentHex: LUXURY_PALETTE.champagneGold,
      },
      {
        code: 'C3',
        label: 'خوشهٔ C3',
        detail: 'معاملات تداومی · صفر خوشهٔ سمی',
        accentHex: LUXURY_PALETTE.amethyst,
      },
    ],
    highlights: [
      { label: 'معاملات واقعی', value: '1,828', sublabel: '۱٬۰۲۸ آموزش + ۸۰۰ آزمون OOS' },
      { label: 'شباهت کسینوسی', value: '0.970', sublabel: 'هم‌پوشانی ساختاری برد و باخت' },
      { label: 'خوشهٔ سمی', value: '0', sublabel: 'هر ۴ خوشه در OOS سودده مانده‌اند' },
    ],
  },
];
