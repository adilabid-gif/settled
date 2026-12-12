/* Ada: languages (English, Arabic, Urdu, French, Turkish).
 *
 * How it works: the app writes its screens in English. This file swaps English text for the chosen
 * language as it appears on the page (text, placeholders, aria-labels, titles), and keeps the
 * English so you can switch back. Campaign names and anything marked translate="no" are left alone.
 * Arabic Qur'an text is never touched; in other languages the English verse translation is hidden
 * and only the Arabic and its reference are shown.
 *
 * Translations: first drafts. Please have a native speaker check each language before launch,
 * especially the fiqh notes. Religious terms follow common local usage (e.g. Urdu: زکوٰۃ, صدقۂ فطر,
 * فدیہ, کفارہ; Turkish: Zekât, Fitre, Fidye, Kefaret).
 */
(function (root) {
  'use strict';

  const LANGS = {
    en: { name: 'English', dir: 'ltr', locale: 'en-GB' },
    ar: { name: 'العربية', dir: 'rtl', locale: 'ar-u-nu-latn' },
    ur: { name: 'اردو', dir: 'rtl', locale: 'ur-PK-u-nu-latn' },
    fr: { name: 'Français', dir: 'ltr', locale: 'fr-FR' },
    tr: { name: 'Türkçe', dir: 'ltr', locale: 'tr-TR' },
  };
  const ORDER = ['en', 'ar', 'ur', 'fr', 'tr'];
  const IDX = { ar: 0, ur: 1, fr: 2, tr: 3 };
  const KEY = 'ada.lang';

  // ---------- plural helpers ----------
  const n_ = (x) => parseInt(String(x).replace(/[^\d]/g, ''), 10) || 0;
  function ar(n, one, two, few, many) {
    const k = n_(n);
    if (k === 1) return one;
    if (k === 2) return two;
    const h = k % 100;
    return `${n} ${h >= 3 && h <= 10 ? few : many}`;
  }
  const fr = (n, s, p) => `${n} ${n_(n) > 1 ? p : s}`;
  const dt = (x) => { const d = new Date(x); return isNaN(d) ? x : d.toLocaleDateString(LANGS[lang].locale, { day: 'numeric', month: 'short', year: 'numeric' }); };
  const ur = (n, s, p) => `${n} ${n_(n) === 1 ? s : p}`;

  // ---------- exact phrases: English -> [ar, ur, fr, tr] ----------
  const D = {
    // header, steps, start
    'Hide amounts': ['إخفاء المبالغ', 'رقم چھپائیں', 'Masquer les montants', 'Tutarları gizle'],
    'Show amounts': ['إظهار المبالغ', 'رقم دکھائیں', 'Afficher les montants', 'Tutarları göster'],
    'Tell Ada': ['أخبر Ada', 'Ada کو بتائیں', 'Parlez à Ada', 'Ada’ya anlatın'],
    'Your plan': ['خطتك', 'آپ کا منصوبہ', 'Votre plan', 'Planınız'],
    'Give': ['تبرّع', 'عطیہ دیں', 'Donner', 'Bağış yap'],
    'Ramadan 1448 · Zakat · Zakat al-Fitr · missed fasts': ['رمضان 1448 · الزكاة · زكاة الفطر · الصيام الفائت', 'رمضان 1448 · زکوٰۃ · صدقۂ فطر · چھوٹے ہوئے روزے', 'Ramadan 1448 · Zakat · Zakat al-Fitr · jeûnes manqués', 'Ramazan 1448 · Zekât · Fitre · kaçırılan oruçlar'],
    'Tell Ada what you have.': ['أخبر Ada بما تملك.', 'Ada کو بتائیں آپ کے پاس کیا ہے۔', 'Dites à Ada ce que vous possédez.', 'Ada’ya neyiniz olduğunu söyleyin.'],
    'Ada does the rest.': ['وستتولى Ada الباقي.', 'باقی کام Ada کرے گی۔', 'Ada s’occupe du reste.', 'Gerisini Ada halleder.'],
    'Ada works out what you owe, picks trusted LaunchGood campaigns, and spreads your giving over the last 10 nights.': ['تحسب Ada ما عليك، وتختار حملات موثوقة على LaunchGood، وتوزّع عطاءك على الليالي العشر الأواخر.', 'Ada حساب لگاتی ہے کہ آپ پر کیا واجب ہے، LaunchGood کی قابلِ اعتماد مہمات چنتی ہے، اور آپ کا عطیہ آخری دس راتوں میں تقسیم کرتی ہے۔', 'Ada calcule ce que vous devez, choisit des campagnes LaunchGood de confiance et répartit vos dons sur les 10 dernières nuits.', 'Ada borcunuzu hesaplar, güvenilir LaunchGood kampanyalarını seçer ve bağışınızı son 10 geceye yayar.'],
    'Al-Baqarah 2:185': ['البقرة 2:185', 'البقرہ 2:185', 'Al-Baqara 2:185', 'Bakara 2:185'],
    'Al-Baqarah 2:274': ['البقرة 2:274', 'البقرہ 2:274', 'Al-Baqara 2:274', 'Bakara 2:274'],
    'About a minute': ['دقيقة تقريبًا', 'تقریباً ایک منٹ', 'Environ une minute', 'Yaklaşık bir dakika'],
    'No account': ['بلا حساب', 'اکاؤنٹ کی ضرورت نہیں', 'Sans compte', 'Hesap gerekmez'],
    'Stays on this phone': ['تبقى على هذا الهاتف', 'اسی فون پر رہتا ہے', 'Reste sur ce téléphone', 'Bu telefonda kalır'],
    'Say it in your own words': ['قلها بكلماتك', 'اپنے الفاظ میں بتائیں', 'Dites-le avec vos mots', 'Kendi sözlerinizle anlatın'],
    'Work it out': ['احسبها', 'حساب لگائیں', 'Calculer', 'Hesapla'],
    'Tap the mic and speak, or type. English for now.': ['اضغط على الميكروفون وتحدث، أو اكتب. بالإنجليزية فقط حاليًا.', 'مائیک دبا کر بولیں یا لکھیں۔ فی الحال صرف انگریزی میں۔', 'Touchez le micro et parlez, ou écrivez. En anglais pour l’instant.', 'Mikrofona dokunup konuşun ya da yazın. Şimdilik yalnızca İngilizce.'],
    'Type it in. Speaking works in Chrome, Edge and Safari.': ['اكتبها بالإنجليزية. التحدث يعمل في Chrome وEdge وSafari.', 'انگریزی میں لکھیں۔ بولنا Chrome، Edge اور Safari میں چلتا ہے۔', 'Écrivez-le en anglais. La voix fonctionne dans Chrome, Edge et Safari.', 'İngilizce yazın. Sesle konuşma Chrome, Edge ve Safari’de çalışır.'],
    'Listening… tap the mic again when you’re done.': ['أستمع… اضغط على الميكروفون مرة أخرى عند الانتهاء.', 'سن رہی ہوں… ختم ہونے پر مائیک دوبارہ دبائیں۔', 'J’écoute… touchez à nouveau le micro quand vous avez fini.', 'Dinliyorum… bitince mikrofona tekrar dokunun.'],
    'Couldn’t start the microphone. Type instead.': ['تعذّر تشغيل الميكروفون. اكتب بدلًا من ذلك.', 'مائیک شروع نہیں ہو سکا۔ لکھ کر بتائیں۔', 'Impossible de démarrer le micro. Écrivez plutôt.', 'Mikrofon açılamadı. Yazarak deneyin.'],
    'Say or type a sentence first.': ['قل أو اكتب جملة أولًا.', 'پہلے کوئی جملہ بولیں یا لکھیں۔', 'Dites ou écrivez d’abord une phrase.', 'Önce bir cümle söyleyin ya da yazın.'],
    'Prefer to tap?': ['تفضّل الإجابة باللمس؟', 'ٹیپ کرنا پسند ہے؟', 'Vous préférez toucher ?', 'Dokunarak mı ilerlemek istersiniz?'],
    'Four quick answers. Skip anything that doesn’t apply.': ['أربع إجابات سريعة. تخطَّ ما لا ينطبق عليك.', 'چار مختصر جواب۔ جو لاگو نہ ہو اسے چھوڑ دیں۔', 'Quatre réponses rapides. Passez ce qui ne vous concerne pas.', 'Dört kısa cevap. Size uymayanları atlayın.'],
    'Savings and cash': ['المدخرات والنقد', 'بچت اور نقدی', 'Épargne et liquidités', 'Birikim ve nakit'],
    'Bank, cash at home, savings': ['البنك، النقد في البيت، المدخرات', 'بینک، گھر میں نقدی، بچت', 'Banque, espèces à la maison, épargne', 'Banka, evdeki nakit, birikim'],
    'Gold': ['الذهب', 'سونا', 'Or', 'Altın'],
    'Silver': ['الفضة', 'چاندی', 'Argent (métal)', 'Gümüş'],
    'Jewellery or coins. Leave empty if none.': ['حُليّ أو عملات. اتركه فارغًا إن لم يوجد.', 'زیورات یا سکے۔ نہ ہوں تو خالی چھوڑ دیں۔', 'Bijoux ou pièces. Laissez vide si vous n’en avez pas.', 'Takı ya da sikke. Yoksa boş bırakın.'],
    'grams': ['غرام', 'گرام', 'grammes', 'gram'],
    'tolas': ['تولة', 'تولہ', 'tolas', 'tola'],
    'People you pay Zakat al-Fitr for': ['عدد من تُخرج عنهم زكاة الفطر', 'جن افراد کا صدقۂ فطر آپ دیتے ہیں', 'Personnes pour qui vous payez la Zakat al-Fitr', 'Fitresini verdiğiniz kişiler'],
    'You, plus anyone you support, children too': ['أنت ومن تعولهم، والأطفال أيضًا', 'آپ خود اور جن کی آپ کفالت کرتے ہیں، بچوں سمیت', 'Vous et ceux que vous prenez en charge, enfants compris', 'Siz ve baktığınız herkes, çocuklar dahil'],
    'Missed fasts': ['الصيام الفائت', 'چھوٹے ہوئے روزے', 'Jeûnes manqués', 'Kaçırılan oruçlar'],
    'From this Ramadan or last. 0 if none.': ['من رمضان هذا أو الماضي. 0 إن لم يوجد.', 'اس رمضان یا پچھلے رمضان کے۔ نہ ہوں تو 0۔', 'De ce Ramadan ou du précédent. 0 si aucun.', 'Bu Ramazan’dan ya da geçen Ramazan’dan. Yoksa 0.'],
    'Illness, travel or period': ['مرض أو سفر أو حيض', 'بیماری، سفر یا ماہواری', 'Maladie, voyage ou règles', 'Hastalık, yolculuk ya da regl'],
    'Can’t make them up': ['لا أستطيع قضاءها', 'قضا نہیں رکھ سکتا/سکتی', 'Je ne peux pas les rattraper', 'Kaza edemiyorum'],
    'Pregnant or breastfeeding': ['حامل أو مرضع', 'حمل یا دودھ پلانا', 'Enceinte ou allaitante', 'Hamile ya da emziren'],
    'From last Ramadan, not made up': ['من رمضان الماضي ولم أقضها', 'پچھلے رمضان کے، قضا نہیں کیے', 'Du Ramadan dernier, non rattrapés', 'Geçen Ramazan’dan, kaza edilmemiş'],
    'Broke on purpose': ['أفطرت عمدًا', 'جان بوجھ کر توڑا', 'Rompu volontairement', 'Bilerek bozdum'],
    'Broke through intercourse': ['أفطرت بالجماع', 'جماع سے توڑا', 'Rompu par un rapport conjugal', 'Cinsel ilişkiyle bozdum'],
    'illness, travel or period': ['مرض أو سفر أو حيض', 'بیماری، سفر یا ماہواری', 'maladie, voyage ou règles', 'hastalık, yolculuk ya da regl'],
    'can’t make them up': ['لا أستطيع قضاءها', 'قضا ممکن نہیں', 'impossible à rattraper', 'kaza edilemez'],
    'pregnant or breastfeeding': ['حمل أو رضاعة', 'حمل یا دودھ پلانا', 'enceinte ou allaitante', 'hamile ya da emziren'],
    'from last Ramadan, not made up': ['من رمضان الماضي ولم تُقضَ', 'پچھلے رمضان کے، قضا نہیں ہوئے', 'du Ramadan dernier, non rattrapés', 'geçen Ramazan’dan, kaza edilmemiş'],
    'broke on purpose': ['أفطر عمدًا', 'جان بوجھ کر توڑا', 'rompu volontairement', 'bilerek bozuldu'],
    'broke through intercourse': ['أفطر بالجماع', 'جماع سے توڑا', 'rompu par un rapport conjugal', 'cinsel ilişkiyle bozuldu'],
    'Currency and school of thought': ['العملة والمذهب', 'کرنسی اور مسلک', 'Devise et école juridique', 'Para birimi ve mezhep'],
    'Currency': ['العملة', 'کرنسی', 'Devise', 'Para birimi'],
    'US dollar ($)': ['دولار أمريكي ($)', 'امریکی ڈالر ($)', 'Dollar américain ($)', 'ABD doları ($)'],
    'British pound (£)': ['جنيه إسترليني (£)', 'برطانوی پاؤنڈ (£)', 'Livre sterling (£)', 'İngiliz sterlini (£)'],
    'Euro (€)': ['يورو (€)', 'یورو (€)', 'Euro (€)', 'Euro (€)'],
    'Pakistani rupee (Rs)': ['روبية باكستانية (Rs)', 'پاکستانی روپیہ (Rs)', 'Roupie pakistanaise (Rs)', 'Pakistan rupisi (Rs)'],
    'US dollar': ['الدولار الأمريكي', 'امریکی ڈالر', 'Dollar américain', 'ABD doları'],
    'British pound': ['الجنيه الإسترليني', 'برطانوی پاؤنڈ', 'Livre sterling', 'İngiliz sterlini'],
    'Euro': ['اليورو', 'یورو', 'Euro', 'Euro'],
    'Pakistani rupee': ['الروبية الباكستانية', 'پاکستانی روپیہ', 'Roupie pakistanaise', 'Pakistan rupisi'],
    'School of thought': ['المذهب', 'مسلک', 'École juridique', 'Mezhep'],
    "I'm not sure (cautious)": ['لست متأكدًا (الأحوط)', 'یقین نہیں (احتیاط والا)', 'Je ne sais pas (prudent)', 'Emin değilim (ihtiyatlı)'],
    'Hanafi': ['حنفي', 'حنفی', 'Hanafite', 'Hanefî'],
    "Shafi'i": ['شافعي', 'شافعی', 'Chaféite', 'Şâfiî'],
    'Shafi’i': ['شافعي', 'شافعی', 'Chaféite', 'Şâfiî'],
    'Maliki': ['مالكي', 'مالکی', 'Malékite', 'Mâlikî'],
    'Hanbali': ['حنبلي', 'حنبلی', 'Hanbalite', 'Hanbelî'],
    'Unsure': ['غير متأكد', 'یقین نہیں', 'Pas sûr', 'Emin değil'],
    'Scholars differ on a few things, like whether gold you wear counts for Zakat. Not sure? Ada uses the cautious option.': ['يختلف العلماء في بعض المسائل، مثل زكاة الذهب الملبوس. لست متأكدًا؟ تأخذ Ada بالأحوط.', 'علما کا چند باتوں میں اختلاف ہے، جیسے پہنے ہوئے سونے پر زکوٰۃ۔ یقین نہیں؟ Ada احتیاط والا راستہ اختیار کرتی ہے۔', 'Les savants divergent sur quelques points, comme la Zakat sur l’or porté. Pas sûr ? Ada choisit l’option prudente.', 'Âlimler bazı konularda farklı görüşlerdedir; örneğin takılan altının zekâtı. Emin değil misiniz? Ada ihtiyatlı olanı seçer.'],
    'See my plan': ['اعرض خطتي', 'میرا منصوبہ دیکھیں', 'Voir mon plan', 'Planımı gör'],
    'Welcome back. Your plan is saved.': ['أهلًا بعودتك. خطتك محفوظة.', 'خوش آمدید۔ آپ کا منصوبہ محفوظ ہے۔', 'Bon retour. Votre plan est enregistré.', 'Tekrar hoş geldiniz. Planınız kayıtlı.'],
    'Open my plan': ['افتح خطتي', 'میرا منصوبہ کھولیں', 'Ouvrir mon plan', 'Planımı aç'],

    // owe
    'What I owe': ['ما عليّ', 'مجھ پر کیا واجب ہے', 'Ce que je dois', 'Borcum'],
    'Fill in what applies. Your total updates as you go.': ['املأ ما ينطبق عليك. يتحدّث المجموع تلقائيًا.', 'جو لاگو ہو بھریں۔ کل رقم ساتھ ساتھ بدلتی رہے گی۔', 'Remplissez ce qui s’applique. Le total se met à jour au fur et à mesure.', 'Size uyanları doldurun. Toplam siz yazdıkça güncellenir.'],
    'Zakat': ['الزكاة', 'زکوٰۃ', 'Zakat', 'Zekât'],
    "2.5% of what you own, once it has been above the nisab for a lunar year. Skip anything you don't have.": ['2.5% مما تملك، إذا بلغ النصاب وحال عليه حول قمري. تخطَّ ما لا تملكه.', 'آپ کی ملکیت کا 2.5%، جب وہ ایک قمری سال تک نصاب سے زیادہ رہے۔ جو آپ کے پاس نہیں اسے چھوڑ دیں۔', '2,5 % de ce que vous possédez, une fois au-dessus du nisab pendant une année lunaire. Passez ce que vous n’avez pas.', 'Nisabın üzerinde bir kamerî yıl kalan malınızın %2,5’i. Olmayanları atlayın.'],
    'Cash and savings': ['النقد والمدخرات', 'نقدی اور بچت', 'Liquidités et épargne', 'Nakit ve birikim'],
    'Cash and bank accounts': ['النقد والحسابات البنكية', 'نقدی اور بینک اکاؤنٹس', 'Espèces et comptes bancaires', 'Nakit ve banka hesapları'],
    'Cash and bank savings': ['النقد والمدخرات البنكية', 'نقدی اور بینک بچت', 'Espèces et épargne bancaire', 'Nakit ve banka birikimi'],
    'Money owed to you that you expect back': ['ديون لك تتوقع استردادها', 'آپ کا قرض جو واپس ملنے کی امید ہے', 'Argent qu’on vous doit et que vous comptez récupérer', 'Geri almayı beklediğiniz alacaklar'],
    'Money owed to you (likely to be repaid)': ['ديون لك (يُرجّح سدادها)', 'آپ کا قرض (واپسی متوقع)', 'Argent qu’on vous doit (sans doute remboursé)', 'Alacaklar (geri ödenmesi muhtemel)'],
    'Money owed to you': ['ديون لك', 'دوسروں پر آپ کا قرض', 'Argent qu’on vous doit', 'Alacaklar'],
    'Gold and silver': ['الذهب والفضة', 'سونا اور چاندی', 'Or et argent', 'Altın ve gümüş'],
    "Enter the weight and karat. It's usually stamped on the item: 24, 22, 21, 18 or 14.": ['أدخل الوزن والعيار. غالبًا ما يكون مختومًا على القطعة: 24 أو 22 أو 21 أو 18 أو 14.', 'وزن اور قیراط لکھیں۔ یہ عام طور پر زیور پر لکھا ہوتا ہے: 24، 22، 21، 18 یا 14۔', 'Indiquez le poids et le carat. Il est souvent gravé sur l’objet : 24, 22, 21, 18 ou 14.', 'Ağırlığı ve ayarı girin. Genelde üzerinde yazar: 24, 22, 21, 18 ya da 14.'],
    '+ Add a gold item': ['+ أضف قطعة ذهب', '+ سونے کی چیز شامل کریں', '+ Ajouter un objet en or', '+ Altın ekle'],
    'Silver you own (grams)': ['الفضة التي تملكها (غرام)', 'آپ کی چاندی (گرام)', 'Argent que vous possédez (grammes)', 'Gümüşünüz (gram)'],
    'Investments': ['الاستثمارات', 'سرمایہ کاری', 'Investissements', 'Yatırımlar'],
    "Shares and funds, today's value": ['الأسهم والصناديق، بقيمة اليوم', 'حصص اور فنڈز، آج کی قیمت', 'Actions et fonds, valeur du jour', 'Hisse ve fonlar, bugünkü değer'],
    'Shares are held': ['الغرض من الأسهم', 'حصص رکھنے کا مقصد', 'Actions détenues', 'Hisseler'],
    "To trade, or I'm not sure (full value)": ['للمتاجرة، أو لست متأكدًا (القيمة كاملة)', 'تجارت کے لیے، یا یقین نہیں (پوری قیمت)', 'Pour le négoce, ou je ne sais pas (valeur entière)', 'Alım satım için ya da emin değilim (tam değer)'],
    'Long term (30% of value)': ['طويلة الأجل (30% من القيمة)', 'طویل مدت (قیمت کا 30%)', 'Long terme (30 % de la valeur)', 'Uzun vadeli (değerin %30’u)'],
    'Shares and funds (30% of value, long-term)': ['الأسهم والصناديق (30% من القيمة، طويلة الأجل)', 'حصص اور فنڈز (قیمت کا 30%، طویل مدت)', 'Actions et fonds (30 % de la valeur, long terme)', 'Hisse ve fonlar (değerin %30’u, uzun vadeli)'],
    'Retirement: 401(k), IRA, pension': ['التقاعد: 401(k)، IRA، معاش', 'ریٹائرمنٹ: 401(k)، IRA، پنشن', 'Retraite : 401(k), IRA, pension', 'Emeklilik: 401(k), IRA, emeklilik fonu'],
    'Retirement accounts': ['حسابات التقاعد', 'ریٹائرمنٹ اکاؤنٹس', 'Comptes de retraite', 'Emeklilik hesapları'],
    'Count retirement as': ['احسب التقاعد على أنه', 'ریٹائرمنٹ کو یوں گنیں', 'Compter la retraite comme', 'Emekliliği şöyle say'],
    'What I could take out today': ['ما يمكنني سحبه اليوم', 'جو آج نکال سکتا ہوں', 'Ce que je pourrais retirer aujourd’hui', 'Bugün çekebileceğim tutar'],
    'The full balance': ['الرصيد كاملًا', 'پورا بیلنس', 'Le solde total', 'Tüm bakiye'],
    'Nothing until I can access it': ['لا شيء حتى أستطيع الوصول إليه', 'جب تک رسائی نہ ہو، کچھ نہیں', 'Rien tant que je n’y ai pas accès', 'Erişene kadar hiçbir şey'],
    'Penalty and tax if you took it out today': ['الغرامة والضريبة لو سحبته اليوم', 'آج نکالنے پر جرمانہ اور ٹیکس', 'Pénalité et impôt si vous retiriez aujourd’hui', 'Bugün çekerseniz ceza ve vergi'],
    'Crypto': ['العملات المشفّرة', 'کرپٹو', 'Crypto', 'Kripto'],
    'Business stock for sale': ['بضاعة تجارية معروضة للبيع', 'فروخت کے لیے کاروباری مال', 'Stock commercial à vendre', 'Satılık ticari mal'],
    'Business stock': ['بضاعة تجارية', 'کاروباری مال', 'Stock commercial', 'Ticari mal'],
    'What you owe others': ['ما عليك للآخرين', 'دوسروں کا قرض', 'Ce que vous devez à d’autres', 'Başkalarına borçlarınız'],
    "Debts due now: this month's bills, credit card balance, loan payment due": ['ديون مستحقة الآن: فواتير هذا الشهر، رصيد البطاقة الائتمانية، قسط القرض المستحق', 'ابھی واجب قرض: اس مہینے کے بل، کریڈٹ کارڈ بیلنس، قرض کی واجب قسط', 'Dettes exigibles : factures du mois, solde de carte de crédit, échéance de prêt', 'Şimdi ödenecek borçlar: bu ayın faturaları, kredi kartı borcu, vadesi gelen kredi taksiti'],
    "My wealth hasn't been above the nisab for a full lunar year yet": ['لم يحُل الحول القمري على مالي فوق النصاب بعد', 'میری دولت ابھی پورا قمری سال نصاب سے اوپر نہیں رہی', 'Mes biens ne sont pas encore restés au-dessus du nisab une année lunaire entière', 'Malım henüz tam bir kamerî yıl nisabın üzerinde kalmadı'],
    'What’s a lunar year here?': ['ما المقصود بالحول القمري؟', 'یہاں قمری سال سے کیا مراد ہے؟', 'Qu’est-ce que l’année lunaire ici ?', 'Kamerî yıl ne demek?'],
    'Zakat is due once your wealth has stayed above the nisab for one Islamic (lunar) year, called the hawl. Most people simply pick a date, like 1 Ramadan, and pay every year on it.': ['تجب الزكاة إذا بقي مالك فوق النصاب سنة هجرية (قمرية) كاملة، وتُسمّى الحول. يختار أكثر الناس تاريخًا ثابتًا، مثل 1 رمضان، ويزكّون فيه كل عام.', 'زکوٰۃ تب واجب ہوتی ہے جب آپ کی دولت ایک اسلامی (قمری) سال تک نصاب سے اوپر رہے، اسے حول کہتے ہیں۔ زیادہ تر لوگ ایک تاریخ، جیسے یکم رمضان، چن لیتے ہیں اور ہر سال اسی دن ادا کرتے ہیں۔', 'La Zakat est due quand vos biens restent au-dessus du nisab pendant une année islamique (lunaire), appelée le hawl. La plupart choisissent une date, comme le 1er Ramadan, et paient chaque année à cette date.', 'Zekât, malınız bir hicrî (kamerî) yıl boyunca nisabın üzerinde kalınca farz olur; buna havl denir. Çoğu kişi 1 Ramazan gibi bir tarih seçer ve her yıl o gün öder.'],
    'What is the nisab?': ['ما هو النصاب؟', 'نصاب کیا ہے؟', 'Qu’est-ce que le nisab ?', 'Nisap nedir?'],
    "The nisab is the minimum wealth before Zakat is due. It's the value of 85 g of gold or 612 g of silver. Many scholars use silver, because it's lower and so more people give to those in need. If what you own is below it, no Zakat is due.": ['النصاب هو الحد الأدنى من المال الذي تجب فيه الزكاة، وهو قيمة 85 غرامًا من الذهب أو 612 غرامًا من الفضة. يأخذ كثير من العلماء بنصاب الفضة لأنه أقل، فيعطي عدد أكبر من الناس للمحتاجين. إذا كان ما تملكه أقل منه فلا زكاة عليك.', 'نصاب وہ کم از کم دولت ہے جس پر زکوٰۃ واجب ہوتی ہے۔ یہ 85 گرام سونے یا 612 گرام چاندی کی قیمت ہے۔ بہت سے علما چاندی کا نصاب لیتے ہیں کیونکہ یہ کم ہے اور اس سے زیادہ لوگ ضرورت مندوں کو دیتے ہیں۔ اگر آپ کی ملکیت اس سے کم ہے تو زکوٰۃ واجب نہیں۔', 'Le nisab est le seuil de richesse à partir duquel la Zakat est due : la valeur de 85 g d’or ou de 612 g d’argent. Beaucoup de savants retiennent l’argent, plus bas, pour que davantage de gens donnent aux nécessiteux. En dessous, aucune Zakat n’est due.', 'Nisap, zekâtın farz olduğu en düşük servettir: 85 g altın ya da 612 g gümüş değeri. Birçok âlim daha düşük olduğu için gümüşü esas alır; böylece daha çok kişi ihtiyaç sahiplerine verir. Malınız bunun altındaysa zekât gerekmez.'],
    'Zakat al-Fitr': ['زكاة الفطر', 'صدقۂ فطر', 'Zakat al-Fitr', 'Fitre'],
    'A set amount for each person in your household, so everyone can celebrate Eid.': ['مبلغ محدد عن كل فرد في أسرتك، ليفرح الجميع بالعيد.', 'گھر کے ہر فرد کی طرف سے مقررہ رقم، تاکہ سب عید منا سکیں۔', 'Un montant fixe par personne du foyer, pour que tous puissent fêter l’Aïd.', 'Hanenizdeki her kişi için belli bir miktar; herkes bayramı kutlayabilsin diye.'],
    'people ×': ['أشخاص ×', 'افراد ×', 'personnes ×', 'kişi ×'],
    'Who do I count?': ['مَن أحسب؟', 'کس کس کو گنوں؟', 'Qui dois-je compter ?', 'Kimleri saymalıyım?'],
    'Everyone you support, including children and anyone born before Eid. Give it before the Eid prayer so it reaches people in time. Many give it early in the last 10 nights.': ['كل من تعولهم، ومنهم الأطفال ومن يولد قبل العيد. أخرجها قبل صلاة العيد لتصل إلى المحتاجين في وقتها. يخرجها كثيرون مبكرًا في العشر الأواخر.', 'جن کی آپ کفالت کرتے ہیں، بچوں اور عید سے پہلے پیدا ہونے والوں سمیت۔ عید کی نماز سے پہلے ادا کریں تاکہ وقت پر پہنچ جائے۔ بہت سے لوگ آخری دس راتوں میں ہی ادا کر دیتے ہیں۔', 'Toutes les personnes à votre charge, y compris les enfants et tout bébé né avant l’Aïd. Donnez-la avant la prière de l’Aïd pour qu’elle arrive à temps. Beaucoup la donnent tôt, pendant les 10 dernières nuits.', 'Baktığınız herkes; çocuklar ve bayramdan önce doğanlar dahil. Zamanında ulaşması için bayram namazından önce verin. Birçok kişi son 10 gecede erkenden verir.'],
    "Tell us how many days and why. We'll tell you whether to make them up, pay Fidya or do Kaffarah.": ['أخبرنا بعدد الأيام والسبب، وسنخبرك هل تقضيها أم تدفع فدية أم تؤدي كفارة.', 'بتائیں کتنے دن اور کیوں۔ ہم بتائیں گے کہ قضا رکھیں، فدیہ دیں یا کفارہ ادا کریں۔', 'Indiquez combien de jours et pourquoi. Nous vous dirons s’il faut les rattraper, payer la Fidya ou faire la Kaffara.', 'Kaç gün ve neden olduğunu yazın. Kaza mı, fidye mi, kefaret mi gerektiğini söyleyelim.'],
    'Days': ['الأيام', 'دن', 'Jours', 'Gün'],
    'Why did you miss them?': ['لماذا فاتتك؟', 'کیوں چھوٹے؟', 'Pourquoi les avez-vous manqués ?', 'Neden kaçırdınız?'],
    'Add': ['أضف', 'شامل کریں', 'Ajouter', 'Ekle'],
    'Fidya or Kaffarah?': ['فدية أم كفارة؟', 'فدیہ یا کفارہ؟', 'Fidya ou Kaffara ?', 'Fidye mi kefaret mi?'],
    'Fidya': ['الفدية', 'فدیہ', 'Fidya', 'Fidye'],
    'is for fasts you can’t ever make up, like long-term illness or old age: feed one person for each day.': ['لصيام لا يمكنك قضاؤه أبدًا، كالمرض المزمن أو الكِبَر: إطعام مسكين عن كل يوم.', 'ان روزوں کے لیے ہے جن کی قضا کبھی ممکن نہ ہو، جیسے لمبی بیماری یا بڑھاپا: ہر دن کے بدلے ایک مسکین کو کھانا۔', 'concerne les jeûnes que vous ne pourrez jamais rattraper, comme une maladie durable ou la vieillesse : nourrir une personne par jour.', 'hiç kaza edemeyeceğiniz oruçlar içindir; örneğin kronik hastalık ya da yaşlılık: her gün için bir kişiyi doyurmak.'],
    'Kaffarah': ['الكفارة', 'کفارہ', 'Kaffara', 'Kefaret'],
    'is for breaking a fast on purpose: fast 60 days in a row, or feed 60 people if you truly can’t. Fasts you missed for a reason that passed, like travel or illness, are simply made up.': ['لمن أفطر عمدًا: صيام 60 يومًا متتابعة، أو إطعام 60 مسكينًا لمن عجز حقًا. أما ما فاتك لعذر زال، كالسفر أو المرض، فيُقضى فقط.', 'جان بوجھ کر روزہ توڑنے پر ہے: لگاتار 60 روزے، یا اگر واقعی نہ رکھ سکیں تو 60 مسکینوں کو کھانا۔ جو روزے کسی عارضی وجہ سے چھوٹے، جیسے سفر یا بیماری، ان کی صرف قضا ہے۔', 'concerne le jeûne rompu volontairement : jeûner 60 jours d’affilée, ou nourrir 60 personnes si vous ne le pouvez vraiment pas. Les jeûnes manqués pour une raison passagère, comme un voyage ou une maladie, se rattrapent simplement.', 'orucu bilerek bozmak içindir: art arda 60 gün oruç ya da gerçekten tutamıyorsanız 60 kişiyi doyurmak. Yolculuk veya hastalık gibi geçici bir sebeple kaçırılan oruçlar sadece kaza edilir.'],
    "Today's prices and amounts": ['أسعار اليوم والمبالغ', 'آج کی قیمتیں اور رقوم', 'Prix et montants du jour', 'Bugünkü fiyatlar ve tutarlar'],
    'Gold, per gram (24k)': ['الذهب، للغرام (عيار 24)', 'سونا، فی گرام (24 قیراط)', 'Or, par gramme (24 carats)', 'Altın, gram başı (24 ayar)'],
    'Silver, per gram': ['الفضة، للغرام', 'چاندی، فی گرام', 'Argent, par gramme', 'Gümüş, gram başı'],
    'Zakat al-Fitr, per person': ['زكاة الفطر، عن كل شخص', 'صدقۂ فطر، فی کس', 'Zakat al-Fitr, par personne', 'Fitre, kişi başı'],
    'Fidya, per day': ['الفدية، عن كل يوم', 'فدیہ، فی دن', 'Fidya, par jour', 'Fidye, gün başı'],
    'First day of Ramadan (expected)': ['أول يوم من رمضان (متوقع)', 'رمضان کا پہلا دن (متوقع)', 'Premier jour du Ramadan (prévu)', 'Ramazan’ın ilk günü (tahmini)'],
    'Eid al-Fitr (expected)': ['عيد الفطر (متوقع)', 'عید الفطر (متوقع)', 'Aïd al-Fitr (prévu)', 'Ramazan Bayramı (tahmini)'],
    'Weight (grams)': ['الوزن (غرام)', 'وزن (گرام)', 'Poids (grammes)', 'Ağırlık (gram)'],
    'Karat': ['العيار', 'قیراط', 'Carat', 'Ayar'],
    'I wear it': ['ألبسه', 'پہنتی/پہنتا ہوں', 'Je le porte', 'Takıyorum'],
    'Gold you wear is counted. Hanafi scholars count it; the other schools don’t if it’s worn regularly. Counting it is the cautious choice.': ['يُحتسب الذهب الملبوس. يحتسبه علماء الحنفية، ولا تحتسبه المذاهب الأخرى إذا كان يُلبس بانتظام. احتسابه هو الأحوط.', 'پہنا ہوا سونا شمار ہوتا ہے۔ حنفی علما اسے شمار کرتے ہیں؛ باقی مسالک باقاعدہ پہنے جانے والے زیور کو شمار نہیں کرتے۔ شمار کرنا احتیاط ہے۔', 'L’or porté est compté. Les savants hanafites le comptent ; les autres écoles non, s’il est porté régulièrement. Le compter est le choix prudent.', 'Takılan altın sayılır. Hanefî âlimler sayar; diğer mezhepler düzenli takılıyorsa saymaz. Saymak ihtiyatlı olanıdır.'],
    'Most common, better for the poor': ['الأكثر شيوعًا، وأنفع للفقراء', 'سب سے عام، غریبوں کے لیے بہتر', 'Le plus courant, meilleur pour les pauvres', 'En yaygın, yoksullar için daha iyi'],
    'Higher threshold': ['حدّ أعلى', 'زیادہ حد', 'Seuil plus élevé', 'Daha yüksek eşik'],
    'Illness I recovered from, travel, period or post-natal bleeding': ['مرض شُفيت منه، أو سفر، أو حيض، أو نفاس', 'بیماری جس سے صحت یاب ہو گئے، سفر، ماہواری یا نفاس', 'Maladie dont je suis guéri(e), voyage, règles ou lochies', 'İyileştiğim hastalık, yolculuk, regl ya da lohusalık'],
    'Long-term illness or old age — I can’t make them up': ['مرض مزمن أو كِبَر سن — لا أستطيع قضاءها', 'لمبی بیماری یا بڑھاپا — قضا نہیں رکھ سکتا/سکتی', 'Maladie durable ou vieillesse — je ne peux pas les rattraper', 'Kronik hastalık ya da yaşlılık — kaza edemiyorum'],
    'Last Ramadan’s missed fasts I didn’t make up in time': ['صيام فاتني من رمضان الماضي ولم أقضه في وقته', 'پچھلے رمضان کے روزے جن کی وقت پر قضا نہیں کی', 'Jeûnes du Ramadan dernier non rattrapés à temps', 'Geçen Ramazan’dan zamanında kaza etmediğim oruçlar'],
    'I broke a fast on purpose by eating or drinking': ['أفطرت عمدًا بالأكل أو الشرب', 'میں نے جان بوجھ کر کھا پی کر روزہ توڑا', 'J’ai rompu un jeûne volontairement en mangeant ou en buvant', 'Bilerek yiyip içerek orucu bozdum'],
    'I broke a fast through intercourse': ['أفطرت بالجماع', 'میں نے جماع سے روزہ توڑا', 'J’ai rompu un jeûne par un rapport conjugal', 'Cinsel ilişkiyle orucu bozdum'],
    'this is covered by the one Kaffarah above': ['وتشملها الكفارة الواحدة أعلاه', 'یہ اوپر والے ایک کفارے میں شامل ہے', 'ceci est couvert par la Kaffara ci-dessus', 'bu yukarıdaki tek kefarete dahildir'],
    'Nothing to do': ['لا شيء عليك', 'کچھ کرنا نہیں', 'Rien à faire', 'Yapılacak bir şey yok'],
    'Make-up fasts done': ['أيام القضاء المنجزة', 'قضا روزے مکمل', 'Jeûnes rattrapés', 'Tutulan kaza orucu'],
    'Kaffarah days fasted': ['أيام الكفارة المصومة', 'کفارے کے رکھے گئے روزے', 'Jours de Kaffara jeûnés', 'Tutulan kefaret günü'],
    'Nothing to pay.': ['لا شيء للدفع.', 'کچھ ادا نہیں کرنا۔', 'Rien à payer.', 'Ödenecek bir şey yok.'],
    'You fast instead: that’s what’s asked of you here.': ['بل تصوم: هذا هو المطلوب منك هنا.', 'اس کے بجائے روزے رکھیں: یہی آپ سے مطلوب ہے۔', 'Vous jeûnez à la place : c’est ce qui vous est demandé ici.', 'Bunun yerine oruç tutarsınız: sizden istenen budur.'],
    '← My plan': ['→ خطتي', '→ میرا منصوبہ', '← Mon plan', '← Planım'],
    'Done': ['تم', 'ہو گیا', 'Fait', 'Tamam'],
    'Already given': ['ما أعطيته سابقًا', 'پہلے دیا ہوا', 'Déjà donné', 'Daha önce verilen'],
    'Given some already, to family, your masjid or anywhere else? Add it here so you don’t pay twice. Nothing given yet? Just tap Continue.': ['هل أعطيت شيئًا من قبل، لأقاربك أو مسجدك أو غيرهم؟ أضفه هنا كي لا تدفع مرتين. لم تعطِ شيئًا بعد؟ اضغط «متابعة».', 'کچھ پہلے ہی دے چکے ہیں، خاندان، مسجد یا کہیں اور؟ یہاں شامل کریں تاکہ دو بار نہ دیں۔ ابھی کچھ نہیں دیا؟ بس «آگے» دبائیں۔', 'Déjà donné une partie, à la famille, à votre mosquée ou ailleurs ? Ajoutez-le ici pour ne pas payer deux fois. Rien donné ? Touchez Continuer.', 'Aileye, mescidinize ya da başka bir yere verdiniz mi? İki kez ödememek için buraya ekleyin. Henüz vermediyseniz Devam’a dokunun.'],
    'It was for': ['كان عن', 'یہ کس مد میں تھا', 'C’était pour', 'Neydi'],
    'Amount': ['المبلغ', 'رقم', 'Montant', 'Tutar'],
    'Given to': ['أُعطي إلى', 'کسے دیا', 'Donné à', 'Kime verildi'],
    'Family or someone I know': ['قريب أو شخص أعرفه', 'خاندان یا کوئی جاننے والا', 'Famille ou quelqu’un que je connais', 'Aile ya da tanıdığım biri'],
    'My masjid': ['مسجدي', 'میری مسجد', 'Ma mosquée', 'Mescidim'],
    'Another charity': ['جمعية خيرية أخرى', 'کوئی اور خیراتی ادارہ', 'Une autre association', 'Başka bir hayır kurumu'],
    "They can receive Zakat. For example, a relative in need who isn't your parent, child or spouse.": ['يجوز أن يأخذ الزكاة. مثل قريب محتاج ليس من والديك أو أولادك أو زوجك.', 'وہ زکوٰۃ لے سکتے ہیں۔ مثلاً کوئی ضرورت مند رشتہ دار جو آپ کے والدین، اولاد یا شریکِ حیات نہ ہو۔', 'Cette personne peut recevoir la Zakat. Par exemple, un proche dans le besoin qui n’est ni votre parent, ni votre enfant, ni votre conjoint.', 'Zekât alabilir. Örneğin anne-babanız, çocuğunuz ya da eşiniz olmayan muhtaç bir akraba.'],
    'Who can receive Zakat?': ['مَن يستحق الزكاة؟', 'زکوٰۃ کون لے سکتا ہے؟', 'Qui peut recevoir la Zakat ?', 'Zekâtı kim alabilir?'],
    "People in need, like the poor, those in debt and travellers in hardship. You can’t give Zakat to your parents, grandparents, children, grandchildren or spouse. If you’re not sure, leave the box unticked and we'll count it as general charity (Sadaqah).": ['المحتاجون، كالفقراء والغارمين وأبناء السبيل. لا يجوز إعطاء الزكاة لوالديك أو أجدادك أو أولادك أو أحفادك أو زوجك. إن لم تكن متأكدًا فاترك المربع فارغًا وسنحسبها صدقة عامة.', 'ضرورت مند لوگ، جیسے غریب، مقروض اور مشکل میں پھنسے مسافر۔ آپ اپنے والدین، دادا دادی/نانا نانی، اولاد، پوتے پوتیوں/نواسے نواسیوں یا شریکِ حیات کو زکوٰۃ نہیں دے سکتے۔ یقین نہ ہو تو خانہ خالی چھوڑ دیں، ہم اسے عام صدقہ شمار کریں گے۔', 'Les personnes dans le besoin, comme les pauvres, les endettés et les voyageurs en difficulté. Vous ne pouvez pas donner la Zakat à vos parents, grands-parents, enfants, petits-enfants ou conjoint. En cas de doute, laissez la case vide : nous la compterons comme aumône générale (Sadaqa).', 'İhtiyaç sahipleri; yoksullar, borçlular ve yolda kalmışlar gibi. Zekâtı anne-babanıza, dede-ninenize, çocuklarınıza, torunlarınıza ya da eşinize veremezsiniz. Emin değilseniz kutuyu boş bırakın; genel sadaka olarak sayarız.'],
    'Sadaqah': ['صدقة', 'صدقہ', 'Sadaqa', 'Sadaka'],

    // cart
    'Your giving cart': ['سلة عطائك', 'آپ کی عطیہ ٹوکری', 'Votre panier de dons', 'Bağış sepetiniz'],
    'Choose where your giving goes. Let us suggest campaigns, or browse and add your own.': ['اختر أين يذهب عطاؤك. دعنا نقترح حملات، أو تصفّح وأضف بنفسك.', 'چنیں آپ کا عطیہ کہاں جائے۔ ہم مہمات تجویز کریں یا خود دیکھ کر شامل کریں۔', 'Choisissez où vont vos dons. Laissez-nous suggérer des campagnes, ou parcourez et ajoutez les vôtres.', 'Bağışınızın nereye gideceğini seçin. Kampanya önermemize izin verin ya da kendiniz göz atıp ekleyin.'],
    'Suggest campaigns for me': ['اقترح لي حملات', 'میرے لیے مہمات تجویز کریں', 'Suggérez-moi des campagnes', 'Bana kampanya öner'],
    'What do you care about?': ['ما الذي يهمك؟', 'آپ کو کس چیز کی فکر ہے؟', 'Qu’est-ce qui vous tient à cœur ?', 'Neyi önemsiyorsunuz?'],
    'Suggest campaigns': ['اقترح حملات', 'مہمات تجویز کریں', 'Suggérer des campagnes', 'Kampanya öner'],
    'In your cart': ['في سلتك', 'آپ کی ٹوکری میں', 'Dans votre panier', 'Sepetinizde'],
    'Browse campaigns': ['تصفّح الحملات', 'مہمات دیکھیں', 'Parcourir les campagnes', 'Kampanyalara göz at'],
    'Zakat-eligible only': ['المؤهلة للزكاة فقط', 'صرف زکوٰۃ کی اہل', 'Éligibles à la Zakat uniquement', 'Yalnızca zekâta uygun'],
    'What does Zakat-eligible mean?': ['ماذا تعني «مؤهلة للزكاة»؟', 'زکوٰۃ کی اہل کا کیا مطلب؟', 'Que signifie « éligible à la Zakat » ?', 'Zekâta uygun ne demek?'],
    'LaunchGood has checked that these campaigns can accept Zakat. Ada only suggests them for your Zakat and Zakat al-Fitr. Feeding campaigns are suggested for Fidya and Kaffarah.': ['تحققت LaunchGood من أن هذه الحملات يجوز أن تستقبل الزكاة. لا تقترحها Ada إلا لزكاتك وزكاة الفطر. أما حملات الإطعام فتُقترح للفدية والكفارة.', 'LaunchGood نے جانچا ہے کہ یہ مہمات زکوٰۃ لے سکتی ہیں۔ Ada انہیں صرف آپ کی زکوٰۃ اور صدقۂ فطر کے لیے تجویز کرتی ہے۔ کھانا کھلانے کی مہمات فدیہ اور کفارہ کے لیے تجویز ہوتی ہیں۔', 'LaunchGood a vérifié que ces campagnes peuvent recevoir la Zakat. Ada ne les propose que pour votre Zakat et votre Zakat al-Fitr. Les campagnes alimentaires sont proposées pour la Fidya et la Kaffara.', 'LaunchGood bu kampanyaların zekât alabildiğini doğruladı. Ada bunları yalnızca zekât ve fitreniz için önerir. Fidye ve kefaret için gıda kampanyaları önerilir.'],
    'Show more': ['عرض المزيد', 'مزید دیکھیں', 'Voir plus', 'Daha fazla'],
    'Loading…': ['جارٍ التحميل…', 'لوڈ ہو رہا ہے…', 'Chargement…', 'Yükleniyor…'],
    'Zakat-verified': ['معتمدة للزكاة', 'زکوٰۃ کی تصدیق شدہ', 'Vérifiée Zakat', 'Zekât onaylı'],
    'Zakat-verified on LaunchGood': ['معتمدة للزكاة على LaunchGood', 'LaunchGood پر زکوٰۃ کی تصدیق شدہ', 'Vérifiée Zakat sur LaunchGood', 'LaunchGood’da zekât onaylı'],
    'Feeding campaign on LaunchGood': ['حملة إطعام على LaunchGood', 'LaunchGood پر کھانا کھلانے کی مہم', 'Campagne alimentaire sur LaunchGood', 'LaunchGood’da gıda kampanyası'],
    'Emergency appeal': ['نداء طارئ', 'ہنگامی اپیل', 'Appel d’urgence', 'Acil çağrı'],
    'In cart ✓ Add more': ['في السلة ✓ أضف المزيد', 'ٹوکری میں ✓ مزید شامل کریں', 'Dans le panier ✓ Ajouter encore', 'Sepette ✓ Daha ekle'],
    'View': ['عرض', 'دیکھیں', 'Voir', 'Gör'],
    'Add to cart': ['أضف إلى السلة', 'ٹوکری میں ڈالیں', 'Ajouter au panier', 'Sepete ekle'],
    'Food and water': ['الطعام والماء', 'کھانا اور پانی', 'Nourriture et eau', 'Gıda ve su'],
    'Education': ['التعليم', 'تعلیم', 'Éducation', 'Eğitim'],
    'Health': ['الصحة', 'صحت', 'Santé', 'Sağlık'],
    'Refugees': ['اللاجئون', 'پناہ گزین', 'Réfugiés', 'Mülteciler'],
    'Emergency relief': ['الإغاثة العاجلة', 'ہنگامی امداد', 'Aide d’urgence', 'Acil yardım'],
    'Masjid and community': ['المسجد والمجتمع', 'مسجد اور کمیونٹی', 'Mosquée et communauté', 'Mescit ve toplum'],
    'Women and widows': ['النساء والأرامل', 'خواتین اور بیوائیں', 'Femmes et veuves', 'Kadınlar ve dullar'],
    'Orphans': ['الأيتام', 'یتیم', 'Orphelins', 'Yetimler'],
    'Water': ['الماء', 'پانی', 'Eau', 'Su'],
    'All causes': ['كل القضايا', 'تمام مقاصد', 'Toutes les causes', 'Tüm alanlar'],
    'All places': ['كل الأماكن', 'تمام مقامات', 'Tous les lieux', 'Tüm yerler'],
    'Palestine': ['فلسطين', 'فلسطین', 'Palestine', 'Filistin'],
    'Gaza': ['غزة', 'غزہ', 'Gaza', 'Gazze'],
    'Sudan': ['السودان', 'سوڈان', 'Soudan', 'Sudan'],
    'Syria': ['سوريا', 'شام', 'Syrie', 'Suriye'],
    'Yemen': ['اليمن', 'یمن', 'Yémen', 'Yemen'],
    'Afghanistan': ['أفغانستان', 'افغانستان', 'Afghanistan', 'Afganistan'],
    'Pakistan': ['باكستان', 'پاکستان', 'Pakistan', 'Pakistan'],
    'Bangladesh': ['بنغلاديش', 'بنگلہ دیش', 'Bangladesh', 'Bangladeş'],
    'Somalia': ['الصومال', 'صومالیہ', 'Somalie', 'Somali'],
    'Lebanon': ['لبنان', 'لبنان', 'Liban', 'Lübnan'],
    'Myanmar': ['ميانمار', 'میانمار', 'Birmanie', 'Myanmar'],
    'Albania': ['ألبانيا', 'البانیہ', 'Albanie', 'Arnavutluk'],
    'Bosnia': ['البوسنة', 'بوسنیا', 'Bosnie', 'Bosna'],
    'Canada': ['كندا', 'کینیڈا', 'Canada', 'Kanada'],
    'Chad': ['تشاد', 'چاڈ', 'Tchad', 'Çad'],
    'Egypt': ['مصر', 'مصر', 'Égypte', 'Mısır'],
    'Ethiopia': ['إثيوبيا', 'ایتھوپیا', 'Éthiopie', 'Etiyopya'],
    'Gambia': ['غامبيا', 'گیمبیا', 'Gambie', 'Gambiya'],
    'Ghana': ['غانا', 'گھانا', 'Ghana', 'Gana'],
    'India': ['الهند', 'بھارت', 'Inde', 'Hindistan'],
    'Indonesia': ['إندونيسيا', 'انڈونیشیا', 'Indonésie', 'Endonezya'],
    'Iraq': ['العراق', 'عراق', 'Irak', 'Irak'],
    'Jordan': ['الأردن', 'اردن', 'Jordanie', 'Ürdün'],
    'Kenya': ['كينيا', 'کینیا', 'Kenya', 'Kenya'],
    'Libya': ['ليبيا', 'لیبیا', 'Libye', 'Libya'],
    'Malawi': ['ملاوي', 'ملاوی', 'Malawi', 'Malavi'],
    'Malaysia': ['ماليزيا', 'ملائیشیا', 'Malaisie', 'Malezya'],
    'Mali': ['مالي', 'مالی', 'Mali', 'Mali'],
    'Morocco': ['المغرب', 'مراکش', 'Maroc', 'Fas'],
    'Niger': ['النيجر', 'نائجر', 'Niger', 'Nijer'],
    'Nigeria': ['نيجيريا', 'نائجیریا', 'Nigeria', 'Nijerya'],
    'Senegal': ['السنغال', 'سینیگال', 'Sénégal', 'Senegal'],
    'South Sudan': ['جنوب السودان', 'جنوبی سوڈان', 'Soudan du Sud', 'Güney Sudan'],
    'Tanzania': ['تنزانيا', 'تنزانیہ', 'Tanzanie', 'Tanzanya'],
    'Türkiye': ['تركيا', 'ترکیہ', 'Turquie', 'Türkiye'],
    'Uganda': ['أوغندا', 'یوگنڈا', 'Ouganda', 'Uganda'],
    'UK': ['المملكة المتحدة', 'برطانیہ', 'Royaume-Uni', 'Birleşik Krallık'],
    'US': ['الولايات المتحدة', 'امریکہ', 'États-Unis', 'ABD'],
    'Rohingya': ['الروهينغا', 'روہنگیا', 'Rohingyas', 'Arakanlılar'],

    // heard
    'Here’s what I heard': ['هذا ما فهمته', 'میں نے یہ سمجھا', 'Voici ce que j’ai compris', 'Anladıklarım'],
    'Cash and bank': ['النقد والبنك', 'نقدی اور بینک', 'Espèces et banque', 'Nakit ve banka'],
    'Shares and funds': ['الأسهم والصناديق', 'حصص اور فنڈز', 'Actions et fonds', 'Hisse ve fonlar'],
    'Pension': ['المعاش', 'پنشن', 'Retraite', 'Emeklilik'],
    'Debts due now': ['ديون مستحقة الآن', 'ابھی واجب قرض', 'Dettes exigibles', 'Vadesi gelen borçlar'],
    'Causes you care about': ['القضايا التي تهمك', 'آپ کے پسندیدہ مقاصد', 'Causes qui vous tiennent à cœur', 'Önemsediğiniz alanlar'],
    'Places': ['الأماكن', 'مقامات', 'Lieux', 'Yerler'],
    'Odd nights': ['الليالي الوترية', 'طاق راتیں', 'Nuits impaires', 'Tek geceler'],
    'Every night of the last 10': ['كل ليلة من العشر الأواخر', 'آخری دس کی ہر رات', 'Chaque nuit des 10 dernières', 'Son 10 gecenin her biri'],
    'Wrong? Tap ✕ to drop it, or change the words above and tap Work it out again.': ['هناك خطأ؟ اضغط ✕ لحذفه، أو عدّل الكلمات أعلاه واضغط «احسبها» مرة أخرى.', 'غلط ہے؟ ✕ دبا کر ہٹائیں، یا اوپر الفاظ بدل کر دوبارہ «حساب لگائیں» دبائیں۔', 'Une erreur ? Touchez ✕ pour l’enlever, ou modifiez le texte et touchez à nouveau Calculer.', 'Yanlış mı? Kaldırmak için ✕’e dokunun ya da yukarıdaki metni değiştirip yeniden Hesapla’ya dokunun.'],
    'What you owe': ['ما عليك', 'آپ پر واجب', 'Ce que vous devez', 'Borcunuz'],
    'In all': ['المجموع', 'کل', 'Au total', 'Toplam'],
    'Looks right: plan my giving': ['صحيح: خطّط عطائي', 'درست ہے: میرا عطیہ منصوبہ بنائیں', 'C’est juste : planifier mes dons', 'Doğru: bağışımı planla'],
    'Check the details': ['راجع التفاصيل', 'تفصیل دیکھیں', 'Vérifier les détails', 'Ayrıntılara bak'],
    'Start again': ['ابدأ من جديد', 'دوبارہ شروع کریں', 'Recommencer', 'Baştan başla'],
    'This assumes you’ve had your savings for a full lunar year. You can change anything on the next screens.': ['هذا على افتراض أن مدخراتك حال عليها حول قمري كامل. يمكنك تغيير أي شيء في الشاشات التالية.', 'یہ فرض کیا گیا ہے کہ آپ کی بچت پر پورا قمری سال گزر چکا ہے۔ اگلی اسکرینوں پر سب کچھ بدل سکتے ہیں۔', 'Cela suppose que votre épargne a une année lunaire complète. Vous pouvez tout modifier aux écrans suivants.', 'Bu, birikiminizin üzerinden tam bir kamerî yıl geçtiğini varsayar. Sonraki ekranlarda her şeyi değiştirebilirsiniz.'],
    'I didn’t catch any amounts.': ['لم ألتقط أي مبالغ.', 'مجھے کوئی رقم سمجھ نہیں آئی۔', 'Je n’ai repéré aucun montant.', 'Hiç tutar yakalayamadım.'],
    'Try something like “I have 50,000 dollars in savings, we’re 4 people”. Say the amount and what it is: bank, gold, shares, debts.': ['جرّب جملة بالإنجليزية مثل “I have 50,000 dollars in savings, we’re 4 people”. اذكر المبلغ ونوعه: bank أو gold أو shares أو debts.', 'انگریزی میں کچھ یوں لکھیں: “I have 50,000 dollars in savings, we’re 4 people”۔ رقم اور اس کی قسم بتائیں: bank، gold، shares، debts۔', 'Essayez en anglais, par exemple « I have 50,000 dollars in savings, we’re 4 people ». Donnez le montant et sa nature : bank, gold, shares, debts.', 'İngilizce deneyin, örneğin “I have 50,000 dollars in savings, we’re 4 people”. Tutarı ve ne olduğunu söyleyin: bank, gold, shares, debts.'],
    'Filled in from what you said. Check each part.': ['مُلئت مما قلته. راجع كل جزء.', 'آپ کی بات سے بھر دیا گیا۔ ہر حصہ چیک کریں۔', 'Rempli à partir de ce que vous avez dit. Vérifiez chaque partie.', 'Söylediklerinizden dolduruldu. Her bölümü kontrol edin.'],

    // plan
    'You owe': ['عليك', 'آپ پر واجب ہے', 'Vous devez', 'Borcunuz'],
    'Tap any part to see how it was worked out.': ['اضغط على أي جزء لترى طريقة حسابه.', 'کسی بھی حصے کو دبا کر حساب دیکھیں۔', 'Touchez une partie pour voir le calcul.', 'Nasıl hesaplandığını görmek için bir bölüme dokunun.'],
    'Before Eid': ['قبل العيد', 'عید سے پہلے', 'Avant l’Aïd', 'Bayramdan önce'],
    'Nothing to pay': ['لا شيء للدفع', 'کچھ ادا نہیں کرنا', 'Rien à payer', 'Ödenecek bir şey yok'],
    'Make-up fasts': ['صيام القضاء', 'قضا روزے', 'Jeûnes à rattraper', 'Kaza oruçları'],
    'Nothing to pay. Fast them before next Ramadan.': ['لا شيء للدفع. صُمها قبل رمضان القادم.', 'کچھ ادا نہیں کرنا۔ اگلے رمضان سے پہلے رکھ لیں۔', 'Rien à payer. Jeûnez-les avant le prochain Ramadan.', 'Ödeme yok. Gelecek Ramazan’dan önce tutun.'],
    'Already given some? Add it': ['أعطيت شيئًا من قبل؟ أضفه', 'کچھ پہلے دے چکے؟ شامل کریں', 'Déjà donné ? Ajoutez-le', 'Bir kısmını verdiniz mi? Ekleyin'],
    'Change the details': ['غيّر التفاصيل', 'تفصیل بدلیں', 'Modifier les détails', 'Ayrıntıları değiştir'],
    'Where it goes': ['إلى أين يذهب', 'کہاں جاتا ہے', 'Où vont vos dons', 'Nereye gidiyor'],
    'Zakat and Zakat al-Fitr only go to Zakat-verified campaigns. Tap a name to see it on LaunchGood.': ['تذهب الزكاة وزكاة الفطر إلى الحملات المعتمدة للزكاة فقط. اضغط على اسم لتراه على LaunchGood.', 'زکوٰۃ اور صدقۂ فطر صرف زکوٰۃ کی تصدیق شدہ مہمات کو جاتے ہیں۔ LaunchGood پر دیکھنے کے لیے نام دبائیں۔', 'La Zakat et la Zakat al-Fitr ne vont qu’à des campagnes vérifiées pour la Zakat. Touchez un nom pour le voir sur LaunchGood.', 'Zekât ve fitre yalnızca zekâtı doğrulanmış kampanyalara gider. LaunchGood’da görmek için bir isme dokunun.'],
    'Everything is placed ✓': ['تم توزيع كل شيء ✓', 'سب کچھ تقسیم ہو گیا ✓', 'Tout est réparti ✓', 'Hepsi yerleştirildi ✓'],
    'Add or browse campaigns': ['أضف أو تصفّح الحملات', 'مہمات شامل کریں یا دیکھیں', 'Ajouter ou parcourir des campagnes', 'Kampanya ekle veya göz at'],
    'Choose your own, or change amounts': ['اختر بنفسك أو غيّر المبالغ', 'خود چنیں یا رقم بدلیں', 'Choisissez vous-même ou modifiez les montants', 'Kendiniz seçin ya da tutarları değiştirin'],
    'When you give': ['متى تعطي', 'آپ کب دیں گے', 'Quand vous donnez', 'Ne zaman veriyorsunuz'],
    'One or two gifts a night. Your first night is in': ['عطاء أو اثنان كل ليلة. أول ليلة لك بعد', 'ہر رات ایک یا دو عطیات۔ پہلی رات تک باقی:', 'Un ou deux dons par nuit. Votre première nuit est dans', 'Gecede bir iki bağış. İlk gecenize kalan:'],
    'Every night': ['كل ليلة', 'ہر رات', 'Chaque nuit', 'Her gece'],
    'All at once': ['دفعة واحدة', 'ایک ساتھ', 'En une fois', 'Tek seferde'],
    'Give it all now': ['أعطِ الكل الآن', 'سب ابھی دے دیں', 'Tout donner maintenant', 'Hepsini şimdi ver'],
    'How to share it out': ['طريقة التوزيع', 'کیسے تقسیم کریں', 'Comment répartir', 'Nasıl dağıtılsın'],
    'Double on odd nights': ['الضعف في الليالي الوترية', 'طاق راتوں میں دوگنا', 'Double les nuits impaires', 'Tek gecelerde iki kat'],
    'Even': ['بالتساوي', 'برابر', 'Égal', 'Eşit'],
    'More on odd nights': ['أكثر في الليالي الوترية', 'طاق راتوں میں زیادہ', 'Plus les nuits impaires', 'Tek gecelerde daha çok'],
    'Most on the 27th': ['الأكثر في ليلة 27', 'ستائیسویں شب سب سے زیادہ', 'Le plus le 27e', 'En çok 27. gecede'],
    'More on the 27th': ['أكثر في ليلة 27', 'ستائیسویں شب زیادہ', 'Plus le 27e', '27. gecede daha çok'],
    'A reminder at Maghrib on each giving night, in your calendar.': ['تذكير عند المغرب في كل ليلة عطاء، في تقويمك.', 'ہر عطیہ رات مغرب کے وقت یاد دہانی، آپ کے کیلنڈر میں۔', 'Un rappel au Maghrib chaque nuit de don, dans votre agenda.', 'Her bağış gecesi akşam ezanında takviminizde bir hatırlatma.'],
    'Add reminders': ['أضف التذكيرات', 'یاد دہانیاں شامل کریں', 'Ajouter les rappels', 'Hatırlatma ekle'],
    'No campaigns match. Try a different search.': ['لا توجد حملات مطابقة. جرّب بحثًا آخر.', 'کوئی مہم نہیں ملی۔ کچھ اور تلاش کریں۔', 'Aucune campagne ne correspond. Essayez une autre recherche.', 'Eşleşen kampanya yok. Başka bir arama deneyin.'],
    'Left to give': ['المتبقي للعطاء', 'دینا باقی', 'Reste à donner', 'Verilecek kalan'],
    'Save my plan': ['احفظ خطتي', 'میرا منصوبہ محفوظ کریں', 'Enregistrer mon plan', 'Planımı kaydet'],
    'All at once, whenever you’re ready.': ['دفعة واحدة، متى كنت مستعدًا.', 'ایک ساتھ، جب آپ تیار ہوں۔', 'En une fois, quand vous êtes prêt.', 'Tek seferde, hazır olduğunuzda.'],
    'What’s left to give': ['ما تبقى للعطاء', 'کیا دینا باقی ہے', 'Ce qu’il reste à donner', 'Verilecek kalan'],

    // schedule / tonight
    'When to give': ['متى تعطي', 'کب دیں', 'Quand donner', 'Ne zaman verilir'],
    'Choose your nights. Each night you’ll get a short list: one or two gifts, a minute to give.': ['اختر لياليك. في كل ليلة قائمة قصيرة: عطاء أو اثنان، في دقيقة.', 'اپنی راتیں چنیں۔ ہر رات ایک مختصر فہرست: ایک یا دو عطیات، ایک منٹ میں۔', 'Choisissez vos nuits. Chaque nuit, une courte liste : un ou deux dons, une minute.', 'Gecelerinizi seçin. Her gece kısa bir liste: bir iki bağış, bir dakika.'],
    'When do you want to give?': ['متى تريد أن تعطي؟', 'آپ کب دینا چاہتے ہیں؟', 'Quand voulez-vous donner ?', 'Ne zaman vermek istersiniz?'],
    '21, 23, 25, 27 and 29': ['21 و23 و25 و27 و29', '21، 23، 25، 27 اور 29', '21, 23, 25, 27 et 29', '21, 23, 25, 27 ve 29'],
    'Give everything now': ['أعطِ كل شيء الآن', 'سب کچھ ابھی دیں', 'Tout donner maintenant', 'Her şeyi şimdi ver'],
    'Why the last 10 nights?': ['لماذا العشر الأواخر؟', 'آخری دس راتیں کیوں؟', 'Pourquoi les 10 dernières nuits ?', 'Neden son 10 gece?'],
    "Laylat al-Qadr, the Night of Power, is better than a thousand months. The Prophet ﷺ told us to seek it in the odd nights of the last ten. Giving a little every night means you don't miss it.": ['ليلة القدر خير من ألف شهر، وقد أمرنا النبي ﷺ أن نتحرّاها في الوتر من العشر الأواخر. العطاء القليل كل ليلة يضمن ألا تفوتك.', 'لیلۃ القدر ہزار مہینوں سے بہتر ہے۔ نبی ﷺ نے ہمیں اسے آخری عشرے کی طاق راتوں میں تلاش کرنے کا حکم دیا۔ ہر رات تھوڑا دینے سے یہ رات نہیں چھوٹتی۔', 'Laylat al-Qadr, la Nuit du Destin, vaut mieux que mille mois. Le Prophète ﷺ nous a dit de la chercher dans les nuits impaires des dix dernières. Donner un peu chaque nuit, c’est ne pas la manquer.', 'Kadir Gecesi bin aydan hayırlıdır. Peygamber ﷺ onu son on gecenin tek gecelerinde aramamızı söyledi. Her gece biraz vermek, onu kaçırmamak demektir.'],
    'A reminder at Maghrib': ['تذكير عند المغرب', 'مغرب کے وقت یاد دہانی', 'Un rappel au Maghrib', 'Akşam ezanında hatırlatma'],
    'Your first giving night is in': ['أول ليلة عطاء بعد', 'پہلی عطیہ رات تک باقی:', 'Votre première nuit de don est dans', 'İlk bağış gecenize kalan:'],
    '. Each giving night your calendar says, for example, “Night 23 tonight: 2 gifts”, right at sunset.': ['. في كل ليلة عطاء يذكّرك تقويمك عند الغروب، مثلًا: «الليلة 23: عطاءان».', '۔ ہر عطیہ رات غروب کے وقت آپ کا کیلنڈر یاد دلائے گا، مثلاً «آج رات 23: 2 عطیات»۔', '. Chaque nuit de don, votre agenda affiche par exemple « Nuit 23 ce soir : 2 dons », au coucher du soleil.', '. Her bağış gecesi takviminiz gün batımında örneğin “Bu gece 23. gece: 2 bağış” der.'],
    'Where you’ll be': ['أين ستكون', 'آپ کہاں ہوں گے', 'Où vous serez', 'Nerede olacaksınız'],
    'Use my location': ['استخدم موقعي', 'میرا مقام استعمال کریں', 'Utiliser ma position', 'Konumumu kullan'],
    'on this phone’s clock.': ['بحسب ساعة هذا الهاتف.', 'اس فون کی گھڑی کے مطابق۔', 'à l’heure de ce téléphone.', 'bu telefonun saatine göre.'],
    'local time.': ['بالتوقيت المحلي.', 'مقامی وقت کے مطابق۔', 'heure locale.', 'yerel saatle.'],
    'Add reminders to my calendar': ['أضف التذكيرات إلى تقويمي', 'یاد دہانیاں کیلنڈر میں ڈالیں', 'Ajouter les rappels à mon agenda', 'Hatırlatmaları takvimime ekle'],
    'Each night: tap Give, give on LaunchGood, then come back and tap Done. One or two gifts a night.': ['كل ليلة: اضغط «تبرّع»، وتبرّع على LaunchGood، ثم عُد واضغط «تم». عطاء أو اثنان كل ليلة.', 'ہر رات: «عطیہ دیں» دبائیں، LaunchGood پر عطیہ دیں، پھر واپس آ کر «ہو گیا» دبائیں۔ ہر رات ایک یا دو عطیات۔', 'Chaque nuit : touchez Donner, donnez sur LaunchGood, puis revenez et touchez Fait. Un ou deux dons par nuit.', 'Her gece: Bağış yap’a dokunun, LaunchGood’da bağış yapın, sonra dönüp Tamam’a dokunun. Gecede bir iki bağış.'],
    'Odd night ★': ['ليلة وتر ★', 'طاق رات ★', 'Nuit impaire ★', 'Tek gece ★'],
    'Tonight': ['الليلة', 'آج رات', 'Ce soir', 'Bu gece'],
    'Night done ✓': ['اكتملت الليلة ✓', 'رات مکمل ✓', 'Nuit faite ✓', 'Gece tamam ✓'],
    'Copy amount': ['انسخ المبلغ', 'رقم کاپی کریں', 'Copier le montant', 'Tutarı kopyala'],
    '. Tap Give, give on LaunchGood, then come back and tap Done.': ['. اضغط «تبرّع»، وتبرّع على LaunchGood، ثم عُد واضغط «تم».', '۔ «عطیہ دیں» دبائیں، LaunchGood پر عطیہ دیں، پھر واپس آ کر «ہو گیا» دبائیں۔', '. Touchez Donner, donnez sur LaunchGood, puis revenez et touchez Fait.', '. Bağış yap’a dokunun, LaunchGood’da bağış yapın, sonra dönüp Tamam’a dokunun.'],
    'See all nights': ['اعرض كل الليالي', 'تمام راتیں دیکھیں', 'Voir toutes les nuits', 'Tüm geceleri gör'],
    'My progress': ['تقدّمي', 'میری پیش رفت', 'Mon avancement', 'İlerlemem'],
    'Tip: add Ada to your home screen. Your plan is saved on this phone.': ['نصيحة: أضف Ada إلى شاشتك الرئيسية. خطتك محفوظة على هذا الهاتف.', 'مشورہ: Ada کو ہوم اسکرین پر شامل کریں۔ آپ کا منصوبہ اسی فون پر محفوظ ہے۔', 'Astuce : ajoutez Ada à votre écran d’accueil. Votre plan est enregistré sur ce téléphone.', 'İpucu: Ada’yı ana ekranınıza ekleyin. Planınız bu telefonda kayıtlı.'],
    'Plan saved. Ada will be here each night.': ['حُفظت الخطة. ستكون Ada هنا كل ليلة.', 'منصوبہ محفوظ ہو گیا۔ Ada ہر رات یہاں ہوگی۔', 'Plan enregistré. Ada sera là chaque nuit.', 'Plan kaydedildi. Ada her gece burada olacak.'],
    'Your nights are over': ['انتهت لياليك', 'آپ کی راتیں ختم ہو گئیں', 'Vos nuits sont terminées', 'Geceleriniz bitti'],
    'Missed a night?': ['فاتتك ليلة؟', 'کوئی رات رہ گئی؟', 'Une nuit manquée ?', 'Bir geceyi mi kaçırdınız?'],
    'It’s not too late. Give them now, or spread them over the nights you have left.': ['لم يفت الأوان. أعطها الآن، أو وزّعها على الليالي المتبقية.', 'ابھی دیر نہیں ہوئی۔ ابھی دے دیں یا باقی راتوں میں تقسیم کر دیں۔', 'Il n’est pas trop tard. Donnez maintenant, ou répartissez sur les nuits qui restent.', 'Geç değil. Şimdi verin ya da kalan gecelere yayın.'],
    'Spread over the nights left': ['وزّعها على الليالي المتبقية', 'باقی راتوں میں تقسیم کریں', 'Répartir sur les nuits restantes', 'Kalan gecelere yay'],
    'Give tonight': ['أعطِ الليلة', 'آج رات دیں', 'Donner ce soir', 'Bu gece ver'],
    'Give now': ['أعطِ الآن', 'ابھی دیں', 'Donner maintenant', 'Şimdi ver'],
    'See my list': ['اعرض قائمتي', 'میری فہرست دیکھیں', 'Voir ma liste', 'Listemi gör'],
    'See my nights': ['اعرض لياليّ', 'میری راتیں دیکھیں', 'Voir mes nuits', 'Gecelerimi gör'],
    'Choose campaigns': ['اختر الحملات', 'مہمات چنیں', 'Choisir des campagnes', 'Kampanya seç'],
    'Choose a campaign for it': ['اختر حملة لها', 'اس کے لیے مہم چنیں', 'Choisir une campagne', 'Bunun için kampanya seç'],
    'Next: choose where your giving goes.': ['التالي: اختر أين يذهب عطاؤك.', 'اگلا قدم: چنیں آپ کا عطیہ کہاں جائے۔', 'Ensuite : choisissez où vont vos dons.', 'Sırada: bağışınızın nereye gideceğini seçin.'],
    'Next: give the rest, all at once.': ['التالي: أعطِ الباقي دفعة واحدة.', 'اگلا قدم: باقی ایک ساتھ دے دیں۔', 'Ensuite : donnez le reste en une fois.', 'Sırada: kalanı tek seferde verin.'],
    'Next: see your list.': ['التالي: اعرض قائمتك.', 'اگلا قدم: اپنی فہرست دیکھیں۔', 'Ensuite : voyez votre liste.', 'Sırada: listenize bakın.'],
    'Everything is given. Alhamdulillah.': ['أُعطي كل شيء. الحمد لله.', 'سب کچھ دے دیا گیا۔ الحمدللہ۔', 'Tout est donné. Alhamdoulillah.', 'Hepsi verildi. Elhamdülillah.'],
    'See my Ada card': ['اعرض ملخّصي', 'میرا خلاصہ دیکھیں', 'Voir mon récapitulatif', 'Özetimi gör'],
    'Given ✓': ['أُعطي ✓', 'دے دیا ✓', 'Donné ✓', 'Verildi ✓'],
    'Undo': ['تراجع', 'واپس لیں', 'Annuler', 'Geri al'],
    'Given. May Allah accept it from you.': ['تم العطاء. تقبّل الله منك.', 'دے دیا گیا۔ اللہ قبول فرمائے۔', 'C’est donné. Qu’Allah l’accepte de vous.', 'Verildi. Allah kabul etsin.'],
    'Zakat al-Fitr is still to give': ['زكاة الفطر لم تُعطَ بعد', 'صدقۂ فطر ابھی دینا باقی ہے', 'La Zakat al-Fitr reste à donner', 'Fitre henüz verilmedi'],

    // done
    'My Ramadan giving': ['عطائي في رمضان', 'میرا رمضان کا عطیہ', 'Mes dons du Ramadan', 'Ramazan bağışlarım'],
    'Planned': ['مخطط', 'منصوبہ بند', 'Prévu', 'Planlandı'],
    'Worked out': ['محسوب', 'حساب شدہ', 'Calculé', 'Hesaplandı'],
    'Paying Zakat al-Fitr as a family?': ['تُخرجون زكاة الفطر كعائلة؟', 'صدقۂ فطر خاندان کے طور پر دے رہے ہیں؟', 'Vous payez la Zakat al-Fitr en famille ?', 'Fitreyi aile olarak mı veriyorsunuz?'],
    'Send one link to your family. They see what’s due for everyone and who pays for whom. No app or account needed.': ['أرسل رابطًا واحدًا لعائلتك. يرون المستحق عن الجميع ومن يدفع عن مَن. لا حاجة إلى تطبيق أو حساب.', 'اپنے خاندان کو ایک لنک بھیجیں۔ وہ دیکھ لیں گے کہ سب کا کتنا واجب ہے اور کون کس کی طرف سے دے گا۔ کسی ایپ یا اکاؤنٹ کی ضرورت نہیں۔', 'Envoyez un seul lien à votre famille. Chacun voit ce qui est dû et qui paie pour qui. Ni appli ni compte nécessaires.', 'Ailenize tek bir bağlantı gönderin. Herkesin ne kadar vereceğini ve kimin kimin için ödediğini görürler. Uygulama ya da hesap gerekmez.'],
    'Who pays': ['مَن يدفع', 'کون دے گا', 'Qui paie', 'Kim ödüyor'],
    'For how many': ['عن كم شخص', 'کتنے افراد کا', 'Pour combien', 'Kaç kişi için'],
    '+ Add someone who pays': ['+ أضف شخصًا يدفع', '+ دینے والا شامل کریں', '+ Ajouter une personne qui paie', '+ Ödeyen birini ekle'],
    'Share family link': ['شارك رابط العائلة', 'خاندانی لنک بھیجیں', 'Partager le lien familial', 'Aile bağlantısını paylaş'],
    'Names stay in the link itself. Ada doesn’t store them anywhere.': ['تبقى الأسماء داخل الرابط نفسه. لا تحفظها Ada في أي مكان.', 'نام صرف لنک میں رہتے ہیں۔ Ada انہیں کہیں محفوظ نہیں کرتی۔', 'Les noms restent dans le lien. Ada ne les enregistre nulle part.', 'İsimler yalnızca bağlantının içinde kalır. Ada onları hiçbir yerde saklamaz.'],
    'What happens next': ['ماذا بعد', 'آگے کیا ہوگا', 'Et ensuite', 'Sırada ne var'],
    'Add the reminders to your calendar, so you get a nudge each giving night.': ['أضف التذكيرات إلى تقويمك ليصلك تنبيه في كل ليلة عطاء.', 'یاد دہانیاں کیلنڈر میں ڈالیں تاکہ ہر عطیہ رات یاد آ جائے۔', 'Ajoutez les rappels à votre agenda pour être prévenu chaque nuit de don.', 'Her bağış gecesi hatırlatılmak için takviminize ekleyin.'],
    'On each night, open Ada. It opens straight to that night’s list.': ['في كل ليلة افتح Ada، فتفتح مباشرة على قائمة تلك الليلة.', 'ہر رات Ada کھولیں۔ یہ سیدھا اس رات کی فہرست پر کھلتی ہے۔', 'Chaque nuit, ouvrez Ada : elle s’ouvre directement sur la liste du soir.', 'Her gece Ada’yı açın. Doğrudan o gecenin listesi açılır.'],
    'Tap Give, give on LaunchGood, come back and tap Done. About a minute.': ['اضغط «تبرّع»، وتبرّع على LaunchGood، ثم عُد واضغط «تم». دقيقة تقريبًا.', '«عطیہ دیں» دبائیں، LaunchGood پر عطیہ دیں، واپس آ کر «ہو گیا» دبائیں۔ تقریباً ایک منٹ۔', 'Touchez Donner, donnez sur LaunchGood, revenez et touchez Fait. Environ une minute.', 'Bağış yap’a dokunun, LaunchGood’da bağış yapın, dönüp Tamam’a dokunun. Yaklaşık bir dakika.'],
    'When every tick is green, your Ramadan giving is settled.': ['عندما تصبح كل العلامات خضراء، يكون عطاؤك في رمضان قد اكتمل.', 'جب ہر نشان سبز ہو جائے تو آپ کا رمضان کا عطیہ مکمل ہے۔', 'Quand toutes les coches sont vertes, vos dons du Ramadan sont réglés.', 'Tüm işaretler yeşil olduğunda Ramazan bağışınız tamamdır.'],
    'Me': ['أنا', 'میں', 'Moi', 'Ben'],
    'You': ['أنت', 'آپ', 'Vous', 'Siz'],
    'This is me': ['هذا أنا', 'یہ میں ہوں', 'C’est moi', 'Bu benim'],
    'Who pays for whom': ['مَن يدفع عن مَن', 'کون کس کی طرف سے دے گا', 'Qui paie pour qui', 'Kim kimin için ödüyor'],
    'Ticks are saved on this phone only.': ['العلامات محفوظة على هذا الهاتف فقط.', 'نشان صرف اسی فون پر محفوظ ہیں۔', 'Les coches sont enregistrées sur ce téléphone uniquement.', 'İşaretler yalnızca bu telefonda kayıtlı.'],
    'Work out my own with Ada': ['احسب ما عليّ مع Ada', 'Ada کے ساتھ اپنا حساب لگائیں', 'Calculer le mien avec Ada', 'Kendiminkini Ada ile hesapla'],
    'Give on LaunchGood': ['تبرّع على LaunchGood', 'LaunchGood پر عطیہ دیں', 'Donner sur LaunchGood', 'LaunchGood’da bağış yap'],
    'Zakat al-Fitr · shared with Ada': ['زكاة الفطر · مشاركة عبر Ada', 'صدقۂ فطر · Ada کے ذریعے بھیجا گیا', 'Zakat al-Fitr · partagé avec Ada', 'Fitre · Ada ile paylaşıldı'],
    'This link didn’t open': ['تعذّر فتح هذا الرابط', 'یہ لنک نہیں کھلا', 'Ce lien ne s’est pas ouvert', 'Bu bağlantı açılmadı'],
    'It may have been cut short when it was copied. Ask for it to be sent again.': ['ربما قُطع عند نسخه. اطلب إرساله مرة أخرى.', 'شاید کاپی کرتے وقت ادھورا رہ گیا۔ دوبارہ بھیجنے کا کہیں۔', 'Il a peut-être été coupé lors de la copie. Demandez qu’on vous le renvoie.', 'Kopyalanırken kesilmiş olabilir. Yeniden gönderilmesini isteyin.'],
    'Open Ada': ['افتح Ada', 'Ada کھولیں', 'Ouvrir Ada', 'Ada’yı aç'],
    'Due before Eid prayer': ['مستحقة قبل صلاة العيد', 'عید کی نماز سے پہلے واجب', 'À donner avant la prière de l’Aïd', 'Bayram namazından önce verilmeli'],
    'Zakat al-Fitr for the family': ['زكاة الفطر للعائلة', 'خاندان کا صدقۂ فطر', 'Zakat al-Fitr pour la famille', 'Ailenin fitresi'],
    'Ada is a helper, not a fatwa. For complex cases, please ask a scholar you trust.': ['Ada أداة مساعدة وليست فتوى. في الحالات المعقدة اسأل عالمًا تثق به.', 'Ada ایک مددگار ہے، فتویٰ نہیں۔ پیچیدہ معاملات میں کسی معتبر عالم سے پوچھیں۔', 'Ada est une aide, pas une fatwa. Pour les cas complexes, consultez un savant de confiance.', 'Ada bir yardımcıdır, fetva değildir. Karmaşık durumlarda güvendiğiniz bir âlime danışın.'],
    'Clear my data': ['امسح بياناتي', 'میرا ڈیٹا مٹائیں', 'Effacer mes données', 'Verilerimi sil'],
    'Tap again to clear everything': ['اضغط مرة أخرى لمسح كل شيء', 'سب مٹانے کے لیے دوبارہ دبائیں', 'Touchez encore pour tout effacer', 'Hepsini silmek için tekrar dokunun'],
    'Back': ['رجوع', 'واپس', 'Retour', 'Geri'],
    'Continue': ['متابعة', 'آگے', 'Continuer', 'Devam'],
    'Remove': ['حذف', 'ہٹائیں', 'Retirer', 'Kaldır'],
    'Name': ['الاسم', 'نام', 'Nom', 'İsim'],

    // aria-labels and placeholders
    'Ada home': ['الصفحة الرئيسية', 'ہوم', 'Accueil', 'Ana sayfa'],
    'Steps': ['الخطوات', 'مراحل', 'Étapes', 'Adımlar'],
    'Speak': ['تحدّث', 'بولیں', 'Parler', 'Konuş'],
    'Stop listening': ['أوقف الاستماع', 'سننا بند کریں', 'Arrêter l’écoute', 'Dinlemeyi durdur'],
    'Examples you can tap': ['أمثلة (بالإنجليزية)', 'مثالیں (انگریزی میں)', 'Exemples (en anglais)', 'Örnekler (İngilizce)'],
    'How much gold': ['كمية الذهب', 'کتنا سونا', 'Quantité d’or', 'Ne kadar altın'],
    'Unit': ['الوحدة', 'اکائی', 'Unité', 'Birim'],
    'One fewer person': ['شخص أقل', 'ایک فرد کم', 'Une personne de moins', 'Bir kişi eksilt'],
    'One more person': ['شخص إضافي', 'ایک فرد زیادہ', 'Une personne de plus', 'Bir kişi ekle'],
    'How many fasts': ['عدد الأيام', 'کتنے روزے', 'Combien de jeûnes', 'Kaç oruç'],
    'Why': ['السبب', 'وجہ', 'Pourquoi', 'Neden'],
    'Amount per person': ['المبلغ عن كل شخص', 'فی کس رقم', 'Montant par personne', 'Kişi başı tutar'],
    'For example: orphans and food, mostly Sudan and Gaza': ['مثال (بالإنجليزية): orphans and food, Sudan', 'مثال (انگریزی میں): orphans and food, Sudan', 'Exemple (en anglais) : orphans and food, Sudan', 'Örnek (İngilizce): orphans and food, Sudan'],
    'Search campaigns': ['ابحث في الحملات', 'مہمات تلاش کریں', 'Rechercher des campagnes', 'Kampanya ara'],
    'Cause': ['القضية', 'مقصد', 'Cause', 'Alan'],
    'Place': ['المكان', 'جگہ', 'Lieu', 'Yer'],
    'Campaigns in your plan': ['الحملات في خطتك', 'آپ کے منصوبے کی مہمات', 'Campagnes de votre plan', 'Planınızdaki kampanyalar'],
    'Swap for another campaign': ['استبدل بحملة أخرى', 'دوسری مہم سے بدلیں', 'Remplacer par une autre campagne', 'Başka kampanyayla değiştir'],
    'Counts as': ['يُحتسب', 'بطور', 'Compte comme', 'Sayılır'],
    'Remove from cart': ['احذف من السلة', 'ٹوکری سے ہٹائیں', 'Retirer du panier', 'Sepetten çıkar'],
    'Remove this item': ['احذف هذا العنصر', 'یہ ہٹائیں', 'Retirer cet élément', 'Bunu kaldır'],
    'One fewer': ['واحد أقل', 'ایک کم', 'Un de moins', 'Bir eksilt'],
    'One more done': ['أنجزت واحدًا آخر', 'ایک اور مکمل', 'Un de plus fait', 'Bir tane daha tuttum'],
    'Your city, for Maghrib time': ['مدينتك، لوقت المغرب', 'آپ کا شہر، مغرب کے وقت کے لیے', 'Votre ville, pour l’heure du Maghrib', 'Akşam ezanı vakti için şehriniz'],
    'Tell Ada in your own words': ['أخبر Ada بكلماتك', 'Ada کو اپنے الفاظ میں بتائیں', 'Dites-le à Ada avec vos mots', 'Ada’ya kendi sözlerinizle anlatın'],

    // toasts
    'Enter how many days you missed, then tap Add.': ['أدخل عدد الأيام التي فاتتك، ثم اضغط «أضف».', 'کتنے دن چھوٹے، لکھ کر «شامل کریں» دبائیں۔', 'Indiquez combien de jours vous avez manqués, puis touchez Ajouter.', 'Kaç gün kaçırdığınızı yazın, sonra Ekle’ye dokunun.'],
    'Cleared': ['تم المسح', 'مٹا دیا گیا', 'Effacé', 'Silindi'],
    'Nothing is owed from those answers. Add your savings, people for Zakat al-Fitr, or missed fasts.': ['لا شيء مستحق من هذه الإجابات. أضف مدخراتك، أو عدد الأشخاص لزكاة الفطر، أو الصيام الفائت.', 'ان جوابات سے کچھ واجب نہیں۔ اپنی بچت، صدقۂ فطر کے افراد یا چھوٹے روزے شامل کریں۔', 'Rien n’est dû avec ces réponses. Ajoutez votre épargne, les personnes pour la Zakat al-Fitr ou les jeûnes manqués.', 'Bu cevaplara göre borç yok. Birikiminizi, fitre için kişi sayısını ya da kaçırılan oruçları ekleyin.'],
    'Enter the amount you gave, then tap Add.': ['أدخل المبلغ الذي أعطيته، ثم اضغط «أضف».', 'دی گئی رقم لکھ کر «شامل کریں» دبائیں۔', 'Indiquez le montant donné, puis touchez Ajouter.', 'Verdiğiniz tutarı yazın, sonra Ekle’ye dokunun.'],
    'Counted as general charity. Tick “They can receive Zakat” if they can.': ['احتُسبت صدقة عامة. ضع علامة على «يجوز أن يأخذ الزكاة» إن كان كذلك.', 'عام صدقہ شمار ہوا۔ اگر وہ زکوٰۃ لے سکتے ہیں تو «وہ زکوٰۃ لے سکتے ہیں» پر نشان لگائیں۔', 'Compté comme aumône générale. Cochez « peut recevoir la Zakat » si c’est le cas.', 'Genel sadaka sayıldı. Zekât alabiliyorsa “Zekât alabilir” kutusunu işaretleyin.'],
    'Your cart already covers everything you owe. Tap Continue to choose your nights.': ['سلتك تغطي كل ما عليك. اضغط «متابعة» لاختيار لياليك.', 'آپ کی ٹوکری میں سب واجب رقم آ چکی ہے۔ راتیں چننے کے لیے «آگے» دبائیں۔', 'Votre panier couvre déjà tout ce que vous devez. Touchez Continuer pour choisir vos nuits.', 'Sepetiniz tüm borcunuzu karşılıyor. Gecelerinizi seçmek için Devam’a dokunun.'],
    'Nothing to give yet. Go back to What I owe and fill in what applies.': ['لا شيء للعطاء بعد. ارجع إلى «ما عليّ» واملأ ما ينطبق.', 'ابھی دینے کو کچھ نہیں۔ «مجھ پر کیا واجب ہے» میں جا کر بھریں۔', 'Rien à donner pour l’instant. Revenez à Ce que je dois et remplissez ce qui s’applique.', 'Henüz verilecek bir şey yok. Borcum bölümüne dönüp doldurun.'],
    'Campaigns couldn’t load. Check your connection, wait a moment, then tap Suggest campaigns again.': ['تعذّر تحميل الحملات. تحقق من الاتصال، وانتظر قليلًا، ثم اضغط «اقترح حملات» مجددًا.', 'مہمات لوڈ نہیں ہو سکیں۔ کنکشن دیکھیں، تھوڑا رکیں، پھر دوبارہ «مہمات تجویز کریں» دبائیں۔', 'Les campagnes n’ont pas pu charger. Vérifiez votre connexion, patientez, puis touchez à nouveau Suggérer des campagnes.', 'Kampanyalar yüklenemedi. Bağlantınızı kontrol edin, biraz bekleyin, sonra yeniden Kampanya öner’e dokunun.'],
    'No campaigns match those choices. Untick a cause or place, then tap Suggest campaigns again.': ['لا حملات تطابق هذه الاختيارات. ألغِ قضية أو مكانًا ثم اضغط «اقترح حملات» مجددًا.', 'ان انتخابات سے کوئی مہم نہیں ملی۔ کوئی مقصد یا جگہ ہٹا کر دوبارہ کوشش کریں۔', 'Aucune campagne ne correspond. Décochez une cause ou un lieu, puis réessayez.', 'Bu seçimlere uyan kampanya yok. Bir alan ya da yer kaldırıp yeniden deneyin.'],
    'Add the first day of Ramadan under “Today’s prices and amounts” in What I owe, then try again.': ['أضف أول يوم من رمضان في «أسعار اليوم والمبالغ» ضمن «ما عليّ»، ثم حاول مجددًا.', '«مجھ پر کیا واجب ہے» میں «آج کی قیمتیں اور رقوم» کے تحت رمضان کا پہلا دن لکھیں، پھر دوبارہ کوشش کریں۔', 'Ajoutez le premier jour du Ramadan dans « Prix et montants du jour » de Ce que je dois, puis réessayez.', 'Borcum bölümündeki “Bugünkü fiyatlar ve tutarlar” altına Ramazan’ın ilk gününü ekleyin ve tekrar deneyin.'],
    'Open the file to add the reminders to your calendar': ['افتح الملف لإضافة التذكيرات إلى تقويمك', 'یاد دہانیاں کیلنڈر میں ڈالنے کے لیے فائل کھولیں', 'Ouvrez le fichier pour ajouter les rappels à votre agenda', 'Hatırlatmaları takvime eklemek için dosyayı açın'],
    'Copied. Paste it anywhere.': ['تم النسخ. الصقه في أي مكان.', 'کاپی ہو گیا۔ کہیں بھی پیسٹ کریں۔', 'Copié. Collez-le où vous voulez.', 'Kopyalandı. İstediğiniz yere yapıştırın.'],
    'This browser can’t share your location. Pick the nearest city instead.': ['لا يستطيع هذا المتصفح مشاركة موقعك. اختر أقرب مدينة.', 'یہ براؤزر آپ کا مقام نہیں بتا سکتا۔ قریب ترین شہر چنیں۔', 'Ce navigateur ne peut pas partager votre position. Choisissez la ville la plus proche.', 'Bu tarayıcı konumunuzu paylaşamıyor. En yakın şehri seçin.'],
    'Got it. Reminders will be at sunset where you are.': ['تم. ستكون التذكيرات عند الغروب حيث أنت.', 'ٹھیک ہے۔ یاد دہانیاں آپ کے مقام کے غروب پر ہوں گی۔', 'C’est noté. Les rappels seront au coucher du soleil là où vous êtes.', 'Tamam. Hatırlatmalar bulunduğunuz yerde gün batımında olacak.'],
    'Couldn’t get your location. Pick the nearest city instead.': ['تعذّر تحديد موقعك. اختر أقرب مدينة.', 'آپ کا مقام نہیں مل سکا۔ قریب ترین شہر چنیں۔', 'Position introuvable. Choisissez la ville la plus proche.', 'Konumunuz alınamadı. En yakın şehri seçin.'],
    'A campaign in your plan ended, so Ada swapped in a similar one.': ['انتهت حملة في خطتك، فاستبدلتها Ada بحملة مشابهة.', 'آپ کے منصوبے کی ایک مہم ختم ہو گئی، Ada نے اس جیسی دوسری مہم لگا دی۔', 'Une campagne de votre plan s’est terminée : Ada l’a remplacée par une campagne similaire.', 'Planınızdaki bir kampanya bitti; Ada benzer bir kampanya koydu.'],
    'Add how many people each person pays for, then try again.': ['أضف عدد من يدفع عنهم كل شخص، ثم حاول مجددًا.', 'ہر فرد کتنوں کا دے گا، لکھ کر دوبارہ کوشش کریں۔', 'Indiquez pour combien de personnes chacun paie, puis réessayez.', 'Her kişinin kaç kişi için ödediğini ekleyin ve tekrar deneyin.'],
    'Link copied. Paste it into your family chat.': ['تم نسخ الرابط. الصقه في محادثة العائلة.', 'لنک کاپی ہو گیا۔ خاندان کے گروپ میں پیسٹ کریں۔', 'Lien copié. Collez-le dans la discussion familiale.', 'Bağlantı kopyalandı. Aile sohbetine yapıştırın.'],
    'Add at least one campaign first.': ['أضف حملة واحدة على الأقل أولًا.', 'پہلے کم از کم ایک مہم شامل کریں۔', 'Ajoutez d’abord au moins une campagne.', 'Önce en az bir kampanya ekleyin.'],
    'No other campaigns match right now. Tap “Add or browse campaigns” to choose one.': ['لا حملات أخرى مطابقة الآن. اضغط «أضف أو تصفّح الحملات» للاختيار.', 'ابھی کوئی اور مہم نہیں ملی۔ چننے کے لیے «مہمات شامل کریں یا دیکھیں» دبائیں۔', 'Aucune autre campagne pour l’instant. Touchez « Ajouter ou parcourir des campagnes » pour en choisir une.', 'Şu an başka uyan kampanya yok. Seçmek için “Kampanya ekle veya göz at”a dokunun.'],
    'Campaigns couldn’t load. If Ada was asleep, it can take a minute to wake up. Try again.': ['تعذّر تحميل الحملات. إن كانت Ada نائمة فقد تحتاج دقيقة لتستيقظ. حاول مجددًا.', 'مہمات لوڈ نہیں ہو سکیں۔ اگر Ada سو رہی تھی تو جاگنے میں ایک منٹ لگ سکتا ہے۔ دوبارہ کوشش کریں۔', 'Les campagnes n’ont pas pu charger. Si Ada était en veille, il faut parfois une minute. Réessayez.', 'Kampanyalar yüklenemedi. Ada uykudaysa uyanması bir dakika sürebilir. Tekrar deneyin.'],
    'Couldn’t share from this browser. Take a screenshot of your Ada card instead.': ['تعذّرت المشاركة من هذا المتصفح. التقط لقطة شاشة بدلًا من ذلك.', 'اس براؤزر سے شیئر نہیں ہو سکا۔ اسکرین شاٹ لے لیں۔', 'Partage impossible depuis ce navigateur. Faites plutôt une capture d’écran.', 'Bu tarayıcıdan paylaşılamadı. Bunun yerine ekran görüntüsü alın.'],

    // rules notes
    'Enter today’s gold and silver prices to check the nisab.': ['أدخل أسعار الذهب والفضة اليوم للتحقق من النصاب.', 'نصاب جانچنے کے لیے آج کی سونے اور چاندی کی قیمت لکھیں۔', 'Saisissez les prix du jour de l’or et de l’argent pour vérifier le nisab.', 'Nisabı kontrol etmek için bugünkü altın ve gümüş fiyatlarını girin.'],
    'Zakat is due once your wealth has stayed at or above the nisab for one lunar year. You can still pay early.': ['تجب الزكاة إذا بقي مالك عند النصاب أو فوقه حولًا قمريًا. ويجوز لك التعجيل بها.', 'زکوٰۃ تب واجب ہوتی ہے جب آپ کی دولت ایک قمری سال نصاب یا اس سے اوپر رہے۔ آپ پہلے بھی ادا کر سکتے ہیں۔', 'La Zakat est due quand vos biens restent au niveau du nisab ou au-dessus pendant une année lunaire. Vous pouvez quand même payer en avance.', 'Zekât, malınız bir kamerî yıl nisapta ya da üzerinde kalınca farz olur. Yine de erken ödeyebilirsiniz.'],
    'Retirement: you chose to pay when you can access the money. Keep a note — Zakat for each past year will be due then.': ['التقاعد: اخترت الدفع عندما تصل إلى المال. دوّن ذلك — ستجب زكاة كل سنة ماضية حينها.', 'ریٹائرمنٹ: آپ نے رقم تک رسائی پر ادا کرنے کا انتخاب کیا۔ یاد رکھیں — تب ہر گزشتہ سال کی زکوٰۃ واجب ہوگی۔', 'Retraite : vous avez choisi de payer quand vous aurez accès à l’argent. Notez-le — la Zakat de chaque année passée sera due à ce moment-là.', 'Emeklilik: paraya erişince ödemeyi seçtiniz. Not alın — geçmiş her yılın zekâtı o zaman ödenecek.'],
    'Make up these fasts before next Ramadan. No payment is due — Fidya does not replace a fast you can still make up.': ['اقضِ هذه الأيام قبل رمضان القادم. لا يجب دفع شيء — فالفدية لا تُغني عن صيام يمكنك قضاؤه.', 'یہ روزے اگلے رمضان سے پہلے قضا کریں۔ کوئی ادائیگی واجب نہیں — فدیہ اس روزے کی جگہ نہیں لیتا جس کی قضا ممکن ہو۔', 'Rattrapez ces jeûnes avant le prochain Ramadan. Rien à payer — la Fidya ne remplace pas un jeûne que vous pouvez encore rattraper.', 'Bu oruçları gelecek Ramazan’dan önce kaza edin. Ödeme gerekmez — fidye, kaza edebileceğiniz orucun yerini tutmaz.'],
    'Pay Fidya: feed one person for each day. If your health later returns, make up the fasts — the Fidya counts as charity.': ['ادفع الفدية: إطعام مسكين عن كل يوم. إن عادت صحتك لاحقًا فاقضِ الأيام — وتُحتسب الفدية صدقة.', 'فدیہ ادا کریں: ہر دن کے بدلے ایک مسکین کو کھانا۔ اگر بعد میں صحت لوٹ آئے تو قضا کریں — فدیہ صدقہ شمار ہوگا۔', 'Payez la Fidya : nourrir une personne par jour. Si votre santé revient plus tard, rattrapez les jeûnes — la Fidya comptera comme aumône.', 'Fidye ödeyin: her gün için bir kişiyi doyurun. Sağlığınız sonradan düzelirse oruçları kaza edin — fidye sadaka sayılır.'],
    'Make up the fasts. If you fasted out of fear for the baby only (not your own health), your school also asks for Fidya per day — add it below if that applies.': ['اقضِ الأيام. إن أفطرتِ خوفًا على الطفل فقط (لا على صحتك)، فمذهبك يوجب أيضًا فدية عن كل يوم — أضيفيها أدناه إن انطبق ذلك.', 'روزوں کی قضا کریں۔ اگر صرف بچے کے خوف سے روزہ چھوڑا (اپنی صحت کے لیے نہیں) تو آپ کا مسلک فی دن فدیہ بھی کہتا ہے — لاگو ہو تو نیچے شامل کریں۔', 'Rattrapez les jeûnes. Si vous n’avez pas jeûné par crainte pour le bébé seulement (pas pour votre santé), votre école demande aussi une Fidya par jour — ajoutez-la ci-dessous si c’est le cas.', 'Oruçları kaza edin. Yalnızca bebek için endişeyle (kendi sağlığınız için değil) tutmadıysanız mezhebiniz gün başına fidye de ister — uygunsa aşağıya ekleyin.'],
    'Make up the fasts. No Fidya is due in the Hanafi school.': ['اقضِ الأيام. لا فدية في المذهب الحنفي.', 'روزوں کی قضا کریں۔ حنفی مسلک میں فدیہ واجب نہیں۔', 'Rattrapez les jeûnes. Pas de Fidya dans l’école hanafite.', 'Oruçları kaza edin. Hanefî mezhebinde fidye gerekmez.'],
    'Make up the fasts. Schools differ on adding Fidya when the fear was only for the baby — check with a scholar.': ['اقضِ الأيام. تختلف المذاهب في إضافة الفدية إذا كان الخوف على الطفل فقط — استشر عالمًا.', 'روزوں کی قضا کریں۔ صرف بچے کے خوف کی صورت میں فدیہ کے بارے میں مسالک کا اختلاف ہے — کسی عالم سے پوچھیں۔', 'Rattrapez les jeûnes. Les écoles divergent sur la Fidya quand la crainte concernait seulement le bébé — demandez à un savant.', 'Oruçları kaza edin. Endişe yalnızca bebek içinse fidye konusunda mezhepler farklıdır — bir âlime danışın.'],
    'Make up the fasts. In the Hanafi school no Fidya is added for the delay.': ['اقضِ الأيام. لا تُضاف فدية للتأخير في المذهب الحنفي.', 'روزوں کی قضا کریں۔ حنفی مسلک میں تاخیر پر فدیہ نہیں۔', 'Rattrapez les jeûnes. Dans l’école hanafite, aucune Fidya n’est ajoutée pour le retard.', 'Oruçları kaza edin. Hanefî mezhebinde gecikme için fidye eklenmez.'],
    'Make up the fasts. Most schools (not Hanafi) also add one Fidya per day for the delay — shown here as the cautious option.': ['اقضِ الأيام. تضيف معظم المذاهب (غير الحنفي) فدية عن كل يوم للتأخير — معروضة هنا احتياطًا.', 'روزوں کی قضا کریں۔ اکثر مسالک (حنفی کے سوا) تاخیر پر فی دن ایک فدیہ بھی رکھتے ہیں — احتیاطاً یہاں دکھایا گیا ہے۔', 'Rattrapez les jeûnes. La plupart des écoles (sauf hanafite) ajoutent une Fidya par jour pour le retard — indiqué ici par prudence.', 'Oruçları kaza edin. Çoğu mezhep (Hanefî hariç) gecikme için gün başına bir fidye de ekler — ihtiyaten gösterildi.'],
    'Make up the fasts and pay one Fidya per day for the delay.': ['اقضِ الأيام وادفع فدية عن كل يوم للتأخير.', 'روزوں کی قضا کریں اور تاخیر پر فی دن ایک فدیہ دیں۔', 'Rattrapez les jeûnes et payez une Fidya par jour de retard.', 'Oruçları kaza edin ve gecikme için gün başına bir fidye ödeyin.'],
    'Make up each fast and repent. In your school, Kaffarah is only for breaking a fast through intercourse.': ['اقضِ كل يوم وتُب. في مذهبك لا تجب الكفارة إلا بالإفطار بالجماع.', 'ہر روزے کی قضا کریں اور توبہ کریں۔ آپ کے مسلک میں کفارہ صرف جماع سے روزہ توڑنے پر ہے۔', 'Rattrapez chaque jeûne et repentez-vous. Dans votre école, la Kaffara ne concerne que le jeûne rompu par un rapport conjugal.', 'Her orucu kaza edin ve tövbe edin. Mezhebinizde kefaret yalnızca cinsel ilişkiyle bozulan oruç içindir.'],
    'Hanafi and Maliki scholars require Kaffarah here; Shafi’i and Hanbali do not. Shown as the cautious option. Kaffarah is fasting 60 days in a row. Feeding 60 people is only for someone who can’t fast them.': ['يوجب علماء الحنفية والمالكية الكفارة هنا، ولا يوجبها الشافعية والحنابلة. معروضة احتياطًا. الكفارة صيام 60 يومًا متتابعة، والإطعام لـ60 مسكينًا لمن لا يستطيع الصيام فقط.', 'حنفی اور مالکی علما یہاں کفارہ واجب کرتے ہیں؛ شافعی اور حنبلی نہیں۔ احتیاطاً دکھایا گیا ہے۔ کفارہ لگاتار 60 روزے ہیں۔ 60 مسکینوں کو کھانا صرف اس کے لیے ہے جو روزے نہ رکھ سکے۔', 'Les savants hanafites et malékites exigent ici la Kaffara ; les chaféites et hanbalites non. Indiqué par prudence. La Kaffara consiste à jeûner 60 jours d’affilée. Nourrir 60 personnes n’est que pour qui ne peut pas jeûner.', 'Hanefî ve Mâlikî âlimler burada kefaret gerektirir; Şâfiî ve Hanbelî gerektirmez. İhtiyaten gösterildi. Kefaret art arda 60 gün oruçtur. 60 kişiyi doyurmak yalnızca oruç tutamayan içindir.'],
    'Kaffarah is fasting 60 days in a row. Feeding 60 people is only for someone who can’t fast them.': ['الكفارة صيام 60 يومًا متتابعة، والإطعام لـ60 مسكينًا لمن لا يستطيع الصيام فقط.', 'کفارہ لگاتار 60 روزے ہیں۔ 60 مسکینوں کو کھانا صرف اس کے لیے ہے جو روزے نہ رکھ سکے۔', 'La Kaffara consiste à jeûner 60 jours d’affilée. Nourrir 60 personnes n’est que pour qui ne peut pas jeûner.', 'Kefaret art arda 60 gün oruçtur. 60 kişiyi doyurmak yalnızca oruç tutamayan içindir.'],
    'Make up the fast and do Kaffarah: fast 60 days in a row, or feed 60 people only if you can’t fast.': ['اقضِ اليوم وأدِّ الكفارة: صيام 60 يومًا متتابعة، أو إطعام 60 مسكينًا فقط إن لم تستطع الصيام.', 'روزے کی قضا کریں اور کفارہ ادا کریں: لگاتار 60 روزے، یا صرف روزے نہ رکھ سکیں تو 60 مسکینوں کو کھانا۔', 'Rattrapez le jeûne et faites la Kaffara : jeûner 60 jours d’affilée, ou nourrir 60 personnes seulement si vous ne pouvez pas jeûner.', 'Orucu kaza edin ve kefaret yapın: art arda 60 gün oruç ya da ancak tutamıyorsanız 60 kişiyi doyurmak.'],
    'In the Hanafi school, one Kaffarah covers all the fasts broken in the same Ramadan, as long as you didn’t complete a Kaffarah in between.': ['في المذهب الحنفي، تكفي كفارة واحدة عن كل ما أُفطر في رمضان نفسه، ما لم تُؤدِّ كفارة بينها.', 'حنفی مسلک میں ایک ہی رمضان میں توڑے گئے سب روزوں کے لیے ایک کفارہ کافی ہے، بشرطیکہ درمیان میں کفارہ ادا نہ کیا ہو۔', 'Dans l’école hanafite, une seule Kaffara couvre tous les jeûnes rompus dans le même Ramadan, tant que vous n’avez pas accompli de Kaffara entre-temps.', 'Hanefî mezhebinde, arada kefaret tamamlanmadıkça aynı Ramazan’da bozulan tüm oruçlar için tek kefaret yeterlidir.'],
    'The Maliki, Shafi’i and Hanbali schools count one Kaffarah for each day broken. Hanafi scholars say one covers them all in the same Ramadan. Shown here as the cautious option. Ask a scholar you trust.': ['يوجب المالكية والشافعية والحنابلة كفارة عن كل يوم أُفطر. ويرى الحنفية أن كفارة واحدة تكفي عنها كلها في رمضان نفسه. معروضة هنا احتياطًا. اسأل عالمًا تثق به.', 'مالکی، شافعی اور حنبلی مسالک ہر توڑے گئے دن کا الگ کفارہ گنتے ہیں۔ حنفی علما کے نزدیک ایک ہی رمضان میں ایک کفارہ سب کے لیے کافی ہے۔ احتیاطاً یہاں دکھایا گیا ہے۔ کسی معتبر عالم سے پوچھیں۔', 'Les écoles malékite, chaféite et hanbalite comptent une Kaffara par jour rompu. Les hanafites disent qu’une seule les couvre tous dans le même Ramadan. Indiqué ici par prudence. Demandez à un savant de confiance.', 'Mâlikî, Şâfiî ve Hanbelî mezhepleri bozulan her gün için bir kefaret sayar. Hanefî âlimlere göre aynı Ramazan’da tek kefaret hepsine yeter. İhtiyaten gösterildi. Güvendiğiniz bir âlime danışın.'],
    'Hanafi scholars count it. Choose "cautious" to include it.': ['يحتسبه علماء الحنفية. اختر «الأحوط» لاحتسابه.', 'حنفی علما اسے شمار کرتے ہیں۔ شامل کرنے کے لیے «احتیاط والا» چنیں۔', 'Les hanafites le comptent. Choisissez « prudent » pour l’inclure.', 'Hanefî âlimler sayar. Dahil etmek için “ihtiyatlı”yı seçin.'],
    'Many scholars advise the silver nisab when you hold cash, because it benefits the poor.': ['ينصح كثير من العلماء بنصاب الفضة لمن يملك نقدًا، لأنه أنفع للفقراء.', 'نقدی رکھنے والوں کو بہت سے علما چاندی کا نصاب تجویز کرتے ہیں کیونکہ اس میں غریبوں کا فائدہ ہے۔', 'Beaucoup de savants conseillent le nisab de l’argent quand on détient des liquidités, car il profite aux pauvres.', 'Nakit sahibi için birçok âlim gümüş nisabını önerir; çünkü yoksulların yararınadır.'],
    'Finding campaigns…': ['جارٍ البحث عن حملات…', 'مہمات تلاش ہو رہی ہیں…', 'Recherche de campagnes…', 'Kampanyalar aranıyor…'],
    'Ada is picking campaigns for you…': ['تختار Ada حملات لك…', 'Ada آپ کے لیے مہمات چن رہی ہے…', 'Ada choisit des campagnes pour vous…', 'Ada sizin için kampanya seçiyor…'],
    'Loading campaigns…': ['جارٍ تحميل الحملات…', 'مہمات لوڈ ہو رہی ہیں…', 'Chargement des campagnes…', 'Kampanyalar yükleniyor…'],
    'For example: I have 2 lakh in the bank and 3 tolas of 22 karat gold. We’re 6 people. I missed 4 fasts when I was sick.': ['اكتب بالإنجليزية، مثلًا: I have 2 lakh in the bank and 3 tolas of 22 karat gold. We’re 6 people.', 'انگریزی میں لکھیں، مثلاً: I have 2 lakh in the bank and 3 tolas of 22 karat gold. We’re 6 people.', 'Écrivez en anglais, par ex. : I have 2 lakh in the bank and 3 tolas of 22 karat gold. We’re 6 people.', 'İngilizce yazın, örneğin: I have 2 lakh in the bank and 3 tolas of 22 karat gold. We’re 6 people.'],
    // cities
    'Karachi': ['كراتشي', 'کراچی', 'Karachi', 'Karaçi'],
    'Lahore': ['لاهور', 'لاہور', 'Lahore', 'Lahor'],
    'Islamabad': ['إسلام آباد', 'اسلام آباد', 'Islamabad', 'İslamabad'],
    'London': ['لندن', 'لندن', 'Londres', 'Londra'],
    'Birmingham': ['برمنغهام', 'برمنگھم', 'Birmingham', 'Birmingham'],
    'Manchester': ['مانشستر', 'مانچسٹر', 'Manchester', 'Manchester'],
    'Paris': ['باريس', 'پیرس', 'Paris', 'Paris'],
    'Berlin': ['برلين', 'برلن', 'Berlin', 'Berlin'],
    'Amsterdam': ['أمستردام', 'ایمسٹرڈیم', 'Amsterdam', 'Amsterdam'],
    'New York': ['نيويورك', 'نیویارک', 'New York', 'New York'],
    'Chicago': ['شيكاغو', 'شکاگو', 'Chicago', 'Chicago'],
    'Houston': ['هيوستن', 'ہیوسٹن', 'Houston', 'Houston'],
    'Los Angeles': ['لوس أنجلوس', 'لاس اینجلس', 'Los Angeles', 'Los Angeles'],
    'Toronto': ['تورنتو', 'ٹورنٹو', 'Toronto', 'Toronto'],
    'Dubai': ['دبي', 'دبئی', 'Dubaï', 'Dubai'],
    'Riyadh': ['الرياض', 'ریاض', 'Riyad', 'Riyad'],
    'Cairo': ['القاهرة', 'قاہرہ', 'Le Caire', 'Kahire'],
    'Istanbul': ['إسطنبول', 'استنبول', 'Istanbul', 'İstanbul'],
    'Kuala Lumpur': ['كوالالمبور', 'کوالالمپور', 'Kuala Lumpur', 'Kuala Lumpur'],
    'Jakarta': ['جاكرتا', 'جکارتہ', 'Jakarta', 'Cakarta'],
    'Sydney': ['سيدني', 'سڈنی', 'Sydney', 'Sidney'],
    'My location': ['موقعي', 'میرا مقام', 'Ma position', 'Konumum'],
    'One meal for each day you can’t make up': ['وجبة عن كل يوم لا تستطيع قضاءه', 'ہر اس دن کے بدلے ایک کھانا جس کی قضا ممکن نہیں', 'Un repas par jour que vous ne pouvez pas rattraper', 'Kaza edemediğiniz her gün için bir öğün'],
    'Nothing due': ['لا شيء مستحق', 'کچھ واجب نہیں', 'Rien de dû', 'Borç yok'],
    'What you have is below the nisab (the minimum)': ['ما تملكه دون النصاب (الحد الأدنى)', 'آپ کی ملکیت نصاب (کم از کم حد) سے کم ہے', 'Ce que vous possédez est sous le nisab (le minimum)', 'Malınız nisabın (asgari sınırın) altında'],
    'No Zakat due': ['لا زكاة عليك', 'زکوٰۃ واجب نہیں', 'Pas de Zakat due', 'Zekât gerekmez'],
    'All settled': ['اكتمل كل شيء', 'سب مکمل', 'Tout est réglé', 'Hepsi tamam'],
    'Settled': ['مكتمل', 'مکمل', 'Réglé', 'Tamam'],
    'Partly given': ['أُعطي جزئيًا', 'کچھ دیا گیا', 'Donné en partie', 'Kısmen verildi'],
    'Your Ramadan dues are settled. May Allah accept it from you.': ['أدّيت ما عليك في رمضان. تقبّل الله منك.', 'آپ کے رمضان کے واجبات ادا ہو گئے۔ اللہ قبول فرمائے۔', 'Vos obligations du Ramadan sont réglées. Qu’Allah l’accepte de vous.', 'Ramazan borçlarınız ödendi. Allah kabul etsin.'],
    'is left. Tap any part to see how it was worked out.': ['. اضغط على أي جزء لترى طريقة حسابه.', 'باقی ہے۔ حساب دیکھنے کے لیے کسی بھی حصے کو دبائیں۔', 'reste à donner. Touchez une partie pour voir le calcul.', 'kaldı. Nasıl hesaplandığını görmek için bir bölüme dokunun.'],
    'Add what you own above to see your Zakat.': ['أضف ما تملكه أعلاه لترى زكاتك.', 'اپنی زکوٰۃ دیکھنے کے لیے اوپر اپنی ملکیت شامل کریں۔', 'Ajoutez ce que vous possédez ci-dessus pour voir votre Zakat.', 'Zekâtınızı görmek için yukarıya malınızı ekleyin.'],
    'Counted after withdrawal penalty. Some scholars count the full value.': ['محسوب بعد غرامة السحب. بعض العلماء يحتسبون القيمة كاملة.', 'نکالنے کے جرمانے کے بعد شمار کیا گیا۔ کچھ علما پوری رقم شمار کرتے ہیں۔', 'Compté après la pénalité de retrait. Certains savants comptent la valeur totale.', 'Çekim cezası düşülerek sayıldı. Bazı âlimler tam değeri sayar.'],
    'Count the full value': ['احتسب القيمة كاملة', 'پوری رقم شمار کریں', 'Compter la valeur totale', 'Tam değeri say'],
    'Counted at full value. Others count only what you could take out after penalty.': ['محسوب بالقيمة كاملة. ويحتسب آخرون ما يمكنك سحبه بعد الغرامة فقط.', 'پوری رقم شمار کی گئی۔ کچھ علما صرف وہ رقم شمار کرتے ہیں جو جرمانے کے بعد نکل سکے۔', 'Compté à la valeur totale. D’autres ne comptent que ce que vous pourriez retirer après pénalité.', 'Tam değer sayıldı. Bazıları yalnızca ceza sonrası çekebileceğinizi sayar.'],
    'Count after penalty': ['احتسب بعد الغرامة', 'جرمانے کے بعد شمار کریں', 'Compter après pénalité', 'Ceza sonrası say'],
    'Minus debts due now': ['ناقص الديون المستحقة الآن', 'منہا: ابھی واجب قرض', 'Moins les dettes exigibles', 'Eksi vadesi gelen borçlar'],
    'Gold you wear is counted, as the Hanafi school teaches.': ['يُحتسب الذهب الملبوس، كما في المذهب الحنفي.', 'پہنا ہوا سونا شمار ہوتا ہے، جیسا کہ حنفی مسلک میں ہے۔', 'L’or porté est compté, comme l’enseigne l’école hanafite.', 'Takılan altın, Hanefî mezhebine göre sayılır.'],
    'You’re counting gold you wear.': ['أنت تحتسب الذهب الملبوس.', 'آپ پہنا ہوا سونا شمار کر رہے ہیں۔', 'Vous comptez l’or porté.', 'Takılan altını sayıyorsunuz.'],
    'Follow my school instead': ['اتّبع مذهبي بدلًا من ذلك', 'میرے مسلک کے مطابق کریں', 'Suivre plutôt mon école', 'Mezhebime göre yap'],
    'Your school doesn’t count gold you wear regularly.': ['مذهبك لا يحتسب الذهب الملبوس بانتظام.', 'آپ کا مسلک باقاعدہ پہنے جانے والے سونے کو شمار نہیں کرتا۔', 'Votre école ne compte pas l’or porté régulièrement.', 'Mezhebiniz düzenli takılan altını saymaz.'],
    'Count it anyway': ['احتسبه على أي حال', 'پھر بھی شمار کریں', 'Le compter quand même', 'Yine de say'],
    'Breaking a fast on purpose needs Kaffarah: fasting 60 days in a row. Can you?': ['الإفطار عمدًا يوجب الكفارة: صيام 60 يومًا متتابعة. هل تستطيع؟', 'جان بوجھ کر روزہ توڑنے پر کفارہ ہے: لگاتار 60 روزے۔ کیا آپ رکھ سکتے ہیں؟', 'Rompre un jeûne volontairement demande une Kaffara : jeûner 60 jours d’affilée. Le pouvez-vous ?', 'Orucu bilerek bozmak kefaret gerektirir: art arda 60 gün oruç. Tutabilir misiniz?'],
    'Yes, I’ll fast 60 days': ['نعم، سأصوم 60 يومًا', 'جی ہاں، 60 روزے رکھوں گا/گی', 'Oui, je jeûnerai 60 jours', 'Evet, 60 gün oruç tutacağım'],
    'No, I’ll feed 60 people': ['لا، سأطعم 60 مسكينًا', 'نہیں، 60 مسکینوں کو کھانا کھلاؤں گا/گی', 'Non, je nourrirai 60 personnes', 'Hayır, 60 kişiyi doyuracağım'],
    'Fast 60 days in a row.': ['صيام 60 يومًا متتابعة.', 'لگاتار 60 روزے۔', 'Jeûner 60 jours d’affilée.', 'Art arda 60 gün oruç.'],
    'Can’t? Tap to change.': ['لا تستطيع؟ اضغط للتغيير.', 'نہیں رکھ سکتے؟ بدلنے کے لیے دبائیں۔', 'Impossible ? Touchez pour changer.', 'Tutamıyor musunuz? Değiştirmek için dokunun.'],
    'Cash': ['النقد', 'نقدی', 'Espèces', 'Nakit'],
    'Shares': ['الأسهم', 'حصص', 'Actions', 'Hisseler'],
    'Debts': ['الديون', 'قرض', 'Dettes', 'Borçlar'],
    'What should your giving support?': ['ماذا تريد أن يدعم عطاؤك؟', 'آپ کا عطیہ کس کام آئے؟', 'Que doivent soutenir vos dons ?', 'Bağışınız neyi desteklesin?'],
    'Pick any that matter to you, or none. Ada then finds trusted campaigns for them.': ['اختر ما يهمك، أو لا شيء. ثم تجد Ada حملات موثوقة لها.', 'جو آپ کے لیے اہم ہو چنیں، یا کچھ نہیں۔ پھر Ada ان کے لیے قابلِ اعتماد مہمات ڈھونڈے گی۔', 'Choisissez ce qui compte pour vous, ou rien. Ada trouve ensuite des campagnes de confiance.', 'Sizin için önemli olanları seçin ya da hiçbirini. Ada sonra güvenilir kampanyalar bulur.'],
    'Where?': ['أين؟', 'کہاں؟', 'Où ?', 'Nerede?'],
    'Pick campaigns for me': ['اختر لي حملات', 'میرے لیے مہمات چنیں', 'Choisir des campagnes pour moi', 'Benim için kampanya seç'],
    'I’ll choose myself': ['سأختار بنفسي', 'میں خود چنوں گا/گی', 'Je choisis moi-même', 'Kendim seçeceğim'],
    'Keep my campaigns': ['أبقِ حملاتي', 'میری مہمات رہنے دیں', 'Garder mes campagnes', 'Kampanyalarımı koru'],
    'Change and pick again': ['غيّر واختر من جديد', 'بدلیں اور دوبارہ چنیں', 'Modifier et choisir à nouveau', 'Değiştir ve yeniden seç'],
    'Any cause': ['أي قضية', 'کوئی بھی مقصد', 'Toute cause', 'Herhangi bir alan'],
    'Anywhere': ['أي مكان', 'کہیں بھی', 'Partout', 'Her yer'],
    '+ Stocks, pension, business or money owed? Add them here': ['+ أسهم أو معاش أو تجارة أو ديون لك؟ أضفها هنا', '+ حصص، پنشن، کاروبار یا کسی پر قرض؟ یہاں شامل کریں', '+ Actions, retraite, commerce ou argent qu’on vous doit ? Ajoutez-les ici', '+ Hisse, emeklilik, ticaret ya da alacak mı var? Buraya ekleyin'],
    'Only if you have them. Leave the rest empty.': ['فقط إن كانت لديك. اترك الباقي فارغًا.', 'صرف اگر آپ کے پاس ہوں۔ باقی خالی چھوڑ دیں۔', 'Seulement si vous en avez. Laissez le reste vide.', 'Yalnızca varsa. Gerisini boş bırakın.'],
    'Today’s value': ['بقيمة اليوم', 'آج کی قیمت', 'Valeur du jour', 'Bugünkü değer'],
    'Pension, 401(k) or IRA': ['معاش أو 401(k) أو IRA', 'پنشن، 401(k) یا IRA', 'Retraite, 401(k) ou IRA', 'Emeklilik, 401(k) ya da IRA'],
    'Counted after a 30% withdrawal penalty. You can change this later.': ['يُحتسب بعد غرامة سحب 30%. يمكنك تغيير ذلك لاحقًا.', '30% جرمانے کے بعد شمار ہوتا ہے۔ بعد میں بدل سکتے ہیں۔', 'Compté après une pénalité de retrait de 30 %. Modifiable ensuite.', '%30 çekim cezası düşülerek sayılır. Sonra değiştirebilirsiniz.'],
    'That you expect back': ['وتتوقع استردادها', 'جو واپس ملنے کی امید ہے', 'Que vous comptez récupérer', 'Geri almayı beklediğiniz'],
    'Bills, card balance or loan payment due now. Taken off.': ['فواتير أو رصيد بطاقة أو قسط قرض مستحق الآن. يُخصم.', 'بل، کارڈ بیلنس یا قرض کی واجب قسط۔ منہا ہوگا۔', 'Factures, solde de carte ou échéance de prêt dus maintenant. Déduits.', 'Şimdi ödenecek fatura, kart borcu ya da kredi taksiti. Düşülür.'],
    'Silver, more gold items and other details are under “Change the details” on the next screen.': ['الفضة وقطع الذهب الإضافية وغيرها في «غيّر التفاصيل» في الشاشة التالية.', 'چاندی، مزید سونا اور دیگر تفصیل اگلی اسکرین پر «تفصیل بدلیں» میں ہے۔', 'L’argent, d’autres objets en or et le reste sont dans « Modifier les détails » à l’écran suivant.', 'Gümüş, diğer altınlar ve öteki ayrıntılar sonraki ekranda “Ayrıntıları değiştir” altında.'],
  };

  // Words that stay as they are in every language (brand names, currency code).
  const KEEP = /^[\u2066\u2069]*(Ada|LaunchGood|Rs|Rs [\d,.•]+|[\d,.]+ ?Rs|Al-Baqarah)[\u2066\u2069]*$/;

  // ---------- patterns: [regex, {ar, ur, fr, tr}] ; value is a template ("$1" raw, "{1}" translated) or fn(m, t) ----------
  const P = [
    [/^(Gold \(24k\)|Silver) (.+)\/g, (your price|price as of (.+))$/, {
      ar: (m) => `${m[1] === 'Silver' ? 'الفضة' : 'الذهب (عيار 24)'} ${m[2]}/غ، ${m[4] ? `السعر بتاريخ ${dt(m[4])}` : 'سعرك أنت'}`,
      ur: (m) => `${m[1] === 'Silver' ? 'چاندی' : 'سونا (24 قیراط)'} ${m[2]} فی گرام، ${m[4] ? `قیمت بتاریخ ${dt(m[4])}` : 'آپ کی قیمت'}`,
      fr: (m) => `${m[1] === 'Silver' ? 'Argent' : 'Or (24 carats)'} ${m[2]}/g, ${m[4] ? `prix au ${dt(m[4])}` : 'votre prix'}`,
      tr: (m) => `${m[1] === 'Silver' ? 'Gümüş' : 'Altın (24 ayar)'} ${m[2]}/g, ${m[4] ? `${dt(m[4])} fiyatı` : 'sizin fiyatınız'}` }],
    [/^Your plan · Ramadan (\d+)$/, { ar: 'خطتك · رمضان $1', ur: 'آپ کا منصوبہ · رمضان $1', fr: 'Votre plan · Ramadan $1', tr: 'Planınız · Ramazan $1' }],
    [/^Ramadan (\d+)$/, { ar: 'رمضان $1', ur: 'رمضان $1', fr: 'Ramadan $1', tr: 'Ramazan $1' }],
    [/^2\.5% of the (.+) you have$/, { ar: '2.5% من $1 التي تملكها', ur: 'آپ کے $1 کا 2.5%', fr: '2,5 % des $1 que vous possédez', tr: 'Sahip olduğunuz $1 üzerinden %2,5' }],
    [/^2\.5% of (.+)$/, { ar: '2.5% من $1', ur: '$1 کا 2.5%', fr: '2,5 % de $1', tr: '$1 üzerinden %2,5' }],
    [/^(\d+) (?:people|person) × (.+)$/, { ar: (m) => `${ar(m[1], 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا')} × ${m[2]}`, ur: (m) => `${m[1]} افراد × ${m[2]}`, fr: (m) => `${fr(m[1], 'personne', 'personnes')} × ${m[2]}`, tr: '$1 kişi × $2' }],
    [/^(\d+) (?:people|person)$/, { ar: (m) => ar(m[1], 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا'), ur: (m) => ur(m[1], 'فرد', 'افراد'), fr: (m) => fr(m[1], 'personne', 'personnes'), tr: '$1 kişi' }],
    [/^For (\d+) (?:people|person)$/, { ar: (m) => `عن ${ar(m[1], 'شخص واحد', 'شخصين', 'أشخاص', 'شخصًا')}`, ur: (m) => `${ur(m[1], 'فرد', 'افراد')} کا`, fr: (m) => `Pour ${fr(m[1], 'personne', 'personnes')}`, tr: '$1 kişi için' }],
    [/^Fast 60 days in a row(?: \(× (\d+)\))?\. Can’t\? Tap to change\.$/, { ar: (m) => `صيام 60 يومًا متتابعة${m[1] ? ` (× ${m[1]})` : ''}. لا تستطيع؟ اضغط للتغيير.`, ur: (m) => `لگاتار 60 روزے${m[1] ? ` (× ${m[1]})` : ''}۔ نہیں رکھ سکتے؟ بدلنے کے لیے دبائیں۔`, fr: (m) => `Jeûner 60 jours d’affilée${m[1] ? ` (× ${m[1]})` : ''}. Impossible ? Touchez pour changer.`, tr: (m) => `Art arda 60 gün oruç${m[1] ? ` (× ${m[1]})` : ''}. Tutamıyor musunuz? Değiştirmek için dokunun.` }],
    [/^(\d+) to fast$/, { ar: (m) => `${ar(m[1], 'يوم واحد', 'يومان', 'أيام', 'يومًا')} للصيام`, ur: '$1 روزے رکھنے ہیں', fr: '$1 à jeûner', tr: '$1 gün oruç' }],
    [/^about (.+) on the campaign page$/, { ar: 'نحو $1 في صفحة الحملة', ur: 'مہم کے صفحے پر تقریباً $1', fr: 'environ $1 sur la page de la campagne', tr: 'kampanya sayfasında yaklaşık $1' }],
    [/^about (.+)$/, { ar: 'نحو $1', ur: 'تقریباً $1', fr: 'environ $1', tr: 'yaklaşık $1' }],
    [/^(\d+) days? until Eid$/, { ar: (m) => `${ar(m[1], 'يوم واحد', 'يومان', 'أيام', 'يومًا')} حتى العيد`, ur: '$1 دن عید تک', fr: (m) => `${fr(m[1], 'jour', 'jours')} avant l’Aïd`, tr: 'Bayrama $1 gün' }],
    [/^(\d+) days?$/, { ar: (m) => ar(m[1], 'يوم واحد', 'يومان', 'أيام', 'يومًا'), ur: '$1 دن', fr: (m) => fr(m[1], 'jour', 'jours'), tr: '$1 gün' }],
    [/^Nights (\d+) to (\d+)$/, { ar: 'الليالي من $1 إلى $2', ur: 'راتیں $1 سے $2', fr: 'Nuits $1 à $2', tr: '$1-$2. geceler' }],
    [/^Night (\d+) tonight: (\d+) gifts?( · (.+?))?( \(incl\. Zakat al-Fitr\))?$/, { ar: (m) => `الليلة ${m[1]}: ${ar(m[2], 'عطاء واحد', 'عطاءان', 'عطايا', 'عطاءً')}${m[4] ? ` · ${m[4]}` : ''}${m[5] ? ' (مع زكاة الفطر)' : ''}`, ur: (m) => `آج رات ${m[1]}: ${ur(m[2], 'عطیہ', 'عطیات')}${m[4] ? ` · ${m[4]}` : ''}${m[5] ? ' (صدقۂ فطر سمیت)' : ''}`, fr: (m) => `Nuit ${m[1]} ce soir : ${fr(m[2], 'don', 'dons')}${m[4] ? ` · ${m[4]}` : ''}${m[5] ? ' (Zakat al-Fitr incluse)' : ''}`, tr: (m) => `Bu gece ${m[1]}. gece: ${m[2]} bağış${m[4] ? ` · ${m[4]}` : ''}${m[5] ? ' (fitre dahil)' : ''}` }],
    [/^Night (\d+): a preview$/, { ar: 'الليلة $1: معاينة', ur: 'رات $1: جھلک', fr: 'Nuit $1 : aperçu', tr: '$1. gece: önizleme' }],
    [/^Night (\d+) is waiting:$/, { ar: 'الليلة $1 بانتظارك:', ur: 'رات $1 انتظار میں ہے:', fr: 'La nuit $1 vous attend :', tr: '$1. gece sizi bekliyor:' }],
    [/^Night (\d+): (.+)$/, { ar: 'الليلة $1: $2', ur: 'رات $1: $2', fr: 'Nuit $1 : $2', tr: '$1. gece: $2' }],
    [/^Night (\d+) \((.+)\): Maghrib in (.+) is about$/, { ar: 'الليلة $1 ($2): المغرب في $3 نحو', ur: 'رات $1 ($2): $3 میں مغرب تقریباً', fr: 'Nuit $1 ($2) : le Maghrib à $3 est vers', tr: '$1. gece ($2): $3 için akşam ezanı yaklaşık' }],
    [/^Night (\d+)$/, { ar: 'الليلة $1', ur: 'رات $1', fr: 'Nuit $1', tr: '$1. gece' }],
    [/^Tonight is night (\d+):$/, { ar: 'الليلة هي الليلة $1:', ur: 'آج رات $1ویں رات ہے:', fr: 'Ce soir, c’est la nuit $1 :', tr: 'Bu gece $1. gece:' }],
    [/^Next: night (\d+), in (\d+) days? \((.+)\):$/, { ar: (m) => `التالي: الليلة ${m[1]}، بعد ${ar(m[2], 'يوم واحد', 'يومين', 'أيام', 'يومًا')} (${m[3]}):`, ur: 'اگلی: رات $1، $2 دن بعد ($3):', fr: (m) => `Prochaine : nuit ${m[1]}, dans ${fr(m[2], 'jour', 'jours')} (${m[3]}) :`, tr: 'Sıradaki: $1. gece, $2 gün sonra ($3):' }],
    [/^Nothing planned tonight · Next: (.+)$/, { ar: 'لا شيء مخطط الليلة · التالي: $1', ur: 'آج رات کچھ طے نہیں · اگلی: $1', fr: 'Rien de prévu ce soir · Prochaine : $1', tr: 'Bu gece plan yok · Sıradaki: $1' }],
    [/^Your first giving night is in (\d+) days?$/, { ar: (m) => `أول ليلة عطاء بعد ${ar(m[1], 'يوم واحد', 'يومين', 'أيام', 'يومًا')}`, ur: 'پہلی عطیہ رات $1 دن بعد', fr: (m) => `Votre première nuit de don est dans ${fr(m[1], 'jour', 'jours')}`, tr: 'İlk bağış gecenize $1 gün var' }],
    [/^(\d+) gifts?$/, { ar: (m) => ar(m[1], 'عطاء واحد', 'عطاءان', 'عطايا', 'عطاءً'), ur: (m) => ur(m[1], 'عطیہ', 'عطیات'), fr: (m) => fr(m[1], 'don', 'dons'), tr: '$1 bağış' }],
    [/^(\d+) of (\d+) nights done$/, { ar: 'اكتملت $1 من $2 ليالٍ', ur: '$2 میں سے $1 راتیں مکمل', fr: '$1 nuits faites sur $2', tr: '$2 geceden $1 tamam' }],
    [/^(\d+) of (\d+) settled\. Each tick turns green once it’s all given\.$/, { ar: 'اكتمل $1 من $2. تصبح كل علامة خضراء عند إعطاء المبلغ كله.', ur: '$2 میں سے $1 مکمل۔ پوری رقم دینے پر ہر نشان سبز ہو جاتا ہے۔', fr: '$1 sur $2 réglés. Chaque coche devient verte une fois tout donné.', tr: '$2 kalemden $1 tamam. Hepsi verilince her işaret yeşile döner.' }],
    [/^(.+) of (.+?)( ✓)?$/, { ar: '$1 من $2$3', ur: '$2 میں سے $1$3', fr: '$1 sur $2$3', tr: '$1 / $2$3' }, (m) => /^[\d.,\s£$€Rs•]+$/.test(m[1]) || /^\d/.test(m[1]) || /[£$€]|Rs/.test(m[1])],
    [/^of (.+?)( ✓)?$/, { ar: 'من $1$2', ur: '$1 میں سے$2', fr: 'sur $1$2', tr: '/ $1$2' }],
    [/^raised of (.+)$/, { ar: 'جُمعت من $1', ur: '$1 میں سے جمع', fr: 'collectés sur $1', tr: '/ $1 toplandı' }],
    [/^(.+) owed$/, { ar: 'المستحق $1', ur: '$1 واجب', fr: '$1 dû', tr: '$1 borç' }],
    [/^(.+) given$/, { ar: 'المُعطى $1', ur: '$1 دیا', fr: '$1 donné', tr: '$1 verildi' }],
    [/^(.+) still to place$/, { ar: '$1 لم يُوزَّع بعد', ur: '$1 ابھی تقسیم کرنا باقی', fr: '$1 encore à répartir', tr: '$1 henüz yerleştirilmedi' }],
    [/^To pay for missed fasts: (.+)$/, { ar: 'للدفع عن الصيام الفائت: $1', ur: 'چھوٹے روزوں کی ادائیگی: $1', fr: 'À payer pour les jeûnes manqués : $1', tr: 'Kaçırılan oruçlar için ödenecek: $1' }],
    [/^Feeding 60 people(?: × (\d+))?, as you can’t fast$/, { ar: (m) => `إطعام 60 مسكينًا${m[1] ? ` × ${m[1]}` : ''}، لعجزك عن الصيام`, ur: (m) => `60 مسکینوں کو کھانا${m[1] ? ` × ${m[1]}` : ''}، کیونکہ آپ روزے نہیں رکھ سکتے`, fr: (m) => `Nourrir 60 personnes${m[1] ? ` × ${m[1]}` : ''}, car vous ne pouvez pas jeûner`, tr: (m) => `60 kişiyi doyurmak${m[1] ? ` × ${m[1]}` : ''}, oruç tutamadığınız için` }],
    [/^(?:Ada picked|Added) (\d+) campaigns? (?:for you|to your cart)$/, { ar: (m) => `اختارت Ada لك ${ar(m[1], 'حملة واحدة', 'حملتين', 'حملات', 'حملة')}`, ur: (m) => `Ada نے آپ کے لیے ${ur(m[1], 'مہم', 'مہمات')} چنیں`, fr: (m) => `Ada a choisi ${fr(m[1], 'campagne', 'campagnes')} pour vous`, tr: 'Ada sizin için $1 kampanya seçti' }],
    [/^(\d+) campaigns in your plan ended, so Ada swapped in similar ones\.$/, { ar: 'انتهت $1 حملات في خطتك، فاستبدلتها Ada بحملات مشابهة.', ur: 'آپ کے منصوبے کی $1 مہمات ختم ہو گئیں، Ada نے ان جیسی دوسری لگا دیں۔', fr: '$1 campagnes de votre plan se sont terminées : Ada les a remplacées par des campagnes similaires.', tr: 'Planınızdaki $1 kampanya bitti; Ada benzerlerini koydu.' }],
    [/^Silver nisab: (.+)$/, { ar: 'نصاب الفضة: $1', ur: 'چاندی کا نصاب: $1', fr: 'Nisab argent : $1', tr: 'Gümüş nisabı: $1' }],
    [/^Gold nisab: (.+)$/, { ar: 'نصاب الذهب: $1', ur: 'سونے کا نصاب: $1', fr: 'Nisab or : $1', tr: 'Altın nisabı: $1' }],
    [/^\(expected (.+)\)\. Give it before the Eid prayer\.$/, { ar: '(متوقع $1). أخرجها قبل صلاة العيد.', ur: '(متوقع $1)۔ عید کی نماز سے پہلے دیں۔', fr: '(prévu le $1). Donnez-la avant la prière de l’Aïd.', tr: '(tahmini $1). Bayram namazından önce verin.' }],
    [/^Due before Eid(?: \((.+)\))?$/, { ar: (m) => `مستحقة قبل العيد${m[1] ? ` (${m[1]})` : ''}`, ur: (m) => `عید سے پہلے واجب${m[1] ? ` (${m[1]})` : ''}`, fr: (m) => `À donner avant l’Aïd${m[1] ? ` (${m[1]})` : ''}`, tr: (m) => `Bayramdan önce${m[1] ? ` (${m[1]})` : ''}` }],
    [/^(.+) evening \(expected\)$/, { ar: 'مساء $1 (متوقع)', ur: '$1 کی شام (متوقع)', fr: '$1 au soir (prévu)', tr: '$1 akşamı (tahmini)' }],
    [/^Eid is (today|in (\d+) days?) \((.+)\)$/, { ar: (m) => (m[1] === 'today' ? `العيد اليوم (${m[3]})` : `العيد بعد ${ar(m[2], 'يوم واحد', 'يومين', 'أيام', 'يومًا')} (${m[3]})`), ur: (m) => (m[1] === 'today' ? `عید آج ہے (${m[3]})` : `عید ${m[2]} دن بعد (${m[3]})`), fr: (m) => (m[1] === 'today' ? `L’Aïd est aujourd’hui (${m[3]})` : `L’Aïd est dans ${fr(m[2], 'jour', 'jours')} (${m[3]})`), tr: (m) => (m[1] === 'today' ? `Bayram bugün (${m[3]})` : `Bayrama ${m[2]} gün (${m[3]})`) }],
    [/^(.+) is due (today, before Eid prayer|tomorrow morning, before Eid prayer|before Eid prayer \(Eid is in (\d+) days\))\. Give it now so it reaches families in time for Eid\.$/, {
      ar: (m) => `${m[1]} مستحقة ${m[3] ? `قبل صلاة العيد (العيد بعد ${ar(m[3], 'يوم واحد', 'يومين', 'أيام', 'يومًا')})` : m[2].startsWith('today') ? 'اليوم قبل صلاة العيد' : 'صباح الغد قبل صلاة العيد'}. أعطها الآن لتصل إلى الأسر قبل العيد.`,
      ur: (m) => `${m[1]} ${m[3] ? `عید کی نماز سے پہلے (عید ${m[3]} دن بعد)` : m[2].startsWith('today') ? 'آج عید کی نماز سے پہلے' : 'کل صبح عید کی نماز سے پہلے'} واجب ہے۔ ابھی دیں تاکہ عید سے پہلے خاندانوں تک پہنچ جائے۔`,
      fr: (m) => `${m[1]} est à donner ${m[3] ? `avant la prière de l’Aïd (l’Aïd est dans ${m[3]} jours)` : m[2].startsWith('today') ? 'aujourd’hui, avant la prière de l’Aïd' : 'demain matin, avant la prière de l’Aïd'}. Donnez maintenant pour qu’elle arrive à temps.`,
      tr: (m) => `${m[1]} ${m[3] ? `bayram namazından önce verilmeli (bayrama ${m[3]} gün var)` : m[2].startsWith('today') ? 'bugün bayram namazından önce verilmeli' : 'yarın sabah bayram namazından önce verilmeli'}. Bayrama yetişmesi için şimdi verin.` }],
    [/^Prices as of (.+)\. Use your masjid's Zakat al-Fitr and Fidya amounts if they're different\.$/, { ar: (m) => `الأسعار بتاريخ ${dt(m[1])}. استخدم مبالغ زكاة الفطر والفدية المعتمدة في مسجدك إن كانت مختلفة.`, ur: (m) => `قیمتیں بتاریخ ${dt(m[1])}۔ اگر آپ کی مسجد کی صدقۂ فطر اور فدیہ کی رقم مختلف ہو تو وہی استعمال کریں۔`, fr: (m) => `Prix au ${dt(m[1])}. Utilisez les montants de Zakat al-Fitr et de Fidya de votre mosquée s’ils diffèrent.`, tr: (m) => `Fiyatlar ${dt(m[1])} itibarıyla. Mescidinizin fitre ve fidye tutarları farklıysa onları kullanın.` }],
    [/^\((.+) each\)$/, { ar: '($1 للفرد)', ur: '(فی کس $1)', fr: '($1 chacun)', tr: '(kişi başı $1)' }],
    [/^Your Fitr for (\d+) is ready$/, { ar: 'زكاة الفطر عن $1 جاهزة', ur: '$1 افراد کا صدقۂ فطر تیار ہے', fr: 'Votre Zakat al-Fitr pour $1 est prête', tr: '$1 kişinin fitresi hazır' }],
    [/^Your Fitr for (\d+) is ready: (.+) \((.+) each\)\. Please give before Eid prayer\.$/, { ar: 'زكاة الفطر عن $1 جاهزة: $2 ($3 للفرد). يرجى إخراجها قبل صلاة العيد.', ur: '$1 افراد کا صدقۂ فطر تیار ہے: $2 (فی کس $3)۔ براہ کرم عید کی نماز سے پہلے ادا کریں۔', fr: 'Votre Zakat al-Fitr pour $1 est prête : $2 ($3 chacun). Merci de la donner avant la prière de l’Aïd.', tr: '$1 kişinin fitresi hazır: $2 (kişi başı $3). Lütfen bayram namazından önce verin.' }],
    [/^in all · (.+) for each person\.$/, { ar: 'المجموع · $1 عن كل شخص.', ur: 'کل · فی کس $1۔', fr: 'au total · $1 par personne.', tr: 'toplam · kişi başı $1.' }],
    [/^Campaign:$/, { ar: 'الحملة:', ur: 'مہم:', fr: 'Campagne :', tr: 'Kampanya:' }],
    [/^(\d+)% funded, close to its goal$/, { ar: 'مُوِّلت $1%، قريبة من هدفها', ur: '$1% فنڈ، ہدف کے قریب', fr: 'Financée à $1 %, proche de son objectif', tr: '%$1 fonlandı, hedefine yakın' }],
    [/^Ends in (\d+) days?$/, { ar: (m) => `تنتهي بعد ${ar(m[1], 'يوم واحد', 'يومين', 'أيام', 'يومًا')}`, ur: '$1 دن میں ختم', fr: (m) => `Se termine dans ${fr(m[1], 'jour', 'jours')}`, tr: '$1 gün içinde bitiyor' }],
    [/^Matches your cause: (.+)$/, { ar: 'تطابق قضيتك: {1}', ur: 'آپ کے مقصد سے مطابقت: {1}', fr: 'Correspond à votre cause : {1}', tr: 'Alanınıza uygun: {1}' }],
    [/^In (.+)$/, { ar: 'في {1}', ur: '{1} میں', fr: 'Lieu : {1}', tr: 'Yer: {1}' }, (m) => !!lookup(m[1])],
    [/^Your gift can finish it: it needs (.+) more$/, { ar: 'عطاؤك قد يكملها: تحتاج $1 فقط', ur: 'آپ کا عطیہ اسے مکمل کر سکتا ہے: صرف $1 باقی', fr: 'Votre don peut la boucler : il manque $1', tr: 'Bağışınız tamamlayabilir: $1 kaldı' }],
    [/^Remove (.+)$/, { ar: 'حذف: {1}', ur: 'ہٹائیں: {1}', fr: 'Retirer : {1}', tr: 'Kaldır: {1}' }],
    [/^Copied (.+)\. Paste it on LaunchGood\.$/, { ar: 'نُسخ $1. الصقه على LaunchGood.', ur: '$1 کاپی ہو گیا۔ LaunchGood پر پیسٹ کریں۔', fr: '$1 copié. Collez-le sur LaunchGood.', tr: '$1 kopyalandı. LaunchGood’a yapıştırın.' }],
    [/^Copied (.+)\.$/, { ar: 'نُسخ $1.', ur: '$1 کاپی ہو گیا۔', fr: '$1 copié.', tr: '$1 kopyalandı.' }],
    [/^Amount: (.+)$/, { ar: 'المبلغ: $1', ur: 'رقم: $1', fr: 'Montant : $1', tr: 'Tutar: $1' }],
    [/^Added (.+) to (Zakat|Zakat al-Fitr|Fidya|Kaffarah|Sadaqah)$/, { ar: 'أُضيف $1 إلى {2}', ur: '$1 {2} میں شامل', fr: '$1 ajouté à {2}', tr: '$1, {2} kalemine eklendi' }],
    [/^Added as (Zakat|Zakat al-Fitr|Fidya|Kaffarah|Sadaqah): (.+)\. You can change both in your cart\.$/, { ar: 'أُضيف بصفة {1}: $2. يمكنك تغييرهما في السلة.', ur: '{1} کے طور پر شامل: $2۔ دونوں ٹوکری میں بدل سکتے ہیں۔', fr: 'Ajouté comme {1} : $2. Vous pouvez modifier les deux dans le panier.', tr: '{1} olarak eklendi: $2. İkisini de sepette değiştirebilirsiniz.' }],
    [/^Swapped in “(.+)”$/, { ar: 'استُبدلت بـ «$1»', ur: '«$1» لگا دی گئی', fr: 'Remplacée par « $1 »', tr: '“$1” konuldu' }],
    [/^Done\. What you missed is now spread over night (\d+) onwards\.$/, { ar: 'تم. وُزّع ما فاتك على الليالي من $1 فصاعدًا.', ur: 'ہو گیا۔ جو رہ گیا تھا اب رات $1 سے آگے تقسیم ہے۔', fr: 'C’est fait. Ce que vous avez manqué est réparti à partir de la nuit $1.', tr: 'Tamam. Kaçırdıklarınız $1. geceden itibaren dağıtıldı.' }],
    [/^Now in (.+)s\. Today’s prices and your giving cart were updated\. Amounts you typed stay as they are\.$/, { ar: 'العملة الآن: {1}. حُدّثت أسعار اليوم وسلة عطائك. المبالغ التي كتبتها تبقى كما هي.', ur: 'اب کرنسی: {1}۔ آج کی قیمتیں اور عطیہ ٹوکری اپ ڈیٹ ہو گئیں۔ آپ کی لکھی رقوم ویسی ہی رہیں گی۔', fr: 'Devise : {1}. Les prix du jour et votre panier ont été mis à jour. Les montants saisis restent inchangés.', tr: 'Para birimi: {1}. Bugünkü fiyatlar ve bağış sepetiniz güncellendi. Yazdığınız tutarlar aynı kalır.' }],
    [/^Worn jewellery worth (.+) is not counted, following the (.+) position\.$/, { ar: 'لا تُحتسب الحليّ الملبوسة بقيمة $1، على قول المذهب {2}.', ur: '$1 مالیت کا پہنا ہوا زیور شمار نہیں، {2} مسلک کے مطابق۔', fr: 'Les bijoux portés d’une valeur de $1 ne sont pas comptés, selon la position {2}.', tr: '$1 değerindeki takılan ziynet {2} görüşüne göre sayılmadı.' }],
    [/^You are below the gold nisab \((.+)\) but above the silver nisab \((.+)\)\.$/, { ar: 'أنت دون نصاب الذهب ($1) لكن فوق نصاب الفضة ($2).', ur: 'آپ سونے کے نصاب ($1) سے کم مگر چاندی کے نصاب ($2) سے اوپر ہیں۔', fr: 'Vous êtes sous le nisab de l’or ($1) mais au-dessus de celui de l’argent ($2).', tr: 'Altın nisabının ($1) altında ama gümüş nisabının ($2) üzerindesiniz.' }],
    [/^“(.+)” (is fully funded|has ended), so Ada put in a similar (Zakat-verified )?campaign:$/, { ar: (m) => `«${m[1]}» ${m[2].startsWith('is') ? 'اكتمل تمويلها' : 'انتهت'}، فوضعت Ada حملة مشابهة${m[3] ? ' معتمدة للزكاة' : ''}:`, ur: (m) => `«${m[1]}» ${m[2].startsWith('is') ? 'مکمل فنڈ ہو گئی' : 'ختم ہو گئی'}، اس لیے Ada نے اس جیسی${m[3] ? ' زکوٰۃ کی تصدیق شدہ' : ''} مہم لگا دی:`, fr: (m) => `« ${m[1]} » ${m[2].startsWith('is') ? 'est entièrement financée' : 'est terminée'} : Ada a mis une campagne similaire${m[3] ? ' vérifiée Zakat' : ''} :`, tr: (m) => `“${m[1]}” ${m[2].startsWith('is') ? 'tamamen fonlandı' : 'sona erdi'}; Ada benzer bir${m[3] ? ' zekât onaylı' : ''} kampanya koydu:` }],
    [/^\. Same amount, same nights\.$/, { ar: '. المبلغ نفسه والليالي نفسها.', ur: '۔ وہی رقم، وہی راتیں۔', fr: '. Même montant, mêmes nuits.', tr: '. Aynı tutar, aynı geceler.' }],
    // gold heard: "20 g, 22 karat, worn" / "2 tolas (23.33 g), karat not said (I’ll use 22k)"
    [/^([\d.,]+) (g|tolas?|oz)( \(([\d.,]+) g\))?(, (\d+) karat|, karat not said \(I’ll use 22k\))?(, worn)?$/, {
      ar: (m) => `${m[1]} ${{ g: 'غ', tola: 'تولة', tolas: 'تولة', oz: 'أونصة' }[m[2]]}${m[3] ? ` (${m[4]} غ)` : ''}${m[6] ? `، عيار ${m[6]}` : m[5] ? '، لم يُذكر العيار (سأستخدم 22)' : ''}${m[7] ? '، ملبوس' : ''}`,
      ur: (m) => `${m[1]} ${{ g: 'گرام', tola: 'تولہ', tolas: 'تولے', oz: 'اونس' }[m[2]]}${m[3] ? ` (${m[4]} گرام)` : ''}${m[6] ? `، ${m[6]} قیراط` : m[5] ? '، قیراط نہیں بتایا (22 لیا)' : ''}${m[7] ? '، پہنا ہوا' : ''}`,
      fr: (m) => `${m[1]} ${{ g: 'g', tola: 'tola', tolas: 'tolas', oz: 'oz' }[m[2]]}${m[3] ? ` (${m[4]} g)` : ''}${m[6] ? `, ${m[6]} carats` : m[5] ? ', carat non précisé (22 retenu)' : ''}${m[7] ? ', porté' : ''}`,
      tr: (m) => `${m[1]} ${{ g: 'g', tola: 'tola', tolas: 'tola', oz: 'ons' }[m[2]]}${m[3] ? ` (${m[4]} g)` : ''}${m[6] ? `, ${m[6]} ayar` : m[5] ? ', ayar söylenmedi (22 alındı)' : ''}${m[7] ? ', takılıyor' : ''}` }],
    [/^(\d+) \((.+)\)$/, { ar: '$1 ({2})', ur: '$1 ({2})', fr: '$1 ({2})', tr: '$1 ({2})' }, (m) => !!lookup(m[2])],
    [/^Kaffarah: fast 60 days in a row(?: for each of the (\d+) fasts)?$/i, { ar: (m) => `الكفارة: صيام 60 يومًا متتابعة${m[1] ? ` عن كل يوم من الـ${m[1]}` : ''}`, ur: (m) => `کفارہ: لگاتار 60 روزے${m[1] ? `، ${m[1]} میں سے ہر ایک کے لیے` : ''}`, fr: (m) => `Kaffara : jeûner 60 jours d’affilée${m[1] ? ` pour chacun des ${m[1]} jeûnes` : ''}`, tr: (m) => `Kefaret: art arda 60 gün oruç${m[1] ? `, ${m[1]} orucun her biri için` : ''}` }],
    [/^Kaffarah: feed 60 people(?: for each of the (\d+) fasts)? \((.+)\)$/i, { ar: (m) => `الكفارة: إطعام 60 مسكينًا${m[1] ? ` عن كل يوم من الـ${m[1]}` : ''} (${m[2]})`, ur: (m) => `کفارہ: 60 مسکینوں کو کھانا${m[1] ? `، ${m[1]} میں سے ہر ایک کے لیے` : ''} (${m[2]})`, fr: (m) => `Kaffara : nourrir 60 personnes${m[1] ? ` pour chacun des ${m[1]} jeûnes` : ''} (${m[2]})`, tr: (m) => `Kefaret: 60 kişiyi doyurmak${m[1] ? `, ${m[1]} orucun her biri için` : ''} (${m[2]})` }],
    [/^make up (\d+) fasts?$/i, { ar: (m) => `اقضِ ${ar(m[1], 'يومًا واحدًا', 'يومين', 'أيام', 'يومًا')}`, ur: (m) => `${ur(m[1], 'روزے', 'روزوں')} کی قضا کریں`, fr: (m) => `Rattraper ${fr(m[1], 'jeûne', 'jeûnes')}`, tr: '$1 orucu kaza edin' }],
    [/^pay Fidya (.+)$/i, { ar: 'ادفع فدية $1', ur: '$1 فدیہ ادا کریں', fr: 'payer la Fidya $1', tr: '$1 fidye ödeyin' }],
    [/^I truly can’t fast 60 days in a row \(for example, health\), so I’ll feed 60 people instead( for each)?(?: \((.+)\))?\. Only then is there anything to pay\.$/, {
      ar: (m) => `لا أستطيع حقًا صيام 60 يومًا متتابعة (لأسباب صحية مثلًا)، فسأطعم 60 مسكينًا بدلًا من ذلك${m[1] ? ' عن كل كفارة' : ''}${m[2] ? ` (${m[2]})` : ''}. عندها فقط يجب الدفع.`,
      ur: (m) => `میں واقعی لگاتار 60 روزے نہیں رکھ سکتا/سکتی (مثلاً صحت کی وجہ سے)، اس لیے${m[1] ? ' ہر ایک کے بدلے' : ''} 60 مسکینوں کو کھانا کھلاؤں گا/گی${m[2] ? ` (${m[2]})` : ''}۔ تبھی کچھ ادا کرنا ہوگا۔`,
      fr: (m) => `Je ne peux vraiment pas jeûner 60 jours d’affilée (par exemple pour ma santé), donc je nourrirai 60 personnes à la place${m[1] ? ' pour chacun' : ''}${m[2] ? ` (${m[2]})` : ''}. C’est seulement alors qu’il y a quelque chose à payer.`,
      tr: (m) => `Art arda 60 gün oruç tutamıyorum (örneğin sağlık nedeniyle), bu yüzden${m[1] ? ' her biri için' : ''} 60 kişiyi doyuracağım${m[2] ? ` (${m[2]})` : ''}. Ancak o zaman ödenecek bir şey olur.` }],
    [/^(.+) already given, so$/, { ar: 'أُعطي $1 سابقًا، والمتبقي', ur: '$1 پہلے دیا جا چکا، اس لیے', fr: '$1 déjà donné ;', tr: '$1 zaten verildi;' }],
    [/^Your Ramadan dues are settled\. May Allah accept it from you\. Plus (.+) of extra charity\.$/, { ar: 'أدّيت ما عليك في رمضان. تقبّل الله منك. وفوق ذلك $1 صدقة إضافية.', ur: 'آپ کے رمضان کے واجبات ادا ہو گئے۔ اللہ قبول فرمائے۔ اس کے علاوہ $1 اضافی صدقہ۔', fr: 'Vos obligations du Ramadan sont réglées. Qu’Allah l’accepte de vous. En plus, $1 d’aumône supplémentaire.', tr: 'Ramazan borçlarınız ödendi. Allah kabul etsin. Ayrıca $1 ek sadaka.' }],
    [/^What you own \((.+)\) is below the nisab of (.+)\.$/, { ar: 'ما تملكه ($1) دون النصاب البالغ $2.', ur: 'آپ کی ملکیت ($1) نصاب $2 سے کم ہے۔', fr: 'Ce que vous possédez ($1) est sous le nisab de $2.', tr: 'Malınız ($1), $2 tutarındaki nisabın altında.' }],
    [/^Fast 60 days in a row, once for each of the (\d+) days broken\. Hanafi scholars say once covers them all\.$/, { ar: 'صيام 60 يومًا متتابعة، مرة عن كل يوم من الأيام الـ$1 التي أُفطرت. ويرى الحنفية أن مرة واحدة تكفي عنها كلها.', ur: 'لگاتار 60 روزے، توڑے گئے $1 دنوں میں سے ہر ایک کے لیے ایک بار۔ حنفی علما کے نزدیک ایک بار سب کے لیے کافی ہے۔', fr: 'Jeûner 60 jours d’affilée, une fois pour chacun des $1 jours rompus. Les hanafites disent qu’une seule fois suffit pour tous.', tr: 'Bozulan $1 günün her biri için bir kez art arda 60 gün oruç. Hanefî âlimlere göre bir kez hepsine yeter.' }],
    [/^Fast 60 days in a row, once\. In the Hanafi school one Kaffarah covers all (\d+) days\.$/, { ar: 'صيام 60 يومًا متتابعة، مرة واحدة. في المذهب الحنفي تكفي كفارة واحدة عن الأيام الـ$1 كلها.', ur: 'لگاتار 60 روزے، ایک بار۔ حنفی مسلک میں ایک کفارہ تمام $1 دنوں کے لیے کافی ہے۔', fr: 'Jeûner 60 jours d’affilée, une seule fois. Dans l’école hanafite, une Kaffara couvre les $1 jours.', tr: 'Bir kez art arda 60 gün oruç. Hanefî mezhebinde tek kefaret $1 günün hepsine yeter.' }],
    [/^(Cash|Gold|Silver|Crypto|Business stock|Pension|Shares|Money owed to you|Debts) (.+)$/, { ar: '{1} $2', ur: '{1} $2', fr: '{1} $2', tr: '{1} $2' }],
    [/^Kaffarah doesn’t replace these: still make up the (\d+) days before next Ramadan\.$/, { ar: 'الكفارة لا تُغني عن القضاء: ما زال عليك قضاء الأيام الـ$1 قبل رمضان القادم.', ur: 'کفارہ قضا کی جگہ نہیں لیتا: اگلے رمضان سے پہلے $1 روزوں کی قضا پھر بھی کرنی ہے۔', fr: 'La Kaffara ne les remplace pas : rattrapez quand même les $1 jours avant le prochain Ramadan.', tr: 'Kefaret bunların yerini tutmaz: $1 günü yine de gelecek Ramazan’dan önce kaza edin.' }],
    [/^Picked for: (.+) · (.+)$/, { ar: (m, t) => `مختارة لـ: ${m[1].split(', ').map(t).join('، ')} · ${m[2].split(', ').map(t).join('، ')}`, ur: (m, t) => `ان کے لیے چنی گئیں: ${m[1].split(', ').map(t).join('، ')} · ${m[2].split(', ').map(t).join('، ')}`, fr: (m, t) => `Choisies pour : ${m[1].split(', ').map(t).join(', ')} · ${m[2].split(', ').map(t).join(', ')}`, tr: (m, t) => `Seçim ölçütü: ${m[1].split(', ').map(t).join(', ')} · ${m[2].split(', ').map(t).join(', ')}` }],
    [/^(.+):$/, { ar: '{1}:', ur: '{1}:', fr: '{1} :', tr: '{1}:' }, (m) => !!lookup(m[1])],
  ];

  // ---------- engine ----------
  let lang = 'en';
  const misses = new Set();
  const idx = () => IDX[lang];

  function fill(tpl, m) {
    return tpl.replace(/\$(\d)/g, (_, i) => (m[i] == null ? '' : m[i])).replace(/\{(\d)\}/g, (_, i) => (m[i] == null ? '' : t(m[i])));
  }
  function lookup(s) {
    if (lang === 'en' || !s) return null;
    const e = D[s];
    if (e) return e[idx()];
    for (const [re, o, guard] of P) {
      const m = s.match(re);
      if (!m || (guard && !guard(m))) continue;
      const f = o[lang];
      return typeof f === 'function' ? f(m, t) : fill(f, m);
    }
    // "a · b · c": translate each part
    if (s.includes(' · ') || / ·$/.test(s) || /^· /.test(s)) {
      const parts = s.split(/ ?· ?/);
      let any = false;
      const out = parts.map((p) => { const x = p ? lookup(p) : null; if (x != null) any = true; return x != null ? x : p; });
      if (any) return out.join(' · ').replace(/^ · /, '· ').replace(/ · $/, ' ·');
    }
    // verdicts joined with ", and "
    if (s.includes(', and ')) {
      const parts = s.split(', and ').map((p) => lookup(p));
      if (parts.every((x) => x != null)) {
        const j = { ar: '، و', ur: '، اور ', fr: ', et ', tr: ' ve ' }[lang];
        return parts.map((x, i) => (i === 0 ? x.charAt(0).toUpperCase() + x.slice(1) : lang === 'fr' || lang === 'tr' ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(j);
      }
    }
    // two sentences we know separately ("A. B.")
    const sent = s.match(/^(.+?[.?!])\s+(.+)$/);
    if (sent) { const a = lookup(sent[1]); const b = lookup(sent[2]); if (a != null && b != null) return `${a} ${b}`; }
    return null;
  }
  function t(s) {
    if (lang === 'en' || s == null) return s;
    const key = String(s).replace(/\s+/g, ' ').trim();
    const out = lookup(key);
    return out == null ? s : out;
  }

  // ---------- DOM ----------
  const SKIP = 'script,style,textarea,svg,code,[translate="no"],[lang]:not(html):not([lang="en"])';
  const ORIG = new WeakMap(); // text node -> English
  const LAST = new WeakMap(); // text node -> what we last wrote
  const AORIG = new WeakMap(); // element -> { attr: [english, last] }
  const ATTRS = ['placeholder', 'aria-label', 'title'];
  const hasWords = (s) => /[A-Za-z]{2,}/.test(s);

  function doText(n) {
    const p = n.parentElement;
    if (!p || p.closest(SKIP)) return;
    const cur = n.nodeValue;
    let en = ORIG.get(n);
    if (en === undefined || LAST.get(n) !== cur) { en = cur; ORIG.set(n, en); }
    let v = en;
    if (lang !== 'en') {
      const core = en.trim();
      if (core && hasWords(core)) {
        const key = core.replace(/\s+/g, ' ');
        const out = lookup(key);
        if (out == null) { if (!KEEP.test(key)) misses.add(key); }
        else v = en.slice(0, en.indexOf(core.charAt(0))) + out + en.slice(en.lastIndexOf(core.charAt(core.length - 1)) + 1);
      }
    }
    if (v !== cur) n.nodeValue = v;
    LAST.set(n, v);
  }
  function doAttrs(el) {
    if (!el.getAttribute || el.closest(SKIP.replace('textarea,', ''))) return;
    let rec = AORIG.get(el);
    ATTRS.forEach((a) => {
      if (!el.hasAttribute(a)) return;
      const cur = el.getAttribute(a);
      if (!rec) { rec = {}; AORIG.set(el, rec); }
      let r = rec[a];
      if (!r || r[1] !== cur) { r = [cur, cur]; rec[a] = r; }
      let v = r[0];
      if (lang !== 'en' && hasWords(v)) { const out = lookup(v.replace(/\s+/g, ' ').trim()); if (out == null) misses.add('@' + v); else v = out; }
      if (v !== cur) el.setAttribute(a, v);
      r[1] = v;
    });
  }
  function walk(rootEl) {
    if (!rootEl) return;
    if (rootEl.nodeType === 3) { doText(rootEl); return; }
    if (rootEl.nodeType !== 1) return;
    const tw = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = tw.nextNode())) doText(n);
    doAttrs(rootEl);
    rootEl.querySelectorAll('[placeholder],[aria-label],[title]').forEach(doAttrs);
  }

  let obs = null;
  function observe() {
    if (obs || typeof MutationObserver === 'undefined') return;
    obs = new MutationObserver((recs) => {
      recs.forEach((r) => {
        if (r.type === 'childList') r.addedNodes.forEach(walk);
        else if (r.type === 'characterData') doText(r.target);
        else if (r.type === 'attributes') doAttrs(r.target);
      });
      obs.takeRecords(); // drop the changes we just made ourselves
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  let TITLE = null;
  function loadFont(l) {
    if (l !== 'ar' && l !== 'ur') return;
    if (document.getElementById('ada-font-ar')) return;
    const link = document.createElement('link');
    link.id = 'ada-font-ar';
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Noto+Sans+Arabic:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }

  function setRoot(l) {
    lang = LANGS[l] ? l : 'en';
    const html = document.documentElement;
    html.lang = lang;
    html.dir = LANGS[lang].dir;
    loadFont(lang);
  }
  function apply(l, quiet) {
    setRoot(l);
    try { localStorage.setItem(KEY, lang); } catch (e) { /* private mode */ }
    document.body.classList.toggle('rtl', LANGS[lang].dir === 'rtl');
    document.body.classList.toggle('not-en', lang !== 'en');
    if (TITLE === null) TITLE = document.title;
    document.title = lang === 'en' ? TITLE : ({ ar: 'Ada — اعرف ما عليك هذا الرمضان', ur: 'Ada — جانیں اس رمضان آپ پر کیا واجب ہے', fr: 'Ada — ce que vous devez ce Ramadan', tr: 'Ada — bu Ramazan borcunuzu bilin' })[lang];
    const sel = document.getElementById('lang-select');
    if (sel) sel.value = lang;
    walk(document.body);
    if (!quiet) document.dispatchEvent(new CustomEvent('ada:lang', { detail: { lang } }));
  }

  function detect() {
    try { const s = localStorage.getItem(KEY); if (s && LANGS[s]) return s; } catch (e) { /* ignore */ }
    const list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en']).map((x) => String(x).toLowerCase().slice(0, 2));
    for (const c of list) { if (c === 'en') return 'en'; if (LANGS[c]) return c; }
    return 'en';
  }

  function init() {
    const sel = document.getElementById('lang-select');
    if (sel) {
      sel.innerHTML = ORDER.map((c) => `<option value="${c}" lang="${c}">${LANGS[c].name}</option>`).join('');
      sel.addEventListener('change', () => apply(sel.value));
    }
    apply(detect(), true);
    observe();
  }

  const api = {
    init, apply, t,
    get lang() { return lang; },
    locale: () => LANGS[lang].locale,
    misses: () => Array.from(misses),
    clearMisses: () => misses.clear(),
    _lookup: (s, l) => { const k = lang; lang = l; const r = lookup(s); lang = k; return r; },
    LANGS, D,
  };
  root.AdaI18n = api;
  if (typeof document !== 'undefined') {
    // Set the language and direction straight away, so the app's first screen already uses them.
    setRoot(detect());
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
