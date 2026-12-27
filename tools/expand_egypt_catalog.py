#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
MASROOF — Egypt & MENA Comprehensive Merchant Catalog Expander (v2.0)
=====================================================================
Expands `assets/egypt_merchants.json` and `brand_domains_412.json` ADDITIVELY
(never deletes or overwrites existing merchants or existing logos) across:
  - Government services & public utilities (Digital Egypt, Traffic, Tax, Post, Metro, Rail, Electricity, Water, Gas)
  - Medical services, hospitals, labs, pharmacies & health apps
  - Delivery, couriers, shipping & fintech services
  - Popular & traditional Egyptian restaurants (Foul/Taameya, Koshary, Grills, Seafood, Shawarma, Pies)
  - Local cafes, juice bars, roasteries, bakeries, patisseries & dairy shops
  - Supermarkets, local groceries, butchers, poultry, greengrocers & spice shops (Attara)
  - Sports clubs, social clubs & fitness gyms
  - Retail, malls, home appliances, ceramics & universities
  - Optional live OpenStreetMap Overpass API discovery across Egyptian governorates (`--fetch-osm`)
"""

import argparse
import json
import os
import re
import urllib.parse
import urllib.request

EXTRA_CATEGORIES = {
    "government_utilities": {
        "name_ar": "خدمات حكومية ومرافق عامة",
        "name_en": "Government & Public Utilities",
        "default_icon": "landmark",
        "default_color": "#1E3A8A",
    },
    "medical_hospitals": {
        "name_ar": "مستشفيات ومعامل وخدمات طبية",
        "name_en": "Hospitals, Labs & Medical Services",
        "default_icon": "heart-pulse",
        "default_color": "#0D9488",
    },
    "fresh_produce_butcher": {
        "name_ar": "خضروات ولحوم ودواجن وعطارة",
        "name_en": "Produce, Butchers, Poultry & Spices",
        "default_icon": "shopping-basket",
        "default_color": "#15803D",
    },
    "shipping_services": {
        "name_ar": "شحن وتوصيل وخدمات خاصة",
        "name_en": "Shipping, Couriers & Services",
        "default_icon": "truck",
        "default_color": "#2563EB",
    },
    "education_universities": {
        "name_ar": "جامعات ومراكز تعليمية",
        "name_en": "Universities & Education",
        "default_icon": "graduation-cap",
        "default_color": "#4F46E5",
    },
}

# (id, name_ar, name_en, category, keywords, brand_color, domains, wiki_en, fb_handle, ig_handle, snap_handle)
CURATED_NEW_BRANDS = [
    # --- 1. Government & Public Utilities ---
    ("digital_egypt", "مصر الرقمية", "Digital Egypt", "government_utilities",
     ["مصر الرقمية", "منصة مصر الرقمية", "بوابة مصر الرقمية", "digital egypt"], "#1E3A8A",
     ["digital.gov.eg"], None, "DigitalEgyptGov", "digitalegyptgov", None),
    ("egypt_post", "البريد المصري", "Egypt Post", "government_utilities",
     ["البريد المصري", "مكتب بريد", "هيئة البريد", "ايزي باي", "egypt post", "easy pay"], "#15803D",
     ["egyptpost.org"], "Egypt Post", "EgyptPost.Official", "egyptpostofficial", None),
    ("cairo_metro", "مترو أنفاق القاهرة", "Cairo Metro", "transport_fuel",
     ["مترو الانفاق", "تذكرة مترو", "اشتراك المترو", "مترو القاهرة", "cairo metro"], "#B91C1C",
     ["cairometro.gov.eg"], "Cairo Metro", "CairoMetroOfficial", None, None),
    ("egyptian_railways", "سكك حديد مصر", "Egyptian National Railways", "transport_fuel",
     ["سكك حديد مصر", "سكة حديد", "تذكرة قطار", "قطار VIP", "قطار تالجو", "enr", "egyptian railways"], "#1E40AF",
     ["enr.gov.eg"], "Egyptian National Railways", "presidency.railway", None, None),
    ("egypt_traffic", "بوابة مرور مصر", "Egypt Traffic Portal", "government_utilities",
     ["مرور مصر", "مخالفات المرور", "تجديد رخصة", "نيابة المرور", "بوابة المرور", "traffic violations"], "#1E3A8A",
     ["ppo.gov.eg", "moi.gov.eg"], None, "MoiEgy", "moiegy", None),
    ("egypt_tax", "مصلحة الضرائب المصرية", "Egyptian Tax Authority", "government_utilities",
     ["مصلحة الضرائب", "الضرائب المصرية", "ضريبة الدخل", "الفاتورة الالكترونية", "eta", "incometax"], "#0F172A",
     ["eta.gov.eg", "incometax.gov.eg"], None, "EgyptianTaxAuthority", None, None),
    ("social_insurance_eg", "التأمينات الاجتماعية", "National Organization for Social Insurance", "government_utilities",
     ["التأمينات الاجتماعية", "هيئة التأمينات", "تأمينات ومعاشات", "nosi"], "#0369A1",
     ["nosi.gov.eg"], None, "NOSIEgypt", None, None),
    ("shaher_aqary", "مصلحة الشهر العقاري", "Real Estate Publicity Department", "government_utilities",
     ["الشهر العقاري", "توكيل شهر عقاري", "توثيق عقد", "مكتب توثيق"], "#334155",
     ["moj.gov.eg"], None, None, None, None),
    ("eehc_electricity", "شركة الكهرباء المصرية", "Egyptian Electricity Holding Co", "government_utilities",
     ["فاتورة الكهرباء", "شحن كارت الكهرباء", "شركة الكهرباء", "كهرباء شمال القاهرة", "كهرباء جنوب القاهرة", "eehc"], "#D97706",
     ["eehc.gov.eg"], None, "MinistryOfElectricity", None, None),
    ("hcww_water", "الشركة القابضة لمياه الشرب", "Holding Company for Water & Wastewater", "government_utilities",
     ["فاتورة المياه", "شركة المياه", "مياه الشرب", "تطبيق قراءتي", "hcww"], "#0284C7",
     ["hcww.com.eg"], None, "HCWWEgypt", None, None),
    ("petrotrade_gas", "بتروتريد للغاز", "Petrotrade Gas", "government_utilities",
     ["بتروتريد", "فاتورة الغاز", "قراءة الغاز", "بتروتريد غاز", "petrotrade"], "#EA580C",
     ["petrotrade.com.eg"], None, "PetrotradeCo", None, None),
    ("natgas_eg", "ناتجاس", "NATGAS", "government_utilities",
     ["ناتجاس", "شركة ناتجاس", "غاز ناتجاس", "natgas"], "#0284C7",
     ["natgas.com.eg"], None, "NatgasEgypt", None, None),
    ("egypt_gas", "غاز مصر", "Egypt Gas", "government_utilities",
     ["غاز مصر", "شركة غاز مصر", "egypt gas"], "#0369A1",
     ["egyptgas.com.eg"], None, "EgyptGasOfficial", None, None),
    ("nuca_gov", "هيئة المجتمعات العمرانية", "New Urban Communities Authority", "government_utilities",
     ["هيئة المجتمعات العمرانية", "جهاز المدينة", "جهاز التجمع", "جهاز زايد", "جهاز اكتوبر", "nuca"], "#1E3A8A",
     ["newcities.gov.eg"], None, None, None, None),
    ("khales_payments", "خالص للمدفوعات", "Khales", "telecom_payments",
     ["خالص", "مدفوعات خالص", "اي فاينانس", "khales", "efinance"], "#0F766E",
     ["khales.com.eg", "efinance.com.eg"], None, "KhalesEgypt", "khalesegypt", None),
    ("tazkarti", "تذكرتي", "Tazkarti", "entertainment_cinema",
     ["تذكرتي", "حجز تذكرتي", "tazkarti"], "#15803D",
     ["tazkarti.com"], None, "Tazkarti", "tazkarti", None),

    # --- 2. Medical, Hospitals, Labs, Pharmacies & Health Apps ---
    ("al_mokhtabar", "معامل المختبر", "Al Mokhtabar Labs", "medical_hospitals",
     ["المختبر", "معمل المختبر", "معامل المختبر", "تحاليل المختبر", "al mokhtabar", "mokhtabar"], "#DC2626",
     ["almokhtabar.com"], None, "almokhtabar", "almokhtabarlabs", None),
    ("al_borg_lab", "معامل البرج", "Al Borg Diagnostics", "medical_hospitals",
     ["معمل البرج", "معامل البرج", "تحاليل البرج", "البرج سكان", "al borg lab", "alborg"], "#1E3A8A",
     ["alborgdx.com", "alborglab.com"], None, "AlBorgDiagnostics", "alborgdiagnostics", None),
    ("alfa_scan", "ألفا سكان ومعامل ألفا", "Alfa Scan & Labs", "medical_hospitals",
     ["الفا سكان", "ألفا سكان", "معمل الفا", "معامل الفا", "alfa scan", "alfa lab"], "#0284C7",
     ["alfascan.com.eg", "alfalaboratory.com"], None, "AlfaScanEgypt", "alfascanegypt", None),
    ("cairo_scan", "كايرو سكان", "Cairo Scan", "medical_hospitals",
     ["كايرو سكان", "مركز كايرو سكان", "اشعة كايرو سكان", "cairo scan"], "#0369A1",
     ["cairoscan.com.eg"], None, "CairoScanRadiology", "cairoscan", None),
    ("royal_lab", "رويال لاب", "Royal Lab", "medical_hospitals",
     ["رويال لاب", "معمل رويال لاب", "royal lab"], "#4F46E5",
     ["royallab.com.eg"], None, "RoyalLabEgypt", None, None),
    ("cleopatra_hospitals", "مستشفيات كليوباترا", "Cleopatra Hospitals Group", "medical_hospitals",
     ["مستشفى كليوباترا", "مستشفى الشروق", "مستشفى النيل بدراوي", "مستشفى القاهرة التخصصي", "cleopatra hospital"], "#0D9488",
     ["cleopatrahospitals.com"], None, "CleopatraHospitalsGroup", "cleopatrahospitals", None),
    ("dar_al_fouad", "مستشفى دار الفؤاد", "Dar Al Fouad Hospital", "medical_hospitals",
     ["دار الفؤاد", "مستشفى دار الفؤاد", "dar al fouad"], "#1E3A8A",
     ["daralfouad.org"], "Dar Al Fouad Hospital", "DarAlFouadHospital", "daralfouadhospital", None),
    ("saudi_german_hospital", "المستشفى السعودي الألماني", "Saudi German Hospital Cairo", "medical_hospitals",
     ["السعودي الالماني", "المستشفى السعودي الألماني", "saudi german hospital", "sgh cairo"], "#15803D",
     ["sghcairo.com", "saudigermanhealth.com"], "Saudi German Health", "SGHCairo", "sghcairo", None),
    ("assalam_international", "مستشفى السلام الدولي", "As-Salam International Hospital", "medical_hospitals",
     ["السلام الدولي", "مستشفى السلام الدولي", "as-salam international"], "#0284C7",
     ["assih.com"], None, "AsSalamInternationalHospital", "assalamhospital", None),
    ("air_force_hospital", "المستشفى الجوي التخصصي", "Air Force Specialized Hospital", "medical_hospitals",
     ["المستشفى الجوي", "الجوي التخصصي", "air force hospital", "afsh"], "#1E3A8A",
     ["afsh.med.eg"], None, "AFSHEgypt", None, None),
    ("wadi_el_neel_hospital", "مستشفى وادي النيل", "Wadi El Neel Hospital", "medical_hospitals",
     ["مستشفى وادي النيل", "wadi el neel hospital"], "#0F766E",
     ["wadielneelhospital.com"], None, None, None, None),
    ("hospital_57357", "مستشفى 57357", "Children's Cancer Hospital 57357", "medical_hospitals",
     ["57357", "مستشفى 57357", "تبرع 57357"], "#EA580C",
     ["57357.org"], "Children's Cancer Hospital Egypt", "57357Egypt", "57357hospital", None),
    ("magdi_yacoub_heart", "مؤسسة مجدي يعقوب للقلب", "Magdi Yacoub Heart Foundation", "medical_hospitals",
     ["مجدي يعقوب", "مؤسسة مجدي يعقوب", "مركز اسوان للقلب", "magdi yacoub"], "#DC2626",
     ["myf-egypt.org"], "Magdi Yacoub", "MagdiYacoubHeartFoundation", "myfegypt", None),
    ("baheya_foundation", "مؤسسة بهية", "Baheya Foundation", "medical_hospitals",
     ["مستشفى بهية", "مؤسسة بهية", "تبرع بهية", "baheya"], "#DB2777",
     ["baheya.org"], None, "BaheyaFoundation", "baheyafoundation", None),
    ("vezeeta", "فيزيتا", "Vezeeta", "medical_hospitals",
     ["فيزيتا", "حجز دكتور فيزيتا", "صيدلية فيزيتا", "vezeeta"], "#0284C7",
     ["vezeeta.com"], "Vezeeta", "Vezeeta", "vezeeta", None),
    ("chefaa", "شفاء للأدوية", "Chefaa", "pharmacy",
     ["شفاء", "تطبيق شفاء", "صيدلية شفاء", "chefaa"], "#0D9488",
     ["chefaa.com"], None, "GetChefaa", "getchefaa", None),
    ("yodawy", "يداوي", "Yodawy", "pharmacy",
     ["يداوي", "تطبيق يداوي", "yodawy"], "#0284C7",
     ["yodawy.com"], None, "YodawyApp", "yodawyapp", None),
    ("khalil_pharmacy", "صيدليات خليل", "Khalil Pharmacies", "pharmacy",
     ["صيدلية خليل", "صيدليات خليل", "khalil pharmacy"], "#0D9488",
     ["khalilpharmacy.com"], None, "KhalilPharmacies", "khalilpharmacies", None),
    ("abdeen_pharmacy", "صيدليات عابدين", "Abdeen Pharmacies", "pharmacy",
     ["صيدلية عابدين", "صيدليات عابدين", "abdeen pharmacy"], "#15803D",
     ["abdeenpharmacies.com"], None, "AbdeenPharmacies", None, None),
    ("ezz_eldin_pharmacy", "صيدليات عز الدين", "Ezz Eldin Pharmacies", "pharmacy",
     ["صيدلية عز الدين", "صيدليات عز الدين", "ezz eldin pharmacy"], "#0369A1",
     ["ezzeldinpharmacy.com"], None, "EzzEldinPharmacies", None, None),
    ("care_pharmacy", "صيدليات كير", "Care Pharmacies", "pharmacy",
     ["صيدلية كير", "صيدليات كير", "care pharmacy"], "#0284C7",
     ["carepharmacies.com"], None, "CarePharmacies", "carepharmacies", None),
    ("el_teby_pharmacy", "صيدليات الطيبي", "El Teby Pharmacies", "pharmacy",
     ["صيدلية الطيبي", "صيدليات الطيبي", "el teby pharmacy"], "#0F766E",
     [], None, "ElTebyPharmacies", None, None),
    ("abou_ziada_pharmacy", "صيدليات أبو زيادة", "Abou Ziada Pharmacies", "pharmacy",
     ["صيدلية ابو زيادة", "صيدليات أبو زيادة", "abou ziada pharmacy"], "#15803D",
     [], None, "AbouZiadaPharmacies", None, None),

    # --- 3. Delivery, Couriers, Shipping & Fintech ---
    ("bosta", "بوسطة للشحن", "Bosta", "shipping_services",
     ["بوسطة", "شحن بوسطة", "مندوب بوسطة", "bosta"], "#E11D48",
     ["bosta.co"], None, "bostaapp", "bostaapp", None),
    ("mylerz", "مايلرز للشحن", "Mylerz", "shipping_services",
     ["مايلرز", "شحن مايلرز", "mylerz"], "#DC2626",
     ["mylerz.com"], None, "MylerzCo", "mylerzco", None),
    ("aramex_eg", "أرامكس", "Aramex", "shipping_services",
     ["ارامكس", "أرامكس", "شحن ارامكس", "aramex"], "#DC2626",
     ["aramex.com"], "Aramex", "Aramex", "aramex", None),
    ("dhl_eg", "دي إتش إل", "DHL Express", "shipping_services",
     ["دي اتش ال", "شحن dhl", "dhl", "dhl express"], "#FACC15",
     ["dhl.com"], "DHL", "dhl", "dhl_global", None),
    ("fedex_eg", "فيديكس", "FedEx", "shipping_services",
     ["فيديكس", "شحن فيديكس", "fedex"], "#4C1D95",
     ["fedex.com"], "FedEx", "FedEx", "fedex", None),
    ("smsa_express", "سمسا إكسبريس", "SMSA Express", "shipping_services",
     ["سمسا", "شحن سمسا", "smsa", "smsa express"], "#4F46E5",
     ["smsaexpress.com"], None, "SMSAExpress", "smsaexpress", None),
    ("yalla_super_app", "يلا سوبر آب", "Yalla Super App", "telecom_payments",
     ["يلا سوبر اب", "كارت يلا", "تطبيق يلا", "yalla super app", "yalla card"], "#0284C7",
     ["yalla.online"], None, "YallaSuperApp", "yallasuperapp", None),
    ("paymob", "باي موب", "Paymob", "telecom_payments",
     ["باي موب", "دفع باي موب", "paymob"], "#1D4ED8",
     ["paymob.com"], None, "Paymob", "paymob", None),
    ("kashier", "كاشير للمدفوعات", "Kashier", "telecom_payments",
     ["كاشير", "مدفوعات كاشير", "kashier"], "#0F172A",
     ["kashier.io"], None, "KashierPayments", None, None),
    ("thndr_invest", "ثاندر للاستثمار", "Thndr", "banks",
     ["ثاندر", "تطبيق ثاندر", "بورصة ثاندر", "thndr"], "#16A34A",
     ["thndr.app"], None, "ThndrApp", "thndrapp", None),
    ("moneyfellows", "ماني فيلوز", "MoneyFellows", "banks",
     ["ماني فيلوز", "جمعية ماني فيلوز", "moneyfellows"], "#15803D",
     ["moneyfellows.com"], None, "MoneyFellows", "moneyfellows", None),
    ("credit_agricole_eg", "بنك كريدي أجريكول", "Crédit Agricole Egypt", "banks",
     ["كريدي اجريكول", "بنك كريدي اجريكول", "credit agricole", "banki"], "#0D9488",
     ["ca-egypt.com"], "Crédit Agricole", "CreditAgricoleEgypt", "creditagricoleegypt", None),
    ("emirates_nbd_eg", "بنك الإمارات دبي الوطني", "Emirates NBD Egypt", "banks",
     ["الامارات دبي الوطني", "بنك الامارات دبي", "emirates nbd"], "#1E3A8A",
     ["emiratesnbd.com.eg", "emiratesnbd.com"], "Emirates NBD", "EmiratesNBD", "emiratesnbd_ae", None),
    ("mashreq_eg", "بنك المشرق", "Mashreq Bank Egypt", "banks",
     ["بنك المشرق", "المشرق نيو", "mashreq", "mashreq neo"], "#EA580C",
     ["mashreq.com"], "Mashreq (bank)", "Mashreqbank", "mashreq", None),
    ("arab_bank_eg", "البنك العربي", "Arab Bank Egypt", "banks",
     ["البنك العربي", "عربي اونلاين", "arab bank"], "#1D4ED8",
     ["arabbank.com.eg", "arabbank.com"], "Arab Bank", "ArabBank", "arabbankgroup", None),
    ("saib_bank", "بنك سايب", "saib Bank", "banks",
     ["بنك سايب", "الشركة المصرفية العربية", "saib", "saib bank"], "#0284C7",
     ["saib.com.eg"], None, "saibbank", "saibbank", None),
    ("housing_dev_bank", "بنك التعمير والإسكان", "Housing & Development Bank", "banks",
     ["بنك التعمير والاسكان", "التعمير والإسكان", "hdb", "hdbank"], "#B45309",
     ["hdb-egy.com"], None, "HDBankEgypt", "hdbankegypt", None),

    # --- 4. Popular & Local Egyptian Restaurants ---
    ("albaik", "البيك", "AlBaik", "restaurant",
     ["البيك", "مسحب البيك", "بروست البيك", "albaik", "al baik"], "#DC2626",
     ["albaik.com"], "Albaik", "albaik", "albaik", "albaik"),
    ("neama_restaurant", "نعمة", "Neama", "restaurant",
     ["نعمة", "فول نعمة", "مطعم نعمة", "نعمة العجوزة", "neama"], "#15803D",
     [], None, "NeamaRestaurant", "neamarestaurant", None),
    ("el_tabei_el_domiaty", "التابعي الدمياطي", "El Tabei El Domiaty", "restaurant",
     ["التابعي الدمياطي", "التابعي", "فول التابعي", "el tabei"], "#CA4C0A",
     ["eltabeieldomiaty.com"], None, "ElTabeiElDomiaty", "eltabeieldomiaty", None),
    ("gahsh_foul", "جحش للفول والطعمية", "Gahsh", "restaurant",
     ["مطعم جحش", "فول جحش", "جحش السيدة زينب", "gahsh"], "#166534",
     [], None, None, None, None),
    ("el_baghl_foul", "مطعم البغل", "El Baghl Restaurant", "restaurant",
     ["مطعم البغل", "فول البغل", "el baghl"], "#B45309",
     [], None, None, None, None),
    ("koshary_hend", "كشري هند", "Koshary Hend", "restaurant",
     ["كشري هند", "هند للكشري", "koshary hend"], "#DC2626",
     [], None, "KosharyHend", "kosharyhend", None),
    ("tom_and_basal", "توم آند بصل", "Tom & Basal", "restaurant",
     ["توم اند بصل", "كشري توم اند بصل", "tom and basal", "tom & basal"], "#EA580C",
     ["tomandbasal.com"], None, "TomAndBasal", "tomandbasal", None),
    ("koshary_el_khedive", "كشري الخديوي", "Koshary El Khedive", "restaurant",
     ["كشري الخديوي", "الخديوي للكشري", "koshary el khedive"], "#B45309",
     [], None, "KosharyElKhedive", None, None),
    ("hawawshi_el_refai", "حواوشي الرفاعي", "Hawawshi El Refai", "restaurant",
     ["حواوشي الرفاعي", "الرفاعي عابدين", "hawawshi el refai"], "#991B1B",
     [], None, "HawawshiElRefai", None, None),
    ("hawawshi_el_rabie", "حواوشي الربيع", "Hawawshi El Rabie", "restaurant",
     ["حواوشي الربيع", "الربيع امبابة", "hawawshi el rabie"], "#B91C1C",
     [], None, "HawawshiElRabie", None, None),
    ("kebda_el_fallah", "كبدة الفلاح", "Kebda El Fallah", "restaurant",
     ["كبدة الفلاح", "الفلاح اسكندرية", "kebda el fallah"], "#15803D",
     [], None, "KebdaElFallah", "kebdaelfallah", None),
    ("bahbah_kebda", "بحبح للكبدة والسجق", "Bahbah", "restaurant",
     ["مطعم بحبح", "كبدة بحبح", "bahbah"], "#991B1B",
     [], None, None, None, None),
    ("shawarma_abou_haidar", "شاورما أبو حيدر", "Abou Haidar Shawarma", "restaurant",
     ["شاورما ابو حيدر", "أبو حيدر مصر الجديدة", "abou haidar"], "#C2410C",
     [], None, "AbouHaidarShawerma", None, None),
    ("semsema_restaurant", "سمسمة", "Semsema", "restaurant",
     ["مطعم سمسمة", "شاورما سمسمة", "semsema"], "#EA580C",
     [], None, "SemsemaEgypt", "semsemaegypt", None),
    ("ahl_el_sham", "أهل الشام", "Ahl El Sham", "restaurant",
     ["اهل الشام", "أهل الشام", "مطعم اهل الشام", "ahl el sham"], "#92400E",
     [], None, "AhlElShamEgypt", None, None),
    ("kadoura_seafood", "أسماك قدورة", "Kadoura Seafood", "restaurant",
     ["قدورة", "اسماك قدورة", "مطعم قدورة", "kadoura"], "#0369A1",
     [], None, "KadouraSeafood", "kadouraseafood", None),
    ("asmarket_bahary", "حلقة السمك", "Halaket El Samak", "restaurant",
     ["حلقة السمك", "مطعم حلقة السمك", "halaket el samak"], "#0284C7",
     [], None, "HalaketElSamak", None, None),
    ("wahet_omar", "واحة عمر", "Wahet Omar", "restaurant",
     ["واحة عمر", "ريست واحة عمر", "wahet omar"], "#78350F",
     [], None, "WahetOmar", None, None),
    ("kofta_restaurant", "كوفتا", "Kofta", "restaurant",
     ["مطعم كوفتا", "كوفتا", "kofta restaurant"], "#991B1B",
     [], None, "KoftaEgypt", "koftaegypt", None),

    # --- 5. Juice Bars, Local Cafes, Roasteries, Sweets & Dairy ---
    ("farghaly_fruits", "عصير فرغلي", "Farghaly Fruits", "cafe",
     ["عصير فرغلي", "فرغلي", "مانجو فرغلي", "farghaly", "farghaly fruits"], "#EA580C",
     [], None, "FarghalyFruits", "farghalyfruits", None),
    ("abou_omar_juice", "عصير أبو عمر", "Abou Omar Juice", "cafe",
     ["عصير ابو عمر", "أبو عمر للعصائر", "abou omar juice"], "#16A34A",
     [], None, None, None, None),
    ("mekka_juice", "عصير مكة", "Mekka Juice", "cafe",
     ["عصير مكة", "محل عصير مكة", "mekka juice"], "#D97706",
     [], None, None, None, None),
    ("el_fishawy_cafe", "قهوة الفيشاوي", "El Fishawy Cafe", "cafe",
     ["قهوة الفيشاوي", "الفيشاوي الحسين", "el fishawy"], "#78350F",
     [], None, None, None, None),
    ("shaheen_coffee", "بن شاهين", "Shaheen Coffee", "cafe",
     ["بن شاهين", "قهوة شاهين", "shaheen coffee"], "#451A03",
     ["shaheencoffee.com"], None, "ShaheenCoffee", "shaheencoffee", None),
    ("al_ameed_coffee", "بن العميد", "Al Ameed Coffee", "cafe",
     ["بن العميد", "قهوة العميد", "al ameed coffee"], "#78350F",
     ["alameedcoffee.com"], None, "AlAmeedCoffee", "alameedcoffee", None),
    ("abdel_maaboud_coffee", "بن عبد المعبود", "Abdel Maaboud Coffee", "cafe",
     ["بن عبد المعبود", "عبد المعبود", "abdel maaboud"], "#92400E",
     ["abdelmaaboud.com"], None, "AbdelMaaboudCoffee", "abdelmaaboudcoffee", None),
    ("al_rifai_roastery", "محمصة الرفاعي", "Al Rifai Roastery", "supermarket",
     ["محمصة الرفاعي", "مكسرات الرفاعي", "al rifai"], "#78350F",
     ["alrifai.com"], None, "AlRifaiArabia", "alrifaiarabia", None),
    ("al_kawthar_dairy", "ألبان الكوثر", "Al Kawthar Dairy", "bakery_sweets",
     ["البان الكوثر", "ألبان الكوثر", "جبنة الكوثر", "al kawthar dairy"], "#0284C7",
     [], None, "AlKawtharDairy", None, None),
    ("el_saeedy_pastry", "حلواني الصعيدي", "El Saeedy Pastry", "bakery_sweets",
     ["حلواني الصعيدي", "الصعيدي للحلويات", "مخبز الصعيدي", "el saeedy"], "#B45309",
     [], None, "ElSaeedyPastry", "elsaeedypastry", None),
    ("el_reda_patisserie", "حلواني الرضا", "El Reda Patisserie", "bakery_sweets",
     ["حلواني الرضا", "الرضا للحلويات", "el reda patisserie"], "#92400E",
     [], None, "ElRedaPatisserie", None, None),
    ("twinky_sweets", "حلواني توينكي", "Twinky Patisserie", "bakery_sweets",
     ["حلواني توينكي", "توينكي", "twinky patisserie"], "#DB2777",
     [], None, "TwinkyEgypt", "twinkyegypt", None),
    ("fluckiger_pastry", "حلواني فلوكيجر", "Flückiger Patisserie", "bakery_sweets",
     ["فلوكيجر", "حلواني فلوكيجر", "fluckiger"], "#7F1D1D",
     [], None, "FluckigerEgypt", "fluckigeregypt", None),
    ("la_reine_pastry", "حلواني لارين", "La Reine Patisserie", "bakery_sweets",
     ["حلواني لارين", "لارين", "la reine patisserie"], "#9D174D",
     [], None, "LaReinePatisserie", "lareinepatisserie", None),
    ("bisco_misr", "بسكو مصر", "Bisco Misr", "bakery_sweets",
     ["بسكو مصر", "حلواني بسكو مصر", "bisco misr"], "#DC2626",
     ["biscomisr.com"], "Bisco Misr", "BiscoMisr", "biscomisr", None),

    # --- 6. Supermarkets, Produce, Butchers, Poultry & Spices ---
    ("othaim_markets_eg", "أسواق العثيم", "Abdullah Al Othaim Markets", "supermarket",
     ["العثيم", "اسواق العثيم", "أسواق العثيم", "othaim", "othaim markets"], "#DC2626",
     ["othaimmarkets.com"], "Abdullah Al-Othaim Markets", "OthaimMarketsEg", "othaimmarketseg", "othaimmarkets"),
    ("panda_egypt", "بنده مصر", "Panda Retail Egypt", "supermarket",
     ["بنده", "هايبر بنده", "سوبرماركت بنده", "panda", "panda egypt"], "#15803D",
     ["panda.com.eg", "panda.com.sa"], "Panda Retail Company", "PandaEgypt", "pandaegypt", "pandasaudi"),
    ("zahran_market", "زهران ماركت", "Zahran Market", "supermarket",
     ["زهران ماركت", "سوبرماركت زهران", "zahran market"], "#EA580C",
     ["zahranmarket.com"], None, "ZahranMarket", "zahranmarket", None),
    ("el_morshedy_markets", "أسواق المرشدي", "El Morshedy Markets", "supermarket",
     ["اسواق المرشدي", "أسواق المرشدي", "المرشدي ماركت", "morshedy market"], "#1E3A8A",
     [], None, "ElMorshedyMarkets", None, None),
    ("wesh_el_kheir", "وش الخير ماركت", "Wesh El Kheir", "supermarket",
     ["وش الخير", "ماركت وش الخير", "wesh el kheir"], "#15803D",
     [], None, None, None, None),
    ("wesh_el_saad", "وش السعد للخضار والفاكهة", "Wesh El Saad Produce", "fresh_produce_butcher",
     ["وش السعد", "خضار وش السعد", "فاكهة وش السعد", "wesh el saad"], "#16A34A",
     [], None, None, None, None),
    ("dina_farms", "مزارع دينا", "Dina Farms", "fresh_produce_butcher",
     ["مزارع دينا", "حليب مزارع دينا", "سوبرماركت مزارع دينا", "dina farms"], "#15803D",
     ["dinafarms.com"], None, "DinaFarms", "dinafarms", None),
    ("harraz_spices", "حراز للعطارة والأعشاب", "Harraz Herbs & Spices", "fresh_produce_butcher",
     ["عطارة حراز", "حراز للعطارة", "اعشاب حراز", "harraz"], "#365314",
     ["harrazegypt.com"], None, "HarrazEgypt", "harrazegypt", None),
    ("ragab_el_attar", "رجب العطار", "Ragab El Attar", "fresh_produce_butcher",
     ["رجب العطار", "عطارة رجب العطار", "ragab el attar"], "#78350F",
     ["ragabelattar.com"], None, "RagabElAttar", "ragabelattar", None),
    ("khadr_el_attar", "خضر العطار", "Khadr El Attar", "fresh_produce_butcher",
     ["خضر العطار", "عطارة خضر العطار", "khadr el attar"], "#4D7C0F",
     [], None, "KhadrElAttar", None, None),
    ("shahd_poultry", "شهد للدواجن", "Shahd Poultry", "fresh_produce_butcher",
     ["شهد للدواجن", "فراخ شهد", "دواجن شهد", "shahd poultry"], "#B45309",
     [], None, None, None, None),
    ("obour_market", "سوق العبور", "Obour Wholesale Market", "fresh_produce_butcher",
     ["سوق العبور", "خضار سوق العبور", "فاكهة سوق العبور", "سمك سوق العبور", "obour market"], "#15803D",
     ["obourmarket.org.eg"], None, None, None, None),

    # --- 7. Sports Clubs, Social Clubs & Fitness Gyms ---
    ("al_ahly_club", "النادي الأهلي", "Al Ahly Sporting Club", "fitness_gym",
     ["النادي الاهلي", "اشتراك النادي الاهلي", "الاهلي الجزيرة", "الاهلي مدينة نصر", "الاهلي الشيخ زايد", "al ahly club"], "#DC2626",
     ["alahlyegypt.com"], "Al Ahly SC", "alahly", "alahly", None),
    ("zamalek_club", "نادي الزمالك", "Zamalek Sporting Club", "fitness_gym",
     ["نادي الزمالك", "اشتراك نادي الزمالك", "zamalek sc", "zamalek club"], "#B91C1C",
     ["zamalek.sc"], "Zamalek SC", "ZSCOfficial", "zscofficial", None),
    ("gezira_club", "نادي الجزيرة الرياضي", "Gezira Sporting Club", "fitness_gym",
     ["نادي الجزيرة", "اشتراك نادي الجزيرة", "جزيرة زايد", "gezira sporting club", "gsc"], "#15803D",
     ["gsc.org.eg"], "Gezira Sporting Club", "GeziraSportingClub", None, None),
    ("shooting_club", "نادي الصيد المصري", "Egyptian Shooting Club", "fitness_gym",
     ["نادي الصيد", "اشتراك نادي الصيد", "الصيد الدقي", "الصيد القطامية", "الصيد اكتوبر", "shooting club"], "#166534",
     ["egyptianshootingclub.com"], "Egyptian Shooting Club", "EgyptianShootingClub", None, None),
    ("heliopolis_club", "نادي هليوبوليس الرياضي", "Heliopolis Sporting Club", "fitness_gym",
     ["نادي هليوبوليس", "هليوبوليس الشروق", "اشتراك نادي هليوبوليس", "heliopolis sporting club", "hsc"], "#1E3A8A",
     ["hsc.com.eg"], "Heliopolis Sporting Club", "HeliopolisSportingClub", None, None),
    ("alex_sporting_club", "نادي سبورتنج", "Alexandria Sporting Club", "fitness_gym",
     ["نادي سبورتنج", "سبورتنج الاسكندرية", "alexandria sporting club"], "#15803D",
     ["alexsportingclub.com"], "Alexandria Sporting Club", "AlexSportingClub", None, None),
    ("smouha_club", "نادي سموحة", "Smouha Sporting Club", "fitness_gym",
     ["نادي سموحة", "اشتراك نادي سموحة", "smouha club", "smouha sc"], "#0284C7",
     ["smouhaclub.com"], "Smouha SC", "SmouhaOfficial", "smouhaofficial", None),
    ("el_shams_club", "نادي الشمس", "El Shams Sporting Club", "fitness_gym",
     ["نادي الشمس", "اشتراك نادي الشمس", "el shams club"], "#D97706",
     ["elshamsclub.com"], None, "ElShamsClubOfficial", None, None),
    ("al_zohour_club", "نادي الزهور", "Al Zohour Sporting Club", "fitness_gym",
     ["نادي الزهور", "الزهور التجمع", "الزهور مدينة نصر", "zohour club"], "#0F766E",
     [], None, "AlZohourClub", None, None),
    ("maadi_club", "نادي المعادي الرياضي", "Maadi Sporting & Yacht Club", "fitness_gym",
     ["نادي المعادي", "نادي المعادي واليخت", "maadi club"], "#1E3A8A",
     [], None, "MaadiSportingClub", None, None),
    ("ufc_gym_eg", "يو إف سي جيم", "UFC GYM Egypt", "fitness_gym",
     ["يو اف سي جيم", "ufc gym", "ufc gym egypt"], "#DC2626",
     ["ufcgym.com.eg", "ufcgym.com"], None, "UFCGYMEgypt", "ufcgymegypt", None),
    ("world_gym_eg", "وورلد جيم", "World Gym Egypt", "fitness_gym",
     ["وورلد جيم", "world gym", "world gym egypt"], "#B91C1C",
     ["worldgymegypt.com", "worldgym.com"], "World Gym", "WorldGymEgypt", "worldgymegypt", None),
    ("befit_360", "بي فيت 360", "BeFit 360", "fitness_gym",
     ["بي فيت", "befit", "befit 360"], "#111827",
     ["befit360.com"], None, "BeFitEgypt", "befitegypt", None),
    ("heroes_gym", "هيروز جيم", "Heroes Gym", "fitness_gym",
     ["هيروز جيم", "heroes gym"], "#0F172A",
     [], None, "HeroesGymEgypt", "heroesgymegypt", None),
    ("titanium_gym", "تيتانيوم جيم", "Titanium Gym", "fitness_gym",
     ["تيتانيوم جيم", "titanium gym"], "#334155",
     [], None, "TitaniumGymEgypt", "titaniumgymegypt", None),

    # --- 8. Home, Malls, Appliances, Ceramics & Universities ---
    ("homzmart", "هومزمارت", "Homzmart", "electronics_home",
     ["هومزمارت", "اثاث هومزمارت", "homzmart"], "#0F766E",
     ["homzmart.com"], None, "Homzmart", "homzmart", None),
    ("unionaire", "يونيون إير", "Unionaire", "electronics_home",
     ["يونيون اير", "تكييف يونيون اير", "اجهزة يونيون اير", "unionaire"], "#0284C7",
     ["unionaire.com"], None, "UnionaireOfficial", "unionaireofficial", None),
    ("lg_egypt", "إل جي مصر", "LG Electronics Egypt", "electronics_home",
     ["ال جي", "شاشة ال جي", "غسالة ال جي", "توكيل ال جي", "lg egypt", "lg electronics"], "#A50034",
     ["lg.com"], "LG Electronics", "LGEgypt", "lgegypt", None),
    ("el_sallab", "السلاب للسيراميك", "El Sallab", "electronics_home",
     ["السلاب", "سيراميك السلاب", "معرض السلاب", "el sallab"], "#1E3A8A",
     ["elsallab.com"], None, "ElSallabOfficial", "elsallabofficial", None),
    ("mazloum_home", "مظلوم للسيراميك", "Mazloum", "electronics_home",
     ["مظلوم", "سيراميك مظلوم", "معرض مظلوم", "mazloum"], "#B91C1C",
     ["mazloumhome.com"], None, "MazloumHome", "mazloumhome", None),
    ("ceramica_cleopatra", "سيراميكا كليوباترا", "Ceramica Cleopatra", "electronics_home",
     ["سيراميكا كليوباترا", "معرض كليوباترا", "ceramica cleopatra"], "#92400E",
     ["ceramicacleopatra.com"], "Cleopatra Group", "CeramicaCleopatraGroup", "ceramicacleopatra", None),
    ("omar_effendi", "عمر أفندي", "Omar Effendi", "electronics_home",
     ["عمر افندي", "شركة عمر افندي", "omar effendi"], "#78350F",
     ["omareffendi.com"], "Omar Effendi", "OmarEffendiOfficial", None, None),
    ("citystars_mall", "سيتي ستارز", "Citystars Heliopolis", "shopping_fashion",
     ["سيتي ستارز", "مول سيتي ستارز", "جراج سيتي ستارز", "citystars"], "#B45309",
     ["citystars-heliopolis.com.eg"], "Citystars", "CitystarsHeliopolis", "citystarsheliopolis", None),
    ("cairo_festival_city_mall", "كايرو فيستيفال سيتي مول", "Cairo Festival City Mall", "shopping_fashion",
     ["كايرو فيستيفال", "فيستيفال سيتي", "cfc mall", "cairo festival city"], "#1E3A8A",
     ["cairofestivalcity.com"], "Cairo Festival City", "CairoFestivalCityMall", "cfcmall", None),
    ("mall_of_egypt", "مول مصر", "Mall of Egypt", "shopping_fashion",
     ["مول مصر", "سكي مصر", "جراج مول مصر", "mall of egypt"], "#7C3AED",
     ["mallofegypt.com"], "Mall of Egypt", "MallOfEgypt", "mallofegypt", None),
    ("mall_of_arabia_eg", "مول العرب", "Mall of Arabia Cairo", "shopping_fashion",
     ["مول العرب", "جراج مول العرب", "mall of arabia"], "#0369A1",
     ["mallofarabia.com.eg"], "Mall of Arabia (Cairo)", "MallOfArabia", "mallofarabia", None),
    ("city_centre_almaza", "سيتي سنتر ألماظة", "City Centre Almaza", "shopping_fashion",
     ["سيتي سنتر الماظة", "ألماظة مول", "city centre almaza"], "#991B1B",
     ["citycentrealmaza.com"], None, "CityCentreAlmaza", "citycentrealmaza", None),
    ("auc_cairo", "الجامعة الأمريكية بالقاهرة", "The American University in Cairo", "education_universities",
     ["الجامعة الامريكية", "رسوم الجامعة الامريكية", "auc", "american university in cairo"], "#1E3A8A",
     ["aucegypt.edu"], "American University in Cairo", "AUCEgypt", "aucegypt", None),
    ("guc_cairo", "الجامعة الألمانية بالقاهرة", "German University in Cairo", "education_universities",
     ["الجامعة الالمانية", "رسوم الجامعة الالمانية", "guc", "german university in cairo"], "#111827",
     ["guc.edu.eg"], "German University in Cairo", "GUCEgypt", "gucegypt", None),
    ("aastmt_eg", "الأكاديمية العربية للعلوم والتكنولوجيا", "AASTMT", "education_universities",
     ["الاكاديمية البحرية", "الأكاديمية العربية", "aast", "aastmt"], "#0369A1",
     ["aast.edu"], "Arab Academy for Science, Technology & Maritime Transport", "AASTMTOfficial", "aastmtofficial", None),
    ("british_council_eg", "المجلس الثقافي البريطاني", "British Council Egypt", "education_universities",
     ["المركز الثقافي البريطاني", "المجلس الثقافي البريطاني", "امتحان ايلتس", "british council", "ielts"], "#1E3A8A",
     ["britishcouncil.org.eg", "britishcouncil.org"], "British Council", "BritishCouncilEgypt", "britishcouncilegypt", None),
]

OSM_REGIONS = [
    ("Greater Cairo", 29.82, 30.90, 30.26, 31.68),
    ("Alexandria", 31.05, 29.70, 31.35, 30.20),
    ("Mansoura & Delta", 30.70, 30.90, 31.15, 31.50),
    ("Canal Cities", 30.50, 32.15, 31.30, 32.40),
    ("Red Sea & Sharm", 27.05, 33.70, 28.05, 34.45),
    ("Upper Egypt", 25.60, 31.10, 28.20, 32.75),
]

OSM_TAG_MAP = {
    "supermarket": ("supermarket", "shopping-cart", "#12863D"),
    "convenience": ("supermarket", "shopping-cart", "#15803D"),
    "greengrocer": ("fresh_produce_butcher", "shopping-basket", "#16A34A"),
    "butcher": ("fresh_produce_butcher", "shopping-basket", "#991B1B"),
    "seafood": ("fresh_produce_butcher", "shopping-basket", "#0284C7"),
    "bakery": ("bakery_sweets", "cake", "#B45309"),
    "pastry": ("bakery_sweets", "cake", "#DB2777"),
    "confectionery": ("bakery_sweets", "cake", "#BE185D"),
    "restaurant": ("restaurant", "utensils", "#CA4C0A"),
    "fast_food": ("restaurant", "utensils", "#DC2626"),
    "cafe": ("cafe", "coffee", "#78350F"),
    "pharmacy": ("pharmacy", "pill", "#0B8278"),
    "hospital": ("medical_hospitals", "heart-pulse", "#0D9488"),
    "clinic": ("medical_hospitals", "heart-pulse", "#0284C7"),
    "clothes": ("shopping_fashion", "shopping-bag", "#0F172A"),
    "shoes": ("shopping_fashion", "shopping-bag", "#1E293B"),
    "electronics": ("electronics_home", "laptop", "#334155"),
    "furniture": ("electronics_home", "sofa", "#78350F"),
    "mobile_phone": ("electronics_home", "smartphone", "#1D4ED8"),
    "perfumery": ("beauty_perfume", "sparkles", "#BE185D"),
    "cosmetics": ("beauty_perfume", "sparkles", "#9D174D"),
    "optician": ("optics_jewelry", "glasses", "#334155"),
    "jewelry": ("optics_jewelry", "gem", "#7C2D12"),
    "fuel": ("transport_fuel", "fuel", "#2563EB"),
    "bank": ("banks", "landmark", "#1E3A8A"),
    "fitness_centre": ("fitness_gym", "dumbbell", "#0F766E"),
    "sports_centre": ("fitness_gym", "dumbbell", "#15803D"),
}


def make_initials_ar(name_ar: str) -> str:
    words = [w for w in re.split(r"\s+", re.sub(r"[^\u0600-\u06FF0-9\s]", " ", name_ar)) if w]
    filtered = [w[2:] if w.startswith("ال") and len(w) > 3 else w for w in words]
    if len(filtered) >= 2:
        return (filtered[0][0] + filtered[1][0]).upper()
    if filtered:
        return filtered[0][:2]
    return "مص"


def make_initials_en(name_en: str) -> str:
    words = [w for w in re.split(r"[^A-Za-z0-9]+", name_en) if w and w.lower() not in ("el", "al", "the", "of", "and", "in", "for")]
    if len(words) >= 2:
        return (words[0][0] + words[1][0]).upper()
    if words:
        return words[0][:3].upper()
    return "MS"


def contrast_text_color(hex_color: str) -> str:
    h = hex_color.lstrip("#")
    if len(h) != 6:
        return "#FFFFFF"
    r, g, b = int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)
    lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
    return "#111827" if lum > 0.62 else "#FFFFFF"


def slugify_id(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")
    return s[:42] if s else ""


def fetch_osm_egypt_brands(max_new: int = 800) -> list:
    discovered = []
    seen_names = set()
    for region_name, s, w, n, e in OSM_REGIONS:
        if len(discovered) >= max_new:
            break
        query = (
            f"[out:json][timeout:30];"
            f"("
            f"nwr[\"brand\"]({s},{w},{n},{e});"
            f"nwr[\"shop\"][\"name:ar\"][\"name:en\"]({s},{w},{n},{e});"
            f"nwr[\"amenity\"~\"restaurant|fast_food|cafe|pharmacy|hospital|clinic|bank|fuel\"][\"name:ar\"][\"name:en\"]({s},{w},{n},{e});"
            f");out tags 1200;"
        )
        try:
            req = urllib.request.Request(
                "https://overpass-api.de/api/interpreter",
                data=urllib.parse.urlencode({"data": query}).encode("utf-8"),
                headers={"User-Agent": "MasroofCatalogExpander/2.0"},
            )
            with urllib.request.urlopen(req, timeout=35) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except Exception as exc:
            print(f"  [OSM] Skipped {region_name}: {exc}")
            continue

        for el in data.get("elements", []):
            tags = el.get("tags") or {}
            name_ar = (tags.get("brand:ar") or tags.get("name:ar") or "").strip()
            name_en = (tags.get("brand:en") or tags.get("name:en") or tags.get("brand") or "").strip()
            if not name_ar or not name_en:
                continue
            if not re.search(r"[A-Za-z]", name_en) or not re.search(r"[\u0600-\u06FF]", name_ar):
                continue
            norm_key = name_en.lower().strip()
            if norm_key in seen_names or len(norm_key) < 3:
                continue
            seen_names.add(norm_key)

            raw_kind = tags.get("shop") or tags.get("amenity") or tags.get("leisure") or "supermarket"
            cat, icon, color = OSM_TAG_MAP.get(raw_kind, ("shopping_fashion", "store", "#334155"))
            bid = slugify_id(name_en)
            if not bid or len(bid) < 3:
                continue

            website = (tags.get("website") or tags.get("contact:website") or "").strip()
            doms = []
            if website:
                host = urllib.parse.urlparse(website if "://" in website else "https://" + website).netloc.lower().lstrip("www.")
                if host and "." in host and "facebook.com" not in host and "instagram.com" not in host:
                    doms.append(host)

            fb = (tags.get("contact:facebook") or "").strip()
            fb_handle = None
            if fb:
                m = re.search(r"facebook\.com/([A-Za-z0-9._-]+)", fb)
                fb_handle = m.group(1) if m else (fb.strip("@/") if "/" not in fb else None)

            ig = (tags.get("contact:instagram") or "").strip()
            ig_handle = None
            if ig:
                m = re.search(r"instagram\.com/([A-Za-z0-9._]+)", ig)
                ig_handle = m.group(1) if m else (ig.strip("@/") if "/" not in ig else None)

            wikidata_qid = (tags.get("brand:wikidata") or tags.get("wikidata") or "").strip() or None
            discovered.append({
                "id": bid,
                "name_ar": name_ar,
                "name_en": name_en,
                "category": cat,
                "fallback_icon": icon,
                "brand_color": color,
                "keywords": list(dict.fromkeys([name_ar, name_en.lower()])),
                "domains": doms,
                "wiki_en": None,
                "wikidata_qid": wikidata_qid,
                "fb_handle": fb_handle,
                "ig_handle": ig_handle,
                "snap_handle": None,
            })
            if len(discovered) >= max_new:
                break
    return discovered


def infer_social_handles_for_existing(brand_entry: dict) -> None:
    doms = brand_entry.get("domains") or []
    if doms and not brand_entry.get("fb_handle") and not brand_entry.get("ig_handle"):
        stem = doms[0].lower().lstrip("www.").split(".")[0]
        if len(stem) >= 4 and stem not in ("egypt", "shop", "store", "online", "group"):
            brand_entry.setdefault("candidate_handles", [stem, stem + "egypt", stem + ".eg"])


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    parent_assets = os.path.abspath(os.path.join(here, "..", "assets"))
    default_merchants = (
        os.path.join(parent_assets, "egypt_merchants.json")
        if os.path.isfile(os.path.join(parent_assets, "egypt_merchants.json"))
        else os.path.join(here, "egypt_merchants.json")
    )
    default_manifest = os.path.join(here, "brand_domains_412.json")

    ap = argparse.ArgumentParser(description="Expand Masroof Egypt merchants & logo manifest additively")
    ap.add_argument("--merchants-json", default=default_merchants)
    ap.add_argument("--manifest-json", default=default_manifest)
    ap.add_argument("--fetch-osm", action="store_true", help="Also discover real Egyptian brands live from OpenStreetMap")
    ap.add_argument("--osm-limit", type=int, default=600, help="Max new brands to pull from OpenStreetMap")
    args = ap.parse_args()

    merchants_doc = json.load(open(args.merchants_json, "r", encoding="utf-8"))
    manifest_doc = json.load(open(args.manifest_json, "r", encoding="utf-8"))

    cats = merchants_doc.setdefault("categories", {})
    for cid, cmeta in EXTRA_CATEGORIES.items():
        if cid not in cats:
            cats[cid] = cmeta

    existing_m_ids = {m["id"] for m in merchants_doc.get("merchants", [])}
    existing_b_by_id = {b["id"]: b for b in manifest_doc.get("brands", [])}
    existing_names_norm = set()
    for m in merchants_doc.get("merchants", []):
        existing_names_norm.add(m.get("name_ar", "").strip().lower())
        existing_names_norm.add(m.get("name_en", "").strip().lower())

    added_curated = 0
    for row in CURATED_NEW_BRANDS:
        bid, ar, en, cat, kws, color, doms, wiki_en, fb, ig, snap = row
        if bid in existing_b_by_id:
            b_obj = existing_b_by_id[bid]
            for d in doms:
                if d not in b_obj.setdefault("domains", []):
                    b_obj["domains"].append(d)
            if fb and not b_obj.get("fb_handle"):
                b_obj["fb_handle"] = fb
            if ig and not b_obj.get("ig_handle"):
                b_obj["ig_handle"] = ig
            if snap and not b_obj.get("snap_handle"):
                b_obj["snap_handle"] = snap
            continue

        if bid in existing_m_ids or ar.strip().lower() in existing_names_norm or en.strip().lower() in existing_names_norm:
            continue

        default_icon = cats.get(cat, {}).get("default_icon", "store")
        merchants_doc["merchants"].append({
            "id": bid,
            "name_ar": ar,
            "name_en": en,
            "category": cat,
            "keywords": kws,
            "brand_color": color,
            "text_color": contrast_text_color(color),
            "initials_ar": make_initials_ar(ar),
            "initials_en": make_initials_en(en),
            "logo_path": f"assets/logos/{bid}.png",
            "fallback_icon": default_icon,
        })
        existing_m_ids.add(bid)
        existing_names_norm.add(ar.strip().lower())
        existing_names_norm.add(en.strip().lower())

        b_entry = {
            "id": bid,
            "name_en": en,
            "name_ar": ar,
            "category": cat,
            "filename": f"{bid}.png",
            "domains": doms,
            "wiki_en": wiki_en,
            "fb_handle": fb,
            "ig_handle": ig,
            "snap_handle": snap,
        }
        infer_social_handles_for_existing(b_entry)
        manifest_doc["brands"].append(b_entry)
        existing_b_by_id[bid] = b_entry
        added_curated += 1

    added_osm = 0
    if args.fetch_osm:
        print(f"Querying OpenStreetMap Overpass API across Egypt (up to {args.osm_limit} new brands)...")
        osm_items = fetch_osm_egypt_brands(max_new=args.osm_limit)
        for item in osm_items:
            bid = item["id"]
            ar = item["name_ar"]
            en = item["name_en"]
            if bid in existing_m_ids or ar.lower() in existing_names_norm or en.lower() in existing_names_norm:
                continue
            merchants_doc["merchants"].append({
                "id": bid,
                "name_ar": ar,
                "name_en": en,
                "category": item["category"],
                "keywords": item["keywords"],
                "brand_color": item["brand_color"],
                "text_color": contrast_text_color(item["brand_color"]),
                "initials_ar": make_initials_ar(ar),
                "initials_en": make_initials_en(en),
                "logo_path": f"assets/logos/{bid}.png",
                "fallback_icon": item["fallback_icon"],
            })
            b_entry = {
                "id": bid,
                "name_en": en,
                "name_ar": ar,
                "category": item["category"],
                "filename": f"{bid}.png",
                "domains": item["domains"],
                "wiki_en": item["wiki_en"],
                "wikidata_qid": item.get("wikidata_qid"),
                "fb_handle": item["fb_handle"],
                "ig_handle": item["ig_handle"],
                "snap_handle": item["snap_handle"],
            }
            infer_social_handles_for_existing(b_entry)
            manifest_doc["brands"].append(b_entry)
            existing_m_ids.add(bid)
            existing_b_by_id[bid] = b_entry
            existing_names_norm.add(ar.lower())
            existing_names_norm.add(en.lower())
            added_osm += 1

    for b_entry in manifest_doc["brands"]:
        infer_social_handles_for_existing(b_entry)

    merchants_doc["schema_version"] = "1.3.0"
    manifest_doc["version"] = "1.3.0"

    with open(args.merchants_json, "w", encoding="utf-8") as f:
        json.dump(merchants_doc, f, ensure_ascii=False, indent=2)
    with open(args.manifest_json, "w", encoding="utf-8") as f:
        json.dump(manifest_doc, f, ensure_ascii=False, indent=2)

    print(
        f"Success! Added {added_curated} curated brands + {added_osm} OSM brands.\n"
        f"Total merchants in {os.path.basename(args.merchants_json)}: {len(merchants_doc['merchants'])}\n"
        f"Total manifest entries in {os.path.basename(args.manifest_json)}: {len(manifest_doc['brands'])}"
    )


if __name__ == "__main__":
    main()
