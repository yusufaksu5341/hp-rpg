// Asa ve Kader: run olayları (Türkçe). İngilizce dosyayla aynı düğümler ve aynı mantık.
// Sözleşme için content/story/en/events.ink dosyasının başına bak.

EXTERNAL check(skill, dc)
EXTERNAL set_flag(name, value)
EXTERNAL gain(resource, amount)
EXTERNAL faction(id, delta)
EXTERNAL learn_spell(id)
EXTERNAL boon(id)
EXTERNAL has_spell(id)
EXTERNAL galleons()
EXTERNAL recruit(id)
EXTERNAL party_full()

VAR race = ""
VAR player_name = ""
VAR battle_result = ""

-> END

// ───────────────────────────────────────────── Kökenler (her ırka bir tane) ──

=== origin_human_wizard ===
# bg:title
1977 sonbaharı. Maskeli adamlar kuzey köylerinden insan kaçırıyor ve Bakanlık'ın gönderecek Seherbazı kalmadı.
Bir asan, bir sandığın ve eski bina sorumlundan bir mektubun var. Mektupta şöyle yazıyor: kuzeye git ve sağ dön.
Diagon Yolu'ndan ayrılmadan önce tek bir işe vaktin var.
* [Birikimini daha iyi bir asa çekirdeğine harca]
    Asa ustası altınının neredeyse hepsini alıyor ve sana elinde vızıldayan bir asa veriyor.
    ~ gain("galleons", -10)
    ~ boon("phoenix_core")
* [Çatlak Kazan'ın arka odasından bir büyü kitabı ödünç al]
    ~ learn_spell("random")
    Muhtemelen kimse fark etmez.
* [Altınını sakla]
    ~ gain("galleons", 25)
    Belki de bu dükkânlardaki her şeyden çok ona ihtiyacın olacak.
- -> END

=== origin_goblin ===
# bg:event
Londra'nın yüz metre altında lambalar hiç sönmez, defterler hiç kapanmaz.
Bu gece Lestrange hesabında sahte bir imza buldun ve sabaha işten atılmıştın. Gringotts'ta işten atılmak pek uzun süre kibar kalmaz.
Seni aramaya gelmelerine bir saat var.
* [Kasanın sana borçlu olduğunu al]
    Vicdanın hafif, kesen ağır ayrılıyorsun.
    ~ gain("galleons", 30)
* [Kanıt olarak sahte sayfayı çal #check:sleight_of_hand:12]
    ~ temp r = check("sleight_of_hand", 12)
    { r >= 1:
        Sayfa yenine kayıyor. Kuzeyde birileri onu okumak için para ödeyecek.
        ~ boon("gringotts_key")
    - else:
        Bir kâtip bağırıyor. Koşuyorsun ve sayfa yumruğunun içinde ikiye yırtılıyor.
        ~ gain("hp", -3)
    }
- -> END

=== origin_half_giant ===
# bg:rest
Dağ kabileleri seni vadilere tek bir haberle yolladı: maskeli adamlar devleri altınla ve yalanla satın alıyor.
Bakanlık seni dinlemeyecek. Belki yoldaki birkaç cadı ve büyücü dinler.
* [Kabilenin hediyesini taşı: kapı büyüklüğünde bir parça kurutulmuş et]
    Bu ay aç kalmayacaksın.
    ~ gain("max_hp", 4)
* [Kabilenin yaşlı şamanından bir büyü sözü daha iste]
    { learn_spell("random"):
        Sözü bir kez, yavaşça söylüyor ve sesin titremeyi bırakana kadar sana tekrarlatıyor.
    - else:
        Omuz silkiyor. Onun bildiği her şeyi zaten biliyorsun.
    }
- -> END

=== origin_house_elf ===
# bg:event
Kırk yıldır Selwyn ailesine hizmet ediyorsun. Dün gece efendin yanlışlıkla sana bir çorap verdi ve ikiniz de ne olduğunu anlamadan özgürdün.
Aile seni geri isteyecek. Bu ülkede özgür cinler uzun süre özgür kalmaz.
* [Mutfak bıçağını ve kalan turtayı al]
    ~ gain("hp", 5)
    ~ gain("galleons", 5)
* [Mahzende kulak misafiri olduğun şifacı duasını hatırla]
    { learn_spell("vulnera"):
        Kırk yıl kapılarda dinlemişsin ve her kelime hâlâ aklında.
    - else:
        Onu zaten ezbere biliyorsun.
    }
- -> END

=== origin_centaur ===
# bg:map
Mars üç haftadır parlıyor. Sürü, savaşın insanlara ait olduğunu ve kentaurları ilgilendirmediğini söylüyor.
Alacakaranlıkta kimseye sormadan Orman'dan ayrıldın. Yıldızlar seni durdurmadı.
* [Gökyüzünü son bir kez oku #check:divination:12]
    ~ temp r = check("divination", 12)
    { r >= 1:
        Kuzeye giden yolu görüyorsun ve üstünde kızıl bir yıldız. Doğduğunda anlayacaksın.
        ~ boon("random")
    - else:
        Bulutlar. Sadece bulutlar.
    }
* [Yayını ve sürünün oklarını al]
    ~ gain("galleons", 15)
- -> END

=== origin_veela ===
# bg:title
Beauxbatons seni okumak için İngiltere'ye gönderdi. Kalmanın sebebi, bir arkadaşının kuzey yolunda kaybolması ve başka kimsenin onu aramaya gitmemesi.
Yanından geçtiğinde insanlar bakakalıyor. Bunu kullanmayı öğrendin.
* [Bir dükkâncıyı erzakta indirim yapmaya ikna et #check:persuasion:11]
    ~ temp r = check("persuasion", 11)
    { r >= 1:
        Ödediğinin iki katını veriyor ve bir de teşekkür ediyor.
        ~ gain("galleons", 20)
    - else:
        Oyunu görüyor ve senden iki kat para alıyor.
        ~ gain("galleons", -5)
    }
* [Büyükannenin öğrettiği ateşi çalış]
    ~ gain("max_hp", 3)
- -> END

// ───────────────────────────────────────────── Olay havuzu ──

=== knockturn_peddler ===
# bg:event
Güve yemiş pelerinli bir seyyar satıcı kavşakta tezgâh açmış. Üstündeki her şey karanlık, küçük ve pahalı.
Satıcı: Lanetlere karşı tılsımlar. Tılsımlara karşı lanetler. Otuz Galleon, ve seni hiç görmedim.
* {galleons() >= 30} [Bir şey satın al (30 Galleon)]
    ~ gain("galleons", -30)
    Avucuna sıcak, ağır bir şey bırakıyor.
    ~ boon("random")
* [Pazarlık et #check:persuasion:14]
    ~ temp r = check("persuasion", 14)
    { r >= 1:
        Fiyatı neredeyse sıfıra indiriyorsun. Hem gücenmiş hem memnun görünüyor.
        ~ gain("galleons", -10)
        ~ boon("random")
    - else:
        Satıcı: Bir daha hakaret edersen çizmelerini lanetlerim.
        Ediyor da. Bir süre yürümek acıtıyor.
        ~ gain("hp", -3)
    }
* [Yürümeye devam et]
- -> END

=== wounded_hippogriff ===
# bg:map
Eğreltiotlarının arasında kanadına ok saplanmış bir hipogrif yatıyor. Tek turuncu gözüyle seni izliyor.
* [Eğil ve onun da eğilmesini bekle #check:creatures:12]
    ~ temp r = check("creatures", 12)
    { r >= 1:
        Eğiliyor. Oku çekip çıkarıyorsun, izin veriyor. Uçup gittiğinde uzun, gri bir tüy süzülerek yanına düşüyor.
        ~ boon("random")
    - else:
        Eğilmiyor. Geri çekilemeden gagası omzunu buluyor.
        ~ gain("hp", -6)
    }
* [Ona biraz su bırak ve yoluna devam et]
    ~ gain("hp", 2)
    Kendini biraz daha iyi hissediyorsun.
- -> END

=== ministry_patrol ===
# bg:map
Köprüde üç Bakanlık büyücüsü kâğıt kontrol ediyor. Birinin elinde bir isim listesi var.
* [Blöf yaparak geç #check:deception:13]
    ~ temp r = check("deception", 13)
    { r >= 1:
        Sana ait olmayan bir isim veriyorsun, her hafta bunu yapan birinin sıkılmış yüzüyle. El sallayıp geçiriyorlar.
    - else:
        Listeyi tutan okumayı bırakıp asasını çekiyor.
        Büyücü: Bizimle geliyorsun.
        -> patrol_fight
    }
* {galleons() >= 15} [“Köprü geçiş ücretini” öde (15 Galleon)]
    ~ gain("galleons", -15)
    Para bir yenin içinde kayboluyor. Onlar da öyle.
* [Savaşarak karşıya geç]
    -> patrol_fight
- -> END
= patrol_fight
Köprü boyunca asalar kalkıyor. # battle:ministry_patrol:ministry_patrol.after_fight
-> DONE
= after_fight
{ battle_result == "won":
    Yüzünü hatırlayacaklar. Bugünlük köprü senin, keseleri de.
    ~ gain("galleons", 20)
- else:
    Altınını alıp seni nehre bırakıyorlar.
    ~ gain("galleons", -20)
}
-> END

=== abandoned_library ===
# bg:event
Çatısı olmayan bir malikâne. Kütüphane hâlâ ayakta ve üst raflardaki kitaplar hâlâ kuru.
* [Büyü kitaplarını incele #check:lore:12]
    ~ temp r = check("lore", 12)
    { r >= 1:
        Kitaplardan biri tam olarak senin gibi biri için yazılmış.
        ~ learn_spell("random")
    - else:
        Kitap ısırıyor. Bazıları ısırır.
        ~ gain("hp", -4)
    }
* [Satmaya değer olanları al]
    ~ gain("galleons", 18)
- -> END

=== boggart_wardrobe ===
# bg:event
Boş handa bir şey bir gardırobu sarsıyor. Yaklaştığında duruyor.
* [Aç ve içindekiyle yüzleş #check:dark_arts_defense:13]
    ~ temp r = check("dark_arts_defense", 13)
    { r >= 1:
        En çok korktuğun şeye dönüşüyor. Onu gülünç hâle getiriyorsun ve duman gibi dağılıyor. Sonrasında kendini daha uzun boylu hissediyorsun.
        ~ gain("max_hp", 4)
    - else:
        En çok korktuğun şeye dönüşüyor ve ona gülemiyorsun. Uzun süre yerde oturuyorsun.
        ~ gain("hp", -6)
    }
* [Kilitli bırak]
- -> END

=== roadside_kitchen ===
# bg:rest
Yaşlı bir cadı yoldan geçen herkese yahni pişiriyor. Soru sormuyor.
* [Ye ve ateşinin yanında uyu]
    ~ gain("hp", 8)
* [Gitmeden önce evine koruma büyüsü yapmasına yardım et #check:charms:12]
    ~ temp r = check("charms", 12)
    { r >= 1:
        Korumalar tutuyor. Eline küçük bir kese sıkıştırıyor.
        ~ gain("galleons", 15)
        ~ gain("hp", 4)
    - else:
        Koruma kıvılcım saçıp kaşlarını yakıyor. Yine de seni doyuruyor.
        ~ gain("hp", 3)
    }
- -> END

=== travelling_duelist ===
# bg:map
Gümüş maskeli bir düellocu yolu kesiyor. Büyücü düelloları artık yasak, galiba mesele de bu.
Düellocu: Tek bir raunt. Kazanırsan sana bir şey öğretirim.
* [Düelloyu kabul et]
    İkiniz de eğiliyorsunuz. İkiniz de içten değilsiniz. # battle:duelist:travelling_duelist.after_duel
    -> DONE
* [Reddet]
    Düellocu: Yazık.
- -> END
= after_duel
{ battle_result == "won":
    Düellocu: Adil. O zaman asa elimi izle.
    ~ learn_spell("random")
- else:
    Düellocu eğiliyor, zahmeti için kesenden on Galleon alıyor ve ıslık çalarak uzaklaşıyor.
    ~ gain("galleons", -10)
}
-> END

=== gringotts_collector ===
# bg:event
Düzgün siyah paltolu bir goblin bir kilometre taşının arkasından çıkıyor.
{ race == "goblin":
    Tahsildar: Sen. Bankanın hafızası uzundur, kâtip.
- else:
    Tahsildar: Gringotts ölülerin borçlarını tahsil ediyor. Onlardan birinin yakınında görülmüşsün.
}
* {galleons() >= 25} [Öde (25 Galleon)]
    ~ gain("galleons", -25)
    Küçük bir deftere bir şey yazıyor ve artık o defterde değilsin.
* [Gözünün içine bak #check:intimidation:14]
    ~ temp r = check("intimidation", 14)
    { r >= 1:
        İlk o gözlerini kırpıyor. Arkasında bir avuç bozuk para bırakıyor, sanki hep seninmiş gibi.
        ~ gain("galleons", 10)
    - else:
        Tahsildar: O zaman Banka başka yoldan tahsil eder.
        Lanetinden sonra titremeden duramıyorsun.
        ~ gain("hp", -7)
    }
- -> END

=== centaur_sentinels ===
# bg:map
Ağaçların arasındaki yolu iki kentaur kesiyor. Yayları gerili ama nişan almıyorlar. Henüz.
{ race == "centaur":
    Nöbetçi: Sürüden ayrıldın. Sürü unutmadı.
}
* [Yıldızlardan söz et #check:divination:13]
    ~ temp r = check("divination", 13)
    { r >= 1:
        Yaylarını indiriyorlar. Biri sana üstüne takımyıldız oyulmuş bir ok ucu veriyor.
        ~ boon("random")
    - else:
        Nöbetçi: İnsanlar gökyüzünü anladıklarını sanır hep.
        Giderken bir ok kolunu sıyırıyor.
        ~ gain("hp", -5)
    }
* [Geri dön ve etrafından dolaş]
    Bütün gününü alıyor.
    ~ gain("hp", -2)
- -> END

=== silver_mirror ===
# bg:event
Yıkık bir şapelde uzun bir ayna duruyor. İçinde kendini görüyorsun: daha yaşlı, daha mutlu, henüz tanışmadığın insanlarla çevrili.
* [Gözünü kaçır #check:insight:13]
    ~ temp r = check("insight", 13)
    { r >= 1:
        Kendini arkanı dönmeye zorluyorsun. Sonrasında daha sağlam hissediyorsun.
        ~ gain("max_hp", 5)
    - else:
        Saatlerce bakıyorsun. Sonunda ayrıldığında üşümüş ve kaskatı kesilmişsin.
        ~ gain("hp", -5)
    }
* [Kır]
    Belki yedi yıl uğursuzluk. Camın arkasına biri bir kese saklamış.
    ~ gain("galleons", 20)
    ~ gain("hp", -2)
- -> END

=== potion_cauldron ===
# bg:rest
Terk edilmiş bir kampta bir kazan hâlâ fokurduyor. Tarif yanındaki bir taşa tebeşirle yazılmış, yarısı silinmiş.
* [İksiri tamamla #check:potions:12]
    ~ temp r = check("potions", 12)
    { r >= 1:
        İyi bir şifa iksirinin berrak altın rengini alıyor.
        ~ gain("hp", 10)
        ~ gain("max_hp", 2)
    - else:
        Griye dönüyor ve haşlanmış çizme gibi kokuyor. Yine de bir yudum içiyorsun, ki bu bir hata.
        ~ gain("hp", -4)
    }
* [Bırak]
- -> END

=== travelling_wandmaker ===
# bg:event
Bir asa ustasının arabasının tekerleği çamura gömülmüş. İçerideki yaşlı adam sen yardım ederken seve seve alışveriş yapıyor.
* {galleons() >= 40} [Ejderha kalp teli çekirdeği al (40 Galleon)]
    ~ gain("galleons", -40)
    ~ boon("dragon_heartstring")
* {galleons() >= 40} [Tekboynuz kılı çekirdeği al (40 Galleon)]
    ~ gain("galleons", -40)
    ~ boon("unicorn_hair")
* [Tekerleği tamir et ve yoluna devam et]
    Sana bir avuç Galleon'la teşekkür ediyor.
    ~ gain("galleons", 10)
- -> END

=== snatcher_camp ===
# bg:map
İleride bir kamptan duman yükseliyor. Sesinden anlaşıldığı kadarıyla Yakalayıcılar, ve en az bir esir.
* [Kampa saldır]
    Seni saymalarına fırsat vermeden hızla dalıyorsun. # battle:road_ambush:snatcher_camp.after_raid
    -> DONE
* [Etrafından gizlice dolaş #check:stealth:12]
    ~ temp r = check("stealth", 12)
    { r >= 1:
        Para yüzünden tartışmalarını duyacak kadar yakından geçiyorsun. Kimse başını kaldırmıyor.
    - else:
        Kırılan bir dal, bir bağırış, ve koşuyorsun.
        ~ gain("hp", -5)
    }
- -> END
= after_raid
{ battle_result == "won":
    Esir, Muggle doğumlu bir şifacı. Kaçmadan önce yaralarını sarıyor.
    ~ gain("hp", 8)
    ~ gain("galleons", 15)
- else:
    Kıl payı kurtuluyorsun.
}
-> END

// ───────────────────────────────────────────── Yoldaşlar ──

=== tamsin_crossroads ===
# bg:map
Bol yamalı paltolu genç bir cadı bir kilometre taşına oturmuş, elma yiyip yolu izliyor.
Tamsin: Tamsin Reed. İnsanları kuzeye götürür, çoğunu geri getiririm. Buna ihtiyacın olacak gibi görünüyor.
* {not party_full() && galleons() >= 20} [Onu tut (20 Galleon)]
    ~ gain("galleons", -20)
    ~ recruit("tamsin")
    Tamsin: Seninle iş yapmak güzel. Ortalık gürültülenince arkamda dur.
* {not party_full()} [Onu bedavaya gelmeye ikna et #check:persuasion:13]
    ~ temp r = check("persuasion", 13)
    { r >= 1:
        Tamsin: Ya dürüstsün ya da yalanda çok iyisin. Peki. Zaten kuzeye gidiyordum.
        ~ recruit("tamsin")
    - else:
        Tamsin: İyi denemeydi. Altının olunca gel.
        Cevap veremeden gitmiş oluyor.
    }
* {party_full()} [Ona kuzeye en güvenli yolu sor]
    Asasıyla toprağa sana bir harita çiziyor ve paranı almıyor.
    ~ gain("hp", 5)
* [Yalnız devam et]
- -> END

=== chained_elf ===
# bg:event
Terk edilmiş bir Yakalayıcı arabası, bir tekerleği hendekte. Dingile çay havlusu giymiş bir ev cini zincirlenmiş, kıpırdamadan seni izliyor.
Yirmi adım ötede iki Yakalayıcı bir ateşin başında tartışıyor.
* [Zincirleri sessizce kır #check:charms:13]
    ~ temp r = check("charms", 13)
    { r >= 1:
        Halkalar yumuşayıp ses çıkarmadan düşüyor.
        -> freed
    - else:
        Zincir kırbaç gibi şaklayarak kırılıyor. Yakalayıcılar dönüyor. # battle:road_ambush:chained_elf.after_fight
        -> DONE
    }
* [Yakalayıcılarla dövüş]
    Asan çoktan havada, ateşin ışığına çıkıyorsun. # battle:road_ambush:chained_elf.after_fight
    -> DONE
* [Arabayı geride bırak]
    Cin arkandan seslenmiyor. Bu daha kötü.
    -> END
= after_fight
{ battle_result == "won":
    -> freed
- else:
    Kaçıp kurtuluyorsun. Araba da cin de olduğu yerde kalıyor.
    -> END
}
= freed
{ party_full():
    Pip: Pip özgür! Pip'in verecek bir şeyi yok, bundan başka. Pip bunu arabada buldu.
    ~ boon("random")
- else:
    Pip: Pip özgür. Pip artık senin gittiğin yere gider, Pip'i istersen.
    ~ recruit("pip")
}
-> END

=== lost_giant ===
# bg:rest
Sis tepelerden aşağı inmiş. İçinde çok büyük bir şey oturmuş, sessizce ağlıyor.
{ race == "half_giant":
    Ayak seslerini duyup kabile dilinde bir şey söylüyor. Her kelimesini anlıyorsun.
}
Brann: Kayboldu. Kabile yukarı gitti. Brann aşağı geldi. Aç.
* {not party_full()} [Yiyeceğini onunla paylaş]
    Neyin varsa iki lokmada yiyor, sonra sana dünyanın en önemli insanıymışsın gibi bakıyor.
    ~ gain("hp", -4)
    ~ recruit("brann")
* {not party_full()} [Seninle gelmeye ikna et #check:persuasion:12]
    ~ temp r = check("persuasion", 12)
    { r >= 1 or race == "half_giant":
        Brann: Sen kuzeye mi? Brann kuzeye.
        ~ recruit("brann")
    - else:
        Brann: Hayır. Brann kabileyi bekler.
        Çok nazikçe sana sırtını dönüyor.
    }
* {party_full()} [Onu dağlara doğru yönlendir]
    Seni yerden kaldırarak teşekkür ediyor, bu biraz acıtıyor.
    ~ gain("max_hp", 3)
* [Onu sisin içinde bırak]
- -> END
