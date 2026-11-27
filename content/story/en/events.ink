// Wand and Fate: run events (English). Each event is one knot and ends with -> END.
// The pool and where each event may appear live in content/events.json.
// Contract:
//   check(skill, dc)        -> 2 crit success, 1 success, 0 failure, -1 crit failure
//   gain("galleons"|"hp"|"max_hp", n)
//   learn_spell(id | "random") -> true if learned
//   boon(id | "random")       -> true if gained
//   has_spell(id), galleons(), recruit(companion id) -> true if joined, party_full()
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
        He does. Walking hurts for a while.
        ~ gain("hp", -3)
    }
* [Walk on]
- -> END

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
* [Study the spellbooks #check:lore:12]
    ~ temp r = check("lore", 12)
    { r >= 1:
        One of the books was written for exactly someone like you.
        ~ learn_spell("random")
    - else:
        The book bites. Some of them do.
        ~ gain("hp", -4)
    }
* [Take the ones worth selling]
    ~ gain("galleons", 18)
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
        His hex leaves you shaking.
        ~ gain("hp", -7)
    }
- -> END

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
        A snapped twig, a shout, and you are running.
        ~ gain("hp", -5)
    }
- -> END
= after_raid
{ battle_result == "won":
    The prisoner is a Muggle-born healer. She patches you up before she runs.
    ~ gain("hp", 8)
    ~ gain("galleons", 15)
- else:
    You get away, barely.
}
-> END

// ───────────────────────────────────────────── Companions ──

=== sirius_snuffles ===
# bg:map
A huge black dog has been trotting behind you for an hour. When you stop, it sits. When you look away, it is suddenly a thin man with long black hair and a wanted poster's face.
Sirius: Don't scream. Sirius Black. Yes, that one. I've been locked in my mother's house for months and I'd rather be useful.
* {not party_full()} [Keep his secret and let him come #check:insight:12]
    ~ temp r = check("insight", 12)
    { r >= 1:
        You look him in the eye and believe him. He grins like a boy let out of school.
    - else:
        You aren't sure. He comes anyway, and spends the first mile proving he's on your side.
        ~ gain("hp", -2)
    }
    ~ recruit("sirius")
* {not party_full() && galleons() >= 10} [Buy him a meal first (10 Galleons)]
    ~ gain("galleons", -10)
    Sirius: First hot food in weeks. Right, then. Where are we going?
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
* {not party_full()} [Help him look #check:creatures:12]
    ~ temp r = check("creatures", 12)
    { r >= 1:
        You find Grawp pulling up a pine tree to look underneath it. He lets Hagrid lead him back.
    - else:
        Grawp finds you first and picks you up to see what you are. It hurts. Hagrid is overjoyed anyway.
        ~ gain("hp", -3)
    }
    Hagrid: Dumbledore wants someone on the north road. Reckon I'll walk with yeh.
    ~ recruit("hagrid")
* {not party_full()} [Share your food and ask him to come along]
    Hagrid: Rock cakes, eh? Bless yeh. Go on then, I'll walk with yeh a while.
    ~ gain("hp", -3)
    ~ recruit("hagrid")
* {party_full()} [Help him and go on]
    He gives you a bag of rock cakes. You lose a tooth, but the cakes keep you going.
    ~ gain("max_hp", 3)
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
* [Help them test a new product #check:endurance:12]
    ~ temp r = check("endurance", 12)
    { r >= 1:
        Your nose bleeds for exactly ten seconds and then stops. The twins take notes and pay you well.
        ~ gain("galleons", 20)
    - else:
        You come out in purple boils for an hour. They apologise and give you a Puking Pastille for the road.
        ~ gain("hp", -3)
    }
* {galleons() >= 15} [Buy a box of Shield Hats (15 Galleons)]
    ~ gain("galleons", -15)
    ~ boon("dragonhide_coat")
* [Just say hello]
    Fred: Tell Mum we're eating properly.
    ~ gain("hp", 4)
- -> END

=== order_moody ===
# bg:event
A man with a scarred face and a wooden leg steps out of the shadows. His wand is already pointing at your heart.
Moody: Alastor Moody. Dumbledore says you can be trusted. I say prove it. What did you see on this road that you shouldn't have?
* [Answer him straight #check:insight:13]
    ~ temp r = check("insight", 13)
    { r >= 1:
        You tell him everything, and you notice the second wand he is hiding up his sleeve. He almost smiles.
        Moody: Good. Constant vigilance. Welcome to the Order of the Phoenix.
        ~ boon("constant_vigilance")
    - else:
        You miss the second wand. It hexes you before you finish your sentence.
        Moody: Lesson one. You're in anyway. We're short of people.
        ~ gain("hp", -4)
    }
    ~ set_flag("order_member", true)
* [Refuse to answer a man pointing a wand at you]
    Moody: Hm. Not stupid, at least.
    He vanishes with a crack.
- -> END

=== lupin_patronus ===
# bg:rest
A thin young man in a shabby coat is sitting by a campfire. There are scars on his face, and the moon is nearly full.
Lupin: Remus Lupin. You're heading north? There are Dementors on the moors. Do you know the Patronus Charm?
{ has_spell("patronus"):
    Lupin: Ah, you do. Then let me at least share my chocolate.
    ~ gain("hp", 8)
    -> END
}
* [Ask him to teach you #check:charms:13]
    ~ temp r = check("charms", 13)
    { r >= 1:
        You think of the happiest thing you know. Silver light pours out of your wand and takes shape.
    - else:
        Only silver mist, at first. It takes all night. Lupin is very patient.
        ~ gain("hp", -3)
    }
    ~ learn_spell("patronus")
    Lupin: Remember: a happy memory, a real one.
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
        You fall. For a long time you cannot remember why you should get up.
        ~ gain("hp", -8)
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

