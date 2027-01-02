/* MASROOF — Categories & Subcategories Database v4.0 (15 Groups / 55 Subcategories)
   - 1 Income Group (3 Subcategories)
   - 13 Expense Groups (48 Subcategories)
   - 1 Transfers Group (4 Subcategories)
   - Persistent custom tree in localStorage ("masroof-categories-tree-v2")
   - Smart v4 Migration: updates masroof-categories-v1 AND intelligently re-classifies
     existing expenses into Main Group + Subcategory (using merchant names, keywords, and legacy fallback).
*/
(function () {
  'use strict';

  var TREE_KEY = 'masroof-categories-tree-v2';
  var MIG_KEY = 'masroof-legacy-cats-migrated-v4';

  var DEFAULT_EXPENSE_GROUPS = [
    {
      code: 'HS', ar: 'السكن', en: 'Housing', icon: '🏠', color: '#2b6cb0',
      subcategories: [
        { id: 'mortgage', ar: 'قرض عقاري', en: 'Mortgage', icon: '📄', kw: ['قرض عقاري', 'تمويل عقاري', 'قسط شقة', 'قسط بيت', 'قسط عقار', 'كوست السخنة', 'كوست سخنة', 'coast sokhna', 'mortgage'] },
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
        { id: 'mobile_bill', ar: 'فاتورة الموبايل', en: 'Mobile Bill', icon: '📱', kw: ['فاتورة الموبايل', 'فاتورة موبايل', 'رصيد', 'شحن رصيد', 'باقة موبايل', 'فودافون', 'اورنج', 'اتصالات', 'وي', 'فوري', 'vodafone', 'orange', 'etisalat', 'fawry', 'mobile bill'] }
      ]
    },
    {
      code: 'TR', ar: 'المواصلات', en: 'Transport', icon: '🚕', color: '#0284c7',
      subcategories: [
        { id: 'car_wash', ar: 'غسيل سيارة', en: 'Car Wash', icon: '🚿', kw: ['غسيل سيارة', 'غسيل عربية', 'مغسلة', 'car wash'] },
        { id: 'car_maint', ar: 'صيانة سيارة', en: 'Car Maintenance', icon: '🛠️', kw: ['صيانة سيارة', 'صيانة عربية', 'ميكانيكي', 'تغيير زيت', 'كاوتش', 'بطارية عربية', 'قطع غيار', 'توكيل', 'car maintenance', 'oil change'] },
        { id: 'rides', ar: 'توصيل مشاوير', en: 'Rides & Commute', icon: '🚕', kw: ['توصيل مشاوير', 'مشوار', 'اوبر', 'أوبر', 'كريم', 'ان درايف', 'ديدي', 'تاكسي', 'مترو', 'مواصلات', 'اتوبيس', 'سويفل', 'جو باص', 'بلو باص', 'uber', 'careem', 'indrive', 'didi', 'taxi', 'metro', 'swvl', 'go bus', 'blue bus'] },
        { id: 'fuel', ar: 'وقود', en: 'Fuel', icon: '⛽', kw: ['وقود', 'بنزين', 'تفويل', 'سولار', 'بنزينة', 'توتال', 'موبيل', 'شل', 'وطنية', 'تشيل اوت', 'شيل اوت', 'طاقة', 'مصر للبترول', 'ماستر جاس', 'اولا انرجي', 'fuel', 'gasoline', 'petrol', 'total', 'mobil', 'shell', 'chillout', 'wataniya', 'taqa'] }
      ]
    },
    {
      code: 'HC', ar: 'الصحة والعناية', en: 'Health & Care', icon: '💊', color: '#0d9488',
      subcategories: [
        { id: 'optics', ar: 'بصريات', en: 'Optics', icon: '👓', kw: ['بصريات', 'نظارة', 'نضارة', 'عدسات', 'مغربي', 'بركة', 'جولي', 'optics', 'glasses', 'magrabi', 'baraka'] },
        { id: 'salon', ar: 'صالون', en: 'Salon', icon: '💇', kw: ['صالون', 'حلاق', 'كوافير', 'حلاقة', 'قص شعر', 'عناية', 'سبا', 'salon', 'barber', 'haircut', 'spa'] },
        { id: 'gym', ar: 'نادي', en: 'Gym & Club', icon: '💪', kw: ['نادي', 'جيم', 'اشتراك جيم', 'وادي دجلة', 'جولدز جيم', 'مدينتي', 'الرحاب', 'رياضة', 'سمارت جيم', 'اجنايت', 'باور هاوس', 'كيرفز', 'gym', 'fitness', 'club', 'golds gym', 'la7', 'wadi degla'] },
        { id: 'pharmacy', ar: 'صيدلية', en: 'Pharmacy', icon: '💊', kw: ['صيدلية', 'صيدليات', 'دواء', 'دوا', 'علاج', 'العزبي', 'سيف', 'صيدليات مصر', 'رشدي', '19011', 'الطرشوبي', 'دلمار', 'فودة', 'سالي', 'pharmacy', 'medicine', 'ezaby', 'seif'] },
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
        { id: 'delivery_apps', ar: 'تطبيقات التوصيل', en: 'Delivery Apps', icon: '🛵', kw: ['تطبيقات التوصيل', 'توصيل طعام', 'دليفري', 'طلبات', 'بريدفاست', 'بريد فاست', 'رابيت', 'انستاشوب', 'المنيوز', 'مرسول', 'talabat', 'breadfast', 'rabbit', 'instashop', 'elmenus', 'mrsool', 'delivery'] },
        { id: 'cafes', ar: 'مقاهي', en: 'Cafes', icon: '☕', kw: ['مقاهي', 'مقهى', 'كافيه', 'قهوة', 'كوفي', 'شاي', 'نسكافيه', 'ستاربكس', 'كوستا', 'سيلانترو', 'بينوز', 'دانكن', 'كاريبو', 'اسبريسو لاب', 'براون نوز', 'سكند كب', 'بوتري كافيه', 'هاريس كافيه', 'اوفيو', 'جلوريا جينز', 'مادو', 'cafe', 'coffee', 'starbucks', 'costa', 'cilantro', 'dunkin', 'caribou', 'tbs', 'paul'] },
        { id: 'restaurants', ar: 'مطاعم', en: 'Restaurants', icon: '🍽️', kw: ['مطاعم', 'مطعم', 'اكل', 'أكل', 'غدا', 'غداء', 'عشا', 'عشاء', 'فطار', 'وجبة', 'سوشي', 'برجر', 'بيتزا', 'شاورما', 'كشري', 'مشويات', 'فرايد تشيكن', 'ماكدونالدز', 'كنتاكي', 'برجر كينج', 'بيتزا هت', 'دومينوز', 'بابا جونز', 'هارديز', 'كوك دور', 'مؤمن', 'بافلو برجر', 'بازوكا', 'هارت اتاك', 'كنساس', 'جاد', 'الشبراوي', 'التحرير', 'ابو طارق', 'ابو شقرة', 'صبحي كابر', 'البرنس', 'الدهان', 'حضرموت', 'كرم الشام', 'انس الدمشقي', 'ابو مازن', 'وهمي', 'بوتشرز', 'ويليز', 'هولمز', 'زوبا', 'تشيليز', 'سبكترا', 'كريف', 'موري سوشي', 'صب واي', 'تكساس تشيكن', 'فرايديز', 'بوسفور', 'سيد حنفي', 'زاكس', 'كاتسو', 'restaurant', 'sushi', 'katsu', 'burger', 'pizza', 'mcdonalds', 'kfc', 'dining', 'food'] },
        { id: 'hypermarket', ar: 'هايبر ماركت', en: 'Hypermarket & Groceries', icon: '🛒', kw: ['هايبر ماركت', 'سوبر ماركت', 'سوبرماركت', 'بقالة', 'خضار', 'خضراوات', 'فاكهة', 'فواكه', 'مقاضي', 'كارفور', 'هايبر وان', 'سعودي', 'سبينيس', 'مترو ماركت', 'خير زمان', 'كازيون', 'بيم', 'فتح الله', 'اوسكار', 'جورميه', 'فريش فود', 'الفا ماركت', 'سيركل كيه', 'اون ذا ران', 'سامي سلامة', 'نجمة هليوبوليس', 'نجمة هليوبلس', 'منافذ امان', 'ابو عوف', 'لولو', 'اولاد رجب', 'الفرجاني', 'رويال هاوس', 'بيت الجملة', 'جملة ماركت', 'المحلاوي', 'وش الخير', 'الحسيني', 'hypermarket', 'supermarket', 'grocery', 'groceries', 'carrefour', 'spinneys', 'seoudi', 'kazyon', 'bim', 'fathalla', 'gourmet'] },
        { id: 'meat_poultry', ar: 'توصيل لحوم و دواجن', en: 'Meat & Poultry', icon: '🍗', kw: ['توصيل لحوم', 'لحوم', 'لحمة', 'جزار', 'جزارة', 'دواجن', 'فراخ', 'سمك', 'أسماك', 'كبدة', 'meat', 'poultry', 'chicken', 'butcher', 'seafood'] },
        { id: 'sweets', ar: 'حلويات', en: 'Sweets & Bakery', icon: '🍰', kw: ['حلويات', 'حلوى', 'حلواني', 'مخبز', 'فرن', 'عيش', 'تورتة', 'جاتوه', 'ايس كريم', 'العبد', 'تسيباس', 'تبسس', 'تسبس', 'ايتوال', 'لابوار', 'مونجيني', 'نولا', 'ب لبن', 'بلبن', 'قويدر', 'المالكي', 'تورتينا', 'سالي سوكريه', 'دوكس', 'كريسبي كريم', 'سينابون', 'سدرا', 'كوبر ميلت', 'سيموندس', 'الخباز', 'ديب ان ديب', 'باسكن روبنز', 'كولد ستون', 'دولاتو', 'باتشي', 'جوديفا', 'بينك بيري', 'هاجن داز', 'sweets', 'dessert', 'bakery', 'cake', 'ice cream', 'cinnabon', 'blaban'] }
      ]
    },
    {
      code: 'SH', ar: 'التسوق', en: 'Shopping', icon: '🛍️', color: '#7c3aed',
      subcategories: [
        { id: 'store', ar: 'متجر', en: 'General Store', icon: '🛍️', kw: ['متجر', 'تسوق', 'مول', 'امازون', 'أمازون', 'نون', 'جوميا', 'مينيسو', 'موموسو', 'التوحيد والنور', 'كوكو اند اس', 'مكتبة', 'قرطاسية', 'سمير وعلي', 'بكير', 'فيرجن', 'amazon', 'noon', 'jumia', 'miniso', 'shopping', 'store'] },
        { id: 'furniture', ar: 'أثاث', en: 'Furniture & Home', icon: '🛋️', kw: ['أثاث', 'اثاث', 'مفروشات', 'سجاد', 'ديكور', 'ايكيا', 'هوم سنتر', 'هوم بوكس', 'قباني', 'النساجون', 'زارا هوم', 'يسك', 'اريكا', 'هاب للاثاث', 'شطا', 'ikea', 'home centre', 'furniture', 'kabbani', 'zara home'] },
        { id: 'clothing', ar: 'ملابس', en: 'Clothing & Shoes', icon: '👕', kw: ['ملابس', 'هدوم', 'لبس', 'أحذية', 'جزمة', 'شنطة', 'زارا', 'اتش اند ام', 'وايكيكي', 'ديفاكتو', 'ماكس فاشون', 'نايكي', 'اديداس', 'بوما', 'ريبوك', 'اندر ارمر', 'سكيتشرز', 'نيو بالانس', 'كونفرس', 'فانز', 'ديكاتلون', 'تاون تيم', 'كونكريت', 'موباكو', 'رافين', 'قطونيل', 'دايس', 'شي ان', 'بيرشكا', 'بول اند بير', 'ستراديفاريوس', 'ماسيمو دوتي', 'اويشو', 'ليفتيز', 'امريكان ايجل', 'مانجو', 'ماركس اند سبنسر', 'سنتربوينت', 'سبلاش', 'بيبي شوب', 'مذركير', 'كارترز', 'كوتون', 'تومي', 'كالفن كلاين', 'لاكوست', 'جيس', 'ليفايز', 'تمبرلاند', 'الدو', 'تشارلز اند كيث', 'كلاركس', 'كروكس', 'zara', 'h&m', 'lc waikiki', 'defacto', 'nike', 'adidas', 'shein', 'clothing', 'shoes'] },
        { id: 'beauty', ar: 'تجميل و عطور', en: 'Beauty & Perfumes', icon: '💄', kw: ['تجميل', 'عطور', 'برفان', 'عطر', 'مكياج', 'ميك اب', 'بشرة', 'شعر', 'باث اند بودي', 'ذا بودي شوب', 'ماك كوزمتكس', 'كيكو ميلانو', 'مزايا', 'فيسز', 'فورتشن', 'انجلوت', 'فلورمار', 'نيكس', 'لوكسيتان', 'ريتوالز', 'ايف روشيه', 'جو مالون', 'سورس بيوتي', 'العربية للعود', 'القرشي', 'ماء الذهب', 'beauty', 'perfume', 'cosmetics', 'makeup', 'bath & body'] },
        { id: 'jewelry', ar: 'مجوهرات و إكسسوارات', en: 'Jewelry & Accessories', icon: '💍', kw: ['مجوهرات', 'إكسسوارات', 'اكسسوارات', 'ساعة', 'ساعات', 'خاتم', 'باندورا', 'سواروفسكي', 'لازوردي', 'مس ال', 'داماس', 'ايرام', 'سواتش', 'كاسيو', 'عزام للساعات', 'كليرز', 'اكسيسورايز', 'jewelry', 'accessories', 'watch', 'pandora', 'swarovski'] },
        { id: 'electronics', ar: 'إلكترونيات', en: 'Electronics', icon: '🔌', kw: ['إلكترونيات', 'الكترونيات', 'موبايل', 'هاتف', 'لابتوب', 'كمبيوتر', 'شاحن', 'سماعة', 'أجهزة كهربائية', 'بي تك', 'العربي جروب', 'تو بي', 'رنين', 'راية', 'دبي فون', 'تريدلاين', 'سويتش بلس', 'سامسونج', 'شاومي', 'هواوي', 'اوبو', 'دريم 2000', 'راديوشاك', 'موبايل شوب', 'سيجما كمبيوتر', 'فريش', 'electronics', 'b.tech', '2b', 'raneen', 'samsung', 'apple', 'xiaomi'] }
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
        { id: 'events', ar: 'فعاليات', en: 'Events & Parks', icon: '🎪', kw: ['فعاليات', 'حفلة', 'مسرح', 'ملاهي', 'ماجيك بلانت', 'كيدزانيا', 'باونس', 'بيلي بيز', 'جرافيتي كود', 'هامليز', 'خروجة', 'فسحة', 'event', 'concert', 'magic planet', 'kidzania'] },
        { id: 'gaming', ar: 'قيمنق', en: 'Gaming', icon: '🎮', kw: ['قيمنق', 'العاب', 'ألعاب', 'بلايستيشن', 'اكس بوكس', 'ستيم', 'ببجي', 'gaming', 'playstation', 'psn', 'xbox', 'steam', 'games'] },
        { id: 'hobbies', ar: 'هوايات', en: 'Hobbies', icon: '🎨', kw: ['هوايات', 'رسم', 'كتب', 'رواية', 'تصوير', 'موسيقى', 'ديوان', 'مكتبة الف', 'الشروق', 'hobby', 'books', 'art', 'music'] }
      ]
    },
    {
      code: 'IN', ar: 'الاستثمار', en: 'Investment', icon: '📈', color: '#15803d',
      subcategories: [
        { id: 'precious_metals', ar: 'المعادن الثمينة', en: 'Precious Metals', icon: '🏅', kw: ['المعادن الثمينة', 'ذهب', 'دهب', 'سبيكة', 'جنيه ذهب', 'فضة', 'بي تي سي للذهب', 'gold', 'silver', 'btc gold'] },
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

  var DEFAULT_WALLET_INCOME = [
    { id: 'other_income', ar: 'عوائد أخرى', en: 'Other Returns', icon: '💰' },
    { id: 'cashback', ar: 'كاش باك', en: 'Cashback', icon: '💵' },
    { id: 'salary', ar: 'الراتب الأساسي', en: 'Basic Salary', icon: '💼' }
  ];

  var DEFAULT_WALLET_TRANSFERS = [
    { id: 'cash_withdrawal', ar: 'سحب نقدي', en: 'Cash Withdrawal', icon: '💵', kind: 'withdraw' },
    { id: 'own_transfer', ar: 'تحويل بين حساباتي', en: 'Between My Accounts', icon: '🔄', kind: 'transfer' },
    { id: 'transfer_others', ar: 'تحويل للآخرين', en: 'Transfer to Others', icon: '📤', kind: 'transfer' },
    { id: 'other_transfers', ar: 'تحويلات أخرى', en: 'Other Transfers', icon: '🔀', kind: 'transfer' }
  ];

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function loadTree() {
    try {
      var raw = localStorage.getItem(TREE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.expenses) && parsed.expenses.length) return parsed;
      }
    } catch (e) {}
    return {
      v: 4,
      income: clone(DEFAULT_WALLET_INCOME),
      expenses: clone(DEFAULT_EXPENSE_GROUPS),
      transfers: clone(DEFAULT_WALLET_TRANSFERS)
    };
  }

  var tree = loadTree();
  var byCode = {};
  var subById = {};
  var flatRules = [];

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

  function rebuildIndexes() {
    byCode = {};
    subById = {};
    flatRules = [];
    (tree.expenses || []).forEach(function (g) {
      byCode[g.code] = g;
      flatRules.push({ term: norm(g.ar), code: g.code, subId: '', subAr: '', subEn: '', icon: g.icon, prio: 1 });
      flatRules.push({ term: norm(g.en), code: g.code, subId: '', subAr: '', subEn: '', icon: g.icon, prio: 1 });
      (g.subcategories || []).forEach(function (sub) {
        subById[sub.id] = { groupCode: g.code, sub: sub };
        flatRules.push({ term: norm(sub.ar), code: g.code, subId: sub.id, subAr: sub.ar, subEn: sub.en, icon: sub.icon, prio: 2 });
        flatRules.push({ term: norm(sub.en), code: g.code, subId: sub.id, subAr: sub.ar, subEn: sub.en, icon: sub.icon, prio: 2 });
        (sub.kw || []).forEach(function (kw) {
          flatRules.push({ term: norm(kw), code: g.code, subId: sub.id, subAr: sub.ar, subEn: sub.en, icon: sub.icon, prio: 3 });
        });
      });
    });
    flatRules = flatRules.filter(function (r) { return r.term.length >= 2; });
    flatRules.sort(function (a, b) { return b.term.length - a.term.length || a.prio - b.prio; });
  }

  rebuildIndexes();

  function syncAppCategoriesStorage() {
    try {
      if (typeof localStorage === 'undefined') return;
      var flat = (tree.expenses || []).map(function (g) {
        return { code: g.code, ar: g.ar, en: g.en, icon: g.icon, color: g.color };
      });
      localStorage.setItem('masroof-categories-v1', JSON.stringify(flat));
      var rawOrd = localStorage.getItem('masroof-category-order-v1');
      if (rawOrd && rawOrd.indexOf('DELETED_') !== -1) {
        localStorage.setItem('masroof-category-order-v1', JSON.stringify(flat.map(function (g) { return g.code; })));
      }
    } catch (e) {}
  }

  function saveTree(nextTree) {
    tree = nextTree || tree;
    rebuildIndexes();
    try {
      localStorage.setItem(TREE_KEY, JSON.stringify(tree));
      syncAppCategoriesStorage();
      document.dispatchEvent(new CustomEvent('masroof-categories-updated'));
    } catch (e) {}
  }

  var LEGACY_CODE_MAP = {
    GR: { code: 'FD', sub: 'hypermarket' },
    HM: { code: 'FD', sub: 'hypermarket' },
    FR: { code: 'FD', sub: 'restaurants' },
    FD: { code: 'FD', sub: '' },
    MD: { code: 'FD', sub: 'meat_poultry' },
    SW: { code: 'FD', sub: 'sweets' },
    CO: { code: 'FD', sub: 'cafes' },
    CS: { code: 'FD', sub: 'cafes' },
    G:  { code: 'FD', sub: 'hypermarket' },
    C:  { code: 'FD', sub: 'cafes' },
    S:  { code: 'FD', sub: 'sweets' },
    IE: { code: 'BL', sub: 'elec_water' },
    GW: { code: 'BL', sub: 'gas' },
    IT: { code: 'BL', sub: 'internet' },
    IG: { code: 'BL', sub: 'gas' },
    IW: { code: 'BL', sub: 'elec_water' },
    IM: { code: 'BL', sub: 'mobile_bill' },
    EI: { code: 'BL', sub: 'elec_water' },
    TI: { code: 'BL', sub: 'internet' },
    CG: { code: 'TR', sub: 'fuel' },
    CM: { code: 'TR', sub: 'car_maint' },
    FL: { code: 'TR', sub: 'fuel' },
    T:  { code: 'TR', sub: 'rides' },
    CL: { code: 'SH', sub: 'clothing' },
    HA: { code: 'SH', sub: 'furniture' },
    FA: { code: 'SH', sub: 'clothing' },
    SP: { code: 'SH', sub: 'store' },
    EL: { code: 'SH', sub: 'electronics' },
    H:  { code: 'HS', sub: 'home_services' },
    GMC:{ code: 'SH', sub: 'store' },
    GM: { code: 'HC', sub: 'gym' },
    PH: { code: 'HC', sub: 'pharmacy' },
    HT: { code: 'HC', sub: 'hospitals' },
    DR: { code: 'HC', sub: 'hospitals' },
    ZK: { code: 'GF', sub: 'charity' },
    E:  { code: 'EN', sub: 'events' },
    O:  { code: 'MX', sub: 'uncategorized' }
  };

  function getIcon(codeOrName) {
    if (!codeOrName) return '❓';
    var key = String(codeOrName).trim();
    if (byCode[key]) return byCode[key].icon;
    if (subById[key]) return subById[key].sub.icon;
    if (LEGACY_CODE_MAP[key] && byCode[LEGACY_CODE_MAP[key].code]) return byCode[LEGACY_CODE_MAP[key].code].icon;
    var n = norm(key);
    for (var i = 0; i < flatRules.length; i++) {
      if (flatRules[i].term === n) return flatRules[i].icon;
    }
    return '🏷️';
  }

  function getSubcategory(subId) {
    return subId && subById[subId] ? subById[subId].sub : null;
  }

  function getGroup(code) {
    return code && byCode[code] ? byCode[code] : null;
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
        return { code: r.code, subId: r.subId || '', subAr: r.subAr || '', subEn: r.subEn || '', icon: r.icon };
      }
    }
    return null;
  }

  function stripDeleted(c) {
    return typeof c === 'string' ? c.replace(/^DELETED_/i, '').trim() : '';
  }

  function smartClassifyItem(item) {
    var txt = [item.shopName, item.shop, item.title, item.note, item.label].filter(Boolean).join(' ');
    var hit = txt ? classifyText(txt) : null;
    if (hit && hit.code && byCode[hit.code]) {
      return { code: hit.code, sub: hit.subId || '' };
    }
    var oldCode = stripDeleted(item.category);
    if (oldCode && byCode[oldCode]) {
      return { code: oldCode, sub: item.subcategory || '' };
    }
    if (oldCode && LEGACY_CODE_MAP[oldCode]) {
      return { code: LEGACY_CODE_MAP[oldCode].code, sub: item.subcategory || LEGACY_CODE_MAP[oldCode].sub };
    }
    return { code: 'MX', sub: 'uncategorized' };
  }

  function mapLegacyCode(code, itemOrText) {
    if (itemOrText) {
      var obj = typeof itemOrText === 'string' ? { shopName: itemOrText, category: code } : itemOrText;
      return smartClassifyItem(obj).code;
    }
    if (!code || typeof code !== 'string') return 'MX';
    var clean = stripDeleted(code);
    if (byCode[clean]) return clean;
    return LEGACY_CODE_MAP[clean] ? LEGACY_CODE_MAP[clean].code : 'MX';
  }

  function reclassifyAllExpenses(forceAll) {
    var updatedCount = 0;
    try {
      if (typeof localStorage === 'undefined') return 0;
      syncAppCategoriesStorage();

      /* 1. Expenses */
      var rawExp = localStorage.getItem('masroof-expenses-v1');
      if (rawExp) {
        var exp = JSON.parse(rawExp);
        if (Array.isArray(exp)) {
          var nextExp = exp.map(function (item) {
            if (!item || typeof item !== 'object') return item;
            var res = smartClassifyItem(item);
            var changed = (res.code !== item.category) || (res.sub && res.sub !== item.subcategory);
            if (changed || (forceAll && !item.subcategory && res.sub)) {
              updatedCount++;
              return Object.assign({}, item, {
                category: res.code,
                subcategory: res.sub || item.subcategory || ''
              });
            }
            return item;
          });
          if (updatedCount > 0) {
            localStorage.setItem('masroof-expenses-v1', JSON.stringify(nextExp));
          }
        }
      }

      /* 2. Budgets */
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
          var res = smartClassifyItem(it);
          if (res.code !== it.category || (res.sub && res.sub !== it.subcategory)) {
            ch = true;
            return Object.assign({}, it, { category: res.code, subcategory: res.sub || it.subcategory || '' });
          }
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

      localStorage.setItem(MIG_KEY, '1');
    } catch (e) {}
    return updatedCount;
  }

  function needsCleanup() {
    try {
      if (typeof localStorage === 'undefined') return false;
      if (!localStorage.getItem(MIG_KEY)) return true;
      var rawCats = localStorage.getItem('masroof-categories-v1') || '';
      if (rawCats.indexOf('DELETED_') !== -1 || rawCats.indexOf('تصنيف محذوف') !== -1 || rawCats.indexOf('Deleted category') !== -1) return true;
      var parsedCats = JSON.parse(rawCats || '[]');
      if (Array.isArray(parsedCats) && parsedCats.length) {
        for (var i = 0; i < parsedCats.length; i++) {
          if (!byCode[parsedCats[i].code] || parsedCats[i].ar !== byCode[parsedCats[i].code].ar) return true;
        }
      }
      var rawExp = localStorage.getItem('masroof-expenses-v1') || '';
      if (rawExp.indexOf('DELETED_') !== -1) return true;
    } catch (e) {}
    return false;
  }

  try {
    if (!localStorage.getItem(MIG_KEY) && needsCleanup()) {
      reclassifyAllExpenses(true);
    }
  } catch (e) {}

  window.MasroofCategoriesDB = {
    version: '4.0.0',
    get groups() { return tree.expenses; },
    get walletIncome() { return tree.income; },
    get walletTransfers() { return tree.transfers; },
    getTree: function () { return tree; },
    saveTree: saveTree,
    getGroup: getGroup,
    getSubcategory: getSubcategory,
    getIcon: getIcon,
    classifyText: classifyText,
    smartClassifyItem: smartClassifyItem,
    reclassifyAllExpenses: reclassifyAllExpenses,
    getDefaultExpenseCategories: function () {
      return (tree.expenses || []).map(function (g) {
        return { code: g.code, ar: g.ar, en: g.en, icon: g.icon, color: g.color };
      });
    },
    enrichCategoriesForAI: function (cats) {
      return (cats || []).map(function (c) {
        var g = byCode[c.code];
        var subs = g ? g.subcategories.map(function (s) { return s.ar + ' (' + s.en + ')'; }) : [];
        return { code: c.code, ar: c.ar, en: c.en, subcategories: subs };
      });
    },
    mapLegacyCode: mapLegacyCode
  };
})();


/* MASROOF — Unified DOM Observer Hub (replaces 9 separate MutationObservers with 1) */
(function () {
  'use strict';
  if (window.__masroofUIHub) return;
  var tasks = [];
  var scheduled = false;
  var started = false;

  function flush() {
    scheduled = false;
    for (var i = 0; i < tasks.length; i++) {
      try { tasks[i](); } catch (e) {}
    }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(flush);
  }
  function start() {
    if (started) return;
    started = true;
    var root = document.getElementById('root') || document.body;
    if (root) {
      new MutationObserver(schedule).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    new MutationObserver(schedule).observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
    schedule();
  }

  window.__masroofUIHub = {
    register: function (fn) {
      if (typeof fn === 'function' && tasks.indexOf(fn) === -1) tasks.push(fn);
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
      else start();
      schedule();
    },
    schedule: schedule
  };
})();

/* MASROOF — Hierarchical Categories UI Engine v4.1
   1) Quick-Add (Overview):
      - Shows only the 13 Main Expense Groups with Emoji Icon + Name (NO short codes like FD/SH/HS).
      - Clicking a main group reveals a compact Subcategory Chip Bar underneath it.
      - Automatically stamps the selected subcategory onto newly saved expenses.
   2) Categories Tab:
      - Full 15-Group / 55-Subcategory hierarchical view styled strictly with Masroof's luxury theme variables.
   3) Recurring & Prepaid Forms (Option B):
      - Two cascading dropdowns: Main Category -> Subcategory (without short codes).
   4) Instant Bilingual Switch:
      - Detects language live from .app-shell.is-english / .is-arabic and html[lang],
        re-rendering all category views immediately when toggled.
*/
(function () {
  'use strict';
  if (window.__masroof_cat_ui_loaded) return;
  window.__masroof_cat_ui_loaded = true;

  var selectedMainCode = '';
  var selectedSubId = '';
  var collapsedSections = {};
  var collapsedGroups = {};
  var searchQuery = '';
  var catsMount = null;
  var lastLang = '';

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function curLang() { return isAr() ? 'ar' : 'en'; }
  function T(a, e) { return isAr() ? a : e; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function DB() { return window.MasroofCategoriesDB; }

  /* ---------------- Intercept localStorage: stamp subcategory + protect edits ---------------- */
  var OVERRIDES_KEY = 'masroof-subcat-overrides-v1';

  function expFallbackKey(it) {
    if (!it) return '';
    return 'fb|' + (it.date || '') + '|' + (+it.amount || 0) + '|' + String(it.shopName || it.note || '').trim();
  }

  function loadOverrides() {
    try {
      var o = JSON.parse(localStorage.getItem(OVERRIDES_KEY) || '{}');
      return (o && typeof o === 'object') ? o : {};
    } catch (e) { return {}; }
  }

  function applyOverridesToExpenses(arr) {
    if (!Array.isArray(arr) || !arr.length) return false;
    var ov = loadOverrides();
    var keys = Object.keys(ov);
    if (!keys.length) return false;
    var changed = false;
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it) continue;
      var p = (it.id && ov[it.id]) || ov[expFallbackKey(it)];
      if (!p) continue;
      if (p.category && it.category !== p.category) { it.category = p.category; changed = true; }
      if (typeof p.subcategory === 'string' && it.subcategory !== p.subcategory) { it.subcategory = p.subcategory; changed = true; }
      if (p.paymentMethod && it.paymentMethod !== p.paymentMethod) { it.paymentMethod = p.paymentMethod; changed = true; }
      if ('walletSourceId' in p && it.walletSourceId !== p.walletSourceId) {
        if (p.walletSourceId) it.walletSourceId = p.walletSourceId;
        else delete it.walletSourceId;
        changed = true;
      }
    }
    return changed;
  }

  if (window.MasroofCategoriesDB) {
    window.MasroofCategoriesDB.applyOverrides = applyOverridesToExpenses;
    window.MasroofCategoriesDB.expFallbackKey = expFallbackKey;
    window.MasroofCategoriesDB.uiVersion = '5.7-hard-scrub';
    window.MasroofCategoriesDB.appVersion = 'V2.270102128';
  }

  try {
    var bootExp = JSON.parse(localStorage.getItem('masroof-expenses-v1') || '[]');
    if (applyOverridesToExpenses(bootExp)) {
      localStorage.setItem('masroof-expenses-v1', JSON.stringify(bootExp));
    }
  } catch (e) {}

  function stripSubcatFromNote(noteText, subObj) {
    var s = String(noteText || '').trim();
    if (!s) return '';
    var subList = [];
    if (subObj) subList.push(subObj);
    if (DB() && Array.isArray(DB().groups)) {
      DB().groups.forEach(function (g) {
        (g.subcategories || []).forEach(function (sc) { subList.push(sc); });
      });
    }
    subList.forEach(function (sc) {
      if (!sc) return;
      var names = [sc.ar, sc.en].filter(Boolean);
      var ic = sc.icon || '';
      names.forEach(function (nm) {
        var escNm = String(nm).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        var escIc = ic ? String(ic).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
        if (escIc) {
          s = s.replace(new RegExp('(?:^|[·•\|،\-]\s*)' + escIc + '\s*' + escNm + '(?=\s*(?:[·•\|،\-]|$))', 'gi'), ' ');
        }
        s = s.replace(new RegExp('(?:^|[·•\|،\-]\s*)' + escNm + '(?=\s*(?:[·•\|،\-]|$))', 'gi'), ' ');
      });
    });
    s = s.replace(/^[\s·•\|\-]+|[\s·•\|\-]+$/g, '')
      .replace(/(\s*[·•\|]\s*){2,}/g, ' · ')
      .replace(/\s+/g, ' ')
      .trim();
    return s;
  }

  if (window.MasroofCategoriesDB) {
    window.MasroofCategoriesDB.stripSubcatFromNote = stripSubcatFromNote;
  }

  window.MasroofStore = {
    saveExpenses: function (arr, opts) {
      opts = opts || {};
      if (!Array.isArray(arr)) return;
      var prevIds = Object.create(null);
      try {
        var prevArr = JSON.parse(localStorage.getItem('masroof-expenses-v1') || '[]');
        if (Array.isArray(prevArr)) {
          for (var pi = 0; pi < prevArr.length; pi++) {
            if (prevArr[pi] && prevArr[pi].id) prevIds[prevArr[pi].id] = true;
          }
        }
      } catch (ePrev) {}
      if (selectedSubId && arr.length) {
        var latest = arr[0];
        if (latest && !latest.subcategory && (!selectedMainCode || latest.category === selectedMainCode)) {
          var sub = DB() && DB().getSubcategory(selectedSubId);
          if (sub) { latest.subcategory = selectedSubId; selectedSubId = ''; }
        }
      }
      for (var ni = 0; ni < arr.length; ni++) {
        var it = arr[ni];
        if (!it || !it.id || prevIds[it.id]) continue;
        var isReceipt = (it.source === 'receipt' || it.source === 'image' || it.source === 'ocr' ||
          !!it.receiptImage || (Array.isArray(it.receiptImages) && it.receiptImages.length > 0));
        if (isReceipt && typeof it.note === 'string' && it.note.trim()) {
          var subObj = (it.subcategory && DB() && DB().getSubcategory) ? DB().getSubcategory(it.subcategory) : null;
          var cleaned = stripSubcatFromNote(it.note, subObj);
          if (cleaned.length > 25) cleaned = cleaned.slice(0, 25).trim();
          it.note = cleaned;
        }
      }
      applyOverridesToExpenses(arr);
      try {
        localStorage.setItem('masroof-expenses-v1', JSON.stringify(arr));
        document.dispatchEvent(new CustomEvent('masroof-expenses-updated', { detail: { count: arr.length } }));
      } catch (e) {}
      if (opts.reload) window.location.reload();
    }
  };

  /* ---------------- 1. Quick-Add: Strip short codes & render Subcategory Bar ---------------- */
  function findGroupByPill(pill) {
    if (!DB()) return null;
    var groups = DB().groups || [];
    var span = pill.querySelector('span');
    var txt = span ? span.textContent.trim() : '';
    var b = pill.querySelector('b');
    var bTxt = b ? b.textContent.trim() : '';
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g.code === bTxt || g.ar === txt || g.en === txt) return g;
    }
    return null;
  }

  function enhanceQuickAdd() {
    var grid = document.querySelector('.add-panel .category-grid');
    if (!grid || !DB()) return;

    var pills = grid.querySelectorAll('.category-pill');
    var activeGroup = null;

    Array.prototype.forEach.call(pills, function (pill) {
      var g = findGroupByPill(pill);
      if (g) {
        var b = pill.querySelector('b');
        if (b && b.textContent !== g.icon) {
          b.textContent = g.icon;
          b.className = 'cat-emoji-badge';
        }
        var sp = pill.querySelector('span');
        var desiredName = isAr() ? g.ar : g.en;
        if (sp && sp.textContent !== desiredName) {
          sp.textContent = desiredName;
        }
        if (pill.classList.contains('selected')) {
          activeGroup = g;
        }
      }
    });

    if (activeGroup) {
      if (selectedMainCode !== activeGroup.code) {
        selectedMainCode = activeGroup.code;
        selectedSubId = '';
      }
      renderSubcatBar(grid, activeGroup);
    } else {
      var oldBar = grid.parentNode.querySelector('.masroof-subcat-bar');
      if (oldBar) oldBar.remove();
    }
  }

  function renderSubcatBar(grid, group) {
    var bar = grid.parentNode.querySelector('.masroof-subcat-bar');
    if (!bar) {
      bar = el('div', 'masroof-subcat-bar');
      grid.parentNode.insertBefore(bar, grid.nextSibling);
    }
    var key = group.code + '|' + selectedSubId + '|' + curLang();
    if (bar.getAttribute('data-key') === key) return;
    bar.setAttribute('data-key', key);
    bar.textContent = '';

    var subs = group.subcategories || [];
    if (!subs.length) { bar.style.display = 'none'; return; }
    bar.style.display = '';

    var head = el('div', 'masroof-subcat-head');
    head.appendChild(el('span', '', group.icon + ' ' + T('التصنيف الفرعي لـ ' + group.ar, group.en + ' subcategory')));
    if (selectedSubId) {
      var clr = el('button', 'masroof-subcat-clear', T('إلغاء التحديد', 'Clear'));
      clr.type = 'button';
      clr.onclick = function () { selectedSubId = ''; renderSubcatBar(grid, group); };
      head.appendChild(clr);
    }
    bar.appendChild(head);

    var chips = el('div', 'masroof-subcat-chips');
    subs.forEach(function (sub) {
      var btn = el('button', 'masroof-subcat-chip' + (selectedSubId === sub.id ? ' active' : ''));
      btn.type = 'button';
      btn.appendChild(el('span', 'sub-ic', sub.icon));
      btn.appendChild(el('span', 'sub-tx', isAr() ? sub.ar : sub.en));
      btn.onclick = function () {
        selectedSubId = (selectedSubId === sub.id) ? '' : sub.id;
        renderSubcatBar(grid, group);
      };
      chips.appendChild(btn);
    });
    bar.appendChild(chips);
  }

  /* ---------------- 2. Recurring & Prepaid: Cascading Dropdowns (Option B) ---------------- */
  function cleanSelectOptions(sel) {
    if (!DB()) return;
    Array.prototype.forEach.call(sel.options, function (opt) {
      var g = DB().getGroup(opt.value);
      if (g) {
        var desired = g.icon + ' ' + (isAr() ? g.ar : g.en);
        if (opt.textContent !== desired) opt.textContent = desired;
      }
    });
  }

  function enhancePlanningForm(form) {
    if (!form || !DB()) return;
    var catField = form.querySelector('.category-field');
    if (!catField) return;
    var mainSel = catField.querySelector('select');
    if (!mainSel) return;

    cleanSelectOptions(mainSel);

    var subField = form.querySelector('.subcategory-field');
    if (!subField) {
      subField = el('div', 'subcategory-field');
      var lbl = el('label', '', T('التصنيف الفرعي', 'Subcategory'));
      var subSel = el('select');
      subSel.setAttribute('aria-label', T('التصنيف الفرعي', 'Subcategory'));
      subField.appendChild(lbl);
      subField.appendChild(subSel);
      catField.parentNode.insertBefore(subField, catField.nextSibling);

      mainSel.addEventListener('change', function () {
        populateSubSelect(mainSel, subSel);
      });
    } else {
      var existingLbl = subField.querySelector('label');
      var desiredLbl = T('التصنيف الفرعي', 'Subcategory');
      if (existingLbl && existingLbl.textContent !== desiredLbl) {
        existingLbl.textContent = desiredLbl;
      }
    }

    var subSelect = subField.querySelector('select');
    var ln = curLang();
    if (subSelect && (subSelect.getAttribute('data-parent') !== mainSel.value || subSelect.getAttribute('data-lang') !== ln)) {
      populateSubSelect(mainSel, subSelect);
    }
  }

  function populateSubSelect(mainSel, subSel) {
    var code = mainSel.value;
    var prevVal = subSel.getAttribute('data-parent') === code ? subSel.value : '';
    subSel.setAttribute('data-parent', code);
    subSel.setAttribute('data-lang', curLang());
    subSel.textContent = '';
    var defOpt = el('option', '', T('— اختر التصنيف الفرعي —', '— Choose subcategory —'));
    defOpt.value = '';
    subSel.appendChild(defOpt);
    var g = DB() && DB().getGroup(code);
    if (g && g.subcategories) {
      g.subcategories.forEach(function (s) {
        var o = el('option', '', s.icon + ' ' + (isAr() ? s.ar : s.en));
        o.value = s.id;
        if (s.id === prevVal) o.selected = true;
        subSel.appendChild(o);
      });
    }
  }

  /* ---------------- 3. Categories Tab: Full 15-Group / 55-Subcategory UI ---------------- */
  function openSubModal(opts) {
    var back = el('div', 'app-dialog-backdrop cat-modal-back');
    var dlg = el('section', 'app-dialog rec-dialog cat-modal');
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('dir', isAr() ? 'rtl' : 'ltr');
    dlg.onclick = function (e) { e.stopPropagation(); };

    var head = el('div', 'rec-head');
    head.appendChild(el('div', 'app-dialog-mark', opts.icon || '🏷️'));
    var cp = el('div', 'app-dialog-copy');
    cp.appendChild(el('h2', '', opts.title));
    head.appendChild(cp);
    dlg.appendChild(head);

    var f1 = el('div', 'wl-fld');
    f1.appendChild(el('label', '', T('الاسم بالعربية', 'Arabic Name')));
    var inAr = el('input'); inAr.type = 'text'; inAr.value = opts.ar || ''; inAr.placeholder = T('مثال: مطاعم', 'e.g. Restaurants');
    f1.appendChild(inAr);

    var f2 = el('div', 'wl-fld');
    f2.appendChild(el('label', '', T('الاسم بالإنجليزية', 'English Name')));
    var inEn = el('input'); inEn.type = 'text'; inEn.value = opts.en || ''; inEn.placeholder = 'e.g. Restaurants';
    f2.appendChild(inEn);

    var f3 = el('div', 'wl-fld');
    f3.appendChild(el('label', '', T('الأيقونة (إيموجي)', 'Icon (Emoji)')));
    var inIc = el('input'); inIc.type = 'text'; inIc.value = opts.icon || '🏷️'; inIc.maxLength = 4;
    f3.appendChild(inIc);

    dlg.appendChild(f1); dlg.appendChild(f2); dlg.appendChild(f3);

    var close = function () { back.remove(); };
    var acts = el('div', 'app-dialog-actions');
    var cancel = el('button', 'app-dialog-cancel', T('إلغاء', 'Cancel')); cancel.type = 'button'; cancel.onclick = close;
    var save = el('button', 'app-dialog-confirm', T('حفظ', 'Save')); save.type = 'button';
    save.onclick = function () {
      var a = inAr.value.trim(), e = inEn.value.trim(), ic = inIc.value.trim() || '🏷️';
      if (!a && !e) return;
      opts.onSave({ ar: a || e, en: e || a, icon: ic });
      close();
    };
    acts.appendChild(cancel); acts.appendChild(save);
    dlg.appendChild(acts);
    back.appendChild(dlg);
    back.onclick = close;
    document.body.appendChild(back);
    inAr.focus();
  }

  function renderCategoriesTab() {
    var sec = document.querySelector('.categories-page-section');
    if (!sec || !DB()) return;

    var oldMgr = sec.querySelector('.categories-manager');
    if (oldMgr) oldMgr.style.display = 'none';

    if (!catsMount || !sec.contains(catsMount)) {
      catsMount = el('div', 'cats-v4-root');
      sec.appendChild(catsMount);
    }

    var tree = DB().getTree();
    var totalGroups = 1 + (tree.expenses ? tree.expenses.length : 0) + 1;
    var totalSubs = (tree.income ? tree.income.length : 0) +
      (tree.expenses || []).reduce(function (s, g) { return s + (g.subcategories ? g.subcategories.length : 0); }, 0) +
      (tree.transfers ? tree.transfers.length : 0);

    catsMount.textContent = '';

    /* Summary Card (15 Groups | 55 Categories) */
    var hero = el('div', 'cats-v4-hero');
    var c1 = el('div', 'cats-v4-stat');
    c1.appendChild(el('b', '', String(totalGroups)));
    c1.appendChild(el('small', '', T('المجموعات', 'Groups')));
    var div = el('div', 'cats-v4-div');
    var c2 = el('div', 'cats-v4-stat');
    c2.appendChild(el('b', '', String(totalSubs)));
    c2.appendChild(el('small', '', T('الفئات', 'Categories')));
    hero.appendChild(c1); hero.appendChild(div); hero.appendChild(c2);
    catsMount.appendChild(hero);

    /* Action Bar: Search + Smart Re-classify Old Expenses */
    var tools = el('div', 'cats-v4-tools');
    var sBox = el('div', 'cats-v4-search');
    var sInp = el('input');
    sInp.type = 'search';
    sInp.value = searchQuery;
    sInp.placeholder = T('🔍 البحث في الفئات...', '🔍 Search categories...');
    sInp.oninput = function () { searchQuery = sInp.value; renderCategoriesTab(); };
    sBox.appendChild(sInp);
    tools.appendChild(sBox);

    var reBtn = el('button', 'outline-button compact-button cats-v4-reclass', T('✨ إعادة تصنيف المصاريف القديمة ذكياً', '✨ Smart Re-classify Old Expenses'));
    reBtn.type = 'button';
    reBtn.onclick = function () {
      var n = DB().reclassifyAllExpenses(true);
      alert(T('تم تحديث وربط ' + n + ' مصروف بالتصنيفات الجديدة بنجاح. سيتم تحديث الصفحة الآن.', 'Successfully re-classified ' + n + ' expenses. Reloading now.'));
      window.location.reload();
    };
    tools.appendChild(reBtn);
    catsMount.appendChild(tools);

    var q = searchQuery.trim().toLowerCase();
    function matchSub(s) {
      if (!q) return true;
      return (s.ar && s.ar.toLowerCase().indexOf(q) !== -1) || (s.en && s.en.toLowerCase().indexOf(q) !== -1);
    }

    function buildSection(secKey, titleAr, titleEn, icon, groupsList, type) {
      var wrap = el('div', 'cats-v4-sec');
      var sh = el('button', 'cats-v4-sec-head'); sh.type = 'button';
      sh.appendChild(el('span', 'cats-v4-sec-title', icon + ' ' + T(titleAr, titleEn)));
      sh.appendChild(el('span', 'cats-v4-chev', collapsedSections[secKey] ? '▸' : '▾'));
      sh.onclick = function () { collapsedSections[secKey] = !collapsedSections[secKey]; renderCategoriesTab(); };
      wrap.appendChild(sh);

      if (collapsedSections[secKey]) return wrap;

      groupsList.forEach(function (g) {
        var subs = (g.subcategories || []).filter(matchSub);
        if (q && !subs.length && g.ar.toLowerCase().indexOf(q) === -1 && g.en.toLowerCase().indexOf(q) === -1) return;

        var card = el('div', 'cats-v4-card');
        var gh = el('div', 'cats-v4-card-head');
        var left = el('button', 'cats-v4-card-toggle'); left.type = 'button';
        left.appendChild(el('span', 'cats-v4-chev', collapsedGroups[g.id] ? '▸' : '▾'));
        left.appendChild(el('b', '', (g.icon ? g.icon + ' ' : '') + (isAr() ? g.ar : g.en)));
        left.onclick = function () { collapsedGroups[g.id] = !collapsedGroups[g.id]; renderCategoriesTab(); };

        var right = el('div', 'cats-v4-card-meta');
        right.appendChild(el('span', 'cats-v4-count', String(subs.length)));
        var ge = el('button', 'category-edit-button', '✏️'); ge.type = 'button';
        ge.setAttribute('aria-label', T('تعديل التصنيف الأساسي', 'Edit main category'));
        ge.onclick = function () { if (window.MasroofEditGroup) window.MasroofEditGroup(g.code || g.id); };
        right.appendChild(ge);
        gh.appendChild(left); gh.appendChild(right);
        card.appendChild(gh);

        if (!collapsedGroups[g.id]) {
          var list = el('div', 'cats-v4-sublist');
          subs.forEach(function (sub) {
            var row = el('div', 'cats-v4-subrow');
            var info = el('div', 'cats-v4-subinfo');
            info.appendChild(el('span', 'cats-v4-subicon', sub.icon || '🏷️'));
            info.appendChild(el('span', 'cats-v4-subname', isAr() ? sub.ar : sub.en));
            row.appendChild(info);

            var acts = el('div', 'cats-v4-subacts');
            var ed = el('button', 'category-edit-button', '✏️'); ed.type = 'button'; ed.title = T('تعديل', 'Edit');
            ed.onclick = function () {
              openSubModal({
                title: T('تعديل الفئة', 'Edit Category'),
                ar: sub.ar, en: sub.en, icon: sub.icon,
                onSave: function (v) {
                  sub.ar = v.ar; sub.en = v.en; sub.icon = v.icon;
                  DB().saveTree(tree);
                  renderCategoriesTab();
                }
              });
            };
            var rm = el('button', 'delete-ghost', '🗑️'); rm.type = 'button'; rm.title = T('حذف', 'Delete');
            rm.onclick = function () {
              if (!confirm(T('هل تريد حذف فئة «' + sub.ar + '»؟', 'Delete "' + sub.en + '"?'))) return;
              g.subcategories = g.subcategories.filter(function (x) { return x.id !== sub.id; });
              if (type === 'income') tree.income = g.subcategories;
              if (type === 'transfers') tree.transfers = g.subcategories;
              DB().saveTree(tree);
              renderCategoriesTab();
            };
            acts.appendChild(ed); acts.appendChild(rm);
            row.appendChild(acts);
            list.appendChild(row);
          });
          card.appendChild(list);

          var addBtn = el('button', 'cats-v4-add-btn', T('+ إضافة فئة', '+ Add category'));
          addBtn.type = 'button';
          addBtn.onclick = function () {
            openSubModal({
              title: T('إضافة فئة جديدة في ' + g.ar, 'Add category to ' + g.en),
              icon: g.icon || '🏷️',
              onSave: function (v) {
                var newSub = { id: 'sub_' + Date.now().toString(36), ar: v.ar, en: v.en, icon: v.icon, kw: [v.ar, v.en] };
                if (type === 'transfers') newSub.kind = 'transfer';
                g.subcategories.push(newSub);
                if (type === 'income') tree.income = g.subcategories;
                if (type === 'transfers') tree.transfers = g.subcategories;
                DB().saveTree(tree);
                renderCategoriesTab();
              }
            });
          };
          card.appendChild(addBtn);
        }
        wrap.appendChild(card);
      });
      return wrap;
    }

    catsMount.appendChild(buildSection('income', 'الإيرادات', 'Income', '💵', [{ id: 'grp_income', ar: 'الدخل', en: 'Income', icon: '💰', subcategories: tree.income || [] }], 'income'));
    catsMount.appendChild(buildSection('expenses', 'المصروفات', 'Expenses', '🧾', (tree.expenses || []).map(function (g) { g.id = g.code; return g; }), 'expenses'));
    catsMount.appendChild(buildSection('transfers', 'التحويلات', 'Transfers', '⇄', [{ id: 'grp_transfers', ar: 'التحويلات', en: 'Transfers', icon: '🔄', subcategories: tree.transfers || [] }], 'transfers'));
  }

  function cleanOverviewAndShortcuts() {
    var db = DB();
    /* 0. Sync displayed app version in topbar & sidebar */
    var targetVer = (db && db.appVersion) ? db.appVersion : 'V2.270102128';
    var verEls = document.querySelectorAll('.app-version');
    Array.prototype.forEach.call(verEls, function (elVer) {
      if (elVer.textContent.trim() !== targetVer) elVer.textContent = targetVer;
    });
    /* 1. Categories page heading: remove any mention of shortcuts */
    var catSec = document.querySelector('.categories-page-section');
    if (catSec) {
      var h1 = catSec.querySelector('.page-heading h1');
      if (h1) {
        var desiredH1 = T('التصنيفات', 'Categories');
        if (h1.textContent.trim() !== desiredH1) h1.textContent = desiredH1;
      }
      var p = catSec.querySelector('.page-heading p');
      if (p) {
        var desiredP = T('عدّل الأسماء أو أضف تصنيفات وفئات فرعية تناسبك.', 'Edit names or add categories and subcategories that fit you.');
        if (p.textContent.trim() !== desiredP) p.textContent = desiredP;
      }
    }

    /* 2. Overview: hide Tip of the Day, hide "المبلغ / Amount" label, & remove "قل: GM 42" from voice button */
    var tip = document.querySelector('.tip-card');
    if (tip) tip.style.setProperty('display', 'none', 'important');

    var amtLabels = document.querySelectorAll('.amount-field label');
    Array.prototype.forEach.call(amtLabels, function (lb) {
      lb.style.setProperty('display', 'none', 'important');
    });
    var amtWrap = document.querySelector('.amount-input-wrap');
    if (amtWrap && amtWrap.previousElementSibling) {
      var prevTxt = (amtWrap.previousElementSibling.textContent || '').trim();
      if (/^(المبلغ|amount)$/i.test(prevTxt)) {
        amtWrap.previousElementSibling.style.setProperty('display', 'none', 'important');
      }
    }

    var voiceBtns = document.querySelectorAll('.capture-row > button.capture-button');
    Array.prototype.forEach.call(voiceBtns, function (btn) {
      if (btn.classList.contains('ai-capture') || btn.classList.contains('ai-receipt-capture')) return;
      var sm = btn.querySelector('small');
      if (sm && /(GM|42|قل:|Say:)/i.test(sm.textContent || '')) {
        sm.style.setProperty('display', 'none', 'important');
      }
    });

    /* 3. Replace remaining short codes (FD, TR, SH, etc.) in recent expenses icons with emoji */
    if (db) {
      var icons = document.querySelectorAll('.expense-icon:not(.has-brand)');
      Array.prototype.forEach.call(icons, function (ic) {
        var txt = (ic.textContent || '').trim();
        if (!txt) return;
        if (/^[A-Z]{1,4}$/.test(txt)) {
          var emoji = db.getIcon(txt);
          if (emoji && emoji !== txt) {
            ic.textContent = emoji;
            ic.classList.add('cat-emoji-icon');
          }
        }
      });
    }
  }

  /* ---------------- Global Observer ---------------- */
  var scheduled = false;
  function tick() {
    scheduled = false;
    var ln = curLang();
    var langChanged = (lastLang !== '' && lastLang !== ln);
    lastLang = ln;

    enhanceQuickAdd();
    cleanOverviewAndShortcuts();
    var recForm = document.querySelector('.recurring-create-form');
    if (recForm) enhancePlanningForm(recForm);
    var preForm = document.querySelector('.prepaid-create-form');
    if (preForm) enhancePlanningForm(preForm);
    if (document.querySelector('.categories-page-section')) {
      if (langChanged || !catsMount || !document.body.contains(catsMount)) renderCategoriesTab();
    }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(tick);
  }

  if (window.MasroofCategoriesDB) {
    window.MasroofCategoriesDB.selectSubcategory = function (groupCode, subId) {
      if (groupCode) selectedMainCode = groupCode;
      selectedSubId = subId || '';
      window.__masroofUIHub.schedule();
    };
  }
  window.__masroofUIHub.register(tick);

  var EXTRA = [['cafes', /كافيه|كافي |قهوة|لاتيه|ستاربكس|كوستا|تيم ه[وا]رتنز|starbucks|costa|tim hortons|cafe|coffee/i], ['restaurants', /مطعم|restaurant/i]];
  window.MasroofSubFor = function (it) {
    var db = DB(), g = db && db.getGroup && db.getGroup(it.category);
    if (!g) return '';
    var subs = g.subcategories || [], text = (it.shopName || it.shop || '') + ' ' + (it.note || '');
    function has(id) { return subs.some(function (s) { return s.id === id; }); }
    var named = subs.filter(function (s) { return s.ar && text.indexOf(s.ar) > -1; })[0];
    if (named) return named.id;
    var extra = EXTRA.filter(function (e) { return has(e[0]) && e[1].test(text); })[0];
    if (extra) return extra[0];
    try { var r = db.classifyText(text, [g]); if (r && r.code === it.category && has(r.subId)) return r.subId; } catch (e) {}
    return '';
  };
  /* every newly added expense gets its subcategory: the tapped chip first, else derived */
  window.MasroofStamp = function (next, prev) {
    if (!Array.isArray(next)) return next;
    var known = {};
    (prev || []).forEach(function (x) { known[x.id] = 1; });
    return next.map(function (x) {
      if (!x || known[x.id] || x.subcategory !== undefined) return x;
      var picked = selectedSubId && x.source === 'manual' && !x.recurringId && x.category === selectedMainCode ? selectedSubId : '';
      if (picked) setTimeout(function () { selectedSubId = ''; }, 0);
      var sub = picked || window.MasroofSubFor(x);
      return sub ? Object.assign({}, x, { subcategory: sub }) : x;
    });
  };
})();

/* MASROOF — Quick Edit Expense (Category + Payment Method only) v1.0
   - Adds a ✏️ edit button next to the delete button in the Expenses table and Overview recent list.
   - Allows editing ONLY:
     1) Main Category + Subcategory (cascading dropdowns)
     2) Payment Method (auto-updates walletSourceId if linked in Wallet)
*/
(function () {
  'use strict';

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function DB() { return window.MasroofCategoriesDB; }

  function loadExpenses() {
    try {
      var arr = JSON.parse(localStorage.getItem('masroof-expenses-v1') || '[]');
      if (!Array.isArray(arr)) return [];
      var db = DB();
      if (db && db.applyOverrides) db.applyOverrides(arr);
      return arr;
    } catch (e) { return []; }
  }

  function loadPaymentMethods() {
    var ids = ['cash', 'card', 'wallet'];
    var names = { cash: { ar: 'نقد', en: 'Cash' }, card: { ar: 'بطاقة', en: 'Card' }, wallet: { ar: 'محفظة', en: 'Wallet' } };
    try {
      var p = JSON.parse(localStorage.getItem('masroof-payment-methods-v1') || 'null');
      if (Array.isArray(p) && p.length) ids = p;
    } catch (e) {}
    try {
      var n = JSON.parse(localStorage.getItem('masroof-payment-method-names-v1') || 'null');
      if (n && typeof n === 'object') names = Object.assign(names, n);
    } catch (e) {}
    return ids.map(function (id) {
      var nm = names[id] || {};
      return { id: id, label: isAr() ? (nm.ar || nm.en || id) : (nm.en || nm.ar || id) };
    });
  }

  function parseAmt(str) {
    var s = String(str || '')
      .replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); })
      .replace(/[^0-9.]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  function findExpenseMatch(dateText, amtNum, shopText) {
    var list = loadExpenses();
    var dateMatch = String(dateText || '').match(/\d{4}-\d{2}-\d{2}/);
    var dt = dateMatch ? dateMatch[0] : '';
    var timeMatch = String(dateText || '').match(/\d{2}:\d{2}/);
    var tm = timeMatch ? timeMatch[0] : '';
    var sh = String(shopText || '').trim();

    var bestIdx = -1, bestScore = -1;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it) continue;
      if (dt && it.date !== dt) continue;
      if (isFinite(amtNum) && Math.abs((+it.amount || 0) - amtNum) > 0.01) continue;
      var score = 10;
      if (tm && it.time && it.time.indexOf(tm) === 0) score += 5;
      if (sh && it.shopName && sh.indexOf(it.shopName) !== -1) score += 8;
      if (sh && it.note && sh.indexOf(it.note) !== -1) score += 3;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestIdx >= 0 ? { list: list, index: bestIdx, item: list[bestIdx] } : null;
  }

  window.MasroofEditExpense = function (id) {
    var list = loadExpenses();
    var i = list.findIndex(function (x) { return x && x.id === id; });
    if (i >= 0) openEditExpenseModal({ list: list, index: i, item: list[i] });
  };
  function openEditExpenseModal(match) {
    if (!match || !match.item) return;
    var item = match.item;
    var db = DB();

    var back = el('div', 'app-dialog-backdrop');
    var dlg = el('section', 'app-dialog rec-dialog');
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('dir', isAr() ? 'rtl' : 'ltr');
    dlg.onclick = function (e) { e.stopPropagation(); };

    var head = el('div', 'rec-head');
    head.appendChild(el('div', 'app-dialog-mark', '✏️'));
    var cp = el('div', 'app-dialog-copy');
    cp.appendChild(el('h2', '', T('تعديل المصروف', 'Edit Expense')));
    var summaryTxt = [item.shopName || item.note || '', (+item.amount || 0).toLocaleString('en-US'), item.date || ''].filter(Boolean).join(' · ');
    cp.appendChild(el('p', '', summaryTxt));
    head.appendChild(cp);
    dlg.appendChild(head);

    /* 1. Main Category */
    var fCat = el('div', 'wl-fld');
    fCat.appendChild(el('label', '', T('التصنيف الرئيسي', 'Main Category')));
    var mainSel = el('select');
    var groups = (db && db.groups) || [];
    groups.forEach(function (g) {
      var o = el('option', '', (g.icon ? g.icon + ' ' : '') + (isAr() ? g.ar : g.en));
      o.value = g.code;
      if (g.code === item.category) o.selected = true;
      mainSel.appendChild(o);
    });
    fCat.appendChild(mainSel);
    dlg.appendChild(fCat);

    /* 2. Subcategory (cascading) */
    var fSub = el('div', 'wl-fld');
    fSub.appendChild(el('label', '', T('التصنيف الفرعي', 'Subcategory')));
    var subSel = el('select');
    var chosenSub = item.subcategory !== undefined ? item.subcategory : (window.MasroofSubFor ? window.MasroofSubFor(item) : '');

    function fillSubs(code, preSub) {
      subSel.textContent = '';
      var def = el('option', '', T('— بدون تصنيف فرعي —', '— No subcategory —'));
      def.value = '';
      subSel.appendChild(def);
      var g = db && db.getGroup ? db.getGroup(code) : null;
      if (g && g.subcategories) {
        g.subcategories.forEach(function (s) {
          var o = el('option', '', (s.icon ? s.icon + ' ' : '') + (isAr() ? s.ar : s.en));
          o.value = s.id;
          if (preSub && s.id === preSub) o.selected = true;
          subSel.appendChild(o);
        });
      }
      chosenSub = subSel.value || preSub || '';
    }
    fillSubs(mainSel.value, chosenSub);
    mainSel.addEventListener('change', function () { fillSubs(mainSel.value, ''); });
    subSel.addEventListener('change', function () { chosenSub = subSel.value || ''; });
    fSub.appendChild(subSel);
    dlg.appendChild(fSub);

    /* 3. Payment Method */
    var fPay = el('div', 'wl-fld');
    fPay.appendChild(el('label', '', T('وسيلة الدفع', 'Payment Method')));
    var paySel = el('select');
    var methods = loadPaymentMethods();
    methods.forEach(function (m) {
      var o = el('option', '', m.label);
      o.value = m.id;
      if (m.id === item.paymentMethod) o.selected = true;
      paySel.appendChild(o);
    });
    fPay.appendChild(paySel);
    dlg.appendChild(fPay);

    var close = function () { back.remove(); };
    var acts = el('div', 'app-dialog-actions');
    var cancel = el('button', 'app-dialog-cancel', T('إلغاء', 'Cancel'));
    cancel.type = 'button';
    cancel.onclick = close;

    var save = el('button', 'app-dialog-confirm', T('حفظ التعديل', 'Save Changes'));
    save.type = 'button';
    save.onclick = function () {
      var list = loadExpenses();
      var idx = list.findIndex(function (x) { return x && x.id === item.id; });
      if (idx < 0) idx = match.index;
      var needReload = false;

      if (idx >= 0 && list[idx]) {
        var cur = list[idx];
        var nextCat = mainSel.value;
        var optVal = (subSel.selectedIndex >= 0 && subSel.options[subSel.selectedIndex])
          ? subSel.options[subSel.selectedIndex].value
          : '';
        var nextSub = subSel.value || optVal || '';
        var nextPay = paySel.value;

        var origPay = cur.paymentMethod || (methods[0] ? methods[0].id : 'cash');
        needReload = (nextCat !== (cur.category || '')) || (nextPay !== origPay) || (nextSub !== (cur.subcategory || ''));
        /* update the app's own state; a reload would bring back the old record from IndexedDB */
        if (window.__mx && window.__mx.set) {
          var patch = { category: nextCat, subcategory: nextSub, paymentMethod: nextPay };
          var sid = window.MasroofWallet && window.MasroofWallet.resolve && window.MasroofWallet.resolve(nextPay);
          if (sid) patch.walletSourceId = sid;
          window.__mx.set(cur.id, patch);
          needReload = false;
        }

        var updated = Object.assign({}, cur, {
          category: nextCat,
          subcategory: nextSub,
          paymentMethod: nextPay
        });
        if (window.MasroofWallet && typeof window.MasroofWallet.resolve === 'function') {
          var resolvedSid = window.MasroofWallet.resolve(nextPay);
          if (resolvedSid) updated.walletSourceId = resolvedSid;
          else delete updated.walletSourceId;
        }
        list[idx] = updated;

        try {
          var ov = JSON.parse(localStorage.getItem('masroof-subcat-overrides-v1') || '{}');
          if (!ov || typeof ov !== 'object') ov = {};
          var patch = {
            category: nextCat,
            subcategory: nextSub,
            paymentMethod: nextPay,
            walletSourceId: updated.walletSourceId || ''
          };
          if (updated.id) ov[updated.id] = patch;
          if (db && db.expFallbackKey) ov[db.expFallbackKey(updated)] = patch;
          localStorage.setItem('masroof-subcat-overrides-v1', JSON.stringify(ov));
          localStorage.setItem('masroof-expenses-v1', JSON.stringify(list));
          localStorage.setItem('masroof-sync-dirty', '1');
        } catch (e) {}
      }

      close();

      if (needReload) {
        window.location.reload();
      } else {
        document.querySelectorAll('[data-subcat-key]').forEach(function (n) {
          n.removeAttribute('data-subcat-key');
        });
        document.querySelectorAll('[data-sig]').forEach(function (n) {
          n.removeAttribute('data-sig');
        });
        document.dispatchEvent(new CustomEvent('masroof-categories-updated'));
      }
    };

    acts.appendChild(cancel);
    acts.appendChild(save);
    dlg.appendChild(acts);
    back.appendChild(dlg);
    back.onclick = close;
    document.body.appendChild(back);
  }

  function injectExpenseEditButtons() {
    /* 1. Expenses Table rows */
    var rows = document.querySelectorAll('.expenses-page-section .table-panel tbody tr');
    Array.prototype.forEach.call(rows, function (tr) {
      if (tr.querySelector('.masroof-exp-edit-btn')) return;
      var delBtn = tr.querySelector('.delete-ghost');
      if (!delBtn) return;
      var editBtn = el('button', 'edit-ghost masroof-exp-edit-btn', '✏️');
      editBtn.type = 'button';
      editBtn.title = T('تعديل التصنيف أو وسيلة الدفع', 'Edit category or payment method');
      editBtn.style.marginInlineEnd = '4px';
      editBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var tds = tr.querySelectorAll('td');
        var dateTxt = tds[0] ? tds[0].textContent : '';
        var amtNum = parseAmt(tds[2] ? tds[2].textContent : '');
        var shopTxt = tds[3] ? tds[3].textContent : '';
        var m = findExpenseMatch(dateTxt, amtNum, shopTxt);
        if (m) openEditExpenseModal(m);
      });
      delBtn.parentNode.insertBefore(editBtn, delBtn);
    });

    /* 2. Overview recent expenses items */
    var items = document.querySelectorAll('.recent-panel .expense-item');
    Array.prototype.forEach.call(items, function (row) {
      if (row.querySelector('.masroof-exp-edit-btn')) return;
      var delBtn = row.querySelector('.delete-ghost');
      if (!delBtn) return;
      var editBtn = el('button', 'edit-ghost masroof-exp-edit-btn', '✏️');
      editBtn.type = 'button';
      editBtn.title = T('تعديل التصنيف أو وسيلة الدفع', 'Edit category or payment method');
      editBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var smallTxt = (row.querySelector('.expense-main small') || {}).textContent || '';
        var bTxt = (row.querySelector('.expense-main b') || {}).textContent || '';
        var amtNum = parseAmt((row.querySelector('strong') || {}).textContent || '');
        var m = findExpenseMatch(smallTxt, amtNum, bTxt + ' ' + smallTxt);
        if (m) openEditExpenseModal(m);
      });
      delBtn.parentNode.insertBefore(editBtn, delBtn);
    });
  }

  window.__masroofUIHub.register(injectExpenseEditButtons);
})();

/* MASROOF — Subcategory Display in Expenses List & Main/Subcategory Toggle in Reports v1.0 */
(function () {
  'use strict';

  var reportMode = 'main'; // 'main' | 'sub'
  var isRendering = false;
  var sched = false;

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }
  function DB() { return window.MasroofCategoriesDB; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function fmt(n) {
    return (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function loadExpenses() {
    try {
      var arr = JSON.parse(localStorage.getItem('masroof-expenses-v1') || '[]');
      if (!Array.isArray(arr)) return [];
      var db = DB();
      if (db && db.applyOverrides) db.applyOverrides(arr);
      return arr;
    } catch (e) { return []; }
  }

  function parseAmt(str) {
    var s = String(str || '')
      .replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); })
      .replace(/[^0-9.]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : NaN;
  }

  function getItemMeta(item) {
    var db = DB();
    if (!db || !item) return null;
    var catCode = item.category || '';
    var subId = item.subcategory || '';
    if (!subId && db.smartClassifyItem) {
      var hit = db.smartClassifyItem(item);
      if (hit) {
        if (!catCode && hit.code) catCode = hit.code;
        if (hit.sub) subId = hit.sub;
      }
    }
    var grp = db.getGroup ? db.getGroup(catCode) : null;
    var sub = subId && db.getSubcategory ? db.getSubcategory(subId) : null;
    return { grp: grp, sub: sub, catCode: catCode, subId: subId };
  }

  function findExpenseMatch(list, dateText, amtNum, shopText) {
    var dateMatch = String(dateText || '').match(/\d{4}-\d{2}-\d{2}/);
    var dt = dateMatch ? dateMatch[0] : '';
    var timeMatch = String(dateText || '').match(/\d{2}:\d{2}/);
    var tm = timeMatch ? timeMatch[0] : '';
    var sh = String(shopText || '').trim();

    var best = null, bestScore = -1;
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it) continue;
      if (dt && it.date !== dt) continue;
      if (isFinite(amtNum) && Math.abs((+it.amount || 0) - amtNum) > 0.01) continue;
      var score = 10;
      if (tm && it.time && it.time.indexOf(tm) === 0) score += 5;
      if (sh && it.shopName && sh.indexOf(it.shopName) !== -1) score += 8;
      if (sh && it.note && sh.indexOf(it.note) !== -1) score += 3;
      if (score > bestScore) {
        bestScore = score;
        best = it;
      }
    }
    return best;
  }

  function scrubSubcatFromNode(rootNode, db) {
    if (!rootNode || !db) return;
    Array.prototype.forEach.call(rootNode.querySelectorAll('.exp-subcat-badge, .subcat-badge, .subcat-chip'), function (b) {
      b.remove();
    });
    var walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, null, false);
    var textNodes = [];
    var n;
    while ((n = walker.nextNode())) {
      if (n.parentElement && n.parentElement.closest && n.parentElement.closest('.brand-badge')) continue;
      textNodes.push(n);
    }
    var subTerms = [];
    if (Array.isArray(db.groups)) {
      db.groups.forEach(function (g) {
        (g.subcategories || []).forEach(function (sc) {
          if (sc.ar) subTerms.push(sc.ar);
          if (sc.en) subTerms.push(sc.en);
        });
      });
    }
    subTerms.sort(function (a, b) { return b.length - a.length; });
    var escTerms = subTerms.map(function (t) { return String(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).filter(Boolean);
    var emojiRange = '[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]*';
    var termPattern = escTerms.length ? '(?:' + escTerms.join('|') + ')' : '';

    textNodes.forEach(function (tn) {
      var orig = tn.nodeValue || '';
      if (!orig.trim()) return;
      var s = orig;
      if (termPattern) {
        /* Remove " · [emojis] [subcat]" */
        s = s.replace(new RegExp('\s*[·•\|]\s*' + emojiRange + '\s*' + termPattern + '\s*(?=\s*(?:[·•\|]|$))', 'giu'), ' ');
        /* Remove "[emojis] [subcat] · " */
        s = s.replace(new RegExp('(?:^|\s)' + emojiRange + '\s*' + termPattern + '\s*[·•\|]\s*', 'giu'), ' ');
        /* Remove standalone "[emojis] [subcat]" if exact/trimmed */
        var trimmed = s.trim();
        if (new RegExp('^' + emojiRange + '\s*' + termPattern + '$', 'iu').test(trimmed)) {
          s = '';
        }
      }
      s = s.replace(/^[\s·•\|\-]+|[\s·•\|\-]+$/g, '')
        .replace(/(\s*[·•\|]\s*){2,}/g, ' · ')
        .replace(/\s{2,}/g, ' ');
      if (s !== orig) tn.nodeValue = s;
    });
  }

  /* 1) Show Main Category + Subcategory in Expenses Table & Report Period List */
  function enhanceExpensesList() {
    var db = DB();
    if (!db) return;
    var list = loadExpenses();
    if (!list.length) return;
    var lang = isAr() ? 'ar' : 'en';

    var rows = document.querySelectorAll('.expenses-page-section .table-panel tbody tr');
    Array.prototype.forEach.call(rows, function (tr) {
      var tds = tr.querySelectorAll('td');
      if (tds.length < 4) return;
      var catCell = tds[1];
      var dateTxt = tds[0].textContent || '';
      var amtNum = parseAmt(tds[2].textContent || '');
      var shopTxt = tds[3].textContent || '';
      var key = dateTxt.trim() + '|' + amtNum + '|' + shopTxt.trim().slice(0, 30) + '|' + lang;
      if (catCell.getAttribute('data-subcat-key') === key) return;

      var item = findExpenseMatch(list, dateTxt, amtNum, shopTxt);
      var meta = getItemMeta(item);
      if (!meta || !meta.grp) return;

      catCell.setAttribute('data-subcat-key', key);
      var wrap = el('div', 'exp-cat-stack');
      var mainLine = el('span', 'table-category exp-cat-main');
      var dot = el('i');
      dot.style.background = meta.grp.color || 'var(--gold)';
      mainLine.appendChild(dot);
      var mainTxtWrap = el('span', 'exp-cat-label');
      if (meta.grp.icon) {
        var gIc = el('span', 'exp-emoji', meta.grp.icon);
        mainTxtWrap.appendChild(gIc);
        mainTxtWrap.appendChild(document.createTextNode(' '));
      }
      mainTxtWrap.appendChild(document.createTextNode(isAr() ? meta.grp.ar : meta.grp.en));
      mainLine.appendChild(mainTxtWrap);
      wrap.appendChild(mainLine);

      if (meta.sub) {
        var subLine = el('span', 'exp-subcat-badge');
        if (meta.sub.icon) {
          var sIc = el('span', 'exp-emoji', meta.sub.icon);
          subLine.appendChild(sIc);
          subLine.appendChild(document.createTextNode(' '));
        }
        subLine.appendChild(document.createTextNode(isAr() ? meta.sub.ar : meta.sub.en));
        wrap.appendChild(subLine);
      }

      catCell.textContent = '';
      catCell.appendChild(wrap);

      /* Clean duplicated subcategory label from Shop/Notes column */
      if (tds[3]) {
        scrubSubcatFromNode(tds[3], db);
      }
    });

    Array.prototype.forEach.call(document.querySelectorAll('.expenses-page-section .table-panel tbody tr td:nth-child(4)'), function (cell) {
      scrubSubcatFromNode(cell, db);
    });

    var repRows = document.querySelectorAll('.report-expenses-list .period-expense-row');
    Array.prototype.forEach.call(repRows, function (row) {
      var dateEl = row.querySelector('span');
      var catEl = row.querySelector('b');
      var shopEl = row.querySelector('small');
      var amtEl = row.querySelector('strong');
      if (!dateEl || !catEl || !amtEl) return;

      var dateTxt = dateEl.textContent || '';
      var amtNum = parseAmt(amtEl.textContent || '');
      var shopTxt = shopEl ? shopEl.textContent || '' : '';
      var key = dateTxt.trim() + '|' + amtNum + '|' + shopTxt.trim().slice(0, 25) + '|' + lang;
      if (catEl.getAttribute('data-subcat-key') === key) return;

      var item = findExpenseMatch(list, dateTxt, amtNum, shopTxt);
      var meta = getItemMeta(item);
      if (!meta || !meta.grp) return;

      catEl.setAttribute('data-subcat-key', key);
      catEl.textContent = '';
      var dot = el('i');
      dot.style.background = meta.grp.color || 'var(--gold)';
      catEl.appendChild(dot);
      var txt = (meta.grp.icon ? meta.grp.icon + ' ' : '') + (isAr() ? meta.grp.ar : meta.grp.en);
      if (meta.sub) {
        txt += ' › ' + (meta.sub.icon ? meta.sub.icon + ' ' : '') + (isAr() ? meta.sub.ar : meta.sub.en);
      }
      catEl.appendChild(el('span', '', txt));
    });
  }

  /* 2) Toggle Reports between Main Category and Subcategory */
  function getActiveReportRange() {
    var tabs = document.querySelectorAll('.reports-page-section .range-tabs button');
    var activeIdx = -1;
    var activeTxt = '';
    Array.prototype.forEach.call(tabs, function (b, idx) {
      if (b.classList.contains('active')) {
        activeIdx = idx;
        activeTxt = (b.textContent || '').trim().toLowerCase();
      }
    });

    var now = new Date();
    var todayStr = ymd(now);
    var from = '2000-01-01', to = '2099-12-31';

    if (/اليوم|today/.test(activeTxt)) {
      from = todayStr; to = todayStr;
    } else if (/30|٣٠/.test(activeTxt)) {
      var w30 = new Date(now);
      w30.setDate(w30.getDate() - 29);
      from = ymd(w30); to = todayStr;
    } else if (/أسبوع|اسبوع|week|7|٧/.test(activeTxt)) {
      var w = new Date(now);
      w.setDate(w.getDate() - 6);
      from = ymd(w); to = todayStr;
    } else if (/شهر|month/.test(activeTxt)) {
      from = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-01';
      to = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-31';
    } else if (/سنة|سنه|عام|year/.test(activeTxt)) {
      from = now.getFullYear() + '-01-01';
      to = now.getFullYear() + '-12-31';
    } else if (/مخصص|custom/.test(activeTxt)) {
      var inputs = document.querySelectorAll('.reports-page-section .custom-range-fields input[type="date"], .custom-range-fields input[type="date"]');
      if (inputs.length >= 2) {
        from = inputs[0].value || '2000-01-01';
        to = inputs[1].value || '2099-12-31';
      }
    } else if (/الكل|all/.test(activeTxt)) {
      from = '2000-01-01'; to = '2099-12-31';
    } else {
      /* Fallback if tab text didn't match: check custom date inputs, else current month */
      var cInputs = document.querySelectorAll('.reports-page-section .custom-range-fields input[type="date"], .custom-range-fields input[type="date"]');
      if (cInputs.length >= 2 && (cInputs[0].value || cInputs[1].value)) {
        from = cInputs[0].value || '2000-01-01';
        to = cInputs[1].value || '2099-12-31';
      } else {
        from = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-01';
        to = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-31';
      }
    }
    return { idx: activeIdx, txt: activeTxt, from: from, to: to };
  }

  function openSubcatDetailsModal(entry, cur) {
    var back = el('div', 'report-details-backdrop masroof-subcat-modal-backdrop');
    back.setAttribute('dir', isAr() ? 'rtl' : 'ltr');
    var redCloseBtn = el('button', 'masroof-subcat-red-close', '✕');
    redCloseBtn.type = 'button';
    redCloseBtn.setAttribute('aria-label', T('إغلاق', 'Close'));

    var close = function () {
      try { redCloseBtn.remove(); } catch (e) {}
      try { back.remove(); } catch (e) {}
    };

    var box = el('section', 'panel report-details masroof-subcat-modal');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('dir', isAr() ? 'rtl' : 'ltr');
    box.onclick = function (e) { e.stopPropagation(); };

    var head = el('div', 'panel-title masroof-subcat-modal-head');
    var hWrap = el('div', 'masroof-subcat-modal-title');
    hWrap.appendChild(el('div', 'section-kicker', T('تفاصيل التصنيف الفرعي · ', 'Subcategory Details · ') + entry.grpIcon + ' ' + entry.grpName));
    hWrap.appendChild(el('h2', '', entry.subIcon + ' ' + entry.subName + ' · ' + fmt(entry.total) + ' ' + cur));

    var topCloseBtn = el('button', 'masroof-subcat-top-close', '✕');
    topCloseBtn.type = 'button';
    topCloseBtn.setAttribute('aria-label', T('إغلاق', 'Close'));
    topCloseBtn.onclick = close;

    head.appendChild(topCloseBtn);
    head.appendChild(hWrap);
    box.appendChild(head);

    var listEl = el('div', 'details-list masroof-subcat-details-list');
    var db = DB();
    entry.items.slice().sort(function (a, b) { return (a.date || '') < (b.date || '') ? 1 : -1; }).forEach(function (it) {
      var row = el('div', 'detail-item');
      row.appendChild(el('span', '', it.date || ''));
      var rawDesc = [it.shopName, it.note].filter(Boolean).join(' · ');
      var cleanDesc = (db && db.stripSubcatFromNote) ? db.stripSubcatFromNote(rawDesc, entry.subObj || null) : rawDesc;
      row.appendChild(el('b', '', cleanDesc || '—'));
      var st = el('strong', '', fmt(it.amount) + ' ');
      st.appendChild(el('em', '', cur));
      row.appendChild(st);
      listEl.appendChild(row);
    });
    box.appendChild(listEl);

    redCloseBtn.onclick = function (e) { e.stopPropagation(); close(); };

    back.appendChild(box);
    back.onclick = close;
    document.body.appendChild(back);
    document.body.appendChild(redCloseBtn);
  }


  /* ---------------- Export Helpers: Excel (UTF-8 BOM CSV) & PDF (Luxury Print-to-PDF) ---------------- */
  function loadPayMethodLabels() {
    var names = {
      cash: { ar: 'نقد', en: 'Cash' },
      card: { ar: 'بطاقة', en: 'Card' },
      wallet: { ar: 'محفظة', en: 'Wallet' }
    };
    try {
      var n = JSON.parse(localStorage.getItem('masroof-payment-method-names-v1') || 'null');
      if (n && typeof n === 'object') names = Object.assign(names, n);
    } catch (e) {}
    return names;
  }

  function getPayLabel(id) {
    var names = loadPayMethodLabels();
    var nm = names[id] || {};
    return isAr() ? (nm.ar || nm.en || id || '—') : (nm.en || nm.ar || id || '—');
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v).replace(/\r?\n/g, ' ');
    if (/[",\t;]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function downloadCsv(filename, headers, rows) {
    var lines = [headers.map(csvCell).join(',')];
    rows.forEach(function (r) {
      lines.push(r.map(csvCell).join(','));
    });
    var csvContent = '\uFEFF' + lines.join('\r\n');
    var blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { a.remove(); } catch (e) {}
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 1500);
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function openPrintPdf(opts) {
    var ar = isAr();
    var dir = ar ? 'rtl' : 'ltr';
    var thHtml = opts.headers.map(function (h) { return '<th>' + escHtml(h) + '</th>'; }).join('');
    var trHtml = opts.rows.map(function (r, idx) {
      var isTotal = (opts.hasTotalRow && idx === opts.rows.length - 1);
      return '<tr' + (isTotal ? ' class="total-row"' : '') + '>' +
        r.map(function (c) { return '<td>' + escHtml(c) + '</td>'; }).join('') +
        '</tr>';
    }).join('');

    var html = '<!doctype html><html lang="' + (ar ? 'ar' : 'en') + '" dir="' + dir + '"><head>' +
      '<meta charset="UTF-8" />' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0" />' +
      '<title>' + escHtml(opts.title) + '</title>' +
      '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&display=swap" />' +
      '<style>' +
        'body{font-family:"IBM Plex Sans Arabic",system-ui,-apple-system,sans-serif;margin:0;padding:20px;background:#f7f9fb;color:#12273d;direction:' + dir + ';}' +
        '.toolbar{display:flex;gap:8px;justify-content:flex-end;margin-bottom:14px;}' +
        '.toolbar button{padding:8px 16px;border-radius:8px;border:1px solid #b08d57;background:#0d2036;color:#fff;font:600 13px inherit;cursor:pointer;}' +
        '.toolbar button.sec{background:#fff;color:#12273d;border-color:#cdd5df;}' +
        '.sheet{max-width:960px;margin:0 auto;background:#fff;border:1px solid #e1e6ed;border-radius:14px;padding:20px;}' +
        '.hdr{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #b08d57;padding-bottom:12px;margin-bottom:14px;gap:12px;flex-wrap:wrap;}' +
        '.hdr h1{margin:0;font-size:20px;color:#0d2036;}' +
        '.hdr p{margin:4px 0 0;font-size:12px;color:#5a6b7d;}' +
        '.kpi{background:#0d2036;color:#fff;padding:10px 16px;border-radius:10px;text-align:center;}' +
        '.kpi small{display:block;font-size:10px;color:#dcc491;}' +
        '.kpi strong{font-size:18px;}' +
        'table{width:100%;border-collapse:collapse;font-size:12px;}' +
        'th{background:#0d2036;color:#fff;padding:9px 8px;text-align:start;font-weight:700;}' +
        'td{padding:8px;border-bottom:1px solid #e1e6ed;vertical-align:middle;}' +
        'tbody tr:nth-child(even){background:#f7f9fb;}' +
        'tr.total-row td{background:#f7f1e2 !important;font-weight:700;color:#0d2036;border-top:2px solid #b08d57;}' +
        '@media print{body{background:#fff;padding:0;}.toolbar{display:none !important;}.sheet{border:0;padding:0;box-shadow:none;}}' +
      '</style></head><body>' +
      '<div class="toolbar">' +
        '<button type="button" onclick="window.print()">' + escHtml(T('🖨️ حفظ كـ PDF / طباعة', '🖨️ Save as PDF / Print')) + '</button>' +
        '<button type="button" class="sec" onclick="window.close()">' + escHtml(T('إغلاق', 'Close')) + '</button>' +
      '</div>' +
      '<div class="sheet">' +
        '<div class="hdr">' +
          '<div><h1>' + escHtml(opts.title) + '</h1><p>' + escHtml(opts.subtitle) + '</p></div>' +
          '<div class="kpi"><small>' + escHtml(T('الإجمالي', 'Total')) + '</small><strong>' + escHtml(opts.totalText) + '</strong></div>' +
        '</div>' +
        '<table><thead><tr>' + thHtml + '</tr></thead><tbody>' + trHtml + '</tbody></table>' +
      '</div>' +
      '<script>window.addEventListener("load",function(){setTimeout(function(){try{window.print();}catch(e){}},350);});<\/script>' +
      '</body></html>';

    var win = null;
    try { win = window.open('', '_blank'); } catch (e) {}
    if (win && win.document) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      return;
    }
    /* Fallback: hidden iframe print if popup blocked */
    var ifr = document.createElement('iframe');
    ifr.style.position = 'fixed';
    ifr.style.right = '0';
    ifr.style.bottom = '0';
    ifr.style.width = '0';
    ifr.style.height = '0';
    ifr.style.border = '0';
    document.body.appendChild(ifr);
    var idoc = ifr.contentDocument || ifr.contentWindow.document;
    idoc.open();
    idoc.write(html);
    idoc.close();
    setTimeout(function () {
      try { ifr.contentWindow.focus(); ifr.contentWindow.print(); } catch (e) {}
      setTimeout(function () { try { ifr.remove(); } catch (e) {} }, 3000);
    }, 450);
  }

  function exportSubcategoryReport(format, sorted, grandTotal, cur, range) {
    if (!sorted || !sorted.length) return;
    var periodStr = range.from + ' → ' + range.to;
    var headers = isAr()
      ? ['التصنيف الفرعي', 'التصنيف الأساسي', 'الإجمالي', 'العملة', 'النسبة %', 'عدد العمليات']
      : ['Subcategory', 'Main Category', 'Total', 'Currency', 'Share %', 'Entries'];

    var totalCount = 0;
    var rows = sorted.map(function (entry) {
      totalCount += entry.count;
      var pct = grandTotal > 0 ? Math.round((entry.total / grandTotal) * 1000) / 10 : 0;
      return [
        entry.subName,
        entry.grpName,
        fmt(entry.total),
        cur,
        pct + '%',
        entry.count
      ];
    });
    rows.push([
      T('الإجمالي الكلي', 'Grand Total'),
      '',
      fmt(grandTotal),
      cur,
      '100%',
      totalCount
    ]);

    if (format === 'excel') {
      downloadCsv('masroof-subcategories-' + range.from + '_to_' + range.to + '.csv', headers, rows);
    } else {
      openPrintPdf({
        title: T('تقرير المصروفات حسب التصنيف الفرعي', 'Expenses Report by Subcategory'),
        subtitle: T('الفترة: ', 'Period: ') + periodStr + ' · ' + totalCount + T(' عملية', ' entries'),
        totalText: fmt(grandTotal) + ' ' + cur,
        headers: headers,
        rows: rows,
        hasTotalRow: true
      });
    }
  }

  function exportDetailedExpensesReport(format, expenses, cur, range) {
    if (!expenses || !expenses.length) return;
    var periodStr = range.from + ' → ' + range.to;
    var headers = isAr()
      ? ['التاريخ', 'الوقت', 'التصنيف الأساسي', 'التصنيف الفرعي', 'اسم المتجر', 'الملاحظات', 'المبلغ', 'العملة', 'وسيلة الدفع']
      : ['Date', 'Time', 'Main Category', 'Subcategory', 'Shop', 'Notes', 'Amount', 'Currency', 'Payment Method'];

    var sortedExp = expenses.slice().sort(function (a, b) {
      var da = (a.date || '') + ' ' + (a.time || '');
      var db2 = (b.date || '') + ' ' + (b.time || '');
      return da < db2 ? 1 : (da > db2 ? -1 : 0);
    });

    var grandTotal = 0;
    var db = DB();
    var rows = sortedExp.map(function (it) {
      var amt = +it.amount || 0;
      grandTotal += amt;
      var meta = getItemMeta(it);
      var gName = (meta && meta.grp) ? (isAr() ? meta.grp.ar : meta.grp.en) : (it.category || '—');
      var sName = (meta && meta.sub) ? (isAr() ? meta.sub.ar : meta.sub.en) : '—';
      var cleanNote = (it.note && meta && meta.sub && db && db.stripSubcatFromNote)
        ? db.stripSubcatFromNote(it.note, meta.sub)
        : (it.note || '');
      return [
        it.date || '',
        it.time || '',
        gName,
        sName,
        it.shopName || '',
        cleanNote,
        fmt(amt),
        cur,
        getPayLabel(it.paymentMethod)
      ];
    });
    rows.push([
      T('الإجمالي الكلي', 'Grand Total'),
      '', '', '', '',
      sortedExp.length + T(' عملية', ' entries'),
      fmt(grandTotal),
      cur,
      ''
    ]);

    if (format === 'excel') {
      downloadCsv('masroof-expenses-detailed-' + range.from + '_to_' + range.to + '.csv', headers, rows);
    } else {
      openPrintPdf({
        title: T('تقرير المصروفات بالتفصيل', 'Detailed Expenses Report'),
        subtitle: T('الفترة: ', 'Period: ') + periodStr + ' · ' + sortedExp.length + T(' عملية', ' entries'),
        totalText: fmt(grandTotal) + ' ' + cur,
        headers: headers,
        rows: rows,
        hasTotalRow: true
      });
    }
  }


  function getNativeExportButton(kind) {
    var sec = document.querySelector('.reports-page-section');
    if (!sec) return null;
    var btns = sec.querySelectorAll('.report-export-actions:not(.masroof-subcat-export-actions):not(.masroof-det-export-actions) button, .report-export-button:not(.masroof-subcat-export-actions button):not(.masroof-det-export-actions button)');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.closest('.masroof-subcat-panel') || b.closest('.masroof-subcat-export-actions') || b.closest('.masroof-det-export-actions')) continue;
      var tx = (b.textContent || '').toLowerCase();
      if (kind === 'excel' && (tx.indexOf('excel') !== -1 || tx.indexOf('csv') !== -1 || tx.indexOf('xls') !== -1)) return b;
      if (kind === 'pdf' && tx.indexOf('pdf') !== -1) return b;
    }
    return null;
  }

  function triggerNativeExport(kind) {
    var b = getNativeExportButton(kind);
    if (b) { b.click(); return true; }
    return false;
  }

  function buildExportButtonsBar(onExcel, onPdf, extraClass) {
    var acts = el('div', 'report-export-actions' + (extraClass ? ' ' + extraClass : ''));
    var nativeXls = getNativeExportButton('excel');
    var nativePdf = getNativeExportButton('pdf');

    var bXls = el('button', 'report-export-button');
    bXls.type = 'button';
    if (nativeXls && nativeXls.innerHTML) {
      bXls.innerHTML = nativeXls.innerHTML;
    } else {
      bXls.textContent = T('تصدير Excel', 'Export Excel');
    }
    bXls.onclick = function (e) {
      e.stopPropagation();
      if (!triggerNativeExport('excel')) onExcel();
    };

    var bPdf = el('button', 'report-export-button');
    bPdf.type = 'button';
    if (nativePdf && nativePdf.innerHTML) {
      bPdf.innerHTML = nativePdf.innerHTML;
    } else {
      bPdf.textContent = T('تصدير PDF', 'Export PDF');
    }
    bPdf.onclick = function (e) {
      e.stopPropagation();
      if (!triggerNativeExport('pdf')) onPdf();
    };

    acts.appendChild(bXls);
    acts.appendChild(bPdf);
    return acts;
  }

  function enhanceDetailedExpensesExport(sec, range) {
    var detList = sec.querySelector('.report-expenses-list');
    if (!detList) return;
    var detPanel = detList.closest('.panel') || detList.parentNode;
    if (!detPanel) return;

    var curEl = sec.querySelector('.report-total em');
    var cur = curEl ? curEl.textContent.trim() : T('ج.م', 'EGP');
    var lang = isAr() ? 'ar' : 'en';
    var stateKey = lang + '|' + range.idx + '|' + range.from + '|' + range.to;

    var existingBar = detPanel.querySelector('.masroof-det-export-actions');
    if (existingBar && existingBar.getAttribute('data-state') === stateKey) return;
    if (existingBar) existingBar.remove();

    var bar = buildExportButtonsBar(
      function () {
        var r = getActiveReportRange();
        var exps = loadExpenses().filter(function (it) { return it && it.date && it.date >= r.from && it.date <= r.to; });
        if (!exps.length) { alert(T('لا توجد مصروفات في هذه الفترة للتصدير.', 'No expenses in this period to export.')); return; }
        exportDetailedExpensesReport('excel', exps, cur, r);
      },
      function () {
        var r = getActiveReportRange();
        var exps = loadExpenses().filter(function (it) { return it && it.date && it.date >= r.from && it.date <= r.to; });
        if (!exps.length) { alert(T('لا توجد مصروفات في هذه الفترة للتصدير.', 'No expenses in this period to export.')); return; }
        exportDetailedExpensesReport('pdf', exps, cur, r);
      },
      'masroof-det-export-actions'
    );
    bar.setAttribute('data-state', stateKey);

    var titleEl = detPanel.querySelector('.panel-title');
    if (titleEl) {
      titleEl.appendChild(bar);
    } else {
      detPanel.insertBefore(bar, detList);
    }
  }

  function enhanceReportsView() {
    var sec = document.querySelector('.reports-page-section');
    if (!sec || !DB()) return;

    var reportPanel = sec.querySelector('.report-panel:not(.masroof-subcat-panel)');
    if (!reportPanel || !reportPanel.parentNode) return;

    /* Mount toggleBar as a SIBLING right before .report-panel so React's DOM inside .report-panel is never mutated */
    var toggleBar = sec.querySelector('.masroof-report-mode-toggle');
    if (!toggleBar) {
      toggleBar = el('div', 'masroof-report-mode-toggle');
      reportPanel.parentNode.insertBefore(toggleBar, reportPanel);
    }

    var lang = isAr() ? 'ar' : 'en';
    var range = getActiveReportRange();
    var stateKey = reportMode + '|' + lang + '|' + range.idx + '|' + range.from + '|' + range.to;

    if (toggleBar.getAttribute('data-state') !== stateKey) {
      toggleBar.setAttribute('data-state', stateKey);
      toggleBar.textContent = '';

      var bMain = el('button', 'rmode-btn' + (reportMode === 'main' ? ' active' : ''), T('التصنيف الأساسي', 'Main Category'));
      bMain.type = 'button';
      bMain.onclick = function () { reportMode = 'main'; ping(); };

      var bSub = el('button', 'rmode-btn' + (reportMode === 'sub' ? ' active' : ''), T('التصنيف الفرعي', 'Subcategory'));
      bSub.type = 'button';
      bSub.onclick = function () { reportMode = 'sub'; ping(); };

      toggleBar.appendChild(bMain);
      toggleBar.appendChild(bSub);
    }

    /* Mount subcatPanel as a SIBLING right after .report-panel */
    var subPanel = sec.querySelector('.masroof-subcat-panel');
    if (!subPanel) {
      subPanel = el('section', 'panel masroof-subcat-panel');
      if (reportPanel.nextSibling) {
        reportPanel.parentNode.insertBefore(subPanel, reportPanel.nextSibling);
      } else {
        reportPanel.parentNode.appendChild(subPanel);
      }
    }

    enhanceDetailedExpensesExport(sec, range);

    if (reportMode === 'main') {
      reportPanel.classList.remove('masroof-subcat-hidden');
      subPanel.style.setProperty('display', 'none', 'important');
      return;
    }

    reportPanel.classList.add('masroof-subcat-hidden');
    subPanel.style.setProperty('display', 'block', 'important');

    var curEl = sec.querySelector('.report-total em');
    var cur = curEl ? curEl.textContent.trim() : T('ج.م', 'EGP');
    var expenses = loadExpenses().filter(function (it) {
      return it && it.date && it.date >= range.from && it.date <= range.to;
    });

    var renderSig = stateKey + '|' + expenses.length + '|' + expenses.reduce(function (s, x) { return s + (+x.amount || 0); }, 0);
    if (subPanel.getAttribute('data-sig') === renderSig) return;
    subPanel.setAttribute('data-sig', renderSig);
    subPanel.textContent = '';

    var pTitle = el('div', 'panel-title');
    var pHead = el('div');
    pHead.appendChild(el('h2', '', T('حسب التصنيف الفرعي', 'By Subcategory')));
    pHead.appendChild(el('small', '', expenses.length + T(' عملية', ' entries')));
    pTitle.appendChild(pHead);
    subPanel.appendChild(pTitle);

    var subContainer = el('div', 'masroof-subcat-report-rows');
    subPanel.appendChild(subContainer);

    if (!expenses.length) {
      var emp = el('div', 'empty-state compact');
      emp.appendChild(el('b', '', T('لا توجد مصروفات في هذه الفترة', 'No expenses in this period')));
      subContainer.appendChild(emp);
      return;
    }

    var groupsMap = {};
    var grandTotal = 0;

    expenses.forEach(function (it) {
      var amt = +it.amount || 0;
      grandTotal += amt;
      var meta = getItemMeta(it);
      var g = meta && meta.grp ? meta.grp : { code: 'MX', ar: 'أخرى', en: 'Other', icon: '❓', color: '#64748b' };
      var s = meta && meta.sub ? meta.sub : { id: g.code + '__none', ar: 'عام (' + g.ar + ')', en: 'General (' + g.en + ')', icon: g.icon || '🏷️' };
      var key = g.code + '::' + s.id;
      if (!groupsMap[key]) {
        groupsMap[key] = {
          key: key,
          grpName: isAr() ? g.ar : g.en,
          grpIcon: g.icon || '',
          color: g.color || 'var(--gold)',
          subName: isAr() ? s.ar : s.en,
          subIcon: s.icon || '🏷️',
          total: 0,
          count: 0,
          items: []
        };
      }
      groupsMap[key].total += amt;
      groupsMap[key].count += 1;
      groupsMap[key].items.push(it);
    });

    var sorted = Object.keys(groupsMap).map(function (k) { return groupsMap[k]; })
      .sort(function (a, b) { return b.total - a.total; });

    pTitle.appendChild(buildExportButtonsBar(
      function () { exportSubcategoryReport('excel', sorted, grandTotal, cur, range); },
      function () { exportSubcategoryReport('pdf', sorted, grandTotal, cur, range); },
      'masroof-subcat-export-actions'
    ));

    sorted.forEach(function (entry) {
      var pct = grandTotal > 0 ? Math.round((entry.total / grandTotal) * 1000) / 10 : 0;
      var row = el('div', 'report-row');
      row.onclick = function () { openSubcatDetailsModal(entry, cur); };

      var head = el('div', 'report-row-head');
      var name = el('div', 'report-name');
      var dot = el('i');
      dot.style.background = entry.color;
      name.appendChild(dot);
      name.appendChild(el('span', '', entry.subIcon + ' ' + entry.subName));
      name.appendChild(el('span', 'rmode-parent-tag', entry.grpName));
      head.appendChild(name);

      var val = el('strong', '', fmt(entry.total) + ' ');
      val.appendChild(el('em', '', cur));
      head.appendChild(val);
      row.appendChild(head);

      var bar = el('div', 'report-bar');
      var fill = el('span');
      fill.style.width = Math.max(2, pct) + '%';
      fill.style.background = entry.color;
      bar.appendChild(fill);
      row.appendChild(bar);

      row.appendChild(el('small', '', pct + '% · ' + entry.count + T(' عملية', ' entries')));
      subContainer.appendChild(row);
    });
  }

  function run() {
    sched = false;
    if (isRendering) return;
    isRendering = true;
    try {
      enhanceExpensesList();
      enhanceReportsView();
    } finally {
      isRendering = false;
    }
  }

  function ping() {
    if (!sched) {
      sched = true;
      requestAnimationFrame(run);
    }
  }

  document.addEventListener('change', function (e) {
    if (e.target && e.target.type === 'date') ping();
  });
  document.addEventListener('masroof-categories-updated', ping);
  window.__masroofUIHub.register(run);
})();


/* MASROOF — Batch Polish Engine v5.3 (Notes 2, 3, 5, 6, 7, 9) */
(function () {
  'use strict';

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }
  function DB() { return window.MasroofCategoriesDB; }

  /* Note 2: Replace topbar & sidebar brand-mark / avatar squares with transparent deep-navy Masroof logo */
  function applyBrandLogo() {
    var marks = document.querySelectorAll('.brand-mark, .topbar .avatar');
    Array.prototype.forEach.call(marks, function (m) {
      if (m.querySelector('img.masroof-custom-logo-img')) return;
      var img = document.createElement('img');
      img.src = './masroof-icon-192.png?v=' + (window.MASROOF_BUILD_ID || 'v128-20270102');
      img.alt = 'Masroof';
      img.className = 'masroof-custom-logo-img';
      img.onerror = function () {
        if (img.getAttribute('data-fb')) return;
        img.setAttribute('data-fb', '1');
        img.src = './masroof-icon-192.png';
      };
      m.textContent = '';
      m.appendChild(img);
    });
  }

  /* Note 3: Replace legacy short codes (FD, TR, etc.) in Recharts SVG axis/labels with category emoji */
  function replaceChartCodesWithEmoji() {
    var db = DB();
    if (!db) return;
    var charts = document.querySelectorAll('.reports-page-section .recharts-wrapper');
    Array.prototype.forEach.call(charts, function (wrap) {
      var texts = wrap.querySelectorAll('text, tspan');
      Array.prototype.forEach.call(texts, function (t) {
        var raw = (t.textContent || '').trim();
        if (!raw || !/^[A-Z]{1,4}$/.test(raw)) return;
        var emoji = db.getIcon(raw);
        if (emoji && emoji !== raw) {
          t.textContent = emoji;
          t.setAttribute('font-size', '25');
        }
      });
    });
  }

  /* Note 5: Trend comparison — integer amounts only (no decimals) */
  function formatComparisonIntegers() {
    var rows = document.querySelectorAll('.reports-page-section .comparison-row strong');
    Array.prototype.forEach.call(rows, function (st) {
      if (st.getAttribute('data-int-done') === '1') return;
      var txt = st.textContent || '';
      var m = txt.match(/([0-9,]+)\.[0-9]+/);
      if (m) {
        st.textContent = txt.replace(m[0], m[1]);
        st.setAttribute('data-int-done', '1');
      }
    });
  }

  /* Note 6: Data Safety storage usage progress bar above the 3 summary boxes */
  function enhanceStorageMeter() {
    var stats = document.querySelector('.more-page-section .safety-stats');
    if (!stats || !stats.parentNode) return;
    if (stats.parentNode.querySelector('.masroof-storage-meter-wrap')) return;
    /* one-line summary; full details open on tap */
    var line = document.createElement('button');
    line.type = 'button';
    line.className = 'masroof-storage-meter-wrap';
    line.style.cssText = 'display:flex;align-items:center;gap:8px;width:100%;padding:10px;border:1px solid var(--line,#ddd);border-radius:12px;background:transparent;color:inherit;font:inherit;font-size:12px;cursor:pointer';
    var used = 0;
    try { for (var j = 0; j < localStorage.length; j++) { var key = localStorage.key(j) || ''; used += (key.length + (localStorage.getItem(key) || '').length) * 2; } } catch (e) {}
    var share = Math.min(100, used / (5 * 1024 * 1024) * 100);
    var name = document.createElement('b'), mini = document.createElement('span'), miniFill = document.createElement('span'), num = document.createElement('span'), more = document.createElement('span');
    name.textContent = T('التخزين', 'Storage');
    mini.style.cssText = 'flex:1;height:8px;border-radius:8px;background:rgba(128,128,128,.22);overflow:hidden';
    miniFill.style.cssText = 'display:block;height:100%;background:#b08d57;width:' + (used ? Math.max(1.5, share) : 0) + '%';
    mini.appendChild(miniFill);
    num.textContent = Math.round(share) + '%';
    more.textContent = T('اضغط للتفاصيل ‹', 'Details ›');
    [name, mini, num, more].forEach(function (x) { line.appendChild(x); });
    stats.parentNode.insertBefore(line, stats);

    var wrap = document.createElement('div');
    line.onclick = function () {
      var screen = document.createElement('div'), close = document.createElement('button');
      screen.className = 'masroof-storage-screen';
      screen.setAttribute('role', 'dialog');
      var bg = getComputedStyle(document.body).backgroundColor;
      if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = getComputedStyle(document.documentElement).backgroundColor;
      if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = '#fff';
      screen.style.cssText = 'position:fixed;inset:0;z-index:2147483000;overflow:auto;padding:calc(16px + env(safe-area-inset-top,0px)) 16px 24px;background:' + bg + ';color:' + getComputedStyle(document.body).color;
      close.type = 'button';
      close.textContent = T('✕ إغلاق', '✕ Close');
      close.style.cssText = 'padding:8px 16px;border:1px solid rgba(128,128,128,.4);border-radius:12px;background:transparent;color:inherit;font:inherit;margin-bottom:8px';
      close.onclick = function () { screen.remove(); };
      wrap.textContent = '';
      screen.appendChild(close);
      screen.appendChild(wrap);
      document.body.appendChild(screen);
      fill_details();
    };

    function fill_details() {

    function size(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; }
    function title(text) {
      var h = document.createElement('b');
      h.textContent = text;
      h.style.cssText = 'display:block;margin:8px 0 2px';
      wrap.appendChild(h);
    }
    function bar(label, bytes, total, color) {
      var pct = total ? Math.min(100, bytes / total * 100) : 0;
      var box = document.createElement('div');
      box.style.cssText = 'margin:6px 0;font-size:12px';
      var head = document.createElement('div');
      head.style.cssText = 'display:flex;justify-content:space-between;gap:8px';
      var l = document.createElement('span'), v = document.createElement('span');
      l.textContent = label;
      v.textContent = size(bytes) + ' · ' + (pct < 1 && bytes ? '<1' : Math.round(pct)) + '%';
      v.dir = 'ltr';
      head.appendChild(l); head.appendChild(v);
      var track = document.createElement('div'), fill = document.createElement('div');
      track.style.cssText = 'height:8px;border-radius:8px;background:rgba(128,128,128,.22);overflow:hidden;margin-top:3px';
      fill.style.cssText = 'height:100%;border-radius:8px;background:' + color + ';width:' + (bytes ? Math.max(1.5, pct) : 0) + '%';
      track.appendChild(fill); box.appendChild(head); box.appendChild(track); wrap.appendChild(box);
    }

    var quota = 5 * 1024 * 1024, total = 0, leaked = 0;
    var g = { exp: 0, cat: 0, sync: 0, other: 0 };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i) || '', v = localStorage.getItem(k) || '';
        var n = (k.length + v.length) * 2;
        total += n;
        (v.match(/data:image\/[^"']+/g) || []).forEach(function (m) { leaked += m.length * 2; });
        if (/expense/i.test(k)) g.exp += n;
        else if (/categor|subcat/i.test(k)) g.cat += n;
        else if (/sync|queue|migration|snapshot|backup/i.test(k)) g.sync += n;
        else g.other += n;
      }
    } catch (e) {}
    title(T('التخزين النصي (حد تقديري 5 MB)', 'Text storage (about 5 MB)'));
    bar(T('الإجمالي', 'Total'), total, quota, '#b08d57');
    bar(T('المصروفات', 'Expenses'), g.exp, quota, '#2563eb');
    bar(T('التصنيفات', 'Categories'), g.cat, quota, '#0d9488');
    bar(T('مزامنة ونسخ داخلية', 'Sync and internal copies'), g.sync, quota, '#d97706');
    bar(T('أخرى', 'Other'), g.other, quota, '#7c3aed');
    bar(T('منها صور داخل التخزين النصي', 'Images inside text storage'), leaked, quota, '#e11d48');

    function imageBytes(value) {
      if (!value) return 0;
      if (typeof value === 'string') return value.indexOf('data:image/') === 0 ? value.length : 0;
      if (typeof Blob !== 'undefined' && value instanceof Blob) return value.size;
      if (value.byteLength) return value.byteLength;
      if (typeof value !== 'object') return 0;
      return Object.keys(value).reduce(function (s, key) { return s + imageBytes(value[key]); }, 0);
    }
    function deviceUsage(photos) {
      if (!navigator.storage || !navigator.storage.estimate) return;
      navigator.storage.estimate().then(function (e) {
        title(T('مساحة التطبيق على الجهاز', 'App space on this device'));
        bar(T('المستخدم من المتاح للمتصفح', 'Used of browser quota'), e.usage || 0, e.quota || 0, '#15803d');
        if (photos !== null) bar(T('صور الفواتير المحفوظة', 'Saved receipt images'), photos, e.quota || 0, '#2563eb');
      }).catch(function () {});
    }
    try {
      var req = indexedDB.open('masroof-local-db');
      req.onupgradeneeded = function () { req.transaction.abort(); };
      req.onerror = function () { deviceUsage(null); };
      req.onsuccess = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('receipts')) { db.close(); deviceUsage(0); return; }
        var sum = 0, cur = db.transaction('receipts', 'readonly').objectStore('receipts').openCursor();
        cur.onsuccess = function () {
          var c = cur.result;
          if (c) { sum += imageBytes(c.value); c.continue(); return; }
          db.close(); deviceUsage(sum);
        };
        cur.onerror = function () { db.close(); deviceUsage(null); };
      };
    } catch (e) { deviceUsage(null); }
    }
  }

  /* Note 7: Remove duplicate first header, keep single floppy-disk header at top of Local Backup card */
  function unifyBackupCardTitle() {
    var grid = document.querySelector('.more-page-section .backup-grid');
    if (!grid) return;
    var heads = grid.querySelectorAll('.backup-card-head');
    if (heads.length > 0) {
      heads[0].style.setProperty('display', 'none', 'important');
    }
    var titleEl = grid.querySelector('.masroof-backup-unified-title');
    if (!titleEl) {
      titleEl = document.createElement('div');
      titleEl.className = 'masroof-backup-unified-title';
      titleEl.textContent = '💾 ' + T('بيانات النسخة المحلية', 'Local Backup Data');
    }
    if (grid.firstChild !== titleEl) {
      grid.insertBefore(titleEl, grid.firstChild);
    }
    Array.prototype.forEach.call(heads, function (hd, idx) {
      if (idx > 0) hd.style.setProperty('display', 'none', 'important');
    });
  }

  window.__masroofUIHub.register(function () {
    applyBrandLogo();
    replaceChartCodesWithEmoji();
    formatComparisonIntegers();
    enhanceStorageMeter();
    unifyBackupCardTitle();
  });
})();


(function () {
  'use strict';
  function moveMainModalCloseToRight() {
    var modals = document.querySelectorAll('.report-details:not(.masroof-subcat-modal)');
    Array.prototype.forEach.call(modals, function (dlg) {
      var head = dlg.querySelector('.panel-title');
      if (!head) return;
      var btns = head.querySelectorAll('button');
      if (!btns.length) return;
      var closeBtn = btns[btns.length - 1];
      if (head.firstElementChild !== closeBtn) {
        head.insertBefore(closeBtn, head.firstElementChild);
      }
      closeBtn.style.marginInlineStart = '0';
      closeBtn.style.marginInlineEnd = 'auto';
    });
  }
  window.__masroofUIHub.register(moveMainModalCloseToRight);
})();




/* MASROOF — Step 1: Overview-Only Period Filter Bar (Today / Month / Custom) & 4-Card 2x2 Summary */
(function () {
  'use strict';
  var state = { mode: 'month', from: '', to: '' };
  var lastSig = '';

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function monthStartStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-01';
  }
  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }
  function fmtNum(n) {
    var v = Math.round((+n || 0) * 10) / 10;
    return v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  }
  function getCurrency() {
    try {
      var cur = localStorage.getItem('masroof-currency-v1');
      if (cur && cur.trim()) return cur.trim();
    } catch (e) {}
    return T('ج.م', 'EGP');
  }
  function getExpenses() {
    try {
      var arr = JSON.parse(localStorage.getItem('masroof-expenses-v1') || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function getBudgetsTotal() {
    try {
      var b = JSON.parse(localStorage.getItem('masroof-budgets-v1') || '{}');
      if (!b || typeof b !== 'object' || Array.isArray(b)) return 0;
      return Object.keys(b).reduce(function (s, k) {
        var v = +b[k] || 0;
        return s + (v > 0 ? v : 0);
      }, 0);
    } catch (e) { return 0; }
  }
  function getPeriodRange() {
    var t = todayStr();
    if (state.mode === 'today') return { from: t, to: t };
    if (state.mode === 'custom') {
      return { from: state.from || monthStartStr(), to: state.to || t };
    }
    var mStart = monthStartStr();
    var mEnd = t.slice(0, 7) + '-31';
    return { from: mStart, to: mEnd };
  }
  function navigateTab(idx) {
    var navBtns = document.querySelectorAll('.mobile-nav button, .main-nav button');
    var mob = document.querySelectorAll('.mobile-nav button');
    var desk = document.querySelectorAll('.main-nav button');
    var list = mob.length > idx ? mob : (desk.length > idx ? desk : navBtns);
    if (list && list[idx]) list[idx].click();
  }

  function removeOverviewWidgets() {
    var stale = document.querySelectorAll('.masroof-period-bar, .masroof-period-dates, .masroof-summary-2x2');
    Array.prototype.forEach.call(stale, function (el) { el.remove(); });
    lastSig = '';
  }

  function buildCard(opts) {
    var card = document.createElement('div');
    card.className = 'masroof-kpi-card' + (opts.extraClass ? ' ' + opts.extraClass : '');
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.addEventListener('click', function () { if (opts.onClick) opts.onClick(); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (opts.onClick) opts.onClick(); }
    });

    var head = document.createElement('div');
    head.className = 'masroof-kpi-head';
    var ic = document.createElement('span');
    ic.className = 'masroof-kpi-icon';
    if (opts.iconHtml) {
      ic.innerHTML = opts.iconHtml;
    } else {
      ic.textContent = opts.icon || '';
    }
    var titleWrap = document.createElement('div');
    titleWrap.className = 'masroof-kpi-title-wrap';
    var ttl = document.createElement('span');
    ttl.className = 'masroof-kpi-title';
    ttl.textContent = opts.title;
    titleWrap.appendChild(ttl);
    if (opts.titleNote) {
      var tn = document.createElement('small');
      tn.className = 'masroof-kpi-title-note';
      tn.textContent = opts.titleNote;
      titleWrap.appendChild(tn);
    }
    head.appendChild(ic);
    head.appendChild(titleWrap);

    var valRow = document.createElement('div');
    valRow.className = 'masroof-kpi-val';
    var numEl = document.createElement('strong');
    numEl.textContent = opts.value;
    var curEl = document.createElement('em');
    curEl.textContent = opts.cur;
    valRow.appendChild(numEl);
    valRow.appendChild(curEl);

    var sub = document.createElement('small');
    sub.className = 'masroof-kpi-sub';
    sub.textContent = opts.sub;

    card.appendChild(head);
    card.appendChild(valRow);
    card.appendChild(sub);
    return card;
  }

  function renderCards(cardsWrap) {
    var ar = isAr();
    var cur = getCurrency();
    var exps = getExpenses();
    var range = getPeriodRange();
    var today = todayStr();

    var periodExps = exps.filter(function (it) {
      return it && it.date && it.date >= range.from && it.date <= range.to;
    });
    var periodTotal = periodExps.reduce(function (s, it) { return s + (+it.amount || 0); }, 0);

    var walletBal = 0;
    if (window.MasroofWallet && typeof window.MasroofWallet.getTotalBalance === 'function') {
      walletBal = window.MasroofWallet.getTotalBalance();
    } else {
      try {
        var wd = JSON.parse(localStorage.getItem('masroof-wallet-v1') || 'null');
        if (wd && Array.isArray(wd.tx)) {
          var activeIds = {};
          (wd.sources || []).forEach(function (s) { if (!s.archived) activeIds[s.id] = true; });
          wd.tx.forEach(function (m) { if (activeIds[m.sid]) walletBal += (+m.amount || 0); });
          exps.forEach(function (e) { if (e && e.walletSourceId && activeIds[e.walletSourceId]) walletBal -= (+e.amount || 0); });
        }
      } catch (e) {}
    }

    var dues = { count: 0, total: 0 };
    if (window.MasroofRecurring && typeof window.MasroofRecurring.getPendingSummary === 'function') {
      dues = window.MasroofRecurring.getPendingSummary(exps, today);
    }

    var totalBudget = getBudgetsTotal();
    var budSpent = state.mode === 'custom'
      ? periodTotal
      : exps.filter(function (it) { return it && it.date && it.date.slice(0, 7) === today.slice(0, 7); })
            .reduce(function (s, it) { return s + (+it.amount || 0); }, 0);
    var budRem = totalBudget - budSpent;
    var budPct = totalBudget > 0 ? Math.round((budRem / totalBudget) * 100) : 0;

    var sig = [
      ar ? 'ar' : 'en', state.mode, range.from, range.to, cur,
      Math.round(periodTotal * 10), periodExps.length,
      Math.round(walletBal * 10),
      Math.round(dues.total * 10), dues.count,
      Math.round(totalBudget * 10), Math.round(budRem * 10)
    ].join('|');

    if (sig === lastSig && cardsWrap.childNodes.length === 4) return;
    lastSig = sig;
    cardsWrap.textContent = '';

    /* 1. Expenses */
    cardsWrap.appendChild(buildCard({
      icon: '📊',
      title: T('المصروفات', 'Expenses'),
      value: fmtNum(periodTotal),
      cur: cur,
      sub: periodExps.length + T(' عملية', ' entries'),
      onClick: function () { navigateTab(2); }
    }));

    /* 2. Wallet Balance */
    cardsWrap.appendChild(buildCard({
      iconHtml: '<svg class="masroof-wallet-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14.5" rx="3" fill="#0d2036" stroke="#b08d57" stroke-width="1.5"/><path d="M4.5 5.2L16.5 3.2C17.8 3 19 4 19 5.3V6" stroke="#dcc491" stroke-width="1.4" stroke-linecap="round"/><path d="M15.2 10.2H21.5V14.8H15.2C14.1 14.8 13.2 13.9 13.2 12.8V12.2C13.2 11.1 14.1 10.2 15.2 10.2Z" fill="#173555" stroke="#dcc491" stroke-width="1.3"/><circle cx="16.2" cy="12.5" r="1.15" fill="#dcc491"/></svg>',
      title: T('رصيد المحفظة', 'Wallet Balance'),
      value: fmtNum(walletBal),
      cur: cur,
      sub: T('محدث الآن', 'Updated now'),
      extraClass: walletBal < 0 ? 'is-negative' : '',
      onClick: function () { navigateTab(4); }
    }));

    /* 3. Pending Recurring Dues */
    cardsWrap.appendChild(buildCard({
      icon: '🧾',
      title: T('مستحقات', 'Pending Dues'),
      titleNote: T('(للمصاريف المتكررة غير المضافة)', '(Unadded recurring)'),
      value: fmtNum(dues.total),
      cur: cur,
      sub: dues.count + T(' مستحقات معلقة', ' pending dues'),
      extraClass: dues.count > 0 ? 'has-dues' : '',
      onClick: function () { navigateTab(1); }
    }));

    /* 4. Remaining Budget */
    var budSub = totalBudget > 0
      ? (budRem >= 0
          ? budPct + T('% متبقي', '% left')
          : Math.abs(budPct) + T('% تجاوز', '% over'))
      : T('لم تُحدّد ميزانية', 'No budget set');
    cardsWrap.appendChild(buildCard({
      icon: '🎯',
      title: T('المتبقي من الميزانية', 'Remaining Budget'),
      value: fmtNum(totalBudget > 0 ? budRem : 0),
      cur: cur,
      sub: budSub,
      extraClass: (totalBudget > 0 && budRem < 0) ? 'is-negative' : '',
      onClick: function () {
        navigateTab(4);
        var tries = 0;
        function openWalletBudgets() {
          var links = document.querySelectorAll('.wl-page .wl-link');
          for (var i = 0; i < links.length; i++) {
            var txt = (links[i].textContent || '').trim();
            if (/الميزانيات|budgets/i.test(txt)) {
              links[i].click();
              return;
            }
          }
          if (++tries < 20) setTimeout(openWalletBudgets, 40);
        }
        setTimeout(openWalletBudgets, 40);
      }
    }));
  }

  function mountPeriodFilter() {
    var grid = document.querySelector('.summary-grid');
    var welcome = document.querySelector('.welcome-row');
    /* Strictly Overview-only: remove widgets whenever leaving Overview tab */
    if (!grid || !welcome || !grid.parentNode) {
      removeOverviewWidgets();
      return;
    }

    var parent = grid.parentNode;
    grid.classList.add('masroof-legacy-summary-hidden');

    var bar = parent.querySelector('.masroof-period-bar');
    var dates = parent.querySelector('.masroof-period-dates');
    var cards = parent.querySelector('.masroof-summary-2x2');
    var lang = isAr() ? 'ar' : 'en';

    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'masroof-period-bar';
      var defs = [
        ['today', 'اليوم', 'Today'],
        ['month', 'الشهر', 'Month'],
        ['custom', 'فترة محددة', 'Custom range']
      ];
      defs.forEach(function (d) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'masroof-period-tab' + (state.mode === d[0] ? ' active' : '');
        btn.dataset.mode = d[0];
        btn.dataset.ar = d[1];
        btn.dataset.en = d[2];
        btn.textContent = isAr() ? d[1] : d[2];
        btn.addEventListener('click', function () {
          state.mode = d[0];
          Array.prototype.forEach.call(bar.querySelectorAll('.masroof-period-tab'), function (b) {
            b.classList.toggle('active', b.dataset.mode === state.mode);
          });
          if (dates) dates.classList.toggle('is-open', state.mode === 'custom');
          if (cards) renderCards(cards);
          document.dispatchEvent(new CustomEvent('masroof-period-changed', { detail: Object.assign({}, state) }));
        });
        bar.appendChild(btn);
      });
    }
    if (bar.getAttribute('data-lang') !== lang) {
      bar.setAttribute('data-lang', lang);
      Array.prototype.forEach.call(bar.querySelectorAll('.masroof-period-tab'), function (b) {
        b.textContent = isAr() ? b.dataset.ar : b.dataset.en;
      });
    }

    if (!dates) {
      dates = document.createElement('div');
      dates.className = 'masroof-period-dates' + (state.mode === 'custom' ? ' is-open' : '');

      var fromWrap = document.createElement('label');
      fromWrap.className = 'masroof-period-date-field';
      var fromLbl = document.createElement('span');
      fromLbl.className = 'masroof-pdate-lbl';
      fromLbl.dataset.ar = 'من:';
      fromLbl.dataset.en = 'From:';
      fromLbl.textContent = T('من:', 'From:');
      var fromIn = document.createElement('input');
      fromIn.type = 'date';
      fromIn.value = state.from || monthStartStr();
      fromIn.addEventListener('change', function () {
        state.from = fromIn.value;
        if (cards) renderCards(cards);
      });
      fromWrap.appendChild(fromLbl);
      fromWrap.appendChild(fromIn);

      var toWrap = document.createElement('label');
      toWrap.className = 'masroof-period-date-field';
      var toLbl = document.createElement('span');
      toLbl.className = 'masroof-pdate-lbl';
      toLbl.dataset.ar = 'إلى:';
      toLbl.dataset.en = 'To:';
      toLbl.textContent = T('إلى:', 'To:');
      var toIn = document.createElement('input');
      toIn.type = 'date';
      toIn.value = state.to || todayStr();
      toIn.addEventListener('change', function () {
        state.to = toIn.value;
        if (cards) renderCards(cards);
      });
      toWrap.appendChild(toLbl);
      toWrap.appendChild(toIn);

      dates.appendChild(fromWrap);
      dates.appendChild(toWrap);
    }
    if (dates.getAttribute('data-lang') !== lang) {
      dates.setAttribute('data-lang', lang);
      Array.prototype.forEach.call(dates.querySelectorAll('.masroof-pdate-lbl'), function (sp) {
        sp.textContent = isAr() ? sp.dataset.ar : sp.dataset.en;
      });
    }

    if (!cards) {
      cards = document.createElement('section');
      cards.className = 'masroof-summary-2x2';
    }

    /* Enforce exact DOM order: .welcome-row -> .masroof-period-bar -> .masroof-period-dates -> .masroof-summary-2x2 -> .summary-grid (hidden) */
    if (welcome.nextSibling !== bar) parent.insertBefore(bar, welcome.nextSibling);
    if (bar.nextSibling !== dates) parent.insertBefore(dates, bar.nextSibling);
    if (dates.nextSibling !== cards) parent.insertBefore(cards, dates.nextSibling);

    renderCards(cards);
  }

  ['masroof-expenses-updated', 'masroof-wallet-changed', 'masroof-categories-updated'].forEach(function (ev) {
    document.addEventListener(ev, function () {
      lastSig = '';
      if (window.__masroofUIHub) window.__masroofUIHub.schedule();
    });
  });

  window.__masroofUIHub.register(mountPeriodFilter);
})();


/* MASROOF — Step 2: Quick-Add (+) Modal Controller (Zero-Reparenting — keeps 100% of React events & Voice/Subcategory live) */
(function () {
  'use strict';
  var isOpen = false;
  var backdrop = null;

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }

  function closeModal() {
    if (!isOpen) return;
    isOpen = false;
    var panel = document.querySelector('.add-panel');
    if (panel) {
      panel.classList.remove('is-quick-modal-open');
      panel.classList.add('is-collapsed-to-plus');
    }
    if (backdrop && backdrop.parentNode) backdrop.remove();
    backdrop = null;
    document.body.style.overflow = '';
  }

  function openModal(panel) {
    if (isOpen || !panel) return;
    isOpen = true;

    backdrop = document.createElement('div');
    backdrop.className = 'masroof-quick-modal-backdrop';
    backdrop.addEventListener('click', closeModal);
    document.body.appendChild(backdrop);

    panel.classList.remove('is-collapsed-to-plus');
    panel.classList.add('is-quick-modal-open');
    document.body.style.overflow = 'hidden';

    if (window.__masroofUIHub) window.__masroofUIHub.schedule();
  }

  function ensureOutsideAIButtons(panel) {
    var lang = isAr() ? 'ar' : 'en';
    var row = panel.querySelector('.masroof-ai-outside-row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'masroof-ai-outside-row';

      var voiceBtn = document.createElement('button');
      voiceBtn.type = 'button';
      voiceBtn.className = 'masroof-ai-ext-btn masroof-ai-ext-voice';
      voiceBtn.addEventListener('click', function () {
        if (window.MasroofAI && typeof window.MasroofAI.open === 'function') {
          window.MasroofAI.open();
        } else {
          var nativeBtn = panel.querySelector('.capture-button.ai-capture');
          if (nativeBtn) nativeBtn.click();
        }
      });

      var receiptBtn = document.createElement('button');
      receiptBtn.type = 'button';
      receiptBtn.className = 'masroof-ai-ext-btn masroof-ai-ext-receipt';
      receiptBtn.addEventListener('click', function () {
        if (window.MasroofAIReceipt && typeof window.MasroofAIReceipt.open === 'function') {
          window.MasroofAIReceipt.open();
        } else {
          var nativeBtn = panel.querySelector('.capture-button.ai-receipt-capture');
          if (nativeBtn) nativeBtn.click();
        }
      });

      row.appendChild(voiceBtn);
      row.appendChild(receiptBtn);

      var titleRow = panel.querySelector('.panel-title');
      if (titleRow && titleRow.nextSibling) {
        panel.insertBefore(row, titleRow.nextSibling);
      } else {
        panel.appendChild(row);
      }
    }

    if (row.getAttribute('data-lang') !== lang) {
      row.setAttribute('data-lang', lang);
      var vb = row.querySelector('.masroof-ai-ext-voice');
      var rb = row.querySelector('.masroof-ai-ext-receipt');
      if (vb) {
        vb.textContent = '';
        var vIc = document.createElement('span');
        vIc.className = 'masroof-ai-ext-ic';
        vIc.textContent = '🎤';
        var vTx = document.createElement('span');
        vTx.className = 'masroof-ai-ext-tx';
        vTx.textContent = T('صوت متواصل (ذكاء اصطناعي)', 'Continuous voice (AI)');
        vb.appendChild(vIc);
        vb.appendChild(vTx);
      }
      if (rb) {
        rb.textContent = '';
        var rIc = document.createElement('span');
        rIc.className = 'masroof-ai-ext-ic';
        rIc.textContent = '📷';
        var rTx = document.createElement('span');
        rTx.className = 'masroof-ai-ext-tx';
        rTx.textContent = T('فواتير متعددة (ذكاء اصطناعي)', 'Batch receipts (AI)');
        rb.appendChild(rIc);
        rb.appendChild(rTx);
      }
    }
  }

  function syncQuickAddPanel() {
    var panel = document.querySelector('.add-panel');
    if (!panel) {
      if (isOpen) closeModal();
      return;
    }
    var titleRow = panel.querySelector('.panel-title');
    if (!titleRow) return;

    var pLang = isAr() ? 'ar' : 'en';

    var plusBtn = titleRow.querySelector('.masroof-quick-add-plus');
    if (!plusBtn) {
      plusBtn = document.createElement('button');
      plusBtn.type = 'button';
      plusBtn.className = 'masroof-quick-add-plus';
      plusBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openModal(panel);
      });
      titleRow.appendChild(plusBtn);
    }
    if (plusBtn.getAttribute('data-lang') !== pLang) {
      plusBtn.setAttribute('data-lang', pLang);
      plusBtn.setAttribute('aria-label', T('إدخال يدوي لمصروف سريع', 'Manual quick expense entry'));
      plusBtn.textContent = '';
      var pSign = document.createElement('span');
      pSign.className = 'masroof-plus-sign';
      pSign.textContent = '+';
      var pLbl = document.createElement('span');
      pLbl.className = 'masroof-plus-label';
      pLbl.textContent = T('إدخال يدوي', 'Manual entry');
      plusBtn.appendChild(pSign);
      plusBtn.appendChild(pLbl);
    }

    var closeBtn = titleRow.querySelector('.masroof-quick-modal-close');
    if (!closeBtn) {
      closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'masroof-quick-modal-close';
      closeBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
      });
      titleRow.appendChild(closeBtn);
    }
    if (closeBtn.getAttribute('data-lang') !== pLang) {
      closeBtn.setAttribute('data-lang', pLang);
      closeBtn.textContent = T('إغلاق ✕', 'Close ✕');
    }

    ensureOutsideAIButtons(panel);

    if (isOpen) {
      panel.classList.remove('is-collapsed-to-plus');
      panel.classList.add('is-quick-modal-open');
    } else {
      panel.classList.remove('is-quick-modal-open');
      panel.classList.add('is-collapsed-to-plus');
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) closeModal();
  });

  window.__masroofUIHub.register(syncQuickAddPanel);
})();


/* MASROOF — Step 3: Expenses Table Formatting, Compact 5-Row View & Show-All Toggle */
(function () {
  'use strict';
  var showAllExpenses = false;

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }

  /* Hook Overview "See all" ("عرض الكل") button so it opens Expenses tab in Full View */
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.recent-panel .text-action') : null;
    if (btn) {
      showAllExpenses = true;
      if (window.__masroofUIHub) window.__masroofUIHub.schedule();
    }
  }, true);

  function formatExpensesTableStep3() {
    var sec = document.querySelector('.expenses-page-section');
    if (!sec) return;

    sec.classList.toggle('masroof-exp-show-all', showAllExpenses);
    sec.classList.toggle('masroof-exp-compact', !showAllExpenses);

    var tablePanel = sec.querySelector('.table-panel');
    var tableWrap = tablePanel ? tablePanel.querySelector('.table-wrap') : null;
    var table = tablePanel ? tablePanel.querySelector('table') : null;
    if (!tablePanel || !table) return;

    var lang = isAr() ? 'ar' : 'en';
    var totalRows = table.querySelectorAll('tbody tr').length;

    var bar = tablePanel.querySelector('.masroof-exp-toggle-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'masroof-exp-toggle-bar';
      var lbl = document.createElement('span');
      lbl.className = 'masroof-exp-toggle-title';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'masroof-exp-toggle-btn';
      btn.addEventListener('click', function () {
        showAllExpenses = !showAllExpenses;
        if (window.__masroofUIHub) window.__masroofUIHub.schedule();
      });
      bar.appendChild(lbl);
      bar.appendChild(btn);
      if (tableWrap) tablePanel.insertBefore(bar, tableWrap);
      else tablePanel.insertBefore(bar, tablePanel.firstChild);
    }

    var barSig = lang + '|' + (showAllExpenses ? '1' : '0') + '|' + totalRows;
    if (bar.getAttribute('data-sig') !== barSig) {
      bar.setAttribute('data-sig', barSig);
      var lblEl = bar.querySelector('.masroof-exp-toggle-title');
      var btnEl = bar.querySelector('.masroof-exp-toggle-btn');
      if (lblEl) {
        lblEl.textContent = showAllExpenses
          ? T('جميع المصروفات (' + totalRows + ')', 'All expenses (' + totalRows + ')')
          : T('آخر 5 مصروفات', 'Last 5 expenses');
      }
      if (btnEl) {
        btnEl.textContent = showAllExpenses
          ? T('عرض آخر 5 فقط', 'Show last 5 only')
          : T('إظهار كل المصروفات (' + totalRows + ')', 'Show all expenses (' + totalRows + ')');
      }
    }

    var ths = table.querySelectorAll('thead th');
    if (ths[5]) ths[5].style.display = 'none';

    var db = window.MasroofCategoriesDB;
    var list = loadExpenses();
    var rows = table.querySelectorAll('tbody tr');

    Array.prototype.forEach.call(rows, function (tr) {
      var tds = tr.querySelectorAll('td');
      if (tds.length < 7) return;
      if (tds[5]) tds[5].style.display = 'none';

      var amtCell = tds[2];
      if (amtCell && !amtCell.getAttribute('data-step3-amt')) {
        var rawTxt = (amtCell.textContent || '').trim();
        var numMatch = rawTxt.replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); }).match(/[0-9,]+(?:\.[0-9]+)?/);
        if (numMatch) {
          var val = parseFloat(numMatch[0].replace(/,/g, ''));
          if (isFinite(val)) {
            var rounded = (Math.round(val * 10) / 10).toFixed(1);
            var parts = rounded.split('.');
            var intFmt = Number(parts[0]).toLocaleString('en-US');
            amtCell.setAttribute('data-step3-amt', '1');
            amtCell.textContent = '';
            var wrap = document.createElement('span');
            wrap.className = 'masroof-amt-wrap';
            var numSpan = document.createElement('span');
            numSpan.className = 'masroof-amt-num';
            var spInt = document.createElement('span');
            spInt.className = 'masroof-amt-int';
            spInt.textContent = intFmt;
            var spDec = document.createElement('span');
            spDec.className = 'masroof-amt-dec';
            spDec.textContent = '.' + parts[1];
            numSpan.appendChild(spInt);
            numSpan.appendChild(spDec);
            wrap.appendChild(numSpan);
            amtCell.appendChild(wrap);
          }
        }
      }

      var shopCell = tds[3];
      if (!shopCell) return;
      Array.prototype.forEach.call(shopCell.querySelectorAll('.exp-subcat-badge, .subcat-badge, .subcat-chip, .masroof-amt-cur'), function (x) { x.remove(); });

      if (!shopCell.getAttribute('data-step3-shop')) {
        var brandBadge = shopCell.querySelector('.brand-badge');
        var hasBrandLogo = !!(brandBadge && (brandBadge.classList.contains('has-logo') || brandBadge.querySelector('img')));
        var restored = shopCell.querySelector('.restored-expense-badge');
        var restoredTxt = restored ? restored.textContent.trim() : '';
        var thumb = shopCell.querySelector('.receipt-thumb');
        var shopNode = shopCell.querySelector('.table-shop-name');
        var shopName = shopNode ? shopNode.textContent.trim() : '';
        var noteNode = shopCell.querySelector('.table-note');
        var noteTxt = noteNode ? noteNode.textContent.replace(/مرفوعتان/g, '').replace(/^[\s·•]+/, '').trim() : '';
        if (!shopName) {
          var full = (shopCell.textContent || '').replace(/مرفوعتان/g, '').trim();
          shopName = full.split('\n')[0].trim();
        }
        var rowItem = findExpenseMatch(list, tds[0] ? tds[0].textContent : '', parseAmt(tds[2] ? tds[2].textContent : ''), shopName + ' ' + noteTxt);
        var rowMeta = getItemMeta(rowItem);
        var subEmoji = (rowMeta && rowMeta.sub && rowMeta.sub.icon) ? rowMeta.sub.icon : '';

        if (db && typeof db.stripSubcatFromNote === 'function') {
          shopName = db.stripSubcatFromNote(shopName, rowMeta && rowMeta.sub ? rowMeta.sub : null);
          noteTxt = db.stripSubcatFromNote(noteTxt, rowMeta && rowMeta.sub ? rowMeta.sub : null);
        }

        shopCell.setAttribute('data-step3-shop', '1');
        shopCell.textContent = '';

        var l1 = document.createElement('div');
        l1.className = 'masroof-shop-line1';
        if (hasBrandLogo && brandBadge) {
          l1.appendChild(brandBadge);
        } else if (subEmoji) {
          var emojiOnly = document.createElement('span');
          emojiOnly.className = 'exp-emoji masroof-subcat-fallback-badge';
          emojiOnly.setAttribute('aria-hidden', 'true');
          emojiOnly.textContent = subEmoji;
          l1.appendChild(emojiOnly);
        }
        var l1Txt = document.createElement('span');
        l1Txt.className = 'masroof-shop-name-only';
        l1Txt.textContent = shopName || '—';
        l1.appendChild(l1Txt);
        shopCell.appendChild(l1);

        var l2 = document.createElement('div');
        l2.className = 'masroof-shop-line2';
        if (thumb) {
          thumb.classList.add('masroof-receipt-square');
          l2.appendChild(thumb);
        }
        if (noteTxt) {
          var nSp = document.createElement('span');
          nSp.className = 'masroof-note-text';
          nSp.textContent = noteTxt;
          l2.appendChild(nSp);
        }
        if (restoredTxt) {
          var rSp = document.createElement('span');
          rSp.className = 'restored-expense-badge masroof-restored-small';
          rSp.textContent = restoredTxt;
          l2.appendChild(rSp);
        }
        if (l2.childNodes.length) {
          scrubSubcatFromNode(l2, db);
          shopCell.appendChild(l2);
        }
      }
    });
  }
  /* Reset showAllExpenses when user clicks a different nav tab */
  document.addEventListener('click', function (e) {
    var navBtn = e.target && e.target.closest ? e.target.closest('.mobile-nav button, .main-nav button') : null;
    if (navBtn) {
      showAllExpenses = false;
    }
  }, true);

  window.__masroofUIHub.register(formatExpensesTableStep3);
})();


/* v84: ESC support for subcategory modal */
(function () {
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var red = document.querySelector('.masroof-subcat-red-close');
    var back = document.querySelector('.masroof-subcat-modal-backdrop');
    if (red) red.remove();
    if (back) back.remove();
  });
})();





/* MASROOF — Reports Period Expenses: Default 5 Rows + "عرض الكل" Button Next to Excel/PDF */
(function () {
  'use strict';
  var showAllPeriod = false;

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }

  function syncReportPeriodLimit() {
    var panel = document.querySelector('.reports-page-section .report-expenses-list');
    if (!panel) {
      showAllPeriod = false;
      return;
    }
    var rows = panel.querySelectorAll('.period-expense-rows .period-expense-row');
    var count = rows.length;
    var needsToggle = count > 5;

    panel.classList.toggle('masroof-rep-compact', needsToggle && !showAllPeriod);
    panel.classList.toggle('masroof-rep-show-all', !needsToggle || showAllPeriod);

    var exportBar = panel.querySelector('.masroof-det-export-actions');
    if (!exportBar) return;

    var btn = exportBar.querySelector('.masroof-rep-show-all-btn');
    if (!needsToggle) {
      if (btn) btn.remove();
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'report-export-button masroof-rep-show-all-btn';
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        showAllPeriod = !showAllPeriod;
        if (window.__masroofUIHub) window.__masroofUIHub.schedule();
      });
      exportBar.appendChild(btn);
    }
    var desired = showAllPeriod
      ? T('عرض أقل', 'Show less')
      : T('عرض الكل (' + count + ')', 'Show all (' + count + ')');
    if (btn.textContent !== desired) btn.textContent = desired;
  }

  window.__masroofUIHub.register(syncReportPeriodLimit);
})();

/* v89: Dedicated Modal Window for Recurring & Prepaid (Always Interactive, No Card Leak) */
(function () {
  'use strict';
  var activePanel = null;
  var backdrop = null;
  var modalBox = null;
  var movedNodes = [];

  function isAr() {
    var shell = document.querySelector('.app-shell');
    if (shell) {
      if (shell.classList.contains('is-english')) return false;
      if (shell.classList.contains('is-arabic')) return true;
    }
    return (document.documentElement.getAttribute('lang') || 'ar') !== 'en';
  }
  function T(a, e) { return isAr() ? a : e; }

  function restoreMovedNodes() {
    for (var i = 0; i < movedNodes.length; i++) {
      var entry = movedNodes[i];
      if (entry.node && entry.parent && entry.parent.isConnected) {
        if (entry.next && entry.next.parentNode === entry.parent) {
          entry.parent.insertBefore(entry.node, entry.next);
        } else {
          entry.parent.appendChild(entry.node);
        }
        entry.node.style.removeProperty('display');
        entry.node.style.removeProperty('visibility');
        entry.node.style.removeProperty('opacity');
      }
    }
    movedNodes = [];
  }

  function closeActiveModal() {
    /* leave edit mode, otherwise "add" reopens with the edited item's data */
    if (modalBox) {
      var cancel = [].filter.call(modalBox.querySelectorAll('.planning-form button'), function (b) { return /إلغاء|Cancel/.test(b.textContent); })[0];
      if (cancel) cancel.click();
      else if (window.__mxResetPlan) window.__mxResetPlan();
    }
    restoreMovedNodes();
    if (activePanel) {
      activePanel.classList.remove('masroof-plan-modal-open');
      activePanel.classList.add('masroof-collapsed-form');
      activePanel = null;
    }
    if (modalBox && modalBox.parentNode) modalBox.remove();
    if (backdrop && backdrop.parentNode) backdrop.remove();
    modalBox = null;
    backdrop = null;
    document.body.style.overflow = '';
    if (window.__masroofUIHub) window.__masroofUIHub.schedule();
  }

  /* the app's confirm dialog must sit above this window; close the window once confirmed */
  var planStyle = document.createElement('style');
  planStyle.textContent = 'html body .masroof-plan-modal-backdrop:not(#_):not(#__){z-index:2000!important}';
  document.head.appendChild(planStyle);
  document.addEventListener('click', function (e) {
    if (activePanel && e.target.closest && e.target.closest('.app-dialog-confirm')) setTimeout(closeActiveModal, 250);
  }, true);

  function openPanelModal(panel, kind) {
    if (!panel) return;
    if (activePanel) closeActiveModal();
    activePanel = panel;

    backdrop = document.createElement('div');
    backdrop.className = 'masroof-plan-modal-backdrop';
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop) closeActiveModal();
    });

    modalBox = document.createElement('section');
    modalBox.className = 'masroof-plan-modal-window';
    modalBox.setAttribute('role', 'dialog');
    modalBox.setAttribute('aria-modal', 'true');
    modalBox.setAttribute('dir', isAr() ? 'rtl' : 'ltr');
    /* no stopPropagation here: React listens at the root, so the form's buttons need the click to bubble */

    var head = document.createElement('div');
    head.className = 'masroof-plan-modal-head';
    var hTitle = document.createElement('h2');
    hTitle.textContent = kind === 'recurring'
      ? T('إضافة مصروف متكرر', 'Add Recurring Expense')
      : T('إضافة مصروف مدفوع مسبقًا', 'Add Prepaid Expense');
    var xBtn = document.createElement('button');
    xBtn.type = 'button';
    xBtn.className = 'masroof-plan-modal-close';
    xBtn.textContent = '✕';
    xBtn.setAttribute('aria-label', T('إغلاق', 'Close'));
    xBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      closeActiveModal();
    });
    head.appendChild(hTitle);
    head.appendChild(xBtn);
    modalBox.appendChild(head);

    var form = panel.querySelector('.planning-form');
    var picker = panel.querySelector('.full-payment-picker');
    [form, picker].forEach(function (node) {
      if (!node || !node.parentNode) return;
      movedNodes.push({ node: node, parent: node.parentNode, next: node.nextSibling });
      modalBox.appendChild(node);
    });

    panel.classList.add('masroof-collapsed-form');
    backdrop.appendChild(modalBox);
    var host = document.querySelector('#root .app-shell') || document.getElementById('root') || document.body;
    host.appendChild(backdrop);
    document.body.style.overflow = 'hidden';
  }

  function bindPanel(panel, kind) {
    if (!panel) return;
    if (!activePanel) {
      panel.classList.remove('masroof-plan-modal-open');
      panel.classList.add('masroof-collapsed-form');
    }
    var titleRow = panel.querySelector('.panel-title');
    if (!titleRow) return;
    if (!panel.getAttribute('data-mx-edit')) {
      panel.setAttribute('data-mx-edit', '1');
      panel.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('button');
        if (!b || b.closest('.planning-form')) return;
        if (!/تعديل|Edit/.test((b.getAttribute('aria-label') || '') + (b.title || '')) && !b.querySelector('svg[class*="pencil"]')) return;
        setTimeout(function () {
          openPanelModal(panel, kind);
          var h = modalBox && modalBox.querySelector('h2');
          if (h) h.textContent = kind === 'recurring' ? T('تعديل المصروف المتكرر', 'Edit recurring expense') : T('تعديل المصروف المدفوع مسبقًا', 'Edit prepaid expense');
        }, 60);
      });
    }

    var addBtn = titleRow.querySelector('.masroof-plan-add-btn');
    var desiredTxt = kind === 'recurring'
      ? T('+ إضافة مصروف متكرر', '+ Add Recurring')
      : T('+ أضف مصروف مدفوع مسبقًا', '+ Add Prepaid');
    if (!addBtn) {
      addBtn = document.createElement('button');
      addBtn.type = 'button';
      addBtn.className = 'masroof-plan-add-btn';
      addBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openPanelModal(panel, kind);
      });
      titleRow.appendChild(addBtn);
    }
    if (addBtn.textContent !== desiredTxt) addBtn.textContent = desiredTxt;
  }

  function syncPanels() {
    var recPanel = document.querySelector('.expenses-page-section .recurring-panel');
    var prePanel = document.querySelector('.expenses-page-section .prepaid-panel');
    if (activePanel && !document.body.contains(activePanel)) {
      closeActiveModal();
    }
    bindPanel(recPanel, 'recurring');
    bindPanel(prePanel, 'prepaid');
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && activePanel) closeActiveModal();
  });

  window.__masroofUIHub.register(syncPanels);
})();


/* v90: Strict Planning Modal Field Ordering, Chart Axis Cleanup & Subcategory Scrub */
(function () {
  'use strict';
  function getSubcatTerms() {
    var db = window.MasroofCategoriesDB;
    var terms = [];
    if (db && Array.isArray(db.groups)) {
      db.groups.forEach(function (g) {
        (g.subcategories || []).forEach(function (sc) {
          if (sc.ar) terms.push(sc.ar);
          if (sc.en) terms.push(sc.en);
        });
      });
    }
    terms.sort(function (a, b) { return b.length - a.length; });
    return terms;
  }

  function scrubText(txt) {
    if (!txt) return '';
    var s = String(txt);
    var terms = getSubcatTerms();
    var emojiRe = '[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}\u{200D}]*';
    terms.forEach(function (t) {
      var esc = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      s = s.replace(new RegExp('(?:^|\s*[·•|\-–—]\s*)' + emojiRe + '\s*' + esc + '(?=\s*(?:[·•|\-–—]|$))', 'giu'), ' ');
    });
    s = s.replace(/^[\s·•|\-–—]+|[\s·•|\-–—]+$/g, '')
      .replace(/(\s*[·•|]\s*){2,}/g, ' · ')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return s;
  }

  function layoutPlanningModal() {
    var modal = document.querySelector('.masroof-plan-modal-window');
    if (!modal) return;
    var form = modal.querySelector('.planning-form');
    if (!form) return;
    var isPrepaid = !!form.classList.contains('prepaid-create-form');
    // Ensure React-rendered customDays field is never hidden by stale CSS/DOM
    var wide = form.querySelector('.planning-field-wide');
    var catField = form.querySelector('.category-field');
    var subField = form.querySelector('.subcategory-field');
    var btn = form.querySelector('button.compact-button, button.save-button');

    form.style.display = 'grid';
    form.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    form.style.gap = '10px 8px';
    form.style.alignItems = 'end';

    if (wide) {
      wide.style.order = '1';
      wide.style.gridColumn = '1 / -1';
      wide.style.display = 'grid';
      wide.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
      wide.style.gap = '8px';
    }

    var children = Array.prototype.slice.call(form.children);
    children.forEach(function (ch) {
      if (ch === wide || ch === catField || ch === subField || ch === btn) return;
      var txt = (ch.textContent || '');
      if (/الفترة|Frequency/i.test(txt)) {
        ch.style.order = '2';
        ch.style.gridColumn = '1 / -1';
      } else if (/عدد الأشهر|Months/i.test(txt)) {
        ch.style.order = '2';
        ch.style.gridColumn = '1 / -1';
      } else if (/بداية|Start/i.test(txt) && ch.querySelector('input[type="date"]')) {
        ch.style.order = '3';
        ch.style.gridColumn = isPrepaid ? 'span 1' : 'span 1';
      } else if (/نهاية|End/i.test(txt) && ch.querySelector('input[type="date"]')) {
        ch.style.order = '4';
        ch.style.gridColumn = 'span 1';
      } else if (ch.tagName === 'INPUT') {
        ch.style.order = '4';
        ch.style.gridColumn = 'span 1';
      }
    });

    if (catField) {
      catField.style.order = '5';
      catField.style.gridColumn = 'span 1';
    }
    if (subField) {
      subField.style.order = '6';
      subField.style.gridColumn = 'span 1';
    }
    if (btn) {
      btn.style.order = '7';
      btn.style.gridColumn = '1 / -1';
      btn.style.width = '100%';
      btn.style.minHeight = '42px';
    }
  }
  function scrubExpensesShopAndNotes() {
    var cells = document.querySelectorAll('.expenses-page-section .table-panel tbody tr td:nth-child(4)');
    Array.prototype.forEach.call(cells, function (cell) {
      var shopEl = cell.querySelector('.masroof-shop-line1 > span:last-child, .table-shop-name');
      if (shopEl && !shopEl.querySelector('img')) {
        var cleaned = scrubText(shopEl.textContent);
        if (cleaned && shopEl.textContent !== cleaned) shopEl.textContent = cleaned;
      }
      var noteEl = cell.querySelector('.masroof-shop-line2 > span:first-child, .table-note');
      if (noteEl) {
        var cleanedNote = scrubText(noteEl.textContent);
        if (noteEl.textContent !== cleanedNote) noteEl.textContent = cleanedNote;
      }
    });
  }

  function tuneCharts() {
    var wraps = document.querySelectorAll('.reports-page-section .recharts-wrapper');
    Array.prototype.forEach.call(wraps, function (w) {
      var texts = w.querySelectorAll('text, tspan');
      Array.prototype.forEach.call(texts, function (t) {
        var raw = (t.textContent || '').trim();
        if (!raw) return;
        var isEmoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(raw);
        if (isEmoji) {
          t.setAttribute('font-size', '17');
          t.setAttribute('dy', '8');
        } else if (/^[0-9,٠-٩.]+$/.test(raw)) {
          t.setAttribute('font-size', '9.5');
        }
      });
    });
  }

  if (window.__masroofUIHub) {
    window.__masroofUIHub.register(function () {
      layoutPlanningModal();
      scrubExpensesShopAndNotes();
      tuneCharts();
    });
  }
})();


/* v93: Exact Planning Modal Layouts, Chart Axis/Emoji Polish & Table Merchant/Notes Cell */
(function () {
  'use strict';

  function scrubMarfouatanAndSubcats(root) {
    if (!root) return;
    Array.prototype.forEach.call(root.querySelectorAll('.exp-subcat-badge, .subcat-badge, .subcat-chip, .masroof-amt-cur'), function (n) {
      n.remove();
    });
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [];
    var cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    nodes.forEach(function (tn) {
      var val = tn.nodeValue || '';
      if (!val) return;
      var next = val.replace(/مرفوعتان/g, '').replace(/\s{2,}/g, ' ').trim();
      if (next !== val.trim()) tn.nodeValue = next;
    });
  }

  function rebuildMerchantNotesCells() {
    var rows = document.querySelectorAll('.expenses-page-section .table-panel tbody tr');
    var db = window.MasroofCategoriesDB;
    Array.prototype.forEach.call(rows, function (tr) {
      var tds = tr.querySelectorAll('td');
      if (tds.length < 4) return;
      var cell = tds[3];
      if (!cell) return;
      scrubMarfouatanAndSubcats(cell);

      var brandBadge = cell.querySelector('.brand-badge');
      var hasLogo = !!(brandBadge && (brandBadge.classList.contains('has-logo') || brandBadge.querySelector('img')));
      var thumb = cell.querySelector('.receipt-thumb, img.receipt-thumb');
      var restored = cell.querySelector('.restored-expense-badge');
      var restoredTxt = restored ? restored.textContent.replace(/مرفوعتان/g, '').trim() : '';

      var shopNode = cell.querySelector('.masroof-shop-name-only, .table-shop-name');
      var shopTxt = shopNode ? shopNode.textContent.trim() : '';
      var noteNode = cell.querySelector('.masroof-note-text, .table-note');
      var noteTxt = noteNode ? noteNode.textContent.replace(/مرفوعتان/g, '').trim() : '';

      if (!shopTxt) {
        var raw = (cell.textContent || '').replace(/مرفوعتان/g, '').trim();
        shopTxt = raw.split('\n')[0].trim();
      }

      var subEmoji = '';
      var fbEmoji = cell.querySelector('.masroof-subcat-fallback-badge');
      if (fbEmoji) subEmoji = fbEmoji.textContent.trim();

      if (db && typeof db.classifyText === 'function') {
        var hit = db.classifyText(shopTxt + ' ' + noteTxt);
        if (hit && hit.subId && db.getSubcategory) {
          var subObj = db.getSubcategory(hit.subId);
          if (subObj && subObj.icon) subEmoji = subObj.icon;
          if (typeof db.stripSubcatFromNote === 'function') {
            shopTxt = db.stripSubcatFromNote(shopTxt, subObj);
            noteTxt = db.stripSubcatFromNote(noteTxt, subObj);
          }
        }
      }

      cell.textContent = '';
      var l1 = document.createElement('div');
      l1.className = 'masroof-shop-line1';
      if (hasLogo && brandBadge) {
        l1.appendChild(brandBadge);
      } else if (subEmoji) {
        var em = document.createElement('span');
        em.className = 'exp-emoji masroof-subcat-fallback-badge';
        em.textContent = subEmoji;
        l1.appendChild(em);
      }
      var spShop = document.createElement('span');
      spShop.className = 'masroof-shop-name-only';
      spShop.textContent = shopTxt || '—';
      l1.appendChild(spShop);
      cell.appendChild(l1);

      var l2 = document.createElement('div');
      l2.className = 'masroof-shop-line2';
      if (thumb) {
        thumb.classList.add('masroof-receipt-square');
        l2.appendChild(thumb);
      }
      if (noteTxt) {
        var spNote = document.createElement('span');
        spNote.className = 'masroof-note-text';
        spNote.textContent = noteTxt;
        l2.appendChild(spNote);
      }
      if (restoredTxt) {
        var spRes = document.createElement('span');
        spRes.className = 'restored-expense-badge masroof-restored-small-20';
        spRes.textContent = restoredTxt;
        l2.appendChild(spRes);
      }
      if (l2.childNodes.length) cell.appendChild(l2);
    });
  }

  function layoutPlanningModalV93() {
    var modal = document.querySelector('.masroof-plan-modal-window');
    if (!modal) return;
    var form = modal.querySelector('.planning-form');
    if (!form) return;
    var isPrepaid = !!form.classList.contains('prepaid-create-form');
    var wide = form.querySelector('.planning-field-wide');
    var catField = form.querySelector('.category-field');
    var subField = form.querySelector('.subcategory-field');
    var btn = form.querySelector('button.compact-button, button.save-button');

    form.style.display = 'grid';
    form.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
    form.style.gap = '10px 8px';
    form.style.alignItems = 'end';

    if (wide) {
      wide.style.order = '1';
      wide.style.gridColumn = '1 / -1';
      wide.style.display = 'grid';
      wide.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
      wide.style.gap = '8px';
    }

    var children = Array.prototype.slice.call(form.children);
    children.forEach(function (ch) {
      if (ch === wide || ch === catField || ch === subField || ch === btn) return;
      var txt = (ch.textContent || '');
      if (/الفترة|Frequency/i.test(txt)) {
        ch.style.order = '2';
        ch.style.gridColumn = '1 / -1';
      } else if (/عدد الأشهر|Months/i.test(txt)) {
        ch.style.order = '2';
        ch.style.gridColumn = '1 / -1';
      } else if (/بداية|Start/i.test(txt) && ch.querySelector('input[type="date"]')) {
        ch.style.order = '3';
        ch.style.gridColumn = 'span 1';
      } else if (/نهاية|End/i.test(txt) && ch.querySelector('input[type="date"]')) {
        ch.style.order = '4';
        ch.style.gridColumn = 'span 1';
      } else if (ch.tagName === 'INPUT') {
        ch.style.order = isPrepaid ? '3' : '4';
        ch.style.gridColumn = 'span 1';
      }
    });

    if (catField) {
      catField.style.order = '5';
      catField.style.gridColumn = 'span 1';
    }
    if (subField) {
      subField.style.order = '6';
      subField.style.gridColumn = 'span 1';
    }
    if (btn) {
      btn.style.order = '7';
      btn.style.gridColumn = '1 / -1';
      btn.style.width = '100%';
      btn.style.minHeight = '42px';
    }
  }

  function tuneChartsV93() {
    var wraps = document.querySelectorAll('.reports-page-section .recharts-wrapper');
    Array.prototype.forEach.call(wraps, function (w) {
      var texts = w.querySelectorAll('text, tspan');
      Array.prototype.forEach.call(texts, function (t) {
        var raw = (t.textContent || '').trim();
        if (!raw) return;
        var isEmoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(raw);
        if (isEmoji) {
          t.setAttribute('font-size', '14');
          t.setAttribute('dy', '12');
        } else if (/^[0-9,٠-٩.]+$/.test(raw)) {
          t.setAttribute('font-size', '8.2');
        }
      });
    });
  }

  if (window.__masroofUIHub) {
    window.__masroofUIHub.register(function () {
      layoutPlanningModalV93();
      rebuildMerchantNotesCells();
      tuneChartsV93();
    });
  }
})();


/* v94: Exact 4-Row Planning Modal Layouts (Recurring & Prepaid) + Custom Days Toggle */
(function () {
  'use strict';

  function isCustomDaysFreq(form) {
    if (!form) return false;
    var selects = form.querySelectorAll('select');
    for (var i = 0; i < selects.length; i++) {
      var s = selects[i];
      if (s.closest && s.closest('.category-field, .subcategory-field')) continue;
      var val = String(s.value || '').toLowerCase();
      var txt = (s.options && s.selectedIndex >= 0) ? String(s.options[s.selectedIndex].text || '').toLowerCase() : '';
      if (/day|days|custom|أيام|ايام|عدد الأيام|عدد الايام/.test(val + ' ' + txt)) {
        return true;
      }
    }
    return false;
  }

  function layoutPlanningModalV94() {
    var modal = document.querySelector('.masroof-plan-modal-window');
    if (!modal) return;
    var form = modal.querySelector('.planning-form');
    if (!form) return;

    var isPrepaid = !!form.classList.contains('prepaid-create-form');
    var wide = form.querySelector('.planning-field-wide');
    var catField = form.querySelector('.category-field');
    var subField = form.querySelector('.subcategory-field');
    var btn = form.querySelector('button.compact-button, button.save-button');

    form.style.setProperty('display', 'grid', 'important');
    form.style.setProperty('grid-template-columns', 'repeat(6, minmax(0, 1fr))', 'important');
    form.style.setProperty('gap', '10px 8px', 'important');
    form.style.setProperty('align-items', 'end', 'important');
    form.style.setProperty('width', '100%', 'important');

    var nameInput = null, amtInput = null;
    if (wide) {
      var wInputs = wide.querySelectorAll('input');
      if (wInputs.length >= 2) {
        nameInput = wInputs[0];
        amtInput = wInputs[1];
      }
      wide.style.setProperty('display', 'contents', 'important');
    }

    var freqDiv = null, monthsDiv = null, startDiv = null, endDiv = null, noteInput = null, daysField = null;
    var children = Array.prototype.slice.call(form.children);
    children.forEach(function (ch) {
      if (ch === wide || ch === catField || ch === subField || ch === btn) return;
      var txt = (ch.textContent || '');
      var hasDate = !!ch.querySelector('input[type="date"]');
      var hasSelect = !!ch.querySelector('select');
      if (hasSelect && /فترة|freq/i.test(txt)) {
        freqDiv = ch;
      } else if (/أشهر|month/i.test(txt) && ch.querySelector('input')) {
        monthsDiv = ch;
      } else if (hasDate && /بداية|start/i.test(txt)) {
        startDiv = ch;
      } else if (hasDate && /نهاية|end/i.test(txt)) {
        endDiv = ch;
      } else if (ch.tagName === 'INPUT' && ch.type !== 'date') {
        var ph = (ch.placeholder || '');
        if (/أيام|ايام|day/i.test(ph + ' ' + txt)) daysField = ch;
        else noteInput = ch;
      } else if (ch.tagName === 'DIV' && /أيام|ايام|day/i.test(txt)) {
        daysField = ch;
      }
    });

    function place(node, order, span) {
      if (!node) return;
      node.style.setProperty('order', String(order), 'important');
      node.style.setProperty('grid-column', 'span ' + span, 'important');
      node.style.setProperty('grid-row', 'auto', 'important');
      node.style.setProperty('min-width', '0', 'important');
      node.style.setProperty('width', '100%', 'important');
      node.style.setProperty('display', '', 'important');
    }

    if (!isPrepaid) {
      /* Recurring:
         Row 1: Name (2) | Amount (2) | Frequency (2)
         Row 2: Start Date (3) | End Date (3)
         Optional Days row (only if custom days selected): full width
         Row 3: Main Category (3) | Subcategory (3)
         Row 4: Add Button (full width) */
      place(nameInput, 1, 2);
      place(amtInput, 2, 2);
      place(freqDiv, 3, 2);
      place(startDiv, 4, 3);
      place(endDiv, 5, 3);

      var showDays = isCustomDaysFreq(form);
      if (daysField) {
        if (showDays) {
          daysField.style.setProperty('order', '6', 'important');
          daysField.style.setProperty('grid-column', '1 / -1', 'important');
          daysField.style.setProperty('display', '', 'important');
        } else {
          daysField.style.setProperty('display', 'none', 'important');
        }
      }
      place(catField, 7, 3);
      place(subField, 8, 3);
    } else {
      /* Prepaid:
         Row 1: Name (2) | Amount (2) | Months (2)
         Row 2: Start/Recurring Date (3) | Note (3)
         Row 3: Main Category (3) | Subcategory (3)
         Row 4: Add Button (full width) */
      place(nameInput, 1, 2);
      place(amtInput, 2, 2);
      place(monthsDiv, 3, 2);
      place(startDiv, 4, 3);
      place(noteInput, 5, 3);
      place(catField, 7, 3);
      place(subField, 8, 3);
    }

    if (btn) {
      btn.style.setProperty('order', '9', 'important');
      btn.style.setProperty('grid-column', '1 / -1', 'important');
      btn.style.setProperty('width', '100%', 'important');
      btn.style.setProperty('min-height', '42px', 'important');
      btn.style.setProperty('display', 'inline-flex', 'important');
    }

    /* Bind live change listener on frequency select to toggle daysField immediately */
    Array.prototype.forEach.call(form.querySelectorAll('select'), function (sel) {
      if (sel.closest && sel.closest('.category-field, .subcategory-field')) return;
      if (!sel.getAttribute('data-v94-freq-bound')) {
        sel.setAttribute('data-v94-freq-bound', '1');
        sel.addEventListener('change', function () {
          layoutPlanningModalV94();
        });
      }
    });
  }

  if (window.__masroofUIHub) {
    window.__masroofUIHub.register(layoutPlanningModalV94);
  }
})();


/* v98: Clean Subcategories Backup/Restore + Sync Hook (Start-Fresh Ready) */
(function () {
  'use strict';
  var TREE_KEY = 'masroof-categories-tree-v2';
  var OVERRIDES_KEY = 'masroof-subcat-overrides-v1';
  var MIG_KEY = 'masroof-legacy-cats-migrated-v4';
  var EXPENSES_KEY = 'masroof-expenses-v1';
  var DIRTY_KEY = 'masroof-sync-dirty';

  function readJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writeJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportSubcatBundle() {
    var tree = readJson(TREE_KEY, null);
    var overrides = readJson(OVERRIDES_KEY, {});
    var flat = readJson('masroof-categories-v1', []);
    return {
      schema: 'masroof-subcat-backup-v2',
      exportedAt: new Date().toISOString(),
      migratedV4: localStorage.getItem(MIG_KEY) === '1',
      tree: tree,
      overrides: overrides && typeof overrides === 'object' ? overrides : {},
      flatCategories: Array.isArray(flat) ? flat : []
    };
  }

  function extractBundle(input) {
    if (!input || typeof input !== 'object') return null;
    if (Array.isArray(input.expenses) && !input.tree && !input.masroofSubcategoriesBackup && !input.subcategoriesBackup) {
      return { expensesOnly: input.expenses };
    }
    var b = input.masroofSubcategoriesBackup || input.subcategoriesBackup || input.subcatBundle || input;
    if (b && b.tree && Array.isArray(b.tree.expenses)) return b;
    if (input.payload && (input.payload.masroofSubcategoriesBackup || input.payload.tree)) {
      return input.payload.masroofSubcategoriesBackup || input.payload;
    }
    return null;
  }

  function importSubcatBundle(rawInput, opts) {
    opts = opts || {};
    var bundle = extractBundle(rawInput);
    if (!bundle) return { ok: false, reason: 'NO_SUBCAT_BUNDLE' };

    var changed = false;
    if (bundle.tree && Array.isArray(bundle.tree.expenses)) {
      writeJson(TREE_KEY, bundle.tree);
      localStorage.setItem(MIG_KEY, '1');
      if (window.MasroofCategoriesDB && typeof window.MasroofCategoriesDB.saveTree === 'function') {
        window.MasroofCategoriesDB.saveTree(bundle.tree);
      }
      changed = true;
    }

    if (bundle.overrides && typeof bundle.overrides === 'object') {
      writeJson(OVERRIDES_KEY, bundle.overrides);
      changed = true;
    }

    var expenses = readJson(EXPENSES_KEY, null);
    if (Array.isArray(expenses) && expenses.length && window.MasroofCategoriesDB && typeof window.MasroofCategoriesDB.applyOverrides === 'function') {
      if (window.MasroofCategoriesDB.applyOverrides(expenses)) {
        writeJson(EXPENSES_KEY, expenses);
        document.dispatchEvent(new CustomEvent('masroof-expenses-updated', { detail: { count: expenses.length } }));
      }
    }

    if (changed) {
      try { localStorage.setItem(DIRTY_KEY, '1'); } catch (e) {}
      document.dispatchEvent(new CustomEvent('masroof-categories-updated'));
      if (opts.reload) window.location.reload();
    }
    return { ok: changed, changed: changed };
  }

  function resetSubcategoriesToDefault(reload) {
    try {
      localStorage.removeItem(TREE_KEY);
      localStorage.removeItem(OVERRIDES_KEY);
      localStorage.removeItem(MIG_KEY);
      localStorage.setItem(DIRTY_KEY, '1');
    } catch (e) {}
    document.dispatchEvent(new CustomEvent('masroof-categories-updated'));
    if (reload) window.location.reload();
  }

  var api = {
    keys: [TREE_KEY, OVERRIDES_KEY, MIG_KEY],
    export: exportSubcatBundle,
    import: importSubcatBundle,
    reset: resetSubcategoriesToDefault
  };

  window.MasroofSubcatBackup = api;
  window.Masrof = window.Masrof || {};
  window.Masrof.SubCategory = {
    BackupExport: exportSubcatBundle,
    BackupImport: importSubcatBundle,
    export: exportSubcatBundle,
    import: importSubcatBundle,
    reset: resetSubcategoriesToDefault
  };
  if (window.MasroofCategoriesDB) {
    window.MasroofCategoriesDB.backupKeys = api.keys.slice();
    window.MasroofCategoriesDB.exportBackup = exportSubcatBundle;
    window.MasroofCategoriesDB.importBackup = importSubcatBundle;
  }
})();

/* v101: subcategory backup / restore / sync (single path) */
(function () {
  var OV = 'masroof-subcat-overrides-v1', TREE = 'masroof-categories-tree-v2';
  function db() { return window.MasroofCategoriesDB; }
  function read(k, f) { try { return JSON.parse(localStorage.getItem(k)) || f; } catch (e) { return f; } }
  window.MasroofSubcatFields = function () {
    return { subcatSchema: 2, subcatTree: db().getTree(), subcatOverrides: read(OV, {}) };
  };
  /* Old-format backups only: convert to the current main category, no subcategory. */
  window.MasroofNormalizeBackup = function (p) {
    if (!p || typeof p !== 'object' || p.subcatSchema === 2 || p.subcatTree || p.subcategoriesBackup) return p;
    var list = Array.isArray(p) ? p : p.expenses;
    if (!Array.isArray(list) || !db()) return p;
    var review = [];
    function conv(code) { return db().mapLegacyCode(code); }
    function fix(it) {
      if (!it || typeof it.category !== 'string') return it;
      var n = conv(it.category);
      if (n === it.category) return it;
      var out = Object.assign({}, it, { category: n });
      delete out.subcategory;
      if (n === 'MX') review.push(it.shopName || it.note || it.category);
      return out;
    }
    if (Array.isArray(p)) return p.map(fix);
    var q = Object.assign({}, p, { expenses: list.map(fix) });
    ['recurringExpenses', 'prepaidExpenses'].forEach(function (k) { if (Array.isArray(q[k])) q[k] = q[k].map(fix); });
    if (q.categories) q.categories = db().getDefaultExpenseCategories();
    delete q.categoryOrder;
    if (q.budgets) {
      var bud = {};
      Object.keys(q.budgets).forEach(function (k) { var n = conv(k); bud[n] = (bud[n] || 0) + (+q.budgets[k] || 0); });
      q.budgets = bud;
    }
    if (q.categoryMappings) {
      var map = {};
      Object.keys(q.categoryMappings).forEach(function (k) { var v = q.categoryMappings[k]; map[k] = typeof v === 'string' ? conv(v) : v; });
      q.categoryMappings = map;
    }
    q.__review = review;
    return q;
  };
  /* Add missing subcategories only; local edits always win. */
  window.MasroofMergeSubcats = function (p) {
    if (!p || Array.isArray(p)) return;
    if (p.__review && p.__review.length) {
      var sig = p.__review.join('|');
      if (localStorage.getItem('masroof-review-seen') !== sig) {
        localStorage.setItem('masroof-review-seen', sig);
        setTimeout(function () { alert('مصروفات اتحولت إلى «أخرى» وتحتاج مراجعة (' + p.__review.length + '):\n' + p.__review.slice(0, 15).join('\n')); }, 500);
      }
    }
    var old = p.subcategoriesBackup || {};
    var inTree = p.subcatTree || old.tree, inOv = p.subcatOverrides || old.overrides;
    if (inOv) localStorage.setItem(OV, JSON.stringify(Object.assign({}, inOv, read(OV, {}))));
    if (!inTree || !Array.isArray(inTree.expenses) || !db()) return;
    var tree = JSON.parse(JSON.stringify(db().getTree())), added = 0;
    inTree.expenses.forEach(function (g) {
      var mine = tree.expenses.filter(function (x) { return x.code === g.code; })[0];
      if (!mine) { if (/^C[A-Z0-9]{4,8}$/.test(g.code)) { tree.expenses.push(g); added++; } return; }
      if (g.edited && !(mine.edited >= g.edited)) {
        mine.ar = g.ar; mine.en = g.en; mine.icon = g.icon; mine.edited = g.edited; added++;
        if (window.__mxAddCat) setTimeout(function () { window.__mxAddCat({ code: g.code, ar: g.ar, en: g.en, icon: g.icon }); }, 0);
      }
      (g.subcategories || []).forEach(function (s) {
        if (!mine.subcategories.some(function (x) { return x.id === s.id; })) { mine.subcategories.push(s); added++; }
      });
    });
    if (!added) return;
    var flat = localStorage.getItem('masroof-categories-v1');
    db().saveTree(tree);
    if (flat) localStorage.setItem('masroof-categories-v1', flat);
    localStorage.setItem(TREE, JSON.stringify(tree));
  };
})();
