/* Default vocabulary. Edit freely — or edit on the device (hold Setup + tap an icon).
   Compact format for sub-grids:  "emoji Label|emoji Label=what it says|..."            */
(function () {
  'use strict';
  var N = 54, CFG = 8, BACK = 0;

  // Colour coding loosely follows the Fitzgerald key used on many AAC boards.
  var C = {
    people: '#ffe58a', verb: '#b9e6a3', desc: '#a9d4f5', noun: '#ffc98f',
    social: '#f7b6d2', ask: '#d3b8f0', neg: '#f5a3a3', plain: '#ffffff'
  };

  function kids(color, spec, sayFn) {
    return spec.split('|').map(function (s) {
      s = s.trim();
      var sp = s.indexOf(' ');
      var emoji = s.slice(0, sp), label = s.slice(sp + 1), speak = '';
      var eq = label.indexOf('=');
      if (eq >= 0) { speak = label.slice(eq + 1); label = label.slice(0, eq); }
      else if (sayFn) speak = sayFn(label.toLowerCase());
      return { label: label, speak: speak, emoji: emoji, color: color };
    });
  }
  function page(items, isSub) {
    var a = new Array(N).fill(null), k = 0;
    for (var i = 0; i < N && k < items.length; i++) {
      if (i === CFG || (isSub && i === BACK)) continue;
      a[i] = items[k++];
    }
    return a;
  }
  function it(emoji, label, speak, color, sub) {
    var o = { label: label, speak: speak || '', emoji: emoji, color: color };
    if (sub) o.children = page(sub, true);
    return o;
  }

  function build() {
    var people = kids(C.people, '🙋 Me|👉 You|👩 Mom|👨 Dad|👦 Brother|👧 Sister|👵 Grandma|👴 Grandpa|👶 Baby|👪 Family|🧑‍🤝‍🧑 Friend|🧑‍🏫 Teacher|🧑‍⚕️ Doctor|👨 He|👩 She|👥 We|👥 They|🐶 Dog|🐱 Cat');

    var want = kids(C.verb, '👉 That=I want that|☝️ This=I want this|➕ More=I want more|🔄 A turn=I want a turn|⏸️ A break=I need a break|🤗 A hug=I want a hug|🧍 Be alone=I want to be alone|🚶 To go=I want to go|🏠 Go home=I want to go home|🍽️ Food=I want food|🥤 A drink=I want a drink|🧸 My toy=I want my toy|📱 Tablet=I want the tablet|👩 Mom=I want mom|👨 Dad=I want dad');

    var help = kids(C.verb, '🆘 Help me=help me please|😣 I can\'t=I can\'t do it|📂 Open it=please open it|🔧 Fix it=please fix it|💔 Broken=it is broken|⬇️ Dropped=I dropped it|🤏 Can\'t reach=I can\'t reach it|👀 Show me=show me|😕 Confused=I don\'t understand|🔁 Say again=please say it again|👩 Get mom=please get mom|👨 Get dad=please get dad|🧑‍🏫 Get teacher=please get the teacher');

    var hello = kids(C.social, '👋 Hi|👋 Goodbye|☀️ Good morning|🌙 Good night|😀 How are you=how are you?|👍 I\'m fine=I am fine|🪪 My name is|❓ Your name=what is your name?|🤝 Nice to meet you|🔜 See you later|🤗 I missed you|🎉 Happy birthday');

    var food = kids(C.noun, '🍎 Apple|🍌 Banana|🍇 Grapes|🍓 Strawberry|🍊 Orange|🥕 Carrot|🥦 Broccoli|🌽 Corn|🍞 Bread|🧀 Cheese|🥚 Egg|🍗 Chicken|🍔 Burger|🌭 Hot dog|🍕 Pizza|🍝 Pasta|🍚 Rice|🍟 Fries|🥪 Sandwich|🥣 Cereal|🥞 Pancakes|🍲 Soup|🥜 Peanut butter|🌮 Taco|🥄 Yogurt|🥨 Snack|🍿 Popcorn|🍦 Ice cream|🍪 Cookie|🍰 Cake|🍬 Candy|🍫 Chocolate|😋 Yummy=that is yummy|🤢 Yucky=that is yucky|➕ More food=more food please|🏁 Full=I am full');

    var drink = kids(C.noun, '💧 Water|🥛 Milk|🧃 Juice|🍎 Apple juice|🍊 Orange juice|🍋 Lemonade|🍫 Chocolate milk|🥤 Soda|🍵 Tea|☕ Coffee|🧊 Ice|🥛 Cup=I need a cup|➕ More drink=more to drink please|😖 Thirsty=I am thirsty');

    var bathroom = kids(C.noun, '🚽 Toilet=I need the toilet|💦 Pee=I need to pee|💩 Poop=I need to poop|🧻 Toilet paper=I need toilet paper|🧼 Wash hands=I want to wash my hands|🛁 Bath=I want a bath|🚿 Shower=I want a shower|🪥 Brush teeth=I want to brush my teeth|👶 Change me=I need to be changed|🤧 Tissue=I need a tissue|🏁 Finished=I am finished|🆘 Help=I need help in the bathroom|🚪 Privacy=I want privacy please');

    var sleep = kids(C.verb, '😴 Tired=I am tired|🛏️ Bed=I want to go to bed|💤 Nap=I want a nap|🧸 Teddy=I want my teddy|🛌 Blanket=I want my blanket|☁️ Pillow=I want my pillow|💡 Light on=turn the light on|🌙 Light off=turn the light off|📖 Story=read me a story|🌜 Good night|☀️ Good morning|⏰ Wake up|😨 Bad dream=I had a bad dream|🙅 Not tired=I am not tired');

    var play = kids(C.verb, '🧸 Toys|⚽ Ball|🧱 Blocks|🚗 Cars|🚂 Train|🧩 Puzzle|🎨 Draw|🖍️ Color|🎈 Balloon|🎮 Video game|📱 Tablet|🎲 Game|🤸 Jump|🏃 Run|🙈 Hide and seek|🎭 Pretend|🏊 Swim|🚲 Bike|🤝 With me=play with me|🧍 Alone=I want to play alone');

    var watch = kids(C.verb, '📺 TV|📱 Tablet|🎬 Movie|🎞️ Cartoon|🎮 Video game|▶️ Play=play it|⏸️ Pause=pause it|⏭️ Next=next one|🔁 Again=watch it again|🔊 Louder|🔉 Quieter|📴 Turn off=turn it off|🔀 Different=I want a different one');

    var music = kids(C.noun, '🎵 Song=play a song|🎤 Sing|💃 Dance|🔊 Louder|🔉 Quieter|⏭️ Next song|🔁 Again=play it again|🎧 Headphones=I want my headphones|📴 Music off=turn the music off|🥁 Drum|🎹 Piano|🎸 Guitar');

    var outside = kids(C.noun, '🚶 Walk=I want to go for a walk|🎠 Playground|🏞️ Park|🚲 Bike|⚽ Ball|🏊 Pool|🏖️ Beach|🚗 Car ride=I want to go for a ride|☀️ Sunny=it is sunny|🌧️ Rain=it is raining|❄️ Snow=it is snowing|💨 Windy=it is windy|🧥 Jacket=I need my jacket|👟 Shoes=I need my shoes|🏠 Go inside=I want to go inside');

    var feel = kids(C.desc, '😀 Happy|😢 Sad|😡 Angry|😨 Scared|😴 Tired|🤒 Sick|🤩 Excited|😐 Bored|😖 Frustrated|😜 Silly|😌 Calm|😔 Lonely|😎 Proud|😕 Confused|😳 Shy|😰 Worried|🥰 Loved|😋 Hungry|🥤 Thirsty|👍 Good|👎 Bad|🤯 Too much=it is too much|🔇 Too loud=it is too loud|⏸️ Need a break=I need a break',
      function (w) { return 'I feel ' + w; });

    var hurt = kids(C.desc, '🤕 Head|🦷 Tooth|👂 Ear|👁️ Eye|👃 Nose|👄 Mouth|🗣️ Throat|🤢 Tummy|💪 Arm|✋ Hand|🦵 Leg|🦶 Foot|🧍 Back|❤️ Chest|🔥 A lot=it hurts a lot|🤏 A little=it hurts a little|😵 Dizzy=I feel dizzy|🤮 Throw up=I am going to throw up|💊 Medicine=I need medicine|🩹 Band-aid=I need a band-aid|🧊 Ice pack=I need an ice pack|🧑‍⚕️ Doctor=I need a doctor',
      function (w) { return 'my ' + w + ' hurts'; });

    var ask = kids(C.ask, '❓ What=what?|📍 Where=where?|👤 Who=who?|⏰ When=when?|🤔 Why=why?|🛠️ How=how?|👉 What\'s that=what is that?|🚗 Going where=where are we going?|🕒 What time=what time is it?|🙋 Can I=can I?|🍽️ Eating what=what are we eating?|🔜 What\'s next=what is next?|👩 Where\'s mom=where is mom?|👨 Where\'s dad=where is dad?|🏠 Home when=when are we going home?|😀 How are you=how are you?');

    var places = kids(C.noun, '🏠 Home=I want to go home|🏫 School|🏞️ Park|🛒 Store|🍴 Restaurant|🏥 Doctor|👵 Grandma\'s=grandma\'s house|🛏️ Bedroom|🍳 Kitchen|🛋️ Living room|🚽 Bathroom|🎠 Playground|🏊 Pool|⛪ Church|📚 Library|🚗 Car|🚌 Bus|🌳 Outside|🏖️ Beach|🎬 Movies');

    var school = kids(C.noun, '🧑‍🏫 Teacher|✏️ Pencil|📄 Paper|📚 Book|✂️ Scissors|🖍️ Crayon|🎒 Backpack|💻 Computer|🍱 Lunch|🎠 Recess|🚌 Bus|🙋 I know=I know the answer|😕 Confused=I don\'t understand|🏁 I\'m done=I am done|⏸️ Break=I need a break');

    var clothes = kids(C.noun, '👕 Shirt|👖 Pants|🩳 Shorts|🧦 Socks|👟 Shoes|🥾 Boots|🧥 Jacket|🧢 Hat|👗 Dress|🩲 Underwear|🧤 Gloves|👓 Glasses|👚 Pajamas|➕ Put on=help me put it on|➖ Take off=help me take it off|😖 Itchy=it is itchy|💦 Wet=my clothes are wet');

    var time = kids(C.desc, '⏰ Now|⏳ Later|🔜 Soon|📅 Today|➡️ Tomorrow|⬅️ Yesterday|🌅 Morning|☀️ Afternoon|🌙 Night|✋ Wait|🏃 Hurry=hurry up|🐢 Slow down|⏱️ How long=how long?|1️⃣ First|2️⃣ Then');

    var colors = kids(C.desc, '🔴 Red|🟠 Orange|🟡 Yellow|🟢 Green|🔵 Blue|🟣 Purple|🌸 Pink|🟤 Brown|⚫ Black|⚪ White|🐘 Gray|🌈 Rainbow');

    var numbers = kids(C.desc, '0️⃣ Zero|1️⃣ One|2️⃣ Two|3️⃣ Three|4️⃣ Four|5️⃣ Five|6️⃣ Six|7️⃣ Seven|8️⃣ Eight|9️⃣ Nine|🔟 Ten|➕ More|➖ Less|💯 A lot|🤏 A little');

    var chat = kids(C.social, '🤷 I don\'t know|💡 I know|😂 Funny=that is funny|😎 Cool=that is cool|😬 Uh oh|🙊 Oops|😔 Sorry=I am sorry|🙂 Excuse me|😊 You\'re welcome|👏 Good job|🏃 Let\'s go|✋ Wait for me|🚫 Leave me alone|⏸️ I need a break|🔇 Too loud=it is too loud|👂 Listen=listen to me|💬 Tell me=tell me about it|🎉 Yay');

    var root = [
      // row 1 (the 9th cell is Setup)
      it('🙋', 'I', 'I', C.people, people),
      it('👉', 'You', 'you', C.people),
      it('🤲', 'Want', 'I want', C.verb, want),
      it('🙅', 'Don\'t want', 'I don\'t want that', C.neg),
      it('👍', 'Like', 'I like it', C.verb),
      it('👎', 'Don\'t like', 'I don\'t like it', C.neg),
      it('➕', 'More', 'more', C.desc),
      it('🏁', 'All done', 'all done', C.neg),
      // row 2
      it('✅', 'Yes', 'yes', C.social),
      it('❌', 'No', 'no', C.neg),
      it('🤷', 'Maybe', 'maybe', C.social),
      it('🆘', 'Help', 'I need help', C.verb, help),
      it('🛑', 'Stop', 'stop', C.neg),
      it('✋', 'Wait', 'wait', C.verb),
      it('🙏', 'Please', 'please', C.social),
      it('😊', 'Thank you', 'thank you', C.social),
      it('👋', 'Hello', 'hello', C.social, hello),
      // row 3
      it('🍽️', 'Eat', 'I want to eat', C.verb, food),
      it('🥤', 'Drink', 'I want a drink', C.verb, drink),
      it('🚽', 'Bathroom', 'I need the bathroom', C.noun, bathroom),
      it('😴', 'Sleep', 'I am tired', C.verb, sleep),
      it('🧸', 'Play', 'I want to play', C.verb, play),
      it('📺', 'Watch', 'I want to watch something', C.verb, watch),
      it('📖', 'Read', 'I want to read', C.verb),
      it('🎵', 'Music', 'I want music', C.noun, music),
      it('🌳', 'Outside', 'I want to go outside', C.noun, outside),
      // row 4
      it('😀', 'Feel', 'I feel', C.desc, feel),
      it('🤕', 'Hurt', 'it hurts', C.desc, hurt),
      it('🥵', 'Hot', 'I am hot', C.desc),
      it('🥶', 'Cold', 'I am cold', C.desc),
      it('😋', 'Hungry', 'I am hungry', C.desc),
      it('🤒', 'Sick', 'I feel sick', C.desc),
      it('😡', 'Mad', 'I am mad', C.desc),
      it('🤗', 'Hug', 'I want a hug', C.social),
      it('❤️', 'Love', 'I love you', C.social),
      // row 5
      it('❓', 'What', 'what?', C.ask, ask),
      it('📍', 'Where', 'where?', C.ask),
      it('👤', 'Who', 'who?', C.ask),
      it('🏠', 'Home', 'I want to go home', C.noun, places),
      it('🏫', 'School', 'school', C.noun, school),
      it('🚗', 'Car', 'car', C.noun),
      it('👕', 'Clothes', 'clothes', C.noun, clothes),
      it('🚶', 'Go', 'go', C.verb),
      it('👀', 'Look', 'look', C.verb),
      // row 6
      it('📂', 'Open', 'open', C.verb),
      it('🎁', 'Give', 'give it to me', C.verb),
      it('🔄', 'My turn', 'my turn', C.social),
      it('🔁', 'Again', 'again', C.desc),
      it('🔀', 'Different', 'something different', C.desc),
      it('⏰', 'Now', 'now', C.desc, time),
      it('🎨', 'Colors', 'color', C.desc, colors),
      it('🔢', 'Numbers', 'number', C.desc, numbers),
      it('💬', 'Chat', 'I have something to say', C.social, chat)
    ];
    return { version: 1, root: page(root, false) };
  }

  window.AAC_COLORS = C;
  window.AAC_buildDefault = build;
})();
