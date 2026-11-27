EXTERNAL check(skill, dc)
EXTERNAL set_flag(name, value)
EXTERNAL gain(resource, amount)
VAR race = ""
VAR player_name = ""
VAR battle_result = ""

-> start

=== start ===
# bg:hall
You stand in the hall, {player_name}.
{race == "goblin": A goblin, they mutter.}
Warden: Who goes there?
* [Sneak past #check:stealth:12]
    ~ temp r = check("stealth", 12)
    { r >= 1:
        You slip by.
        ~ set_flag("sneaked", true)
    - else:
        You trip over a bucket.
    }
* [Bribe the warden]
    ~ gain("galleons", -5)
    Warden: That'll do.
- The road ahead is dark. # battle:test_ambush:start.after_battle
-> DONE
= after_battle
{ battle_result == "won":
    You won.
    ~ set_flag("won_fight", true)
- else:
    You lost.
}
-> END

=== function check(skill, dc) ===
~ return 1
=== function set_flag(name, value) ===
~ return
=== function gain(resource, amount) ===
~ return
