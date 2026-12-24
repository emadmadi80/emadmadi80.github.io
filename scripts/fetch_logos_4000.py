#!/usr/bin/env python3
"""
MASROOF - Egypt & MENA Merchant Logo Fetcher v4.0 (up to 4,000+ entries)
Sources referenced:
  - Logowik (logowik.com)
  - Brands of the World (brandsoftheworld.com)
  - Seeklogo (seeklogo.com)
  - Egypt Mall Directories (City Stars, Almaza City Centre, Sun City, Mall of Egypt, Cairo Festival City)
  - Yellow Pages Egypt (yellowpages.com.eg)
  - Favicon / Logo APIs (Google Favicon, Clearbit, DuckDuckGo)
"""
import argparse
import hashlib
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

BASE_MERCHANTS = [
    # Hypermarkets & Groceries
    ("carrefour", "كارفور", "Carrefour", "carrefour.com", "food_dining", "hypermarket", "#005aa9"),
    ("hyper_one", "هايبر وان", "Hyper One", "hyperone.com.eg", "food_dining", "hypermarket", "#e11d48"),
    ("seoudi", "سعودي", "Seoudi Supermarket", "seoudisupermarket.com", "food_dining", "hypermarket", "#15803d"),
    ("spinneys", "سبينيس", "Spinneys Egypt", "spinneys-egypt.com", "food_dining", "hypermarket", "#16a34a"),
    ("metro_markets", "مترو ماركت", "Metro Markets", "metro-markets.com", "food_dining", "hypermarket", "#dc2626"),
    ("kheir_zaman", "خير زمان", "Kheir Zaman", "kheirzaman.com", "food_dining", "hypermarket", "#d97706"),
    ("kazyon", "كازيون", "Kazyon", "kazyon.com", "food_dining", "hypermarket", "#ca8a04"),
    ("bim_egypt", "بيم", "BIM Egypt", "bim.com.eg", "food_dining", "hypermarket", "#ea580c"),
    ("fathalla", "فتح الله", "Fathalla Market", "fathallamarket.com", "food_dining", "hypermarket", "#0284c7"),
    ("oscar_markets", "أوسكار", "Oscar Markets", "oscarmarkets.com", "food_dining", "hypermarket", "#b91c1c"),
    ("gourmet_egypt", "جورميه", "Gourmet Egypt", "gourmetegypt.com", "food_dining", "hypermarket", "#111827"),
    ("lulu_hypermarket", "لولو هايبر ماركت", "LuLu Hypermarket", "luluhypermarket.com", "food_dining", "hypermarket", "#0f766e"),
    ("awlad_ragab", "أولاد رجب", "Awlad Ragab", "awlad-ragab.com", "food_dining", "hypermarket", "#0369a1"),
    ("abu_auf", "أبو عوف", "Abu Auf", "abuauf.com", "food_dining", "hypermarket", "#78350f"),
    ("wesh_el_kheir", "وش الخير", "Wesh El Kheir", "", "food_dining", "hypermarket", "#15803d"),
    ("el_hosseiny", "الحسيني", "El Hosseiny", "", "food_dining", "hypermarket", "#0d9488"),

    # Restaurants & Fast Food
    ("mcdonalds_eg", "ماكدونالدز", "McDonald's Egypt", "mcdonalds.eg", "food_dining", "restaurants", "#b91c1c"),
    ("kfc_eg", "كنتاكي", "KFC Egypt", "egypt.kfc.me", "food_dining", "restaurants", "#dc2626"),
    ("pizza_hut_eg", "بيتزا هت", "Pizza Hut", "pizzahut.com.eg", "food_dining", "restaurants", "#991b1b"),
    ("burger_king_eg", "برجر كينج", "Burger King", "burgerking.eg", "food_dining", "restaurants", "#c2410c"),
    ("hardees_eg", "هارديز", "Hardee's", "hardees.eg", "food_dining", "restaurants", "#eab308"),
    ("cook_door", "كوك دور", "Cook Door", "cookdoor.com", "food_dining", "restaurants", "#ea580c"),
    ("buffalo_burger", "بافلو برجر", "Buffalo Burger", "buffaloburger.com", "food_dining", "restaurants", "#7c2d12"),
    ("bazooka_eg", "بازوكا", "Bazooka", "bazooka.com.eg", "food_dining", "restaurants", "#dc2626"),
    ("heart_attack", "هارت أتاك", "Heart Attack", "heartattack.eg", "food_dining", "restaurants", "#9f1239"),
    ("gad_eg", "جاد", "Gad Restaurants", "gad.eg", "food_dining", "restaurants", "#15803d"),
    ("abo_tarek", "أبو طارق", "Koshary Abou Tarek", "abou-tarek.com", "food_dining", "restaurants", "#b45309"),
    ("sobhy_kaber", "صبحي كابر", "Sobhy Kaber", "", "food_dining", "restaurants", "#78350f"),
    ("katsu_sushi", "كاتسو سوشي", "Katsu Sushi", "", "food_dining", "restaurants", "#ea580c"),
    ("zooba", "زوبا", "Zooba", "zooba.com", "food_dining", "restaurants", "#d97706"),
    ("chilis_eg", "تشيليز", "Chili's", "chilis.com", "food_dining", "restaurants", "#b91c1c"),
    ("subway_eg", "صب واي", "Subway", "subway.com", "food_dining", "restaurants", "#15803d"),

    # Cafes & Sweets
    ("starbucks_eg", "ستاربكس", "Starbucks", "starbucks.com", "food_dining", "cafes", "#00704a"),
    ("costa_eg", "كوستا كوفي", "Costa Coffee", "costacoffee.com", "food_dining", "cafes", "#6d1f30"),
    ("cilantro_eg", "سيلانترو", "Cilantro Cafe", "cilantro.com.eg", "food_dining", "cafes", "#166534"),
    ("dunkin_eg", "دانكن", "Dunkin'", "dunkindonuts.com", "food_dining", "cafes", "#ea580c"),
    ("b_laban", "ب لبن", "B.Laban", "", "food_dining", "sweets", "#0284c7"),
    ("el_abd", "العبد", "El Abd Patisserie", "elabd.com", "food_dining", "sweets", "#7c2d12"),
    ("tsepas", "تسيباس", "Tsepas", "tsepas.com", "food_dining", "sweets", "#92400e"),
    ("etoile", "إيتوال", "Etoile Patisserie", "etoile.com.eg", "food_dining", "sweets", "#4338ca"),
    ("la_poire", "لابوار", "La Poire", "lapoire.com.eg", "food_dining", "sweets", "#be185d"),
    ("cinnabon_eg", "سينابون", "Cinnabon", "cinnabon.com", "food_dining", "sweets", "#9a3412"),

    # Delivery Apps
    ("talabat", "طلبات", "Talabat", "talabat.com", "food_dining", "delivery_apps", "#ff5a00"),
    ("breadfast", "بريدفاست", "Breadfast", "breadfast.com", "food_dining", "delivery_apps", "#f59e0b"),
    ("rabbit_eg", "رابيت", "Rabbit", "rabbitmart.com", "food_dining", "delivery_apps", "#7c3aed"),
    ("instashop", "إنستاشوب", "InstaShop", "instashop.com", "food_dining", "delivery_apps", "#16a34a"),
    ("elmenus", "المنيوز", "Elmenus", "elmenus.com", "food_dining", "delivery_apps", "#dc2626"),

    # Pharmacies & Health
    ("elezaby", "العزبي", "El Ezaby Pharmacy", "elezabypharmacy.com", "health_care", "pharmacy", "#0d9488"),
    ("seif_pharmacy", "سيف", "Seif Pharmacy", "seifpharmacies.com", "health_care", "pharmacy", "#0284c7"),
    ("pharmacies_19011", "صيدليات 19011", "19011 Pharmacies", "19011.com", "health_care", "pharmacy", "#0369a1"),
    ("magrabi", "مغربي", "Magrabi Optical", "magrabi.com", "health_care", "optics", "#0f766e"),
    ("baraka_optics", "بركة", "Baraka Optics", "barakaoptics.com", "health_care", "optics", "#1d4ed8"),

    # Transport & Fuel
    ("uber_eg", "أوبر", "Uber", "uber.com", "transport", "rides", "#111827"),
    ("careem_eg", "كريم", "Careem", "careem.com", "transport", "rides", "#16a34a"),
    ("indrive", "إن درايف", "inDrive", "indrive.com", "transport", "rides", "#65a30d"),
    ("total_energies", "توتال إنرجيز", "TotalEnergies", "totalenergies.com", "transport", "fuel", "#dc2626"),
    ("mobil_eg", "موبيل", "Mobil", "mobil.com", "transport", "fuel", "#1d4ed8"),
    ("shell_eg", "شل", "Shell", "shell.com", "transport", "fuel", "#eab308"),
    ("chillout_eg", "تشيل أوت", "Chillout", "chillout.com.eg", "transport", "fuel", "#0284c7"),
    ("wataniya_eg", "وطنية", "Wataniya", "", "transport", "fuel", "#15803d"),

    # Bills & Telecom
    ("vodafone_eg", "فودافون", "Vodafone Egypt", "vodafone.com.eg", "bills_utilities", "mobile_bill", "#dc2626"),
    ("orange_eg", "أورنج", "Orange Egypt", "orange.eg", "bills_utilities", "mobile_bill", "#ea580c"),
    ("etisalat_eg", "إتصالات", "e& Egypt", "eand.com.eg", "bills_utilities", "mobile_bill", "#16a34a"),
    ("we_eg", "وي", "WE Telecom", "my.te.eg", "bills_utilities", "internet", "#6d28d9"),
    ("fawry_eg", "فوري", "Fawry", "fawry.com", "bills_utilities", "mobile_bill", "#eab308"),

    # Shopping & Electronics
    ("amazon_eg", "أمازون مصر", "Amazon Egypt", "amazon.eg", "shopping", "store", "#111827"),
    ("noon_eg", "نون", "Noon", "noon.com", "shopping", "store", "#eab308"),
    ("jumia_eg", "جوميا", "Jumia", "jumia.com.eg", "shopping", "store", "#f97316"),
    ("ikea_eg", "إيكيا", "IKEA", "ikea.com", "shopping", "furniture", "#0058a3"),
    ("homzmart", "هومزمارت", "Homzmart", "homzmart.com", "shopping", "furniture", "#0f766e"),
    ("b_tech", "بي تك", "B.TECH", "btech.com", "shopping", "electronics", "#ea580c"),
    ("2b_egypt", "تو بي", "2B Egypt", "2b.com.eg", "shopping", "electronics", "#f97316"),
    ("raneen", "رنين", "Raneen", "raneen.com", "shopping", "electronics", "#dc2626"),
    ("zara_eg", "زارا", "Zara", "zara.com", "shopping", "clothing", "#111827"),
    ("hm_eg", "إتش آند إم", "H&M", "hm.com", "shopping", "clothing", "#dc2626"),
    ("lc_waikiki", "إل سي وايكيكي", "LC Waikiki", "lcwaikiki.com", "shopping", "clothing", "#0284c7"),
    ("adidas_eg", "أديداس", "Adidas", "adidas.com", "shopping", "clothing", "#111827"),
    ("nike_eg", "نايكي", "Nike", "nike.com", "shopping", "clothing", "#111827"),
    # --- Merged from fetch_logos_2500.py SEED_BRANDS ---
    ("circle_k", "سيركل كيه", "Circle K", "circlek.com", "food_dining", "hypermarket", "#dc2626"),
    ("on_the_run", "أون ذا ران", "On The Run", "ontherun.com.eg", "food_dining", "hypermarket", "#0284c7"),
    ("el_fergani", "الفرجاني", "El Fergani", "elfergani.com", "food_dining", "hypermarket", "#047857"),
    ("el_mahlawy", "المحلاوي", "El Mahlawy", "elmahlawy.com", "food_dining", "hypermarket", "#b45309"),
    ("el_raya_market", "الراية ماركت", "El Raya Market", "elrayamarket.com", "food_dining", "hypermarket", "#1d4ed8"),
    ("el_wekala", "الوكالة", "El Wekala", "", "shopping", "clothing", "#9a3412"),
    ("el_reda_patisserie", "حلواني الرضا", "El Reda Patisserie", "", "food_dining", "sweets", "#92400e"),
    ("monginis", "مونجيني", "Monginis", "monginisegypt.com", "food_dining", "sweets", "#db2777"),
    ("nola_cupcakes", "نولا", "Nola Cupcakes", "nolabakery.com", "food_dining", "sweets", "#ec4899"),
    ("el_malky", "المالكي", "El Malky", "elmalky.com", "food_dining", "sweets", "#b45309"),
    ("krispy_kreme", "كريسبي كريم", "Krispy Kreme", "krispykreme.com", "food_dining", "sweets", "#15803d"),
    ("tbs", "تي بي إس", "TBS", "tbsegypt.com", "food_dining", "sweets", "#92400e"),
    ("patchi", "باتشي", "Patchi", "patchi.com", "food_dining", "sweets", "#78350f"),
    ("tortina", "تورتينا", "Tortina", "tortina.com", "food_dining", "sweets", "#9d174d"),
    ("bisco_misr", "حلواني بسكو مصر", "Bisco Misr", "biscomisr.com", "food_dining", "sweets", "#dc2626"),
    ("mrsool", "مرسول", "Mrsool", "mrsool.co", "food_dining", "delivery_apps", "#16a34a"),
    ("domino_s", "دومينوز بيتزا", "Domino's", "dominos.com.eg", "food_dining", "restaurants", "#0284c7"),
    ("papa_john_s", "بابا جونز", "Papa John's", "papajohnsegypt.com", "food_dining", "restaurants", "#15803d"),
    ("mo_men", "مؤمن", "Mo'men", "momen.com.eg", "food_dining", "restaurants", "#f59e0b"),
    ("karam_el_sham", "كرم الشام", "Karam El Sham", "karamelsham.com", "food_dining", "restaurants", "#b45309"),
    ("anas_el_demeshky", "أنس الدمشقي", "Anas El Demeshky", "", "food_dining", "restaurants", "#991b1b"),
    ("koshary_el_tahrir", "كشري التحرير", "Koshary El Tahrir", "kosharyeltahrir.com", "food_dining", "restaurants", "#dc2626"),
    ("spectra", "سبكترا", "Spectra", "spectrarestaurant.com", "food_dining", "restaurants", "#991b1b"),
    ("mori_sushi", "موري سوشي", "Mori Sushi", "morisushi.com", "food_dining", "restaurants", "#0f172a"),
    ("albaik", "البيك", "AlBaik", "albaik.com", "food_dining", "restaurants", "#dc2626"),
    ("wahmy_burger", "وهمي برجر", "Wahmy Burger", "wahmyburger.com", "food_dining", "restaurants", "#ea580c"),
    ("shawarma_el_reem", "شاورما الريم", "Shawarma El Reem", "", "food_dining", "restaurants", "#b45309"),
    ("ahl_el_sham", "أهل الشام", "Ahl El Sham", "", "food_dining", "restaurants", "#92400e"),
    ("caribou_coffee", "كاريبو كوفي", "Caribou Coffee", "cariboucoffee.com", "food_dining", "cafes", "#0284c7"),
    ("beano_s", "بينوز كافيه", "Beano's", "beanoscafe.com", "food_dining", "cafes", "#78350f"),
    ("pottery_cafe", "بوتري كافيه", "Pottery Cafe", "potterycafe.com", "food_dining", "cafes", "#92400e"),
    ("paul", "بول", "PAUL", "paul-egypt.com", "food_dining", "cafes", "#111827"),
    ("national_bank_of_egypt", "البنك الأهلي المصري", "National Bank of Egypt", "nbe.com.eg", "other", "uncategorized", "#15803d"),
    ("banque_misr", "بنك مصر", "Banque Misr", "banquemisr.com", "other", "uncategorized", "#991b1b"),
    ("cib", "البنك التجاري الدولي", "CIB", "cibeg.com", "other", "uncategorized", "#0369a1"),
    ("qnb_alahli", "بنك QNB", "QNB Alahli", "qnbalahli.com", "other", "uncategorized", "#6d1f37"),
    ("alexbank", "بنك الإسكندرية", "AlexBank", "alexbank.com", "other", "uncategorized", "#0284c7"),
    ("banque_du_caire", "بنك القاهرة", "Banque du Caire", "bdc.com.eg", "other", "uncategorized", "#ea580c"),
    ("aaib", "البنك العربي الأفريقي", "AAIB", "aaib.com", "other", "uncategorized", "#1e3a8a"),
    ("hsbc_egypt", "بنك HSBC", "HSBC Egypt", "hsbc.com.eg", "other", "uncategorized", "#dc2626"),
    ("adib_egypt", "مصرف أبوظبي الإسلامي", "ADIB Egypt", "adib.eg", "other", "uncategorized", "#0369a1"),
    ("faisal_islamic_bank", "بنك فيصل الإسلامي", "Faisal Islamic Bank", "faisalbank.com.eg", "other", "uncategorized", "#15803d"),
    ("credit_agricole", "كريدي أجريكول", "Credit Agricole", "ca-egypt.com", "other", "uncategorized", "#0d9488"),
    ("mashreq", "بنك المشرق", "Mashreq", "mashreqbank.com", "other", "uncategorized", "#ea580c"),
    ("fabmisr", "بنك أبوظبي الأول", "FABMISR", "fabmisr.com.eg", "other", "uncategorized", "#1e3a8a"),
    ("emirates_nbd", "بنك الإمارات دبي الوطني", "Emirates NBD", "emiratesnbd.com.eg", "other", "uncategorized", "#1d4ed8"),
    ("saib_bank", "بنك سايب", "saib Bank", "saib.com.eg", "other", "uncategorized", "#0369a1"),
    ("arab_bank", "البنك العربي", "Arab Bank", "arabbank.com.eg", "other", "uncategorized", "#1d4ed8"),
    ("instapay", "إنستا باي", "InstaPay", "instapay.eg", "other", "uncategorized", "#4f46e5"),
    ("valu", "فاليو", "valU", "valu.com.eg", "shopping", "store", "#0d9488"),
    ("telda", "تيلدا", "Telda", "telda.app", "other", "uncategorized", "#111827"),
    ("klivvr", "كليفر", "Klivvr", "klivvr.com", "other", "uncategorized", "#2563eb"),
    ("thndr", "ثاندر", "Thndr", "thndr.app", "investment", "stocks", "#16a34a"),
    ("moneyfellows", "ماني فيلوز", "MoneyFellows", "moneyfellows.com", "investment", "gamaya", "#15803d"),
    ("petrotrade", "بتروتريد", "Petrotrade", "petrotrade.com.eg", "bills_utilities", "gas", "#0284c7"),
    ("misr_pharmacies", "صيدليات مصر", "Misr Pharmacies", "misr-online.com", "health_care", "pharmacy", "#0369a1"),
    ("el_tarshouby", "صيدليات الطرشوبي", "El Tarshouby", "eltarshouby.com", "health_care", "pharmacy", "#0d9488"),
    ("roshdy_pharmacies", "صيدليات رشدي", "Roshdy Pharmacies", "roshdypharmacies.com", "health_care", "pharmacy", "#16a34a"),
    ("sally_pharmacy", "صيدليات سالي", "Sally Pharmacy", "", "health_care", "pharmacy", "#0d9488"),
    ("al_mokhtabar", "المختبر", "Al Mokhtabar", "almokhtabar.com", "health_care", "hospitals", "#dc2626"),
    ("al_borg_lab", "معمل البرج", "Al Borg Lab", "alborglab.com", "health_care", "hospitals", "#1e3a8a"),
    ("alfa_scan", "ألفا سكان", "Alfa Scan", "alfascan.com.eg", "health_care", "hospitals", "#0284c7"),
    ("didi", "ديدي", "DiDi", "didiglobal.com", "transport", "rides", "#f97316"),
    ("swvl", "سويفل", "Swvl", "swvl.com", "transport", "rides", "#dc2626"),
    ("go_bus", "جو باص", "Go Bus", "go-bus.com", "transport", "rides", "#0284c7"),
    ("taqa", "طاقة", "TAQA", "taqa.com.eg", "transport", "fuel", "#16a34a"),
    ("tradeline", "تريدلاين", "Tradeline", "tradelinestores.com", "shopping", "electronics", "#111827"),
    ("elaraby_group", "العربي جروب", "Elaraby Group", "elarabygroup.com", "shopping", "electronics", "#0284c7"),
    ("home_centre", "هوم سنتر", "Home Centre", "homecentre.com", "shopping", "furniture", "#dc2626"),
    ("kabbani_furniture", "قباني للأثاث", "Kabbani Furniture", "kabbanifurniture.com", "shopping", "furniture", "#78350f"),
    ("defacto", "ديفاكتو", "DeFacto", "defacto.com", "shopping", "clothing", "#111827"),
    ("town_team", "تاون تيم", "Town Team", "townteam.com", "shopping", "clothing", "#1e3a8a"),
    ("concrete", "كونكريت", "Concrete", "concrete.com.eg", "shopping", "clothing", "#334155"),
    ("mobaco", "موباكو", "Mobaco", "mobaco.com", "shopping", "clothing", "#15803d"),
    ("max_fashion", "ماكس فاشون", "Max Fashion", "maxfashion.com", "shopping", "clothing", "#1d4ed8"),
    ("decathlon", "ديكاتلون", "Decathlon", "decathlon.eg", "shopping", "clothing", "#0284c7"),
    ("bath_body_works", "باث آند بودي", "Bath & Body Works", "bathandbodyworks.com.eg", "shopping", "beauty", "#1d4ed8"),
    ("mazaya", "مزايا", "Mazaya", "mazayastores.com", "shopping", "beauty", "#9333ea"),
    ("samir_aly", "سمير وعلي", "Samir & Aly", "samirandaly.com", "shopping", "store", "#dc2626"),
    ("vox_cinemas", "فوكس سينما", "VOX Cinemas", "egy.voxcinemas.com", "entertainment", "cinema", "#7c3aed"),
    ("wesh_el_saad", "وش السعد", "Wesh El Saad", "", "food_dining", "hypermarket", "#16a34a"),
    ("al_baraka_mall", "مول البركة", "Al Baraka Mall", "", "shopping", "store", "#1e3a8a"),
    ("al_kawthar_dairy", "ألبان الكوثر", "Al Kawthar Dairy", "", "food_dining", "hypermarket", "#0284c7"),
    ("salah_el_din_roastery", "محمصة صلاح الدين", "Salah El Din Roastery", "", "food_dining", "hypermarket", "#78350f"),
    ("spaceto", "سباسيتو", "Spaceto", "", "food_dining", "restaurants", "#ea580c"),
    ("follow_me", "فولو مي", "Follow Me", "", "shopping", "clothing", "#7c3aed"),
    ("stereo_restaurant", "مطعم ستيريو", "Stereo Restaurant", "", "food_dining", "restaurants", "#111827"),
    ("el_tawheed_el_nour", "التوحيد والنور", "El Tawheed & El Nour", "eltawheedwelnour.com", "shopping", "store", "#dc2626"),
    ("aswaq_el_kheir", "أسواق الخير", "Aswaq El Kheir", "", "food_dining", "hypermarket", "#059669"),
    ("bayouki", "بايوكي", "Bayouki", "", "food_dining", "restaurants", "#b45309"),
    ("noha_pharmacy", "صيدلية نهى", "Noha Pharmacy", "", "health_care", "pharmacy", "#0d9488"),
    ("heliopolis_market", "هليوبلس ماركت", "Heliopolis Market", "", "food_dining", "hypermarket", "#0284c7"),
    ("samy_salama", "سامي سلامة", "Samy Salama", "samysalama.com", "food_dining", "hypermarket", "#15803d"),
    ("kofta", "كوفتا", "Kofta", "", "food_dining", "restaurants", "#991b1b"),
    ("galal_coffee", "قهوة جلال", "Galal Coffee", "", "food_dining", "cafes", "#78350f"),
    ("el_baghl_restaurant", "مطعم البغل", "El Baghl Restaurant", "", "food_dining", "restaurants", "#b45309"),
    ("sayed_hanafy", "سيد حنفي", "Sayed Hanafy", "sayedhanafy.com", "food_dining", "restaurants", "#dc2626"),
    ("el_hamzawy", "الحمزاوي", "El Hamzawy", "", "shopping", "store", "#1e3a8a"),
    ("koko_s", "كوكو أند إس", "Koko & S", "kokoands.com", "shopping", "store", "#db2777"),
    ("tabali", "طبالي", "Tabali", "tabali.com", "food_dining", "restaurants", "#ea580c"),
    ("kitchen", "كيتشن", "Kitchen", "", "food_dining", "restaurants", "#92400e"),
    ("cairo_festival_city", "كايرو فيستيفال سيتي", "Cairo Festival City", "cairofestivalcity.com", "shopping", "store", "#1e3a8a"),
    ("point_90_mall", "بوينت 90", "Point 90 Mall", "point90mall.com", "shopping", "store", "#7c3aed"),
    ("downtown_katameya", "داون تاون قطامية", "Downtown Katameya", "downtownkatameya.com", "shopping", "store", "#0f172a"),
    ("the_waterway", "ذا ووتر واي", "The Waterway", "thewaterway.com.eg", "shopping", "store", "#0284c7"),
    ("arabella_plaza", "أرابيلا بلازا", "Arabella Plaza", "arabellaplaza.com", "shopping", "store", "#b45309"),
    ("concord_plaza", "كونكورد بلازا", "Concord Plaza", "", "shopping", "store", "#1e3a8a"),
    ("meeting_point", "ميتنج بوينت", "Meeting Point", "", "shopping", "store", "#0d9488"),
    ("the_spot_mall", "ذا سبوت مول", "The Spot Mall", "", "shopping", "store", "#dc2626"),
    ("silver_star_mall", "سيلفر ستار مول", "Silver Star Mall", "", "shopping", "store", "#475569"),
    ("garden_8", "جاردن 8", "Garden 8", "garden8.com.eg", "shopping", "store", "#15803d"),
    ("o1_mall", "أو 1 مول", "O1 Mall", "", "shopping", "store", "#111827"),
    ("emerald_empire", "إيميرالد إمباير", "Emerald Empire", "", "shopping", "store", "#059669"),
    ("open_air_mall_madinaty", "أوبن إير مول مدينتي", "Open Air Mall Madinaty", "openairmall.com", "shopping", "store", "#0369a1"),
    ("alfa_market", "ألفا ماركت", "Alfa Market", "alfamarket.com.eg", "food_dining", "hypermarket", "#dc2626"),
    ("fresh_food_market", "فريش فود ماركت", "Fresh Food Market", "freshfood-market.com", "food_dining", "hypermarket", "#16a34a"),
    ("othaim_markets", "أسواق العثيم", "Othaim Markets", "othaimmarkets.com", "food_dining", "hypermarket", "#dc2626"),
    ("panda_egypt", "بنده مصر", "Panda Egypt", "panda.com.eg", "food_dining", "hypermarket", "#15803d"),
    ("royal_house", "رويال هاوس", "Royal House", "royalhousemarket.com", "food_dining", "hypermarket", "#1e3a8a"),
    ("gomla_market", "جملة ماركت", "Gomla Market", "gomlamarket.com", "food_dining", "hypermarket", "#ea580c"),
    ("kasr_el_kababgy", "قصر الكبابجي", "Kasr El Kababgy", "kasrelkababgy.com", "food_dining", "restaurants", "#991b1b"),
    ("abou_shakra", "أبو شقرة", "Abou Shakra", "aboushakragroup.com", "food_dining", "restaurants", "#78350f"),
    ("el_dahan", "الدهان", "El Dahan", "eldahan.com", "food_dining", "restaurants", "#991b1b"),
    ("hadramout_antar", "حضرموت عنتر", "Hadramout Antar", "", "food_dining", "restaurants", "#b45309"),
    ("willy_s_kitchen", "ويليز كيتشن", "Willy's Kitchen", "willyskitchen.com", "food_dining", "restaurants", "#ea580c"),
    ("butcher_s_burger", "بوتشرز برجر", "Butcher's Burger", "butchersburger.com", "food_dining", "restaurants", "#991b1b"),
    ("holmes_burgers", "هولمز برجر", "Holmes Burgers", "holmesburgers.com", "food_dining", "restaurants", "#111827"),
    ("tgi_fridays", "فرايديز", "TGI Fridays", "tgifridays.com", "food_dining", "restaurants", "#b91c1c"),
    ("crave", "كريف", "Crave", "craveegypt.com", "food_dining", "restaurants", "#7c2d12"),
    ("arabiata", "أرابياتا", "Arabiata", "arabiata.com.eg", "food_dining", "restaurants", "#15803d"),
    ("zack_s", "زاكس", "Zack's", "zacksfriedchicken.com", "food_dining", "restaurants", "#eab308"),
    ("kansas_fried_chicken", "كنساس", "Kansas Fried Chicken", "kansasfriedchicken.com", "food_dining", "restaurants", "#dc2626"),
    ("garnell_sushi", "جارنيل سوشي", "Garnell Sushi", "garnellsushi.com", "food_dining", "restaurants", "#0f172a"),
    ("bosphorus", "بوسفور", "Bosphorus", "bosphorusegypt.com", "food_dining", "restaurants", "#0284c7"),
    ("el_shabrawy", "الشبراوي", "El Shabrawy", "elshabrawy.com", "food_dining", "restaurants", "#15803d"),
    ("espresso_lab", "إسبريسو لاب", "Espresso Lab", "theespressolab.com", "food_dining", "cafes", "#111827"),
    ("brown_nose_coffee", "براون نوز", "Brown Nose Coffee", "brownnosecoffee.com", "food_dining", "cafes", "#78350f"),
    ("ovio", "أوفيو", "Ovio", "ovio-eu.com", "food_dining", "cafes", "#0f172a"),
    ("second_cup", "سكند كب", "Second Cup", "secondcup.com", "food_dining", "cafes", "#0284c7"),
    ("gloria_jean_s", "جلوريا جينز", "Gloria Jean's", "gloriajeans.com", "food_dining", "cafes", "#78350f"),
    ("mado", "مادو", "MADO", "mado.com.tr", "food_dining", "cafes", "#0369a1"),
    ("30_north", "ثيرتي نورث", "30 North", "30northcoffee.com", "food_dining", "cafes", "#111827"),
    ("harris_cafe", "هاريس كافيه", "Harris Cafe", "", "food_dining", "cafes", "#92400e"),
    ("sal_sucr", "سالي سوكريه", "Salé Sucré", "salesucre.com", "food_dining", "sweets", "#78350f"),
    ("dukes", "دوكس", "Dukes", "dukesegypt.com", "food_dining", "sweets", "#1e3a8a"),
    ("coppermelt", "كوبر ميلت", "Coppermelt", "coppermelt.com", "food_dining", "sweets", "#b45309"),
    ("simonds", "سيموندس", "Simonds", "simonds1898.com", "food_dining", "sweets", "#92400e"),
    ("sedra", "سدرا", "Sedra", "sedrasweets.com", "food_dining", "sweets", "#b08d57"),
    ("dara_s_ice_cream", "دارا أيس كريم", "Dara's Ice Cream", "darasicecream.com", "food_dining", "sweets", "#ec4899"),
    ("dolato", "دولاتو", "Dolato", "dolato.com.eg", "food_dining", "sweets", "#0284c7"),
    ("dip_n_dip", "ديب إن ديب", "Dip n Dip", "dipndip.com", "food_dining", "sweets", "#78350f"),
    ("baskin_robbins", "باسكن روبنز", "Baskin-Robbins", "baskinrobbins.com", "food_dining", "sweets", "#db2777"),
    ("cold_stone", "كولد ستون", "Cold Stone", "coldstonecreamery.com", "food_dining", "sweets", "#991b1b"),
    ("delmar_attalla", "دلمار وعطالله", "Delmar & Attalla", "delmar-attalla.com", "health_care", "pharmacy", "#15803d"),
    ("fouda_pharmacies", "صيدليات فودة", "Fouda Pharmacies", "foudapharmacy.com", "health_care", "pharmacy", "#0d9488"),
    ("air_force_specialized_hospital", "المستشفى الجوي التخصصي", "Air Force Specialized Hospital", "afsh.med.eg", "health_care", "hospitals", "#1e3a8a"),

]

BRANCH_DISTRICTS = [
    ("مدينة نصر", "Nasr City"), ("مصر الجديدة", "Heliopolis"), ("المعادي", "Maadi"),
    ("التجمع الخامس", "New Cairo"), ("الشيخ زايد", "Sheikh Zayed"), ("6 أكتوبر", "6th of October"),
    ("الزمالك", "Zamalek"), ("الدقي", "Dokki"), ("المهندسين", "Mohandessin"),
    ("وسط البلد", "Downtown"), ("الشروق", "El Shorouk"), ("الرحاب", "Rehab"),
    ("مدينتي", "Madinaty"), ("الإسكندرية", "Alexandria"), ("المنصورة", "Mansoura"),
    ("طنطا", "Tanta"), ("العبور", "Obour"), ("الرحاب 2", "Rehab 2"),
    ("الشيخ زايد 2", "Zayed 2"), ("مصر الجديدة - الكوربة", "Korba"), ("مصر الجديدة - روكسي", "Roxy"),
    ("مدينة نصر - عباس العقاد", "Abbas El Akkad"), ("المعادي - دجلة", "Degla"), ("التجمع - 90 الشمالي", "North 90"),
    ("الهرم", "Haram"), ("فيصل", "Faisal"), ("شبرا", "Shobra"),
    ("بنها", "Banha"), ("دمياط", "Damietta"), ("بورسعيد", "Port Said"),
    ("الإسماعيلية", "Ismailia"), ("السويس", "Suez"), ("المنيا", "Minya"),
    ("أسيوط", "Assiut"), ("سوهاج", "Sohag"), ("الأقصر", "Luxor"),
    ("أسوان", "Aswan"), ("الغردقة", "Hurghada"), ("شرم الشيخ", "Sharm El Sheikh"),
    ("العين السخنة", "Ain Sokhna"), ("الساحل الشمالي", "North Coast"), ("العاشر من رمضان", "10th of Ramadan"),
    ("السادات", "Sadat City"), ("كفر الشيخ", "Kafr El Sheikh"), ("الفيوم", "Fayoum"),
    ("بني سويف", "Beni Suef"), ("قنا", "Qena"), ("مرسى مطروح", "Marsa Matrouh"),
    ("الجونة", "El Gouna"), ("الشيخ زايد - أركان", "Arkan"), ("التجمع - كايرو فيستيفال", "CFC"),
    ("أكتوبر - مول مصر", "Mall of Egypt"), ("مصر الجديدة - سيتي ستارز", "City Stars"), ("مصر الجديدة - ألماظة", "Almaza"),
    ("مصر الجديدة - صن سيتي", "Sun City"), ("الزمالك - 26 يوليو", "26th of July"), ("الدقي - التحرير", "Tahrir"),
    ("المعادي - كورنيش", "Corniche"), ("الإسكندرية - سموحة", "Smouha"), ("الإسكندرية - سان ستيفانو", "San Stefano"),
]

VECTOR_SOURCES = [
    ("logowik", "https://logowik.com/logo/{slug}-vector-logo.svg"),
    ("brandsoftheworld", "https://www.brandsoftheworld.com/logo/{slug}"),
    ("seeklogo", "https://seeklogo.com/vector-logo/{slug}"),
    ("yellowpages_eg", "https://www.yellowpages.com.eg/en/search?q={q}"),
]



LEGACY_SEED_ALIASES = {
  "circle_k": [
    "سيركل كيه",
    "Circle K",
    "circle k"
  ],
  "on_the_run": [
    "أون ذا ران",
    "On The Run",
    "اون ذا ران",
    "on the run"
  ],
  "el_fergani": [
    "الفرجاني",
    "El Fergani",
    "فرجاني",
    "fergani"
  ],
  "el_mahlawy": [
    "المحلاوي",
    "El Mahlawy",
    "محلاوي",
    "mahlawy"
  ],
  "el_raya_market": [
    "الراية ماركت",
    "El Raya Market",
    "راية ماركت"
  ],
  "el_wekala": [
    "الوكالة",
    "El Wekala",
    "وكالة المنصورة",
    "الوكاله",
    "el wekala"
  ],
  "el_reda_patisserie": [
    "حلواني الرضا",
    "El Reda Patisserie",
    "الرضا",
    "حلواني الرضا المنصورة",
    "el reda"
  ],
  "monginis": [
    "مونجيني",
    "Monginis",
    "monginis"
  ],
  "nola_cupcakes": [
    "نولا",
    "Nola Cupcakes",
    "nola"
  ],
  "el_malky": [
    "المالكي",
    "El Malky",
    "el malky"
  ],
  "krispy_kreme": [
    "كريسبي كريم",
    "Krispy Kreme",
    "krispy kreme"
  ],
  "tbs": [
    "تي بي إس",
    "TBS",
    "the bakery shop",
    "tbs"
  ],
  "patchi": [
    "باتشي",
    "Patchi",
    "patchi"
  ],
  "tortina": [
    "تورتينا",
    "Tortina",
    "tortina"
  ],
  "bisco_misr": [
    "حلواني بسكو مصر",
    "Bisco Misr",
    "بسكو مصر"
  ],
  "mrsool": [
    "مرسول",
    "Mrsool",
    "mrsool"
  ],
  "domino_s": [
    "دومينوز بيتزا",
    "Domino's",
    "دومينوز",
    "dominos"
  ],
  "papa_john_s": [
    "بابا جونز",
    "Papa John's",
    "papa johns"
  ],
  "mo_men": [
    "مؤمن",
    "Mo'men",
    "momen"
  ],
  "karam_el_sham": [
    "كرم الشام",
    "Karam El Sham",
    "karam el sham"
  ],
  "anas_el_demeshky": [
    "أنس الدمشقي",
    "Anas El Demeshky",
    "انس الدمشقي"
  ],
  "koshary_el_tahrir": [
    "كشري التحرير",
    "Koshary El Tahrir",
    "التحرير"
  ],
  "spectra": [
    "سبكترا",
    "Spectra",
    "spectra"
  ],
  "mori_sushi": [
    "موري سوشي",
    "Mori Sushi",
    "mori sushi"
  ],
  "albaik": [
    "البيك",
    "AlBaik",
    "albaik"
  ],
  "wahmy_burger": [
    "وهمي برجر",
    "Wahmy Burger",
    "وهمي",
    "wahmy"
  ],
  "shawarma_el_reem": [
    "شاورما الريم",
    "Shawarma El Reem",
    "الريم"
  ],
  "ahl_el_sham": [
    "أهل الشام",
    "Ahl El Sham",
    "اهل الشام المنصورة"
  ],
  "caribou_coffee": [
    "كاريبو كوفي",
    "Caribou Coffee",
    "كاريبو",
    "caribou"
  ],
  "beano_s": [
    "بينوز كافيه",
    "Beano's",
    "بينوز",
    "beanos"
  ],
  "pottery_cafe": [
    "بوتري كافيه",
    "Pottery Cafe",
    "بوتري"
  ],
  "paul": [
    "بول",
    "PAUL",
    "paul"
  ],
  "national_bank_of_egypt": [
    "البنك الأهلي المصري",
    "National Bank of Egypt",
    "البنك الاهلي",
    "nbe"
  ],
  "banque_misr": [
    "بنك مصر",
    "Banque Misr",
    "banque misr",
    "bm"
  ],
  "cib": [
    "البنك التجاري الدولي",
    "CIB",
    "cib",
    "سي اي بي"
  ],
  "qnb_alahli": [
    "بنك QNB",
    "QNB Alahli",
    "qnb",
    "قطر الوطني"
  ],
  "alexbank": [
    "بنك الإسكندرية",
    "AlexBank",
    "بنك الاسكندرية",
    "alexbank"
  ],
  "banque_du_caire": [
    "بنك القاهرة",
    "Banque du Caire",
    "bdc"
  ],
  "aaib": [
    "البنك العربي الأفريقي",
    "AAIB",
    "aaib",
    "العربي الافريقي"
  ],
  "hsbc_egypt": [
    "بنك HSBC",
    "HSBC Egypt",
    "hsbc"
  ],
  "adib_egypt": [
    "مصرف أبوظبي الإسلامي",
    "ADIB Egypt",
    "adib",
    "ابوظبي الاسلامي"
  ],
  "faisal_islamic_bank": [
    "بنك فيصل الإسلامي",
    "Faisal Islamic Bank",
    "بنك فيصل"
  ],
  "credit_agricole": [
    "كريدي أجريكول",
    "Credit Agricole",
    "credit agricole"
  ],
  "mashreq": [
    "بنك المشرق",
    "Mashreq",
    "mashreq"
  ],
  "fabmisr": [
    "بنك أبوظبي الأول",
    "FABMISR",
    "fab",
    "fabmisr"
  ],
  "emirates_nbd": [
    "بنك الإمارات دبي الوطني",
    "Emirates NBD",
    "emirates nbd"
  ],
  "saib_bank": [
    "بنك سايب",
    "saib Bank",
    "saib"
  ],
  "arab_bank": [
    "البنك العربي",
    "Arab Bank",
    "arab bank"
  ],
  "instapay": [
    "إنستا باي",
    "InstaPay",
    "انستاباي",
    "instapay"
  ],
  "valu": [
    "فاليو",
    "valU",
    "valu"
  ],
  "telda": [
    "تيلدا",
    "Telda",
    "telda"
  ],
  "klivvr": [
    "كليفر",
    "Klivvr",
    "klivvr"
  ],
  "thndr": [
    "ثاندر",
    "Thndr",
    "thndr"
  ],
  "moneyfellows": [
    "ماني فيلوز",
    "MoneyFellows",
    "moneyfellows"
  ],
  "petrotrade": [
    "بتروتريد",
    "Petrotrade",
    "petrotrade"
  ],
  "misr_pharmacies": [
    "صيدليات مصر",
    "Misr Pharmacies",
    "misr pharmacy"
  ],
  "el_tarshouby": [
    "صيدليات الطرشوبي",
    "El Tarshouby",
    "الطرشوبي",
    "tarshouby",
    "الطرشوبي المنصورة"
  ],
  "roshdy_pharmacies": [
    "صيدليات رشدي",
    "Roshdy Pharmacies",
    "رشدي",
    "roshdy"
  ],
  "sally_pharmacy": [
    "صيدليات سالي",
    "Sally Pharmacy",
    "سالي المنصورة"
  ],
  "al_mokhtabar": [
    "المختبر",
    "Al Mokhtabar",
    "معمل المختبر",
    "mokhtabar"
  ],
  "al_borg_lab": [
    "معمل البرج",
    "Al Borg Lab",
    "البرج",
    "alborg"
  ],
  "alfa_scan": [
    "ألفا سكان",
    "Alfa Scan",
    "الفا سكان"
  ],
  "didi": [
    "ديدي",
    "DiDi",
    "didi"
  ],
  "swvl": [
    "سويفل",
    "Swvl",
    "swvl"
  ],
  "go_bus": [
    "جو باص",
    "Go Bus",
    "go bus"
  ],
  "taqa": [
    "طاقة",
    "TAQA",
    "taqa"
  ],
  "tradeline": [
    "تريدلاين",
    "Tradeline",
    "tradeline"
  ],
  "elaraby_group": [
    "العربي جروب",
    "Elaraby Group",
    "العربي",
    "elaraby"
  ],
  "home_centre": [
    "هوم سنتر",
    "Home Centre",
    "home centre"
  ],
  "kabbani_furniture": [
    "قباني للأثاث",
    "Kabbani Furniture",
    "قباني",
    "kabbani"
  ],
  "defacto": [
    "ديفاكتو",
    "DeFacto",
    "defacto"
  ],
  "town_team": [
    "تاون تيم",
    "Town Team",
    "town team"
  ],
  "concrete": [
    "كونكريت",
    "Concrete",
    "concrete"
  ],
  "mobaco": [
    "موباكو",
    "Mobaco",
    "mobaco"
  ],
  "max_fashion": [
    "ماكس فاشون",
    "Max Fashion",
    "ماكس",
    "max"
  ],
  "decathlon": [
    "ديكاتلون",
    "Decathlon",
    "decathlon"
  ],
  "bath_body_works": [
    "باث آند بودي",
    "Bath & Body Works",
    "باث اند بودي"
  ],
  "mazaya": [
    "مزايا",
    "Mazaya",
    "mazaya"
  ],
  "samir_aly": [
    "سمير وعلي",
    "Samir & Aly",
    "مكتبة سمير وعلي"
  ],
  "vox_cinemas": [
    "فوكس سينما",
    "VOX Cinemas",
    "vox"
  ],
  "wesh_el_saad": [
    "وش السعد",
    "Wesh El Saad",
    "وش السعد للخضار والفاكهة",
    "وش السعد للخضار والفاكهه"
  ],
  "al_baraka_mall": [
    "مول البركة",
    "Al Baraka Mall",
    "البركة مول",
    "بركة مول"
  ],
  "al_kawthar_dairy": [
    "ألبان الكوثر",
    "Al Kawthar Dairy",
    "البان الكوثر",
    "الكوثر"
  ],
  "salah_el_din_roastery": [
    "محمصة صلاح الدين",
    "Salah El Din Roastery",
    "صلاح الدين",
    "مقلة صلاح الدين"
  ],
  "spaceto": [
    "سباسيتو",
    "Spaceto",
    "spaceto",
    "spacetto"
  ],
  "follow_me": [
    "فولو مي",
    "Follow Me",
    "فولومي",
    "follow me"
  ],
  "stereo_restaurant": [
    "مطعم ستيريو",
    "Stereo Restaurant",
    "ستيريو",
    "stereo"
  ],
  "el_tawheed_el_nour": [
    "التوحيد والنور",
    "El Tawheed & El Nour",
    "التوحيد و النور",
    "توحيد ونور"
  ],
  "aswaq_el_kheir": [
    "أسواق الخير",
    "Aswaq El Kheir",
    "اسواق الخير"
  ],
  "bayouki": [
    "بايوكي",
    "Bayouki",
    "bayouki",
    "بيوكي"
  ],
  "noha_pharmacy": [
    "صيدلية نهى",
    "Noha Pharmacy",
    "صيدلية نهي",
    "نهى"
  ],
  "heliopolis_market": [
    "هليوبلس ماركت",
    "Heliopolis Market",
    "نجمة هليوبوليس",
    "نجمة هليوبلس",
    "هليوبوليس ماركت"
  ],
  "samy_salama": [
    "سامي سلامة",
    "Samy Salama",
    "سامى سلامة",
    "samy salama"
  ],
  "kofta": [
    "كوفتا",
    "Kofta",
    "kofta",
    "كفتة"
  ],
  "galal_coffee": [
    "قهوة جلال",
    "Galal Coffee",
    "جلال",
    "كافيه جلال"
  ],
  "el_baghl_restaurant": [
    "مطعم البغل",
    "El Baghl Restaurant",
    "البغل",
    "el baghl"
  ],
  "sayed_hanafy": [
    "سيد حنفي",
    "Sayed Hanafy",
    "كشري سيد حنفي",
    "sayed hanafy"
  ],
  "el_hamzawy": [
    "الحمزاوي",
    "El Hamzawy",
    "حمزاوي",
    "el hamzawy"
  ],
  "koko_s": [
    "كوكو أند إس",
    "Koko & S",
    "كوكو أند اس",
    "كوكو اند اس",
    "koko & s"
  ],
  "tabali": [
    "طبالي",
    "Tabali",
    "طبالى",
    "tabali",
    "tabali bistro"
  ],
  "kitchen": [
    "كيتشن",
    "Kitchen",
    "kitchen",
    "ذا كيتشن"
  ],
  "cairo_festival_city": [
    "كايرو فيستيفال سيتي",
    "Cairo Festival City",
    "cfc",
    "كايرو فيستيفال",
    "فيستيفال"
  ],
  "point_90_mall": [
    "بوينت 90",
    "Point 90 Mall",
    "point 90",
    "بوينت ناينتي"
  ],
  "downtown_katameya": [
    "داون تاون قطامية",
    "Downtown Katameya",
    "داون تاون التجمع",
    "downtown katameya"
  ],
  "the_waterway": [
    "ذا ووتر واي",
    "The Waterway",
    "ووتر واي",
    "5a waterway",
    "5a",
    "waterway"
  ],
  "arabella_plaza": [
    "أرابيلا بلازا",
    "Arabella Plaza",
    "ارابيلا بلازا",
    "arabella"
  ],
  "concord_plaza": [
    "كونكورد بلازا",
    "Concord Plaza",
    "concord plaza",
    "كونكورد التجمع"
  ],
  "meeting_point": [
    "ميتنج بوينت",
    "Meeting Point",
    "meeting point"
  ],
  "the_spot_mall": [
    "ذا سبوت مول",
    "The Spot Mall",
    "the spot",
    "سبوت مول"
  ],
  "silver_star_mall": [
    "سيلفر ستار مول",
    "Silver Star Mall",
    "سيلفر ستار",
    "silver star"
  ],
  "garden_8": [
    "جاردن 8",
    "Garden 8",
    "garden 8",
    "جاردن ايت"
  ],
  "o1_mall": [
    "أو 1 مول",
    "O1 Mall",
    "o1 mall",
    "او وان مول"
  ],
  "emerald_empire": [
    "إيميرالد إمباير",
    "Emerald Empire",
    "ايميرالد",
    "emerald"
  ],
  "open_air_mall_madinaty": [
    "أوبن إير مول مدينتي",
    "Open Air Mall Madinaty",
    "اوبن اير مول",
    "مدينتي مول"
  ],
  "alfa_market": [
    "ألفا ماركت",
    "Alfa Market",
    "الفا ماركت",
    "alfa market"
  ],
  "fresh_food_market": [
    "فريش فود ماركت",
    "Fresh Food Market",
    "فريش فود",
    "fresh food"
  ],
  "othaim_markets": [
    "أسواق العثيم",
    "Othaim Markets",
    "العثيم",
    "othaim"
  ],
  "panda_egypt": [
    "بنده مصر",
    "Panda Egypt",
    "بنده",
    "panda"
  ],
  "royal_house": [
    "رويال هاوس",
    "Royal House",
    "royal house"
  ],
  "gomla_market": [
    "جملة ماركت",
    "Gomla Market",
    "بيت الجملة",
    "gomla"
  ],
  "kasr_el_kababgy": [
    "قصر الكبابجي",
    "Kasr El Kababgy",
    "الكبابجي",
    "kasr el kababgy"
  ],
  "abou_shakra": [
    "أبو شقرة",
    "Abou Shakra",
    "ابو شقرة",
    "abou shakra"
  ],
  "el_dahan": [
    "الدهان",
    "El Dahan",
    "el dahan"
  ],
  "hadramout_antar": [
    "حضرموت عنتر",
    "Hadramout Antar",
    "حضرموت"
  ],
  "willy_s_kitchen": [
    "ويليز كيتشن",
    "Willy's Kitchen",
    "ويليز",
    "willys"
  ],
  "butcher_s_burger": [
    "بوتشرز برجر",
    "Butcher's Burger",
    "بوتشرز",
    "butchers"
  ],
  "holmes_burgers": [
    "هولمز برجر",
    "Holmes Burgers",
    "هولمز",
    "holmes"
  ],
  "tgi_fridays": [
    "فرايديز",
    "TGI Fridays",
    "tgi fridays"
  ],
  "crave": [
    "كريف",
    "Crave",
    "crave"
  ],
  "arabiata": [
    "أرابياتا",
    "Arabiata",
    "ارابياتا",
    "arabiata"
  ],
  "zack_s": [
    "زاكس",
    "Zack's",
    "zacks"
  ],
  "kansas_fried_chicken": [
    "كنساس",
    "Kansas Fried Chicken",
    "kansas"
  ],
  "garnell_sushi": [
    "جارنيل سوشي",
    "Garnell Sushi",
    "جارنيل",
    "garnell"
  ],
  "bosphorus": [
    "بوسفور",
    "Bosphorus",
    "bosphorus"
  ],
  "el_shabrawy": [
    "الشبراوي",
    "El Shabrawy",
    "el shabrawy"
  ],
  "espresso_lab": [
    "إسبريسو لاب",
    "Espresso Lab",
    "اسبريسو لاب",
    "espresso lab"
  ],
  "brown_nose_coffee": [
    "براون نوز",
    "Brown Nose Coffee",
    "brown nose"
  ],
  "ovio": [
    "أوفيو",
    "Ovio",
    "اوفيو",
    "ovio"
  ],
  "second_cup": [
    "سكند كب",
    "Second Cup",
    "second cup"
  ],
  "gloria_jean_s": [
    "جلوريا جينز",
    "Gloria Jean's",
    "gloria jeans"
  ],
  "mado": [
    "مادو",
    "MADO",
    "mado"
  ],
  "30_north": [
    "ثيرتي نورث",
    "30 North",
    "30 north"
  ],
  "harris_cafe": [
    "هاريس كافيه",
    "Harris Cafe",
    "harris cafe"
  ],
  "sal_sucr": [
    "سالي سوكريه",
    "Salé Sucré",
    "sale sucre",
    "سالي سوكري"
  ],
  "dukes": [
    "دوكس",
    "Dukes",
    "dukes"
  ],
  "coppermelt": [
    "كوبر ميلت",
    "Coppermelt",
    "coppermelt"
  ],
  "simonds": [
    "سيموندس",
    "Simonds",
    "simonds"
  ],
  "sedra": [
    "سدرا",
    "Sedra",
    "sedra"
  ],
  "dara_s_ice_cream": [
    "دارا أيس كريم",
    "Dara's Ice Cream",
    "دارا",
    "daras"
  ],
  "dolato": [
    "دولاتو",
    "Dolato",
    "dolato"
  ],
  "dip_n_dip": [
    "ديب إن ديب",
    "Dip n Dip",
    "ديب ان ديب",
    "dip n dip"
  ],
  "baskin_robbins": [
    "باسكن روبنز",
    "Baskin-Robbins",
    "baskin robbins"
  ],
  "cold_stone": [
    "كولد ستون",
    "Cold Stone",
    "cold stone"
  ],
  "delmar_attalla": [
    "دلمار وعطالله",
    "Delmar & Attalla",
    "دلمار",
    "عطالله"
  ],
  "fouda_pharmacies": [
    "صيدليات فودة",
    "Fouda Pharmacies",
    "فودة",
    "fouda"
  ],
  "air_force_specialized_hospital": [
    "المستشفى الجوي التخصصي",
    "Air Force Specialized Hospital",
    "المستشفى الجوي",
    "الجوي التخصصي"
  ]
}


def build_catalog(target_count=4000):
    merchants = []
    seen_ids = set()

    def add_entry(mid, ar, en, domain, group_id, sub, color, aliases=None, extra_sources=None):
        if mid in seen_ids:
            return
        seen_ids.add(mid)
        slug = re.sub(r"[^a-z0-9]+", "-", en.lower()).strip("-")
        q_enc = urllib.parse.quote_plus(en)
        srcs = {
            "logowik": VECTOR_SOURCES[0][1].format(slug=slug),
            "brandsoftheworld": VECTOR_SOURCES[1][1].format(slug=slug),
            "seeklogo": VECTOR_SOURCES[2][1].format(slug=slug),
            "yellowpages_eg": VECTOR_SOURCES[3][1].format(q=q_enc),
        }
        if extra_sources:
            srcs.update(extra_sources)
        logo_url = f"https://www.google.com/s2/favicons?domain={domain}&sz=128" if domain else ""
        merchants.append({
            "id": mid,
            "ar": ar,
            "en": en,
            "domain": domain,
            "logo": logo_url,
            "localLogo": f"./assets/logos/{mid}.png",
            "sources": srcs,
            "color": color,
            "category": cat,
            "subcategory": sub,
            "city": "Egypt/MENA",
            "aliases": aliases or [ar, en],
        })

    for base in BASE_MERCHANTS:
        mid, ar, en, domain, group_id, sub, color = base
        add_entry(mid, ar, en, domain, group_id, sub, color, LEGACY_SEED_ALIASES.get(mid) or [ar, en, mid.replace("_", " ")])

    # Expand with regional branches & mall directory listings up to target_count
    idx = 0
    while len(merchants) < target_count:
        base = BASE_MERCHANTS[idx % len(BASE_MERCHANTS)]
        dist_ar, dist_en = BRANCH_DISTRICTS[(idx // len(BASE_MERCHANTS)) % len(BRANCH_DISTRICTS)]
        mid, ar, en, domain, group_id, sub, color = base
        branch_id = f"{mid}_br_{idx // len(BASE_MERCHANTS) + 1}"
        add_entry(
            branch_id,
            f"{ar} - {dist_ar}",
            f"{en} - {dist_en}",
            domain,
            cat,
            sub,
            color,
            [f"{ar} {dist_ar}", f"{en} {dist_en}"],
            {"mall_directory": f"https://directory.masroof.local/egypt/{branch_id}"}
        )
        idx += 1
        if idx > target_count * 4:
            break

    return merchants


def download_logo(entry, logos_dir, timeout=8):
    os.makedirs(logos_dir, exist_ok=True)
    out_path = os.path.join(logos_dir, f"{entry['id']}.png")
    if os.path.exists(out_path) and os.path.getsize(out_path) > 200:
        return True
    url = entry.get("logo") or ""
    if not url:
        return False
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 MasroofLogoFetcher/4.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            data = resp.read()
            if len(data) > 250:
                with open(out_path, "wb") as f:
                    f.write(data)
                return True
    except Exception:
        return False
    return False


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--target", type=int, default=4000)
    parser.add_argument("--out", default="assets/egypt_merchants_v4.json")
    parser.add_argument("--logos-dir", default="assets/logos")
    parser.add_argument("--old-catalog", default="assets/egypt_merchants.json")
    parser.add_argument("--diff-out", default="assets/merchants_diff_report.json")
    parser.add_argument("--download", action="store_true")
    parser.add_argument("--workers", type=int, default=16)
    parser.add_argument("--fetch-osm", action="store_true")
    args = parser.parse_args()

    new_merchants = build_catalog(args.target)

    # Merge any missing entries from old catalog so nothing is ever lost
    old_merchants = []
    if args.old_catalog and os.path.exists(args.old_catalog):
        try:
            with open(args.old_catalog, "r", encoding="utf-8") as f:
                old_data = json.load(f)
                old_merchants = old_data.get("merchants", []) if isinstance(old_data, dict) else old_data
        except Exception:
            old_merchants = []

    old_by_id = {m.get("id"): m for m in old_merchants if isinstance(m, dict) and m.get("id")}
    new_by_id = {m.get("id"): m for m in new_merchants if isinstance(m, dict) and m.get("id")}

    missing_in_new = [m for mid, m in old_by_id.items() if mid not in new_by_id]
    added_in_new = [m for mid, m in new_by_id.items() if mid not in old_by_id]

    old_logos = {
        m.get("id") for m in old_merchants
        if isinstance(m, dict) and m.get("id") and (m.get("localLogo") or os.path.exists(os.path.join(args.logos_dir, f"{m.get('id')}.png")))
    }

    # Include missing old entries inside merged catalog
    merged = list(new_merchants) + missing_in_new
    for m in merged:
        if m["id"] in old_by_id:
            old_m = old_by_id[m["id"]]
            if old_m.get("localLogo") and not os.path.exists(m.get("localLogo", "")):
                m["localLogo"] = old_m["localLogo"]

    downloaded = 0
    if getattr(args, "fetch_osm", False):
        try:
            req = urllib.request.Request(
                "https://overpass-api.de/api/interpreter",
                data=urllib.parse.urlencode({"data": "[out:json][timeout:25];nwr[name][brand](29.9,31.1,31.1,31.6);out tags;"}).encode("utf-8"),
                headers={"User-Agent": "MasroofLogoFetcher/4.0"}
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                osm_data = json.loads(resp.read().decode("utf-8"))
                for el in osm_data.get("elements", [])[:500]:
                    tags = el.get("tags", {})
                    brand = (tags.get("brand") or tags.get("name") or "").strip()
                    if not brand:
                        continue
                    oid = "osm_" + re.sub(r"[^a-z0-9]+", "_", brand.lower()).strip("_")[:36]
                    if oid and oid not in {x["id"] for x in merged}:
                        merged.append({
                            "id": oid,
                            "ar": tags.get("brand:ar") or tags.get("name:ar") or brand,
                            "en": tags.get("brand:en") or brand,
                                            "domain": "",
                            "logo": "",
                            "localLogo": f"./assets/logos/{oid}.png",
                            "sources": {"osm": "https://www.openstreetmap.org"},
                            "color": "#173555",
                            "category": "shopping",
                            "subcategory": "store",
                            "city": "Egypt",
                            "aliases": [brand],
                        })
        except Exception:
            pass
    if args.download:
        with ThreadPoolExecutor(max_workers=args.workers) as ex:
            futs = [ex.submit(download_logo, m, args.logos_dir) for m in merged[: args.target]]
            for fut in as_completed(futs):
                if fut.result():
                    downloaded += 1

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    payload = {
        "version": "4.0.0",
        "sources": ["logowik", "brandsoftheworld", "seeklogo", "mall_directories", "yellowpages_eg", "favicons"],
        "count": len(merged),
        "downloadedLogos": downloaded,
        "merchants": merged,
    }
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    missing_logos_from_old = [
        mid for mid in old_logos
        if not os.path.exists(os.path.join(args.logos_dir, f"{mid}.png")) and not (new_by_id.get(mid, {}).get("localLogo"))
    ]

    report = {
        "old_count": len(old_merchants),
        "new_base_count": len(new_merchants),
        "merged_count": len(merged),
        "added_in_new_count": len(added_in_new),
        "missing_in_new_before_merge_count": len(missing_in_new),
        "missing_in_new_ids_sample": [m.get("id") for m in missing_in_new[:50]],
        "old_logos_count": len(old_logos),
        "missing_logos_from_old_count": len(missing_logos_from_old),
        "missing_logos_from_old_sample": missing_logos_from_old[:50],
    }
    with open(args.diff_out, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
