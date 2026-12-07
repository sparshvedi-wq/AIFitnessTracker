// Every line the ending can say, one person per block. lib/ending.js picks from it.
// Plain text so the wording is easy to read and change.

/**
 * What someone keeps avoiding. `= gender age goal`, then one line each:
 * answer | the moment | what they do | what other people do | it gets worse | and worse | kind
 * | same moment, later | how it goes this time | the turn | the choice
 * kind: o seen by people · q seen, but they’re not there · f being with people · p about me, people around · s about me, alone · n neither
 * A line starting with * is also used for people who don’t say their gender.
 */
export const MOMENTS = `
= w 18 muscle
* Sleeveless tops | You love the top. Then you see your arms in the mirror. | So you change into a sweater. | “Aren’t you hot in that?” | You stop wearing cute tops. | You stop going out. | p | Same mirror. Same top. | You turn to the side. Your arms look so good, you take a photo. | This time, you wear it out. | Sweater or the top?
The weights at the gym | You walk up to the weights. It’s all guys, and they all look up. | You go back to the treadmill. | They watch you walk away. | You stop going near the weights. | You stop going to the gym. | o | Same gym. Same guys. | You walk straight past the treadmills. The guys stop in the middle of a set. | This time, you grab the bar. | Treadmill or weights?
Being in photos | Your friends post the group photo. You zoom in on yourself first. | You ask them to delete it. | “Why? What’s wrong with it?” | You stop being in photos. | You stop going out with them. | q | Same friends. Same night. | You zoom in on yourself first. You look incredible. | This time, you post it first. | Delete it or post it?
= w 18 strength
Asking for help | It’s moving day. You can’t lift your own boxes. | You wait for a guy to do it. | He does it in ten seconds. | You stop trying to lift things. | You stop doing things alone. | s | Same boxes. Same stairs. | He reaches for your box. You tell him you’ve got it. | This time, you carry them. | Wait or carry it?
* The free weights | You pick up a weight. It’s too heavy, and someone’s watching. | You pretend to check your phone. | They saw the whole thing. | You stop touching the weights. | You stop going to the gym. | o | Same gym. Same weight. | Someone’s watching again. You take one breath and lift. | This time, it goes up. | Phone or weights?
* Trying new things | Your friends go climbing. You’re stuck two feet off the ground. | You say your shoes hurt. | They keep climbing without you. | You stop trying new things. | You stop saying yes. | f | Same wall. Same friends. | Your hands don’t slip. Your friends are screaming your name. | This time, you reach the top. | Excuses or the top?
= w 18 weight
Crop tops | The crop top’s been in your closet since spring. The tag’s still on. | You reach for the baggy tee. | “You never wear that top.” | You stop buying cute tops. | You stop going out. | p | Same closet. Same top. | You pull it on and turn to the side. You can’t stop looking. | This time, you wear it out. | Baggy tee or crop top?
Wearing a bikini | On vacation, your friends run into the water in their bikinis. | You keep your cover-up on. | “Aren’t you coming in?” | You stop wearing bikinis. | You stop going to the beach. | p | Same beach. Same bikini. | You untie your cover-up and let it fall. The whole beach turns around. | This time, you run in first. | Cover-up or bikini?
* Being in photos | Everyone squeezes in for a photo. You pick your spot carefully. | You hide behind your friend. | “Move up, we can’t see you!” | You stop being in photos. | You stop going to parties. | o | Same friends. Same photo. | They pull you into the middle. You throw your head back and laugh. | This time, you’re up front. | Behind them or up front?
* Going out | You’ve tried on five outfits. Your bed is covered in clothes. | You text them you’re sick. | They post the photos without you. | You stop going out. | You stop texting back. | q | Same closet. Same night out. | You try on one outfit. You can’t believe that’s you. | This time, you just go. | Stay in or go out?
= w 18 fit
* Running with friends | Your friends go for a run. After five minutes, you can’t talk. | You tell them to go ahead. | They don’t look back. | You stop running with them. | You stop meeting up. | f | Same friends. Same run. | You’re telling a story, and they’re begging you to slow down. | This time, you set the pace. | Left behind or out front?
* Workout classes | The class is halfway done. You’re the only one who stopped. | You pretend to fix your shoe. | The teacher asks if you’re okay. | You stop going to class. | You stop trying. | o | Same class. Same song. | The music gets louder. You’re dripping with sweat, and you’re smiling. | This time, you finish it. | Sit down or finish?
* Taking the stairs | Your date takes the stairs. You’re out of breath by the second floor. | You act like you got a text. | “Are you okay?” | You stop taking the stairs. | You stop going on dates. | o | Same stairs. Same date. | Second floor. Third floor. Your date’s out of breath, and you’re not. | This time, you keep talking. | Out of breath or talking?
= m 18 muscle
Short sleeves | Everyone’s in a t-shirt. Yours just hangs off your arms. | So you put your hoodie back on. | “Aren’t you hot in that?” | You stop wearing t-shirts. | You stop going out. | p | Same people. Same t-shirt. | The sleeves are tight around your arms. Someone grabs one and says “whoa.” | This time, you fill it out. | Hoodie or t-shirt?
Taking my shirt off | Your friends pull their shirts off and jump in the pool. | You say you’re not in the mood. | “Come on, what’s wrong?” | You stop getting in the pool. | You stop showing up. | o | Same pool. Same friends. | You pull your shirt off. Everyone stops talking. | This time, you jump in first. | Sit out or jump in?
* Being in photos | Someone wants a group photo. Everyone squeezes in. | You offer to take it. | “No, get in here!” | You stop being in photos. | You stop showing up. | o | Same friends. Same photo. | Someone hands you the phone. You hand it right back. | This time, you’re in it. | Take it or be in it?
= m 18 strength
Short sleeves | Everyone’s in a t-shirt. Yours just hangs off your arms. | So you put your hoodie back on. | “Aren’t you hot in that?” | You stop wearing t-shirts. | You stop going out. | p | Same people. Same t-shirt. | The sleeves are tight around your arms. Someone grabs one and says “whoa.” | This time, you fill it out. | Hoodie or t-shirt?
Lifting with friends | You’re up next on the bench. Your friends start taking weight off. | You say your shoulder hurts. | They put the weight back on. | You stop lifting with them. | You stop going to the gym. | o | Same bench. Same friends. | The bar drops to your chest. You drive it up like it’s nothing. | This time, they add weight. | Excuses or the bar?
* Helping people move | Your friend is moving. You drop your end of the couch. | You blame the couch. | They call someone else. | You stop offering to help. | You stop lifting anything. | o | Same couch. Same stairs. | You take the bottom end. Your friend’s the one asking for a break. | This time, it feels light. | Drop it or carry it?
= m 18 weight
Taking my shirt off | It’s 95 degrees, and everyone’s in the pool. | You swim with your shirt on. | Everyone knows why. | You stop taking your shirt off. | You stop going swimming. | o | Same pool. Same heat. | You grab the back of your shirt. Every head turns. | This time, it comes off. | Shirt on or shirt off?
* Dating | You match with someone you like. Your photos are three years old. | You never text back. | They meet someone else. | You stop texting back. | You stop dating. | q | Same app. Same person. | You post one new photo. Your phone won’t stop buzzing. | This time, you ask them out. | Ghost them or meet them?
Buying clothes | The shirt looked great online. In the mirror, you keep pulling at it. | Back to the black hoodie. | “You always wear that.” | You stop buying new clothes. | You stop going out. | p | Same mirror. Same shirt. | You turn to the side. You look twice, because it looks that good. | This time, you keep it on. | Black hoodie or new shirt?
= m 18 fit
Pickup games | Ten minutes into the game, your hands are on your knees. | You sub yourself out. | They start winning. | You stop playing. | You stop showing up. | o | Same court. Same guys. | Last play. They’re all bent over, and you’re still running. | This time, you stay on. | Bench or court?
* Hiking | Your friends are at the top already, taking photos without you. | You say you like it down here. | They post the photos without you. | You stop going hiking. | You stop saying yes. | f | Same trail. Same friends. | Your legs feel strong. You can hear your friends yelling your name. | This time, you’re up there. | Down here or up there?
* Nights out | Everyone’s still dancing. You’ve been sitting for an hour. | You call your ride home. | “Leaving already?” | You stop staying out. | You stop going out. | f | Same song. Same friends. | The bass hits. The whole floor’s waving you back in. | This time, you stay for it. | Ride home or one more?
= a 18 muscle
The gym | You walk in. Everyone looks like they’ve done this for years. | You leave after ten minutes. | “Done already?” | You stop going to the gym. | You stop trying. | o | Same gym. Same people. | You drop your bag and load the bar. Someone asks you for advice. | This time, you fit right in. | Walk out or work out?
= w 30 muscle
Sleeveless dresses | The dress is perfect for the wedding. It has no sleeves. | You bring a cardigan. Again. | “Aren’t you hot in that?” | You stop wearing dresses. | You stop dressing up. | p | Same wedding. Same dress. | One last look in the mirror. Your shoulders look amazing. | This time, no cardigan. | Cardigan or just the dress?
Being in photos | Your friend tags you in a photo. You see your arms before your smile. | You untag yourself. | “Why did you untag yourself?” | You stop being in photos. | You stop going out with them. | q | Same friend. Same photo. | You look at your arms again. They look amazing, and everyone’s saying so. | This time, you share it. | Untag it or share it?
* The gym | You finally go. Everyone seems to know what they’re doing. | You leave after ten minutes. | “Done already?” | You stop going to the gym. | You stop trying. | o | Same gym. Same people. | You put your headphones in and walk straight to the bar. | This time, you know too. | Walk out or work out?
= w 30 strength
* Lifting heavy things | Your suitcase has to go up top. The whole plane is waiting. | You ask a stranger to do it. | The whole plane watches. | You stop lifting your own bag. | You stop traveling alone. | o | Same plane. Same bag. | Everyone’s watching. One breath, one push. | This time, it’s up in one go. | Ask a stranger or lift it?
Carrying my kids | Your kid falls asleep in the car. The front door looks miles away. | You wake them up to walk. | “Why can’t you carry me?” | You stop carrying them. | You stop picking them up. | f | Same car. Same sleepy kid. | You lift them out of the car. Their head drops onto your shoulder. | This time, they stay asleep. | Wake them or carry them?
* Moving furniture | You want the couch by the window. You’ve wanted it there for months. | You leave it where it is. | “You still haven’t moved it?” | You stop moving things. | You stop doing it yourself. | s | Same room. Same couch. | You can already see it: coffee, sunlight, your feet up. | This time, you just move it. | Leave it or move it?
= w 30 weight
Crop tops | The crop top’s been in your closet since spring. The tag’s still on. | You reach for the baggy tee. | “You never wear that top.” | You stop buying cute tops. | You stop going out. | p | Same closet. Same top. | You pull it on and turn to the side. You can’t stop looking. | This time, you wear it out. | Baggy tee or crop top?
Swimsuits | Everyone’s in the pool. They keep asking why you’re not. | You say you forgot your suit. | “You forgot it again?” | You stop wearing swimsuits. | You stop going swimming. | o | Same pool. Same people. | You drop your towel on the chair. Heads turn, and you don’t care. | This time, you’re already in. | Dry towel or wet hair?
My favorite jeans | You kept the jeans. They’re still at the back of the closet. | You buy leggings instead. | “I loved you in those jeans.” | You stop trying them on. | You stop dressing up. | s | Same closet. Same jeans. | One leg, then the other. You don’t even have to hold your breath. | This time, they zip up. | Leggings or the jeans?
* Being in photos | You scroll through the whole vacation. You’re in two photos. | You were holding the camera. | “Where were you?” | You stop being in photos. | You stop going on trips. | q | Same trip. Same people. | You hand the camera to someone else and step into the sun. | This time, you’re in them all. | Holding it or in it?
= w 30 fit
Playing with my kids | “Come play with us!” You just sat down, and you’re already tired. | You say “maybe later.” | They go play without you. | You stop playing with them. | You stop going outside. | f | Same kids. Same yard. | You kick your shoes off. They scream and start running. | This time, you race them. | Maybe later or right now?
* Signing up for a race | Everyone at work signs up for a 5K. They ask if you’re in. | You offer to cheer. | “You always just cheer.” | You stop signing up. | You stop trying. | o | Same race. Same people. | You can see the finish line. Everyone from work is yelling your name. | This time, you get the medal. | Cheer or run?
* Going out after work | It’s 8 p.m. Your friends want to go out. You’re already done. | You’re asleep by nine. | “We missed you last night.” | You stop going out. | You stop texting back. | f | Same friends. Same night. | It’s 8 p.m., and you’re wide awake. You already know what you’re wearing. | This time, you say yes. | In bed or out?
= m 30 muscle
Fitted shirts | You bought one good shirt for the wedding. It hangs off your shoulders. | You keep your jacket on. | “Take your jacket off!” | You stop buying nice shirts. | You stop dressing up. | p | Same wedding. Same shirt. | The shirt’s tight across your chest. Someone asks what you’ve been doing. | This time, the jacket’s off. | Jacket on or jacket off?
Taking my shirt off | Everyone’s in the pool. Someone saves you a spot. | You stay in your chair. | They give away your spot. | You stop getting in the pool. | You stop showing up. | o | Same pool. Same spot. | You pull your shirt off and drop it on the chair. Everyone stares. | This time, you take it. | The chair or the pool?
* Seeing old friends | An old friend says you look exactly the same. It isn’t a compliment. | You laugh and change the subject. | “You haven’t changed a bit.” | You stop seeing old friends. | You stop texting back. | q | Same friend. Same street. | They see you from across the street. Their mouth drops open. | This time, they look twice. | Look the same or look twice?
= m 30 strength
Helping people move | Your buddy needs help with a couch. You’re breathing hard at the door. | You blame your back. | They call someone else. | You stop offering to help. | You stop lifting anything. | o | Same couch. Same door. | You take the heavy end. Your buddy’s the one breathing hard. | This time, it’s easy. | Bad back or heavy end?
Shoulder rides | Your kid wants to see the parade from your shoulders. | You say they’re too big now. | “But you used to do it.” | You stop carrying them. | You stop picking them up. | f | Same parade. Same kid. | The drums are getting closer. Two little arms reach for you. | This time, up they go. | Too big or up they go?
* The heavy weights | You load the bar like you did at 21. It doesn’t move. | You check if anyone saw. | Someone did. | You stop lifting heavy. | You stop going to the gym. | o | Same bar. Same weight. | You grab the cold bar. The whole gym goes quiet. | This time, it moves. | Unload it or lift it?
= m 30 weight
Dress shirts | The meeting’s in five minutes. Your shirt won’t stay buttoned. | You keep your jacket closed. | “Aren’t you hot in that?” | You stop wearing dress shirts. | You stop dressing up. | p | Same meeting. Same shirt. | You do up every button. Your boss looks at you, then looks again. | This time, it fits. | Jacket closed or open?
Swimming | It’s a pool party, and it’s boiling. Everyone’s in the water. | You offer to watch the grill. | “You always watch the grill.” | You stop going swimming. | You stop going to parties. | o | Same party. Same pool. | You pull your shirt off next to the grill. Heads turn. | This time, you dive in. | The grill or the pool?
* Family photos | The family photo is ready to hang. You only look at yourself. | You hang it in the hallway. | “Why is it back here?” | You stop hanging photos up. | You stop being in them. | s | Same family. Same wall. | You look at your family. Then you look at yourself, and you smile. | This time, you show it off. | The hallway or the mantel?
= m 30 fit
Playing with my kids | Your kid wants one more game. You wanted to stop two games ago. | You say your knee hurts. | “It always hurts.” | You stop playing with them. | You stop going outside. | f | Same yard. Same kid. | One more game. Then another. Your kid’s flat on the grass, laughing. | This time, they quit first. | Bad knee or one more?
* Company games | It’s the company softball game. You’re winded before first base. | You offer to keep score. | They pick someone else. | You stop playing. | You stop showing up. | o | Same team. Same field. | You hit it and run. Everyone’s on their feet, screaming your name. | This time, you make it home. | Keep score or score?
* Taking the stairs | You take the stairs with your boss. You can’t finish your sentence. | You nod until you can talk. | “Are you okay?” | You stop taking the stairs. | You stop walking anywhere. | o | Same stairs. Same boss. | Third floor. Your boss is gasping, and you’re in the middle of a joke. | This time, you keep talking. | Nod or talk?
= a 30 weight
Going swimming | Everyone’s in the water. They keep asking why you’re not. | You say you forgot your suit. | “You forgot it again?” | You stop going swimming. | You stop showing up. | o | Same pool. Same people. | You drop your towel on the chair. Heads turn, and you don’t care. | This time, you’re already in. | Dry towel or wet hair?
= a 30 muscle
Fitted clothes | You bought it to look good. It’s been in the closet for a year. | You wear the baggy one. | “Didn’t you buy a new one?” | You stop buying nice clothes. | You stop dressing up. | p | Same closet. Same night. | You pull it on and turn to the side. You actually grin. | This time, you wear it. | Baggy or fitted?
= w 45 muscle
Sleeveless tops | It’s boiling. Everyone’s in tank tops, and you’re in long sleeves. | You say you’re not hot. | “Are you sure?” | You stop wearing short sleeves. | You stop dressing up. | p | Same heat. Same people. | The sun’s on your shoulders. Your friend asks how you did it. | This time, it’s a tank top. | Long sleeves or tank top?
* Mirrors | You catch yourself in a shop window. It takes a second to see it’s you. | You walk a little faster. | Your friend asks what’s wrong. | You stop looking in mirrors. | You stop dressing up. | s | Same street. Same window. | You see someone strong walking toward you. It’s you. | This time, you slow down. | Look away or look twice?
* New photos | Your friend posts a photo of you at 30. Everyone says “wow.” | You don’t post a new one. | “Post a new one!” | You stop posting photos. | You stop being in them. | o | Same friends. Same comments. | Your phone keeps lighting up. They all want to know how you did it. | This time, the photo’s new. | Old photo or new one?
= w 45 strength
* Carrying heavy bags | The trunk is full of groceries. The kitchen is up the stairs. | You make five trips. | Your neighbor offers to help. | You stop buying heavy things. | You stop shopping alone. | s | Same bags. Same stairs. | You loop every bag over your arms. Your neighbor just stares. | This time, it takes one. | Five trips or one?
* Sitting on the floor | You sit on the floor to wrap a gift. Then it’s time to stand up. | You look for something to hold. | Someone holds out a hand. | You stop sitting on the floor. | You stop gardening. | s | Same floor. Same gift. | You tie the bow. You don’t reach for anything. | This time, you just stand up. | Hold on or stand up?
* Doing it myself | The box on the top shelf has been there since last year. | You’re still waiting for help. | “I’ll get to it this weekend.” | You stop using the top shelf. | You stop doing it yourself. | s | Same shelf. Same box. | You reach up, get both hands on it, and lift. | This time, you get it down. | Wait or do it yourself?
= w 45 weight
Shopping for clothes | You find a red dress you love. You put it back. | You buy another black one. | “Another black one?” | You stop trying on colors. | You stop dressing up. | s | Same store. Same red dress. | You spin in front of the mirror. The woman next to you says “wow.” | This time, you wear it home. | Black one or red one?
Swimsuits | You’re finally on vacation. Your swimsuit still has its tag on. | You read by the pool instead. | “Come in! It’s so nice!” | You stop packing a swimsuit. | You stop going to the beach. | o | Same pool. Same swimsuit. | You put it on and look in the mirror. You can’t stop smiling. | This time, the tag comes off. | Tag on or tag off?
* Reunions | You said yes to the reunion. Then you looked in the mirror. | You tell them you’re busy. | They send you the photos. | You stop going to reunions. | You stop calling back. | o | Same room. Same old friends. | You’re at the door. Someone inside says, “No way. Is that you?” | This time, you walk right in. | Stay home or walk in?
= w 45 fit
* Long walks | Your friends walk and talk. You can only do one of them. | You ask to sit for a minute. | “Take your time.” | You stop going on walks. | You stop meeting up. | f | Same friends. Same path. | Up the hill, still telling the story. They’re the ones out of breath. | This time, you do both. | Sit down or keep up?
* Day trips | Everyone wants to see one more thing. Your feet are done. | You wait at the cafe. | They tell you what you missed. | You stop going on day trips. | You stop traveling. | f | Same city. Same friends. | One more street. One more view. The whole city turns gold. | This time, you see it all. | The cafe or the view?
Dancing | Your song comes on at the wedding. Your friends pull at your hand. | You say “next one.” | They dance without you. | You stop dancing. | You stop going out. | f | Same wedding. Same song. | The first notes play. You’re already on your feet. | This time, you pull them up. | Next one or this one?
= m 45 muscle
T-shirts | You used to fill out a t-shirt. Now it just hangs there. | You wear a jacket over it. | “Aren’t you hot in that?” | You stop wearing t-shirts. | You stop going to cookouts. | p | Same cookout. Same t-shirt. | The sleeves are tight again. Someone asks what you’ve been lifting. | This time, you fill it again. | Jacket or t-shirt?
Taking my shirt off | You’re at the lake with your oldest friends. The shirts come off. | You say you’ll just fish. | “You always just fish.” | You stop getting in the lake. | You stop going on the trip. | o | Same lake. Same friends. | Your oldest friends are all looking at you. You smile. | This time, yours does too. | Shirt on or shirt off?
* Old photos | Someone finds a photo of you at 25 and asks who it is. | You say it was years ago. | “I didn’t know that was you.” | You stop showing old photos. | You stop taking new ones. | o | Same photo. Same question. | They look at the photo. They look at you. They look at the photo again. | This time, they can tell. | Back then or right now?
= m 45 strength
Heavy lifting | You go to lift the box. A younger guy says, “I got it, sir.” | You let him. | He calls you “sir” again. | You stop lifting things. | You stop offering to help. | o | Same box. Same guy. | He says, “I got it, sir.” You’re already holding it. | This time, you’ve got it. | Let him or lift it?
Yard work | The yard needs an hour. You’ll feel it for three days. | You pay someone to do it. | They’re done in an hour. | You stop doing the yard. | You stop fixing things. | s | Same yard. Same hour. | Fresh grass, cold drink. You’re not even tired. | This time, you do it all. | Pay someone or do it?
The gym | You used to know your way around the weights. Now you just watch. | You stay on the bike. | Someone offers to help you. | You stop using the weights. | You stop going to the gym. | o | Same gym. Same weights. | You put your hands on the bar. The young guys stop talking. | This time, they watch you. | The bike or the bar?
= m 45 weight
My old clothes | You reach for your belt. It’s on the last hole. | You buy a longer one. | “New belt?” | You stop wearing old favorites. | You stop dressing up. | s | Same belt. Same morning. | You pull it tight. Then you keep pulling. | This time, it’s too big. | New belt or old belt?
* Being in photos | It’s a family wedding. The photographer calls everyone in. | You stand in the back. | “Come up front!” | You stop being in photos. | You stop going to weddings. | o | Same family. Same photo. | The photographer points at you. “You. Right in the middle.” | This time, you’re in front. | The back or the front?
* Seeing old friends | An old friend walks right past you. They didn’t know it was you. | You don’t call their name. | They never knew it was you. | You stop saying hi. | You stop going out. | o | Same street. Same friend. | They see you from across the street. Their whole face changes. | This time, they stop. | Let them go or say hi?
= m 45 fit
Playing sports | Your old team gets back together. You last ten minutes. | You say you came to watch. | “Maybe next time.” | You stop playing. | You stop going to watch. | f | Same team. Same court. | Last play. You’re still standing, and the ball’s coming to you. | This time, you finish it. | Watch or play?
* Hills and stairs | Everyone’s at the top, looking down. They’re waiting for you. | You say the view’s fine here. | They take the photo without you. | You stop climbing hills. | You stop going on trips. | f | Same hill. Same people. | The wind hits your face. You can see for miles. | This time, you wait for them. | Down here or up top?
Long days out | It’s only 4 p.m. You’re looking for somewhere to sit. | You head home early. | “Leaving already?” | You stop staying out. | You stop going out. | f | Same day. Same people. | The sun’s going down. Nobody wants it to end, least of all you. | This time, you stay late. | Home early or stay late?
= w 60 muscle
Sleeveless tops | You bought a beautiful sleeveless top. You’ve never worn it out. | You reach for long sleeves. | “Didn’t you buy a new top?” | You stop wearing what you love. | You stop dressing up. | p | Same closet. Same top. | You look in the mirror. Your arms look strong, and you stand up taller. | This time, you wear it. | In the closet or on you?
* Feeling old | Someone gives up their seat for you. You weren’t even tired. | You sit down anyway. | “Let me get that for you, too.” | You stop saying “I’m fine.” | You stop going out alone. | s | Same bus. Same seat. | You see someone who needs it more than you do. | This time, you give yours up. | Take the seat or give it?
* New photos | The newest photo of you on the wall is ten years old. | You say the old one’s better. | “Let’s take a new one!” | You stop being in photos. | You stop dressing up. | o | Same wall. Same frame. | Everyone stops in front of the same frame. “You look wonderful.” | This time, it’s a new one. | Old photo or new one?
= w 60 strength
* Opening jars | The jar won’t open. You’ve tried the towel and the hot water. | You put it back in the fridge. | Someone opens it in a second. | You stop buying jars. | You stop cooking for everyone. | s | Same jar. Same hands. | You grab the lid. You don’t even need the towel. | This time, it pops open. | Put it back or open it?
Lifting my grandkids | “Pick me up!” They’re standing there with their arms in the air. | You sit down and pat your lap. | “But I want up!” | You stop picking them up. | You stop watching them alone. | f | Same arms. Same smile. | You bend down. Two little arms wrap around your neck. | This time, up they go. | Sit down or pick them up?
* Carrying luggage | Your bag comes around at the airport. You watch it go by. | You wait for someone to help. | “Is that one yours?” | You stop packing big bags. | You stop traveling alone. | s | Same airport. Same bag. | You see it coming around. You step right up to it. | This time, you grab it. | Wait or grab it?
= w 60 weight
Swimming | The whole family’s in the water. They’re calling you in. | You say the water’s too cold. | “It’s warm! Come in!” | You stop going swimming. | You stop going to the beach. | f | Same water. Same family. | You walk down the sand in your swimsuit. They start cheering. | This time, you go right in. | Too cold or right in?
Dressing up | There’s a dress in your closet you’re saving for someday. | You wear the same old blouse. | “I always loved that dress.” | You stop dressing up. | You stop going out. | s | Same closet. Same dress. | The zipper goes all the way up. You do a little spin. | This time, it’s someday. | Old blouse or the dress?
* Being in photos | They pass around the family photos. You’re hardly in them. | You were always taking them. | “Why aren’t you in any?” | You stop being in photos. | You stop going on trips. | o | Same family. Same table. | They all stop at the same photo. Everyone smiles. | This time, you’re in them. | Taking them or in them?
= w 60 fit
Playing with my grandkids | “Come on!” They run ahead. You used to run with them. | You wave from the bench. | “Are you coming?” | You stop playing with them. | You stop going to the park. | f | Same park. Same kids. | The wind’s in your hair. They look back and squeal. | This time, you run too. | The bench or the park?
* Taking the stairs | You stop halfway up. Someone asks if you’re okay. | You say you forgot something. | They wait for you at the top. | You stop taking the stairs. | You stop going upstairs. | o | Same stairs. Same person. | One floor. Then the next. They’re asking you to slow down. | This time, you don’t stop. | Halfway or all the way?
* Traveling | The tour is two miles of walking. Everyone else is going. | You say you’ll stay behind. | They tell you what you missed. | You stop going on tours. | You stop traveling. | f | Same city. Same tour. | Old streets, warm bread, music around the corner. | This time, you lead the way. | The hotel or the tour?
= m 60 muscle
Short sleeves | You roll up your sleeves to help. Your arms look like someone else’s. | You roll them back down. | “I can get that for you.” | You stop rolling them up. | You stop helping out. | p | Same job. Same sleeves. | You roll them up. Someone looks at your arms, then looks again. | This time, they stay up. | Sleeves down or up?
Needing help | The kid at the store offers to carry your bag to the car. | You let him. | “Have a good day, sir.” | You stop carrying your bags. | You stop shopping alone. | s | Same store. Same bag. | The kid reaches for it. You’re already holding it. | This time, you carry it. | Let him or carry it?
* Old photos | There’s a photo of you at 30. People ask who that is. | You say it was another life. | “That was you?” | You stop showing old photos. | You stop taking new ones. | o | Same wall. Same question. | They lean in to look. Then someone turns around and points at you. | This time, they know. | Another life or this one?
= m 60 strength
Heavy lifting | You reach for the heavy end. Someone takes it off you. | You carry the lamp instead. | “We’ve got it from here.” | You stop lifting things. | You stop helping out. | o | Same truck. Same friends. | You bend your knees and lift. The young guys look at each other. | This time, it’s yours. | The lamp or the heavy end?
Lifting my grandkids | They run at you for a hug. You reach for the wall. | You hug them sitting down. | “Why don’t you pick me up?” | You stop picking them up. | You stop watching them alone. | f | Same kids. Same hug. | They come running, full speed. You don’t reach for the wall. | This time, you lift them up. | Sit down or lift them up?
* Fixing things | You get down to fix the sink. Getting back up is the hard part. | You call the plumber. | He’s done in ten minutes. | You stop fixing things. | You stop doing it yourself. | s | Same sink. Same floor. | One last turn, and it stops dripping. | This time, you pop right up. | Call someone or fix it?
= m 60 weight
My good suit | It’s a big dinner. Your good suit won’t close. | You leave it open. | “Button up for the photo!” | You stop wearing your suit. | You stop going to big dinners. | o | Same dinner. Same suit. | You reach for the button. You don’t even breathe in. | This time, it closes. | Open or buttoned up?
* Swimming | The whole family’s racing to the water. They look back for you. | You guard the towels. | “The towels will be fine!” | You stop going swimming. | You stop going to the beach. | f | Same beach. Same race. | Your feet hit the sand. They’re all screaming for you. | This time, you’re in it. | The towels or the water?
* Getting on the floor | The kids are building a train track. They saved you a spot. | You watch from the couch. | “We saved you a spot!” | You stop getting on the floor. | You stop playing with them. | f | Same spot. Same train. | They pat the spot next to them. “Come on!” | This time, you get down there. | The couch or the floor?
= m 60 fit
* Walking far | Your friends keep stopping so you can catch up. | You pretend to tie your shoe. | They slow down for you. | You stop going on walks. | You stop meeting up. | f | Same path. Same friends. | The air’s cool. You can hear them behind you, asking you to wait. | This time, you’re out front. | Catch up or lead?
Golf without a cart | Your friends walk the course now. You’re still in the cart. | You say it’s your knee. | They walk ahead. | You stop walking the course. | You stop playing golf. | f | Same course. Same friends. | The sun’s just up, and the grass is wet. You leave the keys in the cart. | This time, you walk it. | The cart or the course?
Playing with my grandkids | “Race you!” They’re already running. | You say “you win” and sit. | “No, race me for real!” | You stop racing them. | You stop playing with them. | f | Same yard. Same race. | You count to three and take off. They scream. | This time, they have to try. | Sit down or race them?
= none
18 | Your friend started when you said you would. Now everyone’s noticing. | You’re still saying “Monday.” | “Weren’t you starting Monday?” | You say “Monday” again. | You stop saying it at all. | n | Same friends. Same you. | You walk in, and the table goes quiet. “Wait. What have you been doing?” | This time, they notice you. | Monday or tonight?
30 | Someone at work started last year. People keep asking them how. | You’re still “too busy.” | “Weren’t you starting, too?” | You say “too busy” again. | You stop saying it at all. | n | Same office. Same people. | You walk into work. Someone stops typing to stare. | This time, they ask you. | Too busy or tonight?
45 | Someone your age just did the thing you keep talking about. | You’re still “getting to it.” | “Weren’t you starting, too?” | You put it off again. | You stop talking about it. | n | Same age. Same start. | They raise their glasses. Everyone wants to know how you did it. | This time, it’s you. | Someday or tonight?
60 | A friend your age is off on another trip. They never seem to slow down. | You say they’re just lucky. | “You should come with us!” | You put it off again. | You stop making plans. | n | Same friend. Same age. | Your suitcase is by the door. Your friend’s outside, honking. | This time, you go too. | Someday or tonight?
`

/** Why they really want it. `= age goal`, then: answer | line on the paywall. w: or m: replaces the first. */
export const REASONS = `
= 18 muscle
I want to look stronger | Look like you lift.
w: I want to love how I look | Love how you look.
m: I want to look good in a t-shirt | Look good in that t-shirt.
I want to feel confident | Walk in like you belong there.
I’m tired of hiding | Stop hiding.
I want people to notice | Make them notice.
= 18 strength
I want to look strong | Look as strong as you feel.
w: I want to rely on myself | Rely on yourself.
m: I want to look good in a t-shirt | Look good in that t-shirt.
I want to feel confident | Walk in like you belong there.
I’m sick of feeling weak | Stop feeling weak.
I want to prove I can do it | Prove you can do it.
= 18 weight
I want to feel good in photos | Be in every photo.
w: I want to wear what I want | Wear whatever you want.
I’m tired of hiding | Stop hiding.
I want my confidence back | Get your confidence back.
I want to feel good going out | Go out and feel good.
= 18 fit
I want to keep up with friends | Keep up with everyone.
I’m always tired | Stop being tired all the time.
I want to feel good again | Feel good again.
I want to stop quitting | Don’t quit this time.
= 30 muscle
I want my body back | Get your body back.
I want to look good in clothes | Wear the good clothes.
I let myself go | Stop letting yourself go.
I want to feel confident | Feel confident again.
= 30 strength
I want to feel like me again | Feel like you again.
I’m sick of feeling weak | Stop feeling weak.
I want to carry my kids easily | Carry them all the way.
I want to do things myself | Do it yourself.
= 30 weight
I want my clothes to fit again | Wear your old favorites.
I want to be in the photos | Be in every photo.
I let myself go | Stop letting yourself go.
I want to feel attractive again | Feel attractive again.
= 30 fit
I’m always tired | Stop being tired all the time.
I want energy after work | Come home with energy left.
I want to keep up with my kids | Keep up with them.
I never do anything for myself | Do this one for you.
= 45 muscle
I miss how I used to look | Show them you’ve still got it.
I don’t want to look old | Don’t give in to it.
I want to like the mirror again | Like the mirror again.
I want to feel confident | Feel confident again.
= 45 strength
I’m losing my strength | Get your strength back.
I don’t want to feel old | Stop feeling old.
I want to do things myself | Do it yourself.
I want to prove I still can | Prove you still can.
= 45 weight
I miss how I used to look | Show them you’ve still got it.
I want to like my clothes again | Wear the clothes you love.
I’m tired of hiding | Stop hiding.
I want to feel like me again | Feel like you again.
= 45 fit
I want my energy back | Get your energy back.
I want to keep up with my family | Keep up with your family.
I don’t want to slow down | Don’t slow down.
I want to say yes more | Say yes to everything.
= 60 muscle
I want to look strong | Look strong at any age.
I don’t want to look frail | Stay strong.
I want to feel proud of myself | Make yourself proud.
I want to prove I still can | Prove you still can.
= 60 strength
I want to stay independent | Stay independent.
I want to lift my grandkids | Pick them up every time.
I don’t want to need help | Do it on your own.
I want to feel steady | Feel steady on your feet.
= 60 weight
I want to move easily | Move easily again.
I want to dress up again | Dress up again.
I want to like how I look | Like how you look.
I want to keep up with my family | Keep up with your family.
= 60 fit
I want to keep traveling | Keep going places.
I want to play with my grandkids | Play with them, don’t watch.
I don’t want to slow down | Don’t slow down.
I want my energy back | Get your energy back.
`

/**
 * The day they’re doing it for, in two halves. Early in setup it stops at the
 * third field. The ending plays the rest.
 * `= age goals`, then: when | where you are | it stops here | what happens | how it lands
 * look: build muscle, lose weight. do: get stronger, feel fitter. Under 18 has one set, about what they can do.
 */
export const BIG_DAYS = `
= 18 look
summer | July. Everyone’s already in the pool. | Your hand’s on your {cover}. | It hits the ground. The music’s still playing, but nobody’s talking. | “Who is that?”
birthday | It’s your birthday. Everyone you know is inside. | Your hand’s on the door. | You walk in. They all turn around, and nobody says a word. | “You look unreal.”
soon | {month}. You’re getting ready to go out. | You look up at the mirror. | You turn to the side. You turn back. You take the photo. | “Is that me?”
spring-break | Spring break. The whole beach is out. | Your hand’s on your {cover}. | It hits the sand, and you walk to the water. Heads turn the whole way down. | You don’t look back.
wedding | The wedding. You can hear the music through the doors. | Your hand’s on the handle. | You walk in wearing that {outfit}. Your friends forget what they were saying. | “No. Way.”
date | The date. You can see them through the window. | Your hand’s on the door. | You walk in. They look up, and they can’t look away. | “Wow. Hi.”
graduation | Graduation. Everyone you know is watching. | They’re about to say your name. | You walk across the stage. Your friends scream, and every phone goes up. | Everyone’s looking at you.
other | The big day. Everyone’s already inside. | Your hand’s on the door. | You walk in. One by one, they stop talking. | “Look at you.”
= 18 do
summer | July. Your friends are running for the water. | They yell your name. | You take off. One by one, you pass them all. | You’re in first.
birthday | It’s your birthday. It’s past midnight. | “One more song?” | Everyone else is sitting down. You’ve got your shoes in your hand, and you’re still dancing. | “Make it ten.”
soon | {month}. Your friends have a crazy idea. | They all look at you. | You used to make an excuse. Now you’re already tying your shoes. | “I’m in.”
spring-break | Spring break. It’s almost sunrise. | “One more hour?” | Your friends are carrying each other home. You’re not even tired. | “Race you to the water.”
wedding | The wedding. The band starts playing. | Your friends grab your hands. | One song turns into ten. Your shoes are off, and the whole floor’s around you. | You close the place down.
date | The date. It’s a hike, and the top’s a long way up. | They say, “Race you.” | Your legs feel strong. You can hear them laughing behind you. | You let them catch you.
graduation | Graduation. Hats are in the air. | Your friends run at you. | You catch your best friend and lift them off the ground. Everyone’s screaming. | You never want it to end.
other | The big day. It’s finally here. | Everyone’s waiting for you. | You feel strong. You feel awake. You’ve never been this ready for anything. | Nobody can stop you.
= 30 look
summer | July. Everyone’s at the pool. | Your hand’s on your {cover}. | You drop it on the chair. Every pair of sunglasses comes down. | “Wait. Is that you?”
birthday | It’s your birthday. They’re all waiting inside. | Your hand’s on the door. | You walk in. They’re so busy staring, they forget to yell “surprise.” | “Look at you!”
soon | {month}. You’re getting dressed for dinner. | You reach for the good {outfit}. | It fits like it was made for you. You walk out, and everyone stops talking. | “Wow.”
my-wedding | Your wedding day. Everyone stands up. | The doors are about to open. | They open. Every single person you love turns to look at you. | You’ve never looked better.
wedding | The wedding. You can hear the music through the doors. | Your hand’s on the handle. | You walk in wearing that {outfit}. Whispers follow you all the way to your seat. | “Who is that?”
beach | The trip. White sand, and everyone’s watching the water. | Your hand’s on your {cover}. | It hits the sand, and you walk right past them. Nobody’s watching the water now. | They’re watching you.
reunion | The reunion. Everyone from back then is inside. | Your hand’s on the door. | You walk in. They read your name tag, then they read it again. | “No way that’s you.”
other | The big day. Everyone’s already inside. | Your hand’s on the door. | You walk in. One by one, they stop talking. | “Look at you.”
= 30 do
summer | July. Everyone’s running for the water. | They yell your name. | You drop your bag and go. You can hear them all behind you. | You’re in first.
birthday | It’s your birthday. It’s past midnight. | “One more song?” | Half your friends went home. The other half are sitting down. | “Make it ten.”
soon | {month}. It’s Friday, and work just finished. | Your phone lights up. “You coming?” | You used to be on the couch by now. You’re already out the door. | “On my way.”
my-wedding | Your wedding day. The band plays your song. | They hold out their hand. | You lift them off the floor and spin them around. The whole room screams. | You dance until sunrise.
wedding | The wedding. The band starts playing. | Someone grabs your hand. | One song turns into ten. Your shoes are off, and the whole floor’s around you. | You close the place down.
beach | The trip. There’s a view at the top. | It’s five hundred steps up. | You don’t stop once. Then the whole ocean opens up in front of you. | You did that.
reunion | The reunion. Someone yells, “Rematch!” | They all look at you. | You run like you did back then. They can’t believe it, and neither can you. | “How are you still this fast?”
other | The big day. It’s finally here. | Everyone’s waiting for you. | You feel strong. You feel awake. You’ve never been this ready for anything. | Nobody can stop you.
= 45 look
summer | July. The whole family’s on the dock. | Your hand’s on your {cover}. | You take it off in front of everyone. Somebody whistles. | “Look at you!”
birthday | It’s your birthday. The lights are off inside. | Your hand’s on the door. | The lights come on. They’re so busy staring, they forget to yell “surprise.” | “You look incredible.”
soon | {month}. You’re getting dressed for dinner. | You reach for the good {outfit}. | It fits. You walk out, and everyone looks up at once. | “Wow.”
kid-wedding | The wedding. Everyone stands up. | The music starts. | You walk down the aisle with your head up. The whole room’s smiling at you. | “That’s your {parent}?”
reunion | The reunion. Everyone from back then is inside. | Your hand’s on the door. | You walk in. They read your name tag, then they read it again. | “You haven’t aged a day.”
trip | The trip. Warm sun, and the pool’s right outside. | Your hand’s on your {cover}. | You drop it on the chair and take your time walking in. They all look up. | You’ve still got it.
anniversary | Your anniversary. They’re waiting for you downstairs. | You put on the good {outfit}. | You come down the stairs. They stand up without even thinking. | “There you are.”
other | The big day. Everyone’s already inside. | Your hand’s on the door. | You walk in with your head up. One by one, they turn around. | “Look at you.”
= 45 do
summer | July. Everyone’s racing to the lake. | They yell your name. | You drop your bag and run. The water’s cold, and you can’t stop laughing. | You beat them all.
birthday | It’s your birthday. It’s getting late. | “One more song?” | Your friends are all sitting down. You’re not even tired. | “Make it ten.”
soon | {month}. A friend calls with a crazy plan. | They’re waiting for you to say no. | You used to need a week to think about it. You’re packed in ten minutes. | “I’m in.”
kid-wedding | The wedding. The band plays your song. | They pull you up. | You dance with everyone in the room. Even the kids can’t keep up. | You’re the last to sit.
reunion | The reunion. Someone yells, “Rematch!” | They all look at you. | You run like you did back then. They can’t believe it, and neither can you. | “How are you still this fast?”
trip | The trip. There’s a view at the top. | It’s five hundred steps up. | You don’t stop once. Then the whole city opens up below you. | You did that.
anniversary | Your anniversary. Your song comes on. | You hold out your hand. | You pull them close and spin them around. The whole place stops to watch. | You dance all night.
other | The big day. It’s finally here. | Everyone’s waiting for you. | You feel strong. You feel awake. You feel like you again. | You don’t miss a minute.
= 60 look
summer | July. The whole family’s by the water. | Your hand’s on your {cover}. | You take it off and feel the sun on your shoulders. They all look up. | “Look at you!”
birthday | It’s your birthday. The whole family’s inside. | Your hand’s on the door. | You walk in, standing tall. For a second, nobody says a word. | “You look wonderful.”
soon | {month}. You’re getting dressed for dinner. | You reach for the good {outfit}. | It fits. You stand up tall, and everyone looks up. | “Wow.”
family-wedding | The wedding. The whole family’s inside. | Your hand’s on the door. | You walk in, dressed up and standing tall. Everyone turns around. | You’ve still got it.
trip | The trip. Dinner by the water, lights in the trees. | You put on the good {outfit}. | You walk past the tables. One by one, they look up. | You still turn heads.
reunion | The reunion. The whole family’s inside. | Your hand’s on the door. | You walk in. The little ones run to you, and the grown-ups stare. | “You look wonderful.”
anniversary | Your anniversary. They’re waiting for you downstairs. | You put on the good {outfit}. | You come down the stairs. They stand up without even thinking. | “There you are.”
other | The big day. Everyone’s already inside. | Your hand’s on the door. | You walk in, standing tall. One by one, they turn around. | “Look at you.”
= 60 do
summer | July. The little ones run for the water. | They look back for you. | You’re already running. The water’s cold, and the whole family’s cheering. | You’re in with them.
birthday | It’s your birthday. Someone turns the music up. | They all hold out their hands. | You dance with every one of them. Your legs feel strong. | You don’t sit down once.
soon | {month}. A friend calls about a trip. | They’re waiting for you to say no. | You pick up your own bag and walk out the door. | “I’m in.”
family-wedding | The wedding. The band plays your song. | They pull you up. | You spin across the floor. The young ones step back to watch. | You dance every dance.
trip | The trip. There’s a view at the top. | It’s a long way up. | One step, then the next. Then the whole sea opens up in front of you. | You made it.
reunion | The reunion. A little one runs at you. | Their arms are in the air. | You lift them way up high. They squeal, and everyone looks over. | “Again! Again!”
anniversary | Your anniversary. Your song comes on. | You hold out your hand. | You pull them close and spin them around. The whole place stops to watch. | You dance every dance.
other | The big day. It’s finally here. | Everyone’s waiting for you. | You feel strong. You feel awake. You feel like you again. | You don’t miss a minute.
= teen
summer | Summer. Your friends are running for the water. | They yell your name. | You drop your bag and go. You’re laughing so hard you can barely run. | You jump in together.
birthday | It’s your birthday. All your friends are here. | Your song comes on. | Everyone’s jumping, everyone’s singing, and you never need to sit down. | Best birthday ever.
soon | {month}. Your friends are starting a game. | “You playing?” | You used to say “next time.” You’re already on your feet. | “I’m in.”
tryouts | Tryouts. Your name’s next. | The whistle’s about to blow. | Your legs feel light. You did the work, and you know it. | You give it everything.
game | The big game. One minute left. | The ball’s coming to you. | Everyone else is tired. You’re not. | You trained for this.
prom | Prom. Your song comes on. | Your friends grab your hands. | One song turns into ten. Your shoes are off, and your best friends are all around you. | You don’t miss a song.
trip | The school trip. It’s a long way to the top. | Everyone looks up. | You talk and laugh the whole way. Then you see the view. | You made it up there.
other | The big day. It’s finally here. | Everyone’s waiting for you. | You slept well. You feel strong. You know you can do this. | You’re ready.
`

/**
 * Adults: the fear, said straight but kindly, right after they pick what they avoid.
 * `goal|answer` (or `answer`) → what they’re scared of. l = about looks, w = being watched.
 */
export const FEARS = {
  'Crop tops': ['skipping the crop top because you think you’ll look fat', 'l'],
  'Wearing a bikini': ['keeping your cover-up on because you think you’ll look fat', 'l'],
  'weight|Being in photos': ['hiding at the back of every photo because you think you look fat', 'l'],
  'Being in photos': ['hiding from photos because you don’t like how you look', 'l'],
  'Going out': ['changing outfits five times because you feel fat in all of them', 'l'],
  'weight|Taking my shirt off': ['keeping your shirt on at the pool because you think you look fat', 'l'],
  'Taking my shirt off': ['keeping your shirt on because you think you look skinny', 'l'],
  Dating: ['hiding behind old photos because you don’t like how you look now', 'l'],
  'Buying clothes': ['putting the shirt back because you think it makes you look fat', 'l'],
  Swimsuits: ['skipping the pool because you think you’ll look fat in a swimsuit', 'l'],
  'Going swimming': ['skipping the pool because you think you’ll look fat in a swimsuit', 'l'],
  Swimming: ['skipping the pool because you think you’ll look fat in a swimsuit', 'l'],
  'My favorite jeans': ['leaving your favorite jeans in the closet because they don’t fit', 'l'],
  'Dress shirts': ['keeping your jacket closed because your shirt won’t stay buttoned', 'l'],
  'Shopping for clothes': ['buying black again because you think it hides more', 'l'],
  'My old clothes': ['buying a longer belt instead of wearing the one you love', 'l'],
  Reunions: ['skipping the reunion because of how you think you look', 'l'],
  'Family photos': ['not liking how you look in the family photo', 'l'],
  'Sleeveless tops': ['reaching for a sweater because you don’t like how your arms look', 'l'],
  'Sleeveless dresses': ['bringing a cardigan because you don’t like how your arms look', 'l'],
  'Short sleeves': ['wearing a hoodie in the heat because you think you look skinny', 'l'],
  'Fitted shirts': ['keeping your jacket on because your shirt hangs off you', 'l'],
  'T-shirts': ['wearing a jacket because your t-shirt just hangs there', 'l'],
  Mirrors: ['walking a little faster past every mirror', 'l'],
  'Old photos': ['hoping nobody compares you to your old photos', 'l'],
  'New photos': ['hoping nobody compares you to your old photos', 'l'],
  'Seeing old friends': ['hoping old friends don’t notice how much you’ve changed', 'l'],
  'The gym': ['walking into the gym feeling like you don’t belong', 'w'],
  'The weights at the gym': ['walking up to the weights and every guy turning around', 'w'],
  'The free weights': ['picking up a weight that won’t budge while someone watches', 'w'],
  'Lifting with friends': ['your friends taking weight off the bar for you', 'w'],
  'Helping people move': ['dropping your end of the couch', 'w'],
  'Trying new things': ['being stuck two feet up the wall while your friends climb', 'w'],
  'Asking for help': ['waiting for someone else to carry your boxes', 'w'],
  'Running with friends': ['telling your friends to go on without you', 'w'],
  'Workout classes': ['being the only one who stopped halfway', 'w'],
  'Taking the stairs': ['being out of breath by the second floor', 'w'],
  'Pickup games': ['subbing yourself out after ten minutes', 'w'],
  Hiking: ['being the last one up the trail', 'w'],
  'Nights out': ['sitting down after one song', 'w'],
  'None of these': ['watching a friend get in shape while you keep saying “Monday”', 'w'],
  muscle: ['holding back because you don’t like how you look', 'l'],
  weight: ['holding back because you don’t like how you look', 'l'],
  strength: ['needing help with something you used to do alone', 'w'],
  fit: ['running out of breath before everyone else', 'w'],
}

/** Adults: the dream body, after the moment goes right. `gender goal` → the line. */
export const DREAMS = {
  'w muscle': 'Toned arms. Strong legs. A back you want to show off.',
  'w weight': 'The crop top you saved. Jeans that zip without a fight.',
  'w weight older': 'The red dress. The swimsuit with the tag still on.',
  'w strength': 'Strong arms, strong legs, and nothing you can’t carry.',
  'w fit': 'Light on your feet. Never the first one out of breath.',
  'm muscle': 'Wide shoulders. Arms that fill your sleeves.',
  'm muscle older': 'Filling out a t-shirt again. Shoulders people notice.',
  'm weight': 'A flat stomach. Shirts that fit the way they should.',
  'm strength': 'Heavier lifts. Always taking the heavy end.',
  'm fit': 'Last one running. First one up the stairs.',
  'a muscle': 'Stronger arms. Clothes that fit the way you want.',
  'a weight': 'Clothes that fit. Photos you keep.',
  'a strength': 'Lifting what you used to ask help with.',
  'a fit': 'Keeping up, and then some.',
}

/** Teens: no problem, only the dream. What they’d love to wear → [answer, scene, next beat, the line that lands]. */
export const WEAR = {
  w: [
    [
      'Crop tops',
      'Saturday. You pull on the crop top and go.',
      'Your friends want a photo before you’re out the door.',
      'You love how you look in it.',
    ],
    [
      'Leggings',
      'Practice. Your favorite leggings.',
      'No tugging, no second thoughts.',
      'You feel unstoppable.',
    ],
    [
      'A bikini',
      'The pool party. Your new bikini.',
      'You jump straight in, laughing.',
      'You don’t think twice.',
    ],
  ],
  m: [
    [
      'T-shirts',
      'First day back. Your favorite t-shirt.',
      'It fits just right. Your friends see it right away.',
      'You walk in like you own it.',
    ],
    [
      'Tank tops',
      'Game day. A tank top for warm-ups.',
      'Your team’s hyped, and so are you.',
      'You feel strong in it.',
    ],
    [
      'Swim trunks',
      'The pool party. Everyone’s heading in.',
      'Cannonball. First one in.',
      'You don’t think twice.',
    ],
  ],
  a: [
    [
      'Short sleeves',
      'First warm day. Short sleeves.',
      'No hoodie. You don’t need one.',
      'You love how you look in it.',
    ],
    [
      'Swimsuits',
      'The pool party. Your new swimsuit.',
      'You jump straight in, laughing.',
      'You don’t think twice.',
    ],
    [
      'Leggings',
      'Practice. Your favorite leggings.',
      'No tugging, no second thoughts.',
      'You feel unstoppable.',
    ],
  ],
  any: [
    'Anything I want',
    'You open your closet and grab whatever you want.',
    'One outfit. No changing three times.',
    'You just feel good.',
  ],
}
