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
EXTERNAL has_companion(id)
EXTERNAL has_flag(id)
EXTERNAL stat(id, delta)
EXTERNAL item(id, count)
EXTERNAL act()
EXTERNAL honour(delta)

VAR race = ""
VAR player_name = ""
VAR battle_result = ""

-> END

// ───────────────────────────────────────────── Kökenler (her ırka bir tane) ──

=== origin_human_wizard ===
# bg:title
1996 baharı. On Ölüm Yiyen Azkaban'dan kaçtı, maskeli adamlar kuzey köylerinden insan kaçırıyor ve Bakanlık hâlâ hiçbir sorun olmadığında ısrar ediyor.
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
        Asasına uzanıyor. Sen de seninkine. # battle:knockturn_peddler:knockturn_peddler.caught
        -> DONE
    }
* [Yürümeye devam et]
- -> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    Sen nefesini toplamadan tezgâhını toplayıp gidiyor.
- else:
    Sonunda çizmelerin lanetlenmiş olarak uyanıyorsun. Bir süre yürümek acıtıyor.
}
-> END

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
* [Büyü kitaplarını incele #check:lore:13]
    ~ temp r = check("lore", 13)
    { r >= 1:
        Kitaplardan biri tam senin gibi biri için yazılmış.
        ~ learn_spell("random")
    - else:
        Kitap ısırıyor. Bazıları ısırır.
        ~ gain("hp", -4)
    }
* ["Melez Prens'in malıdır" yazan yıpranmış İksir kitabını aç #check:potions:14]
    ~ temp r2 = check("potions", 14)
    { r2 >= 1:
        Kenar boşlukları minicik, sıkışık büyülerle dolu. İkisinin altı çizili.
        -> prince
    - else:
        Sıkışık el yazısını okuyamıyorsun. Bir kelimenin, Sectumsempra'nın yanında "düşmanlar için" yazıyor.
    }
* [Satmaya değer olanları al]
    ~ gain("galleons", 18)
- -> END
= prince
* [Levicorpus, "(svs)"]
    ~ learn_spell("levicorpus")
* [Sectumsempra, "düşmanlar için"]
    ~ learn_spell("sectumsempra")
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
Çiçek bozuğu yüzlü, çalıntı pelerinli bir büyücü asasını çevirerek yolu kesiyor. Büyücü düelloları artık yasak, galiba mesele de bu.
Rookwood: Augustus Rookwood. Azkaban'dan yeni çıktım. Tek bir raunt. Kazanırsan sana bir şey öğretirim.
* [Düelloyu kabul et]
    İkiniz de eğiliyorsunuz. İkiniz de içten değilsiniz. # battle:duelist:travelling_duelist.after_duel
    -> DONE
* [Reddet]
    Rookwood: Yazık. Karanlık Lord senden çok hayal kırıklığına uğrayacak.
- -> END
= after_duel
{ battle_result == "won":
    Rookwood: Adil. O zaman asa elimi izle.
    ~ learn_spell("random")
- else:
    Rookwood eğiliyor, zahmeti için kesenden on Galleon alıyor ve ıslık çalarak uzaklaşıyor.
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
        Arkasından bir muhafız çıkıyor. # battle:gringotts_collector:gringotts_collector.caught
        -> DONE
    }
- -> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    Tahsildar paltosunu düzeltiyor. Tahsildar: Banka bunu unutmayacak. Eli boş gidiyorlar.
- else:
    Almaya geldiklerini, biraz da fazlasını alıyorlar.
    ~ gain("galleons", -15)
}
-> END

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
        Kırılan bir dal, bir bağırış, ve üstündeler. # battle:road_ambush:snatcher_camp.caught
        -> DONE
    }
- -> END
= after_raid
{ battle_result == "won":
    Esir, Muggle doğumlu bir şifacı. Kaçmadan önce yaralarını sarıyor.
    ~ honour(1)
    ~ gain("hp", 8)
    ~ gain("galleons", 15)
- else:
    Kıl payı kurtuluyorsun.
}
-> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    Daha fazlası koşup gelmeden sıyrılıyorsun.
- else:
    Sen kurtulana kadar keseni kapıyorlar.
    ~ gain("galleons", -10)
}
-> END

// ───────────────────────────────────────────── Yoldaşlar ──

=== sirius_snuffles ===
# bg:map
Bir saattir arkandan kocaman siyah bir köpek tırısla geliyor. Durunca o da oturuyor. Gözünü kaçırdığın an, uzun siyah saçlı, aranan afişlerindeki yüze sahip zayıf bir adama dönüşüyor.
Sirius: Bağırma. Sirius Black. Evet, o. Aylardır annemin evine kapalıyım, işe yaramayı tercih ederim.
* {not party_full()} [Gözünün içine bak ve karar ver #check:insight:14]
    ~ temp r = check("insight", 14)
    { r >= 1:
        Ona inanıyorsun ve bunu söylüyorsun. Okuldan yeni çıkmış bir çocuk gibi sırıtıyor.
        Sirius: Patiayak emrinde. Pirelere dikkat.
        ~ recruit("sirius")
    - else:
        Bir saniye fazla tereddüt ediyorsun. Bunu görüyor; seslenemeden köpek eğreltiotlarının arasında kayboluyor.
        ~ gain("hp", -2)
    }
* {not party_full() && galleons() >= 25} [Yol üstünde güvenli bir ev tut (25 Galleon)]
    ~ gain("galleons", -25)
    Sirius: Grimmauld Meydanı olmayan bir yer mi? Bunun için seni her yere takip ederim.
    ~ recruit("sirius")
* {party_full()} [Haber ver ve görülmeden evine gönder]
    Eline ağır bir kese tutuşturuyor. "Kreacher fark etmez."
    ~ gain("galleons", 20)
* [Yürümeye devam et]
- -> END

=== dobby_carriage ===
# bg:event
Knockturn Sokağı'nın eğri bir ara sokağında, çaydanlık kılıfı ve uyumsuz çoraplar giymiş bir ev cini, beyaz sarısı saçlı uzun boylu bir adam tarafından köşeye sıkıştırılmış.
Lucius: Sen. Bana bu kadar pahalıya mal olan hırsız cin. Haddini bilmeyen yaratıklara ne olduğunu öğreneceksin.
Arkasında asaları ellerinde iki maskeli Ölüm Yiyen bekliyor.
* [Cin kaçabilsin diye Malfoy'un dikkatini dağıt #check:deception:14]
    ~ temp r = check("deception", 14)
    { r >= 1:
        Seherbazların geldiğini bağırıyorsun. Malfoy bir saniyeliğine dönüyor ve cin bir çatırtıyla kaybolup yanında beliriyor.
        -> freed
    - else:
        Lucius: Potter'ın arkadaşlarından biri herhalde.
        Ölüm Yiyenlere işaret ediyor. # battle:death_eater_patrol:dobby_carriage.after_fight
        -> DONE
    }
* [Ölüm Yiyenlere saldır]
    Asan havada, ara sokağa adım atıyorsun. # battle:death_eater_patrol:dobby_carriage.after_fight
    -> DONE
* [Başını çevir]
    Bağırışlar Diagon Yolu'na kadar peşini bırakmıyor.
    -> END
= after_fight
{ battle_result == "won":
    Malfoy intikam yemini ederek Cisimsizleşiyor. Cin çaydanlık kılıfını düzeltiyor.
    -> freed
- else:
    Cin kendi başına Cisimsizleşiyor. Kurtulmuş olmasını umuyorsun.
    -> END
}
= freed
{ party_full():
    Dobby: Dobby minnettar! Dobby'nin kötü Efendi Malfoy'dan aldığı bundan başka bir şeyi yok.
    ~ boon("random")
- else:
    Dobby: Dobby özgür bir cin ve Dobby, Harry Potter için Malfoy'ları izliyordu! Dobby şimdi size yardım edecek efendim!
    ~ recruit("dobby")
}
-> END

=== hagrid_forest ===
# bg:rest
Yasak Orman'ın kıyısında köstebek derisi paltolu dev bir adam topallayarak dolaşıyor; her yeri morarmış, ağaçların arasına usulca sesleniyor.
Hagrid: Grawpy? Grawp! Ah, merhaba. Çok... iri bir delikanlı görmedin, di mi? Kardeşim. Biraz utangaç. Biraz güçlü.
* [Aramasına yardım et #check:creatures:14]
    ~ temp r = check("creatures", 14)
    { r >= 1:
        Grawp'ı altına bakmak için bir çam ağacını sökerken buluyorsun. Hagrid'in onu geri götürmesine izin veriyor. Onun için yarım ağaç taşımak seni güçlendiriyor.
        ~ stat("str", 1)
        { party_full():
            Hagrid sana bir torba kaya kurabiyesi veriyor. Bir dişini kaybediyorsun ama kurabiyeler seni ayakta tutuyor.
            ~ gain("max_hp", 3)
        - else:
            Hagrid: Dumbledore kuzey yolunda birini istiyor. Seninle yürürüm herhalde. Şemsiyem de yanımda.
            ~ recruit("hagrid")
        }
    - else:
        Grawp seni önce buluyor ve ne olduğuna bakmak için havaya kaldırıyor. Canın yanıyor. Hagrid teşekkür edip onun peşinden tek başına gidiyor.
        ~ gain("hp", -4)
    }
* {not party_full() && galleons() >= 30} [Grawp için bir araba dolusu yiyecek al (30 Galleon)]
    ~ gain("galleons", -30)
    Hagrid: Bu onu bir hafta sakin tutar! Tamam. Seninleyim.
    ~ recruit("hagrid")
* [Yürümeye devam et]
- -> END

// ───────────────────────────────────────────── Kanon anlar ──

=== weasley_twins ===
# bg:rest
Uzun boylu, kızıl saçlı iki ikiz Hogsmeade kavşağında bir tezgâh kurmuş; insanı bilerek hasta eden şekerler satıyorlar.
{ has_companion("sirius"):
    Fred: Bu bir köpek mi? George: Çok büyük bir köpek. Sirius onlara göz kırpıyor.
}
George: Kaytarma Kutuları, Bilinmeyen Kişi'yle savaşan herkese yarı fiyat. Fred: Ya da tam fiyat. Seçici değiliz.
* {not party_full()} [Onları gerçek bir kavgaya ikna et #check:persuasion:15]
    ~ temp r = check("persuasion", 15)
    { r >= 1:
        Fred: Umbridge, Ölüm Yiyenler... George: ...aynı şey zaten. Fred: Varız.
        ~ recruit("twins")
    - else:
        George: Cazip. Fred: Ama annem bizi gerçekten öldürür. Teselli ödülü olarak sana bir Kusturan Pastil veriyorlar.
        ~ gain("hp", -2)
    }
* {galleons() >= 35 && not has_spell("whizbang")} [Bir sandık Yangın Fişeği al ve ateşlemeyi öğren (35 Galleon)]
    ~ gain("galleons", -35)
    Fred sana bilek hareketini gösteriyor. George da nasıl kaçacağını.
    ~ learn_spell("whizbang")
* [Yeni bir ürünü denemelerine yardım et #check:endurance:12]
    ~ temp r2 = check("endurance", 12)
    { r2 >= 1:
        Burnun tam on saniye kanıyor, sonra duruyor. İkizler not alıyor ve sana iyi para ödüyor.
        ~ gain("galleons", 20)
    - else:
        Bir saat boyunca mor sivilceler içinde kalıyorsun.
        ~ gain("hp", -3)
    }
- -> END

=== order_moody ===
# bg:event
Yüzü yara izleriyle dolu, tahta bacaklı bir adam gölgelerden çıkıyor. Asası çoktan kalbine doğrultulmuş.
Moody: Alastor Moody. Dumbledore sana güvenilebileceğini söylüyor. Ben kanıtla diyorum. Bu yolda görmemen gereken ne gördün?
* [Dürüstçe cevap ver #check:insight:14]
    ~ temp r = check("insight", 14)
    { r >= 1:
        Her şeyi anlatıyorsun ve kolunda sakladığı ikinci asayı fark ediyorsun. Neredeyse gülümsüyor.
        Moody: Güzel. Daima tetikte. Zümrüdüanka Yoldaşlığı'na hoş geldin.
        ~ set_flag("order_member", true)
        -> passed
    - else:
        İkinci asayı kaçırıyorsun. Cümleni bitirmeden seni lanetliyor.
        Moody: Birinci ders. Öğrenince geri gel.
        ~ gain("hp", -4)
    }
* [Sana asa doğrultan bir adama cevap vermeyi reddet]
    Moody: Hm. En azından aptal değilsin.
    Bir çatırtıyla kayboluyor.
- -> END
= passed
* {not party_full()} [Seninle gelmesini iste]
    Moody: Birinin seni hayatta tutması lazım. Önden yürü. Hayır, arkadan. Hayır... seni görebileceğim yerden yürürüm.
    ~ recruit("moody")
* {not has_spell("vigilance")} [Seni eğitmesini iste]
    Bir saat içinde seni on bir kez lanetliyor, ta ki irkilmeyi bırakana kadar. Bu seni daha dayanıklı yapıyor.
    ~ gain("hp", -3)
    ~ stat("con", 1)
    ~ learn_spell("vigilance")
- -> END

=== lupin_patronus ===
# bg:rest
Yıpranmış paltolu zayıf bir adam bir kamp ateşinin başında oturuyor. Yüzünde yara izleri var ve ay neredeyse dolunay.
Lupin: Remus Lupin. Kuzeye mi gidiyorsun? Bozkırlarda Ruh Emiciler var. Patronus Tılsımı'nı biliyor musun?
* {not has_spell("patronus")} [Patronus'u öğretmesini iste #check:charms:13]
    ~ temp r = check("charms", 13)
    { r >= 1:
        Bildiğin en mutlu şeyi düşünüyorsun. Asandan gümüş bir ışık dökülüp şekil alıyor.
        ~ learn_spell("patronus")
    - else:
        Bütün gece sadece gümüş bir sis. Lupin bunun ona yıllar sürdüğünü söylüyor. Sana çikolata veriyor.
        ~ gain("hp", 4)
    }
* {not has_spell("riddikulus")} [Eski sınıfındaki böcürdü sor #check:charms:12]
    ~ temp r2 = check("charms", 12)
    { r2 >= 1:
        Takırdayan bir gardırop çağırıyor. İçinden çıkana gülüyorsun ve o dumana dönüşüyor.
        ~ learn_spell("riddikulus")
    - else:
        Gardıroptan çıkan şey sandığından kötü. Gülemiyorsun.
        ~ gain("hp", -3)
    }
* {not party_full()} [Seninle yolculuk etmesini iste #check:persuasion:15]
    ~ temp r3 = check("persuasion", 15)
    { r3 >= 1:
        Lupin: Dolunaya üç gün var. O zamana kadar... evet. Bunu isterim.
        ~ recruit("lupin")
    - else:
        Lupin: Yanımda insanlar zarar görür. Bu ay olmaz.
    }
* [Teşekkür et ve yoluna devam et]
    Yine de eline bir çikolata tutuşturuyor.
    ~ gain("hp", 4)
- -> END

=== dumbledore_hogshead ===
# bg:event
Domuz Kafası karanlık ve keçi kokuyor. Arka odada uzun gümüş sakallı, yarım ay gözlüklü yaşlı bir büyücü seni bekliyor.
Dumbledore: Alastor senden iyi söz ediyor, ki bu nadirdir. Otur. Biraz vaktimiz var ve Bellatrix Lestrange sandığından daha yakın.
Sandalyesinin arkasındaki bir anka kuşu başını kaldırıp sana bakıyor.
* [Ondan tavsiye iste]
    Dumbledore: Sevdiği lanetler zekice değil, acımasız. Al bunu. Bir dostuma aitti.
    ~ boon("random")
* [Fawkes'tan bir şarkı iste]
    Anka kuşu şarkı söylüyor. Evden ayrıldığından beri taşıdığın her sızı hafifliyor.
    ~ boon("phoenix_song")
    ~ gain("hp", 20)
- -> END

=== dementor_moor ===
# bg:boss
Bozkırdaki sis soğuyor. Funda çalılarının üstüne kırağı yayılıyor. Uzun, kapüşonlu şekiller sisten çıkıp sana doğru süzülüyor.
Çok uzaklardan, hayatının en kötü anını duyuyorsun.
* {has_spell("patronus")} [Expecto Patronum! #check:charms:12]
    ~ temp r = check("charms", 12)
    { r >= 1:
        Asandan gümüş bir ışık patlıyor. Ruh Emiciler fırtınadaki duman gibi dağılıyor.
        ~ gain("max_hp", 4)
    - else:
        Işık titreyip sönüyor. Soğuk yaklaşıyor. # battle:dementors:dementor_moor.after_fight
        -> DONE
    }
* [Dur ve savaş]
    Asanı kaldırıyor ve mutlu bir şeye tutunmaya çalışıyorsun. # battle:dementors:dementor_moor.after_fight
    -> DONE
* [Yola doğru koş #check:athletics:14]
    ~ temp r2 = check("athletics", 14)
    { r2 >= 1:
        Kırağı peşini bırakana kadar koşuyorsun.
    - else:
        Düşüyorsun ve kapüşonlu şekiller etrafını sarıyor. # battle:dementors:dementor_moor.caught
        -> DONE
    }
- -> END
= after_fight
{ battle_result == "won":
    Sonuncusu da sise karışıyor. Dünyaya sıcaklık yavaşça geri dönüyor.
    ~ gain("max_hp", 3)
- else:
    Fundalıkta donmuş ve bomboş uyanıyorsun. Senden bir şey alınmış.
    ~ gain("max_hp", -3)
}
-> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    Sise geri süzülüyorlar. Hayattasın, şimdilik bu kadarı yetecek.
- else:
    Uzun süre neden kalkman gerektiğini hatırlayamıyorsun.
    ~ gain("max_hp", -3)
}
-> END

// ───────────────────────────────────────────── Kitaptan anlar ──

=== knight_bus ===
# bg:map
BANG. Hiçlikten şiddetle mor, üç katlı bir otobüs beliriyor ve sivilceli bir kondüktör kapıdan sarkıyor.
Stan: Gece Otobüsü'ne hoş geldiniz, mahsur kalmış cadı ve büyücüler için acil ulaşım. Nereye?
* {galleons() >= 8} [Sonraki kasabaya git ve yolda uyu (8 Galleon)]
    ~ gain("galleons", -8)
    Otobüs çitlerin üstünden atlıyor, sokak lambalarının arasından sıkışarak geçiyor. Yine de uyuyorsun.
    ~ gain("hp", 10)
* [Stan'e ne duyduğunu sor #check:insight:12]
    ~ temp r = check("insight", 12)
    { r >= 1:
        Stan çok konuşuyor. Ölüm Yiyenlerin nerede görüldüğünü ve hangi yoldan kaçınman gerektiğini öğreniyorsun.
        ~ gain("max_hp", 2)
        ~ gain("galleons", 5)
    - else:
        Stan sana bir hipogrif ve bir bar hakkında uzun bir hikâye anlatıyor. Hiçbiri doğru değil.
    }
* [El sallayıp yolla]
- -> END

=== ollivander_shop ===
# bg:event
Ollivander'lar: MÖ 382'den beri Kaliteli Asa Yapımcıları. Soluk gümüş gözlü yaşlı adam hâlâ orada, oysa sokaktaki dükkânların yarısı tahtalarla kapatılmış.
Ollivander: Sattığım her asayı hatırlarım. Seninkini sattığımı hatırlamıyorum.
* {galleons() >= 35} [Asan için yeni bir çekirdek al (35 Galleon)]
    ~ gain("galleons", -35)
    ~ boon("random")
    Ollivander: İlginç. Çok ilginç.
* [Ona asa bilgisini sor #check:lore:13]
    ~ temp r = check("lore", 13)
    { r >= 1:
        Asaların sahiplerini nasıl seçtiğini bir saat anlatıyor. Yarı hatırladığın yeni bir büyüyle ayrılıyorsun.
        ~ learn_spell("random")
    - else:
        Bir saat konuşuyor. Hiçbirini anlamıyorsun.
    }
* [Onu rahat bırak]
- -> END

=== shrieking_shack ===
# bg:event
Bağıran Baraka, tahtalarla kapatılmış ve sessiz, Hogsmeade'in üstüne eğilmiş duruyor. Köylüler onun Britanya'nın en perili binası olduğunu söylüyor.
* [Şamarcı Söğüt'ün altındaki tünelden gir #check:stealth:13]
    ~ temp r = check("stealth", 13)
    { r >= 1:
        İçeride mobilyalar pençelerle parçalanmış. Gevşek bir döşeme tahtasının altında yirmi yıl önce saklanmış bir öğrenci zulası buluyorsun.
        ~ gain("galleons", 25)
        ~ boon("random")
    - else:
        Söğüt seni içeri girerken yakalıyor ve çamura fırlatıyor.
        ~ gain("hp", -6)
    }
* [Hayaletleri rahat bırak]
- -> END

=== leaky_cauldron ===
# bg:rest
Çatlak Kazan yarı boş. Barmen Tom, sen doğduğundan beri parlattığı aynı bardağı parlatıyor.
Tom: Oda, yemek, soru yok. Zamanlar bu zamanlar olduğu için.
* {galleons() >= 10} [Gece için bir oda tut (10 Galleon)]
    ~ gain("galleons", -10)
    ~ gain("hp", 14)
* [Barda sadece bir içki iç]
    ~ gain("hp", 4)
- -> END

=== grimmauld_kreacher ===
# bg:event
Grimmauld Meydanı On İki Numara. Ev cini Kreacher holde kendi kendine söyleniyor, eski hanımına ait bir şeyi sıkıca tutuyor.
Kreacher: Hanımımın evinde soy hainleri ve Bulanıklar. Ah, bir görseydi.
{ has_companion("sirius"):
    Sirius: Bırak onu, Kreacher. Kreacher burnu yere değecek kadar eğiliyor ve her saniyesinden nefret ediyor.
}
* [Onu nezaketle kazan #check:persuasion:15]
    ~ temp r = check("persuasion", 15)
    { r >= 1:
        Yaşlı cin bir an sana şaşkınlığa benzer bir şeyle bakıyor. Black ailesinin kasalarından bir süs eşyası veriyor.
        ~ boon("random")
    - else:
        Kreacher: Kreacher pislik tarafından satın alınmaz.
        Hanımının portresini bağırtıyor. Kulakların bir saat çınlıyor.
        ~ gain("hp", -3)
    }
* [Misafir odası dolaplarını kendin ara]
    Bir enfiye kutusu seni ısırıyor. Bir müzik kutusu uykunu getiriyor. Arkada birkaç eski Galleon buluyorsun.
    ~ gain("galleons", 15)
    ~ gain("hp", -4)
- -> END

=== honeydukes_trolley ===
# bg:rest
Şeker arabalı yaşlı bir cadı, sanki her an bir tren gelecekmiş gibi yolun demiryolunu kestiği yerde bekliyor.
Cadı: Arabadan bir şey ister misin canım?
* {galleons() >= 5} [Çikolatalı Kurbağa al (5 Galleon)]
    ~ gain("galleons", -5)
    Kartta Albus Dumbledore çıkıyor. Tabii ki.
    ~ gain("hp", 8)
* {galleons() >= 12} [Bertie Bott'un Her Çeşit Fasulyesi ve bir Balkabağı Böreği al (12 Galleon)]
    ~ gain("galleons", -12)
    İlk fasulye kulak kiri tadında. İkincisi umut tadında.
    ~ gain("max_hp", 3)
    ~ gain("hp", 3)
* [Hayır, teşekkürler]
- -> END

=== room_of_requirement ===
# bg:event
Yedinci katta, bale öğrenen troller duvar halısının karşısında boş bir duvar parçası var.
* [Neye ihtiyacın olduğunu düşünerek önünden üç kez geç #check:insight:13]
    ~ temp r = check("insight", 13)
    { r >= 1:
        Bir kapı beliriyor. Arkasında savunma büyüsü kitaplarıyla ve düşerken yumuşak bir yere inmek için minderlerle dolu bir oda var.
        ~ learn_spell("random")
    - else:
        Bir kapı beliriyor. Arkasında bir süpürge dolabı var.
    }
* [Yürümeye devam et]
- -> END

=== dumbledores_army ===
# bg:rest
Domuz Kafası'nın arka odasında bir avuç öğrenci, üstünde sadece DO yazan bir tabelanın altında büyü çalışıyor.
Neville: Harry burada olmasa da devam ediyoruz. Katılmak ister misin?
* [Onlarla çalış #check:dark_arts_defense:13]
    ~ temp r = check("dark_arts_defense", 13)
    { r >= 1:
        Neville'i üst üste üç kez silahsızlandırıyorsun. Gülüyor ve karşılığında sana bir şey öğretiyor.
        ~ learn_spell("random")
        ~ stat("dex", 1)
    - else:
        Luna Lovegood seni nazikçe silahsızlandırıyor. Telafi olsun diye sana tuhaf bir gözlük veriyor.
        ~ boon("random")
    }
* {not has_spell("bat_bogey")} [Ginny Weasley ile düello yap #check:dark_arts_defense:15]
    ~ temp r2 = check("dark_arts_defense", 15)
    { r2 >= 1:
        Yeterince dayanıyorsun ve sana nasıl yaptığını gösteriyor. Her yerde yarasalar.
        ~ learn_spell("bat_bogey")
    - else:
        Yarasalar seni önce buluyor.
        ~ gain("hp", -4)
    }
* {not party_full()} [Yolda kim savaşmaya gelir, sor #check:persuasion:14]
    ~ temp r3 = check("persuasion", 14)
    { r3 >= 1:
        Neville herkesten önce ayağa kalkıyor. Sonra Ginny kalkıyor ve önce davrandığı için ona ters ters bakıyor.
        -> volunteers
    - else:
        Neville: Çok isteriz. Ama okulda olmadığımızı fark ederler.
    }
- -> END
= volunteers
* [Neville'i al]
    ~ recruit("neville")
* [Ginny'yi al]
    ~ recruit("ginny")
- -> END

=== quibbler_lovegood ===
# bg:map
Küpe yerine turp takmış bir kız yol kenarında Dönek Dergisi dağıtıyor.
Luna: Bu ay gerçek haber bunda. Kimse inanmıyor ama bu onu yalan yapmaz.
* {galleons() >= 2} [Bir tane al (2 Galleon)]
    ~ gain("galleons", -2)
    Buruşuk Boynuzlu Snorkaklar'ın arasında kimin geri döndüğünü dürüstçe anlatan bir röportaj var.
    ~ gain("max_hp", 2)
* {not party_full()} [Nargıllar konusunda ona inan #check:insight:14]
    ~ temp r = check("insight", 14)
    { r >= 1:
        Gerçekten dinliyorsun; bunu neredeyse kimse yapmaz. Luna seninle gelip yolda Heliopat aramaya karar veriyor.
        ~ recruit("luna")
    - else:
        Onu idare ettiğini anlıyor. Mırıldanarak uzaklaşıyor.
    }
* [Ona Nargılları sor]
    Yirmi dakika anlatıyor. Garip bir şekilde neşeleniyorsun.
    ~ gain("hp", 5)
- -> END

=== godrics_memorial ===
# bg:rest
Godric's Hollow karlı ve sessiz. Meydandaki savaş anıtı parıldayıp genç bir ailenin heykeline dönüşüyor: gözlüklü bir adam, uzun saçlı bir kadın ve bir bebek.
* [Potter'ların yanında biraz dur]
    Bu savaşın şimdiden aldığı herkesi düşünüyorsun. Sonra henüz almadığı herkesi.
    ~ gain("max_hp", 4)
* [Çiçek bırak ve devam et]
    ~ gain("hp", 6)
- -> END

=== aragog_hollow ===
# bg:map
Ağaçlar ağlarla kaplı ve karanlıkta çok gözlü bir şey tıkırdıyor. Aragog'un çocukları Orman'ın çok ötesine yayılmış.
* [Yuvanın içinden yakarak yol aç]
    Tıkırtı duruyor, sonra çok daha yakında yeniden başlıyor. # battle:acromantula_brood:aragog_hollow.after_fight
    -> DONE
* [Kenarından gizlice dolaş #check:stealth:13]
    ~ temp r = check("stealth", 13)
    { r >= 1:
        Kozaları görecek kadar yakından geçiyorsun. Birine bir kese bağlı.
        ~ gain("galleons", 15)
    - else:
        Bir tel kopuyor. Tıkırtı sana doğru dönüyor. # battle:acromantula_brood:aragog_hollow.caught
        -> DONE
    }
- -> END
= after_fight
{ battle_result == "won":
    Yuvanın ortasında örümceklerin yolculardan aldığı her şey var.
    ~ gain("galleons", 25)
    ~ boon("random")
- else:
    Canını ve pek başka bir şey olmadan kurtuluyorsun.
}
-> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    Ağları keserek çıkıyorsun ve arkana bakmıyorsun.
- else:
    Isırılmış ve girdiğinden daha yavaş kurtuluyorsun.
}
-> END

=== inquisitorial_squad ===
# bg:event
Parlak gümüş rozetli üç Slytherin Hogsmeade'in dışındaki patikayı kesiyor. Solgun, sivri yüzlü olan sırıtıyor.
Draco: Engizisyon Timi. İstediğimiz herkesi arayabiliriz. Puan da kesebiliriz. Bir şeylere el koyabiliriz de.
* [Konuşarak geç #check:deception:13]
    ~ temp r = check("deception", 13)
    { r >= 1:
        Onlara Umbridge'in kendilerini aradığını söylüyorsun. Koşarak gidiyorlar.
    - else:
        Ceplerini boşaltıyor ve beğendiklerini alıyorlar.
        ~ gain("galleons", -15)
    }
* [Gözlerinin içine bak #check:intimidation:12]
    ~ temp r2 = check("intimidation", 12)
    { r2 >= 1:
        Crabbe ve Goyle Draco'ya bakıyor. Draco ayakkabılarına bakıyor. Geçmene izin veriyorlar.
    - else:
        Draco: Yakalayın. # battle:inquisitorial_squad:inquisitorial_squad.caught
        -> DONE
    }
- -> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    Çamurda üç gümüş rozet yatıyor. Orada bırakıyorsun.
- else:
    Şatoya kadar gülerek gidiyorlar.
    ~ gain("galleons", -10)
}
-> END

=== tonks_auror ===
# bg:event
Yaşlı bir cadı Çatlak Kazan'daki şemsiyeliği deviriyor, ondan özür diliyor ve sana göz kırpıyor. Saçı yarım saniyeliğine sakız pembesine dönüyor.
Tonks: Selam. Adımı söyleme. Bir Ölüm Yiyen'i takip ediyorum, az önce arka kapıdan çıktı.
* [Önce kılığını çöz #check:perception:15]
    ~ temp r = check("perception", 15)
    { r >= 1:
        O rolü bırakmadan kırışıkların altındaki gerçek yüzü görüyorsun. Çok seviniyor.
        Tonks: Deli-Göz seni severdi. Gerçek bir işe gelmek ister misin?
        -> partner
    - else:
        O gösterene kadar göremiyorsun. Gülüyor ve içkini ısmarlıyor.
        ~ gain("hp", 4)
    }
* [Onunla birlikte Ölüm Yiyen'i takip et]
    Birlikte arka kapıdan çıkıyorsunuz. Adam yalnız değil. # battle:death_eater_patrol:tonks_auror.after_fight
    -> DONE
* [İçkini bitir]
- -> END
= after_fight
{ battle_result == "won":
    Tonks: Fena değil! Hiç fena değil.
    -> partner
- else:
    Tonks daha kötüye gitmeden seni sürükleyip çıkarıyor.
    -> END
}
= partner
{ party_full():
    Tonks: Ekibin dolu görünüyor. Al, bunu kanıt dolabından aldım.
    ~ boon("random")
- else:
    Tonks: Seninle geliyorum. Tartışma, rütbem seninkinden yüksek.
    ~ recruit("tonks")
}
-> END

=== kingsley_atrium ===
# bg:event
Bakanlık atriyumunda, altın çeşmenin altında, mor cübbeli uzun boylu bir Seherbaz bir grup muhabire Sirius Black'in en son Tibet'te görüldüğünü anlatıyor.
Seninle göz göze geliyor ve konuşmayı bırakmıyor.
Kingsley: ...bu yüzden Departman emin. Afedersiniz. (Alçak sesle) Sen. Buraya. Benimle yürü.
* [Yolda gördüklerini anlat #check:persuasion:14]
    ~ temp r = check("persuasion", 14)
    { r >= 1:
        Gözünü kırpmadan dinliyor. Kingsley: O halde Bakanlık yanılıyor ve bir süre başka bir yerde olmam gerekecek.
        -> trust
    - else:
        Kingsley: Burada olmaz. Çok fazla kulak var. Uzaklaşıyor; muhabirler bu kez sana üşüşüyor.
    }
* [Başını eğ ve geç]
- -> END
= trust
* {not party_full()} [Seninle gelmesini iste]
    Kingsley: Bakana Tibet'te olduğumu söyle.
    ~ recruit("kingsley")
* {not has_spell("protego_maxima")} [Bütün bir odayı nasıl koruduğunu sor]
    Sana yavaşça, iki kez gösteriyor. Koridordaki hava uğulduyor.
    ~ learn_spell("protego_maxima")
- -> END

// ───────────────────────────────────────────── Act two and more characters ──

=== slughorn_party ===
# bg:event
Mors bıyıklı, kadife yelekli bir büyücü Üç Süpürge'nin üstündeki kiralık bir odada küçük bir akşam yemeği veriyor. Seni görünce yüzü aydınlanıyor.
Slughorn: Horace Slughorn! Gir, gir. Uzağa gidecek insanları toplarım. Sen uzağa gidecek misin, merak ediyorum?
* [Onun için orada bir iksir hazırla #check:potions:14]
    ~ temp r = check("potions", 14)
    { r >= 1:
        Yaşayan Ölüm İksirin tam olması gereken leylak rengini alıyor. Eline minicik altın bir şişe tutuşturuyor.
        Slughorn: Felix Felicis. Akıllıca kullan. Ya da en azından akılda kalacak şekilde.
        ~ item("felix", 1)
        ~ stat("int", 1)
    - else:
        Çamurlu bir griye dönüyor. Buna nazik davranıyor, bu daha da kötü.
    }
* [Odadakileri büyüle #check:persuasion:13]
    ~ temp r2 = check("persuasion", 13)
    { r2 >= 1:
        Tatlı gelene kadar Bakanlık'ta üç yeni dostun ve kalıcı bir davetiyen oluyor.
        ~ stat("cha", 1)
        ~ gain("galleons", 15)
    - else:
        Fazla uzun süren bir hikâye anlatıyorsun. Slughorn daha ünlü biriyle konuşmaya başlıyor.
    }
* [Ye ve çık]
    ~ gain("hp", 6)
- -> END

=== borgin_spy ===
# bg:event
Sinsi Sokak'ta solgun, sivri yüzlü bir çocuk Borgin ve Burkes'e süzülüp perdeleri çekiyor. Aradan, uzun siyah bir dolabı işaret ettiğini görüyorsun.
* [Yaklaş ve dinle #check:stealth:14]
    ~ temp r = check("stealth", 14)
    { r >= 1:
        "...tamir et... kimseye söyleme... babam..." Draco Malfoy, Hogwarts'ta bir şey planlıyor. Sırla birlikte sessizce uzaklaşıyorsun.
        ~ set_flag("knows_cabinet", true)
        ~ stat("dex", 1)
    - else:
        Bir tahta gıcırdıyor. Kapı açılıyor. # battle:borgin_cabinet:borgin_spy.after_fight
        -> DONE
    }
* [İçeri dal ve her neyse durdur]
    Kapıyı ardına kadar açıyorsun. # battle:borgin_cabinet:borgin_spy.after_fight
    -> DONE
* [Bırak gitsin]
- -> END
= after_fight
{ battle_result == "won":
    Malfoy kaçıyor. Geride lanetli bir opal kolye bırakıyor; onu ödül karşılığında Seherbazlara veriyorsun.
    ~ gain("galleons", 30)
    Tezgâhın üstünde Borgin açık bir kara kitap bırakmış: En Karanlık Sanatın Sırları.
    -> tome
- else:
    Kendine geldiğinde oluğun içindesin. Dükkân kapanmış.
}
-> END
= tome
* [Öldürme Laneti'nin sayfasını oku]
    İki kelime ve gözlerinin ardında hissettiğin yeşil bir ışık. Asla unutmayacaksın. Öğrenen kimse de unutmayacak.
    ~ learn_spell("avada_kedavra")
* [Yak onu]
    Yanarken çığlık atıyor. Yanında olmasını isteyeceğin insanlar da aynısını yapardı.
    ~ honour(1)
- -> END

=== brockdale_bridge ===
# bg:map
Brockdale Köprüsü ikiye ayrılmış. Muggle arabaları nehrin üstünde asılı duruyor ve Bakanlık bunun "rüzgâr" olduğunu söylüyor.
* [Sürücü dışarı çıkarken bir arabayı tut #check:athletics:13]
    ~ temp r = check("athletics", 13)
    { r >= 1:
        Kolların titriyor ama araba herkes çıkana kadar yerinde kalıyor.
        ~ stat("str", 1)
        ~ honour(1)
    - else:
        Araba kayıyor. Tam zamanında bırakıyorsun. Omzun seni affetmiyor.
        ~ gain("hp", -4)
    }
* [Kimse devleri hatırlamasın diye Hafıza Silicilere yardım et #check:charms:13]
    ~ temp r2 = check("charms", 13)
    { r2 >= 1:
        Bir Hafıza Silici sana yedek bir iksirle teşekkür ediyor.
        ~ item("wiggenweld", 1)
    - else:
        Bir Muggle seni çok net hatırlıyor. Hızla uzaklaşıyorsun.
    }
* [Devam et]
- -> END

=== weasley_burrow ===
# bg:rest
Cücelerle dolu bir tarlada büyüyle ayakta duran yamuk bir ev var. Tombul, kızıl saçlı bir cadı seni çoktan içeri çağırıyor.
Molly: Yarı aç görünüyorsun. Otur. Arthur, tabakları getir. Bill, Fleur, yer açın.
Arthur: Lastik ördeğin nasıl çalıştığını biliyor musun? Hayır mı? Yazık.
~ gain("hp", 10)
* [İkinci, sonra üçüncü tabağı ye]
    Molly seni nane kokan iki şişeyle uğurluyor.
    ~ item("wiggenweld", 2)
* {not party_full()} [Bill'e seninle gelmesini söyle #check:persuasion:13]
    ~ temp r = check("persuasion", 13)
    { r >= 1:
        Bill: Gringotts bensiz idare eder. Lanet lanettir, nerede olursa olsun.
        ~ recruit("bill")
    - else:
        Bill: Bu hafta olmaz. Düğün hazırlıkları beni bekliyor. Fleur gözlerini deviriyor.
    }
* {not party_full()} [Sıkılmış görünen Fleur'e sor #check:insight:13]
    ~ temp r2 = check("insight", 13)
    { r2 >= 1:
        Fleur: Sonunda bana çorbadan bahsetmeyen biri. Geliyorum.
        ~ recruit("fleur")
    - else:
        Fleur: Görünüşe göre burada bana ihtiyaç varmış.
    }
- -> END

=== wheezes_shop ===
# bg:event
Weasley'lerin Büyücü Şakaları, Diagon Yolu'nda ışığı hâlâ yanan tek vitrin. İkizlerden birinin dev maketi sana şapkasını kaldırıyor.
* {galleons() >= 25} [Peru Anında Karanlık Tozu al (25 Galleon)]
    ~ gain("galleons", -25)
    ~ item("peruvian_powder", 2)
* {galleons() >= 15} [Biberleme İksiri numunesi al (15 Galleon)]
    ~ gain("galleons", -15)
    ~ item("pepperup", 2)
* {not party_full() && not has_companion("twins")} [İkizlerden dükkânı bir hafta kapatmalarını iste #check:persuasion:14]
    ~ temp r = check("persuasion", 14)
    { r >= 1:
        George: Bir hafta. Fred: Patlama olacaksa iki.
        ~ recruit("twins")
    - else:
        Fred: Kusura bakma. İşler patlıyor, gerçekten.
    }
* [Vitrine bak]
- -> END

=== aragog_funeral ===
# bg:rest
Alacakaranlıkta Hagrid kulübesinin arkasında araba büyüklüğünde bir mezar kazıyor. Profesör Slughorn da orada; dev bir örümceğin cesedine göz ucuyla bakıyor.
Hagrid: Aragog. En eski dostum. Birkaç söz söyler misin?
* [Aragog hakkında güzel bir şey söyle]
    Hagrid omzunda hıçkırıyor. Bir ayının sarılması gibi. Nedense kendini daha bilge hissediyorsun.
    ~ stat("wis", 1)
* [Slughorn'un zehri "onurlandırmasına" yardım et #check:sleight_of_hand:13]
    ~ temp r = check("sleight_of_hand", 13)
    { r >= 1:
        Bir şişe Akromantula zehri bir servet eder. Slughorn seninle bölüşüyor.
        ~ gain("galleons", 40)
    - else:
        Hagrid görüyor. Hiçbir şey demiyor. Bu daha kötü.
        ~ gain("max_hp", -2)
    }
- -> END

=== mcgonagall_lesson ===
# bg:event
Profesör McGonagall seni boş bir sınıfta buluyor. Şaşırmış görünmüyor.
McGonagall: Savaşacaksan doğru dürüst savaşacaksın. Asanı kaldır. Tekrar. Tekrar.
* [Ona yetiş #check:transfiguration:14]
    ~ temp r = check("transfiguration", 14)
    { r >= 1:
        McGonagall: Hm. Yeterli. Benden duyulunca bu büyük övgüdür.
        ~ stat("int", 1)
        ~ learn_spell("random")
    - else:
        McGonagall: Yarın yine. Ve ertesi gün.
        ~ gain("hp", -2)
    }
* [Bunun yerine yaralarına bakmasını iste]
    ~ gain("hp", 8)
- -> END

=== aberforth_goats ===
# bg:rest
Domuz Kafası'nın barmeninin uzun gri bir sakalı, tezgâhta bir keçisi ve hiç sabrı yok.
Aberforth: Kardeşimin adamlarındansın. Tabii ki öylesin. Düşmeden otur.
* [Üst kattaki odayı tut]
    Keçi kokuyor. Haftalardır olmadığı kadar iyi uyuyorsun.
    ~ gain("hp", 12)
* [Önündeki yol hakkında ne bildiğini sor #check:insight:13]
    ~ temp r = check("insight", 13)
    { r >= 1:
        Aberforth: Dittany. Al. Keçilerden çok sana lazım olacak.
        ~ item("dittany", 2)
    - else:
        Aberforth: Kardeşimin kimseye hikâyenin tamamını anlatmadığını biliyorum. Çık dışarı.
    }
- -> END

=== mundungus_stall ===
# bg:map
Kısa boylu, kötü kokan bir büyücü bir bavulun içinden kazan satıyor. Bazılarının üstünde Black ailesinin arması var.
Mundungus: Hepsi temiz, hepsi temiz. Ucuz ama.
* {galleons() >= 15} ["Sürpriz torba" al (15 Galleon) #check:perception:12]
    ~ gain("galleons", -15)
    ~ temp r = check("perception", 12)
    { r >= 1:
        Boş olmayan tek torbayı seçiyorsun.
        ~ item("bezoar", 1)
        ~ item("wiggenweld", 1)
    - else:
        Torba Pis Bombayla dolu. Biri patlıyor.
        ~ gain("hp", -3)
    }
* [Sirius'a söylemekle tehdit et #check:intimidation:13]
    ~ temp r2 = check("intimidation", 13)
    { r2 >= 1:
        Yüzü bembeyaz oluyor ve onu gördüğünü unutman için sana bir avuç Galleon veriyor.
        ~ gain("galleons", 20)
    - else:
        Cümlenin ortasında Cisimsiz Yolculuk ile kayboluyor.
    }
* [Yürümeye devam et]
- -> END

=== firenze_glade ===
# bg:rest
Açık sarı bir at adam bir açıklıkta tek başına duruyor; insanlara ders verdiği için kendi sürüsü onu tekmelemiş.
Firenze: Mars bu gece parlak. Bu savaş demek, hem de yakında.
* [Gökyüzünü onunla oku #check:divination:13]
    ~ temp r = check("divination", 13)
    { r >= 1:
        Sen de görüyorsun: yıldızların arasından kırmızı bir iplik geçiyor. Firenze bir sınavı geçmişsin gibi başını sallıyor.
        ~ stat("wis", 1)
        -> offer
    - else:
        Yıldız görüyorsun. Sadece yıldız. Firenze bunu söylemeyecek kadar kibar.
    }
* [Yaralarını sar #check:herbology:12]
    ~ temp r2 = check("herbology", 12)
    { r2 >= 1:
        Lapa morlukları çekiyor. Firenze başını eğiyor.
        -> offer
    - else:
        Daha kötü yapıyorsun. Topallayarak ağaçların arasına gidiyor.
    }
* [Onu rahat bırak]
- -> END
= offer
{ party_full():
    Firenze: Yolun kalabalık. O halde bunu al. Gökten düştü.
    ~ boon("random")
- else:
    Firenze: Sürü beni dışladı. Bir süre senin yolunda yürüyeceğim.
    ~ recruit("firenze")
}
-> END

=== lockhart_mungos ===
# bg:event
St Mungo'nun uzun süreli bakım koğuşunda, kusursuz saçlı yakışıklı bir büyücü kimse istemeden kendi fotoğraflarını imzalıyor.
Lockhart: Gilderoy Lockhart! Bir imza istersin. Bir de ders, tahminimce. Kemikler, yaralar, o tür şeyler. Çocuk oyuncağı!
* [Kemik onarma tılsımını sana öğretmesine izin ver #check:charms:12]
    ~ temp r = check("charms", 12)
    { r >= 1:
        Çoğunlukla işe yarıyor. Çoğunlukla. Yine de öğreniyorsun.
        ~ learn_spell("brackium_emendo")
    - else:
        Önce senin kolunda deniyor. Kemikler kayboluyor. Bir Şifacı onları bir gecede yeniden çıkarıyor.
        ~ gain("hp", -5)
    }
* [Ona Obliviate'i sor #check:lore:14]
    ~ temp r2 = check("lore", 14)
    { r2 >= 1:
        Onun için neyin ters gittiğini tam olarak çözüyorsun. Aynı hatayı yapmayacaksın.
        ~ learn_spell("obliviate")
    - else:
        Sana üç kez anlatıyor. Her seferinde unutuyor. Kısa bir süreliğine sen de.
        ~ stat("int", -1)
    }
* [Bir imza al ve git]
- -> END
