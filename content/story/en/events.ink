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
Autumn, 1977. Masked men are taking people from the northern villages, and the Ministry has run out of Aurors to send.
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
A young wizard in Slytherin green is blocking the road, twirling his wand. Wizard duels are illegal now, which seems to be the point.
Rosier: Evan Rosier. You'll have heard of me. One bout. Win, and I'll teach you something.
* [Accept the duel]
    You both bow. Neither of you means it. # battle:duelist:travelling_duelist.after_duel
    -> DONE
* [Refuse]
    Rosier: Pity. The Dark Lord will be so disappointed in you.
- -> END
= after_duel
{ battle_result == "won":
    Rosier: Fair. Watch my wand hand, then.
    ~ learn_spell("random")
- else:
    Rosier bows, takes ten Galleons from your purse for the trouble, and walks away whistling.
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

=== sirius_motorbike ===
# bg:map
A roar overhead. A huge black motorbike drops out of the clouds, coughs, and ploughs into a hedge.
A young man with long black hair climbs out of the hawthorn, laughing.
Sirius: Sirius Black. Don't tell McGonagall. Know anything about Reparo?
* {not party_full()} [Fix the bike for him #check:charms:12]
    ~ temp r = check("charms", 12)
    { r >= 1:
        The engine purrs back to life. Sirius whoops.
        Sirius: Brilliant. You're coming north with me, then. Someone has to keep me out of trouble.
    - else:
        The headlamp falls off. Sirius laughs so hard he has to sit down.
        Sirius: Fine, we walk. You're interesting, at least.
        ~ gain("hp", -2)
    }
    ~ recruit("sirius")
* {not party_full() && galleons() >= 10} [Buy him a butterbeer while he fixes it himself (10 Galleons)]
    ~ gain("galleons", -10)
    Sirius: A person of taste. James would like you. Mind if I tag along?
    ~ recruit("sirius")
* {party_full()} [Help him and wave him off]
    He throws you a pouch from the saddlebag before he roars away.
    ~ gain("galleons", 20)
* [Leave him in the hedge]
- -> END

=== dobby_carriage ===
# bg:event
A black carriage with a silver M on the door has stopped on the road. A tall man with white-blond hair is beating a house-elf with a cane.
Lucius: Clumsy creature. You will iron your hands for this.
Two masked guards sit on the box, wands out, bored.
* [Trick Malfoy into dropping a sock #check:deception:14]
    ~ temp r = check("deception", 14)
    { r >= 1:
        You stumble into him, apologise, and press an old sock into the folds of his cloak. He flings it off in disgust, and the elf catches it.
        -> freed
    - else:
        Lucius: Do you take me for a fool?
        He signals the guards. # battle:death_eater_patrol:dobby_carriage.after_fight
        -> DONE
    }
* [Attack the guards]
    You step into the road with your wand raised. # battle:death_eater_patrol:dobby_carriage.after_fight
    -> DONE
* [Look away]
    The cane rises and falls behind you for a long time.
    -> END
= after_fight
{ battle_result == "won":
    Malfoy drives off without his elf, shouting threats. The elf picks up a fallen glove and holds it like treasure.
    -> freed
- else:
    The carriage rolls on. The elf looks back at you through the window.
    -> END
}
= freed
{ party_full():
    Dobby: Dobby is free! Dobby has nothing to give but this, which Dobby found in Master's coat.
    ~ boon("random")
- else:
    Dobby: Dobby is free! Dobby will go with the kind witch or wizard, wherever they go!
    ~ recruit("dobby")
}
-> END

=== hagrid_forest ===
# bg:rest
At the edge of a dark wood a huge man in a moleskin coat is crashing about in the undergrowth, calling softly.
Hagrid: Here, girl. C'mon. Oh, hello. You haven't seen a thestral, have yeh? Black, skinny, wings? Only she got spooked.
* {not party_full()} [Help him look #check:creatures:12]
    ~ temp r = check("creatures", 12)
    { r >= 1:
        You find her in a clearing, eating something you don't look at too closely. Hagrid is overjoyed.
    - else:
        You find her by walking into her. It hurts. Hagrid is overjoyed anyway.
        ~ gain("hp", -3)
    }
    Hagrid: Dumbledore asked me to keep an eye on the road north. Reckon I'll keep an eye on you while I'm at it.
    ~ recruit("hagrid")
* {not party_full()} [Share your food and ask him to come along]
    Hagrid: Rock cakes, eh? Bless yeh. Go on then, I'll walk with yeh a while.
    ~ gain("hp", -3)
    ~ recruit("hagrid")
* {party_full()} [Help him and go on]
    He gives you a dragon egg he "found in a pub". You give it back. He gives you some of his rock cakes instead.
    ~ gain("max_hp", 3)
* [Keep walking]
- -> END

// ───────────────────────────────────────────── Canon moments ──

=== marauders_broomsticks ===
# bg:rest
The Three Broomsticks is warm and loud. In the corner booth, four boys in Gryffindor scarves are whispering over a battered piece of parchment.
{ has_companion("sirius"):
    Sirius waves you over and slides into the booth next to his friends. James Potter grins at you over his glasses.
- else:
    One of them, a boy with messy black hair and round glasses, catches your eye and winks.
}
James: We need a lookout. Rosmerta mustn't see what goes in Filch's pint.
* [Help with the prank #check:sleight_of_hand:12]
    ~ temp r = check("sleight_of_hand", 12)
    { r >= 1:
        Filch's ears turn bright purple and start to sing. The whole pub cheers. James slips you a bag of winnings.
        ~ gain("galleons", 20)
    - else:
        You knock the pint into Filch's lap. You spend the evening hiding in a cellar.
        ~ gain("hp", -3)
    }
* [Just have a butterbeer (3 Galleons)]
    ~ gain("galleons", -3)
    It is warm, sweet, and exactly what you needed.
    ~ gain("hp", 6)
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

