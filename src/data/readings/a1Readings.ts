import { SeedMaterialInput } from '../curriculumSeed';
import { CefrLevel, ReadingTopic } from '../../types';

export interface CompactReadingSpec {
  id: string;
  title: string;
  topic: ReadingTopic;
  durationMinutes: number;
  defaultAccent?: 'en-US' | 'en-GB';
  summary: string;
  lessonBody: string;
  keyExamples: string[];
  vocab: Array<[string, string, string, string]>;
  tf: Array<[string, boolean, string]>;
  mcqs: Array<[string, [string, string, string, string], number, string]>;
}

export function expandReadingSpecs(
  cefrLevel: CefrLevel,
  specs: CompactReadingSpec[]
): SeedMaterialInput[] {
  return specs.map((spec, idx) => ({
    id: spec.id,
    title: spec.title,
    category: 'reading',
    cefrLevel,
    topic: spec.topic,
    durationMinutes: spec.durationMinutes,
    summary: spec.summary,
    lessonBody: spec.lessonBody,
    audioScript: '',
    defaultAccent: spec.defaultAccent ?? (idx % 2 === 0 ? 'en-US' : 'en-GB'),
    audioUrl: '',
    writingPrompt: '',
    keyExamples: spec.keyExamples,
    vocabularyNotes: spec.vocab.map(([term, partOfSpeech, definition, example]) => ({
      term,
      partOfSpeech,
      definition,
      example,
    })),
    trueFalseQuestions: spec.tf.map(([statement, isTrue, explanation], tfIdx) => ({
      id: `tf-${spec.id}-${tfIdx + 1}`,
      statement,
      isTrue,
      explanation,
    })),
    fillInGaps: [],
    quizQuestions: spec.mcqs.map(([prompt, options, correctIndex, explanation], qIdx) => ({
      id: `q${qIdx + 1}`,
      prompt,
      options,
      correctIndex,
      explanation,
    })),
    isPublished: true,
  }));
}

const A1_SPECS: CompactReadingSpec[] = [
  {
    id: 'mat-reading-a1-everyday',
    title: 'A Sunday Morning Neighborhood Market',
    topic: 'Everyday Life',
    durationMinutes: 10,
    defaultAccent: 'en-US',
    summary: 'Read a bright everyday story about buying fresh fruit, bread, and flowers at a weekend street market.',
    lessonBody:
      'Every Sunday at eight o’clock, the quiet square near Pine Street turns into a lively outdoor market. Neighbors walk down the stone path carrying cloth bags instead of plastic ones. At the first wooden stall, Mr. Alvarez arranges bright red apples, sweet oranges, and small baskets of strawberries.\n\nNext to the fruit stand, a local bakery sells warm sourdough loaves and cinnamon rolls. Many people stop there first to buy breakfast and drink a cup of hot coffee while chatting with friends. By noon, most baskets are empty, and families walk home ready to cook lunch together.',
    keyExamples: [
      'Neighbors walk down the stone path carrying cloth bags.',
      'By noon, most baskets are empty and families walk home.',
    ],
    vocab: [
      ['lively', 'adjective', 'Full of energy, activity, and friendly movement.', 'The outdoor market is always lively on Sunday mornings.'],
      ['stall', 'noun', 'A small open booth or table used to sell goods at a market.', 'We bought fresh apples from the first wooden stall.'],
      ['sourdough', 'noun', 'Bread made with naturally fermented dough that has a crisp crust.', 'The bakery sells warm sourdough loaves every weekend.'],
    ],
    tf: [
      ['The Sunday market opens at eight o’clock in the morning.', true, 'The first sentence states that every Sunday at eight o’clock the square turns into a market.'],
      ['Most shoppers carry single-use plastic bags at the market.', false, 'The passage notes that neighbors carry cloth bags instead of plastic ones.'],
    ],
    mcqs: [
      ['What does Mr. Alvarez sell at the first wooden stall?', ['Fresh fruit like apples, oranges, and strawberries', 'Warm sourdough bread and coffee', 'Cloth shopping bags', 'Hot lunch dishes'], 0, 'Mr. Alvarez arranges apples, oranges, and baskets of strawberries.'],
      ['Why do many shoppers stop at the bakery first?', ['To get breakfast and coffee while talking with friends', 'To buy wooden tables', 'Because the bakery closes at 8:30', 'To pick up free cloth bags'], 0, 'People stop there to buy breakfast, drink hot coffee, and chat with friends.'],
    ],
  },
  {
    id: 'mat-reading-a1-02',
    title: 'Riding the City Bus to Work',
    topic: 'Everyday Life',
    durationMinutes: 8,
    summary: 'Follow Maya’s easy morning routine as she takes the number 14 bus across town.',
    lessonBody:
      'Maya leaves her apartment at half past seven every weekday morning. She walks two blocks to the green bus stop on Elm Road and checks the digital screen. Her bus, number 14, usually arrives in four minutes.\n\nOn the bus, Maya taps her travel card near the driver and sits by the window. She likes watching bakeries open and school children walk along the sidewalk. After twenty minutes, she rings the bell and steps off right in front of her office building.',
    keyExamples: ['Maya taps her travel card near the driver.', 'Her bus usually arrives in four minutes.'],
    vocab: [
      ['weekday', 'noun', 'Any day from Monday to Friday.', 'She takes the bus every weekday morning.'],
      ['sidewalk', 'noun', 'A paved path for walking beside a street.', 'Children walk safely on the sidewalk.'],
    ],
    tf: [
      ['Maya walks five miles to reach the bus stop.', false, 'She walks only two blocks to the bus stop.'],
      ['Her bus ride takes twenty minutes.', true, 'After twenty minutes, she steps off in front of her office.'],
    ],
    mcqs: [
      ['What number bus does Maya take?', ['Number 14', 'Number 4', 'Number 7', 'Number 20'], 0, 'The text states her bus is number 14.'],
      ['How does Maya pay for her ride?', ['She taps a travel card', 'She gives coins to a friend', 'She buys a paper ticket online each stop', 'She rides for free'], 0, 'She taps her travel card near the driver.'],
    ],
  },
  {
    id: 'mat-reading-a1-03',
    title: 'Cooking Vegetable Soup at Home',
    topic: 'Everyday Life',
    durationMinutes: 8,
    summary: 'Learn simple kitchen verbs while reading about making a warm pot of dinner soup.',
    lessonBody:
      'On rainy evenings, Daniel likes to cook a big pot of vegetable soup. First, he washes three carrots, two potatoes, and one green onion in cold water. Next, he cuts the vegetables into small pieces on a wooden board.\n\nDaniel heats a spoon of olive oil in a deep pot and adds the onions first. After five minutes, he pours in water, tomatoes, and beans. The soup cooks slowly for thirty minutes, filling the whole kitchen with a delicious smell.',
    keyExamples: ['First, he washes three carrots in cold water.', 'The soup cooks slowly for thirty minutes.'],
    vocab: [
      ['board', 'noun', 'A flat piece of wood or plastic for cutting food.', 'He chops vegetables on a clean wooden board.'],
      ['pour', 'verb', 'To make a liquid flow steadily from a container.', 'Pour six cups of water into the pot.'],
    ],
    tf: [
      ['Daniel cooks vegetable soup on rainy evenings.', true, 'The opening sentence says he likes cooking soup on rainy evenings.'],
      ['The soup is ready to eat in only five minutes.', false, 'After adding water, the soup cooks slowly for thirty minutes.'],
    ],
    mcqs: [
      ['Which ingredient does Daniel add to the olive oil first?', ['Onions', 'Potatoes', 'Beans', 'Carrots'], 0, 'He heats olive oil and adds the onions first.'],
      ['How many carrots does Daniel wash?', ['Three', 'Two', 'Five', 'Six'], 0, 'He washes three carrots, two potatoes, and one green onion.'],
    ],
  },
  {
    id: 'mat-reading-a1-04',
    title: 'Adopting a Friendly Shelter Dog',
    topic: 'Everyday Life',
    durationMinutes: 9,
    summary: 'Read about how Ben and his sister choose a calm puppy named Sunny from a local shelter.',
    lessonBody:
      'Last Saturday, Ben and his sister Nora visited the town animal shelter. They wanted to give a quiet home to a dog that needed a family. Inside the yard, a small brown dog wagged its tail and walked straight over to greet them.\n\nThe shelter worker told them the dog’s name was Sunny and that she loved short walks in the park. Ben bought a blue leash, a metal water bowl, and a soft bed. Now Sunny sleeps near the sofa every night and greets Ben at the door.',
    keyExamples: ['A small brown dog wagged its tail to greet them.', 'Sunny sleeps near the sofa every night.'],
    vocab: [
      ['shelter', 'noun', 'A safe place where homeless animals are cared for.', 'They visited the local animal shelter on Saturday.'],
      ['leash', 'noun', 'A strap or cord attached to a dog’s collar for walking.', 'Ben clips the blue leash onto Sunny before going outside.'],
    ],
    tf: [
      ['Sunny is a large black cat.', false, 'Sunny is a small brown dog.'],
      ['Ben bought a leash, a water bowl, and a bed for Sunny.', true, 'The second paragraph lists these three items.'],
    ],
    mcqs: [
      ['When did Ben and Nora visit the shelter?', ['Last Saturday', 'Monday morning', 'Sunday night', 'Friday afternoon'], 0, 'The story begins "Last Saturday".'],
      ['What does Sunny love doing?', ['Taking short walks in the park', 'Swimming in deep lakes', 'Chasing trains', 'Sleeping outdoors'], 0, 'The worker said Sunny loved short walks in the park.'],
    ],
  },
  {
    id: 'mat-reading-a1-05',
    title: 'Packing a Light Suitcase for a Weekend Trip',
    topic: 'Everyday Life',
    durationMinutes: 8,
    summary: 'See how Clara chooses only essential clothes and items for two days by the sea.',
    lessonBody:
      'Clara is going to the coast for two nights with her cousin. She wants to travel fast, so she uses one small yellow backpack instead of a heavy suitcase. She checks the weather app on her phone and sees sunny skies and cool winds.\n\nShe packs two T-shirts, one warm sweater, comfortable walking shoes, and a pair of sunglasses. Finally, she puts her toothbrush, passport, and phone charger in the front pocket. Her bag feels light, and she is ready for the train.',
    keyExamples: ['She uses one small yellow backpack instead of a heavy suitcase.', 'She checks the weather app on her phone.'],
    vocab: [
      ['coast', 'noun', 'The land next to the sea or ocean.', 'They are taking a train to the coast.'],
      ['charger', 'noun', 'A device used to refill a battery with power.', 'Do not forget your phone charger in the front pocket.'],
    ],
    tf: [
      ['Clara packs a very heavy suitcase for her trip.', false, 'She uses one small yellow backpack so she can travel fast.'],
      ['The weather forecast shows sunny skies and cool winds.', true, 'She checks the weather app and sees sunny skies and cool winds.'],
    ],
    mcqs: [
      ['Who is Clara traveling with?', ['Her cousin', 'Her teacher', 'Her neighbor', 'Her brother'], 0, 'She is going to the coast with her cousin.'],
      ['Where does she put her toothbrush and charger?', ['In the front pocket', 'Inside her shoes', 'Under the sweater', 'In a separate box'], 0, 'She places them in the front pocket.'],
    ],
  },
  {
    id: 'mat-reading-a1-06',
    title: 'Using a Video Call to Talk with Grandma',
    topic: 'Technology',
    durationMinutes: 8,
    summary: 'Read how young Leo helps his grandmother share photos and talk live on a tablet.',
    lessonBody:
      'Leo lives in Chicago, and his grandmother lives far away in Lisbon. Every Sunday afternoon, Leo opens his tablet and taps the green camera button to call her. Within three seconds, Grandma Rosa appears on the bright screen with a big smile.\n\nGrandma Rosa shows Leo the yellow lemons growing on her balcony tree. Leo holds up his new school drawing of a red rocket. Even though an ocean sits between them, video calls let them share stories like they are in the same room.',
    keyExamples: ['Leo taps the green camera button to call her.', 'Video calls let them share stories together.'],
    vocab: [
      ['tablet', 'noun', 'A flat, portable touchscreen computer.', 'Leo uses his tablet to call his family.'],
      ['balcony', 'noun', 'An outdoor platform attached to an upper floor of a building.', 'Lemon trees grow in pots on her balcony.'],
    ],
    tf: [
      ['Leo calls his grandmother every Sunday afternoon.', true, 'Every Sunday afternoon he taps the camera button to call her.'],
      ['Grandma Rosa lives on the same street as Leo.', false, 'Leo lives in Chicago and his grandmother lives in Lisbon.'],
    ],
    mcqs: [
      ['What does Grandma Rosa show Leo on camera?', ['Yellow lemons on her balcony tree', 'A snowy garden', 'Her new bicycle', 'A soccer match'], 0, 'She shows him yellow lemons growing on her balcony tree.'],
      ['What does Leo show his grandmother?', ['A drawing of a red rocket', 'A plate of cookies', 'A pet hamster', 'His piano'], 0, 'Leo holds up his school drawing of a red rocket.'],
    ],
  },
  {
    id: 'mat-reading-a1-07',
    title: 'Charging an Electric Bike at Home',
    topic: 'Technology',
    durationMinutes: 9,
    summary: 'Discover how Sam uses a battery-powered bicycle to get around town without gas.',
    lessonBody:
      'Sam rides an electric bike to his college classes every day. The bike looks like a normal bicycle, but it has a small black battery on the frame. When Sam pedals up steep hills, the quiet motor gives his legs a helpful push.\n\nEach Friday evening, Sam unlocks the battery and brings it inside his hallway. He plugs it into a regular wall outlet for three hours until the little light turns green. One full charge carries him forty kilometers across the city.',
    keyExamples: ['When Sam pedals up hills, the motor gives a helpful push.', 'One full charge carries him forty kilometers.'],
    vocab: [
      ['pedal', 'verb', 'To push the foot levers on a bicycle to move forward.', 'It is easy to pedal uphill with an electric motor.'],
      ['outlet', 'noun', 'A socket in a wall where you plug in electrical cords.', 'He plugs the charger into a regular wall outlet.'],
    ],
    tf: [
      ['Sam’s electric bike needs gasoline every morning.', false, 'It uses a rechargeable battery plugged into a wall outlet.'],
      ['A full charge lets Sam travel up to forty kilometers.', true, 'The final sentence states one full charge carries him forty kilometers.'],
    ],
    mcqs: [
      ['How long does it take to charge the battery?', ['Three hours', 'Thirty minutes', 'Ten hours', 'One full day'], 0, 'He plugs it in for three hours until the light turns green.'],
      ['What color is the light when charging finishes?', ['Green', 'Red', 'Blue', 'Orange'], 0, 'The little light turns green when fully charged.'],
    ],
  },
  {
    id: 'mat-reading-a1-08',
    title: 'Digital Library Books on a Phone',
    topic: 'Technology',
    durationMinutes: 8,
    summary: 'Learn how free library apps let readers borrow e-books and audiobooks anytime.',
    lessonBody:
      'Hannah loves reading before bed, yet the city library closes at six o’clock. Last month, a librarian showed her how to install a free reading app on her phone. Hannah only needed to type her library card number once.\n\nNow she can borrow short stories and audiobooks from her bedroom sofa at midnight. When two weeks pass, the book returns itself automatically. Hannah never pays late fees, and she reads three new stories every week.',
    keyExamples: ['She can borrow short stories from her bedroom sofa.', 'The book returns itself automatically after two weeks.'],
    vocab: [
      ['borrow', 'verb', 'To take and use something for a short time and give it back.', 'You can borrow four books with one library card.'],
      ['automatically', 'adverb', 'Happening by itself without a person doing anything.', 'Digital books return automatically when the loan ends.'],
    ],
    tf: [
      ['Hannah must pay money to use the library app.', false, 'The librarian showed her a free reading app.'],
      ['Digital books return automatically after two weeks.', true, 'When two weeks pass, the book returns itself automatically.'],
    ],
    mcqs: [
      ['What did Hannah need to enter into the app?', ['Her library card number', 'Her shoe size', 'Her bus pass', 'A bank code'], 0, 'She typed her library card number once.'],
      ['How many new stories does Hannah read each week?', ['Three', 'One', 'Ten', 'None'], 0, 'She reads three new stories every week.'],
    ],
  },
  {
    id: 'mat-reading-a1-09',
    title: 'Smart Thermostats Save Energy at Night',
    topic: 'Technology',
    durationMinutes: 9,
    summary: 'Read how a simple wall thermostat keeps a home cozy while lowering electricity bills.',
    lessonBody:
      'In winter, families want a warm house when they wake up, but they do not need strong heat while sleeping under thick blankets. A smart thermostat is a small digital screen on the living room wall that learns a daily schedule.\n\nAt ten o’clock at night, the thermostat lowers the heat automatically. At six thirty in the morning, thirty minutes before the alarm rings, it warms the rooms again. Families stay comfortable and save money on energy every month.',
    keyExamples: ['A smart thermostat learns a daily schedule.', 'It lowers the heat at ten o’clock at night.'],
    vocab: [
      ['cozy', 'adjective', 'Warm, soft, and comfortable.', 'A warm kitchen feels cozy on a snowy morning.'],
      ['schedule', 'noun', 'A plan showing times for daily activities.', 'The thermostat follows our weekday schedule.'],
    ],
    tf: [
      ['The smart thermostat turns up the heat all night long.', false, 'It lowers the heat automatically at ten o’clock at night.'],
      ['The device warms the house thirty minutes before the morning alarm.', true, 'At six thirty, thirty minutes before the alarm rings, it warms the rooms again.'],
    ],
    mcqs: [
      ['Where is the smart thermostat located?', ['On the living room wall', 'Inside the refrigerator', 'Under the bed', 'Outside in the yard'], 0, 'It is a small digital screen on the living room wall.'],
      ['What two benefits does the passage mention?', ['Comfort and lower monthly energy costs', 'Faster internet and louder music', 'Free blankets and new windows', 'Brighter lamps and taller doors'], 0, 'Families stay comfortable and save money on energy.'],
    ],
  },
  {
    id: 'mat-reading-a1-10',
    title: 'QR Codes on Restaurant Menus',
    topic: 'Technology',
    durationMinutes: 8,
    summary: 'See how scanning a small black-and-white square opens menus and photos on a table.',
    lessonBody:
      'At many modern cafes, there is no paper menu on the table. Instead, there is a small black-and-white square sticker called a QR code on a wooden stand. Customers point their phone camera at the square for one second.\n\nA link pops up at the top of the screen, and tapping it opens the full menu with clear photos of every dish. Guests can also change the menu language or check which foods contain nuts. Restaurants save lots of paper each year.',
    keyExamples: ['Customers point their phone camera at the square.', 'Restaurants save lots of paper each year.'],
    vocab: [
      ['sticker', 'noun', 'A piece of paper or plastic with glue on the back.', 'The QR code is printed on a small sticker on the table.'],
      ['contain', 'verb', 'To hold or include something inside.', 'Check the menu to see if the cake contains nuts.'],
    ],
    tf: [
      ['Customers need a special camera app that costs ten dollars.', false, 'They just point their regular phone camera at the square.'],
      ['Digital QR menus help restaurants save paper.', true, 'The final sentence says restaurants save lots of paper each year.'],
    ],
    mcqs: [
      ['What helpful feature can guests use on a digital menu?', ['Change the language and check ingredients', 'Cook their own food in the kitchen', 'Turn off table lights', 'Call a taxi automatically'], 0, 'Guests can change the menu language or check for nuts.'],
      ['How long do you point the camera at the square?', ['About one second', 'Five minutes', 'One hour', 'Ten minutes'], 0, 'Customers point their phone camera at the square for one second.'],
    ],
  },
  {
    id: 'mat-reading-a1-11',
    title: 'Why Leaves Change Color in Autumn',
    topic: 'Science',
    durationMinutes: 9,
    summary: 'Find out why green summer leaves turn bright yellow, orange, and red before winter.',
    lessonBody:
      'During sunny summer days, tree leaves are bright green. Trees use sunlight, air, and water to make sugar inside their leaves. A green helper inside the leaf catches sunlight all day long.\n\nIn autumn, days grow shorter and cooler. Trees prepare to rest for winter, so they stop making food, and the green color fades away. Suddenly, hidden yellow and orange colors appear. On cool, sunny days, some maple trees also turn bright red before their leaves fall.',
    keyExamples: ['Trees use sunlight, air, and water to make sugar.', 'In autumn, the green color fades away.'],
    vocab: [
      ['fade', 'verb', 'To slowly lose brightness or color.', 'The green color fades away in October.'],
      ['prepare', 'verb', 'To get ready for something.', 'Trees prepare to rest during the cold winter.'],
    ],
    tf: [
      ['Trees make more food in winter than in summer.', false, 'In autumn, trees prepare to rest and stop making food.'],
      ['Yellow and orange colors are hidden inside the leaves during summer.', true, 'When the green fades away, the hidden yellow and orange colors appear.'],
    ],
    mcqs: [
      ['What three things do trees use to make sugar in summer?', ['Sunlight, air, and water', 'Snow, wind, and rocks', 'Salt, sand, and clouds', 'Ice, grass, and mud'], 0, 'Trees use sunlight, air, and water to make sugar inside their leaves.'],
      ['What happens to days in autumn?', ['They become shorter and cooler', 'They stay hot and dark all day', 'They last twenty-four hours of sun', 'They have no wind'], 0, 'In autumn, days grow shorter and cooler.'],
    ],
  },
  {
    id: 'mat-reading-a1-12',
    title: 'How Honeybees Make Sweet Honey',
    topic: 'Science',
    durationMinutes: 9,
    summary: 'Follow a busy worker bee from garden flowers back to its hexagonal hive.',
    lessonBody:
      'On warm spring mornings, honeybees fly from flower to flower in gardens and parks. Each bee drinks sweet liquid called nectar from inside the petals and carries it back to the hive.\n\nInside the hive, worker bees place drops of nectar into tiny six-sided wax cells. They fan their wings quickly to dry out extra water. When the liquid turns thick and golden, the bees seal the cell with wax to store honey for winter food.',
    keyExamples: ['Honeybees drink sweet liquid called nectar.', 'They fan their wings to dry out extra water.'],
    vocab: [
      ['petal', 'noun', 'One of the colorful outer parts of a flower.', 'The bee lands gently on yellow flower petals.'],
      ['hive', 'noun', 'A home where bees live and store honey.', 'Bees fly back to their wooden hive before sunset.'],
    ],
    tf: [
      ['Bees store honey inside round glass jars.', false, 'They place nectar into tiny six-sided wax cells inside the hive.'],
      ['Bees fan their wings to remove extra water from nectar.', true, 'They fan their wings quickly to dry out extra water.'],
    ],
    mcqs: [
      ['What shape are the wax cells in a hive?', ['Six-sided', 'Triangular', 'Star-shaped', 'Square'], 0, 'Worker bees place drops into tiny six-sided wax cells.'],
      ['Why do bees store honey?', ['For winter food', 'To paint their wings', 'To feed garden birds', 'To build wooden boxes'], 0, 'They seal the cell to store honey for winter food.'],
    ],
  },
  {
    id: 'mat-reading-a1-13',
    title: 'Why the Ocean Water Tastes Salty',
    topic: 'Science',
    durationMinutes: 8,
    summary: 'Learn where sea salt comes from through rain, rivers, and sunlight.',
    lessonBody:
      'Have you ever tasted a drop of ocean water at the beach? Unlike lake or river water, sea water is very salty. The salt actually comes from rocks on land.\n\nWhen rain falls on mountains and fields, tiny amounts of minerals wash out of rocks into streams and rivers. Rivers carry this mineral water down into the ocean. When the sun warms the sea, pure water rises into the air as clouds, while the salt stays behind in the ocean.',
    keyExamples: ['Rivers carry mineral water down into the ocean.', 'Pure water rises as clouds while salt stays behind.'],
    vocab: [
      ['stream', 'noun', 'A small, narrow flow of water like a little river.', 'Clear mountain streams flow into larger rivers.'],
      ['mineral', 'noun', 'A natural solid substance found in rocks and earth.', 'Rain washes tiny minerals out of rocks.'],
    ],
    tf: [
      ['Ocean salt originally comes from rocks on land.', true, 'Rain washes minerals from rocks into rivers that reach the ocean.'],
      ['When sunlight warms the ocean, salt rises into the clouds.', false, 'Pure water rises into the air as clouds, while salt stays behind.'],
    ],
    mcqs: [
      ['How do minerals travel from mountains to the sea?', ['In streams and rivers', 'Carried by desert winds only', 'Inside ocean fish', 'In snowmen'], 0, 'Streams and rivers carry mineral water into the ocean.'],
      ['Why are lakes usually fresh while oceans are salty?', ['Oceans collect minerals over time as pure water evaporates', 'Fish add salt to oceans', 'Lakes never receive rain', 'Sun never shines on lakes'], 0, 'Pure water rises as clouds while salt remains in the ocean.'],
    ],
  },
  {
    id: 'mat-reading-a1-14',
    title: 'The Eight Planets Around Our Sun',
    topic: 'Science',
    durationMinutes: 9,
    summary: 'Take a simple tour of the solar system from rocky Mercury to windy Neptune.',
    lessonBody:
      'Our Earth is one of eight planets moving in circles around the Sun. The four inner planets—Mercury, Venus, Earth, and Mars—are made mostly of rock. Mars is often called the Red Planet because of rusty red dust on its ground.\n\nFarther out from the Sun sit four giant planets: Jupiter, Saturn, Uranus, and Neptune. Jupiter is the largest planet in our solar system, and Saturn is famous for its wide, bright rings made of ice and rock.',
    keyExamples: ['Eight planets move around the Sun.', 'Saturn is famous for its rings of ice and rock.'],
    vocab: [
      ['giant', 'adjective', 'Extremely big.', 'Jupiter is a giant planet made mostly of gas.'],
      ['dust', 'noun', 'Very fine dry powder on the ground.', 'Red dust covers the surface of Mars.'],
    ],
    tf: [
      ['Earth is the largest planet in our solar system.', false, 'Jupiter is the largest planet in our solar system.'],
      ['The four inner planets are made mostly of rock.', true, 'Mercury, Venus, Earth, and Mars are made mostly of rock.'],
    ],
    mcqs: [
      ['Why is Mars called the Red Planet?', ['It has rusty red dust on its ground', 'It is the hottest star', 'It is made of red glass', 'It has red ice rings'], 0, 'Mars has rusty red dust on its ground.'],
      ['What are Saturn’s rings made of?', ['Ice and rock', 'Green leaves', 'Liquid water', 'Gold coins'], 0, 'Saturn’s wide rings are made of ice and rock.'],
    ],
  },
  {
    id: 'mat-reading-a1-15',
    title: 'How Magnets Pull and Push',
    topic: 'Science',
    durationMinutes: 8,
    summary: 'Explore simple everyday magnets on fridge doors, trains, and compass needles.',
    lessonBody:
      'Most kitchens have colorful magnets holding shopping lists on the refrigerator door. A magnet has an invisible force that pulls objects made of iron or steel. However, magnets do not stick to wood, paper, or glass.\n\nEvery magnet has two ends called a north pole and a south pole. If you hold a north pole near a south pole, they snap together tightly. If you push two north poles together, they push away from each other.',
    keyExamples: ['A magnet pulls objects made of iron or steel.', 'Opposite poles pull together while matching poles push away.'],
    vocab: [
      ['invisible', 'adjective', 'Impossible to see with your eyes.', 'Gravity and magnetism are invisible forces.'],
      ['snap', 'verb', 'To move together quickly with a sharp click.', 'The two magnets snap together tightly.'],
    ],
    tf: [
      ['Magnets stick strongly to wooden spoons and paper notebooks.', false, 'Magnets pull iron or steel, not wood, paper, or glass.'],
      ['Two north poles push away from each other.', true, 'If you push two north poles together, they push apart.'],
    ],
    mcqs: [
      ['What materials does a magnet pull?', ['Iron and steel', 'Wood and paper', 'Glass and wool', 'Plastic and cloth'], 0, 'Magnets pull objects made of iron or steel.'],
      ['What happens when a north pole meets a south pole?', ['They snap together', 'They melt', 'They push away', 'They change color'], 0, 'A north pole and a south pole snap together tightly.'],
    ],
  },
  {
    id: 'mat-reading-a1-16',
    title: 'A Reading Corner in Every Classroom',
    topic: 'Education',
    durationMinutes: 8,
    summary: 'See how soft pillows and picture books help young students love reading at school.',
    lessonBody:
      'In Ms. Kim’s primary classroom, one sunny corner has a blue rug, four soft pillows, and low wooden bookshelves. Students call it the Quiet Reading Nook. Every afternoon after math class, children pick any book they like for fifteen minutes.\n\nSome students read comic stories, while others choose books about dinosaurs or space. Because nobody grades them during reading nook time, even shy readers feel relaxed and look forward to turning pages.',
    keyExamples: ['Students pick any book they like for fifteen minutes.', 'Even shy readers feel relaxed in the corner.'],
    vocab: [
      ['rug', 'noun', 'A thick woven mat covering part of a floor.', 'The children sit on a soft blue rug.'],
      ['relaxed', 'adjective', 'Calm and free from worry or stress.', 'Students feel relaxed when reading for fun.'],
    ],
    tf: [
      ['Students must take a difficult spelling test during reading nook time.', false, 'Nobody grades them during reading nook time.'],
      ['The reading corner is used every afternoon after math class.', true, 'Every afternoon after math class, children read for fifteen minutes.'],
    ],
    mcqs: [
      ['How long do the children read in the nook each afternoon?', ['Fifteen minutes', 'One hour', 'Five minutes', 'Two hours'], 0, 'They read for fifteen minutes every afternoon.'],
      ['Where are the books kept?', ['On low wooden bookshelves', 'Inside locked metal cabinets', 'In the school gym', 'Under the teacher’s car'], 0, 'Books are placed on low wooden bookshelves so students can reach them.'],
    ],
  },
  {
    id: 'mat-reading-a1-17',
    title: 'Studying Words with Picture Flashcards',
    topic: 'Education',
    durationMinutes: 8,
    summary: 'Try a simple paper card method for remembering twenty new English words each week.',
    lessonBody:
      'Tariq is learning English in evening classes. Instead of reading long word lists, he cuts small white paper cards. On the front of each card, he draws a quick picture or writes the word in English.\n\nOn the back, he writes one short example sentence. Tariq keeps ten cards in his jacket pocket. While waiting in line at the grocery store or riding the train, he pulls out three cards and tests himself out loud.',
    keyExamples: ['On the back, he writes one short example sentence.', 'He tests himself while waiting in line.'],
    vocab: [
      ['list', 'noun', 'Words or items written one after another.', 'Long word lists are harder to remember than short cards.'],
      ['pocket', 'noun', 'A small bag sewn into clothes for holding things.', 'He carries ten flashcards in his jacket pocket.'],
    ],
    tf: [
      ['Tariq puts twenty long paragraphs on each small card.', false, 'He puts a drawing or word on the front and one short sentence on the back.'],
      ['Tariq practices his flashcards during short breaks in his day.', true, 'He practices while waiting in line or riding the train.'],
    ],
    mcqs: [
      ['What does Tariq write on the back of each flashcard?', ['One short example sentence', 'His home address', 'A math problem', 'Nothing at all'], 0, 'On the back, he writes one short example sentence.'],
      ['Where does Tariq keep his ten cards?', ['In his jacket pocket', 'Inside his shoe', 'Under his kitchen sink', 'At the train station'], 0, 'He keeps ten cards in his jacket pocket.'],
    ],
  },
  {
    id: 'mat-reading-a1-18',
    title: 'School Garden Club on Wednesday Afternoons',
    topic: 'Education',
    durationMinutes: 9,
    summary: 'Read how middle school students grow fresh tomatoes and herbs after school.',
    lessonBody:
      'Every Wednesday at three o’clock, twelve students meet behind Oakwood School to water their garden boxes. They wear old sneakers and cotton gloves while pulling weeds and checking soil.\n\nIn spring, the club plants seeds for cherry tomatoes, basil, and sweet peas. Their science teacher helps them measure how tall each plant grows every week. In June, the students wash the ripe tomatoes and share a fresh salad with the school cafeteria.',
    keyExamples: ['Students wear old sneakers and cotton gloves.', 'They measure how tall each plant grows every week.'],
    vocab: [
      ['weed', 'noun', 'A wild plant growing where it is not wanted.', 'The students pull weeds from around the tomato stems.'],
      ['ripe', 'adjective', 'Fully grown and ready to eat.', 'Red, ripe tomatoes taste sweet in June.'],
    ],
    tf: [
      ['The garden club meets on Wednesday afternoons.', true, 'Every Wednesday at three o’clock, twelve students meet.'],
      ['The students throw all the tomatoes away in June.', false, 'They wash the ripe tomatoes and share a fresh salad.'],
    ],
    mcqs: [
      ['Which teacher helps the students measure plant growth?', ['Their science teacher', 'Their music teacher', 'Their gym coach', 'The bus driver'], 0, 'Their science teacher helps them measure each plant every week.'],
      ['What three plants does the club grow in spring?', ['Cherry tomatoes, basil, and sweet peas', 'Apples, lemons, and rice', 'Corn, wheat, and coffee', 'Cacti, bamboo, and oak trees'], 0, 'The club plants seeds for cherry tomatoes, basil, and sweet peas.'],
    ],
  },
  {
    id: 'mat-reading-a1-19',
    title: 'Learning Music Together in Choir Practice',
    topic: 'Education',
    durationMinutes: 8,
    summary: 'Discover why singing in a group builds listening skills and friendships at school.',
    lessonBody:
      'Every Tuesday morning, thirty students gather in the music room before first period. They stand in three curved rows facing Mr. Green at the piano. First, everyone stretches their shoulders and sings warm-up notes together.\n\nWhen they practice a new song, each group learns a different melody line. Students have to listen closely to their neighbors so all voices blend smoothly. After concerts, many shy newcomers say choir helped them make their first friends.',
    keyExamples: ['Everyone stretches and sings warm-up notes together.', 'Students listen closely so all voices blend smoothly.'],
    vocab: [
      ['gather', 'verb', 'To come together in one place as a group.', 'Thirty students gather in the music room on Tuesday.'],
      ['blend', 'verb', 'To mix smoothly together.', 'Listen to the person next to you so your voices blend.'],
    ],
    tf: [
      ['Students sing warm-up notes at the start of practice.', true, 'First, everyone stretches and sings warm-up notes together.'],
      ['Choir members must never listen to other singers.', false, 'They have to listen closely to their neighbors so voices blend.'],
    ],
    mcqs: [
      ['What instrument does Mr. Green play during practice?', ['The piano', 'The drums', 'The trumpet', 'The violin'], 0, 'Mr. Green sits at the piano.'],
      ['How does choir help new students?', ['It helps them make their first friends', 'It replaces math homework', 'It gives them free bus rides', 'It teaches computer coding'], 0, 'Shy newcomers say choir helped them make their first friends.'],
    ],
  },
  {
    id: 'mat-reading-a1-20',
    title: 'Using Timers for Short Homework Blocks',
    topic: 'Education',
    durationMinutes: 8,
    summary: 'See how a twenty-minute kitchen timer makes afternoon homework feel easy.',
    lessonBody:
      'When Sofia brings home lots of math and reading homework, staring at a big pile makes her tired. Her older brother showed her a simple trick using a small round kitchen timer.\n\nSofia turns the dial to twenty minutes and closes her bedroom door. During those twenty minutes, she focuses only on one page without checking messages. When the bell rings, she stands up for a five-minute water and stretch break. Three short blocks finish her homework smoothly.',
    keyExamples: ['She focuses on one page for twenty minutes.', 'When the bell rings, she takes a five-minute break.'],
    vocab: [
      ['pile', 'noun', 'A group of things placed one on top of another.', 'There was a neat pile of books on her desk.'],
      ['focus', 'verb', 'To give full attention to one task.', 'Focus on one page until the timer rings.'],
    ],
    tf: [
      ['Sofia works for three straight hours with zero breaks.', false, 'She works in twenty-minute blocks with five-minute breaks.'],
      ['During a work block, Sofia avoids checking phone messages.', true, 'She focuses on one page without checking messages.'],
    ],
    mcqs: [
      ['How long is each homework block?', ['Twenty minutes', 'Forty-five minutes', 'Ten minutes', 'One hour'], 0, 'Sofia sets the timer to twenty minutes.'],
      ['Who taught Sofia this study trick?', ['Her older brother', 'Her soccer coach', 'Her dentist', 'Her bus driver'], 0, 'Her older brother showed her the kitchen timer trick.'],
    ],
  },
  {
    id: 'mat-reading-a1-21',
    title: 'How a Good Night of Sleep Helps Your Mood',
    topic: 'Psychology',
    durationMinutes: 8,
    summary: 'Learn why turning off bright screens early helps kids and adults wake up cheerful.',
    lessonBody:
      'Have you ever felt grumpy after staying up too late? Your brain works hard all day remembering names, solving problems, and listening to people. At night, deep sleep cleans up tired feelings and stores new memories.\n\nDoctors say turning off phones and TVs thirty minutes before bed helps the brain slow down. Reading a calm book or drinking warm chamomile tea tells your body it is time to rest. After eight hours of sleep, mornings feel much brighter.',
    keyExamples: ['Deep sleep stores new memories at night.', 'Turning off phones thirty minutes before bed helps you rest.'],
    vocab: [
      ['grumpy', 'adjective', 'Easily annoyed or in a bad mood.', 'Lack of sleep often makes people feel grumpy.'],
      ['memory', 'noun', 'Something remembered from the past.', 'Sleep helps your brain keep strong memories.'],
    ],
    tf: [
      ['Watching bright phone screens right before sleep helps most brains slow down.', false, 'Turning off screens thirty minutes before bed helps the brain slow down.'],
      ['Good sleep helps store new memories.', true, 'At night, deep sleep cleans up tired feelings and stores new memories.'],
    ],
    mcqs: [
      ['How many minutes before bed should you turn off phones?', ['Thirty minutes', 'Two minutes', 'Five hours', 'One second'], 0, 'Doctors recommend turning off screens thirty minutes before bed.'],
      ['What warm drink is mentioned as calming before sleep?', ['Chamomile tea', 'Iced coffee', 'Orange soda', 'Hot chocolate with chili'], 0, 'Drinking warm chamomile tea helps signal rest time.'],
    ],
  },
  {
    id: 'mat-reading-a1-22',
    title: 'Taking Three Deep Breaths When Nervous',
    topic: 'Psychology',
    durationMinutes: 8,
    summary: 'Practice a quick, calm breathing habit before speaking in front of a class.',
    lessonBody:
      'Even confident speakers feel butterflies in their stomach before giving a talk. When Maya gets nervous before her English presentation, her heart beats fast and her hands feel cold.\n\nHer teacher taught her a quiet trick called box breathing. Maya slowly breathes in through her nose while counting to four, holds for two seconds, and breathes out slowly. After just three deep breaths, her shoulders drop and her voice sounds steady and clear.',
    keyExamples: ['Her heart beats fast before a presentation.', 'After three deep breaths, her voice sounds steady.'],
    vocab: [
      ['nervous', 'adjective', 'Worried or slightly afraid about what might happen.', 'Many people feel nervous before speaking in public.'],
      ['steady', 'adjective', 'Calm, even, and not shaking.', 'Her voice was steady throughout the talk.'],
    ],
    tf: [
      ['Only beginners ever feel nervous before speaking.', false, 'Even confident speakers can feel nervous before a talk.'],
      ['Slow breathing helps relax Maya’s shoulders and steady her voice.', true, 'After three deep breaths, her shoulders drop and her voice sounds steady.'],
    ],
    mcqs: [
      ['How long does Maya count while breathing in?', ['Four', 'Ten', 'Twenty', 'One'], 0, 'She breathes in slowly while counting to four.'],
      ['How many deep breaths calm Maya down?', ['Three', 'Fifty', 'One hundred', 'Twelve'], 0, 'After three deep breaths, she feels steady.'],
    ],
  },
  {
    id: 'mat-reading-a1-23',
    title: 'Writing Down Three Good Things Each Evening',
    topic: 'Psychology',
    durationMinutes: 9,
    summary: 'Discover how keeping a tiny gratitude notebook brings calm happiness before bed.',
    lessonBody:
      'Every night before turning off his lamp, Omar opens a small green notebook beside his bed. He spends just two minutes writing three good things that happened that day. Some days are big, like passing a test, while most are small.\n\nLast Tuesday, he wrote: "1. Sunny walk at lunch. 2. Funny joke from my coworker. 3. Warm pasta for dinner." Looking for small happy moments teaches Omar’s mind to notice good things even on busy days.',
    keyExamples: ['He spends two minutes writing three good things.', 'Notice small happy moments even on busy days.'],
    vocab: [
      ['notebook', 'noun', 'A small book of blank or lined pages for writing.', 'Omar keeps a small green notebook by his bed.'],
      ['notice', 'verb', 'To see or pay attention to something.', 'You start to notice small joys every afternoon.'],
    ],
    tf: [
      ['Omar only writes down huge, expensive events.', false, 'Most entries are small moments like a sunny walk or a funny joke.'],
      ['Writing takes Omar about two minutes each night.', true, 'He spends just two minutes writing before turning off his lamp.'],
    ],
    mcqs: [
      ['Where does Omar keep his green notebook?', ['Beside his bed', 'In his car', 'At the gym', 'At the post office'], 0, 'He keeps it beside his bed.'],
      ['What was item number two on Tuesday?', ['A funny joke from his coworker', 'Winning a gold medal', 'Buying a house', 'Seeing a rainbow'], 0, 'Item two was a funny joke from his coworker.'],
    ],
  },
  {
    id: 'mat-reading-a1-24',
    title: 'Smiling and Greeting Neighbors Builds Trust',
    topic: 'Psychology',
    durationMinutes: 8,
    summary: 'See how a simple "hello" in the elevator makes city buildings feel warmer.',
    lessonBody:
      'In tall apartment buildings, people often look down at their shoes or phones inside the elevator. Everyone stays quiet, and nobody knows the person living right next door.\n\nOne week, Elena decided to say a friendly "Good morning!" whenever someone stepped into the elevator. At first, people looked surprised, yet almost everyone smiled back. Soon neighbors began holding doors open and chatting about the weather. One tiny greeting made the whole building feel safer and happier.',
    keyExamples: ['People often look down at their phones in elevators.', 'One tiny greeting made the building feel warmer.'],
    vocab: [
      ['elevator', 'noun', 'A moving box that carries people up and down floors.', 'She said hello inside the elevator every morning.'],
      ['greeting', 'noun', 'Polite words said when meeting someone, like hello.', 'A warm greeting starts the day well.'],
    ],
    tf: [
      ['Nobody ever smiled back when Elena said good morning.', false, 'Almost everyone smiled back at her greeting.'],
      ['Saying hello helped neighbors start friendly chats.', true, 'Soon neighbors held doors open and chatted about the weather.'],
    ],
    mcqs: [
      ['What did neighbors do inside the elevator before Elena spoke?', ['Looked down quietly at shoes or phones', 'Sang songs together', 'Shared breakfast', 'Played board games'], 0, 'They stayed quiet looking at their shoes or phones.'],
      ['What did Elena say to neighbors?', ['Good morning!', 'Where is your passport?', 'Do not speak!', 'Be quiet!'], 0, 'She said a friendly "Good morning!"'],
    ],
  },
  {
    id: 'mat-reading-a1-25',
    title: 'Why Short Walks Clear a Busy Mind',
    topic: 'Psychology',
    durationMinutes: 8,
    summary: 'Read how stepping outside for ten minutes refreshes focus during a long afternoon.',
    lessonBody:
      'When David sits at his desk for hours, his thoughts often feel slow and tangled. Sometimes he reads the same sentence four times without understanding it. Instead of drinking another coffee, he puts on his coat and steps outside.\n\nDavid walks slowly around one sunny park block without headphones. He watches dogs run and listens to wind in the trees. When he sits back down ten minutes later, fresh ideas come quickly and his head feels light again.',
    keyExamples: ['He steps outside without headphones for ten minutes.', 'Fresh ideas come quickly after a short walk.'],
    vocab: [
      ['tangled', 'adjective', 'Mixed up or confused.', 'Tired thoughts can feel tangled after long desk work.'],
      ['refresh', 'verb', 'To make someone feel energetic and clear again.', 'Cool air helps refresh your mind.'],
    ],
    tf: [
      ['David listens to loud rock music during his ten-minute walk.', false, 'He walks without headphones and listens to wind in the trees.'],
      ['A ten-minute outdoor walk helps David think more clearly.', true, 'When he returns, fresh ideas come quickly.'],
    ],
    mcqs: [
      ['What does David do instead of drinking more coffee?', ['Takes a ten-minute walk outdoors', 'Takes a two-hour nap', 'Watches television', 'Buys candy'], 0, 'He puts on his coat and walks around a park block.'],
      ['Where does David walk?', ['Around a sunny park block', 'Inside a dark basement', 'Along a busy highway', 'At an airport'], 0, 'He walks around one sunny park block.'],
    ],
  },
  {
    id: 'mat-reading-a1-26',
    title: 'Free Little Libraries on Quiet Streets',
    topic: 'Society',
    durationMinutes: 9,
    summary: 'Discover tiny wooden book boxes where neighbors trade stories for free.',
    lessonBody:
      'On many quiet neighborhood sidewalks, you might spot a tiny wooden house standing on a post. Inside the glass door, there are twenty or thirty colorful books instead of letters. People call it a Little Free Library.\n\nThe rule is simple: take a book you want to read, or leave a book you already finished. No library card or money is needed. Children pick up picture books after school, and neighbors discover exciting new stories every week.',
    keyExamples: ['Take a book or leave a book for free.', 'No library card or money is needed.'],
    vocab: [
      ['spot', 'verb', 'To notice or see something suddenly.', 'You can spot a Little Free Library on Elm Street.'],
      ['trade', 'verb', 'To exchange one thing for another.', 'Neighbors trade cookbooks and mystery novels.'],
    ],
    tf: [
      ['You must pay two dollars for every book in a Little Free Library.', false, 'No money or library card is needed.'],
      ['The wooden boxes hold about twenty or thirty books.', true, 'Inside the glass door, there are twenty or thirty colorful books.'],
    ],
    mcqs: [
      ['What is the rule of a Little Free Library?', ['Take a book or leave a book', 'Return books in one hour', 'Only teachers may open the door', 'Leave money inside the box'], 0, 'Take a book you want to read, or leave one you finished.'],
      ['What does a Little Free Library look like?', ['A tiny wooden house on a post with a glass door', 'A giant stone castle', 'A red metal truck', 'A glass bus stop'], 0, 'It looks like a tiny wooden house standing on a post.'],
    ],
  },
  {
    id: 'mat-reading-a1-27',
    title: 'Helping Elderly Neighbors Carry Groceries',
    topic: 'Society',
    durationMinutes: 8,
    summary: 'Read a warm story about teenagers volunteering to help older residents shop.',
    lessonBody:
      'Every Saturday morning, high school volunteers meet outside Mr. Chen’s apartment building. Many older neighbors find carrying heavy bags of milk, rice, and apples up the stairs very tiring.\n\nTwo students walk with each resident to the nearby store, help read small price tags, and carry the bags safely back inside. Afterward, they often sit in the lobby for ten minutes drinking tea and sharing family photos. Both the teens and the seniors say Saturday is their favorite morning.',
    keyExamples: ['Two students carry heavy grocery bags up the stairs.', 'Both teens and seniors enjoy Saturday mornings together.'],
    vocab: [
      ['volunteer', 'noun', 'A person who offers to help without being paid.', 'Student volunteers help neighbors every Saturday.'],
      ['lobby', 'noun', 'The shared entrance hall of an apartment building.', 'They chat together in the warm lobby.'],
    ],
    tf: [
      ['The teenagers charge fifty dollars an hour to help carry bags.', false, 'They are volunteers who help neighbors willingly.'],
      ['Students also help read small price tags at the store.', true, 'The text says they help read small price tags and carry bags back.'],
    ],
    mcqs: [
      ['When do the student volunteers help their neighbors?', ['Every Saturday morning', 'Every Tuesday night', 'Once a year', 'Only in December'], 0, 'They meet every Saturday morning.'],
      ['What do they often do afterward?', ['Drink tea and share photos in the lobby', 'Wash cars in the street', 'Paint the roof', 'Run a marathon'], 0, 'They sit in the lobby drinking tea and sharing photos.'],
    ],
  },
  {
    id: 'mat-reading-a1-28',
    title: 'Bike-Sharing Stations Around Town',
    topic: 'Society',
    durationMinutes: 9,
    summary: 'Learn how yellow city rental bikes help tourists and locals skip traffic.',
    lessonBody:
      'Across many big cities, rows of bright yellow bicycles wait in neat metal racks outside train stations and parks. Anyone can scan a phone app, unlock a bike, and ride across town in minutes.\n\nBike sharing is popular because riders do not need to worry about bike theft or flat tires at home. When you reach a museum or cafe, you simply push the bike into any open dock until it clicks locked. Short rides help keep city air cleaner too.',
    keyExamples: ['Anyone can unlock a bike with a phone app.', 'Push the bike into an open dock until it clicks locked.'],
    vocab: [
      ['rack', 'noun', 'A metal frame used to hold bicycles.', 'Twenty yellow bikes sit in the metal rack.'],
      ['dock', 'noun', 'A parking slot where a shared bicycle locks.', 'Return the bicycle to any empty dock near your cafe.'],
    ],
    tf: [
      ['You must always return a shared bike to the exact same station where you picked it up.', false, 'You push it into any open dock when you reach your stop.'],
      ['Bike sharing helps reduce car traffic and keeps city air cleaner.', true, 'Short bike rides help keep city air cleaner.'],
    ],
    mcqs: [
      ['Where are bike stations often placed?', ['Outside train stations and parks', 'Inside bedrooms', 'On mountain tops only', 'Under oceans'], 0, 'Rows wait outside train stations and parks.'],
      ['How do riders unlock a shared bike?', ['By scanning a phone app', 'With a golden key from the mayor', 'By whistling loudly', 'With a passport'], 0, 'Riders scan a phone app to unlock a bike.'],
    ],
  },
  {
    id: 'mat-reading-a1-29',
    title: 'Planting Flowers Along a City Street',
    topic: 'Environment',
    durationMinutes: 8,
    summary: 'Read how families turned empty dirt tree boxes into colorful bee-friendly gardens.',
    lessonBody:
      'Outside our subway station, ten street trees grew inside small squares of dry, dusty dirt. Litter often blew into the corners, and the street looked gray.\n\nOne warm April morning, twenty neighbors brought shovels, fresh soil, and purple lavender plants. Children helped water every square with blue watering cans. By June, bright purple and yellow flowers bloomed around every tree, and butterflies returned to the busy street.',
    keyExamples: ['Twenty neighbors brought fresh soil and lavender plants.', 'Butterflies returned to the busy street in June.'],
    vocab: [
      ['litter', 'noun', 'Trash left lying on the ground outdoors.', 'Putting flowers in tree boxes stopped litter from gathering.'],
      ['bloom', 'verb', 'To open up into colorful flowers.', 'Lavender flowers bloom brightly in early summer.'],
    ],
    tf: [
      ['Only city workers were allowed to plant the flowers.', false, 'Twenty neighbors and children worked together on an April morning.'],
      ['Purple and yellow flowers attracted butterflies back to the street.', true, 'By June, flowers bloomed and butterflies returned.'],
    ],
    mcqs: [
      ['When did the neighbors plant the flowers?', ['One warm April morning', 'In snowy January', 'At midnight in October', 'On Christmas Day'], 0, 'They planted on a warm April morning.'],
      ['What did the children use to water the new plants?', ['Blue watering cans', 'Fire hoses', 'Buckets of paint', 'Paper cups'], 0, 'Children watered each square with blue watering cans.'],
    ],
  },
  {
    id: 'mat-reading-a1-30',
    title: 'Carrying a Reusable Water Bottle Every Day',
    topic: 'Environment',
    durationMinutes: 8,
    summary: 'See how one simple metal bottle cuts plastic waste at school and the gym.',
    lessonBody:
      'Every time you buy a cold bottle of water at a corner shop, a plastic bottle ends up in the trash or recycling bin an hour later. Multiply that by millions of people, and plastic waste grows huge.\n\nMany students now carry a stainless-steel bottle in their backpack. Schools and train stations offer free cold water fountains for quick refills. One metal bottle stays cold all afternoon, saves money every week, and replaces hundreds of single-use plastic bottles a year.',
    keyExamples: ['Schools offer free cold water fountains for refills.', 'One metal bottle replaces hundreds of plastic bottles a year.'],
    vocab: [
      ['refill', 'noun / verb', 'Filling an empty bottle or cup again.', 'You can get a free cold refill near the gym.'],
      ['reusable', 'adjective', 'Made to be washed and used many times.', 'Bring a reusable bottle instead of buying plastic ones.'],
    ],
    tf: [
      ['Reusable steel bottles must be thrown away after one week.', false, 'One metal bottle replaces hundreds of single-use bottles over a year.'],
      ['Carrying your own water bottle helps save money as well as cut plastic waste.', true, 'The final sentence says it saves money and replaces hundreds of plastic bottles.'],
    ],
    mcqs: [
      ['Where can students refill reusable bottles for free?', ['At school and train station water fountains', 'Only in luxury hotels', 'At gas pumps', 'At shoe stores'], 0, 'Schools and train stations offer free cold water fountains.'],
      ['What benefit does a stainless-steel bottle have?', ['It keeps water cold all afternoon', 'It disappears after drinking', 'It makes water taste salty', 'It breaks easily'], 0, 'One metal bottle stays cold all afternoon.'],
    ],
  },
];

export const A1_READINGS: SeedMaterialInput[] = expandReadingSpecs('A1', A1_SPECS);
