import { SeedMaterialInput } from '../curriculumSeed';
import { CompactReadingSpec, expandReadingSpecs } from './a1Readings';

const B1_SPECS: CompactReadingSpec[] = [
  {
    id: 'mat-reading-b1-tech',
    title: 'How Smart Grids Balance Solar and Wind Power',
    topic: 'Technology',
    durationMinutes: 14,
    defaultAccent: 'en-US',
    summary: 'Explore how modern digital power networks forecast weather and store clean electricity before peaks in demand.',
    lessonBody:
      'For over a century, traditional power grids operated in one direction: large fuel stations sent electricity outward to passive homes and factories. However, solar panels and wind turbines fluctuate with cloud cover and afternoon breezes. To keep lights steady without wasting clean energy, engineers are upgrading infrastructure into "smart grids."\n\nUsing real-time sensors and weather forecasts, smart grids predict when millions of air conditioners or electric vehicle chargers will switch on. When sunny afternoons produce surplus solar power, software automatically routes extra energy into neighborhood battery banks or signals smart appliances to run earlier. As a result, clean electricity stays reliable even after sunset.',
    keyExamples: [
      'Solar panels and wind turbines fluctuate with cloud cover and breezes.',
      'Software routes surplus power into neighborhood battery banks.',
    ],
    vocab: [
      ['fluctuate', 'verb', 'To rise and fall irregularly in amount, level, or strength.', 'Solar electricity output fluctuates when thick clouds pass overhead.'],
      ['surplus', 'noun / adjective', 'An amount that is extra or greater than what is immediately needed.', 'Surplus afternoon energy can be stored in grid batteries for evening use.'],
      ['infrastructure', 'noun', 'The basic physical systems a society needs, such as power lines, roads, and water pipes.', 'Upgrading aging electrical infrastructure improves reliability.'],
    ],
    tf: [
      ['Traditional power grids mostly sent electricity in one direction from large plants to homes.', true, 'The first sentence explains traditional grids sent power outward from large stations to passive homes.'],
      ['Smart grids switch off all solar panels after midday.', false, 'Instead of wasting surplus solar power, smart grids store it in batteries or run appliances earlier.'],
    ],
    mcqs: [
      ['What problem do smart grids solve for renewable energy?', ['Matching variable sun and wind supply with shifting electricity demand', 'Eliminating the need for any electrical wires', 'Preventing households from using air conditioning', 'Making clouds disappear above solar farms'], 0, 'Sensors, forecasting, and storage let smart grids balance fluctuating renewable supply with demand.'],
      ['What happens when sunny afternoons create extra electricity?', ['It is routed to batteries or used by smart appliances ahead of peak hours', 'It evaporates into the atmosphere', 'Power companies disconnect every residential street', 'Electric vehicle chargers shut down for 24 hours'], 0, 'The passage describes routing surplus power into battery banks and signaling smart appliances.'],
    ],
  },
  {
    id: 'mat-reading-b1-02',
    title: 'E-Ink Screens That Read Like Printed Paper',
    topic: 'Technology',
    durationMinutes: 12,
    summary: 'Learn why electronic ink displays let book lovers read comfortably in bright sunlight without eye strain.',
    lessonBody:
      'Staring at a glowing phone screen outside on a sunny beach forces you to squint against harsh reflections while draining battery life within hours. Electronic ink—often called e-ink—works completely differently from standard glass LCD or OLED panels.\n\nInstead of shining light into your eyes, an e-ink screen holds millions of microscopic capsules filled with tiny black and white ink particles. When a brief electrical pulse flips those particles into place, the screen displays crisp text that stays visible with zero power until you turn the page. Because it reflects natural daylight just like printed ink on paper, readers can finish entire novels outdoors on a single monthly battery charge.',
    keyExamples: ['An e-ink screen holds millions of tiny ink particles.', 'Text remains visible without using continuous power.'],
    vocab: [
      ['microscopic', 'adjective', 'So small it can only be seen clearly through a microscope.', 'Microscopic ink capsules rearrange instantly when pages turn.'],
      ['glare', 'noun', 'Uncomfortably bright reflected light on a screen.', 'Matte e-ink displays eliminate bright sunlight glare.'],
    ],
    tf: [
      ['E-ink screens shine bright blue light continuously behind every letter.', false, 'Instead of shining light into eyes, e-ink reflects natural daylight like paper.'],
      ['An e-ink display uses battery power mainly when turning pages.', true, 'Text stays visible with zero power until you turn the page.'],
    ],
    mcqs: [
      ['How do the black and white particles move inside an e-ink screen?', ['A brief electrical pulse flips them into place', 'Tiny wind fans blow them around', 'Sunlight melts them every afternoon', 'Water pumps push them through tubes'], 0, 'A brief electrical pulse flips the black and white particles into place.'],
      ['Why is e-ink comfortable outdoors?', ['It reflects daylight just like ink on paper', 'It turns off automatically in sunlight', 'It doubles screen brightness to match the sun', 'It cools the air around your hands'], 0, 'It reflects natural daylight just like printed ink on paper.'],
    ],
  },
  {
    id: 'mat-reading-b1-03',
    title: 'How Underwater Cables Carry Global Internet Traffic',
    topic: 'Technology',
    durationMinutes: 13,
    summary: 'Discover the deep-ocean fiber-optic cables that transmit ninety-eight percent of international data.',
    lessonBody:
      'When people send video messages across oceans, many imagine signals bouncing silently through space satellites. In reality, more than ninety-eight percent of international internet traffic travels along thin glass threads resting silently on the dark ocean floor.\n\nProtected by layers of copper, steel wire, and tough plastic, these submarine fiber-optic cables transmit pulses of laser light across thousands of kilometers in milliseconds. Specialized ships repair damaged sections whenever heavy boat anchors or underwater landslides snap a line, keeping global banking, university research, and family video calls running without interruption.',
    keyExamples: ['Over ninety-eight percent of international data travels underwater.', 'Submarine cables send laser light pulses through glass threads.'],
    vocab: [
      ['submarine', 'adjective', 'Located or operating beneath the surface of the sea.', 'Submarine cables cross the Atlantic Ocean floor.'],
      ['transmit', 'verb', 'To send signals, messages, or data from one place to another.', 'Optical fibers transmit massive data loads using laser light.'],
    ],
    tf: [
      ['Satellites carry more than ninety percent of global international internet data.', false, 'More than ninety-eight percent travels through underwater fiber-optic cables.'],
      ['Laser light pulses carry information through thin glass fibers.', true, 'The passage notes pulses of laser light travel along thin glass threads.'],
    ],
    mcqs: [
      ['What sometimes damages underwater cables?', ['Heavy boat anchors and underwater landslides', 'Passing seagulls', 'Low-flying passenger planes', 'Melting snow on mountains'], 0, 'Boat anchors or underwater landslides can snap a line.'],
      ['How are damaged cables repaired?', ['By specialized ships on the ocean', 'By astronauts in orbit', 'By dropping new satellites', 'They cannot be fixed'], 0, 'Specialized ships locate and repair damaged sections.'],
    ],
  },
  {
    id: 'mat-reading-b1-04',
    title: 'Why Strong Passphrases Beat Short Complex Passwords',
    topic: 'Technology',
    durationMinutes: 12,
    summary: 'Understand why four random everyday words are both harder to crack and easier to remember.',
    lessonBody:
      'For years, websites forced users to invent tricky passwords like "Tr7$kP9!" filled with capital letters, numbers, and punctuation marks. Because humans struggle to memorize random symbols, many people reused the exact same short password across ten different accounts—creating a huge security risk if one website suffered a breach.\n\nCybersecurity specialists now recommend longer "passphrases" made of four unrelated words, such as "mango-bicycle-thunder-pillow." Automated guessing computers crack an eight-character symbol password in minutes, whereas a twenty-five-character four-word passphrase takes centuries to guess while staying effortless for your brain to picture.',
    keyExamples: ['Reusing short passwords across sites creates major risk.', 'Four unrelated words take centuries for computers to guess.'],
    vocab: [
      ['breach', 'noun', 'A break in security where private data is exposed.', 'Changing reused passwords protects you after a website breach.'],
      ['unrelated', 'adjective', 'Having no connection with one another.', 'Pick four unrelated words you can visualize clearly.'],
    ],
    tf: [
      ['Short eight-character passwords with symbols are harder to crack than long four-word passphrases.', false, 'Computers crack short symbol passwords in minutes, while long passphrases take centuries.'],
      ['Picturing four random words makes a strong passphrase easier to recall.', true, 'Four unrelated words stay effortless for your brain to picture.'],
    ],
    mcqs: [
      ['What dangerous habit did tricky symbol rules accidentally encourage?', ['Reusing the same password across many websites', 'Writing novels in email subjects', 'Deleting accounts weekly', 'Turning off Wi-Fi routers'], 0, 'People struggled to memorize symbols and reused passwords everywhere.'],
      ['Why is "mango-bicycle-thunder-pillow" stronger?', ['Its twenty-five-character length multiplies possible combinations', 'Fruits confuse software', 'Spaces erase hacker code', 'All caps lock keyboards'], 0, 'Longer passphrases dramatically increase guessing time from minutes to centuries.'],
    ],
  },
  {
    id: 'mat-reading-b1-05',
    title: '3D-Printed Casts Make Healing Broken Bones Lighter',
    topic: 'Technology',
    durationMinutes: 12,
    summary: 'See how breathable lattice casts printed from 3D scans replace hot, itchy plaster.',
    lessonBody:
      'Anyone who has worn a traditional plaster cast knows the misery of trapped sweat, awkward showers, and endless summer itching beneath thick white gauze. Medical designers have begun replacing bulky plaster with custom 3D-printed nylon casts shaped to each patient’s arm or leg.\n\nFirst, a quick handheld camera scans the injured limb in thirty seconds with zero physical pressure. Software then designs a honeycomb lattice that supports the healing bone firmly while leaving forty percent of the skin open to fresh air. Patients can wash comfortably in the shower and scratch an itch safely while bones mend.',
    keyExamples: ['A handheld scan maps the injured limb in thirty seconds.', 'Honeycomb lattices leave skin open to fresh air and water.'],
    vocab: [
      ['lattice', 'noun', 'A rigid structure made of crossing strips with open spaces.', 'The breathable lattice cast lets air circulate around the skin.'],
      ['mend', 'verb', 'To heal or repair something that is broken.', 'Broken bones need steady support while they mend.'],
    ],
    tf: [
      ['Scanning the arm for a 3D cast requires pressing heavy clay tightly around the injury.', false, 'A handheld camera scans the limb with zero physical pressure.'],
      ['Patients wearing 3D-printed lattice casts can wash comfortably in the shower.', true, 'Open honeycomb spaces let patients shower and air out their skin.'],
    ],
    mcqs: [
      ['How long does the 3D limb scan take?', ['About thirty seconds', 'Two hours', 'Three days', 'Ten minutes'], 0, 'A handheld camera scans the injured limb in thirty seconds.'],
      ['What problem of plaster casts does the lattice design solve?', ['Heat, trapped sweat, and inability to wash safely', 'Bones healing too fast', 'Extra X-ray costs', 'Bright white paint fading'], 0, 'It fixes trapped sweat, awkward showers, and itching under plaster.'],
    ],
  },
  {
    id: 'mat-reading-b1-06',
    title: 'Why Woodpeckers Never Get Headaches from Drilling',
    topic: 'Science',
    durationMinutes: 13,
    summary: 'Examine the built-in shock absorbers that protect a woodpecker’s brain twenty times a second.',
    lessonBody:
      'Listen in a quiet forest and you may hear a sharp, rapid drumroll echoing off high pine trunks. A woodpecker strikes solid tree bark up to twenty times per second, hitting wood with forces far stronger than a car crash—yet the bird flies away completely unharmed.\n\nBiologists studying high-speed X-ray videos found that woodpeckers have several built-in defenses. Their lightweight skull contains spongy, shock-absorbing bone behind the beak, and a long flexible tongue wraps completely around the back of their skull like an internal seatbelt. Together, these structures turn dangerous impacts into harmless vibrations.',
    keyExamples: ['Woodpeckers strike tree bark twenty times per second.', 'A long tongue wraps around the skull like an internal seatbelt.'],
    vocab: [
      ['impact', 'noun', 'The forceful hitting of one object against another.', 'Spongy bone cushions each high-speed impact.'],
      ['vibration', 'noun', 'Rapid back-and-forth shaking movement.', 'Impact energy spreads out as harmless vibration.'],
    ],
    tf: [
      ['Woodpeckers strike trees once every five minutes to avoid injury.', false, 'They strike solid bark up to twenty times per second.'],
      ['Spongy skull bone and a wrap-around tongue cushion the bird’s brain.', true, 'Both defenses absorb shock and act like an internal seatbelt.'],
    ],
    mcqs: [
      ['How did scientists examine the inside of a woodpecker’s head in action?', ['Using high-speed X-ray videos', 'Using underwater microphones', 'Asking forest rangers', 'Weighing tree leaves'], 0, 'Biologists studied high-speed X-ray videos.'],
      ['What is the bird’s long wrapped tongue compared to?', ['An internal seatbelt', 'A tiny trumpet', 'A metal helmet', 'A wooden spring'], 0, 'The tongue wraps around the skull like an internal seatbelt.'],
    ],
  },
  {
    id: 'mat-reading-b1-07',
    title: 'How Trees Share Nutrients Through Underground Fungi',
    topic: 'Science',
    durationMinutes: 14,
    summary: 'Uncover the "Wood Wide Web" connecting forest roots through microscopic fungal threads.',
    lessonBody:
      'For decades, foresters assumed individual trees stood alone, competing ruthlessly against their neighbors for soil water and sunlight. Modern forest ecology has revealed a far more cooperative picture hidden beneath the fallen leaves.\n\nFine white threads of underground fungi link the roots of oaks, pines, and birches into a vast biological network. Trees trade carbon sugars made in sunny canopies for soil phosphorus and nitrogen gathered by fungi. Remarkably, tall older "mother trees" even pump extra nutrients through fungal highways to shaded saplings growing beneath them, helping young trees survive until a gap opens in the canopy.',
    keyExamples: ['Underground fungal threads connect the roots of different trees.', 'Older trees send extra nutrients to shaded saplings below.'],
    vocab: [
      ['sapling', 'noun', 'A young, slender tree.', 'Shaded saplings receive nutrients from older trees nearby.'],
      ['canopy', 'noun', 'The high leafy roof formed by tall forest tree tops.', 'Little sunlight reaches the forest floor beneath a thick canopy.'],
    ],
    tf: [
      ['Underground fungi always destroy every tree root they touch.', false, 'Fungi link roots in a cooperative network trading minerals for sugars.'],
      ['Tall older trees can send carbon sugars to young shaded saplings.', true, 'Mother trees pump extra nutrients through fungal highways to saplings.'],
    ],
    mcqs: [
      ['What do trees give fungi in exchange for soil minerals?', ['Carbon sugars made from sunlight', 'Dry bark pieces', 'Rainwater buckets', 'Pinecones'], 0, 'Trees trade carbon sugars for phosphorus and nitrogen gathered by fungi.'],
      ['Why do young saplings need help from older trees?', ['They grow in deep shade beneath the canopy', 'They have no roots at all', 'Animals pull off their bark daily', 'They only grow in winter'], 0, 'Shaded saplings cannot capture enough sunlight alone yet.'],
    ],
  },
  {
    id: 'mat-reading-b1-08',
    title: 'Why the Sky Looks Blue at Noon and Red at Sunset',
    topic: 'Science',
    durationMinutes: 13,
    summary: 'Understand how sunlight scattering through Earth’s air paints shifting colors across the day.',
    lessonBody:
      'Although sunlight looks plain white, it actually mixes every color of the rainbow traveling in waves of different lengths. Blue and violet waves are short and choppy, whereas red and orange waves stretch out long and smooth.\n\nWhen noon sunlight enters Earth’s atmosphere, air molecules bump into short blue waves and scatter them across the entire sky above us. At sunset, however, sunlight must slice sideways through a much thicker layer of atmosphere to reach your eyes. Most blue light scatters away long before arriving, leaving warm orange and crimson rays to paint the evening horizon.',
    keyExamples: ['White sunlight mixes short blue waves and long red waves.', 'At sunset, light travels through a thicker slice of air.'],
    vocab: [
      ['scatter', 'verb', 'To throw or spread in many different directions.', 'Nitrogen and oxygen molecules scatter short blue light waves.'],
      ['horizon', 'noun', 'The distant line where Earth’s surface appears to meet the sky.', 'Deep red hues glowed along the western horizon.'],
    ],
    tf: [
      ['Red light waves are shorter and choppier than blue light waves.', false, 'Blue waves are short and choppy, while red and orange waves are long.'],
      ['Sunset light passes through a thicker layer of atmosphere than noon light.', true, 'At sunset, sunlight slices sideways through a much thicker layer of air.'],
    ],
    mcqs: [
      ['Why does the daytime sky look blue instead of red?', ['Air molecules scatter short blue waves across the sky', 'Oceans paint the clouds blue', 'The Sun emits only blue light at noon', 'Space behind the clouds is bright blue'], 0, 'Air molecules bump into short blue waves and scatter them everywhere.'],
      ['What happens to blue waves during sunset?', ['Most scatter away before reaching your eyes', 'They turn into green rain', 'They bounce back into the Sun', 'They freeze in cold clouds'], 0, 'Traveling through thick air scatters blue waves away first, leaving red and orange.'],
    ],
  },
  {
    id: 'mat-reading-b1-09',
    title: 'How Octopuses Change Color in a Split Second',
    topic: 'Science',
    durationMinutes: 13,
    summary: 'Meet one of the ocean’s cleverest masters of instant camouflage and problem solving.',
    lessonBody:
      'Watching an octopus glide over a coral reef feels almost like watching magic. Within two-tenths of a second, its smooth pale skin can erupt into bumpy brown stripes that match rough seaweed, or flash bright white to warn away curious fish.\n\nThis instant disguise relies on thousands of tiny elastic pigment sacs called chromatophores tucked just beneath the skin. Tiny muscles tug those sacs wide open or pull them shut like microscopic umbrellas. Strangely enough, scientists believe octopuses are actually colorblind—yet light-sensing molecules right inside their skin may help them match surroundings automatically.',
    keyExamples: ['An octopus changes pattern in two-tenths of a second.', 'Elastic pigment sacs open and close under the skin.'],
    vocab: [
      ['disguise', 'noun', 'A changed appearance used to hide true identity.', 'Camouflage serves as a fast underwater disguise.'],
      ['elastic', 'adjective', 'Able to stretch and bounce back to original shape.', 'Elastic sacs expand rapidly when muscles pull them open.'],
    ],
    tf: [
      ['An octopus needs ten minutes of concentration to shift skin colors.', false, 'It can change pattern within two-tenths of a second.'],
      ['Octopuses can even mimic rough textures like bumpy seaweed.', true, 'Its smooth skin can erupt into bumpy brown stripes matching seaweed.'],
    ],
    mcqs: [
      ['How do chromatophores create sudden color changes?', ['Tiny muscles pull pigment sacs wide open or shut', 'The octopus eats colorful sponges', 'Mud sticks to its tentacles', 'Bubbles reflect coral reefs'], 0, 'Muscles tug elastic pigment sacs open or pull them shut.'],
      ['What surprising fact do scientists believe about octopus vision?', ['They appear to be colorblind despite matching colors accurately', 'They have sixteen eyes on each arm', 'They cannot see anything underwater', 'They see only bright purple'], 0, 'Scientists believe octopuses are colorblind and may sense light directly through skin.'],
    ],
  },
  {
    id: 'mat-reading-b1-10',
    title: 'Why Astronauts Grow Slightly Taller in Orbit',
    topic: 'Science',
    durationMinutes: 12,
    summary: 'Learn how zero gravity relaxes spinal discs aboard the International Space Station.',
    lessonBody:
      'If you measure an astronaut’s height before launch and again three weeks into a mission aboard the International Space Station, you will find a curious change: they measure three to five centimeters taller in space!\n\nOn Earth, gravity presses downward on our bodies all day, gently squeezing the soft, spongy discs sitting between the bones of our spine. In microgravity, that downward pressure disappears, allowing spinal discs to soak up fluid and expand like relaxed cushions. Once astronauts return home, however, Earth’s gravity gradually compresses their backs to normal height within a couple of weeks.',
    keyExamples: ['Astronauts temporarily grow three to five centimeters in orbit.', 'Spinal discs expand when gravity stops pressing downward.'],
    vocab: [
      ['compress', 'verb', 'To press or squeeze something into a smaller space.', 'Gravity compresses spinal discs slightly during the day.'],
      ['gradually', 'adverb', 'Happening slowly bit by bit over time.', 'Height returns gradually to normal after landing.'],
    ],
    tf: [
      ['Astronauts stay permanently taller for the rest of their lives after visiting space.', false, 'Earth’s gravity compresses their spines back to normal within a couple of weeks.'],
      ['Even on Earth, gravity gently squeezes spinal discs during waking hours.', true, 'Downward gravity presses on soft discs between spinal bones.'],
    ],
    mcqs: [
      ['About how much taller do astronauts become in space?', ['Three to five centimeters', 'Half a meter', 'Twenty centimeters', 'Only one millimeter'], 0, 'They measure three to five centimeters taller in orbit.'],
      ['What causes this temporary height gain?', ['Spinal discs expand in microgravity without downward pressure', 'Space suits stretch their boots', 'Astronauts drink special growth shakes', 'Cold air lengthens leg bones'], 0, 'Spinal discs soak up fluid and expand when gravity no longer squeezes them.'],
    ],
  },
  {
    id: 'mat-reading-b1-11',
    title: 'How Bilingual Speakers Switch Seamlessly Between Languages',
    topic: 'Education',
    durationMinutes: 13,
    summary: 'Discover why mixing two languages during family dinners reflects sharp mental flexibility.',
    lessonBody:
      'Listen to bilingual friends chatting at a cafe and you will often hear them start a sentence in English and slip effortlessly into Spanish or Mandarin mid-thought. Critics once worried that mixing languages signaled confusion or weak vocabulary.\n\nModern linguists know the opposite is true. Studies show "code-switching" follows strict grammatical timing and demands active mental control. Bilingual speakers constantly monitor which listener understands which words and pick the sharpest expression available for a joke or cultural idea. Switching smoothly is a workout for attention rather than a sign of forgetfulness.',
    keyExamples: ['Code-switching follows strict grammatical timing.', 'Bilingual speakers tailor words dynamically to each listener.'],
    vocab: [
      ['effortlessly', 'adverb', 'In a smooth, natural way requiring little visible struggle.', 'She moves effortlessly between Portuguese and English.'],
      ['linguist', 'noun', 'A scientist who studies human languages and grammar.', 'Linguists view code-switching as skilled communication.'],
    ],
    tf: [
      ['Modern linguists agree that mixing two languages proves a speaker is confused.', false, 'Linguists found code-switching shows sharp mental control and grammatical skill.'],
      ['Speakers adjust their language choice based on who is listening.', true, 'They constantly monitor which listener understands which words.'],
    ],
    mcqs: [
      ['What is "code-switching"?', ['Moving naturally between two languages within a conversation', 'Writing computer passwords quickly', 'Forgetting every word in your first language', 'Speaking in secret hand signals'], 0, 'Code-switching means shifting smoothly between two languages in conversation.'],
      ['Why might a bilingual speaker switch mid-sentence?', ['To grab the sharpest expression for a joke or cultural idea', 'Because they lost their voice', 'To avoid using verbs', 'Because English has no adjectives'], 0, 'They pick the sharpest expression available for a joke or cultural nuance.'],
    ],
  },
  {
    id: 'mat-reading-b1-12',
    title: 'The Feynman Technique: Learning by Teaching Simply',
    topic: 'Education',
    durationMinutes: 13,
    summary: 'Try Nobel physicist Richard Feynman’s four-step method for spotting gaps in your knowledge.',
    lessonBody:
      'Have you ever read a textbook chapter twice, felt completely confident, and then frozen when someone asked you to explain it aloud? Nobel Prize-winning physicist Richard Feynman noticed how easily technical jargon hides weak understanding.\n\nHis solution—the Feynman Technique—takes four simple steps. Pick a concept, write an explanation on blank paper as if teaching a twelve-year-old using plain everyday words, notice wherever your explanation gets stuck or vague, and return to your source notes to fill those exact gaps. When you can explain a hard idea clearly without hiding behind big words, you truly own it.',
    keyExamples: ['Technical jargon often hides shallow understanding.', 'Explain hard ideas in plain words as if teaching a twelve-year-old.'],
    vocab: [
      ['jargon', 'noun', 'Special technical words used by one profession that confuse outsiders.', 'Avoid unnecessary jargon when explaining grammar to beginners.'],
      ['vague', 'adjective', 'Unclear or missing specific details.', 'Vague summaries show exactly where you need another review.'],
    ],
    tf: [
      ['The Feynman Technique encourages using as many complicated technical words as possible.', false, 'It asks you to explain ideas using plain everyday words.'],
      ['Getting stuck while writing a simple explanation reveals what to study next.', true, 'Wherever you get stuck shows the exact gap to revisit in your notes.'],
    ],
    mcqs: [
      ['Who should you imagine teaching when using the Feynman Technique?', ['A twelve-year-old', 'A university president', 'A robot dictionary', 'Nobody at all'], 0, 'Write an explanation as if teaching a twelve-year-old in plain words.'],
      ['What should you do when your simple explanation feels unclear?', ['Return to your source notes to fill those exact gaps', 'Delete the paper and quit', 'Copy the glossary verbatim', 'Switch to a completely new subject'], 0, 'Return to your notes to repair the exact gap you uncovered.'],
    ],
  },
  {
    id: 'mat-reading-b1-13',
    title: 'Why Listening at 1.25x Speed Works—Up to a Limit',
    topic: 'Education',
    durationMinutes: 12,
    summary: 'Examine when speeding up lecture videos saves time and when fast playback hurts memory.',
    lessonBody:
      'College students everywhere regularly watch recorded lectures at 1.5x or even 2x playback speed to finish assignments faster. Research on recorded video speed reveals an interesting balance between efficiency and comprehension.\n\nWhen speakers talk slowly in a familiar topic, speeding audio slightly to 1.25x rarely hurts test scores and can even keep bored minds more alert. Push past 1.8x or speed up unfamiliar second-language audio, however, and working memory quickly overflows. Students lose time rewinding missed definitions, proving that moderate speed—and pausing to summarize—beats racing through slides.',
    keyExamples: ['Playback at 1.25x keeps minds alert on familiar topics.', 'Excessive speeds overload working memory on complex material.'],
    vocab: [
      ['efficiency', 'noun', 'Achieving good results without wasting time or effort.', 'Moderate playback speed balances efficiency with comprehension.'],
      ['overflow', 'verb', 'To become too full to hold any more.', 'Working memory overflows when unfamiliar words fly past too fast.'],
    ],
    tf: [
      ['Watching difficult foreign-language lectures at 2x speed always boosts recall.', false, 'Pushing past 1.8x on unfamiliar material overflows working memory.'],
      ['Pausing to summarize main ideas helps learning stick better than racing.', true, 'Moderate speed and pausing to summarize beat racing through slides.'],
    ],
    mcqs: [
      ['When does 1.25x playback work best?', ['When speakers talk slowly on a familiar subject', 'While sleeping', 'During fast pronunciation drills in a new language', 'When audio has heavy static'], 0, 'It works well when speakers talk slowly on familiar material.'],
      ['What often happens above 1.8x speed?', ['Students lose time rewinding missed details', 'Battery lasts twice as long', 'Captions translate automatically', 'Slides become clearer'], 0, 'Working memory overflows and students must rewind.'],
    ],
  },
  {
    id: 'mat-reading-b1-14',
    title: 'Micro-Credentials & Short Career Certificates Online',
    topic: 'Education',
    durationMinutes: 13,
    summary: 'See why working adults choose focused eight-week skill courses over four-year degrees.',
    lessonBody:
      'Twenty years ago, changing careers from retail or hospitality into data analysis usually meant quitting your job and enrolling in a multi-year university program. Today, rapid shifts in workplace software have made flexible "micro-credentials" increasingly popular.\n\nInstead of spending four years on broad electives, busy professionals complete targeted six-to-twelve-week certificate projects in spreadsheets, project management, or cloud security after dinner. Employers increasingly value verified portfolios showing what candidates can actually build—allowing workers to update their skills steadily throughout a thirty-year career.',
    keyExamples: ['Busy adults complete focused six-to-twelve-week certificates.', 'Verified portfolios demonstrate practical workplace skills.'],
    vocab: [
      ['flexible', 'adjective', 'Able to bend or adjust easily to changing schedules.', 'Evening online courses offer flexible study hours.'],
      ['portfolio', 'noun', 'A collection of real projects showing a person’s work.', 'A strong project portfolio impresses hiring managers.'],
    ],
    tf: [
      ['Micro-credentials always require quitting your current full-time job.', false, 'Workers complete targeted evening certificates while keeping their jobs.'],
      ['Employers often look closely at real project portfolios alongside certificates.', true, 'Employers value verified portfolios showing what candidates can build.'],
    ],
    mcqs: [
      ['How long does a typical micro-credential certificate take?', ['Six to twelve weeks', 'Four to six years', 'Two days', 'Eighteen months minimum'], 0, 'Professionals complete targeted six-to-twelve-week certificate projects.'],
      ['Why have micro-credentials grown popular?', ['Workplace tools change quickly and adults need flexible upskilling', 'Universities stopped teaching math', 'All jobs disappeared', 'Books became illegal'], 0, 'Rapid workplace shifts created demand for fast, flexible skill updates.'],
    ],
  },
  {
    id: 'mat-reading-b1-15',
    title: 'Why Handwriting Notes Still Beats Typing in Class',
    topic: 'Education',
    durationMinutes: 13,
    summary: 'Find out why slower pen-and-paper note-taking leads to stronger conceptual recall.',
    lessonBody:
      'Typing notes on a laptop feels fast and effortless—so fast that many students accidentally become human tape recorders, typing nearly every word a teacher speaks without thinking deeply about meaning.\n\nWhen you write notes by hand in a paper notebook, you simply cannot write fast enough to copy every word verbatim. Instead, your brain must listen actively, judge what matters most, and rephrase ideas in your own shorthand. Studies consistently show that this extra mental filtering during class helps handwritten note-takers answer big-picture exam questions days later.',
    keyExamples: ['Fast typists often copy lectures without processing meaning.', 'Handwriting forces your brain to summarize key ideas live.'],
    vocab: [
      ['verbatim', 'adverb / adjective', 'In the exact same words originally spoken or written.', 'You cannot write fast enough by hand to copy lectures verbatim.'],
      ['rephrase', 'verb', 'To express an idea again using different, clearer words.', 'Rephrasing notes in your own words deepens understanding.'],
    ],
    tf: [
      ['Laptop users remember big-picture concepts better specifically because they type every word.', false, 'Typing verbatim skips mental filtering, hurting conceptual recall compared to summarizing by hand.'],
      ['Writing slower by hand pushes the brain to decide what ideas matter most.', true, 'Because handwriting is slower, you actively filter and rephrase main ideas.'],
    ],
    mcqs: [
      ['What trap do fast laptop note-takers fall into?', ['Typing every spoken word passively without processing meaning', 'Forgetting to charge pens', 'Drawing too many charts', 'Leaving class early'], 0, 'They become human tape recorders, copying words without deep thinking.'],
      ['What type of exam question do handwritten note-takers perform better on?', ['Big-picture conceptual questions', 'Typing speed tests', 'Keyboard shortcut quizzes', 'Font identification'], 0, 'Extra mental filtering helps answer big-picture exam questions.'],
    ],
  },
  {
    id: 'mat-reading-b1-16',
    title: 'The Halo Effect: Why One Trait Colors Everything',
    topic: 'Psychology',
    durationMinutes: 13,
    summary: 'Spot a sneaky mental shortcut that shapes how we judge brands, strangers, and coworkers.',
    lessonBody:
      'Suppose you buy a sleek, well-designed toaster from a brand you admire. Without testing it yet, you might automatically assume their blenders, coffee makers, and customer service are equally brilliant. Psychologists call this mental shortcut the "halo effect."\n\nOur brains hate leaving blanks, so when we notice one clear positive quality—such as a speaker’s warm smile, tidy slide deck, or confident voice—we quietly fill in other unseen traits like honesty or deep expertise. Knowing about the halo effect helps you slow down, separate charisma from real evidence, and make fairer decisions at work.',
    keyExamples: ['One strong positive trait leads us to assume other strengths.', 'Awareness helps separate surface charisma from real evidence.'],
    vocab: [
      ['shortcut', 'noun', 'A quicker way of thinking or traveling that skips steps.', 'Mental shortcuts save time but sometimes cause bias.'],
      ['charisma', 'noun', 'Personal charm that attracts and inspires other people.', 'Separate a speaker’s charisma from solid data.'],
    ],
    tf: [
      ['The halo effect only applies to kitchen appliances, never to people.', false, 'It also affects how we judge speakers, strangers, and coworkers.'],
      ['Noticing the halo effect helps us weigh real evidence more fairly.', true, 'Awareness helps separate charm from real evidence in decisions.'],
    ],
    mcqs: [
      ['Why does the brain create the halo effect?', ['It fills in unknown traits based on one clear impression', 'It forgets every positive experience', 'It prefers broken objects', 'It ignores visual design'], 0, 'Our brains dislike leaving blanks and fill in unseen qualities from one strong impression.'],
      ['How can you guard against the halo effect?', ['Slow down and look for real evidence beyond style or charm', 'Never smile at coworkers', 'Stop buying new products', 'Avoid reading resumes'], 0, 'Slow down and separate charisma from actual evidence.'],
    ],
  },
  {
    id: 'mat-reading-b1-17',
    title: 'Decision Fatigue: Why Evening Choices Feel Harder',
    topic: 'Psychology',
    durationMinutes: 13,
    summary: 'Learn why making hundreds of tiny daily decisions drains willpower by dinner time.',
    lessonBody:
      'Have you noticed how easy it feels to pick a healthy breakfast and organize emails at nine in the morning, yet by seven at night even choosing dinner takes exhausting debate? Psychologists describe this mental slowdown as decision fatigue.\n\nFrom deciding what clothes to wear to answering fifty quick chat messages, every choice spends a small drop of mental energy. When your decision tank runs low at night, you become more likely to delay important tasks or buy impulse snacks. Reducing small daily choices—like laying out gym gear the night before—saves willpower for things that truly matter.',
    keyExamples: ['Every minor daily choice spends mental energy.', 'Automating small routines saves willpower for important goals.'],
    vocab: [
      ['exhausting', 'adjective', 'Making you feel completely drained of energy.', 'Constant small choices become exhausting by evening.'],
      ['impulse', 'noun', 'A sudden urge to act or buy without planning ahead.', 'Low willpower makes impulse snacks harder to resist.'],
    ],
    tf: [
      ['Willpower stays equally fresh at midnight even after hundreds of hard choices.', false, 'Repeated choices drain mental energy by evening, causing decision fatigue.'],
      ['Preparing clothes or breakfast the night before saves morning decision energy.', true, 'Reducing small choices preserves willpower for bigger priorities.'],
    ],
    mcqs: [
      ['What is a common sign of decision fatigue at night?', ['Delaying tasks or making impulse choices', 'Solving math problems twice as fast', 'Having boundless energy', 'Forgetting how to speak'], 0, 'Tired brains are more likely to delay hard tasks or grab impulse snacks.'],
      ['What practical habit reduces decision fatigue?', ['Setting out tomorrow’s clothes or gym gear in advance', 'Answering twice as many messages', 'Skipping lunch', 'Changing routines every single day'], 0, 'Reducing minor choices by prepping gear saves mental energy.'],
    ],
  },
  {
    id: 'mat-reading-b1-18',
    title: 'Why Procrastination Is About Emotions, Not Laziness',
    topic: 'Psychology',
    durationMinutes: 14,
    summary: 'Discover why people put off tasks they care about—and how shrinking the first step helps.',
    lessonBody:
      'People who delay starting an essay or tax form often blame themselves for being lazy or disorganized. Yet psychologists studying procrastination discovered something surprising: procrastinators usually care deeply about doing well.\n\nInstead of a time-management flaw, putting off work is often an emotional defense against boredom, confusion, or fear of looking imperfect. Scrolling social media gives the brain a tiny burst of instant relief from uncomfortable stress. Breaking a scary project into a laughable five-minute starter step—"just open the file and write three messy bullet points"—calms that alarm and restores momentum.',
    keyExamples: ['Procrastination often protects against fear of imperfection.', 'A five-minute starter step calms emotional resistance.'],
    vocab: [
      ['procrastination', 'noun', 'Habitually delaying necessary tasks until later.', 'Perfectionism often fuels procrastination before big deadlines.'],
      ['momentum', 'noun', 'Forward energy that makes continuing a task feel easier.', 'Writing three rough notes creates immediate momentum.'],
    ],
    tf: [
      ['Psychologists say procrastinators delay tasks mostly because they do not care.', false, 'Procrastinators often care deeply and fear looking imperfect.'],
      ['Making the first step tiny helps lower stress and start working.', true, 'A five-minute starter step calms emotional alarm and builds momentum.'],
    ],
    mcqs: [
      ['What triggers procrastination according to psychologists?', ['Uncomfortable feelings like boredom, confusion, or fear of imperfection', 'Having too much free time on weekends', 'Broken alarm clocks', 'Writing too fast'], 0, 'Putting off tasks is an emotional defense against boredom, confusion, or fear.'],
      ['What starter step helps beat procrastination?', ['Opening the file and writing three messy bullet points', 'Waiting for inspiration at midnight', 'Deleting the whole calendar', 'Reading twenty extra books first'], 0, 'Starting with a tiny five-minute step breaks emotional resistance.'],
    ],
  },
  {
    id: 'mat-reading-b1-19',
    title: 'The Zeigarnik Effect: Why Unfinished Tasks Lingering in Mind',
    topic: 'Psychology',
    durationMinutes: 13,
    summary: 'Learn why your brain replays unfinished chores at 2 AM—and how a quick checklist stops it.',
    lessonBody:
      'In the 1920s, psychologist Bluma Zeigarnik noticed that restaurant waiters could remember dozens of complicated unpaid meal orders effortlessly—yet forgot the details moments after customers paid the bill. Her discovery became known as the Zeigarnik Effect.\n\nOur brains keep open mental tabs running on any unfinished task, interrupting focus and even waking us up at night with nagging reminders. Simply writing a concrete plan on paper—naming exactly when and where you will finish the task tomorrow—convinces your brain the task is safely tracked, letting your mind finally switch off and rest.',
    keyExamples: ['Waiters forgot meal orders right after bills were paid.', 'Writing a concrete plan closes nagging open mental tabs.'],
    vocab: [
      ['nagging', 'adjective', 'Persistently troubling or reminding you in an annoying way.', 'Nagging thoughts about emails can interrupt evening rest.'],
      ['concrete', 'adjective', 'Specific, clear, and real rather than vague.', 'Write a concrete time on your calendar to close mental loops.'],
    ],
    tf: [
      ['Waiters remembered paid orders much longer than unpaid orders.', false, 'They remembered unpaid orders effortlessly and forgot them right after bills were paid.'],
      ['Writing down a clear plan for tomorrow helps quiet unfinished thoughts.', true, 'Naming when and where you will finish it reassures your brain to rest.'],
    ],
    mcqs: [
      ['Who inspired Bluma Zeigarnik’s famous memory observation?', ['Restaurant waiters', 'Train conductors', 'Chess grandmasters', 'Library clerks'], 0, 'She noticed restaurant waiters remembered unpaid orders until the bill settled.'],
      ['How can you stop unfinished tasks from keeping you awake?', ['Write down a concrete plan for when and where to handle them', 'Drink strong espresso before bed', 'Avoid making lists ever', 'Start every task at midnight'], 0, 'A specific written plan signals that the task is safely tracked.'],
    ],
  },
  {
    id: 'mat-reading-b1-20',
    title: 'How Tiny Habit Stacking Builds Lasting Routines',
    topic: 'Psychology',
    durationMinutes: 12,
    summary: 'Attach a new two-minute English or stretching habit onto something you already do daily.',
    lessonBody:
      'Starting a brand-new habit from scratch—like promising to study vocabulary every afternoon "whenever I remember"—usually fades within ten days because life gets busy and motivation disappears. Behavioral researchers suggest a far simpler tool called habit stacking.\n\nInstead of picking a vague time, attach your new action right after an automatic routine you never skip, such as brushing your teeth or pouring morning coffee. For example: "Right after I pour my morning coffee, I will review five English flashcards." Because your existing habit acts like a built-in alarm clock, the new routine sticks effortlessly.',
    keyExamples: ['Vague promises fade quickly when schedules get busy.', 'Anchor a new habit directly onto an existing daily routine.'],
    vocab: [
      ['anchor', 'verb', 'To attach securely so something stays steady in place.', 'Anchor your study habit right after morning breakfast.'],
      ['fade', 'verb', 'To slowly disappear or lose strength.', 'Unanchored resolutions often fade within two weeks.'],
    ],
    tf: [
      ['Habit stacking relies on picking random times each week whenever you feel motivated.', false, 'It attaches the new action right after an automatic daily routine you never skip.'],
      ['Existing daily routines act as reliable reminders for new habits.', true, 'Your existing habit acts like a built-in alarm clock.'],
    ],
    mcqs: [
      ['Which is an example of habit stacking?', ['Reviewing five flashcards right after pouring morning coffee', 'Promising to study someday next month', 'Buying three new notebooks', 'Setting twenty random alarms'], 0, 'Pairing a new two-minute task right after morning coffee is habit stacking.'],
      ['Why do vague "whenever I remember" goals usually fail?', ['Daily busyness crowds them out once motivation dips', 'Flashcards expire after one day', 'Coffee prevents memory', 'Nobody likes afternoons'], 0, 'When schedules get busy and motivation drops, unanchored goals fade.'],
    ],
  },
  {
    id: 'mat-reading-b1-21',
    title: 'How Micro-Loans Empower Small Neighborhood Bakers',
    topic: 'Society',
    durationMinutes: 13,
    summary: 'Explore how tiny community loans help local craftspeople buy equipment without bank barriers.',
    lessonBody:
      'Big commercial banks rarely spend time reviewing a two-thousand-dollar loan application from a home seamstress who wants an industrial sewing machine or a baker hoping to buy a second oven. Traditional paperwork costs the bank too much to process small amounts.\n\nCommunity micro-loan programs fill that gap. Groups of local savers pool modest funds and lend small amounts with fair terms and free business mentoring. When a neighborhood baker doubles output with a reliable oven, she hires an assistant, buys local flour, and repays the loan so the same money can help the next entrepreneur.',
    keyExamples: ['Big banks often skip very small business loan requests.', 'Repaid micro-loans circulate to fund the next entrepreneur.'],
    vocab: [
      ['entrepreneur', 'noun', 'A person who starts and runs their own business.', 'Micro-loans give first-time entrepreneurs a vital start.'],
      ['modest', 'adjective', 'Relatively small or moderate in size or cost.', 'Savers pool modest contributions to back neighborhood shops.'],
    ],
    tf: [
      ['Traditional commercial banks eagerly compete to process tiny two-thousand-dollar loans.', false, 'Large banks rarely review very small loans due to high processing costs.'],
      ['Money repaid from one baker’s micro-loan helps support future local businesses.', true, 'Repaid loans circulate so the same money helps the next entrepreneur.'],
    ],
    mcqs: [
      ['Besides money, what do many micro-loan programs offer?', ['Free business mentoring', 'Free plane tickets', 'Luxury storefronts', 'Ten-year tax vacations'], 0, 'They lend small amounts alongside fair terms and free business mentoring.'],
      ['How does one baker’s success help the wider neighborhood?', ['She hires help and buys local ingredients', 'She closes her doors early', 'She moves out of the city', 'She stops baking bread'], 0, 'She hires an assistant and buys local flour while repaying the loan.'],
    ],
  },
  {
    id: 'mat-reading-b1-22',
    title: 'Why Cities Need Third Places Beyond Home and Work',
    topic: 'Society',
    durationMinutes: 14,
    summary: 'Learn sociologist Ray Oldenburg’s idea of welcoming cafes, parks, and clubs that fight loneliness.',
    lessonBody:
      'Think about where you spend ninety percent of your week: most adults bounce strictly between home ("the first place") and their workplace or school ("the second place"). Sociologist Ray Oldenburg warned that losing casual "third places"—like corner cafes, barbershops, libraries, and neighborhood parks—makes modern life surprisingly isolating.\n\nA healthy third place requires no expensive tickets or strict schedules. Regulars drop by simply to read a newspaper, debate local sports, or nod to familiar faces across the room. Those relaxed, low-stakes friendships remind residents they belong to a caring community.',
    keyExamples: ['Third places sit casually between home and workplace.', 'Low-stakes neighborhood friendships combat modern isolation.'],
    vocab: [
      ['isolating', 'adjective', 'Making a person feel cut off and lonely.', 'Commuting straight from work to home can feel isolating.'],
      ['regular', 'noun', 'A customer or visitor who comes to a place often.', 'Morning regulars gather around the bakery counter.'],
    ],
    tf: [
      ['According to Ray Oldenburg, your office is considered your "third place."', false, 'Home is the first place, work/school is the second, and casual public spaces are third places.'],
      ['Third places do not require expensive tickets or strict memberships.', true, 'A healthy third place requires no expensive tickets or strict schedules.'],
    ],
    mcqs: [
      ['Which is an example of a "third place"?', ['A welcoming corner cafe or neighborhood park', 'Your private bedroom', 'A locked corporate boardroom', 'An interstate highway'], 0, 'Corner cafes, barbershops, libraries, and parks are classic third places.'],
      ['Why do third places matter socially?', ['They create relaxed friendships and a sense of belonging', 'They replace sleeping at night', 'They raise office salaries', 'They eliminate city buses'], 0, 'Relaxed, low-stakes friendships remind people they belong to a community.'],
    ],
  },
  {
    id: 'mat-reading-b1-23',
    title: 'How Public Museums Opened Digital Vaults to the World',
    topic: 'Society',
    durationMinutes: 13,
    summary: 'Visit priceless paintings and ancient artifacts online through high-resolution open museum collections.',
    lessonBody:
      'Even the world’s largest museums can only hang about five percent of their paintings and sculptures in public galleries at one time; the rest sit safely inside climate-controlled basements. For students living far from London, Cairo, or Tokyo, seeing those treasures in person once seemed impossible.\n\nOver the past decade, major museums photographed hundreds of thousands of artifacts in ultra-high resolution and uploaded them free online. Anyone with a phone can zoom closely enough to study individual brushstrokes on an oil painting or examine pottery stamps from three thousand years ago—bringing shared human heritage into every classroom.',
    keyExamples: ['Museums display only about five percent of items at once.', 'Free ultra-high-resolution archives open collections globally.'],
    vocab: [
      ['artifact', 'noun', 'An object made by humans in the past, such as ancient pottery or tools.', 'Online archives let students examine fragile artifacts closely.'],
      ['heritage', 'noun', 'Valuable traditions, art, and buildings passed down from earlier generations.', 'Digital collections share cultural heritage worldwide.'],
    ],
    tf: [
      ['Large museums display ninety-five percent of their collections on gallery walls.', false, 'Even huge museums display only about five percent of their items at once.'],
      ['Online visitors can zoom in close enough to inspect brushstrokes.', true, 'High-resolution photos let anyone zoom closely onto brushstrokes.'],
    ],
    mcqs: [
      ['Where are most museum items kept when not on gallery walls?', ['Inside climate-controlled basements', 'In gift shops', 'In outdoor tents', 'In public buses'], 0, 'About ninety-five percent sit inside climate-controlled basements.'],
      ['Who benefits from open digital museum vaults?', ['Students and curious learners anywhere with internet access', 'Only full-time security guards', 'Only oil painters', 'Only museum ticket sellers'], 0, 'Anyone with a phone or classroom screen can explore them freely.'],
    ],
  },
  {
    id: 'mat-reading-b1-24',
    title: 'Why Flexible Work Schedules Changed Suburban Cafes',
    topic: 'Society',
    durationMinutes: 12,
    summary: 'See how hybrid remote work shifted lunch crowds from downtown skyscrapers to quiet neighborhoods.',
    lessonBody:
      'Before remote work became widespread, suburban coffee shops and bakeries stood nearly empty by nine thirty every weekday morning while downtown office towers buzzed with long lunch lines. Today, hybrid schedules have reshaped neighborhood streets.\n\nWhen designers, teachers, and engineers work from home two or three days a week, they walk down local blocks at noon for fresh soup, pick up dry cleaning between meetings, and hold casual coffee chats near home. Small neighborhood main streets—once sleepy from Monday to Friday—are enjoying steady daytime life again.',
    keyExamples: ['Hybrid work shifted daytime foot traffic to neighborhoods.', 'Local main streets enjoy busier weekday lunches.'],
    vocab: [
      ['hybrid', 'adjective', 'Combining two different ways of working, such as home and office.', 'A hybrid schedule mixes three office days with two remote days.'],
      ['suburban', 'adjective', 'Relating to residential neighborhoods outside a city center.', 'Suburban bakeries now stay lively past morning rush hour.'],
    ],
    tf: [
      ['Suburban coffee shops have fewer weekday lunch customers now than before hybrid work.', false, 'Neighborhood streets enjoy steady daytime customers again on weekdays.'],
      ['Remote workers often walk to nearby shops between meetings.', true, 'They walk down local blocks for lunch or errands between meetings.'],
    ],
    mcqs: [
      ['What happened to suburban shops before hybrid schedules?', ['They stayed nearly empty after morning commute hours', 'They stayed open 24 hours with lines', 'They sold only airplane tickets', 'They banned laptop users'], 0, 'They used to stand nearly empty by nine thirty on weekdays.'],
      ['How has remote work affected neighborhood main streets?', ['Brought back steady weekday daytime business', 'Forced every bakery to close', 'Removed all crosswalks', 'Ended weekend markets'], 0, 'Neighborhood main streets are enjoying steady daytime life again.'],
    ],
  },
  {
    id: 'mat-reading-b1-25',
    title: 'How Oyster Reefs Protect Coastal Towns from Storms',
    topic: 'Environment',
    durationMinutes: 13,
    summary: 'Learn how restoring living shellfish reefs filters murky bay water and calms ocean waves.',
    lessonBody:
      'Coastal engineers once built tall concrete seawalls to hold back rising storm waves, only to watch concrete crack under relentless ocean force while nearshore fish vanished. Now many cities are rebuilding living oyster reefs instead.\n\nYoung oysters attach onto recycled restaurant shells placed along shallow bays, locking together into rugged underwater ridges. One adult oyster filters up to two hundred liters of murky water every day, clearing bays so underwater seagrass can thrive. Better still, rough oyster reefs break incoming wave energy gently before storms reach neighborhood docks and marshlands.',
    keyExamples: ['Restored oyster reefs break storm wave energy gently.', 'One adult oyster filters two hundred liters of water daily.'],
    vocab: [
      ['relentless', 'adjective', 'Continuing steadily without ever stopping or weakening.', 'Relentless ocean waves wore down rigid concrete walls.'],
      ['murky', 'adjective', 'Dark, cloudy, and difficult to see through.', 'Filter-feeding oysters turn murky bays sparkling clear.'],
    ],
    tf: [
      ['Recycled restaurant shells can help start new living oyster reefs.', true, 'Young oysters attach onto recycled restaurant shells placed in bays.'],
      ['Oyster reefs make coastal water dirtier and block seagrass growth.', false, 'Oysters filter water clearly so underwater seagrass can thrive.'],
    ],
    mcqs: [
      ['How much water can a single adult oyster filter per day?', ['Up to two hundred liters', 'Two drops', 'Ten thousand gallons', 'Half a cup'], 0, 'One adult oyster filters up to two hundred liters daily.'],
      ['Why do oyster reefs sometimes outperform concrete seawalls?', ['They absorb wave energy naturally and improve water quality', 'They float out to sea', 'They cost zero shells', 'They freeze bay water'], 0, 'Living reefs break wave energy and restore clear water for seagrass and fish.'],
    ],
  },
  {
    id: 'mat-reading-b1-26',
    title: 'Turning Coffee Grounds into Gourmet Mushrooms',
    topic: 'Environment',
    durationMinutes: 12,
    summary: 'Follow a clever circular economy loop from morning espresso bars to local dinner tables.',
    lessonBody:
      'Every morning, busy city coffee shops brew hundreds of cups of espresso and dump kilos of warm, damp coffee grounds straight into garbage bags. In a landfill, rotting coffee waste releases methane gas that warms the planet.\n\nUrban farmers spotted an opportunity inside that fragrant waste. Because coffee grounds are naturally steamed during brewing, they make an ideal clean bed for growing delicious oyster mushrooms. Farmers collect buckets from cafes by cargo bike, harvest fresh mushrooms inside shaded city basements two weeks later, and sell those mushrooms right back to neighborhood restaurants.',
    keyExamples: ['Brewed coffee grounds are already clean and steamed.', 'Farmers grow oyster mushrooms in cafe grounds in two weeks.'],
    vocab: [
      ['circular', 'adjective', 'Designed so waste from one step feeds the next step.', 'Coffee-to-mushroom farming is a neat circular business.'],
      ['fragrant', 'adjective', 'Having a pleasant, noticeable smell.', 'Freshly brewed coffee grounds smell warm and fragrant.'],
    ],
    tf: [
      ['Throwing damp coffee grounds in landfills produces helpful oxygen gas.', false, 'In landfills, rotting coffee grounds release methane gas.'],
      ['Urban farmers transport collected grounds using cargo bikes.', true, 'Farmers collect buckets from cafes by cargo bike.'],
    ],
    mcqs: [
      ['Why are brewed coffee grounds good for growing mushrooms?', ['Hot brewing already steamed and cleaned them', 'They contain chemical fertilizer', 'They glow in dark basements', 'They stay frozen for years'], 0, 'Brewing steams the grounds, creating an ideal clean growing bed.'],
      ['How long does it take to harvest the mushrooms?', ['About two weeks', 'Two hours', 'Six months', 'One full year'], 0, 'Farmers harvest fresh mushrooms two weeks later.'],
    ],
  },
  {
    id: 'mat-reading-b1-27',
    title: 'Why Wildlife Bridges Save Deer and Bears Across Highways',
    topic: 'Environment',
    durationMinutes: 13,
    summary: 'See how grassy overpasses reconnect divided forest habitats above busy expressways.',
    lessonBody:
      'Multi-lane highways help travelers cross countries quickly, yet to forest animals they look like terrifying rivers of rushing steel. Bears, elk, and tortoises cut off from seasonal feeding grounds or mates either starve in shrinking woods or risk fatal highway crossings.\n\nAcross Canada, Europe, and California, engineers now build wide green wildlife bridges arched high over busy roads. Planted with native bushes, rocks, and wildflowers—with tall fences guiding animals safely onto the bridge—these grassy overpasses have cut animal-car collisions by more than eighty percent where built.',
    keyExamples: ['Highways split animal populations from mates and food.', 'Grassy overpasses cut animal-vehicle collisions by over eighty percent.'],
    vocab: [
      ['habitat', 'noun', 'The natural home environment where an animal or plant lives.', 'Overpasses reconnect divided forest habitats safely.'],
      ['collision', 'noun', 'A crash between two moving objects.', 'Wildlife crossings prevent dangerous nighttime collisions.'],
    ],
    tf: [
      ['Wildlife bridges are made of bare, noisy metal grates with bright spotlights.', false, 'They are wide grassy bridges planted with native bushes, rocks, and wildflowers.'],
      ['Animal-car crashes drop sharply where wildlife bridges exist.', true, 'Collisions dropped by more than eighty percent where built.'],
    ],
    mcqs: [
      ['What guides animals safely toward the overpass instead of the road?', ['Tall roadside fences', 'Traffic police', 'Bright red signs', 'Food bowls on asphalt'], 0, 'Tall fences guide animals safely onto the grassy bridge.'],
      ['Why do animals need to cross highways in the first place?', ['To reach seasonal food, water, and mates', 'To chase passing trucks', 'To sleep on warm asphalt', 'To count car headlights'], 0, 'Separated habitats cut animals off from seasonal feeding grounds and mates.'],
    ],
  },
  {
    id: 'mat-reading-b1-28',
    title: 'Building a Capsule Wardrobe That Simplifies Mornings',
    topic: 'Everyday Life',
    durationMinutes: 12,
    summary: 'Learn how choosing thirty versatile clothes cuts closet clutter and morning stress.',
    lessonBody:
      'Many people stand in front of an overflowing closet full of impulse purchases and still sigh, "I have nothing to wear." Too many clashing colors and rarely worn outfits make getting dressed feel strangely complicated.\n\nA capsule wardrobe reverses that clutter by focusing on twenty-five to thirty well-fitting pieces in colors that naturally match one another—like navy, cream, olive, and soft denim. Almost every shirt pairs smoothly with every jacket and pair of trousers. Packing for trips takes ten minutes, laundry stays manageable, and every item you own actually gets worn.',
    keyExamples: ['Overflowing closets can still make outfits hard to pick.', 'Matching neutral colors let nearly every piece mix effortlessly.'],
    vocab: [
      ['versatile', 'adjective', 'Able to work well in many different situations or combinations.', 'A simple navy blazer is versatile for work or dinner.'],
      ['clutter', 'noun', 'A messy crowd of unused things taking up space.', 'Clearing closet clutter makes mornings peaceful.'],
    ],
    tf: [
      ['A capsule wardrobe requires buying a new outfit every single Friday.', false, 'It relies on twenty-five to thirty versatile, well-fitting pieces.'],
      ['Choosing harmonious colors makes packing for travel much faster.', true, 'Packing takes ten minutes when every piece pairs cleanly.'],
    ],
    mcqs: [
      ['How many pieces are typically in a capsule wardrobe?', ['Twenty-five to thirty pieces', 'Two hundred pieces', 'Three pieces total', 'Five pairs of shoes only'], 0, 'It focuses on twenty-five to thirty well-fitting pieces.'],
      ['What is the main advantage of matching color tones?', ['Almost any top pairs cleanly with any jacket or trousers', 'Clothes never need washing', 'Colors shine in the dark', 'You never wear shoes'], 0, 'Neutral matching tones let nearly every shirt pair with every jacket and trouser.'],
    ],
  },
  {
    id: 'mat-reading-b1-29',
    title: 'Why Batch-Cooking Dried Beans Saves Money and Time',
    topic: 'Everyday Life',
    durationMinutes: 12,
    summary: 'Discover an easy weekend freezer trick for flavorful, budget-friendly soups and bowls.',
    lessonBody:
      'Dried chickpeas, black beans, and lentils cost pennies per serving and pack plenty of protein and fiber, yet busy cooks often skip them because soaking and simmering take planning. Canned beans are handy, though they cost more and fill recycling bins fast.\n\nA simple solution is cooking one big pot of soaked beans every other weekend while relaxing at home. Once tender with a bay leaf and garlic, drain them and freeze flat cup-sized portions in reusable bags or jars. Anytime you want quick tacos, curry, or salad on Tuesday night, homemade beans thaw in three minutes.',
    keyExamples: ['Cook one large pot of beans every other weekend.', 'Flat frozen portions thaw in three minutes on weeknights.'],
    vocab: [
      ['simmer', 'verb', 'To cook gently in hot liquid just below boiling.', 'Simmer the beans slowly with garlic and a bay leaf.'],
      ['thaw', 'verb', 'To warm frozen food until it becomes soft again.', 'Thin frozen bags thaw in minutes inside a warm pan.'],
    ],
    tf: [
      ['Frozen cooked beans take two full days to thaw on a Tuesday night.', false, 'Flat frozen portions thaw in about three minutes.'],
      ['Adding a bay leaf and garlic gives homemade beans extra flavor.', true, 'Simmering with a bay leaf and garlic seasons the pot naturally.'],
    ],
    mcqs: [
      ['Why do busy cooks often skip cooking dried beans on weeknights?', ['Soaking and simmering take advance planning and time', 'Dried beans cost more than steak', 'Supermarkets ban dried beans', 'Beans taste bitter after freezing'], 0, 'Soaking and simmering take planning that feels hard on busy weeknights.'],
      ['How should you store extra cooked beans for fast meals?', ['Freeze cup-sized portions flat in reusable bags or jars', 'Leave them on the warm stove all week', 'Dry them in the oven again', 'Hide them under flour'], 0, 'Freeze cup-sized portions flat in reusable bags or jars.'],
    ],
  },
  {
    id: 'mat-reading-b1-30',
    title: 'Planning a Stress-Free Day Trip by Regional Train',
    topic: 'Everyday Life',
    durationMinutes: 12,
    summary: 'Swap highway traffic jams for scenic window seats, cafe cars, and relaxed town walks.',
    lessonBody:
      'Driving out of a big city on Saturday morning often means gripping the steering wheel in slow highway traffic before spending twenty minutes circling full parking lots. Taking a morning regional train transforms the journey into part of the holiday.\n\nWithout navigation stress, friends can read novels, play cards, or sip tea while countryside farms and rivers glide past wide windows. Stepping straight out onto a historic town square near bakeries and walking trails means zero parking fees—and even if afternoon rain rolls in, riding home dry and relaxed feels effortless.',
    keyExamples: ['Regional trains turn travel hours into calm leisure time.', 'Train stations often open straight into walkable town squares.'],
    vocab: [
      ['scenic', 'adjective', 'Offering beautiful natural views along the way.', 'The coastal railway offers a scenic view of cliffs and harbors.'],
      ['historic', 'adjective', 'Old and important in local history.', 'Tourists strolled through the historic town square.'],
    ],
    tf: [
      ['Regional train stations drop passengers far away in highway parking lots.', false, 'Passengers step straight out onto a historic town square near shops and trails.'],
      ['Train travelers can read or chat freely instead of watching traffic.', true, 'Without driving stress, friends can read, play cards, or sip tea.'],
    ],
    mcqs: [
      ['What weekend headache does taking the train eliminate?', ['Highway traffic jams and circling full parking lots', 'Packing snacks', 'Checking weather forecasts', 'Walking on trails'], 0, 'It eliminates gripping the wheel in traffic and hunting for parking.'],
      ['What makes the train ride itself enjoyable?', ['Wide countryside views while reading or playing cards', 'Loud highway horns', 'Changing flat tires', 'Paying bridge tolls'], 0, 'Friends can read, play cards, or watch farms and rivers glide past.'],
    ],
  },
];

export const B1_READINGS: SeedMaterialInput[] = expandReadingSpecs('B1', B1_SPECS);
