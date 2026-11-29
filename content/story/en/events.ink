// Wand and Fate: run events (English). Each event is one knot and ends with -> END.
// The pool and where each event may appear live in content/events.json.
// Contract:
//   check(skill, dc)        -> 2 crit success, 1 success, 0 failure, -1 crit failure
//   gain("galleons"|"hp"|"max_hp", n)
//   learn_spell(id | "random") -> true if learned
//   boon(id | "random")       -> true if gained
//   has_spell(id), galleons(), recruit(companion id) -> true if joined (false if full or honour too low), party_full()
//   honour(delta) changes honour (0-10)
//   # battle:<encounter> pauses for a battle; the result lands in battle_result
//   choice tag #check:<skill>:<dc> shows the odds; # bg:<id> changes the backdrop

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

// ───────────────────────────────────────────── Origins (one per race) ──

=== origin_human_wizard ===
# bg:title
Spring, 1996. Ten Death Eaters have broken out of Azkaban, masked men are taking people from the northern villages, and the Ministry still insists nothing is wrong.
You have a wand, a trunk, and a letter from your old Head of House. It says: go north, and come back alive.
Before you leave Diagon Alley, you have time for one errand.
* [Spend your savings on a better wand core]
    The wandmaker takes nearly all your gold and gives you back a wand that hums in your hand.
    ~ gain("galleons", -10)
    ~ boon("phoenix_core")
* [Borrow a spellbook from the Leaky Cauldron's back room]
    ~ learn_spell("random")
    Nobody will miss it, probably.
* [Keep the gold]
    ~ gain("galleons", 25)
    You might need it more than you need anything in these shops.
- -> END

=== origin_goblin ===
# bg:event
Three hundred feet under London the lamps never go out, and the ledgers never close.
Tonight you found a forged signature in the Lestrange account, and by morning you were dismissed. At Gringotts, dismissal rarely stays polite for long.
You have an hour before they come looking.
* [Take what the vault owes you]
    You leave lighter of conscience and heavier of pocket.
    ~ gain("galleons", 30)
* [Steal the forged page as proof #check:sleight_of_hand:12]
    ~ temp r = check("sleight_of_hand", 12)
    { r >= 1:
        The page slides into your sleeve. Someone in the north will pay to read it.
        ~ boon("gringotts_key")
    - else:
        A clerk shouts. You run, and the page tears in half in your fist.
        ~ gain("hp", -3)
    }
- -> END

=== origin_half_giant ===
# bg:rest
The mountain clans sent you down to the valleys with one message: the masked men are buying giants with gold and lies.
The Ministry will not listen to you. Maybe a few witches and wizards on the road will.
* [Carry the clan's gift, a slab of dried meat the size of a door]
    You will not go hungry this month.
    ~ gain("max_hp", 4)
* [Ask the clan's old shaman for one more word of magic]
    { learn_spell("random"):
        She says it once, slowly, and makes you say it back until your voice stops shaking.
    - else:
        She shrugs. You already know everything she knows.
    }
- -> END

=== origin_house_elf ===
# bg:event
For forty years you have served the Selwyn family. Last night your master gave you a sock by accident, and you were free before either of you understood it.
The family will want you back. Free elves do not stay free for long in this country.
* [Take the kitchen knife and the leftover pie]
    ~ gain("hp", 5)
    ~ gain("galleons", 5)
* [Remember the healer's chant you overheard in the cellar]
    { learn_spell("vulnera"):
        Forty years of listening at doors, and every word is still there.
    - else:
        You already know it by heart.
    }
- -> END

=== origin_centaur ===
# bg:map
Mars has been bright for three weeks. The herd says the war belongs to humans and is no business of centaurs.
You left the Forest at dusk without asking. The stars did not stop you.
* [Read the sky one last time #check:divination:12]
    ~ temp r = check("divination", 12)
    { r >= 1:
        You see the road north, and a red star over it. You will know when it rises.
        ~ boon("random")
    - else:
        Clouds. Only clouds.
    }
* [Take your bow and the herd's arrows]
    ~ gain("galleons", 15)
- -> END

=== origin_veela ===
# bg:title
Beauxbatons sent you to England to study. You stayed because a friend vanished on the north road, and nobody else went looking.
People stare when you walk past. You have learned to use that.
* [Charm a shopkeeper into a discount on supplies #check:persuasion:11]
    ~ temp r = check("persuasion", 11)
    { r >= 1:
        He gives you twice what you paid for, and thanks you.
        ~ gain("galleons", 20)
    - else:
        He sees through it and charges you double.
        ~ gain("galleons", -5)
    }
* [Practise the fire your grandmother taught you]
    ~ gain("max_hp", 3)
- -> END

// ───────────────────────────────────────────── Pool events ──

=== knockturn_peddler ===
# bg:event
A peddler in a moth-eaten cloak has set up a tray at the crossroads. Everything on it is dark, small and expensive.
Peddler: Charms against curses. Curses against charms. Thirty Galleons, and I never saw you.
* {galleons() >= 30} [Buy something (30 Galleons)]
    ~ gain("galleons", -30)
    He drops a warm, heavy thing into your palm.
    ~ boon("random")
* [Haggle #check:persuasion:14]
    ~ temp r = check("persuasion", 14)
    { r >= 1:
        You talk him down to almost nothing. He looks offended and pleased.
        ~ gain("galleons", -10)
        ~ boon("random")
    - else:
        Peddler: Insult me again and I'll curse your boots.
        He reaches for his wand. You reach for yours. # battle:knockturn_peddler:knockturn_peddler.caught
        -> DONE
    }
* [Walk on]
- -> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    He packs up his tray and is gone before you catch your breath.
- else:
    You wake up with your boots cursed after all. Walking hurts for a while.
}
-> END

=== wounded_hippogriff ===
# bg:map
A hippogriff lies in the bracken with an arrow in its wing. It watches you with one orange eye.
* [Bow, and wait for it to bow back #check:creatures:12]
    ~ temp r = check("creatures", 12)
    { r >= 1:
        It bows. You pull the arrow out, and it lets you. When it flies off, a long grey feather drifts down to you.
        ~ boon("random")
    - else:
        It does not bow. The beak catches your shoulder before you can step back.
        ~ gain("hp", -6)
    }
* [Leave it some water and keep going]
    ~ gain("hp", 2)
    You feel a little better for it.
- -> END

=== ministry_patrol ===
# bg:map
Three Ministry wizards stand on the bridge, checking papers. One of them has a list of names.
* [Bluff your way past #check:deception:13]
    ~ temp r = check("deception", 13)
    { r >= 1:
        You give a name that isn't yours, with the bored look of someone who does this every week. They wave you through.
    - else:
        The one with the list stops reading and draws his wand.
        Wizard: You'll come with us.
        -> patrol_fight
    }
* {galleons() >= 15} [Pay the "bridge toll" (15 Galleons)]
    ~ gain("galleons", -15)
    The money disappears into a sleeve. So do they.
* [Fight your way across]
    -> patrol_fight
- -> END
= patrol_fight
Wands come up all along the bridge. # battle:ministry_patrol:ministry_patrol.after_fight
-> DONE
= after_fight
{ battle_result == "won":
    They will remember your face. For today, the bridge is yours, and so is their purse.
    ~ gain("galleons", 20)
- else:
    They take your gold and leave you in the river.
    ~ gain("galleons", -20)
}
-> END

=== abandoned_library ===
# bg:event
A manor house with no roof. The library is still standing, and the books on the top shelves are still dry.
* [Study the spellbooks #check:lore:13]
    ~ temp r = check("lore", 13)
    { r >= 1:
        One of the books was written for exactly someone like you.
        ~ learn_spell("random")
    - else:
        The book bites. Some of them do.
        ~ gain("hp", -4)
    }
* [Open the battered Potions book marked "Property of the Half-Blood Prince" #check:potions:14]
    ~ temp r2 = check("potions", 14)
    { r2 >= 1:
        The margins are full of tiny, cramped spells. Two of them are underlined.
        -> prince
    - else:
        You can't read the cramped handwriting. One word, Sectumsempra, has "for enemies" beside it.
    }
* [Take the ones worth selling]
    ~ gain("galleons", 18)
- -> END
= prince
* [Levicorpus, "(nvbl)"]
    ~ learn_spell("levicorpus")
* [Sectumsempra, "for enemies"]
    ~ learn_spell("sectumsempra")
- -> END

=== boggart_wardrobe ===
# bg:event
Something is rattling a wardrobe in the empty inn. When you step closer, it stops.
* [Open it and face what's inside #check:dark_arts_defense:13]
    ~ temp r = check("dark_arts_defense", 13)
    { r >= 1:
        It becomes the thing you fear most. You make it ridiculous, and it bursts like smoke. You feel taller afterwards.
        ~ gain("max_hp", 4)
    - else:
        It becomes the thing you fear most, and you can't laugh at it. You sit on the floor for a long time.
        ~ gain("hp", -6)
    }
* [Leave it locked]
- -> END

=== roadside_kitchen ===
# bg:rest
An old witch is cooking stew for anyone who comes down the road. She doesn't ask questions.
* [Eat, and sleep by her fire]
    ~ gain("hp", 8)
* [Help her ward the house before you go #check:charms:12]
    ~ temp r = check("charms", 12)
    { r >= 1:
        The wards hold. She presses a little purse into your hands.
        ~ gain("galleons", 15)
        ~ gain("hp", 4)
    - else:
        The ward sparks and singes your eyebrows. She feeds you anyway.
        ~ gain("hp", 3)
    }
- -> END

=== travelling_duelist ===
# bg:map
A pockmarked wizard in a stolen cloak is blocking the road, twirling his wand. Wizard duels are illegal now, which seems to be the point.
Rookwood: Augustus Rookwood. Fresh out of Azkaban. One bout. Win, and I'll teach you something.
* [Accept the duel]
    You both bow. Neither of you means it. # battle:duelist:travelling_duelist.after_duel
    -> DONE
* [Refuse]
    Rookwood: Pity. The Dark Lord will be so disappointed in you.
- -> END
= after_duel
{ battle_result == "won":
    Rookwood: Fair. Watch my wand hand, then.
    ~ learn_spell("random")
- else:
    Rookwood bows, takes ten Galleons from your purse for the trouble, and walks away whistling.
    ~ gain("galleons", -10)
}
-> END

=== gringotts_collector ===
# bg:event
A goblin in a neat black coat steps out from behind a milestone.
{ race == "goblin":
    Collector: You. The Bank has a long memory, clerk.
- else:
    Collector: Gringotts is collecting on debts owed by the dead. You were seen near one of them.
}
* {galleons() >= 25} [Pay him (25 Galleons)]
    ~ gain("galleons", -25)
    He writes something in a little book, and you are no longer in it.
* [Stare him down #check:intimidation:14]
    ~ temp r = check("intimidation", 14)
    { r >= 1:
        He blinks first. He leaves a handful of coins behind, as if they had always been yours.
        ~ gain("galleons", 10)
    - else:
        Collector: Then the Bank will collect another way.
        A guard steps out from behind him. # battle:gringotts_collector:gringotts_collector.caught
        -> DONE
    }
- -> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    The collector straightens his coat. Collector: The Bank will remember this. They leave with nothing.
- else:
    They take what they came for, and a little more.
    ~ gain("galleons", -15)
}
-> END

=== centaur_sentinels ===
# bg:map
Two centaurs block the path through the trees. Their bows are drawn, but not aimed. Yet.
{ race == "centaur":
    Sentinel: You left the herd. The herd has not forgotten.
}
* [Speak of the stars #check:divination:13]
    ~ temp r = check("divination", 13)
    { r >= 1:
        They lower their bows. One gives you an arrowhead carved with a constellation.
        ~ boon("random")
    - else:
        Sentinel: Humans always think they understand the sky.
        An arrow grazes your arm as you leave.
        ~ gain("hp", -5)
    }
* [Turn back and go around]
    It takes all day.
    ~ gain("hp", -2)
- -> END

=== silver_mirror ===
# bg:event
In a ruined chapel stands a tall mirror. In it you see yourself, older and happier, surrounded by people you have not met yet.
* [Look away #check:insight:13]
    ~ temp r = check("insight", 13)
    { r >= 1:
        You make yourself turn around. You feel steadier for it.
        ~ gain("max_hp", 5)
    - else:
        You look for hours. When you finally leave, you are cold and stiff.
        ~ gain("hp", -5)
    }
* [Smash it]
    Seven years of bad luck, maybe. Behind the glass, someone hid a purse.
    ~ gain("galleons", 20)
    ~ gain("hp", -2)
- -> END

=== potion_cauldron ===
# bg:rest
A cauldron is still bubbling in an abandoned camp. The recipe is chalked on a stone beside it, half rubbed out.
* [Finish the brew #check:potions:12]
    ~ temp r = check("potions", 12)
    { r >= 1:
        It turns the clear gold of a good healing draught.
        ~ gain("hp", 10)
        ~ gain("max_hp", 2)
    - else:
        It turns grey and smells like boiled boots. You drink a sip anyway, which is a mistake.
        ~ gain("hp", -4)
    }
* [Leave it]
- -> END

=== travelling_wandmaker ===
# bg:event
A wandmaker's cart has lost a wheel in the mud. The old man inside is happy to trade while you help.
* {galleons() >= 40} [Buy a dragon heartstring wand core (40 Galleons)]
    ~ gain("galleons", -40)
    ~ boon("dragon_heartstring")
* {galleons() >= 40} [Buy a unicorn hair wand core (40 Galleons)]
    ~ gain("galleons", -40)
    ~ boon("unicorn_hair")
* [Fix the wheel and move on]
    He thanks you with a handful of Galleons.
    ~ gain("galleons", 10)
- -> END

=== snatcher_camp ===
# bg:map
Smoke from a camp ahead. Snatchers, by the sound of it, and at least one prisoner.
* [Attack the camp]
    You go in fast, before they can count you. # battle:road_ambush:snatcher_camp.after_raid
    -> DONE
* [Sneak around it #check:stealth:12]
    ~ temp r = check("stealth", 12)
    { r >= 1:
        You pass close enough to hear them argue about money. Nobody looks up.
    - else:
        A snapped twig, a shout, and they are on you. # battle:road_ambush:snatcher_camp.caught
        -> DONE
    }
- -> END
= after_raid
{ battle_result == "won":
    The prisoner is a Muggle-born healer. She patches you up before she runs.
    ~ honour(1)
    ~ gain("hp", 8)
    ~ gain("galleons", 15)
- else:
    You get away, barely.
}
-> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    You break away before more of them come running.
- else:
    They grab your purse before you twist free.
    ~ gain("galleons", -10)
}
-> END

// ───────────────────────────────────────────── Companions ──

=== sirius_snuffles ===
# bg:map
A huge black dog has been trotting behind you for an hour. When you stop, it sits. When you look away, it is suddenly a thin man with long black hair and a wanted poster's face.
Sirius: Don't scream. Sirius Black. Yes, that one. I've been locked in my mother's house for months and I'd rather be useful.
* {not party_full()} [Look him in the eye and decide #check:insight:14]
    ~ temp r = check("insight", 14)
    { r >= 1:
        You believe him, and you say so. He grins like a boy let out of school.
        Sirius: Padfoot's at your service. Mind the fleas.
        ~ recruit("sirius")
    - else:
        You hesitate a second too long. He sees it, and the dog is gone into the bracken before you can call him back.
        ~ gain("hp", -2)
    }
* {not party_full() && galleons() >= 25} [Pay for a safe house on the way (25 Galleons)]
    ~ gain("galleons", -25)
    Sirius: Somewhere that isn't Grimmauld Place? I'd follow you anywhere for that.
    ~ recruit("sirius")
* {party_full()} [Share news, and send him home before he's seen]
    He presses a heavy purse on you. "Kreacher won't miss it."
    ~ gain("galleons", 20)
* [Walk on]
- -> END

=== dobby_carriage ===
# bg:event
In a crooked side street of Knockturn Alley, a house-elf in a tea cosy and odd socks is being cornered by a tall man with white-blond hair.
Lucius: You. The thieving elf who cost me so much. You will learn what happens to creatures who forget their place.
Two masked Death Eaters wait behind him, wands out.
* [Distract Malfoy so the elf can slip away #check:deception:14]
    ~ temp r = check("deception", 14)
    { r >= 1:
        You shout that the Aurors are coming. Malfoy turns for one second, and the elf vanishes with a crack, then reappears at your elbow.
        -> freed
    - else:
        Lucius: A friend of Potter's, I suppose.
        He signals the Death Eaters. # battle:death_eater_patrol:dobby_carriage.after_fight
        -> DONE
    }
* [Attack the Death Eaters]
    You step into the alley with your wand raised. # battle:death_eater_patrol:dobby_carriage.after_fight
    -> DONE
* [Look away]
    The shouting follows you all the way back to Diagon Alley.
    -> END
= after_fight
{ battle_result == "won":
    Malfoy Disapparates, swearing revenge. The elf straightens his tea cosy.
    -> freed
- else:
    The elf Disapparates on his own. You hope he got away.
    -> END
}
= freed
{ party_full():
    Dobby: Dobby is grateful! Dobby has nothing but this, which Dobby took from bad Master Malfoy.
    ~ boon("random")
- else:
    Dobby: Dobby is a free elf, and Dobby was following the Malfoys for Harry Potter! Dobby will help you now, sir!
    ~ recruit("dobby")
}
-> END

=== hagrid_forest ===
# bg:rest
At the edge of the Forbidden Forest a huge man in a moleskin coat is limping about, covered in bruises and calling softly into the trees.
Hagrid: Grawpy? Grawp! Oh, hello. Yeh haven't seen a... very big lad, have yeh? He's my brother. Bit shy. Bit strong.
* [Help him look #check:creatures:14]
    ~ temp r = check("creatures", 14)
    { r >= 1:
        You find Grawp pulling up a pine tree to look underneath it. He lets Hagrid lead him back. Carrying half a tree for him leaves you stronger.
        ~ stat("str", 1)
        { party_full():
            Hagrid gives you a bag of rock cakes. You lose a tooth, but the cakes keep you going.
            ~ gain("max_hp", 3)
        - else:
            Hagrid: Dumbledore wants someone on the north road. Reckon I'll walk with yeh. Got me umbrella.
            ~ recruit("hagrid")
        }
    - else:
        Grawp finds you first and picks you up to see what you are. It hurts. Hagrid thanks you and goes after him alone.
        ~ gain("hp", -4)
    }
* {not party_full() && galleons() >= 30} [Pay for a cartload of food for Grawp (30 Galleons)]
    ~ gain("galleons", -30)
    Hagrid: That'll keep him quiet a week! Right. I'm with yeh.
    ~ recruit("hagrid")
* [Keep walking]
- -> END

// ───────────────────────────────────────────── Canon moments ──

=== weasley_twins ===
# bg:rest
Two tall red-haired twins have set up a stall at the Hogsmeade crossroads, selling sweets that make you sick on purpose.
{ has_companion("sirius"):
    Fred: Is that a dog? George: That's a very large dog. Sirius winks at them.
}
George: Skiving Snackboxes, half price for anyone fighting You-Know-Who. Fred: Or full price. We're not fussy.
* {not party_full()} [Talk them into a real fight #check:persuasion:15]
    ~ temp r = check("persuasion", 15)
    { r >= 1:
        Fred: Umbridge, Death Eaters... George: ...same thing, really. Fred: We're in.
        ~ recruit("twins")
    - else:
        George: Tempting. Fred: But Mum would actually kill us. They give you a Puking Pastille as a consolation prize.
        ~ gain("hp", -2)
    }
* {galleons() >= 35 && not has_spell("whizbang")} [Buy a crate of Wildfire Whiz-bangs and learn to set them off (35 Galleons)]
    ~ gain("galleons", -35)
    Fred shows you the flick. George shows you how to run.
    ~ learn_spell("whizbang")
* [Help them test a new product #check:endurance:12]
    ~ temp r2 = check("endurance", 12)
    { r2 >= 1:
        Your nose bleeds for exactly ten seconds and then stops. The twins take notes and pay you well.
        ~ gain("galleons", 20)
    - else:
        You come out in purple boils for an hour.
        ~ gain("hp", -3)
    }
- -> END

=== order_moody ===
# bg:event
A man with a scarred face and a wooden leg steps out of the shadows. His wand is already pointing at your heart.
Moody: Alastor Moody. Dumbledore says you can be trusted. I say prove it. What did you see on this road that you shouldn't have?
* [Answer him straight #check:insight:14]
    ~ temp r = check("insight", 14)
    { r >= 1:
        You tell him everything, and you notice the second wand he is hiding up his sleeve. He almost smiles.
        Moody: Good. Constant vigilance. Welcome to the Order of the Phoenix.
        ~ set_flag("order_member", true)
        -> passed
    - else:
        You miss the second wand. It hexes you before you finish your sentence.
        Moody: Lesson one. Come back when you've learned it.
        ~ gain("hp", -4)
    }
* [Refuse to answer a man pointing a wand at you]
    Moody: Hm. Not stupid, at least.
    He vanishes with a crack.
- -> END
= passed
* {not party_full()} [Ask him to come with you]
    Moody: Somebody has to keep you alive. Walk in front. No, behind. No... I'll walk where I can see you.
    ~ recruit("moody")
* {not has_spell("vigilance")} [Ask him to train you]
    He hexes you eleven times in an hour until you stop flinching. You are tougher for it.
    ~ gain("hp", -3)
    ~ stat("con", 1)
    ~ learn_spell("vigilance")
- -> END

=== lupin_patronus ===
# bg:rest
A thin man in a shabby coat is sitting by a campfire. There are scars on his face, and the moon is nearly full.
Lupin: Remus Lupin. You're heading north? There are Dementors on the moors. Do you know the Patronus Charm?
* {not has_spell("patronus")} [Ask him to teach you the Patronus #check:charms:13]
    ~ temp r = check("charms", 13)
    { r >= 1:
        You think of the happiest thing you know. Silver light pours out of your wand and takes shape.
        ~ learn_spell("patronus")
    - else:
        Only silver mist, all night. Lupin says it took him years. He gives you chocolate.
        ~ gain("hp", 4)
    }
* {not has_spell("riddikulus")} [Ask about the boggart in his old classroom #check:charms:12]
    ~ temp r2 = check("charms", 12)
    { r2 >= 1:
        He conjures a wardrobe that rattles. You laugh at what comes out, and it bursts into smoke.
        ~ learn_spell("riddikulus")
    - else:
        What comes out of the wardrobe is worse than you thought. You don't laugh.
        ~ gain("hp", -3)
    }
* {not party_full()} [Ask him to travel with you #check:persuasion:15]
    ~ temp r3 = check("persuasion", 15)
    { r3 >= 1:
        Lupin: The full moon is three days off. Until then... yes. I'd like that.
        ~ recruit("lupin")
    - else:
        Lupin: People get hurt around me. Not this month.
    }
* [Thank him and move on]
    He hands you a bar of chocolate anyway.
    ~ gain("hp", 4)
- -> END

=== dumbledore_hogshead ===
# bg:event
The Hog's Head is dark and smells of goats. In the back room an old wizard with a long silver beard and half-moon spectacles is waiting for you.
Dumbledore: Alastor speaks well of you, which is rare. Sit. We have a little time, and Bellatrix Lestrange is closer than you think.
A phoenix on the back of his chair lifts its head and looks at you.
* [Ask for his advice]
    Dumbledore: The curses she favours are cruel, not clever. Take this. It belonged to a friend.
    ~ boon("random")
* [Ask Fawkes for a song]
    The phoenix sings. Every ache you have carried since you left home eases.
    ~ boon("phoenix_song")
    ~ gain("hp", 20)
- -> END

=== dementor_moor ===
# bg:boss
The mist on the moor turns cold. Frost creeps over the heather. Tall hooded shapes glide out of the fog toward you.
You hear, very faintly, the worst moment of your life.
* {has_spell("patronus")} [Expecto Patronum! #check:charms:12]
    ~ temp r = check("charms", 12)
    { r >= 1:
        Silver light bursts from your wand. The Dementors scatter like smoke in a gale.
        ~ gain("max_hp", 4)
    - else:
        The light flickers and fails. The cold closes in. # battle:dementors:dementor_moor.after_fight
        -> DONE
    }
* [Stand and fight]
    You raise your wand and try to hold on to something happy. # battle:dementors:dementor_moor.after_fight
    -> DONE
* [Run for the road #check:athletics:14]
    ~ temp r2 = check("athletics", 14)
    { r2 >= 1:
        You run until the frost stops following you.
    - else:
        You fall, and the hooded shapes close in. # battle:dementors:dementor_moor.caught
        -> DONE
    }
- -> END
= after_fight
{ battle_result == "won":
    The last of them dissolves into mist. Warmth comes back into the world slowly.
    ~ gain("max_hp", 3)
- else:
    You wake on the heather, frozen and empty. Something has been taken from you.
    ~ gain("max_hp", -3)
}
-> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    They drift back into the fog. You are alive, and that will have to do.
- else:
    For a long time you cannot remember why you should get up.
    ~ gain("max_hp", -3)
}
-> END

// ───────────────────────────────────────────── Book moments ──

=== knight_bus ===
# bg:map
BANG. A violently purple triple-decker bus appears out of nowhere, and a spotty conductor leans out of the door.
Stan: Welcome to the Knight Bus, emergency transport for the stranded witch or wizard. Where to?
* {galleons() >= 8} [Ride to the next town and sleep on the way (8 Galleons)]
    ~ gain("galleons", -8)
    The bus leaps hedges and squeezes between lampposts. Somehow you sleep anyway.
    ~ gain("hp", 10)
* [Ask Stan what he's heard #check:insight:12]
    ~ temp r = check("insight", 12)
    { r >= 1:
        Stan talks too much. You learn where the Death Eaters were seen and which road to avoid.
        ~ gain("max_hp", 2)
        ~ gain("galleons", 5)
    - else:
        Stan tells you a long story about a Hippogriff and a pub. None of it is true.
    }
* [Wave him off]
- -> END

=== ollivander_shop ===
# bg:event
Ollivanders: Makers of Fine Wands since 382 BC. The old man with pale silver eyes is still there, though half the shops on the street are boarded up.
Ollivander: I remember every wand I have ever sold. I do not remember selling yours.
* {galleons() >= 35} [Buy a new core for your wand (35 Galleons)]
    ~ gain("galleons", -35)
    ~ boon("random")
    Ollivander: Curious. Very curious.
* [Ask him about wandlore #check:lore:13]
    ~ temp r = check("lore", 13)
    { r >= 1:
        He talks for an hour about how wands choose their owners. You leave with a new spell half-remembered.
        ~ learn_spell("random")
    - else:
        He talks for an hour. You understand none of it.
    }
* [Leave him in peace]
- -> END

=== shrieking_shack ===
# bg:event
The Shrieking Shack leans over Hogsmeade, boarded up and silent. The villagers say it is the most haunted building in Britain.
* [Get in through the tunnel under the Whomping Willow #check:stealth:13]
    ~ temp r = check("stealth", 13)
    { r >= 1:
        Inside, the furniture is torn to pieces by claws. Under a loose floorboard you find a schoolboy's stash, hidden twenty years ago.
        ~ gain("galleons", 25)
        ~ boon("random")
    - else:
        The Willow catches you on the way in and throws you into the mud.
        ~ gain("hp", -6)
    }
* [Leave the ghosts alone]
- -> END

=== leaky_cauldron ===
# bg:rest
The Leaky Cauldron is half empty. Tom the barman polishes the same glass he has been polishing since you were born.
Tom: Room, food, no questions. Times being what they are.
* {galleons() >= 10} [Take a room for the night (10 Galleons)]
    ~ gain("galleons", -10)
    ~ gain("hp", 14)
* [Just a drink at the bar]
    ~ gain("hp", 4)
- -> END

=== grimmauld_kreacher ===
# bg:event
Number Twelve, Grimmauld Place. The house-elf Kreacher is muttering to himself in the hall, clutching something that belonged to his old mistress.
Kreacher: Blood traitors and Mudbloods in my mistress's house. Oh, if she could see.
{ has_companion("sirius"):
    Sirius: Leave it, Kreacher. Kreacher bows so low his nose touches the floor, and hates every second of it.
}
* [Win him over with kindness #check:persuasion:15]
    ~ temp r = check("persuasion", 15)
    { r >= 1:
        For a moment the old elf looks at you with something like surprise. He gives you a trinket from the Black family vaults.
        ~ boon("random")
    - else:
        Kreacher: Kreacher will not be bribed by filth.
        He sets the portrait of his mistress screaming. Your ears ring for an hour.
        ~ gain("hp", -3)
    }
* [Search the drawing room cabinets yourself]
    A snuffbox bites you. A music box makes you sleepy. In the back you find some old Galleons.
    ~ gain("galleons", 15)
    ~ gain("hp", -4)
- -> END

=== honeydukes_trolley ===
# bg:rest
An old witch with a trolley of sweets is waiting where the road crosses the railway, as if a train were due at any minute.
Witch: Anything off the trolley, dear?
* {galleons() >= 5} [Buy Chocolate Frogs (5 Galleons)]
    ~ gain("galleons", -5)
    The card is Albus Dumbledore. Of course it is.
    ~ gain("hp", 8)
* {galleons() >= 12} [Buy Every Flavour Beans and a Pumpkin Pasty (12 Galleons)]
    ~ gain("galleons", -12)
    The first bean tastes of earwax. The second tastes of hope.
    ~ gain("max_hp", 3)
    ~ gain("hp", 3)
* [No thank you]
- -> END

=== room_of_requirement ===
# bg:event
On the seventh floor, across from a tapestry of trolls learning ballet, there is a stretch of blank wall.
* [Walk past it three times, thinking hard of what you need #check:insight:13]
    ~ temp r = check("insight", 13)
    { r >= 1:
        A door appears. Behind it is a room full of books on defensive magic, and cushions to fall on.
        ~ learn_spell("random")
    - else:
        A door appears. Behind it is a broom cupboard.
    }
* [Walk on]
- -> END

=== dumbledores_army ===
# bg:rest
In the back room of the Hog's Head, a handful of students are practising spells under a sign that just says DA.
Neville: We're keeping it up even though Harry's not here. Want to join in?
* [Practise with them #check:dark_arts_defense:13]
    ~ temp r = check("dark_arts_defense", 13)
    { r >= 1:
        You disarm Neville three times in a row. He laughs, and teaches you something back.
        ~ learn_spell("random")
        ~ stat("dex", 1)
    - else:
        Luna Lovegood disarms you, kindly. She gives you a pair of strange spectacles to make up for it.
        ~ boon("random")
    }
* {not has_spell("bat_bogey")} [Duel Ginny Weasley #check:dark_arts_defense:15]
    ~ temp r2 = check("dark_arts_defense", 15)
    { r2 >= 1:
        You last long enough that she shows you how she does it. Bats, everywhere.
        ~ learn_spell("bat_bogey")
    - else:
        The bats find you first.
        ~ gain("hp", -4)
    }
* {not party_full()} [Ask who will come and fight on the road #check:persuasion:14]
    ~ temp r3 = check("persuasion", 14)
    { r3 >= 1:
        Neville stands up before anyone else. Then Ginny does, glaring at him for being first.
        -> volunteers
    - else:
        Neville: We'd love to. But they'll notice if we're gone from school.
    }
- -> END
= volunteers
* [Take Neville]
    ~ recruit("neville")
* [Take Ginny]
    ~ recruit("ginny")
- -> END

=== quibbler_lovegood ===
# bg:map
A girl with radishes for earrings is handing out copies of The Quibbler on the roadside.
Luna: It has the real story this month. Nobody believes it, but that doesn't make it untrue.
* {galleons() >= 2} [Buy a copy (2 Galleons)]
    ~ gain("galleons", -2)
    Between the Crumple-Horned Snorkacks, there is an interview that tells the truth about who has returned.
    ~ gain("max_hp", 2)
* {not party_full()} [Believe her about the Nargles #check:insight:14]
    ~ temp r = check("insight", 14)
    { r >= 1:
        You listen properly, which almost nobody does. Luna decides to come along and look for Heliopaths on the way.
        ~ recruit("luna")
    - else:
        She can tell you're humouring her. She wanders off, humming.
    }
* [Ask her about Nargles]
    She explains for twenty minutes. You feel oddly cheered.
    ~ gain("hp", 5)
- -> END

=== godrics_memorial ===
# bg:rest
Godric's Hollow is snowy and quiet. In the square, the war memorial shimmers and becomes a statue of a young family: a man with glasses, a woman with long hair, and a baby.
* [Stand a while with the Potters]
    You think of everyone this war has already taken. Then you think of everyone it hasn't, yet.
    ~ gain("max_hp", 4)
* [Lay down flowers and move on]
    ~ gain("hp", 6)
- -> END

=== aragog_hollow ===
# bg:map
The trees grow thick with webs, and something with many eyes is clicking in the dark. Aragog's children have spread far beyond the Forest.
* [Burn a path through the nest]
    The clicking stops, then starts again much closer. # battle:acromantula_brood:aragog_hollow.after_fight
    -> DONE
* [Creep around the edge #check:stealth:13]
    ~ temp r = check("stealth", 13)
    { r >= 1:
        You pass close enough to see the cocoons. One of them has a purse tied to it.
        ~ gain("galleons", 15)
    - else:
        A strand snaps. The clicking turns towards you. # battle:acromantula_brood:aragog_hollow.caught
        -> DONE
    }
- -> END
= after_fight
{ battle_result == "won":
    In the middle of the nest is everything the spiders took from travellers.
    ~ gain("galleons", 25)
    ~ boon("random")
- else:
    You get away with your life and not much else.
}
-> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    You cut your way out of the webs and don't look back.
- else:
    You get away, bitten and slower than you went in.
}
-> END

=== inquisitorial_squad ===
# bg:event
Three Slytherins with shiny silver badges block the lane outside Hogsmeade. The pale, pointed one smirks.
Draco: Inquisitorial Squad. We're allowed to search anyone we like. And dock points. And confiscate things.
* [Talk your way past #check:deception:13]
    ~ temp r = check("deception", 13)
    { r >= 1:
        You tell them Umbridge is looking for them. They run.
    - else:
        They turn out your pockets and keep what they like.
        ~ gain("galleons", -15)
    }
* [Stare them down #check:intimidation:12]
    ~ temp r2 = check("intimidation", 12)
    { r2 >= 1:
        Crabbe and Goyle look at Draco. Draco looks at his shoes. They let you pass.
    - else:
        Draco: Get them. # battle:inquisitorial_squad:inquisitorial_squad.caught
        -> DONE
    }
- -> END
= caught
// A failed check that turned into a fight: nothing to gain from it.
{ battle_result == "won":
    Three silver badges lie in the mud. You leave them there.
- else:
    They laugh all the way back to the castle.
    ~ gain("galleons", -10)
}
-> END

=== tonks_auror ===
# bg:event
An old witch knocks over the umbrella stand in the Leaky Cauldron, apologises to it, and winks at you. Her hair flickers bubblegum pink for half a second.
Tonks: Wotcher. Don't say my name. I'm tailing a Death Eater, and he's just walked out the back.
* [See through her disguise first #check:perception:15]
    ~ temp r = check("perception", 15)
    { r >= 1:
        You spot her real face under the wrinkles before she drops the act. She's delighted.
        Tonks: Mad-Eye would like you. Want to come on a proper job?
        -> partner
    - else:
        You don't see it until she shows you. She laughs and pays for your drink.
        ~ gain("hp", 4)
    }
* [Follow the Death Eater with her]
    You go out the back together. He isn't alone. # battle:death_eater_patrol:tonks_auror.after_fight
    -> DONE
* [Finish your drink]
- -> END
= after_fight
{ battle_result == "won":
    Tonks: Not bad! Not bad at all.
    -> partner
- else:
    Tonks drags you out before it gets worse.
    -> END
}
= partner
{ party_full():
    Tonks: Your lot looks full. Here, take this from the evidence locker.
    ~ boon("random")
- else:
    Tonks: I'm coming with you. Don't argue, I outrank you.
    ~ recruit("tonks")
}
-> END

=== kingsley_atrium ===
# bg:event
In the Ministry atrium, under the golden fountain, a tall Auror in purple robes is telling a crowd of reporters that Sirius Black was last seen in Tibet.
He catches your eye and doesn't stop talking.
Kingsley: ...which is why the Department is confident. Excuse me. (Quietly) You. Over here. Walk with me.
* [Tell him what you've seen on the road #check:persuasion:14]
    ~ temp r = check("persuasion", 14)
    { r >= 1:
        He listens without blinking. Kingsley: Then the Ministry is wrong, and I'm going to need to be somewhere else for a while.
        -> trust
    - else:
        Kingsley: Not here. Too many ears. He walks away, and the reporters swarm you instead.
    }
* [Keep your head down]
- -> END
= trust
* {not party_full()} [Ask him to come with you]
    Kingsley: Tell the Minister I'm in Tibet.
    ~ recruit("kingsley")
* {not has_spell("protego_maxima")} [Ask him how he shields a whole room]
    He shows you, slowly, twice. The air in the corridor hums.
    ~ learn_spell("protego_maxima")
- -> END

// ───────────────────────────────────────────── Act two and more characters ──

=== slughorn_party ===
# bg:event
A walrus-moustached wizard in a velvet waistcoat is holding a little supper in a rented room above the Three Broomsticks. He beams at you.
Slughorn: Horace Slughorn! Come in, come in. I collect people who'll go far. Will you go far, I wonder?
* [Brew something for him on the spot #check:potions:14]
    ~ temp r = check("potions", 14)
    { r >= 1:
        Your Draught of Living Death is the right shade of lilac. He presses a tiny golden bottle into your hand.
        Slughorn: Felix Felicis. Use it wisely. Or at least memorably.
        ~ item("felix", 1)
        ~ stat("int", 1)
    - else:
        It goes a muddy grey. He is kind about it, which is worse.
    }
* [Charm the room #check:persuasion:13]
    ~ temp r2 = check("persuasion", 13)
    { r2 >= 1:
        By pudding you have three new friends at the Ministry and a standing invitation.
        ~ stat("cha", 1)
        ~ gain("galleons", 15)
    - else:
        You tell a story that goes on too long. Slughorn starts talking to someone more famous.
    }
* [Eat and leave]
    ~ gain("hp", 6)
- -> END

=== borgin_spy ===
# bg:event
In Knockturn Alley a pale, pointed boy slips into Borgin and Burkes and pulls the blinds. Through a gap you see him point at a tall black cabinet.
* [Creep closer and listen #check:stealth:14]
    ~ temp r = check("stealth", 14)
    { r >= 1:
        "...fix it... tell no one... my father..." Draco Malfoy is planning something at Hogwarts. You slip away with the secret.
        ~ set_flag("knows_cabinet", true)
        ~ stat("dex", 1)
    - else:
        A floorboard creaks. The door bursts open. # battle:borgin_cabinet:borgin_spy.after_fight
        -> DONE
    }
* [Burst in and stop whatever it is]
    You throw the door open. # battle:borgin_cabinet:borgin_spy.after_fight
    -> DONE
* [Leave it]
- -> END
= after_fight
{ battle_result == "won":
    Malfoy runs. He leaves a cursed opal necklace behind, which you hand to the Aurors for a reward.
    ~ gain("galleons", 30)
    On the counter, Borgin has left a black book open: Secrets of the Darkest Art.
    -> tome
- else:
    You come to in the gutter. The shop is shuttered.
}
-> END
= tome
* [Read the page on the Killing Curse]
    Two words, and a green light you can feel behind your eyes. You will never forget them. Neither will anyone who finds out.
    ~ learn_spell("avada_kedavra")
* [Burn it]
    It screams as it burns. The people you would want beside you would have done the same.
    ~ honour(1)
- -> END

=== brockdale_bridge ===
# bg:map
The Brockdale Bridge has snapped in two. Muggle cars hang over the river, and the Ministry says it was "the wind".
* [Hold a car up while the driver climbs out #check:athletics:13]
    ~ temp r = check("athletics", 13)
    { r >= 1:
        Your arms shake, but the car stays where it is until everyone is out.
        ~ stat("str", 1)
        ~ honour(1)
    - else:
        The car slides. You let go just in time. Your shoulder doesn't forgive you.
        ~ gain("hp", -4)
    }
* [Help the Obliviators so nobody remembers the giants #check:charms:13]
    ~ temp r2 = check("charms", 13)
    { r2 >= 1:
        An Obliviator thanks you with a spare potion.
        ~ item("wiggenweld", 1)
    - else:
        A Muggle remembers you very clearly. You leave fast.
    }
* [Keep going]
- -> END

=== weasley_burrow ===
# bg:rest
A crooked house held up by magic stands in a field of gnomes. A round, red-haired witch is already waving you in.
Molly: You look half-starved. Sit. Arthur, get the plates. Bill, Fleur, make room.
Arthur: Do you know anything about how a rubber duck works? No? Pity.
~ gain("hp", 10)
* [Eat seconds, then thirds]
    Molly packs you off with two bottles of something that smells of mint.
    ~ item("wiggenweld", 2)
* {not party_full()} [Ask Bill to come with you #check:persuasion:13]
    ~ temp r = check("persuasion", 13)
    { r >= 1:
        Bill: Gringotts can spare me. Curses are curses, wherever they are.
        ~ recruit("bill")
    - else:
        Bill: Not this week. The wedding plans need me. Fleur rolls her eyes.
    }
* {not party_full()} [Ask Fleur, who looks bored #check:insight:13]
    ~ temp r2 = check("insight", 13)
    { r2 >= 1:
        Fleur: At last, somebody who does not talk to me about soup. I will come.
        ~ recruit("fleur")
    - else:
        Fleur: I am needed 'ere. Apparently.
    }
- -> END

=== wheezes_shop ===
# bg:event
Weasleys' Wizard Wheezes is the only bright shopfront left in Diagon Alley. A giant model of one twin raises his hat at you.
* {galleons() >= 25} [Buy Peruvian Instant Darkness Powder (25 Galleons)]
    ~ gain("galleons", -25)
    ~ item("peruvian_powder", 2)
* {galleons() >= 15} [Buy a Pepperup sampler (15 Galleons)]
    ~ gain("galleons", -15)
    ~ item("pepperup", 2)
* {not party_full() && not has_companion("twins")} [Ask the twins to shut the shop for a week #check:persuasion:14]
    ~ temp r = check("persuasion", 14)
    { r >= 1:
        George: A week. Fred: Two, if there's explosions.
        ~ recruit("twins")
    - else:
        Fred: Sorry. Business is booming, literally.
    }
* [Window-shop]
- -> END

=== aragog_funeral ===
# bg:rest
At dusk, Hagrid is digging a grave the size of a cart behind his hut. Professor Slughorn is there too, eyeing the body of an enormous spider.
Hagrid: Aragog. Me oldest friend. Will yeh say a few words?
* [Say something kind about Aragog]
    Hagrid sobs into your shoulder. It is like being hugged by a bear. You feel wiser for it, somehow.
    ~ stat("wis", 1)
* [Help Slughorn "honour" the venom #check:sleight_of_hand:13]
    ~ temp r = check("sleight_of_hand", 13)
    { r >= 1:
        A vial of Acromantula venom is worth a fortune. Slughorn splits it with you.
        ~ gain("galleons", 40)
    - else:
        Hagrid sees. He doesn't say anything. That is worse.
        ~ gain("max_hp", -2)
    }
- -> END

=== mcgonagall_lesson ===
# bg:event
Professor McGonagall finds you in an empty classroom. She does not look surprised.
McGonagall: If you are going to fight, you will fight properly. Wand up. Again. Again.
* [Keep up with her #check:transfiguration:14]
    ~ temp r = check("transfiguration", 14)
    { r >= 1:
        McGonagall: Hm. Adequate. Which, from me, is high praise.
        ~ stat("int", 1)
        ~ learn_spell("random")
    - else:
        McGonagall: Again tomorrow. And the day after.
        ~ gain("hp", -2)
    }
* [Ask her to look after your wounds instead]
    ~ gain("hp", 8)
- -> END

=== aberforth_goats ===
# bg:rest
The barman of the Hog's Head has a long grey beard, a goat on the bar and no patience.
Aberforth: You're one of my brother's. Course you are. Sit down before you fall down.
* [Take the room upstairs]
    It smells of goat. You sleep better than you have in weeks.
    ~ gain("hp", 12)
* [Ask what he knows about the road ahead #check:insight:13]
    ~ temp r = check("insight", 13)
    { r >= 1:
        Aberforth: Dittany. Take it. You'll need it more than the goats do.
        ~ item("dittany", 2)
    - else:
        Aberforth: I know my brother never tells anyone the whole story. Get out.
    }
- -> END

=== mundungus_stall ===
# bg:map
A short, smelly wizard is selling cauldrons out of a suitcase. Several of them have the Black family crest on them.
Mundungus: All above board, all above board. Cheap, mind.
* {galleons() >= 15} [Buy a "mystery bag" (15 Galleons) #check:perception:12]
    ~ gain("galleons", -15)
    ~ temp r = check("perception", 12)
    { r >= 1:
        You pick the one bag that isn't empty.
        ~ item("bezoar", 1)
        ~ item("wiggenweld", 1)
    - else:
        The bag is full of Dungbombs. One goes off.
        ~ gain("hp", -3)
    }
* [Threaten to tell Sirius #check:intimidation:13]
    ~ temp r2 = check("intimidation", 13)
    { r2 >= 1:
        He goes pale and gives you a handful of Galleons to forget you saw him.
        ~ gain("galleons", 20)
    - else:
        He Disapparates mid-sentence.
    }
* [Walk on]
- -> END

=== firenze_glade ===
# bg:rest
A palomino centaur stands alone in a glade, bruised where his own herd kicked him for teaching humans.
Firenze: Mars is bright tonight. That means war, and soon.
* [Read the sky with him #check:divination:13]
    ~ temp r = check("divination", 13)
    { r >= 1:
        You see it too: a thread of red through the stars. Firenze nods, as if you passed a test.
        ~ stat("wis", 1)
        -> offer
    - else:
        You see stars. Just stars. Firenze is too polite to say so.
    }
* [Tend his wounds #check:herbology:12]
    ~ temp r2 = check("herbology", 12)
    { r2 >= 1:
        The poultice draws the bruising out. Firenze bows his head.
        -> offer
    - else:
        You make it worse. He limps away into the trees.
    }
* [Leave him in peace]
- -> END
= offer
{ party_full():
    Firenze: Your path is crowded. Take this, then. It fell from the sky.
    ~ boon("random")
- else:
    Firenze: The herd has cast me out. I will walk your road a while.
    ~ recruit("firenze")
}
-> END

=== lockhart_mungos ===
# bg:event
In the long-term ward at St Mungo's, a handsome wizard with perfect hair is signing photographs of himself for nobody.
Lockhart: Gilderoy Lockhart! You'll want an autograph. And a lesson, I expect. Bones, wounds, that sort of thing. Easy!
* [Let him teach you his bone-mending charm #check:charms:12]
    ~ temp r = check("charms", 12)
    { r >= 1:
        It mostly works. Mostly. You learn it anyway.
        ~ learn_spell("brackium_emendo")
    - else:
        He tries it on your arm first. The bones vanish. A Healer grows them back overnight.
        ~ gain("hp", -5)
    }
* [Ask him about Obliviate #check:lore:14]
    ~ temp r2 = check("lore", 14)
    { r2 >= 1:
        You work out exactly what went wrong for him. You won't make the same mistake.
        ~ learn_spell("obliviate")
    - else:
        He tells you, three times. He forgets each time. So, briefly, do you.
        ~ stat("int", -1)
    }
* [Take an autograph and go]
- -> END
