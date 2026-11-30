import { SeedMaterialInput } from '../curriculumSeed';
import { CompactReadingSpec, expandReadingSpecs } from './a1Readings';

const A2_SPECS: CompactReadingSpec[] = [
  {
    id: 'mat-reading-a2-environment',
    title: 'Pocket Forests: Cooling Concrete Cities',
    topic: 'Environment',
    durationMinutes: 12,
    defaultAccent: 'en-GB',
    summary: 'Discover how tiny dense urban forests planted on small city lots lower street heat and bring back songbirds.',
    lessonBody:
      'Big city parks are wonderful, yet many crowded neighborhoods do not have enough space for a large park. In response, community groups in Europe, Asia, and North America are planting "pocket forests"—miniature woodlands often no larger than a tennis court.\n\nInstead of planting just one type of tree in neat rows, volunteers plant dozens of native shrubs and trees close together. Because the young trees compete gently for sunlight, they grow surprisingly fast. Within three years, a pocket forest creates deep shade, absorbs heavy rainwater during storms, and cools nearby sidewalks by several degrees during summer heatwaves.',
    keyExamples: [
      'Volunteers plant dozens of native shrubs and trees close together.',
      'Within three years, a pocket forest cools nearby sidewalks by several degrees.',
    ],
    vocab: [
      ['native', 'adjective', 'Naturally belonging to or growing in a particular region.', 'Native plants need less extra water because they match the local climate.'],
      ['absorb', 'verb', 'To take in or soak up liquid, heat, or energy.', 'Healthy soil and tree roots absorb heavy rainwater.'],
      ['heatwave', 'noun', 'A period of unusually hot weather lasting several days or weeks.', 'Tree shade protects pedestrians during summer heatwaves.'],
    ],
    tf: [
      ['Pocket forests require several square miles of open countryside.', false, 'The passage explains they are miniature woodlands often no larger than a tennis court.'],
      ['Pocket forests help soak up heavy rainwater during storms.', true, 'Within three years, a pocket forest absorbs heavy rainwater and cools sidewalks.'],
    ],
    mcqs: [
      ['Why do young trees in a pocket forest grow so quickly?', ['Planting diverse native species close together creates healthy competition for sunlight', 'Workers water them with heated water every hour', 'Only one single fast-growing tree species is planted', 'They are grown indoors inside glass buildings'], 0, 'Because dozens of native trees and shrubs are planted close together, they compete gently for sunlight and grow quickly.'],
      ['How large is a typical pocket forest?', ['About the size of a tennis court', 'As big as a national park', 'Ten miles wide', 'Smaller than a windowsill flower pot'], 0, 'The text compares their size to a tennis court.'],
    ],
  },
  {
    id: 'mat-reading-a2-02',
    title: 'Solar Lamps Brighten Rural Night Study',
    topic: 'Environment',
    durationMinutes: 10,
    summary: 'Read how affordable solar lanterns are replacing smoky kerosene lamps in mountain villages.',
    lessonBody:
      'In villages without electricity lines, families used to light kerosene lamps when darkness fell. Those small oil lamps gave off dim yellow light and heavy smoke that made people cough and stung students’ eyes during evening homework.\n\nNow, small solar lanterns charge quietly on sunny rooftops all afternoon. After sunset, one lantern provides six hours of clear white light for reading or cooking. Families also save money every week because sunlight is completely free, and the air inside kitchens stays fresh.',
    keyExamples: ['Solar lanterns charge quietly on sunny rooftops.', 'One lantern provides six hours of clear white light.'],
    vocab: [
      ['dim', 'adjective', 'Not bright; weak and hard to see by.', 'Reading under a dim lamp can tire your eyes.'],
      ['affordable', 'adjective', 'Reasonably priced so ordinary people can buy it.', 'Solar lanterns have become much more affordable recently.'],
    ],
    tf: [
      ['Kerosene lamps gave off clean air with no smoke.', false, 'Kerosene lamps gave off heavy smoke that made people cough.'],
      ['One charged solar lantern provides about six hours of bright light.', true, 'The passage notes six hours of clear white light after sunset.'],
    ],
    mcqs: [
      ['Where do the lanterns charge during the day?', ['On sunny rooftops', 'Inside dark cupboards', 'Under cold rivers', 'Inside wood stoves'], 0, 'They charge quietly on sunny rooftops all afternoon.'],
      ['Why do families save money with solar lanterns?', ['Because sunlight is free instead of buying kerosene', 'Because the lanterns grow food', 'Because students skip homework', 'Because shops pay them to read'], 0, 'Families save money every week because sunlight is free.'],
    ],
  },
  {
    id: 'mat-reading-a2-03',
    title: 'Repair Cafes Fix Broken Toasters and Bikes',
    topic: 'Environment',
    durationMinutes: 11,
    summary: 'See how neighborhood volunteers help neighbors mend broken appliances instead of throwing them away.',
    lessonBody:
      'When a toaster stops heating or a jacket zipper breaks, many people assume it is cheaper to buy a brand-new item than fix the old one. Every first Saturday of the month, a neighborhood Repair Cafe opens inside our community hall to change that habit.\n\nVolunteer mechanics, tailors, and electricians bring toolboxes and spare parts. Visitors sit beside them with a cup of tea and watch how to replace a plug, tighten a loose bicycle brake, or sew on a button. Most repairs take twenty minutes and keep useful items out of landfills.',
    keyExamples: ['Volunteer electricians and tailors bring spare parts.', 'Most repairs keep useful items out of landfills.'],
    vocab: [
      ['landfill', 'noun', 'A site where garbage is buried underground.', 'Fixing broken goods keeps heavy metal out of landfills.'],
      ['spare', 'adjective', 'Extra; kept ready in case something breaks.', 'Keep a spare button inside your coat lining.'],
    ],
    tf: [
      ['Visitors at the Repair Cafe leave their items and are not allowed to watch.', false, 'Visitors sit beside volunteers and learn how repairs work.'],
      ['The Repair Cafe opens once a month on the first Saturday.', true, 'Every first Saturday of the month, it opens inside the community hall.'],
    ],
    mcqs: [
      ['How long do most repairs take?', ['About twenty minutes', 'Three full days', 'Two weeks', 'Four hours'], 0, 'Most repairs take twenty minutes.'],
      ['Who performs the repairs at the community hall?', ['Volunteer mechanics, tailors, and electricians', 'Paid factory robots', 'Store cashiers', 'Bus drivers'], 0, 'Volunteer mechanics, tailors, and electricians help visitors.'],
    ],
  },
  {
    id: 'mat-reading-a2-04',
    title: 'Collecting Rainwater in Backyard Barrels',
    topic: 'Environment',
    durationMinutes: 10,
    summary: 'Learn how simple gutter barrels keep summer vegetable gardens green during dry spells.',
    lessonBody:
      'During spring storms, gallons of clean rainwater pour off house roofs and rush straight down street drains. Yet by July, gardeners often turn on city hoses every evening to keep thirsty tomatoes and roses alive.\n\nInstalling a covered rain barrel beneath a roof gutter solves both problems at once. A single heavy rainstorm fills a two-hundred-liter barrel in under an hour. Because rainwater has no added chlorine, garden plants grow greener, and homeowners cut their outdoor water bills in half.',
    keyExamples: ['A single heavy rainstorm fills a two-hundred-liter barrel.', 'Rainwater has no added chlorine for plants.'],
    vocab: [
      ['gutter', 'noun', 'A narrow channel along a roof edge that catches rain.', 'Water flows from the roof gutter into the barrel.'],
      ['dry spell', 'noun phrase', 'A short period of weeks with little or no rain.', 'Stored rainwater keeps flowers alive during dry spells.'],
    ],
    tf: [
      ['Rain barrels fill slowly over six months of storms.', false, 'One heavy rainstorm can fill a barrel in under an hour.'],
      ['Gardeners save money on water bills by collecting rainwater.', true, 'Homeowners cut their outdoor water bills in half.'],
    ],
    mcqs: [
      ['Where is the rain barrel placed?', ['Beneath a roof gutter', 'Inside the living room', 'On top of a chimney', 'Under the street'], 0, 'It sits beneath a roof gutter.'],
      ['Why do plants grow especially well with rainwater?', ['It contains no added chlorine', 'It is always boiling hot', 'It is full of soap', 'It tastes sweet'], 0, 'Rainwater has no added chlorine like tap water often does.'],
    ],
  },
  {
    id: 'mat-reading-a2-05',
    title: 'Sea Turtles Return to Quiet Dark Beaches',
    topic: 'Environment',
    durationMinutes: 11,
    summary: 'Discover why coastal towns dim beachfront streetlights during summer nesting season.',
    lessonBody:
      'Every summer night, female sea turtles crawl onto sandy tropical beaches to dig nests and lay dozens of white eggs. When baby turtles hatch two months later, they instinctively crawl toward the brightest light they can see—which used to be moonlight reflecting on the ocean.\n\nUnfortunately, bright hotel windows and tall streetlamps often confuse the tiny hatchlings and pull them inland toward dangerous roads. Now coastal towns switch to low amber lights along the beach from May to October. Since making the change, thousands more baby turtles reach the waves safely.',
    keyExamples: ['Baby turtles crawl toward the brightest light.', 'Towns switch to low amber lights from May to October.'],
    vocab: [
      ['hatch', 'verb', 'To break out of an egg.', 'Baby sea turtles hatch about two months after eggs are laid.'],
      ['instinctively', 'adverb', 'Done naturally without having to think or learn.', 'Hatchlings instinctively head toward bright horizons.'],
    ],
    tf: [
      ['Bright hotel lights help guide baby turtles into the ocean.', false, 'Bright lights inland confuse hatchlings and pull them toward roads.'],
      ['Coastal towns use softer amber lights between May and October.', true, 'Towns switch to low amber lights from May to October.'],
    ],
    mcqs: [
      ['What natural light usually guides baby sea turtles to water?', ['Moonlight reflecting on the ocean', 'Campfires in the forest', 'Car headlights', 'Lighthouse sirens'], 0, 'They used to follow moonlight reflecting on the ocean.'],
      ['How long after eggs are laid do baby turtles hatch?', ['Two months later', 'Two days later', 'One year later', 'Twelve hours later'], 0, 'Baby turtles hatch two months later.'],
    ],
  },
  {
    id: 'mat-reading-a2-06',
    title: 'Voice Assistants Help Hands-Free Cooking',
    topic: 'Technology',
    durationMinutes: 10,
    summary: 'See how smart speakers set multiple timers and read recipes aloud when your hands are messy.',
    lessonBody:
      'Baking bread or kneading pizza dough makes your fingers sticky with flour and water. Picking up a phone to check the next recipe step or set an alarm leaves messy smudges across the glass screen.\n\nThat is why many home cooks keep a small voice speaker on a kitchen shelf. Without touching a button, you can ask it to set a twelve-minute pasta timer, convert cups into grams, or read out the next spice measurement. Cooking feels calmer when you never have to wash your hands just to check the clock.',
    keyExamples: ['Kneading dough leaves fingers sticky with flour.', 'You can ask a speaker to convert cups into grams.'],
    vocab: [
      ['smudge', 'noun', 'A blurry dirty mark left by fingers.', 'Flour left white smudges on the tablet screen.'],
      ['convert', 'verb', 'To change one unit or form into another.', 'The speaker quickly converts ounces into grams.'],
    ],
    tf: [
      ['You must tap the speaker screen three times to start a timer.', false, 'You can set timers hands-free by speaking without touching a button.'],
      ['Voice speakers can change recipe units like cups into grams.', true, 'You can ask it to convert cups into grams.'],
    ],
    mcqs: [
      ['Why is touching a phone annoying while baking bread?', ['Your fingers are sticky with flour and water', 'Phones cannot tell time', 'Kitchens have no air', 'Screens freeze in warm rooms'], 0, 'Baking makes fingers sticky, leaving smudges on screens.'],
      ['Which task is mentioned as useful on the kitchen speaker?', ['Setting a pasta timer and reading measurements', 'Washing dirty pans', 'Chopping onions', 'Peeling potatoes'], 0, 'It sets timers, converts units, and reads spice measurements.'],
    ],
  },
  {
    id: 'mat-reading-a2-07',
    title: 'Using Offline Maps When Traveling Abroad',
    topic: 'Technology',
    durationMinutes: 10,
    summary: 'Learn a smart travel habit that saves mobile data and keeps directions working underground.',
    lessonBody:
      'Getting lost in an unfamiliar city is frustrating, especially when your phone loses signal inside a deep subway station or outside your home country. Buying expensive international roaming data just to check street names can quickly raise your travel bill.\n\nBefore leaving the hotel Wi-Fi each morning, smart travelers download an offline city map onto their phone. Even in airplane mode, the phone’s GPS satellite signal still shows your blue dot moving along streets and parks. You can search restaurants, check walking routes, and save battery power all day.',
    keyExamples: ['Download an offline map before leaving hotel Wi-Fi.', 'GPS still works even when mobile data is turned off.'],
    vocab: [
      ['unfamiliar', 'adjective', 'New to you; not known before.', 'Maps are essential when walking in an unfamiliar city.'],
      ['roaming', 'noun', 'Using your phone network in another country.', 'International roaming data can be very expensive.'],
    ],
    tf: [
      ['GPS location dots stop working completely without Wi-Fi.', false, 'Even in airplane mode, GPS still shows your blue dot on offline maps.'],
      ['Offline maps help travelers save both mobile data and battery.', true, 'The text says you avoid expensive roaming and save battery power.'],
    ],
    mcqs: [
      ['When should travelers download their offline map?', ['While on hotel Wi-Fi before going out', 'After their phone battery dies', 'Only inside an airplane', 'At the end of the trip'], 0, 'Download it before leaving the hotel Wi-Fi each morning.'],
      ['What still works in airplane mode with an offline map?', ['Your blue GPS location dot and walking routes', 'Live video streaming', 'International phone calls', 'Sending large emails'], 0, 'The phone’s GPS signal shows your blue dot on streets and parks.'],
    ],
  },
  {
    id: 'mat-reading-a2-08',
    title: 'How Noise-Canceling Headphones Quiet Planes',
    topic: 'Technology',
    durationMinutes: 11,
    summary: 'Understand the simple sound-wave trick that lowers engine noise on buses and airplanes.',
    lessonBody:
      'Long train and airplane rides come with a constant low rumble from engines and wheels. Turning regular earbuds louder to cover up that roar can hurt your ears after a couple of hours.\n\nNoise-canceling headphones solve this in a clever way. Tiny microphones on the outside ear cups listen to steady background hums and create an exact opposite sound wave inside the ear cup. The two waves meet and erase each other before reaching your eardrum, letting you listen to calm podcasts at a gentle, safe volume.',
    keyExamples: ['Tiny microphones listen to steady background hums.', 'Opposite sound waves erase engine noise cleanly.'],
    vocab: [
      ['rumble', 'noun', 'A continuous deep, low sound.', 'Airplane passengers hear a steady engine rumble.'],
      ['erase', 'verb', 'To remove completely so nothing remains.', 'Opposite waves meet and erase background noise.'],
    ],
    tf: [
      ['Noise-canceling headphones work by turning the music up to maximum volume.', false, 'They create an opposite sound wave so you can listen at a gentle volume.'],
      ['Microphones on the outside of the headphones measure background noise.', true, 'Tiny microphones on the outside ear cups listen to background hums.'],
    ],
    mcqs: [
      ['Why is turning normal earbuds very loud risky on flights?', ['It can hurt your ears after a couple of hours', 'It drains airplane fuel', 'It breaks the tray table', 'It slows down the train'], 0, 'Turning regular earbuds louder to drown out roar can hurt your ears.'],
      ['What do noise-canceling headphones let listeners do safely?', ['Hear podcasts at a gentle, safe volume', 'Speak louder than the pilot', 'Hear through walls miles away', 'Charge phones faster'], 0, 'They let you listen at a gentle, safe volume.'],
    ],
  },
  {
    id: 'mat-reading-a2-09',
    title: 'Tap-to-Pay Cards Speed Up Morning Commutes',
    topic: 'Technology',
    durationMinutes: 10,
    summary: 'Read how contactless cards replaced paper tickets and coin machines at subway gates.',
    lessonBody:
      'Ten years ago, busy commuters often missed trains while standing in long lines to feed crumpled bills into ticket machines. Today, many metro systems let riders tap a bank card or phone directly against the glowing reader at the gate.\n\nA tiny radio chip inside the card talks to the gate in less than half a second. At the end of the day, the transit system adds up your trips and automatically gives you the cheapest daily pass price. Morning platforms move smoothly with far fewer bottlenecks.',
    keyExamples: ['A tiny chip talks to the gate in under half a second.', 'The system calculates the cheapest daily price automatically.'],
    vocab: [
      ['commuter', 'noun', 'Someone who travels regularly between home and work.', 'Morning commuters appreciate fast subway gates.'],
      ['bottleneck', 'noun', 'A place where movement slows down or gets crowded.', 'Slow ticket lines used to cause bottlenecks at stations.'],
    ],
    tf: [
      ['Contactless cards take about thirty seconds to open a gate.', false, 'The radio chip talks to the gate in less than half a second.'],
      ['Some transit systems calculate the best daily fare automatically.', true, 'The system adds up your trips and gives the cheapest daily pass price.'],
    ],
    mcqs: [
      ['Why did commuters used to miss trains ten years ago?', ['Waiting in lines at paper ticket machines', 'Gates were only open on weekends', 'Trains left without drivers', 'Stations had no clocks'], 0, 'People stood in long lines feeding bills into ticket machines.'],
      ['How does the card communicate with the gate reader?', ['Through a tiny radio chip inside the card', 'With a loud beep from the phone camera', 'By printing a receipt first', 'By typing a password'], 0, 'A tiny radio chip inside the card talks to the gate.'],
    ],
  },
  {
    id: 'mat-reading-a2-10',
    title: 'Weather Balloons Float High Above the Clouds',
    topic: 'Technology',
    durationMinutes: 11,
    summary: 'Discover how giant latex balloons measure wind and temperature high in the sky twice a day.',
    lessonBody:
      'Every morning and evening at hundreds of weather stations worldwide, scientists fill white balloons with light helium gas and release them into the sky. Hanging below each balloon is a small foam box packed with tiny sensors and a radio transmitter.\n\nAs the balloon rises higher than passenger airplanes, it measures temperature, air pressure, and wind speed through the clouds. The box radios live numbers back to computers on the ground. Those measurements help forecasters warn towns early before strong storms arrive.',
    keyExamples: ['Weather balloons rise higher than passenger airplanes.', 'Sensors radio live measurements back to ground computers.'],
    vocab: [
      ['sensor', 'noun', 'A small device that measures heat, light, or movement.', 'Temperature sensors sit inside the foam box.'],
      ['forecaster', 'noun', 'A person whose job is to predict the weather.', 'Forecasters study wind data before writing daily reports.'],
    ],
    tf: [
      ['Weather balloons are released only once a month during hurricanes.', false, 'They are released twice daily every morning and evening worldwide.'],
      ['The balloons carry a small box that sends live measurements by radio.', true, 'A foam box with sensors radios live numbers back to computers.'],
    ],
    mcqs: [
      ['What gas lifts the weather balloons into the sky?', ['Helium', 'Steam', 'Carbon dioxide', 'Smoke'], 0, 'Scientists fill white balloons with light helium gas.'],
      ['What three things do the balloon sensors measure?', ['Temperature, air pressure, and wind speed', 'Ocean depth, salt, and fish counts', 'Traffic speed, noise, and streetlights', 'Soil color, roots, and rain barrels'], 0, 'They measure temperature, air pressure, and wind speed.'],
    ],
  },
  {
    id: 'mat-reading-a2-11',
    title: 'Why Penguins Waddle Like Little Sailors',
    topic: 'Science',
    durationMinutes: 10,
    summary: 'Learn how a penguin’s side-to-side walk actually saves energy on icy ground.',
    lessonBody:
      'On land, penguins look clumsy as they rock left and right with short, stiff steps. People often laugh at their waddle, assuming it is an awkward way for a bird to walk across ice and snow.\n\nBiologists who studied emperor penguins on treadmills discovered something surprising. That rocking motion works like a gentle playground swing: each side-to-side tilt stores energy for the very next step. Waddling actually saves penguins about eighty percent of the effort it would take to walk straight and stiff.',
    keyExamples: ['Each side-to-side tilt stores energy for the next step.', 'Waddling saves penguins effort across long icy walks.'],
    vocab: [
      ['clumsy', 'adjective', 'Moving awkwardly and not smoothly.', 'Penguins look clumsy on ice, yet swim gracefully underwater.'],
      ['tilt', 'noun / verb', 'To lean slightly to one side.', 'Their sideways tilt helps push the next step forward.'],
    ],
    tf: [
      ['Waddling wastes extra energy and makes penguins tired quickly.', false, 'Waddling stores energy and saves about eighty percent of walking effort.'],
      ['Scientists observed penguins walking on treadmills to study their steps.', true, 'Biologists studied emperor penguins on treadmills.'],
    ],
    mcqs: [
      ['What does a penguin’s rocking motion work like?', ['A gentle playground swing', 'A spinning car wheel', 'A heavy stone anchor', 'A flying kite'], 0, 'The passage compares the rocking motion to a playground swing.'],
      ['Where do penguins look awkward compared to underwater?', ['On land and ice', 'In deep oceans', 'Inside warm pools', 'High in trees'], 0, 'On land, penguins look clumsy as they rock left and right.'],
    ],
  },
  {
    id: 'mat-reading-a2-12',
    title: 'How Cactus Plants Survive Dry Deserts',
    topic: 'Science',
    durationMinutes: 10,
    summary: 'Explore the clever water-saving shapes and sharp spines of desert cacti.',
    lessonBody:
      'In sunny deserts, rain may fall only a few times all year. Most leafy garden plants would dry out and wither within days under the hot desert afternoon sun. Yet tall green cacti stand strong for decades.\n\nInstead of wide flat leaves that lose water quickly into dry air, a cactus has sharp spines that shade its stem and keep thirsty animals away. Its thick, ribbed green stem swells up like an accordion after a brief rainstorm, storing gallons of water behind a waxy skin for dry months ahead.',
    keyExamples: ['Spines shade the stem and protect stored water.', 'The ribbed stem swells like an accordion after rain.'],
    vocab: [
      ['wither', 'verb', 'To dry up, shrink, and die from lack of water.', 'Soft garden leaves wither quickly in hot sand.'],
      ['swell', 'verb', 'To grow larger and rounder by filling with liquid.', 'Cactus stems swell after soaking up sudden rain.'],
    ],
    tf: [
      ['Cacti have huge flat leaves to catch more desert wind.', false, 'Cacti have sharp spines instead of wide flat leaves.'],
      ['A waxy skin helps keep water locked inside the cactus stem.', true, 'The cactus stores water behind a waxy skin.'],
    ],
    mcqs: [
      ['What are two jobs of cactus spines?', ['Shading the stem and keeping thirsty animals away', 'Pushing sand off roads and catching fish', 'Holding heavy snow and making shade for birds', 'Making sweet nectar and glowing at night'], 0, 'Sharp spines shade its stem and keep thirsty animals away.'],
      ['What musical instrument is the cactus stem compared to?', ['An accordion', 'A drum', 'A flute', 'A violin'], 0, 'Its ribbed stem swells up like an accordion after rain.'],
    ],
  },
  {
    id: 'mat-reading-a2-13',
    title: 'Why Popcorn Pops When Heated in a Pan',
    topic: 'Science',
    durationMinutes: 10,
    summary: 'Find out the kitchen physics behind those tiny explosions inside hard yellow corn kernels.',
    lessonBody:
      'Have you ever wondered why sweet corn on a cob softens when boiled, while special popcorn kernels explode into crunchy white clouds? The secret is hidden inside each hard kernel: a tiny drop of water surrounded by soft starch and a very strong outer shell.\n\nWhen you heat the pan, that trapped water turns into hot steam and pushes outward harder and harder. Around 180 degrees Celsius, the tough shell suddenly cracks open. The hot starch puffs out instantly and cools into light, crispy popcorn.',
    keyExamples: ['Each kernel holds a tiny drop of water inside a tough shell.', 'Steam pushes outward until the shell cracks open.'],
    vocab: [
      ['kernel', 'noun', 'A whole hard seed of corn.', 'Only a few unpopped kernels remained at the bottom of the bowl.'],
      ['trapped', 'adjective', 'Caught inside with no easy way out.', 'Trapped water expands into steam when heated.'],
    ],
    tf: [
      ['Popcorn kernels contain zero water inside them.', false, 'Each kernel holds a tiny drop of water surrounded by starch.'],
      ['The shell bursts open around 180 degrees Celsius.', true, 'Around 180 degrees Celsius, the tough shell suddenly cracks open.'],
    ],
    mcqs: [
      ['What force breaks the popcorn shell open?', ['Pressurized steam from the trapped water', 'Cold air from the kitchen fan', 'Salt melting the outside shell', 'Shaking the lid too gently'], 0, 'The trapped water turns into steam and pushes outward until the shell cracks.'],
      ['What forms the crunchy white puff?', ['Soft starch that expands and cools instantly', 'White sugar inside the pan', 'Butter from the lid', 'Air bubbles from oil'], 0, 'The hot starch puffs out and cools into crispy popcorn.'],
    ],
  },
  {
    id: 'mat-reading-a2-14',
    title: 'How Monarch Butterflies Navigate Thousands of Miles',
    topic: 'Science',
    durationMinutes: 11,
    summary: 'Follow fragile orange butterflies on one of nature’s longest autumn journeys.',
    lessonBody:
      'Every autumn, millions of bright orange-and-black monarch butterflies leave cold northern gardens in Canada and the United States. Weighing less than a paperclip, a single monarch flies up to four thousand kilometers south to warm pine forests in central Mexico.\n\nEven more amazing, these travelers have never visited Mexico before—it was their great-grandparents who flew north in spring! Scientists found that monarchs use a tiny internal sun compass in their antennae, along with Earth’s magnetic field, to stay right on course on cloudy and sunny days alike.',
    keyExamples: ['Monarchs fly up to four thousand kilometers south.', 'They use a sun compass in their antennae to steer.'],
    vocab: [
      ['fragile', 'adjective', 'Light and easily damaged.', 'Fragile butterfly wings carry them across continents.'],
      ['steer', 'verb', 'To guide or control the direction of travel.', 'Sunlight helps migrating insects steer south.'],
    ],
    tf: [
      ['The butterflies flying to Mexico learned the route from flying there the year before.', false, 'They have never visited Mexico before; their great-grandparents traveled earlier.'],
      ['Monarchs weigh less than a single paperclip.', true, 'The passage notes a monarch weighs less than a paperclip.'],
    ],
    mcqs: [
      ['Where do North American monarchs spend the winter?', ['In warm pine forests in central Mexico', 'In icy Canadian lakes', 'Under Atlantic ocean waves', 'Inside empty barns in Alaska'], 0, 'They fly south to warm pine forests in central Mexico.'],
      ['What body part holds their internal sun compass?', ['Their antennae', 'Their back legs', 'Their spotted wings', 'Their curled tongues'], 0, 'Monarchs use a sun compass in their antennae.'],
    ],
  },
  {
    id: 'mat-reading-a2-15',
    title: 'Why Yawning Spreads Across a Room',
    topic: 'Psychology',
    durationMinutes: 10,
    summary: 'Explore why seeing a friend—or even your pet dog—yawn makes you yawn too.',
    lessonBody:
      'Imagine sitting on a quiet morning train when the passenger across from you opens their mouth in a wide, sleepy yawn. Within five seconds, you feel your own jaw stretching open too. Even reading the word "yawn" right now might make you want to do it!\n\nPsychologists call this contagious yawning, and it appears most strongly among close friends, family members, and people who notice others’ feelings easily. Scientists think automatic mirror cells in our brains copy small actions around us to keep groups alert and connected.',
    keyExamples: ['Contagious yawning happens most often among friends and family.', 'Mirror cells copy actions around us automatically.'],
    vocab: [
      ['contagious', 'adjective', 'Easily spreading from one person to another.', 'Laughter and yawning are famously contagious.'],
      ['alert', 'adjective', 'Wide awake and paying close attention.', 'Copying yawns may have helped early groups stay alert.'],
    ],
    tf: [
      ['Strangers make us yawn far more often than close friends or family.', false, 'Contagious yawning appears most strongly among close friends and family.'],
      ['Even thinking or reading about yawning can trigger a yawn.', true, 'The first paragraph notes even reading the word can make you want to yawn.'],
    ],
    mcqs: [
      ['What do scientists think triggers contagious yawning in the brain?', ['Automatic mirror cells that copy others’ actions', 'Loud noises in the ears', 'Drinking cold water quickly', 'Forgetting to eat breakfast'], 0, 'Automatic mirror cells copy small actions around us.'],
      ['Which group shows contagious yawning most strongly?', ['Close friends and family members', 'Solo mountain climbers', 'People asleep in separate rooms', 'Newborn babies only'], 0, 'It appears most strongly among close friends and family members.'],
    ],
  },
  {
    id: 'mat-reading-a2-16',
    title: 'Why Music Makes Exercise Feel Easier',
    topic: 'Psychology',
    durationMinutes: 10,
    summary: 'See how a steady playlist distracts tired muscles and boosts mood during a jog.',
    lessonBody:
      'Running three kilometers in total silence can feel long, because your mind notices every heavy breath and sore calf muscle. Put on an upbeat playlist with a steady beat, however, and the same run feels surprisingly smooth.\n\nSports researchers found that rhythmic music acts like a gentle mental metronome. Matching your footsteps to a favorite song pulls attention away from mild tiredness and helps your stride stay even. Many casual runners finish workouts ten percent faster simply by listening to joyful tracks.',
    keyExamples: ['Upbeat music pulls attention away from mild tiredness.', 'Matching footsteps to a beat keeps your stride steady.'],
    vocab: [
      ['upbeat', 'adjective', 'Cheerful, lively, and energetic.', 'Upbeat songs keep runners moving steadily.'],
      ['stride', 'noun', 'A regular long step when walking or running.', 'Keeping an even stride saves energy.'],
    ],
    tf: [
      ['Running in complete silence usually makes runners forget about tired legs.', false, 'In silence, your mind notices every heavy breath and sore muscle.'],
      ['Listening to rhythmic music can help runners finish faster.', true, 'Many casual runners finish workouts ten percent faster with joyful tracks.'],
    ],
    mcqs: [
      ['What does rhythmic music act like during a workout?', ['A gentle mental metronome', 'A heavy backpack', 'A weather alarm', 'A traffic light'], 0, 'Researchers say rhythmic music acts like a gentle mental metronome.'],
      ['How much faster did many casual runners finish?', ['About ten percent faster', 'Fifty percent slower', 'Two hours faster', 'The exact same speed'], 0, 'Many finish workouts ten percent faster with joyful tracks.'],
    ],
  },
  {
    id: 'mat-reading-a2-17',
    title: 'Why First Impressions Form in Seconds',
    topic: 'Psychology',
    durationMinutes: 11,
    summary: 'Understand how body language, eye contact, and warmth shape quick social judgments.',
    lessonBody:
      'When you walk into a new classroom or job interview, people begin forming an impression long before you finish your first sentence. Studies show listeners decide whether someone feels friendly and trustworthy in only a few seconds.\n\nFortunately, making a warm first impression does not require fancy clothes or big speeches. Standing tall, offering genuine eye contact, and smiling slightly signal calm confidence. Even better, listening closely when the other person replies often changes a nervous start into a memorable conversation.',
    keyExamples: ['People form first impressions in only a few seconds.', 'Genuine eye contact and listening signal calm confidence.'],
    vocab: [
      ['impression', 'noun', 'An idea or feeling formed about someone on first meeting.', 'Warm greetings create a positive first impression.'],
      ['genuine', 'adjective', 'Real, honest, and not fake.', 'A genuine smile puts new coworkers at ease.'],
    ],
    tf: [
      ['You must wear expensive formal clothes to make a good impression.', false, 'The passage says it does not require fancy clothes or big speeches.'],
      ['Listening carefully to the other person helps turn an awkward start around.', true, 'Listening closely often changes a nervous start into a memorable conversation.'],
    ],
    mcqs: [
      ['How quickly do people start forming first impressions?', ['Within a few seconds', 'After three months', 'Only after reading resumes', 'At the end of a dinner'], 0, 'Listeners decide in only a few seconds.'],
      ['Which habits show calm confidence?', ['Standing tall, eye contact, and a light smile', 'Looking at your phone constantly', 'Speaking as loudly as possible', 'Standing in the corner silently'], 0, 'Standing tall, offering eye contact, and smiling slightly signal confidence.'],
    ],
  },
  {
    id: 'mat-reading-a2-18',
    title: 'How Color Choices Affect Room Calmness',
    topic: 'Psychology',
    durationMinutes: 10,
    summary: 'Read why hospitals, classrooms, and bedrooms often choose soft blues and warm greens.',
    lessonBody:
      'Walk into a bright neon-orange waiting room and your eyes may feel busy within five minutes. Walk into a room painted soft sage green or pale sky blue, and your shoulders almost immediately relax.\n\nInterior designers pay close attention to how paint shades affect our mood and heart rate. Soft greens and muted blues remind our brains of quiet forests, lakes, and open skies. Meanwhile, warm sunlit yellows work well in kitchens and breakfast nooks where people want cheerful morning energy.',
    keyExamples: ['Soft greens and blues remind brains of quiet nature.', 'Warm yellows bring cheerful energy to breakfast nooks.'],
    vocab: [
      ['muted', 'adjective', 'Soft and gentle, not overly bright or loud.', 'Muted blue walls help bedrooms feel restful.'],
      ['shade', 'noun', 'A slightly lighter or darker variety of a color.', 'Choose a pale shade of green for a study desk.'],
    ],
    tf: [
      ['Bright neon orange usually helps people relax immediately.', false, 'Bright neon orange can make eyes feel busy within minutes.'],
      ['Nature-inspired greens and blues help spaces feel calm.', true, 'They remind our brains of quiet forests, lakes, and skies.'],
    ],
    mcqs: [
      ['Where do warm sunlit yellows work especially well?', ['In kitchens and breakfast nooks', 'Inside dark movie theaters', 'On subway tracks', 'In quiet libraries'], 0, 'Warm sunlit yellows work well in kitchens and breakfast nooks.'],
      ['Why do soft greens feel soothing?', ['They remind our brains of forests and nature', 'They reflect flashlights brightly', 'They make rooms colder by ten degrees', 'They hide dust completely'], 0, 'Soft greens and muted blues remind our brains of forests, lakes, and skies.'],
    ],
  },
  {
    id: 'mat-reading-a2-19',
    title: 'Keeping a Language Journal for Five Minutes Daily',
    topic: 'Education',
    durationMinutes: 10,
    summary: 'Try a low-pressure writing routine that turns real daily life into English practice.',
    lessonBody:
      'Many English learners skip writing practice because they think every entry must be a long, formal essay. Actually, writing three or four honest sentences about your real day builds fluency much faster.\n\nEvery evening, try noting what you ate for lunch, a funny message a coworker sent, or one goal for tomorrow. Because you are describing your own life, you naturally look up practical words you will actually use again in conversation. Over three months, fifty short pages become proof of how far your English grew.',
    keyExamples: ['Three honest sentences daily build writing fluency quickly.', 'You naturally learn practical words from your own life.'],
    vocab: [
      ['entry', 'noun', 'A single written note or section in a diary or journal.', 'Keep your daily journal entry short and honest.'],
      ['practical', 'adjective', 'Useful for real everyday situations.', 'Cooking and travel words are very practical.'],
    ],
    tf: [
      ['A language journal only works if you write two-page academic essays every night.', false, 'Writing three or four honest sentences about your real day builds fluency faster.'],
      ['Writing about your day helps you learn words you will actually use.', true, 'You naturally look up practical words for real conversations.'],
    ],
    mcqs: [
      ['Why do many learners skip writing practice?', ['They think every piece must be a long formal essay', 'Notebooks are banned in cafes', 'Pens do not work in English', 'Grammar has no rules'], 0, 'They assume every entry must be a long, formal essay.'],
      ['What is a good topic for a daily journal entry?', ['Lunch, a funny message, or tomorrow’s goal', 'Copying a dictionary from A to Z', 'Memorizing zip codes', 'Drawing empty circles'], 0, 'Describe lunch, a coworker’s funny message, or tomorrow’s goal.'],
    ],
  },
  {
    id: 'mat-reading-a2-20',
    title: 'Learning Idioms Through Funny Comic Strips',
    topic: 'Education',
    durationMinutes: 10,
    summary: 'Discover why illustrated jokes help English idioms stick far better than dry definitions.',
    lessonBody:
      'English speakers love colorful phrases like "break the ice" or "spill the beans." If you translate those phrases word for word, they sound strange and confusing—nobody is actually hitting frozen lakes or dropping cans on the kitchen floor!\n\nMany teachers now pair everyday idioms with short, four-panel comic strips. Seeing a drawing of a shy student cracking a joke at a party makes the true meaning of "break the ice" unforgettable. Humor plus visual context locks new expressions into memory.',
    keyExamples: ['Translating idioms word for word sounds confusing.', 'Visual humor locks new expressions into memory.'],
    vocab: [
      ['idiom', 'noun', 'A common expression whose meaning differs from its literal words.', '"Under the weather" is an idiom meaning slightly sick.'],
      ['literal', 'adjective', 'Following the exact basic meaning of individual words.', 'Idioms rarely make sense with a literal translation.'],
    ],
    tf: [
      ['"Spill the beans" literally means dropping dry beans on the floor in conversation.', false, 'Translating idioms literally is confusing; it means revealing a secret.'],
      ['Short comics help learners remember idioms through humor and pictures.', true, 'Humor plus visual context locks new expressions into memory.'],
    ],
    mcqs: [
      ['What does the comic show to explain "break the ice"?', ['A shy student telling a joke at a party', 'Workers skating on a frozen pond', 'A chef washing cold plates', 'A snowman melting'], 0, 'A shy student cracking a joke at a party illustrates breaking the ice.'],
      ['Why can idioms confuse learners at first?', ['Their meaning differs from a word-for-word translation', 'They contain only silent letters', 'They are spoken backwards', 'They are used only in science books'], 0, 'Word-for-word translations sound strange and confusing.'],
    ],
  },
  {
    id: 'mat-reading-a2-21',
    title: 'Peer Book Clubs Make Reading Social for Teens',
    topic: 'Education',
    durationMinutes: 11,
    summary: 'See how student-led book clubs boost reading confidence without long worksheets.',
    lessonBody:
      'In many schools, students dislike assigned novels when every chapter ends with a long list of quiz questions. At Lincoln High School, librarians tried a fresh approach: small student-led book clubs during Friday lunch.\n\nGroups of five friends vote together on mysteries, sports biographies, or graphic novels. Over sandwiches, they argue about which character made the worst mistake or guess how the ending will twist. Without grading pressure, library checkouts doubled in a single semester.',
    keyExamples: ['Groups of five friends vote on their own books.', 'Library checkouts doubled in one semester without grading pressure.'],
    vocab: [
      ['biography', 'noun', 'The true life story of a real person written by someone else.', 'He checked out a biography of a famous marathon runner.'],
      ['twist', 'noun', 'An unexpected change or surprise in a story.', 'Everyone gasped at the plot twist in chapter twelve.'],
    ],
    tf: [
      ['Teachers assign every book club member the exact same worksheet.', false, 'Friends vote on books together with zero grading pressure.'],
      ['Library book checkouts doubled after clubs started.', true, 'Library checkouts doubled in a single semester.'],
    ],
    mcqs: [
      ['When do the student book clubs meet?', ['During Friday lunch', 'On Sunday midnight', 'Before school at 5 AM', 'During summer break only'], 0, 'They meet during Friday lunch.'],
      ['How many students usually sit in each club group?', ['Five friends', 'Fifty students', 'Two teachers', 'One hundred readers'], 0, 'Groups of five friends vote together on books.'],
    ],
  },
  {
    id: 'mat-reading-a2-22',
    title: 'Why Hands-On Science Fairs Inspire Young Inventors',
    topic: 'Education',
    durationMinutes: 11,
    summary: 'Read how building small bridges and water filters teaches lessons textbooks miss.',
    lessonBody:
      'Memorizing formulas from a blackboard can feel distant from everyday life. Walk into a middle school science fair gym, however, and excitement fills the room. Students stand proudly beside homemade popsicle-stick bridges, lemon batteries, and sand water filters.\n\nWhen a wooden bridge snaps under test weights, young builders inspect the weak corner right away and redesign a stronger triangle shape. Failing safely and trying again teaches real problem solving much better than copying notes.',
    keyExamples: ['Homemade projects bring formulas to life.', 'Testing weak corners teaches real problem solving.'],
    vocab: [
      ['inspect', 'verb', 'To look closely at something to check its condition.', 'Builders inspect weak joints before rebuilding.'],
      ['formula', 'noun', 'A mathematical or scientific rule written with symbols.', 'Testing real bridges helps formulas make sense.'],
    ],
    tf: [
      ['Students are punished if their model bridge breaks under test weights.', false, 'They inspect weak corners and redesign stronger shapes safely.'],
      ['Building and testing projects helps students understand how ideas work.', true, 'Failing safely and trying again teaches real problem solving.'],
    ],
    mcqs: [
      ['What shape did builders use to make bridges stronger?', ['Triangles', 'Loose circles', 'Single flat lines', 'Paper rings'], 0, 'They redesign a stronger triangle shape.'],
      ['Which projects are mentioned in the gym?', ['Popsicle-stick bridges, lemon batteries, and water filters', 'Space rockets and submarines', 'Gold watches and bicycles', 'Steel skyscrapers'], 0, 'The passage lists bridges, lemon batteries, and sand water filters.'],
    ],
  },
  {
    id: 'mat-reading-a2-23',
    title: 'Night Markets Bring Street Food and Crafts Together',
    topic: 'Society',
    durationMinutes: 11,
    summary: 'Visit bustling evening markets where lanterns glow above sizzling dumplings and handmade gifts.',
    lessonBody:
      'As afternoon heat cools across many Asian and coastal cities, quiet parking lots transform into glowing night markets. Strings of warm paper lanterns stretch overhead while cooks flip skewers, steam hot dumplings, and pour sweet iced mango tea.\n\nFamilies stroll slowly after work alongside students hunting for affordable snacks and handmade ceramics. Musicians often play acoustic guitars near the fountain, turning an ordinary Thursday evening into a lively neighborhood festival where everyone feels welcome.',
    keyExamples: ['Parking lots transform into glowing evening markets.', 'Families stroll slowly alongside students and musicians.'],
    vocab: [
      ['transform', 'verb', 'To change completely into something different.', 'Empty streets transform into bustling markets at dusk.'],
      ['stroll', 'verb', 'To walk slowly in a relaxed, unhurried way.', 'Visitors stroll past food stalls after dinner.'],
    ],
    tf: [
      ['Night markets open at six in the morning and close by noon.', false, 'They open in the evening as afternoon heat cools.'],
      ['Live music adds to the welcoming festival mood.', true, 'Acoustic guitar musicians help turn the evening into a neighborhood festival.'],
    ],
    mcqs: [
      ['What lights up the market overhead?', ['Strings of warm paper lanterns', 'Car headlights only', 'Campfires on tables', 'Stage spotlights'], 0, 'Strings of warm paper lanterns stretch overhead.'],
      ['Besides snacks, what else can visitors buy at night markets?', ['Handmade ceramics and crafts', 'New airplanes', 'Heavy tractors', 'Winter snowplows'], 0, 'People hunt for affordable snacks and handmade ceramics.'],
    ],
  },
  {
    id: 'mat-reading-a2-24',
    title: 'Community Tool Libraries Save Apartment Space',
    topic: 'Society',
    durationMinutes: 10,
    summary: 'Learn how city residents borrow drills, ladders, and sewing machines just like books.',
    lessonBody:
      'Hanging one picture frame or fixing a loose chair takes five minutes with an electric drill—yet most apartment dwellers have nowhere to store bulky tools they use twice a year. Enter the neighborhood Tool Library.\n\nFor a tiny yearly membership fee, residents can borrow ladders, drills, saws, and even sewing machines for up to a week. Volunteers sharpen blades and test batteries after every return. Instead of forty neighbors each buying the same expensive drill, the whole block shares four.',
    keyExamples: ['Apartment residents rarely have space for bulky tools.', 'One block shares four drills instead of buying forty.'],
    vocab: [
      ['bulky', 'adjective', 'Large, heavy, and difficult to store.', 'Ladders are too bulky for tiny studio closets.'],
      ['membership', 'noun', 'An agreement allowing you to belong to a club or service.', 'A small yearly membership unlocks hundreds of tools.'],
    ],
    tf: [
      ['Tool libraries force members to buy every tool after borrowing it.', false, 'Members borrow tools for up to a week and return them.'],
      ['Volunteers maintain and sharpen tools between loans.', true, 'Volunteers sharpen blades and test batteries after every return.'],
    ],
    mcqs: [
      ['Why are tool libraries useful for apartment residents?', ['They lack space for tools used only rarely', 'Drills are illegal in apartments', 'Hardware stores never sell ladders', 'Apartments have no walls'], 0, 'Apartment dwellers have nowhere to store bulky tools used twice a year.'],
      ['How long can members usually borrow a tool?', ['Up to a week', 'For six months', 'Only ten minutes', 'Forever'], 0, 'Residents can borrow tools for up to a week.'],
    ],
  },
  {
    id: 'mat-reading-a2-25',
    title: 'Car-Free Sundays Turn Avenues into Playgrounds',
    topic: 'Society',
    durationMinutes: 10,
    summary: 'See what happens when cities close major downtown streets to cars once a week.',
    lessonBody:
      'From Bogota to Paris, dozens of cities now close miles of wide central streets to cars every Sunday morning. Orange cones block traffic intersections from seven until two o’clock, and the city instantly changes sound.\n\nInstead of horns and engines, you hear bicycle bells, roller skates, and children’s laughter. Grandparents walk safely down the middle of the avenue, dogs trot beside joggers, and pop-up juice carts line the curbs. Cafes along the route often report their busiest morning of the entire week.',
    keyExamples: ['Cities close central streets to cars on Sunday mornings.', 'Local cafes enjoy bustling business along car-free routes.'],
    vocab: [
      ['intersection', 'noun', 'A place where two or more streets cross each other.', 'Orange cones block cars at major intersections.'],
      ['curb', 'noun', 'The stone edge between a sidewalk and a street.', 'Juice carts park neatly beside the curb.'],
    ],
    tf: [
      ['Restaurants lose customers when streets close to cars on Sundays.', false, 'Cafes along the route often report their busiest morning of the week.'],
      ['People can walk, skate, and bike down the middle of the avenue.', true, 'Grandparents walk, cyclists ride, and skaters glide down the closed streets.'],
    ],
    mcqs: [
      ['During what hours are the streets closed on Sundays?', ['From seven AM until two PM', 'From midnight to four AM', 'Only for fifteen minutes', 'All Friday night'], 0, 'Orange cones block intersections from seven until two o’clock.'],
      ['What sounds replace car horns?', ['Bicycle bells, roller skates, and laughter', 'Loud airplanes', 'Construction drills', 'Train whistles'], 0, 'You hear bicycle bells, roller skates, and children’s laughter.'],
    ],
  },
  {
    id: 'mat-reading-a2-26',
    title: 'How Language Cafes Welcome Newcomers',
    topic: 'Society',
    durationMinutes: 10,
    summary: 'Read about friendly weekly tables where locals and newcomers practice English over tea.',
    lessonBody:
      'Moving to a new city can feel lonely before you know anyone at work or feel shy ordering in a second language. Every Wednesday evening, a local bookstore hosts a free Language Cafe at three long wooden tables.\n\nHalf the guests are newcomers eager to practice everyday English, and half are friendly locals curious to hear stories from around the world. Nobody worries about small grammar mistakes; small cards on each table suggest fun topics like favorite childhood foods or best local parks.',
    keyExamples: ['Half the guests are newcomers and half are locals.', 'Table cards suggest fun conversation topics.'],
    vocab: [
      ['newcomer', 'noun', 'A person who has recently arrived in a place.', 'Language cafes help newcomers feel at home quickly.'],
      ['eager', 'adjective', 'Very excited and wanting to do something.', 'Guests are eager to share travel stories.'],
    ],
    tf: [
      ['Guests are corrected strictly on every tiny grammar mistake.', false, 'Nobody worries about small grammar mistakes at the tables.'],
      ['Conversation cards help keep table chats comfortable and fun.', true, 'Small cards suggest fun topics like childhood foods or local parks.'],
    ],
    mcqs: [
      ['Where does the weekly Language Cafe take place?', ['At a local bookstore', 'Inside a train engine', 'At a quiet bank', 'In a gym locker room'], 0, 'A local bookstore hosts it every Wednesday evening.'],
      ['How much does it cost to join the Language Cafe?', ['It is free', 'Twenty dollars per hour', 'Five dollars per word', 'One hundred dollars monthly'], 0, 'The bookstore hosts a free Language Cafe.'],
    ],
  },
  {
    id: 'mat-reading-a2-27',
    title: 'Meal Prepping Lunches on Sunday Evening',
    topic: 'Everyday Life',
    durationMinutes: 10,
    summary: 'Save time and weekday money by packing four fresh lunch boxes in one afternoon hour.',
    lessonBody:
      'Buying takeout sandwiches every workday quickly adds up to hundreds of dollars a month, and noon lines eat up half your lunch break. That is why Nina spends one relaxed hour every Sunday afternoon preparing weekday lunches.\n\nShe roasts a tray of sweet potatoes and chicken, boils brown rice, and chops crisp cucumbers and cherry tomatoes. Dividing everything into four glass containers keeps meals fresh in the fridge. On busy mornings, she simply grabs one box and heads out the door smiling.',
    keyExamples: ['Buying takeout every day adds up quickly.', 'One Sunday hour prepares four fresh lunches.'],
    vocab: [
      ['takeout', 'noun', 'Prepared restaurant food bought to eat elsewhere.', 'Packing lunch reduces expensive daily takeout.'],
      ['container', 'noun', 'A box or jar used for holding food.', 'Glass containers keep salad crisp all week.'],
    ],
    tf: [
      ['Nina cooks a brand-new hot meal for two hours every weekday morning.', false, 'She preps four boxes on Sunday afternoon so mornings stay quick.'],
      ['Preparing lunches saves both time at noon and monthly money.', true, 'She avoids expensive takeout and long noon lines.'],
    ],
    mcqs: [
      ['How long does Nina spend prepping lunches on Sunday?', ['One hour', 'Five hours', 'Ten minutes', 'All weekend'], 0, 'She spends one relaxed hour on Sunday afternoon.'],
      ['What does she store the meals in?', ['Four glass containers', 'Paper envelopes', 'Plastic shopping bags', 'Wooden crates'], 0, 'She divides everything into four glass containers.'],
    ],
  },
  {
    id: 'mat-reading-a2-28',
    title: 'Baking Sourdough Bread Takes Patience',
    topic: 'Everyday Life',
    durationMinutes: 11,
    summary: 'Discover why artisan bakers wait twelve hours for wild yeast to lift a crusty loaf.',
    lessonBody:
      'Supermarket bread is mixed, baked, and bagged in just two hours using fast factory yeast. Traditional sourdough baking follows a slower, older rhythm using only flour, water, salt, and a living starter full of wild yeast.\n\nAfter mixing the dough in a wide ceramic bowl, bakers fold it gently every half hour before letting it rest overnight in a cool fridge. In the morning, baking the dough inside a heavy hot pot traps steam, creating a golden, crackling crust and a soft, flavorful center.',
    keyExamples: ['Sourdough uses only flour, water, salt, and starter.', 'Baking inside a hot pot traps steam for a crisp crust.'],
    vocab: [
      ['crust', 'noun', 'The crisp outer baked layer of bread.', 'Trapped steam creates a golden, crackling crust.'],
      ['patience', 'noun', 'The ability to wait calmly without rushing.', 'Great sourdough bread rewards patience.'],
    ],
    tf: [
      ['Traditional sourdough is mixed and finished in under thirty minutes.', false, 'Bakers fold it gently and let it rest overnight before morning baking.'],
      ['Only four basic ingredients make traditional sourdough bread.', true, 'It uses only flour, water, salt, and a living starter.'],
    ],
    mcqs: [
      ['Where does the dough rest overnight?', ['In a cool fridge', 'On a sunny windowsill', 'Inside a hot oven', 'Under cold tap water'], 0, 'Bakers let it rest overnight in a cool fridge.'],
      ['Why do bakers bake sourdough inside a heavy pot?', ['To trap steam for a crackling golden crust', 'To keep the bread flat like a pancake', 'To freeze the flour', 'To change the salt color'], 0, 'A heavy hot pot traps steam for a crackling crust.'],
    ],
  },
  {
    id: 'mat-reading-a2-29',
    title: 'Keeping Indoor Houseplants Alive Without Guessing',
    topic: 'Everyday Life',
    durationMinutes: 10,
    summary: 'Learn two simple habits—checking soil and matching window light—that save potted plants.',
    lessonBody:
      'Many new plant owners love buying leafy ferns and pothos vines, only to watch yellow leaves drop two weeks later. Surprisingly, overwatering kills far more indoor plants than forgetting to water them.\n\nBefore pouring water, push one clean finger two centimeters into the pot’s soil. If the dirt still feels damp and cool, wait two more days before watering. Also make sure pots have small holes at the bottom so extra water drains into a saucer instead of drowning the roots.',
    keyExamples: ['Overwatering kills more houseplants than dryness.', 'Check two centimeters down into the soil before watering.'],
    vocab: [
      ['damp', 'adjective', 'Slightly wet or moist.', 'Wait to water while the soil still feels damp.'],
      ['drain', 'verb', 'To flow away slowly out of a container.', 'Bottom holes let extra water drain into a saucer.'],
    ],
    tf: [
      ['Watering houseplants twice every single day is always best.', false, 'Overwatering kills far more indoor plants than forgetting to water.'],
      ['Pots need bottom holes so extra water does not drown roots.', true, 'Small holes let extra water drain into a saucer.'],
    ],
    mcqs: [
      ['How should you test whether a houseplant needs water?', ['Push a finger two centimeters into the soil', 'Weigh the leaves on a kitchen scale', 'Check if the ceiling light is warm', 'Shake the stems'], 0, 'Push one clean finger two centimeters into the soil to check dampness.'],
      ['What is the most common mistake new plant owners make?', ['Overwatering', 'Using green pots', 'Opening bedroom windows', 'Dusting leaves'], 0, 'Overwatering kills far more plants than forgetting to water.'],
    ],
  },
  {
    id: 'mat-reading-a2-30',
    title: 'Morning Stretching Keeps Desk Workers Pain-Free',
    topic: 'Everyday Life',
    durationMinutes: 10,
    summary: 'See how five gentle stretches between emails protect stiff necks and lower backs.',
    lessonBody:
      'Spending seven hours sitting in front of a laptop often leaves your neck stiff and your shoulders rounded forward. Waiting until evening for a painful massage rarely solves daily tightness.\n\nPhysical therapists recommend micro-breaks every hour. Standing up for sixty seconds to roll your shoulders back, reach both arms toward the ceiling, and gently turn your neck side to side wakes up tight muscles. Drinking a glass of water during each stretch break keeps both your spine and energy feeling great.',
    keyExamples: ['Sitting for hours rounds shoulders forward.', 'Sixty-second hourly stretch breaks wake up tight muscles.'],
    vocab: [
      ['stiff', 'adjective', 'Sore and difficult to bend or move smoothly.', 'Long flights can leave your neck feeling stiff.'],
      ['spine', 'noun', 'The line of bones running down the center of your back.', 'Standing straight takes pressure off your spine.'],
    ],
    tf: [
      ['You must exercise for two hours at a gym to fix desk stiffness.', false, 'Short sixty-second hourly stretch breaks protect your neck and back.'],
      ['Standing up each hour to stretch and drink water improves energy.', true, 'Each break wakes up tight muscles and keeps spine and energy feeling great.'],
    ],
    mcqs: [
      ['How long is a recommended hourly micro-break?', ['About sixty seconds', 'Thirty minutes', 'Two hours', 'Five seconds'], 0, 'Standing up for sixty seconds every hour helps wake muscles.'],
      ['Which areas get sore most easily from long laptop work?', ['Neck, shoulders, and lower back', 'Ears and ankles', 'Fingertips only', 'Hair and knees'], 0, 'Laptop posture leaves necks stiff and shoulders rounded.'],
    ],
  },
];

export const A2_READINGS: SeedMaterialInput[] = expandReadingSpecs('A2', A2_SPECS);
