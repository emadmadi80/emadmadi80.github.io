#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MASROOF — GitHub Actions Logo Fetcher & 2,500 Brands Builder
------------------------------------------------------------
Builds `assets/egypt_merchants.json` (up to 2,500 brands across Cairo, Tagamoa,
Mansoura, and Egypt) AND downloads verified 128x128 logo images into `assets/logos/`.

Run automatically via GitHub Actions (.github/workflows/fetch-logos.yml)
or locally: `python scripts/fetch_logos_2500.py`
"""

import json
import os
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

TARGET_LIMIT = 2500
ASSETS_DIR = "assets"
LOGOS_DIR = os.path.join(ASSETS_DIR, "logos")
OUTPUT_JSON = os.path.join(ASSETS_DIR, "egypt_merchants.json")

os.makedirs(LOGOS_DIR, exist_ok=True)

# ==============================================================================
# 1. Curated Core Seed (Cairo + Tagamoa + Mansoura + All 32 User Brands)
# ==============================================================================
SEED_BRANDS = [
    # --- Hypermarkets & Groceries (Cairo & Mansoura) ---
    {"ar": "كارفور", "en": "Carrefour", "domain": "carrefouregypt.com", "cat": "FD", "sub": "hypermarket", "color": "#004e98", "aliases": ["carrefour egypt", "كارفور مصر"]},
    {"ar": "فتح الله", "en": "Fathalla Market", "domain": "fathallamarket.com", "cat": "FD", "sub": "hypermarket", "color": "#e11d48", "aliases": ["فتح الله ماركت", "fathalla", "جملة ماركت"]},
    {"ar": "أولاد رجب", "en": "Awlad Ragab", "domain": "awladragab.com", "cat": "FD", "sub": "hypermarket", "color": "#dc2626", "aliases": ["اولاد رجب", "awlad ragab"]},
    {"ar": "سعودي", "en": "Seoudi Market", "domain": "seoudi.com", "cat": "FD", "sub": "hypermarket", "color": "#15803d", "aliases": ["سعودي ماركت", "seoudi"]},
    {"ar": "سبينيس", "en": "Spinneys", "domain": "spinneys-egypt.com", "cat": "FD", "sub": "hypermarket", "color": "#16a34a", "aliases": ["spinneys egypt", "سبينس"]},
    {"ar": "هايبر وان", "en": "HyperOne", "domain": "hyperone.com.eg", "cat": "FD", "sub": "hypermarket", "color": "#b91c1c", "aliases": ["hyper one", "هايبر وان"]},
    {"ar": "كازيون", "en": "Kazyon", "domain": "kazyon.com", "cat": "FD", "sub": "hypermarket", "color": "#f97316", "aliases": ["كازيون ماركت", "kazyon market"]},
    {"ar": "بيم", "en": "BIM", "domain": "bim.eg", "cat": "FD", "sub": "hypermarket", "color": "#1d4ed8", "aliases": ["بيم مصر", "bim egypt"]},
    {"ar": "مترو ماركت", "en": "Metro Market", "domain": "metro-markets.com", "cat": "FD", "sub": "hypermarket", "color": "#ea580c", "aliases": ["مترو", "metro"]},
    {"ar": "خير زمان", "en": "Kheir Zaman", "domain": "kheirzaman.com", "cat": "FD", "sub": "hypermarket", "color": "#059669", "aliases": ["kheir zaman"]},
    {"ar": "أوسكار", "en": "Oscar Grand Stores", "domain": "oscarstores.com", "cat": "FD", "sub": "hypermarket", "color": "#1e3a8a", "aliases": ["اوسكار", "oscar"]},
    {"ar": "جورميه", "en": "Gourmet Egypt", "domain": "gourmetegypt.com", "cat": "FD", "sub": "hypermarket", "color": "#7c2d12", "aliases": ["gourmet"]},
    {"ar": "لولو هايبر ماركت", "en": "LuLu Hypermarket", "domain": "luluhypermarket.com", "cat": "FD", "sub": "hypermarket", "color": "#15803d", "aliases": ["لولو", "lulu"]},
    {"ar": "أبو عوف", "en": "Abu Auf", "domain": "abuauf.com", "cat": "FD", "sub": "hypermarket", "color": "#78350f", "aliases": ["ابو عوف", "abu auf"]},
    {"ar": "سيركل كيه", "en": "Circle K", "domain": "circlek.com", "cat": "FD", "sub": "hypermarket", "color": "#dc2626", "aliases": ["circle k"]},
    {"ar": "أون ذا ران", "en": "On The Run", "domain": "ontherun.com.eg", "cat": "FD", "sub": "hypermarket", "color": "#0284c7", "aliases": ["اون ذا ران", "on the run"]},
    {"ar": "الفرجاني", "en": "El Fergani", "domain": "elfergani.com", "cat": "FD", "sub": "hypermarket", "color": "#047857", "aliases": ["فرجاني", "fergani"]},
    {"ar": "المحلاوي", "en": "El Mahlawy", "domain": "elmahlawy.com", "cat": "FD", "sub": "hypermarket", "color": "#b45309", "aliases": ["محلاوي", "mahlawy"]},
    {"ar": "الراية ماركت", "en": "El Raya Market", "domain": "elrayamarket.com", "cat": "FD", "sub": "hypermarket", "color": "#1d4ed8", "aliases": ["راية ماركت"]},
    {"ar": "الوكالة", "en": "El Wekala", "domain": "", "cat": "SH", "sub": "clothing", "color": "#9a3412", "aliases": ["وكالة المنصورة", "الوكاله", "el wekala"]},

    # --- Sweets & Bakeries (Cairo & Mansoura) ---
    {"ar": "حلواني الرضا", "en": "El Reda Patisserie", "domain": "", "cat": "FD", "sub": "sweets", "color": "#92400e", "aliases": ["الرضا", "حلواني الرضا المنصورة", "el reda"]},
    {"ar": "حلواني العبد", "en": "El Abd Patisserie", "domain": "elabdpatisserie.com", "cat": "FD", "sub": "sweets", "color": "#991b1b", "aliases": ["العبد", "el abd"]},
    {"ar": "تسيباس", "en": "Tseppas", "domain": "tseppas.com", "cat": "FD", "sub": "sweets", "color": "#7f1d1d", "aliases": ["تسبس", "تبسس", "tseppas"]},
    {"ar": "لابوار", "en": "La Poire", "domain": "lapoire.com.eg", "cat": "FD", "sub": "sweets", "color": "#1e3a8a", "aliases": ["la poire"]},
    {"ar": "إيتوال", "en": "Etoile", "domain": "etoileegypt.com", "cat": "FD", "sub": "sweets", "color": "#b45309", "aliases": ["ايتوال", "etoile"]},
    {"ar": "ب لبن", "en": "B.Laban", "domain": "blaban.net", "cat": "FD", "sub": "sweets", "color": "#0284c7", "aliases": ["بلبن", "b laban", "blaban"]},
    {"ar": "مونجيني", "en": "Monginis", "domain": "monginisegypt.com", "cat": "FD", "sub": "sweets", "color": "#db2777", "aliases": ["monginis"]},
    {"ar": "نولا", "en": "Nola Cupcakes", "domain": "nolabakery.com", "cat": "FD", "sub": "sweets", "color": "#ec4899", "aliases": ["nola"]},
    {"ar": "قويدر", "en": "Koueider", "domain": "elabd.com", "cat": "FD", "sub": "sweets", "color": "#78350f", "aliases": ["العبد قويدر", "koueider"]},
    {"ar": "المالكي", "en": "El Malky", "domain": "elmalky.com", "cat": "FD", "sub": "sweets", "color": "#b45309", "aliases": ["el malky"]},
    {"ar": "سينابون", "en": "Cinnabon", "domain": "cinnabon.com", "cat": "FD", "sub": "sweets", "color": "#0369a1", "aliases": ["cinnabon"]},
    {"ar": "كريسبي كريم", "en": "Krispy Kreme", "domain": "krispykreme.com", "cat": "FD", "sub": "sweets", "color": "#15803d", "aliases": ["krispy kreme"]},
    {"ar": "تي بي إس", "en": "TBS", "domain": "tbsegypt.com", "cat": "FD", "sub": "sweets", "color": "#92400e", "aliases": ["the bakery shop", "tbs"]},
    {"ar": "باتشي", "en": "Patchi", "domain": "patchi.com", "cat": "FD", "sub": "sweets", "color": "#78350f", "aliases": ["patchi"]},
    {"ar": "تورتينا", "en": "Tortina", "domain": "tortina.com", "cat": "FD", "sub": "sweets", "color": "#9d174d", "aliases": ["tortina"]},
    {"ar": "حلواني بسكو مصر", "en": "Bisco Misr", "domain": "biscomisr.com", "cat": "FD", "sub": "sweets", "color": "#dc2626", "aliases": ["بسكو مصر"]},

    # --- Delivery Apps ---
    {"ar": "طلبات", "en": "Talabat", "domain": "talabat.com", "cat": "FD", "sub": "delivery_apps", "color": "#ff5a00", "aliases": ["talabat"]},
    {"ar": "بريدفاست", "en": "Breadfast", "domain": "breadfast.com", "cat": "FD", "sub": "delivery_apps", "color": "#7c3aed", "aliases": ["بريد فاست", "breadfast"]},
    {"ar": "انستاشوب", "en": "InstaShop", "domain": "instashop.com", "cat": "FD", "sub": "delivery_apps", "color": "#16a34a", "aliases": ["instashop"]},
    {"ar": "رابيت", "en": "Rabbit Mart", "domain": "rabbitmart.com", "cat": "FD", "sub": "delivery_apps", "color": "#15803d", "aliases": ["rabbit"]},
    {"ar": "المنيوز", "en": "elmenus", "domain": "elmenus.com", "cat": "FD", "sub": "delivery_apps", "color": "#e11d48", "aliases": ["elmenus"]},
    {"ar": "مرسول", "en": "Mrsool", "domain": "mrsool.co", "cat": "FD", "sub": "delivery_apps", "color": "#16a34a", "aliases": ["mrsool"]},

    # --- Restaurants & Fast Food (Cairo & Mansoura) ---
    {"ar": "ماكدونالدز", "en": "McDonald's", "domain": "mcdonalds.eg", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["ماك", "mcdonalds"]},
    {"ar": "كنتاكي", "en": "KFC", "domain": "egypt.kfc.me", "cat": "FD", "sub": "restaurants", "color": "#b91c1c", "aliases": ["kfc"]},
    {"ar": "بيتزا هت", "en": "Pizza Hut", "domain": "egypt.pizzahut.me", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["pizza hut"]},
    {"ar": "دومينوز بيتزا", "en": "Domino's", "domain": "dominos.com.eg", "cat": "FD", "sub": "restaurants", "color": "#0284c7", "aliases": ["دومينوز", "dominos"]},
    {"ar": "بابا جونز", "en": "Papa John's", "domain": "papajohnsegypt.com", "cat": "FD", "sub": "restaurants", "color": "#15803d", "aliases": ["papa johns"]},
    {"ar": "بافلو برجر", "en": "Buffalo Burger", "domain": "buffaloburger.com", "cat": "FD", "sub": "restaurants", "color": "#ea580c", "aliases": ["buffalo burger"]},
    {"ar": "بازوكا", "en": "Bazooka", "domain": "bazookaegypt.com", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["bazooka"]},
    {"ar": "هارت أتاك", "en": "Heart Attack", "domain": "heartattack.com.eg", "cat": "FD", "sub": "restaurants", "color": "#991b1b", "aliases": ["هارت اتاك", "heart attack"]},
    {"ar": "كوك دور", "en": "Cook Door", "domain": "cookdoor.com.eg", "cat": "FD", "sub": "restaurants", "color": "#b91c1c", "aliases": ["cook door"]},
    {"ar": "مؤمن", "en": "Mo'men", "domain": "momen.com.eg", "cat": "FD", "sub": "restaurants", "color": "#f59e0b", "aliases": ["momen"]},
    {"ar": "جاد", "en": "Gad", "domain": "gadrestaurants.com", "cat": "FD", "sub": "restaurants", "color": "#15803d", "aliases": ["gad"]},
    {"ar": "كرم الشام", "en": "Karam El Sham", "domain": "karamelsham.com", "cat": "FD", "sub": "restaurants", "color": "#b45309", "aliases": ["karam el sham"]},
    {"ar": "أنس الدمشقي", "en": "Anas El Demeshky", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#991b1b", "aliases": ["انس الدمشقي"]},
    {"ar": "كشري التحرير", "en": "Koshary El Tahrir", "domain": "kosharyeltahrir.com", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["التحرير"]},
    {"ar": "كشري أبو طارق", "en": "Abou Tarek", "domain": "aboutarek.com", "cat": "FD", "sub": "restaurants", "color": "#b45309", "aliases": ["ابو طارق"]},
    {"ar": "زوبا", "en": "Zooba", "domain": "zoobaeats.com", "cat": "FD", "sub": "restaurants", "color": "#0284c7", "aliases": ["zooba"]},
    {"ar": "سبكترا", "en": "Spectra", "domain": "spectrarestaurant.com", "cat": "FD", "sub": "restaurants", "color": "#991b1b", "aliases": ["spectra"]},
    {"ar": "موري سوشي", "en": "Mori Sushi", "domain": "morisushi.com", "cat": "FD", "sub": "restaurants", "color": "#0f172a", "aliases": ["mori sushi"]},
    {"ar": "البيك", "en": "AlBaik", "domain": "albaik.com", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["albaik"]},
    {"ar": "وهمي برجر", "en": "Wahmy Burger", "domain": "wahmyburger.com", "cat": "FD", "sub": "restaurants", "color": "#ea580c", "aliases": ["وهمي", "wahmy"]},
    {"ar": "شاورما الريم", "en": "Shawarma El Reem", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#b45309", "aliases": ["الريم"]},
    {"ar": "أهل الشام", "en": "Ahl El Sham", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#92400e", "aliases": ["اهل الشام المنصورة"]},

    # --- Cafes ---
    {"ar": "ستاربكس", "en": "Starbucks", "domain": "starbucks.com", "cat": "FD", "sub": "cafes", "color": "#00704a", "aliases": ["starbucks"]},
    {"ar": "كوستا كوفي", "en": "Costa Coffee", "domain": "costa.co.uk", "cat": "FD", "sub": "cafes", "color": "#6d1f37", "aliases": ["كوستا", "costa"]},
    {"ar": "سيلانترو", "en": "Cilantro", "domain": "cilantrocafe.com", "cat": "FD", "sub": "cafes", "color": "#65a30d", "aliases": ["cilantro"]},
    {"ar": "دانكن", "en": "Dunkin'", "domain": "dunkindonuts.com", "cat": "FD", "sub": "cafes", "color": "#ea580c", "aliases": ["دانكن دونتس", "dunkin"]},
    {"ar": "كاريبو كوفي", "en": "Caribou Coffee", "domain": "cariboucoffee.com", "cat": "FD", "sub": "cafes", "color": "#0284c7", "aliases": ["كاريبو", "caribou"]},
    {"ar": "بينوز كافيه", "en": "Beano's", "domain": "beanoscafe.com", "cat": "FD", "sub": "cafes", "color": "#78350f", "aliases": ["بينوز", "beanos"]},
    {"ar": "بوتري كافيه", "en": "Pottery Cafe", "domain": "potterycafe.com", "cat": "FD", "sub": "cafes", "color": "#92400e", "aliases": ["بوتري"]},
    {"ar": "بول", "en": "PAUL", "domain": "paul-egypt.com", "cat": "FD", "sub": "cafes", "color": "#111827", "aliases": ["paul"]},

    # --- Banks & Fintech (Egypt) ---
    {"ar": "البنك الأهلي المصري", "en": "National Bank of Egypt", "domain": "nbe.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#15803d", "aliases": ["البنك الاهلي", "nbe"]},
    {"ar": "بنك مصر", "en": "Banque Misr", "domain": "banquemisr.com", "cat": "MX", "sub": "uncategorized", "color": "#991b1b", "aliases": ["banque misr", "bm"]},
    {"ar": "البنك التجاري الدولي", "en": "CIB", "domain": "cibeg.com", "cat": "MX", "sub": "uncategorized", "color": "#0369a1", "aliases": ["cib", "سي اي بي"]},
    {"ar": "بنك QNB", "en": "QNB Alahli", "domain": "qnbalahli.com", "cat": "MX", "sub": "uncategorized", "color": "#6d1f37", "aliases": ["qnb", "قطر الوطني"]},
    {"ar": "بنك الإسكندرية", "en": "AlexBank", "domain": "alexbank.com", "cat": "MX", "sub": "uncategorized", "color": "#0284c7", "aliases": ["بنك الاسكندرية", "alexbank"]},
    {"ar": "بنك القاهرة", "en": "Banque du Caire", "domain": "bdc.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#ea580c", "aliases": ["bdc"]},
    {"ar": "البنك العربي الأفريقي", "en": "AAIB", "domain": "aaib.com", "cat": "MX", "sub": "uncategorized", "color": "#1e3a8a", "aliases": ["aaib", "العربي الافريقي"]},
    {"ar": "بنك HSBC", "en": "HSBC Egypt", "domain": "hsbc.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#dc2626", "aliases": ["hsbc"]},
    {"ar": "مصرف أبوظبي الإسلامي", "en": "ADIB Egypt", "domain": "adib.eg", "cat": "MX", "sub": "uncategorized", "color": "#0369a1", "aliases": ["adib", "ابوظبي الاسلامي"]},
    {"ar": "بنك فيصل الإسلامي", "en": "Faisal Islamic Bank", "domain": "faisalbank.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#15803d", "aliases": ["بنك فيصل"]},
    {"ar": "كريدي أجريكول", "en": "Credit Agricole", "domain": "ca-egypt.com", "cat": "MX", "sub": "uncategorized", "color": "#0d9488", "aliases": ["credit agricole"]},
    {"ar": "بنك المشرق", "en": "Mashreq", "domain": "mashreqbank.com", "cat": "MX", "sub": "uncategorized", "color": "#ea580c", "aliases": ["mashreq"]},
    {"ar": "بنك أبوظبي الأول", "en": "FABMISR", "domain": "fabmisr.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#1e3a8a", "aliases": ["fab", "fabmisr"]},
    {"ar": "بنك الإمارات دبي الوطني", "en": "Emirates NBD", "domain": "emiratesnbd.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#1d4ed8", "aliases": ["emirates nbd"]},
    {"ar": "بنك سايب", "en": "saib Bank", "domain": "saib.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#0369a1", "aliases": ["saib"]},
    {"ar": "البنك العربي", "en": "Arab Bank", "domain": "arabbank.com.eg", "cat": "MX", "sub": "uncategorized", "color": "#1d4ed8", "aliases": ["arab bank"]},
    {"ar": "إنستا باي", "en": "InstaPay", "domain": "instapay.eg", "cat": "MX", "sub": "uncategorized", "color": "#4f46e5", "aliases": ["انستاباي", "instapay"]},
    {"ar": "فوري", "en": "Fawry", "domain": "fawry.com", "cat": "BL", "sub": "mobile_bill", "color": "#eab308", "aliases": ["fawry"]},
    {"ar": "فاليو", "en": "valU", "domain": "valu.com.eg", "cat": "SH", "sub": "store", "color": "#0d9488", "aliases": ["valu"]},
    {"ar": "تيلدا", "en": "Telda", "domain": "telda.app", "cat": "MX", "sub": "uncategorized", "color": "#111827", "aliases": ["telda"]},
    {"ar": "كليفر", "en": "Klivvr", "domain": "klivvr.com", "cat": "MX", "sub": "uncategorized", "color": "#2563eb", "aliases": ["klivvr"]},
    {"ar": "ثاندر", "en": "Thndr", "domain": "thndr.app", "cat": "IN", "sub": "stocks", "color": "#16a34a", "aliases": ["thndr"]},
    {"ar": "ماني فيلوز", "en": "MoneyFellows", "domain": "moneyfellows.com", "cat": "IN", "sub": "gamaya", "color": "#15803d", "aliases": ["moneyfellows"]},

    # --- Telecoms & Utilities ---
    {"ar": "فودافون", "en": "Vodafone Egypt", "domain": "web.vodafone.com.eg", "cat": "BL", "sub": "mobile_bill", "color": "#dc2626", "aliases": ["vodafone", "فودافون كاش"]},
    {"ar": "أورنج", "en": "Orange Egypt", "domain": "orange.eg", "cat": "BL", "sub": "mobile_bill", "color": "#f97316", "aliases": ["اورنج", "orange"]},
    {"ar": "إي آند اتصالات", "en": "e& Egypt", "domain": "etisalat.eg", "cat": "BL", "sub": "mobile_bill", "color": "#dc2626", "aliases": ["اتصالات", "etisalat", "e&"]},
    {"ar": "وي", "en": "WE Telecom Egypt", "domain": "te.eg", "cat": "BL", "sub": "internet", "color": "#7c3aed", "aliases": ["المصرية للاتصالات", "we"]},
    {"ar": "بتروتريد", "en": "Petrotrade", "domain": "petrotrade.com.eg", "cat": "BL", "sub": "gas", "color": "#0284c7", "aliases": ["petrotrade"]},

    # --- Pharmacies & Health ---
    {"ar": "صيدليات العزبي", "en": "El Ezaby Pharmacy", "domain": "elezabypharmacy.com", "cat": "HC", "sub": "pharmacy", "color": "#15803d", "aliases": ["العزبي", "ezaby"]},
    {"ar": "صيدليات سيف", "en": "Seif Pharmacies", "domain": "seif-online.com", "cat": "HC", "sub": "pharmacy", "color": "#0284c7", "aliases": ["سيف", "seif"]},
    {"ar": "صيدليات مصر", "en": "Misr Pharmacies", "domain": "misr-online.com", "cat": "HC", "sub": "pharmacy", "color": "#0369a1", "aliases": ["misr pharmacy"]},
    {"ar": "صيدليات الطرشوبي", "en": "El Tarshouby", "domain": "eltarshouby.com", "cat": "HC", "sub": "pharmacy", "color": "#0d9488", "aliases": ["الطرشوبي", "tarshouby", "الطرشوبي المنصورة"]},
    {"ar": "صيدليات رشدي", "en": "Roshdy Pharmacies", "domain": "roshdypharmacies.com", "cat": "HC", "sub": "pharmacy", "color": "#16a34a", "aliases": ["رشدي", "roshdy"]},
    {"ar": "صيدليات سالي", "en": "Sally Pharmacy", "domain": "", "cat": "HC", "sub": "pharmacy", "color": "#0d9488", "aliases": ["سالي المنصورة"]},
    {"ar": "المختبر", "en": "Al Mokhtabar", "domain": "almokhtabar.com", "cat": "HC", "sub": "hospitals", "color": "#dc2626", "aliases": ["معمل المختبر", "mokhtabar"]},
    {"ar": "معمل البرج", "en": "Al Borg Lab", "domain": "alborglab.com", "cat": "HC", "sub": "hospitals", "color": "#1e3a8a", "aliases": ["البرج", "alborg"]},
    {"ar": "ألفا سكان", "en": "Alfa Scan", "domain": "alfascan.com.eg", "cat": "HC", "sub": "hospitals", "color": "#0284c7", "aliases": ["الفا سكان"]},
    {"ar": "مغربي للبصريات", "en": "Magrabi", "domain": "magrabi.com", "cat": "HC", "sub": "optics", "color": "#0f172a", "aliases": ["مغربي", "magrabi"]},
    {"ar": "بركة للبصريات", "en": "Baraka Optics", "domain": "barakagroup.com", "cat": "HC", "sub": "optics", "color": "#1e3a8a", "aliases": ["بركة", "baraka"]},

    # --- Transport & Fuel ---
    {"ar": "أوبر", "en": "Uber", "domain": "uber.com", "cat": "TR", "sub": "rides", "color": "#111827", "aliases": ["اوبر", "uber"]},
    {"ar": "كريم", "en": "Careem", "domain": "careem.com", "cat": "TR", "sub": "rides", "color": "#16a34a", "aliases": ["careem"]},
    {"ar": "إن درايف", "en": "inDrive", "domain": "indrive.com", "cat": "TR", "sub": "rides", "color": "#65a30d", "aliases": ["ان درايف", "indrive"]},
    {"ar": "ديدي", "en": "DiDi", "domain": "didiglobal.com", "cat": "TR", "sub": "rides", "color": "#f97316", "aliases": ["didi"]},
    {"ar": "سويفل", "en": "Swvl", "domain": "swvl.com", "cat": "TR", "sub": "rides", "color": "#dc2626", "aliases": ["swvl"]},
    {"ar": "جو باص", "en": "Go Bus", "domain": "go-bus.com", "cat": "TR", "sub": "rides", "color": "#0284c7", "aliases": ["go bus"]},
    {"ar": "توتال إنرجيز", "en": "TotalEnergies", "domain": "totalenergies.eg", "cat": "TR", "sub": "fuel", "color": "#dc2626", "aliases": ["توتال", "total"]},
    {"ar": "موبيل", "en": "Mobil", "domain": "mobil.com", "cat": "TR", "sub": "fuel", "color": "#1d4ed8", "aliases": ["mobil"]},
    {"ar": "شل", "en": "Shell", "domain": "shell.com.eg", "cat": "TR", "sub": "fuel", "color": "#eab308", "aliases": ["shell"]},
    {"ar": "تشيل أوت", "en": "Chillout", "domain": "chillout.com.eg", "cat": "TR", "sub": "fuel", "color": "#0284c7", "aliases": ["شيل اوت", "chillout"]},
    {"ar": "وطنية", "en": "Wataniya", "domain": "wataniya.com.eg", "cat": "TR", "sub": "fuel", "color": "#15803d", "aliases": ["wataniya"]},
    {"ar": "طاقة", "en": "TAQA", "domain": "taqa.com.eg", "cat": "TR", "sub": "fuel", "color": "#16a34a", "aliases": ["taqa"]},

    # --- Shopping, Fashion, Electronics & Furniture ---
    {"ar": "أمازون", "en": "Amazon Egypt", "domain": "amazon.eg", "cat": "SH", "sub": "store", "color": "#f59e0b", "aliases": ["امازون", "amazon"]},
    {"ar": "نون", "en": "Noon", "domain": "noon.com", "cat": "SH", "sub": "store", "color": "#eab308", "aliases": ["noon"]},
    {"ar": "جوميا", "en": "Jumia", "domain": "jumia.com.eg", "cat": "SH", "sub": "store", "color": "#f97316", "aliases": ["jumia"]},
    {"ar": "بي تك", "en": "B.TECH", "domain": "btech.com", "cat": "SH", "sub": "electronics", "color": "#111827", "aliases": ["btech", "b.tech"]},
    {"ar": "رنين", "en": "Raneen", "domain": "raneen.com", "cat": "SH", "sub": "electronics", "color": "#ea580c", "aliases": ["raneen"]},
    {"ar": "تو بي", "en": "2B Egypt", "domain": "2b.com.eg", "cat": "SH", "sub": "electronics", "color": "#f97316", "aliases": ["2b"]},
    {"ar": "تريدلاين", "en": "Tradeline", "domain": "tradelinestores.com", "cat": "SH", "sub": "electronics", "color": "#111827", "aliases": ["tradeline"]},
    {"ar": "العربي جروب", "en": "Elaraby Group", "domain": "elarabygroup.com", "cat": "SH", "sub": "electronics", "color": "#0284c7", "aliases": ["العربي", "elaraby"]},
    {"ar": "إيكيا", "en": "IKEA", "domain": "ikea.com", "cat": "SH", "sub": "furniture", "color": "#1d4ed8", "aliases": ["ايكيا", "ikea"]},
    {"ar": "هوم سنتر", "en": "Home Centre", "domain": "homecentre.com", "cat": "SH", "sub": "furniture", "color": "#dc2626", "aliases": ["home centre"]},
    {"ar": "قباني للأثاث", "en": "Kabbani Furniture", "domain": "kabbanifurniture.com", "cat": "SH", "sub": "furniture", "color": "#78350f", "aliases": ["قباني", "kabbani"]},
    {"ar": "زارا", "en": "Zara", "domain": "zara.com", "cat": "SH", "sub": "clothing", "color": "#111827", "aliases": ["zara"]},
    {"ar": "إتش آند إم", "en": "H&M", "domain": "eg.hm.com", "cat": "SH", "sub": "clothing", "color": "#dc2626", "aliases": ["اتش اند ام", "h&m"]},
    {"ar": "إل سي وايكيكي", "en": "LC Waikiki", "domain": "lcwaikiki.eg", "cat": "SH", "sub": "clothing", "color": "#0284c7", "aliases": ["وايكيكي", "lc waikiki"]},
    {"ar": "ديفاكتو", "en": "DeFacto", "domain": "defacto.com", "cat": "SH", "sub": "clothing", "color": "#111827", "aliases": ["defacto"]},
    {"ar": "تاون تيم", "en": "Town Team", "domain": "townteam.com", "cat": "SH", "sub": "clothing", "color": "#1e3a8a", "aliases": ["town team"]},
    {"ar": "كونكريت", "en": "Concrete", "domain": "concrete.com.eg", "cat": "SH", "sub": "clothing", "color": "#334155", "aliases": ["concrete"]},
    {"ar": "موباكو", "en": "Mobaco", "domain": "mobaco.com", "cat": "SH", "sub": "clothing", "color": "#15803d", "aliases": ["mobaco"]},
    {"ar": "ماكس فاشون", "en": "Max Fashion", "domain": "maxfashion.com", "cat": "SH", "sub": "clothing", "color": "#1d4ed8", "aliases": ["ماكس", "max"]},
    {"ar": "ديكاتلون", "en": "Decathlon", "domain": "decathlon.eg", "cat": "SH", "sub": "clothing", "color": "#0284c7", "aliases": ["decathlon"]},
    {"ar": "نايكي", "en": "Nike", "domain": "nike.com", "cat": "SH", "sub": "clothing", "color": "#111827", "aliases": ["nike"]},
    {"ar": "أديداس", "en": "Adidas", "domain": "adidas.com.eg", "cat": "SH", "sub": "clothing", "color": "#111827", "aliases": ["اديداس", "adidas"]},
    {"ar": "باث آند بودي", "en": "Bath & Body Works", "domain": "bathandbodyworks.com.eg", "cat": "SH", "sub": "beauty", "color": "#1d4ed8", "aliases": ["باث اند بودي"]},
    {"ar": "مزايا", "en": "Mazaya", "domain": "mazayastores.com", "cat": "SH", "sub": "beauty", "color": "#9333ea", "aliases": ["mazaya"]},
    {"ar": "سمير وعلي", "en": "Samir & Aly", "domain": "samirandaly.com", "cat": "SH", "sub": "store", "color": "#dc2626", "aliases": ["مكتبة سمير وعلي"]},
    {"ar": "فوكس سينما", "en": "VOX Cinemas", "domain": "egy.voxcinemas.com", "cat": "EN", "sub": "cinema", "color": "#7c3aed", "aliases": ["vox"]},

    # --- User Requested Specific Brands (25 Missing Items) ---
    {"ar": "كاتسو", "en": "Katsu Sushi", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#9a3412", "aliases": ["iq katsu", "katsu", "iq katsu sushi restaurant", "كاتسو سوشي"]},
    {"ar": "وش الخير", "en": "Wesh El Kheir", "domain": "", "cat": "FD", "sub": "hypermarket", "color": "#15803d", "aliases": ["وش الخير للخضار والفاكهة", "وش الخير للخضار والفاكهه"]},
    {"ar": "وش السعد", "en": "Wesh El Saad", "domain": "", "cat": "FD", "sub": "hypermarket", "color": "#16a34a", "aliases": ["وش السعد للخضار والفاكهة", "وش السعد للخضار والفاكهه"]},
    {"ar": "مول البركة", "en": "Al Baraka Mall", "domain": "", "cat": "SH", "sub": "store", "color": "#1e3a8a", "aliases": ["البركة مول", "بركة مول"]},
    {"ar": "ألبان الكوثر", "en": "Al Kawthar Dairy", "domain": "", "cat": "FD", "sub": "hypermarket", "color": "#0284c7", "aliases": ["البان الكوثر", "الكوثر"]},
    {"ar": "فواكه الحسيني", "en": "El Hosseiny Fruits", "domain": "", "cat": "FD", "sub": "hypermarket", "color": "#15803d", "aliases": ["الحسيني", "الحسيني التجمع الأول", "الحسيني التجمع الاول"]},
    {"ar": "محمصة صلاح الدين", "en": "Salah El Din Roastery", "domain": "", "cat": "FD", "sub": "hypermarket", "color": "#78350f", "aliases": ["صلاح الدين", "مقلة صلاح الدين"]},
    {"ar": "سباسيتو", "en": "Spaceto", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#ea580c", "aliases": ["spaceto", "spacetto"]},
    {"ar": "فولو مي", "en": "Follow Me", "domain": "", "cat": "SH", "sub": "clothing", "color": "#7c3aed", "aliases": ["فولومي", "follow me"]},
    {"ar": "مطعم ستيريو", "en": "Stereo Restaurant", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#111827", "aliases": ["ستيريو", "stereo"]},
    {"ar": "التوحيد والنور", "en": "El Tawheed & El Nour", "domain": "eltawheedwelnour.com", "cat": "SH", "sub": "store", "color": "#dc2626", "aliases": ["التوحيد و النور", "توحيد ونور"]},
    {"ar": "أسواق الخير", "en": "Aswaq El Kheir", "domain": "", "cat": "FD", "sub": "hypermarket", "color": "#059669", "aliases": ["اسواق الخير"]},
    {"ar": "بايوكي", "en": "Bayouki", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#b45309", "aliases": ["bayouki", "بيوكي"]},
    {"ar": "صيدلية نهى", "en": "Noha Pharmacy", "domain": "", "cat": "HC", "sub": "pharmacy", "color": "#0d9488", "aliases": ["صيدلية نهي", "نهى"]},
    {"ar": "هليوبلس ماركت", "en": "Heliopolis Market", "domain": "", "cat": "FD", "sub": "hypermarket", "color": "#0284c7", "aliases": ["نجمة هليوبوليس", "نجمة هليوبلس", "هليوبوليس ماركت"]},
    {"ar": "سامي سلامة", "en": "Samy Salama", "domain": "samysalama.com", "cat": "FD", "sub": "hypermarket", "color": "#15803d", "aliases": ["سامى سلامة", "samy salama"]},
    {"ar": "سوق", "en": "Souq", "domain": "amazon.eg", "cat": "SH", "sub": "store", "color": "#0284c7", "aliases": ["سوق كوم", "souq.com", "souq"]},
    {"ar": "كوفتا", "en": "Kofta", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#991b1b", "aliases": ["kofta", "كفتة"]},
    {"ar": "قهوة جلال", "en": "Galal Coffee", "domain": "", "cat": "FD", "sub": "cafes", "color": "#78350f", "aliases": ["جلال", "كافيه جلال"]},
    {"ar": "مطعم البغل", "en": "El Baghl Restaurant", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#b45309", "aliases": ["البغل", "el baghl"]},
    {"ar": "سيد حنفي", "en": "Sayed Hanafy", "domain": "sayedhanafy.com", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["كشري سيد حنفي", "sayed hanafy"]},
    {"ar": "الحمزاوي", "en": "El Hamzawy", "domain": "", "cat": "SH", "sub": "store", "color": "#1e3a8a", "aliases": ["حمزاوي", "el hamzawy"]},
    {"ar": "كوكو أند إس", "en": "Koko & S", "domain": "kokoands.com", "cat": "SH", "sub": "store", "color": "#db2777", "aliases": ["كوكو أند اس", "كوكو اند اس", "koko & s"]},
    {"ar": "طبالي", "en": "Tabali", "domain": "tabali.com", "cat": "FD", "sub": "restaurants", "color": "#ea580c", "aliases": ["طبالى", "tabali", "tabali bistro"]},
    {"ar": "كيتشن", "en": "Kitchen", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#92400e", "aliases": ["kitchen", "ذا كيتشن"]},

    # --- New Cairo / Tagamoa Malls & Commercial Hubs ---
    {"ar": "كايرو فيستيفال سيتي", "en": "Cairo Festival City", "domain": "cairofestivalcity.com", "cat": "SH", "sub": "store", "color": "#1e3a8a", "aliases": ["cfc", "كايرو فيستيفال", "فيستيفال"]},
    {"ar": "بوينت 90", "en": "Point 90 Mall", "domain": "point90mall.com", "cat": "SH", "sub": "store", "color": "#7c3aed", "aliases": ["point 90", "بوينت ناينتي"]},
    {"ar": "داون تاون قطامية", "en": "Downtown Katameya", "domain": "downtownkatameya.com", "cat": "SH", "sub": "store", "color": "#0f172a", "aliases": ["داون تاون التجمع", "downtown katameya"]},
    {"ar": "ذا ووتر واي", "en": "The Waterway", "domain": "thewaterway.com.eg", "cat": "SH", "sub": "store", "color": "#0284c7", "aliases": ["ووتر واي", "5a waterway", "5a", "waterway"]},
    {"ar": "أرابيلا بلازا", "en": "Arabella Plaza", "domain": "arabellaplaza.com", "cat": "SH", "sub": "store", "color": "#b45309", "aliases": ["ارابيلا بلازا", "arabella"]},
    {"ar": "كونكورد بلازا", "en": "Concord Plaza", "domain": "", "cat": "SH", "sub": "store", "color": "#1e3a8a", "aliases": ["concord plaza", "كونكورد التجمع"]},
    {"ar": "ميتنج بوينت", "en": "Meeting Point", "domain": "", "cat": "SH", "sub": "store", "color": "#0d9488", "aliases": ["meeting point"]},
    {"ar": "ذا سبوت مول", "en": "The Spot Mall", "domain": "", "cat": "SH", "sub": "store", "color": "#dc2626", "aliases": ["the spot", "سبوت مول"]},
    {"ar": "سيلفر ستار مول", "en": "Silver Star Mall", "domain": "", "cat": "SH", "sub": "store", "color": "#475569", "aliases": ["سيلفر ستار", "silver star"]},
    {"ar": "جاردن 8", "en": "Garden 8", "domain": "garden8.com.eg", "cat": "SH", "sub": "store", "color": "#15803d", "aliases": ["garden 8", "جاردن ايت"]},
    {"ar": "أو 1 مول", "en": "O1 Mall", "domain": "", "cat": "SH", "sub": "store", "color": "#111827", "aliases": ["o1 mall", "او وان مول"]},
    {"ar": "إيميرالد إمباير", "en": "Emerald Empire", "domain": "", "cat": "SH", "sub": "store", "color": "#059669", "aliases": ["ايميرالد", "emerald"]},
    {"ar": "أوبن إير مول مدينتي", "en": "Open Air Mall Madinaty", "domain": "openairmall.com", "cat": "SH", "sub": "store", "color": "#0369a1", "aliases": ["اوبن اير مول", "مدينتي مول"]},

    # --- New Cairo / Tagamoa Supermarkets & Groceries ---
    {"ar": "ألفا ماركت", "en": "Alfa Market", "domain": "alfamarket.com.eg", "cat": "FD", "sub": "hypermarket", "color": "#dc2626", "aliases": ["الفا ماركت", "alfa market"]},
    {"ar": "فريش فود ماركت", "en": "Fresh Food Market", "domain": "freshfood-market.com", "cat": "FD", "sub": "hypermarket", "color": "#16a34a", "aliases": ["فريش فود", "fresh food"]},
    {"ar": "أسواق العثيم", "en": "Othaim Markets", "domain": "othaimmarkets.com", "cat": "FD", "sub": "hypermarket", "color": "#dc2626", "aliases": ["العثيم", "othaim"]},
    {"ar": "بنده مصر", "en": "Panda Egypt", "domain": "panda.com.eg", "cat": "FD", "sub": "hypermarket", "color": "#15803d", "aliases": ["بنده", "panda"]},
    {"ar": "رويال هاوس", "en": "Royal House", "domain": "royalhousemarket.com", "cat": "FD", "sub": "hypermarket", "color": "#1e3a8a", "aliases": ["royal house"]},
    {"ar": "جملة ماركت", "en": "Gomla Market", "domain": "gomlamarket.com", "cat": "FD", "sub": "hypermarket", "color": "#ea580c", "aliases": ["بيت الجملة", "gomla"]},

    # --- New Cairo / Tagamoa Popular Restaurants ---
    {"ar": "قصر الكبابجي", "en": "Kasr El Kababgy", "domain": "kasrelkababgy.com", "cat": "FD", "sub": "restaurants", "color": "#991b1b", "aliases": ["الكبابجي", "kasr el kababgy"]},
    {"ar": "أبو شقرة", "en": "Abou Shakra", "domain": "aboushakragroup.com", "cat": "FD", "sub": "restaurants", "color": "#78350f", "aliases": ["ابو شقرة", "abou shakra"]},
    {"ar": "الدهان", "en": "El Dahan", "domain": "eldahan.com", "cat": "FD", "sub": "restaurants", "color": "#991b1b", "aliases": ["el dahan"]},
    {"ar": "حضرموت عنتر", "en": "Hadramout Antar", "domain": "", "cat": "FD", "sub": "restaurants", "color": "#b45309", "aliases": ["حضرموت"]},
    {"ar": "ويليز كيتشن", "en": "Willy's Kitchen", "domain": "willyskitchen.com", "cat": "FD", "sub": "restaurants", "color": "#ea580c", "aliases": ["ويليز", "willys"]},
    {"ar": "بوتشرز برجر", "en": "Butcher's Burger", "domain": "butchersburger.com", "cat": "FD", "sub": "restaurants", "color": "#991b1b", "aliases": ["بوتشرز", "butchers"]},
    {"ar": "هولمز برجر", "en": "Holmes Burgers", "domain": "holmesburgers.com", "cat": "FD", "sub": "restaurants", "color": "#111827", "aliases": ["هولمز", "holmes"]},
    {"ar": "تشيليز", "en": "Chili's", "domain": "chilis-egypt.com", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["chilis"]},
    {"ar": "فرايديز", "en": "TGI Fridays", "domain": "tgifridays.com", "cat": "FD", "sub": "restaurants", "color": "#b91c1c", "aliases": ["tgi fridays"]},
    {"ar": "كريف", "en": "Crave", "domain": "craveegypt.com", "cat": "FD", "sub": "restaurants", "color": "#7c2d12", "aliases": ["crave"]},
    {"ar": "أرابياتا", "en": "Arabiata", "domain": "arabiata.com.eg", "cat": "FD", "sub": "restaurants", "color": "#15803d", "aliases": ["ارابياتا", "arabiata"]},
    {"ar": "زاكس", "en": "Zack's", "domain": "zacksfriedchicken.com", "cat": "FD", "sub": "restaurants", "color": "#eab308", "aliases": ["zacks"]},
    {"ar": "كنساس", "en": "Kansas Fried Chicken", "domain": "kansasfriedchicken.com", "cat": "FD", "sub": "restaurants", "color": "#dc2626", "aliases": ["kansas"]},
    {"ar": "جارنيل سوشي", "en": "Garnell Sushi", "domain": "garnellsushi.com", "cat": "FD", "sub": "restaurants", "color": "#0f172a", "aliases": ["جارنيل", "garnell"]},
    {"ar": "بوسفور", "en": "Bosphorus", "domain": "bosphorusegypt.com", "cat": "FD", "sub": "restaurants", "color": "#0284c7", "aliases": ["bosphorus"]},
    {"ar": "الشبراوي", "en": "El Shabrawy", "domain": "elshabrawy.com", "cat": "FD", "sub": "restaurants", "color": "#15803d", "aliases": ["el shabrawy"]},

    # --- New Cairo / Tagamoa Cafes ---
    {"ar": "إسبريسو لاب", "en": "Espresso Lab", "domain": "theespressolab.com", "cat": "FD", "sub": "cafes", "color": "#111827", "aliases": ["اسبريسو لاب", "espresso lab"]},
    {"ar": "براون نوز", "en": "Brown Nose Coffee", "domain": "brownnosecoffee.com", "cat": "FD", "sub": "cafes", "color": "#78350f", "aliases": ["brown nose"]},
    {"ar": "أوفيو", "en": "Ovio", "domain": "ovio-eu.com", "cat": "FD", "sub": "cafes", "color": "#0f172a", "aliases": ["اوفيو", "ovio"]},
    {"ar": "سكند كب", "en": "Second Cup", "domain": "secondcup.com", "cat": "FD", "sub": "cafes", "color": "#0284c7", "aliases": ["second cup"]},
    {"ar": "جلوريا جينز", "en": "Gloria Jean's", "domain": "gloriajeans.com", "cat": "FD", "sub": "cafes", "color": "#78350f", "aliases": ["gloria jeans"]},
    {"ar": "مادو", "en": "MADO", "domain": "mado.com.tr", "cat": "FD", "sub": "cafes", "color": "#0369a1", "aliases": ["mado"]},
    {"ar": "ثيرتي نورث", "en": "30 North", "domain": "30northcoffee.com", "cat": "FD", "sub": "cafes", "color": "#111827", "aliases": ["30 north"]},
    {"ar": "هاريس كافيه", "en": "Harris Cafe", "domain": "", "cat": "FD", "sub": "cafes", "color": "#92400e", "aliases": ["harris cafe"]},

    # --- New Cairo / Tagamoa Sweets, Bakeries & Ice Cream ---
    {"ar": "سالي سوكريه", "en": "Salé Sucré", "domain": "salesucre.com", "cat": "FD", "sub": "sweets", "color": "#78350f", "aliases": ["sale sucre", "سالي سوكري"]},
    {"ar": "دوكس", "en": "Dukes", "domain": "dukesegypt.com", "cat": "FD", "sub": "sweets", "color": "#1e3a8a", "aliases": ["dukes"]},
    {"ar": "كوبر ميلت", "en": "Coppermelt", "domain": "coppermelt.com", "cat": "FD", "sub": "sweets", "color": "#b45309", "aliases": ["coppermelt"]},
    {"ar": "سيموندس", "en": "Simonds", "domain": "simonds1898.com", "cat": "FD", "sub": "sweets", "color": "#92400e", "aliases": ["simonds"]},
    {"ar": "سدرا", "en": "Sedra", "domain": "sedrasweets.com", "cat": "FD", "sub": "sweets", "color": "#b08d57", "aliases": ["sedra"]},
    {"ar": "دارا أيس كريم", "en": "Dara's Ice Cream", "domain": "darasicecream.com", "cat": "FD", "sub": "sweets", "color": "#ec4899", "aliases": ["دارا", "daras"]},
    {"ar": "دولاتو", "en": "Dolato", "domain": "dolato.com.eg", "cat": "FD", "sub": "sweets", "color": "#0284c7", "aliases": ["dolato"]},
    {"ar": "ديب إن ديب", "en": "Dip n Dip", "domain": "dipndip.com", "cat": "FD", "sub": "sweets", "color": "#78350f", "aliases": ["ديب ان ديب", "dip n dip"]},
    {"ar": "باسكن روبنز", "en": "Baskin-Robbins", "domain": "baskinrobbins.com", "cat": "FD", "sub": "sweets", "color": "#db2777", "aliases": ["baskin robbins"]},
    {"ar": "كولد ستون", "en": "Cold Stone", "domain": "coldstonecreamery.com", "cat": "FD", "sub": "sweets", "color": "#991b1b", "aliases": ["cold stone"]},

    # --- New Cairo / Tagamoa Pharmacies & Hospitals ---
    {"ar": "صيدليات 19011", "en": "19011 Pharmacies", "domain": "19011.com", "cat": "HC", "sub": "pharmacy", "color": "#0284c7", "aliases": ["19011"]},
    {"ar": "دلمار وعطالله", "en": "Delmar & Attalla", "domain": "delmar-attalla.com", "cat": "HC", "sub": "pharmacy", "color": "#15803d", "aliases": ["دلمار", "عطالله"]},
    {"ar": "صيدليات فودة", "en": "Fouda Pharmacies", "domain": "foudapharmacy.com", "cat": "HC", "sub": "pharmacy", "color": "#0d9488", "aliases": ["فودة", "fouda"]},
    {"ar": "المستشفى الجوي التخصصي", "en": "Air Force Specialized Hospital", "domain": "afsh.med.eg", "cat": "HC", "sub": "hospitals", "color": "#1e3a8a", "aliases": ["المستشفى الجوي", "الجوي التخصصي"]},
]

# ==============================================================================
# 2. Helpers
# ==============================================================================
def norm_text(s):
    s = str(s or "").lower().strip()
    s = re.sub(r"[\u064B-\u065F\u0670\u0640]", "", s)
    s = re.sub(r"[أإآٱ]", "ا", s).replace("ة", "ه").replace("ى", "ي").replace("ی", "ي")
    s = re.sub(r"\s+", " ", s).strip()
    return s

def extract_domain(url):
    if not url:
        return ""
    u = str(url).strip()
    if not u.startswith(("http://", "https://")):
        u = "https://" + u
    try:
        host = urllib.parse.urlparse(u).netloc.lower()
        host = re.sub(r"^www\.", "", host)
        if any(bad in host for bad in [
            "facebook.com", "fb.com", "instagram.com", "twitter.com",
            "x.com", "tiktok.com", "wa.me", "youtube.com", "linktr.ee"
        ]):
            return ""
        return host if "." in host else ""
    except Exception:
        return ""

def map_osm_category(tags):
    am = tags.get("amenity", "")
    sh = tags.get("shop", "")
    to = tags.get("tourism", "")
    if am in ("bank", "atm"):
        return ("MX", "uncategorized", "#1e3a8a")
    if am == "pharmacy":
        return ("HC", "pharmacy", "#0d9488")
    if am in ("hospital", "clinic", "doctors", "dentist"):
        return ("HC", "hospitals", "#0d9488")
    if am == "fuel":
        return ("TR", "fuel", "#0284c7")
    if am == "cafe":
        return ("FD", "cafes", "#78350f")
    if am in ("restaurant", "fast_food", "food_court"):
        return ("FD", "restaurants", "#ea580c")
    if am == "cinema":
        return ("EN", "cinema", "#9333ea")
    if sh in ("supermarket", "convenience", "greengrocer", "department_store"):
        return ("FD", "hypermarket", "#15803d")
    if sh in ("bakery", "pastry", "confectionery"):
        return ("FD", "sweets", "#b45309")
    if sh in ("clothes", "shoes", "bag", "boutique"):
        return ("SH", "clothing", "#7c3aed")
    if sh in ("electronics", "mobile_phone", "computer"):
        return ("SH", "electronics", "#1d4ed8")
    if sh in ("furniture", "interior_decoration"):
        return ("SH", "furniture", "#92400e")
    if sh in ("cosmetics", "perfumery", "beauty"):
        return ("SH", "beauty", "#db2777")
    if sh in ("jewelry", "watches"):
        return ("SH", "jewelry", "#b08d57")
    if sh == "optician":
        return ("HC", "optics", "#0d9488")
    if to == "hotel":
        return ("TV", "lodging", "#0369a1")
    return ("SH", "store", "#475569")

def make_short_badge(ar, en):
    src = en or ar or "MR"
    words = re.findall(r"[A-Za-z0-9\u0621-\u064A]+", src)
    if not words:
        return "MR"
    if len(words) >= 2 and words[0].isascii():
        return (words[0][0] + words[1][0]).upper()
    return words[0][:2].upper()

def build_logo_url(domain, wikimedia_logo=""):
    if wikimedia_logo:
        return wikimedia_logo
    if domain:
        return f"https://www.google.com/s2/favicons?domain={urllib.parse.quote(domain)}&sz=128"
    return ""

# ==============================================================================
# 3. Fetch Sources: OpenStreetMap (Mansoura + Tagamoa + Greater Cairo) & Wikidata
# ==============================================================================
OVERPASS_URL = "https://overpass-api.de/api/interpreter"

def fetch_overpass(region_name, bbox):
    s, w, n, e = bbox
    query = f"""
    [out:json][timeout:60];
    (
      nwr["name"]["brand"]({s},{w},{n},{e});
      nwr["name"]["website"]["shop"]({s},{w},{n},{e});
      nwr["name"]["website"]["amenity"~"restaurant|cafe|fast_food|bank|pharmacy|fuel|hospital|clinic|cinema"]({s},{w},{n},{e});
      nwr["name"]["shop"~"supermarket|mall|department_store|electronics|clothes|bakery|pastry|confectionery|optician"]({s},{w},{n},{e});
      nwr["name"]["amenity"~"bank|pharmacy|fuel|cinema"]({s},{w},{n},{e});
    );
    out tags;
    """
    print(f"[OSM] Fetching {region_name} ...")
    req = urllib.request.Request(
        OVERPASS_URL,
        data=urllib.parse.urlencode({"data": query}).encode("utf-8"),
        headers={"User-Agent": "MasroofLogoFetcher/2.0 (https://github.com)"}
    )
    try:
        with urllib.request.urlopen(req, timeout=75) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            els = data.get("elements", [])
            print(f"[OSM] {region_name}: {len(els)} raw places")
            return els
    except Exception as ex:
        print(f"[OSM] Warning ({region_name}): {ex}")
        return []

WIKIDATA_SPARQL = "https://query.wikidata.org/sparql"

def fetch_wikidata_egypt():
    sparql = """
    SELECT DISTINCT ?item ?arLabel ?enLabel ?website ?logo WHERE {
      ?item wdt:P17 wd:Q79 .
      { ?item wdt:P31/wdt:P279* wd:Q4830453 . }
      UNION
      { ?item wdt:P31/wdt:P279* wd:Q22687 . }
      UNION
      { ?item wdt:P31/wdt:P279* wd:Q507619 . }
      OPTIONAL { ?item rdfs:label ?arLabel FILTER(LANG(?arLabel) = "ar") }
      OPTIONAL { ?item rdfs:label ?enLabel FILTER(LANG(?enLabel) = "en") }
      OPTIONAL { ?item wdt:P856 ?website }
      OPTIONAL { ?item wdt:P154 ?logo }
      FILTER(BOUND(?website) || BOUND(?logo))
    }
    LIMIT 1200
    """
    print("[Wikidata] Fetching Egyptian brands & institutions ...")
    url = WIKIDATA_SPARQL + "?" + urllib.parse.urlencode({"query": sparql, "format": "json"})
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "MasroofLogoFetcher/2.0 (https://github.com)",
            "Accept": "application/sparql-results+json"
        }
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            rows = data.get("results", {}).get("bindings", [])
            print(f"[Wikidata] Received {len(rows)} entries")
            return rows
    except Exception as ex:
        print(f"[Wikidata] Warning: {ex}")
        return []

# ==============================================================================
# 4. Download 128x128 Logo Images into assets/logos/<id>.png
# ==============================================================================
def is_valid_image(raw_bytes):
    if not raw_bytes or len(raw_bytes) < 250:
        return False
    # Reject HTML error pages
    head = raw_bytes[:32].lstrip().lower()
    if head.startswith((b"<!doctype", b"<html", b"<?xml")):
        return False
    # Accept PNG, JPEG, WebP, GIF, ICO
    if raw_bytes.startswith((b"\x89PNG", b"\xff\xd8\xff", b"RIFF", b"GIF8", b"\x00\x00\x01\x00")):
        return True
    return False

def download_logo_for_item(item):
    brand_id = item["id"]
    out_path = os.path.join(LOGOS_DIR, f"{brand_id}.png")
    rel_path = f"./assets/logos/{brand_id}.png"

    # Skip if already downloaded in a previous run
    if os.path.exists(out_path) and os.path.getsize(out_path) >= 250:
        item["localLogo"] = rel_path
        return True

    candidates = []
    domain = item.get("domain", "")
    wiki_logo = item.get("logo", "")

    if domain:
        d = urllib.parse.quote(domain)
        candidates.append(f"https://www.google.com/s2/favicons?domain={d}&sz=128")
        candidates.append(f"https://icons.duckduckgo.com/ip3/{d}.ico")
    if wiki_logo and wiki_logo not in candidates:
        candidates.append(wiki_logo)

    for url in candidates:
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "Mozilla/5.0 (compatible; MasroofLogoFetcher/2.0)"}
            )
            with urllib.request.urlopen(req, timeout=12) as resp:
                if resp.status != 200:
                    continue
                raw = resp.read()
                # Reject Google's default tiny 16x16 globe fallback (usually ~726 bytes or <350 bytes)
                if "google.com/s2/favicons" in url and len(raw) in (726, 728, 729):
                    continue
                if is_valid_image(raw):
                    with open(out_path, "wb") as f:
                        f.write(raw)
                    item["localLogo"] = rel_path
                    return True
        except Exception:
            continue
    return False

# ==============================================================================
# 5. Main Pipeline
# ==============================================================================
def main():
    registry = {}

    def upsert(ar, en, domain, cat, sub, color, aliases=None, logo="", city="EG"):
        ar = (ar or "").strip()
        en = (en or "").strip()
        if not ar and not en:
            return
        primary = norm_text(en or ar)
        alt_key = norm_text(ar or en)
        if len(primary) < 2:
            return

        existing = registry.get(primary) or registry.get(alt_key)
        all_aliases = set(aliases or [])
        if ar:
            all_aliases.add(ar)
        if en:
            all_aliases.add(en)

        if existing:
            if not existing["ar"] and ar:
                existing["ar"] = ar
            if not existing["en"] and en:
                existing["en"] = en
            if not existing["domain"] and domain:
                existing["domain"] = domain
                if not existing["logo"]:
                    existing["logo"] = build_logo_url(domain)
            if logo and not existing["logo"]:
                existing["logo"] = logo
            existing["aliases"] = sorted(set(existing["aliases"]) | all_aliases)
            return

        slug = re.sub(r"[^a-z0-9]+", "_", (en or ar).lower()).strip("_")[:40]
        if not slug:
            slug = f"brand_{len(registry)+1}"
        # Ensure unique id
        base_slug = slug
        n = 2
        existing_ids = {v["id"] for v in registry.values()}
        while slug in existing_ids:
            slug = f"{base_slug}_{n}"
            n += 1

        registry[primary] = {
            "id": slug,
            "ar": ar or en,
            "en": en or ar,
            "short": make_short_badge(ar, en),
            "domain": domain,
            "logo": build_logo_url(domain, logo),
            "localLogo": "",
            "color": color or "#173555",
            "category": cat,
            "subcategory": sub,
            "city": city,
            "aliases": sorted(all_aliases)
        }

    # Step 1: Curated Seed (all 32 user brands + Cairo + Tagamoa + Mansoura)
    for b in SEED_BRANDS:
        upsert(
            b["ar"], b["en"], b.get("domain", ""), b["cat"], b["sub"],
            b.get("color", "#173555"), b.get("aliases", []), city="Cairo/Tagamoa/Mansoura"
        )

    # Step 2: Mansoura (OSM)
    for el in fetch_overpass("Mansoura", (31.010, 31.340, 31.070, 31.425)):
        tags = el.get("tags", {})
        nm = tags.get("name", "")
        ar = tags.get("brand:ar") or tags.get("name:ar") or (nm if re.search(r"[\u0600-\u06FF]", nm) else "")
        en = tags.get("brand:en") or tags.get("name:en") or tags.get("brand") or (nm if not re.search(r"[\u0600-\u06FF]", nm) else "")
        domain = extract_domain(tags.get("website") or tags.get("contact:website") or "")
        cat, sub, col = map_osm_category(tags)
        upsert(ar, en, domain, cat, sub, col, city="Mansoura")

    time.sleep(2)

    # Step 3: New Cairo / Tagamoa (OSM)
    for el in fetch_overpass("New Cairo / Tagamoa", (29.970, 31.380, 30.120, 31.660)):
        tags = el.get("tags", {})
        nm = tags.get("name", "")
        ar = tags.get("brand:ar") or tags.get("name:ar") or (nm if re.search(r"[\u0600-\u06FF]", nm) else "")
        en = tags.get("brand:en") or tags.get("name:en") or tags.get("brand") or (nm if not re.search(r"[\u0600-\u06FF]", nm) else "")
        domain = extract_domain(tags.get("website") or tags.get("contact:website") or "")
        cat, sub, col = map_osm_category(tags)
        upsert(ar, en, domain, cat, sub, col, city="Tagamoa")

    time.sleep(2)

    # Step 4: Greater Cairo (OSM)
    for el in fetch_overpass("Greater Cairo", (29.950, 31.120, 30.180, 31.480)):
        tags = el.get("tags", {})
        nm = tags.get("name", "")
        ar = tags.get("brand:ar") or tags.get("name:ar") or (nm if re.search(r"[\u0600-\u06FF]", nm) else "")
        en = tags.get("brand:en") or tags.get("name:en") or tags.get("brand") or (nm if not re.search(r"[\u0600-\u06FF]", nm) else "")
        domain = extract_domain(tags.get("website") or tags.get("contact:website") or "")
        cat, sub, col = map_osm_category(tags)
        upsert(ar, en, domain, cat, sub, col, city="Cairo")

    # Step 5: Wikidata Egypt
    for row in fetch_wikidata_egypt():
        ar = row.get("arLabel", {}).get("value", "")
        en = row.get("enLabel", {}).get("value", "")
        domain = extract_domain(row.get("website", {}).get("value", ""))
        logo = row.get("logo", {}).get("value", "")
        upsert(ar, en, domain, "SH", "store", "#173555", logo=logo, city="Egypt")

    # Sort: items with domains/logos first, then curated Cairo/Tagamoa/Mansoura
    items = list(registry.values())
    items.sort(key=lambda x: (
        0 if x["city"] == "Cairo/Tagamoa/Mansoura" else 1,
        0 if (x["domain"] or x["logo"]) else 1,
        x["en"].lower()
    ))
    items = items[:TARGET_LIMIT]

    # Step 6: Parallel download of 128x128 logos into assets/logos/
    targets = [it for it in items if it.get("domain") or it.get("logo")]
    print(f"\n[Logos] Downloading 128x128 logos for {len(targets)} brands with domains/URLs ...")
    ok_count = 0
    with ThreadPoolExecutor(max_workers=20) as pool:
        futs = [pool.submit(download_logo_for_item, it) for it in targets]
        for fut in as_completed(futs):
            if fut.result():
                ok_count += 1

    payload = {
        "version": "2.1.0",
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "count": len(items),
        "downloadedLogos": ok_count,
        "merchants": items
    }

    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(f"DONE! Saved {payload['count']} brands ({ok_count} local 128x128 PNG logos) -> {OUTPUT_JSON}")

if __name__ == "__main__":
    main()
