/* MASROOF — Categories & Subcategories Database (15 Groups / 55 Subcategories)
   - 13 Expense Groups (48 Subcategories) -> Quick-Add & Auto-Classification (Voice + AI + Receipt OCR)
   - 1 Income Group (3 Subcategories) + 1 Transfers Group (4 Subcategories) -> Wallet tab
*/
(function () {
  'use strict';

  var EXPENSE_GROUPS = [
    {
      code: 'HS', ar: 'السكن', en: 'Housing', icon: '🏠', color: '#2b6cb0',
      subcategories: [
        { id: 'mortgage', ar: 'قرض عقاري', en: 'Mortgage', icon: '📄', kw: ['قرض عقاري', 'تمويل عقاري', 'قسط شقة', 'قسط بيت', 'mortgage'] },
        { id: 'rent', ar: 'إيجار منزل', en: 'Home Rent', icon: '🏠', kw: ['ايجار', 'إيجار', 'ايجار شقة', 'ايجار منزل', 'ايجار بيت', 'rent'] },
        { id: 'home_services', ar: 'خدمات منزلية', en: 'Home Services', icon: '🪴', kw: ['خدمات منزلية', 'نظافة', 'شغالة', 'بواب', 'حارس', 'أمن', 'كمبوند', 'وديعة صيانة', 'home service', 'cleaning'] },
        { id: 'home_maint', ar: 'صيانة منزلية', en: 'Home Maintenance', icon: '🔧', kw: ['صيانة منزلية', 'سباك', 'كهربائي', 'نجار', 'نقاش', 'تصليح', 'صيانة تكييف', 'صيانة غسالة', 'صيانة ثلاجة', 'maintenance', 'plumber'] }
      ]
    },
    {
      code: 'BL', ar: 'الفواتير والخدمات', en: 'Bills & Utilities', icon: '⚡', color: '#d97706',
      subcategories: [
        { id: 'internet', ar: 'إنترنت', en: 'Internet', icon: '📶', kw: ['انترنت', 'إنترنت', 'نت', 'واي فاي', 'راوتر', 'باقة نت', 'internet', 'wifi', 'dsl', 'adsl', 'we internet'] },
        { id: 'digital_services', ar: 'خدمات رقمية', en: 'Digital Services', icon: '💻', kw: ['خدمات رقمية', 'اشتراك', 'تطبيق', 'اي كلاود', 'جوجل وان', 'شات جي بي تي', 'icloud', 'google one', 'chatgpt', 'subscription', 'app store', 'google play'] },
        { id: 'gas', ar: 'غاز', en: 'Gas', icon: '🔥', kw: ['غاز', 'فاتورة غاز', 'بتروتريد', 'شحن غاز', 'انبوبة', 'petrotrade', 'gas bill'] },
        { id: 'elec_water', ar: 'كهرباء وماء', en: 'Electricity & Water', icon: '⚡', kw: ['كهرباء', 'كهربا', 'نور', 'شحن كهرباء', 'كارت كهرباء', 'ماء', 'مياه', 'ميه', 'فاتورة مياه', 'electricity', 'water bill'] },
        { id: 'mobile_bill', ar: 'فاتورة الموبايل', en: 'Mobile Bill', icon: '📱', kw: ['فاتورة الموبايل', 'فاتورة موبايل', 'رصيد', 'شحن رصيد', 'باقة موبايل', 'فودافون', 'اورنج', 'اتصالات', 'وي', 'vodafone', 'orange', 'etisalat', 'mobile bill'] }
      ]
    },
    {
      code: 'TR', ar: 'المواصلات', en: 'Transport', icon: '🚕', color: '#0284c7',
      subcategories: [
        { id: 'car_wash', ar: 'غسيل سيارة', en: 'Car Wash', icon: '🚿', kw: ['غسيل سيارة', 'غسيل عربية', 'مغسلة', 'car wash'] },
        { id: 'car_maint', ar: 'صيانة سيارة', en: 'Car Maintenance', icon: '🛠️', kw: ['صيانة سيارة', 'صيانة عربية', 'ميكانيكي', 'تغيير زيت', 'كاوتش', 'بطارية عربية', 'قطع غيار', 'توكيل', 'car maintenance', 'oil change'] },
        { id: 'rides', ar: 'توصيل مشاوير', en: 'Rides & Commute', icon: '🚕', kw: ['توصيل مشاوير', 'مشوار', 'اوبر', 'أوبر', 'كريم', 'ان درايف', 'ديدي', 'تاكسي', 'مترو', 'مواصلات', 'اتوبيس', 'سويفل', 'جو باص', 'uber', 'careem', 'indrive', 'didi', 'taxi', 'metro', 'swvl', 'go bus'] },
        { id: 'fuel', ar: 'وقود', en: 'Fuel', icon: '⛽', kw: ['وقود', 'بنزين', 'تفويل', 'سولار', 'بنزينة', 'توتال', 'موبيل', 'شل', 'وطنية', 'تشيل اوت', 'طاقة', 'fuel', 'gasoline', 'petrol', 'total', 'mobil', 'shell', 'chillout', 'wataniya'] }
      ]
    },
    {
      code: 'HC', ar: 'الصحة والعناية', en: 'Health & Care', icon: '💊', color: '#0d9488',
      subcategories: [
        { id: 'optics', ar: 'بصريات', en: 'Optics', icon: '👓', kw: ['بصريات', 'نظارة', 'نضارة', 'عدسات', 'مغربي', 'بركة', 'جولي', 'optics', 'glasses', 'magrabi', 'baraka'] },
        { id: 'salon', ar: 'صالون', en: 'Salon', icon: '💇', kw: ['صالون', 'حلاق', 'كوافير', 'حلاقة', 'قص شعر', 'عناية', 'سبا', 'salon', 'barber', 'haircut', 'spa'] },
        { id: 'gym', ar: 'نادي', en: 'Gym & Club', icon: '💪', kw: ['نادي', 'جيم', 'اشتراك جيم', 'وادي دجلة', 'جولدز جيم', 'مدينتي', 'الرحاب', 'رياضة', 'gym', 'fitness', 'club', 'golds gym', 'la7'] },
        { id: 'pharmacy', ar: 'صيدلية', en: 'Pharmacy', icon: '💊', kw: ['صيدلية', 'صيدليات', 'دواء', 'دوا', 'علاج', 'العزبي', 'سيف', 'مصر', 'رشدي', '19011', 'الطرشوبي', 'pharmacy', 'medicine', 'ezaby', 'seif'] },
        { id: 'hospitals', ar: 'مستشفيات وعيادات', en: 'Hospitals & Clinics', icon: '🏥', kw: ['مستشفى', 'مستشفيات', 'عيادة', 'عيادات', 'دكتور', 'طبيب', 'كشف', 'تحاليل', 'معمل', 'أشعة', 'اسنان', 'أسنان', 'hospital', 'clinic', 'doctor', 'lab', 'dentist'] }
      ]
    },
    {
      code: 'ED', ar: 'التعليم', en: 'Education', icon: '🏫', color: '#4f46e5',
      subcategories: [
        { id: 'school_fees', ar: 'رسوم المدارس', en: 'School Fees', icon: '🏫', kw: ['رسوم المدارس', 'مدرسة', 'مدارس', 'جامعة', 'حضانة', 'مصاريف مدرسة', 'دروس', 'درس خصوصي', 'كتب مدرسية', 'school', 'tuition', 'university', 'nursery'] },
        { id: 'courses', ar: 'شهادات ودورات', en: 'Courses & Certificates', icon: '📜', kw: ['شهادات ودورات', 'كورس', 'كورسات', 'دورة', 'دورات', 'شهادة', 'تدريب', 'امتحان', 'course', 'udemy', 'coursera', 'certificate', 'training'] }
      ]
    },
    {
      code: 'GF', ar: 'الهدايا والتبرعات', en: 'Gifts & Charity', icon: '🎁', color: '#db2777',
      subcategories: [
        { id: 'charity', ar: 'صدقة', en: 'Charity', icon: '🤲', kw: ['صدقة', 'تبرع', 'تبرعات', 'زكاة', 'مصر الخير', 'رسالة', 'بهية', '57357', 'مجدي يعقوب', 'charity', 'donation', 'zakat'] },
        { id: 'gifts', ar: 'هدايا', en: 'Gifts', icon: '🎁', kw: ['هدايا', 'هدية', 'عيد ميلاد', 'ورد', 'بوكيه', 'نقوط', 'عيدية', 'gift', 'present', 'flowers'] }
      ]
    },
    {
      code: 'FD', ar: 'الطعام', en: 'Food & Dining', icon: '🍽️', color: '#ea580c',
      subcategories: [
        { id: 'delivery_apps', ar: 'تطبيقات التوصيل', en: 'Delivery Apps', icon: '🛵', kw: ['تطبيقات التوصيل', 'توصيل طعام', 'دليفري', 'طلبات', 'بريدفاست', 'رابيت', 'انستاشوب', 'المنيوز', 'مرسول', 'talabat', 'breadfast', 'rabbit', 'instashop', 'elmenus', 'mrsool', 'delivery'] },
        { id: 'cafes', ar: 'مقاهي', en: 'Cafes', icon: '☕', kw: ['مقاهي', 'مقهى', 'كافيه', 'قهوة', 'كوفي', 'شاي', 'نسكافيه', 'ستاربكس', 'كوستا', 'سيلانترو', 'بينوز', 'دانكن', 'كاريبو', 'cafe', 'coffee', 'starbucks', 'costa', 'cilantro', 'dunkin', 'caribou'] },
        { id: 'restaurants', ar: 'مطاعم', en: 'Restaurants', icon: '🍽️', kw: ['مطاعم', 'مطعم', 'اكل', 'أكل', 'غدا', 'غداء', 'عشا', 'عشاء', 'فطار', 'وجبة', 'سوشي', 'برجر', 'بيتزا', 'شاورما', 'كشري', 'مشويات', 'فرايد تشيكن', 'ماكدونالدز', 'كنتاكي', 'كاتسو', 'restaurant', 'sushi', 'katsu', 'burger', 'pizza', 'mcdonalds', 'kfc', 'dining', 'food'] },
        { id: 'hypermarket', ar: 'هايبر ماركت', en: 'Hypermarket & Groceries', icon: '🛒', kw: ['هايبر ماركت', 'سوبر ماركت', 'سوبرماركت', 'بقالة', 'خضار', 'خضراوات', 'فاكهة', 'فواكه', 'مقاضي', 'كارفور', 'هايبر وان', 'سعودي', 'سبينيس', 'مترو', 'كازيون', 'بيم', 'فتح الله', 'وش الخير', 'الحسيني', 'hypermarket', 'supermarket', 'grocery', 'groceries', 'carrefour', 'spinneys', 'seoudi', 'kazyon', 'bim'] },
        { id: 'meat_poultry', ar: 'توصيل لحوم و دواجن', en: 'Meat & Poultry', icon: '🍗', kw: ['توصيل لحوم', 'لحوم', 'لحمة', 'جزار', 'جزارة', 'دواجن', 'فراخ', 'سمك', 'أسماك', 'كبدة', 'meat', 'poultry', 'chicken', 'butcher', 'seafood'] },
        { id: 'sweets', ar: 'حلويات', en: 'Sweets & Bakery', icon: '🍰', kw: ['حلويات', 'حلوى', 'حلواني', 'مخبز', 'فرن', 'عيش', 'تورتة', 'جاتوه', 'ايس كريم', 'العبد', 'تسيباس', 'ايتوال', 'لابوار', 'مونجيني', 'ب لبن', 'قويدر', 'سينابون', 'sweets', 'dessert', 'bakery', 'cake', 'ice cream', 'cinnabon'] }
      ]
    },
    {
      code: 'SH', ar: 'التسوق', en: 'Shopping', icon: '🛍️', color: '#7c3aed',
      subcategories: [
        { id: 'store', ar: 'متجر', en: 'General Store', icon: '🛍️', kw: ['متجر', 'تسوق', 'مول', 'امازون', 'أمازون', 'نون', 'جوميا', 'مينيسو', 'التوحيد والنور', 'مكتبة', 'قرطاسية', 'amazon', 'noon', 'jumia', 'miniso', 'shopping', 'store'] },
        { id: 'furniture', ar: 'أثاث', en: 'Furniture & Home', icon: '🛋️', kw: ['أثاث', 'اثاث', 'مفروشات', 'سجاد', 'ديكور', 'ايكيا', 'هوم سنتر', 'قباني', 'النساجون', 'زارا هوم', 'ikea', 'home centre', 'furniture', 'kabbani'] },
        { id: 'clothing', ar: 'ملابس', en: 'Clothing & Shoes', icon: '👕', kw: ['ملابس', 'هدوم', 'لبس', 'أحذية', 'جزمة', 'شنطة', 'زارا', 'اتش اند ام', 'وايكيكي', 'ديفاكتو', 'نايكي', 'اديداس', 'تاون تيم', 'قطونيل', 'شي ان', 'zara', 'h&m', 'lc waikiki', 'defacto', 'nike', 'adidas', 'shein', 'clothing', 'shoes'] },
        { id: 'beauty', ar: 'تجميل و عطور', en: 'Beauty & Perfumes', icon: '💄', kw: ['تجميل', 'عطور', 'برفان', 'عطر', 'مكياج', 'ميك اب', 'بشرة', 'شعر', 'باث اند بودي', 'ذا بودي شوب', 'ماك', 'مزايا', 'فيسز', 'العربية للعود', 'beauty', 'perfume', 'cosmetics', 'makeup', 'bath & body'] },
        { id: 'jewelry', ar: 'مجوهرات و إكسسوارات', en: 'Jewelry & Accessories', icon: '💍', kw: ['مجوهرات', 'إكسسوارات', 'اكسسوارات', 'ساعة', 'ساعات', 'خاتم', 'باندورا', 'سواروفسكي', 'لازوردي', 'داماس', 'سواتش', 'كاسيو', 'jewelry', 'accessories', 'watch', 'pandora', 'swarovski'] },
        { id: 'electronics', ar: 'إلكترونيات', en: 'Electronics', icon: '🔌', kw: ['إلكترونيات', 'الكترونيات', 'موبايل', 'هاتف', 'لابتوب', 'كمبيوتر', 'شاحن', 'سماعة', 'أجهزة كهربائية', 'بي تك', 'العربي', 'تو بي', 'رنين', 'راية', 'تريدلاين', 'سامسونج', 'شاومي', 'electronics', 'b.tech', '2b', 'raneen', 'samsung', 'apple'] }
      ]
    },
    {
      code: 'TV', ar: 'السفر', en: 'Travel', icon: '✈️', color: '#0369a1',
      subcategories: [
        { id: 'flight', ar: 'تذكرة طيران', en: 'Flight Ticket', icon: '✈️', kw: ['تذكرة طيران', 'طيران', 'تذكرة سفر', 'سفر', 'مطار', 'مصر للطيران', 'flight', 'airline', 'egyptair', 'ticket', 'travel'] },
        { id: 'lodging', ar: 'مسكن', en: 'Hotel & Lodging', icon: '🏨', kw: ['مسكن', 'فندق', 'حجز فندق', 'شاليه', 'منتجع', 'مصيف', 'ساحل', 'hotel', 'resort', 'booking', 'airbnb', 'stay'] }
      ]
    },
    {
      code: 'EN', ar: 'الترفيه', en: 'Entertainment', icon: '🎬', color: '#9333ea',
      subcategories: [
        { id: 'cinema', ar: 'سينما', en: 'Cinema', icon: '🎬', kw: ['سينما', 'فيلم', 'تذكرة سينما', 'فوكس سينما', 'رينيسانس', 'بوينت 90', 'جالاكسي', 'cinema', 'movie', 'vox'] },
        { id: 'streaming', ar: 'خدمات البث', en: 'Streaming', icon: '📺', kw: ['خدمات البث', 'نتفليكس', 'شاهد', 'واتش ات', 'سبوتيفاي', 'انغامي', 'يوتيوب بريميوم', 'netflix', 'shahid', 'watch it', 'spotify', 'anghami', 'disney', 'youtube'] },
        { id: 'events', ar: 'فعاليات', en: 'Events & Parks', icon: '🎪', kw: ['فعاليات', 'حفلة', 'مسرح', 'ملاهي', 'ماجيك بلانت', 'كيدزانيا', 'باونس', 'خروجة', 'فسحة', 'event', 'concert', 'magic planet', 'kidzania'] },
        { id: 'gaming', ar: 'قيمنق', en: 'Gaming', icon: '🎮', kw: ['قيمنق', 'العاب', 'ألعاب', 'بلايستيشن', 'اكس بوكس', 'ستيم', 'ببجي', 'gaming', 'playstation', 'psn', 'xbox', 'steam', 'games'] },
        { id: 'hobbies', ar: 'هوايات', en: 'Hobbies', icon: '🎨', kw: ['هوايات', 'رسم', 'كتب', 'رواية', 'تصوير', 'موسيقى', 'ديوان', 'مكتبة الف', 'الشروق', 'hobby', 'books', 'art', 'music'] }
      ]
    },
    {
      code: 'IN', ar: 'الاستثمار', en: 'Investment', icon: '📈', color: '#15803d',
      subcategories: [
        { id: 'precious_metals', ar: 'المعادن الثمينة', en: 'Precious Metals', icon: '🏅', kw: ['المعادن الثمينة', 'ذهب', 'دهب', 'سبيكة', 'جنيه ذهب', 'فضة', 'بي تي سي', 'gold', 'silver', 'btc gold'] },
        { id: 'stocks', ar: 'أسهم', en: 'Stocks', icon: '📈', kw: ['أسهم', 'اسهم', 'بورصة', 'ثاندر', 'تداول', 'stocks', 'thndr', 'egx'] },
        { id: 'funds', ar: 'صناديق استثمار', en: 'Investment Funds', icon: '💹', kw: ['صناديق استثمار', 'صندوق استثمار', 'شهادة استثمار', 'وديعة', 'mutual fund', 'investment fund'] },
        { id: 'gamaya', ar: 'صرف جمعية', en: 'Savings Circle', icon: '🤝', kw: ['صرف جمعية', 'جمعية', 'قسط جمعية', 'ماني فيلوز', 'moneyfellows', 'gamaya'] },
        { id: 'crypto', ar: 'عملات رقمية', en: 'Crypto', icon: '🪙', kw: ['عملات رقمية', 'بيتكوين', 'كريبتو', 'بينانس', 'usdt', 'crypto', 'bitcoin', 'binance'] }
      ]
    },
    {
      code: 'GV', ar: 'الحكومة', en: 'Government', icon: '🏛️', color: '#475569',
      subcategories: [
        { id: 'gov_fees', ar: 'رسوم حكومية', en: 'Government Fees', icon: '🏛️', kw: ['رسوم حكومية', 'مرور', 'مخالفة', 'مخالفات', 'رخصة', 'جواز سفر', 'بطاقة', 'شهر عقاري', 'ضرائب', 'تأمينات', 'حكومة', 'فوري حكومي', 'government', 'tax', 'traffic', 'passport', 'license'] }
      ]
    },
    {
      code: 'MX', ar: 'أخرى', en: 'Other', icon: '❓', color: '#64748b',
      subcategories: [
        { id: 'uncategorized', ar: 'غير مصنف', en: 'Uncategorized', icon: '❓', kw: ['غير مصنف', 'أخرى', 'اخرى', 'متنوع', 'نثريات', 'other', 'misc', 'uncategorized'] }
      ]
    }
  ];

  var WALLET_INCOME = [
    { id: 'salary', ar: 'الراتب الأساسي', en: 'Basic Salary', icon: '💼' },
    { id: 'cashback', ar: 'كاش باك', en: 'Cashback', icon: '💵' },
    { id: 'other_income', ar: 'عوائد أخرى', en: 'Other Returns', icon: '💰' }
  ];

  var WALLET_TRANSFERS = [
    { id: 'cash_withdrawal', ar: 'سحب نقدي', en: 'Cash Withdrawal', icon: '💵', kind: 'withdraw' },
    { id: 'own_transfer', ar: 'تحويل بين حساباتي', en: 'Between My Accounts', icon: '🔄', kind: 'transfer' },
    { id: 'transfer_others', ar: 'تحويل للآخرين', en: 'Transfer to Others', icon: '📤', kind: 'transfer' },
    { id: 'other_transfers', ar: 'تحويلات أخرى', en: 'Other Transfers', icon: '🔀', kind: 'transfer' }
  ];

  /* Map legacy Masroof codes -> new 13-group icons & codes */
  var LEGACY_ICON_MAP = {
    GR: '🛒', HM: '🛒', FR: '🍽️', FD: '🍽️', MD: '🍗', SW: '🍰', CO: '☕', CS: '☕',
    IE: '⚡', IG: '🔥', IW: '⚡', IT: '📶', IM: '📱',
    TR: '🚕', FL: '⛽', CM: '🛠️',
    HA: '💊', PH: '💊', DR: '🏥',
    SH: '🛍️', CL: '👕', EL: '🔌',
    EN: '🎬', ED: '🏫', GF: '🎁', ZK: '🤲',
    HS: '🏠', BL: '⚡', HC: '💊', TV: '✈️', IN: '📈', GV: '🏛️', MX: '❓'
  };

  function norm(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/[ىی]/g, 'ي')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var byCode = {};
  var flatRules = [];

  EXPENSE_GROUPS.forEach(function (g) {
    byCode[g.code] = g;
    flatRules.push({ term: norm(g.ar), code: g.code, subAr: '', icon: g.icon, prio: 1 });
    flatRules.push({ term: norm(g.en), code: g.code, subAr: '', icon: g.icon, prio: 1 });
    (g.subcategories || []).forEach(function (sub) {
      flatRules.push({ term: norm(sub.ar), code: g.code, subAr: sub.ar, icon: sub.icon, prio: 2 });
      flatRules.push({ term: norm(sub.en), code: g.code, subAr: sub.ar, icon: sub.icon, prio: 2 });
      (sub.kw || []).forEach(function (kw) {
        flatRules.push({ term: norm(kw), code: g.code, subAr: sub.ar, icon: sub.icon, prio: 3 });
      });
    });
  });

  flatRules = flatRules.filter(function (r) { return r.term.length >= 2; });
  flatRules.sort(function (a, b) { return b.term.length - a.term.length || a.prio - b.prio; });

  function getIcon(codeOrName) {
    if (!codeOrName) return '❓';
    var key = String(codeOrName).trim();
    if (byCode[key]) return byCode[key].icon;
    if (LEGACY_ICON_MAP[key]) return LEGACY_ICON_MAP[key];
    var n = norm(key);
    for (var i = 0; i < flatRules.length; i++) {
      if (flatRules[i].term === n) return flatRules[i].icon;
    }
    return '';
  }

  function classifyText(text, availableCats) {
    var n = ' ' + norm(text) + ' ';
    if (!n.trim()) return null;
    var allowed = null;
    if (Array.isArray(availableCats) && availableCats.length) {
      allowed = {};
      availableCats.forEach(function (c) { allowed[c.code] = true; });
    }
    for (var i = 0; i < flatRules.length; i++) {
      var r = flatRules[i];
      if (allowed && !allowed[r.code]) continue;
      if (n.indexOf(' ' + r.term + ' ') !== -1 || (r.term.length >= 4 && n.indexOf(r.term) !== -1)) {
        return { code: r.code, subAr: r.subAr, icon: r.icon };
      }
    }
    return null;
  }

  function getDefaultExpenseCategories() {
    return EXPENSE_GROUPS.map(function (g) {
      return { code: g.code, ar: g.ar, en: g.en, icon: g.icon, color: g.color };
    });
  }

  function enrichCategoriesForAI(cats) {
    return (cats || []).map(function (c) {
      var g = byCode[c.code];
      var subs = g ? g.subcategories.map(function (s) { return s.ar + ' (' + s.en + ')'; }) : [];
      return { code: c.code, ar: c.ar, en: c.en, subcategories: subs };
    });
  }


  var LEGACY_CODE_MAP = {"GR":"FD","HM":"FD","FR":"FD","MD":"FD","SW":"FD","CO":"FD","CS":"FD","G":"FD","C":"FD","S":"FD","IE":"BL","GW":"BL","IT":"BL","IG":"BL","IW":"BL","IM":"BL","EI":"BL","TI":"BL","CG":"TR","CM":"TR","FL":"TR","T":"TR","CL":"SH","HA":"SH","FA":"SH","SP":"SH","EL":"SH","H":"SH","GMC":"SH","GM":"SH","PH":"HC","HT":"HC","DR":"HC","ZK":"GF","E":"EN","O":"MX"};

  function isCoastSokhna(itemOrText) {
    var txt = '';
    if (typeof itemOrText === 'string') {
      txt = itemOrText;
    } else if (itemOrText && typeof itemOrText === 'object') {
      txt = [itemOrText.shopName, itemOrText.shop, itemOrText.title, itemOrText.note, itemOrText.label].filter(Boolean).join(' ');
    }
    var n = norm(txt);
    return n.indexOf('كوست السخنه') !== -1 || n.indexOf('كوست سخنه') !== -1 || n.indexOf('coast sokhna') !== -1;
  }

  function mapLegacyCode(code, itemOrText) {
    if (itemOrText && (code === 'FA' || code === 'SH') && isCoastSokhna(itemOrText)) return 'HS';
    if (!code || typeof code !== 'string') return code;
    return LEGACY_CODE_MAP[code] || code;
  }

  function migrateLegacyData() {
    try {
      if (typeof localStorage === 'undefined') return;
      if (localStorage.getItem('masroof-legacy-cats-migrated-v3')) return;

      /* 1. Expenses */
      var rawExp = localStorage.getItem('masroof-expenses-v1');
      if (rawExp) {
        var exp = JSON.parse(rawExp);
        if (Array.isArray(exp)) {
          var changed = false;
          var nextExp = exp.map(function (item) {
            if (!item || typeof item !== 'object') return item;
            var mapped = mapLegacyCode(item.category, item);
            if (mapped !== item.category) {
              changed = true;
              return Object.assign({}, item, { category: mapped });
            }
            return item;
          });
          if (changed) localStorage.setItem('masroof-expenses-v1', JSON.stringify(nextExp));
        }
      }

      /* 2. Budgets (sum merged category limits) */
      var rawBud = localStorage.getItem('masroof-budgets-v1');
      if (rawBud) {
        var bud = JSON.parse(rawBud);
        if (bud && typeof bud === 'object' && !Array.isArray(bud)) {
          var nextBud = {};
          Object.keys(bud).forEach(function (k) {
            var nk = mapLegacyCode(k);
            var val = Number(bud[k]) || 0;
            if (val > 0) nextBud[nk] = Math.round(((nextBud[nk] || 0) + val) * 100) / 100;
          });
          localStorage.setItem('masroof-budgets-v1', JSON.stringify(nextBud));
        }
      }

      /* 3. Recurring & Prepaid */
      ['masroof-recurring-expenses-v1', 'masroof-prepaid-expenses-v1'].forEach(function (k) {
        var raw = localStorage.getItem(k);
        if (!raw) return;
        var arr = JSON.parse(raw);
        if (!Array.isArray(arr)) return;
        var ch = false;
        var next = arr.map(function (it) {
          if (!it || typeof it !== 'object') return it;
          var m = mapLegacyCode(it.category, it);
          if (m !== it.category) { ch = true; return Object.assign({}, it, { category: m }); }
          return it;
        });
        if (ch) localStorage.setItem(k, JSON.stringify(next));
      });

      /* 4. Shop -> Category memory */
      var rawMap = localStorage.getItem('masroof-category-map-v1');
      if (rawMap) {
        var mp = JSON.parse(rawMap);
        if (mp && typeof mp === 'object' && !Array.isArray(mp)) {
          var nextMp = {};
          Object.keys(mp).forEach(function (shop) {
            nextMp[shop] = mapLegacyCode(mp[shop], shop);
          });
          localStorage.setItem('masroof-category-map-v1', JSON.stringify(nextMp));
        }
      }

      localStorage.setItem('masroof-legacy-cats-migrated-v3', '1');
    } catch (e) {}
  }

  migrateLegacyData();

  window.MasroofCategoriesDB = {
    version: '2.0.0',
    groups: EXPENSE_GROUPS,
    walletIncome: WALLET_INCOME,
    walletTransfers: WALLET_TRANSFERS,
    getIcon: getIcon,
    classifyText: classifyText,
    getDefaultExpenseCategories: getDefaultExpenseCategories,
    enrichCategoriesForAI: enrichCategoriesForAI,
    mapLegacyCode: mapLegacyCode
  };
})();
