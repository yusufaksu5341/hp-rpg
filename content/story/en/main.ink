// Wand and Fate: chapter one, the origins.
// Contract with the game (see docs/superpowers/plans/2026-11-27-m1-vertical-slice.md):
//   check(skill, dc) -> 2 crit success, 1 success, 0 failure, -1 crit failure
//   # battle:<id> pauses for a battle; result lands in battle_result
//   choice tag #check:<skill>:<dc> shows the odds on that choice
//   # bg:<id> changes the backdrop; "Name: text" lines get a speaker label

EXTERNAL check(skill, dc)
EXTERNAL set_flag(name, value)
EXTERNAL gain(resource, amount)
EXTERNAL faction(id, delta)

VAR race = ""
VAR player_name = ""
VAR battle_result = ""
VAR saw_the_mark = false
VAR has_ledger_page = false

-> END

// ─────────────────────────────────────────────── Human ──
=== origin_human ===
# bg:night
Autumn, 1977. Rain has followed you all the way north to Kettlewick.
The inn smells of wet wool. When the door opens behind you, nobody turns around.
A boy of about nine is sitting by the fire, nowhere near his parents.
Boy: They took Mister Ashby. Last night. Men in masks.
-> human_inn

= human_inn
* [Look at the doorframe where he points #check:perception:12]
    ~ temp r = check("perception", 12)
    { r >= 1:
        Someone has burned a small mark into the wood, a skull with something coiling out of its mouth. It is still warm.
        ~ saw_the_mark = true
        ~ set_flag("saw_the_mark", true)
    - else:
        Scorched wood and rain. If anything was left, it is gone now.
    }
* [Ask the boy what he saw]
    Boy: Green light. Then nobody was talking anymore.
    He goes back to staring at the fire.
- -> human_inspector

= human_inspector
A tall man in a Ministry coat shakes the rain off his hat and sits down across from you without asking.
Hale: Inspector Hale. You're a long way from home, {player_name}. Most people leaving the castle go south, to London.
Hale: I need someone who can read a road and keep their wand hand steady. Can you?
* [Tell him what you know about curses #check:dark_arts_defense:13]
    ~ temp r = check("dark_arts_defense", 13)
    { r >= 1:
        You name the curse that leaves no mark on a body. Hale's eyebrows go up, just slightly.
        Hale: Good. You've read the right books.
        ~ faction("ministry", 5)
    - else:
        You start to explain and lose the thread halfway through. Hale waits for you to finish.
        Hale: Well. Keen counts for something.
    }
* [Win him over #check:persuasion:13]
    ~ temp r2 = check("persuasion", 13)
    { r2 >= 1:
        You talk about the boy by the fire and the man who was taken. Hale doesn't smile, but he nods.
        ~ faction("ministry", 5)
    - else:
        Hale hears you out with the face of a man who has heard a hundred speeches.
    }
- { saw_the_mark:
    You tell him about the mark on the doorframe. He goes very still.
    Hale: Then they're closer than I thought.
  }
-> human_cart

= human_cart
# bg:road
At dawn the supply cart for the northern road sits in the yard with a split axle. The driver is swearing at it.
* [Mend the axle with a charm #check:charms:13]
    ~ temp r = check("charms", 13)
    { r >= 1:
        The wood knits along the grain and the iron band slides back into place. The driver stares at you, then hands over a sack of bread and dried meat.
        ~ gain("supplies", 6)
    - else:
        The axle flexes, groans, and holds, just about. It will get you there slowly.
        ~ gain("morale", -1)
    }
* [Pay a farmer for his axle instead]
    ~ gain("galleons", -4)
    It costs you four Galleons and a long silence, but the cart is ready to go.
- Hale: There's a guide waiting at the crossroads. Reed. Don't let her charm you, and don't let her out of your sight.
-> the_road

// ─────────────────────────────────────────────── Goblin ──
=== origin_goblin ===
# bg:vault
Three hundred feet under London the lamps never go out, and the ledgers never close.
You have spent eleven years copying other people's fortunes into books that will outlive them.
Tonight a column of figures in the Lestrange account will not add up.
-> goblin_ledger

= goblin_ledger
* [Go through the entries line by line #check:perception:12]
    ~ temp r = check("perception", 12)
    { r >= 1:
        There it is: a withdrawal written in the right ink and the wrong hand. Somebody forged a goblin signature, and forged it well.
        ~ set_flag("found_forgery", true)
    - else:
        The numbers swim. It is late. You find nothing but a headache.
    }
* [Close the book and pretend you saw nothing]
    You close it. Your stomach doesn't believe you.
    ~ gain("morale", -1)
- -> goblin_supervisor

= goblin_supervisor
Grinlock, your section master, is standing behind you. You did not hear him come in.
Grinlock: You are slow tonight, {player_name}. Slow clerks get curious, and curious clerks go missing.
He holds out a long grey hand for the ledger.
* [Stare him down and keep the book #check:intimidation:13]
    ~ temp r = check("intimidation", 13)
    { r >= 1:
        You do not move. After a long moment, he does.
        Grinlock: Keep it, then. Let it be your problem.
        ~ has_ledger_page = true
    - else:
        Your voice cracks. He takes the book, smiling with every one of his teeth.
        ~ faction("goblins", -5)
    }
* [Hand it over, and palm the page as you do #check:sleight_of_hand:14]
    ~ temp r2 = check("sleight_of_hand", 14)
    { r2 >= 1:
        The page slides into your sleeve as the book changes hands. Grinlock doesn't notice. Probably.
        ~ has_ledger_page = true
    - else:
        The page tears. Grinlock looks at the ragged edge, then at you.
        ~ faction("goblins", -5)
    }
- -> goblin_escape

= goblin_escape
By the next shift the word has spread: you are dismissed, and the Bank does not dismiss anyone alive for long.
The cart tracks are the fastest way out. The guard on the gate is new and nervous.
* [Pick the gate lock while he looks away #check:sleight_of_hand:14]
    ~ temp r = check("sleight_of_hand", 14)
    { r >= 1:
        The lock gives with a click you feel more than hear. You are through before he turns around.
    - else:
        The lock jams. You run anyway, and his shout follows you up the tunnel.
        ~ faction("goblins", -5)
    }
* [Bribe him with your last wages]
    ~ gain("galleons", -6)
    He counts the coins twice, then finds something interesting on the far wall.
- # bg:road
You come out into wizard London in the rain, with nothing but what you carried.
{ has_ledger_page: The forged page crackles inside your coat with every step. }
A note slipped under your door the week before said a guide named Reed takes travellers north, and asks no questions.
-> the_road

// ─────────────────────────────────────────────── Both ──
=== the_road ===
# bg:road
Tamsin Reed is younger than you expected. Her coat has been patched more times than it has been washed.
{ race == "goblin":
    Tamsin: A goblin, out of the Bank, heading north? Either you're very brave or very stupid.
    Tamsin: Doesn't matter to me. Your gold weighs the same as anyone's.
- else:
    Tamsin: Hale sent you? Then you're either useful or bait. Let's find out which.
}
The road climbs into the hills. By noon the farms are gone and the trees close in.
Tamsin raises a hand. Ahead, a cart lies on its side across the road. Nobody is with it.
Tamsin: That's not an accident. Wands out. # battle:road_ambush
{ battle_result == "won":
    The last of them goes down in the mud. Tamsin wipes her face and laughs once, shakily.
    Tamsin: Snatchers. Paid by the head. Someone put a price on this road.
    ~ gain("renown", 2)
    ~ gain("morale", 1)
- else:
    You wake up in the ditch with a split lip and lighter pockets. Tamsin is sitting on the overturned cart, bleeding.
    Tamsin: They took the coin and left us breathing. That's either mercy or a message.
    ~ gain("galleons", -5)
    ~ gain("morale", -2)
}
Smoke rises over the next ridge, where the map says a village should be.
-> END

=== function check(skill, dc) ===
~ return 1
=== function set_flag(name, value) ===
~ return
=== function gain(resource, amount) ===
~ return
=== function faction(id, delta) ===
~ return
