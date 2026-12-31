/* Default vocabulary. Edit freely — or edit on the device (hold Setup + tap an icon).
   Every icon says the word shown on it. Compact format for sub-grids:  "emoji Label|emoji Label|..."  */
(function () {
  'use strict';
  var N = 54, CFG = 8, BACK = 0, PARENT = 1;

  // Colour coding loosely follows the Fitzgerald key used on many AAC boards.
  var C = {
    people: '#ffe58a', verb: '#b9e6a3', desc: '#a9d4f5', noun: '#ffc98f',
    social: '#f7b6d2', ask: '#d3b8f0', neg: '#f5a3a3', plain: '#ffffff'
  };

  function kids(color, spec) {
    return spec.split('|').map(function (s) {
      s = s.trim();
      var sp = s.indexOf(' ');
      return { label: s.slice(sp + 1), speak: '', emoji: s.slice(0, sp), color: color };
    });
  }
  function page(items, isSub) {
    var a = new Array(N).fill(null), k = 0;
    for (var i = 0; i < N && k < items.length; i++) {
      if (i === CFG || (isSub && (i === BACK || i === PARENT))) continue;
      a[i] = items[k++];
    }
    return a;
  }
  function it(emoji, label, color, sub) {
    var o = { label: label, speak: '', emoji: emoji, color: color };
    if (sub) o.children = page(sub, true);
    return o;
  }

  function build() {
    var people = kids(C.people, '🙋 Me|👉 You|👩 Mom|👨 Dad|👦 Brother|👧 Sister|👵 Grandma|👴 Grandpa|👶 Baby|👪 Family|🧑‍🤝‍🧑 Friend|🧑‍🏫 Teacher|🧑‍⚕️ Doctor|👨 He|👩 She|👥 We|👥 They|🐶 Dog|🐱 Cat');

    var want = kids(C.verb, '👉 That|☝️ This|➕ More|🔄 Turn|⏸️ Break|🤗 Hug|🧍 Alone|🚶 Go|🏠 Home|🍽️ Food|🥤 Drink|🧸 Toy|📱 Tablet|👩 Mom|👨 Dad');

    var help = kids(C.verb, '🆘 Help|😣 Can\'t|📂 Open|🔧 Fix|💔 Broken|⬇️ Dropped|🤏 Reach|👀 Show|😕 Confused|🔁 Again|👩 Mom|👨 Dad|🧑‍🏫 Teacher');

    var hello = kids(C.social, '👋 Hi|👋 Goodbye|☀️ Morning|🌙 Goodnight|👍 Fine|🪪 Name|🤝 Friend|🔜 Later|🤗 Welcome|🎉 Birthday');

    var food = kids(C.noun, '🍎 Apple|🍌 Banana|🍇 Grapes|🍓 Strawberry|🍊 Orange|🥕 Carrot|🥦 Broccoli|🌽 Corn|🍞 Bread|🧀 Cheese|🥚 Egg|🍗 Chicken|🍔 Burger|🌭 Hot dog|🍕 Pizza|🍝 Pasta|🍚 Rice|🍟 Fries|🥪 Sandwich|🥣 Cereal|🥞 Pancakes|🍲 Soup|🥜 Peanut butter|🌮 Taco|🥄 Yogurt|🥨 Snack|🍿 Popcorn|🍦 Ice cream|🍪 Cookie|🍰 Cake|🍬 Candy|🍫 Chocolate|😋 Yummy|🤢 Yucky|➕ More|🏁 Full');

    var drink = kids(C.noun, '💧 Water|🥛 Milk|🧃 Juice|🍎 Apple juice|🍊 Orange juice|🍋 Lemonade|🍫 Chocolate milk|🥤 Soda|🍵 Tea|☕ Coffee|🧊 Ice|🥛 Cup|➕ More|😖 Thirsty');

    var bathroom = kids(C.noun, '🚽 Toilet|💦 Pee|💩 Poop|🧻 Toilet paper|🧼 Wash|🛁 Bath|🚿 Shower|🪥 Toothbrush|👶 Change|🤧 Tissue|🏁 Finished|🆘 Help|🚪 Privacy');

    var sleep = kids(C.verb, '😴 Tired|🛏️ Bed|💤 Nap|🧸 Teddy|🛌 Blanket|☁️ Pillow|💡 Light|🌙 Dark|📖 Story|🌜 Goodnight|☀️ Morning|⏰ Awake|😨 Nightmare');

    var play = kids(C.verb, '🧸 Toys|⚽ Ball|🧱 Blocks|🚗 Cars|🚂 Train|🧩 Puzzle|🎨 Draw|🖍️ Color|🎈 Balloon|🎮 Video game|📱 Tablet|🎲 Game|🤸 Jump|🏃 Run|🙈 Hide and seek|🎭 Pretend|🏊 Swim|🚲 Bike|🤝 Together|🧍 Alone');

    var watch = kids(C.verb, '📺 TV|📱 Tablet|🎬 Movie|🎞️ Cartoon|🎮 Video game|▶️ Play|⏸️ Pause|⏭️ Next|🔁 Again|🔊 Louder|🔉 Quieter|📴 Off|🔀 Different');

    var music = kids(C.noun, '🎵 Song|🎤 Sing|💃 Dance|🔊 Louder|🔉 Quieter|⏭️ Next|🔁 Again|🎧 Headphones|📴 Off|🥁 Drum|🎹 Piano|🎸 Guitar');

    var outside = kids(C.noun, '🚶 Walk|🎠 Playground|🏞️ Park|🚲 Bike|⚽ Ball|🏊 Pool|🏖️ Beach|🚗 Ride|☀️ Sunny|🌧️ Rain|❄️ Snow|💨 Windy|🧥 Jacket|👟 Shoes|🏠 Inside');

    var feel = kids(C.desc, '😀 Happy|😢 Sad|😡 Angry|😨 Scared|😴 Tired|🤒 Sick|🤩 Excited|😐 Bored|😖 Frustrated|😜 Silly|😌 Calm|😔 Lonely|😎 Proud|😕 Confused|😳 Shy|😰 Worried|🥰 Loved|😋 Hungry|🥤 Thirsty|👍 Good|👎 Bad|🤯 Overwhelmed|🔇 Loud|⏸️ Break');

    var hurt = kids(C.desc, '🤕 Head|🦷 Tooth|👂 Ear|👁️ Eye|👃 Nose|👄 Mouth|🗣️ Throat|🤢 Tummy|💪 Arm|✋ Hand|🦵 Leg|🦶 Foot|🧍 Back|❤️ Chest|🔥 Lots|🤏 Little|😵 Dizzy|🤮 Throw up|💊 Medicine|🩹 Band-aid|🧊 Ice|🧑‍⚕️ Doctor');

    var ask = kids(C.ask, '❓ What|📍 Where|👤 Who|⏰ When|🤔 Why|🛠️ How|👉 Which|🙋 Can|🕒 Time|🔜 Next');

    var places = kids(C.noun, '🏠 Home|🏫 School|🏞️ Park|🛒 Store|🍴 Restaurant|🏥 Doctor|👵 Grandma\'s|🛏️ Bedroom|🍳 Kitchen|🛋️ Living room|🚽 Bathroom|🎠 Playground|🏊 Pool|⛪ Church|📚 Library|🚗 Car|🚌 Bus|🌳 Outside|🏖️ Beach|🎬 Movies');

    var school = kids(C.noun, '🧑‍🏫 Teacher|✏️ Pencil|📄 Paper|📚 Book|✂️ Scissors|🖍️ Crayon|🎒 Backpack|💻 Computer|🍱 Lunch|🎠 Recess|🚌 Bus|🙋 Know|😕 Confused|🏁 Done|⏸️ Break');

    var clothes = kids(C.noun, '👕 Shirt|👖 Pants|🩳 Shorts|🧦 Socks|👟 Shoes|🥾 Boots|🧥 Jacket|🧢 Hat|👗 Dress|🩲 Underwear|🧤 Gloves|👓 Glasses|👚 Pajamas|➕ On|➖ Off|😖 Itchy|💦 Wet');

    var time = kids(C.desc, '⏰ Now|⏳ Later|🔜 Soon|📅 Today|➡️ Tomorrow|⬅️ Yesterday|🌅 Morning|☀️ Afternoon|🌙 Night|✋ Wait|🏃 Hurry|🐢 Slow|1️⃣ First|2️⃣ Then');

    var colors = kids(C.desc, '🔴 Red|🟠 Orange|🟡 Yellow|🟢 Green|🔵 Blue|🟣 Purple|🌸 Pink|🟤 Brown|⚫ Black|⚪ White|🐘 Gray|🌈 Rainbow');

    var numbers = kids(C.desc, '0️⃣ Zero|1️⃣ One|2️⃣ Two|3️⃣ Three|4️⃣ Four|5️⃣ Five|6️⃣ Six|7️⃣ Seven|8️⃣ Eight|9️⃣ Nine|🔟 Ten|➕ More|➖ Less|💯 Lots|🤏 Little');

    var chat = kids(C.social, '😂 Funny|😎 Cool|😬 Uh-oh|🙊 Oops|😔 Sorry|🙂 Excuse me|😊 Welcome|👏 Bravo|🏃 Hurry|✋ Wait|🚫 Alone|⏸️ Break|🔇 Loud|👂 Listen|💬 Tell|🎉 Yay|🤷 Unsure|💡 Know');

    var root = [
      // row 1 (the 9th cell is Setup)
      it('🙋', 'I', C.people, people),
      it('👉', 'You', C.people),
      it('🤲', 'Want', C.verb, want),
      it('🙅', 'Don\'t want', C.neg),
      it('👍', 'Like', C.verb),
      it('👎', 'Don\'t like', C.neg),
      it('➕', 'More', C.desc),
      it('🏁', 'All done', C.neg),
      // row 2
      it('✅', 'Yes', C.social),
      it('❌', 'No', C.neg),
      it('🤷', 'Maybe', C.social),
      it('🆘', 'Help', C.verb, help),
      it('🛑', 'Stop', C.neg),
      it('✋', 'Wait', C.verb),
      it('🙏', 'Please', C.social),
      it('😊', 'Thank you', C.social),
      it('👋', 'Hello', C.social, hello),
      // row 3
      it('🍽️', 'Eat', C.verb, food),
      it('🥤', 'Drink', C.verb, drink),
      it('🚽', 'Bathroom', C.noun, bathroom),
      it('😴', 'Sleep', C.verb, sleep),
      it('🧸', 'Play', C.verb, play),
      it('📺', 'Watch', C.verb, watch),
      it('📖', 'Read', C.verb),
      it('🎵', 'Music', C.noun, music),
      it('🌳', 'Outside', C.noun, outside),
      // row 4
      it('😀', 'Feel', C.desc, feel),
      it('🤕', 'Hurt', C.desc, hurt),
      it('🥵', 'Hot', C.desc),
      it('🥶', 'Cold', C.desc),
      it('😋', 'Hungry', C.desc),
      it('🤒', 'Sick', C.desc),
      it('😡', 'Mad', C.desc),
      it('🤗', 'Hug', C.social),
      it('❤️', 'Love', C.social),
      // row 5
      it('❓', 'What', C.ask, ask),
      it('📍', 'Where', C.ask),
      it('👤', 'Who', C.ask),
      it('🏠', 'Home', C.noun, places),
      it('🏫', 'School', C.noun, school),
      it('🚗', 'Car', C.noun),
      it('👕', 'Clothes', C.noun, clothes),
      it('🚶', 'Go', C.verb),
      it('👀', 'Look', C.verb),
      // row 6
      it('📂', 'Open', C.verb),
      it('🎁', 'Give', C.verb),
      it('🔄', 'My turn', C.social),
      it('🔁', 'Again', C.desc),
      it('🔀', 'Different', C.desc),
      it('⏰', 'Now', C.desc, time),
      it('🎨', 'Colors', C.desc, colors),
      it('🔢', 'Numbers', C.desc, numbers),
      it('💬', 'Chat', C.social, chat)
    ];
    return { version: 3, root: page(root, false) };
  }

  window.AAC_COLORS = C;
  window.AAC_buildDefault = build;
})();
