import { SeedMaterialInput } from '../curriculumSeed';
import { CompactReadingSpec, expandReadingSpecs } from './a1Readings';

const B2_SPECS: CompactReadingSpec[] = [
  {
    id: 'mat-reading-b2-psychology',
    title: 'The Spacing Effect & Why Cramming Fails Long-Term Memory',
    topic: 'Psychology',
    durationMinutes: 16,
    defaultAccent: 'en-US',
    summary: 'Examine cognitive psychology findings on desirable difficulty, active recall, and spaced language study.',
    lessonBody:
      'Before an exam, rereading highlighted notes for three uninterrupted hours feels remarkably productive. Because the material looks familiar right in front of your eyes, your brain mistakes recognition for durable mastery. Cognitive psychologists call this trap "the illusion of competence."\n\nBy contrast, spreading five 25-minute review sessions across two weeks triggers what researchers term the spacing effect. Each time you nearly forget a vocabulary phrase and work slightly harder to retrieve it from memory, neural pathways reconsolidate more deeply. Although spaced retrieval feels slower and less comfortable in the moment, students consistently retain nearly double the vocabulary a month later.',
    keyExamples: [
      'Your brain mistakes recognition for durable mastery.',
      'Each retrieval effort reconsolidates neural pathways more deeply.',
    ],
    vocab: [
      ['durable', 'adjective', 'Lasting a long time without breaking down or fading quickly.', 'Active recall builds durable memory that survives beyond test day.'],
      ['retrieve', 'verb', 'To bring information back out of memory or storage.', 'Quizzing yourself forces your brain to retrieve words actively.'],
      ['illusion of competence', 'noun phrase', 'Falsely believing you know material deeply simply because it looks familiar when reread.', 'Passive highlighting often creates an illusion of competence.'],
    ],
    tf: [
      ['Rereading highlighted notes often feels easier than testing yourself, even though retention is weaker.', true, 'The passage contrasts the comfortable feeling of familiarity with the higher effort yet stronger retention of spaced retrieval.'],
      ['According to psychologists, struggling briefly to recall a word weakens memory pathways.', false, 'Working slightly harder to retrieve nearly forgotten material strengthens and reconsolidates pathways.'],
    ],
    mcqs: [
      ['What causes "the illusion of competence" during cramming?', ['Confusing immediate visual familiarity with long-term memory mastery', 'Studying for only twenty-five minutes a day', 'Testing yourself with flashcards across two weeks', 'Sleeping eight hours before a final exam'], 0, 'Seeing familiar text during continuous rereading tricks the brain into thinking it has mastered the content.'],
      ['Why is spaced study more effective one month after learning?', ['Repeated retrieval after slight forgetting strengthens memory consolidation', 'It reduces the total number of words in a language', 'It relies purely on passive highlighting', 'Students never feel challenged while spacing sessions'], 0, 'Repeated effortful retrieval reconsolidates neural connections.'],
    ],
  },
  {
    id: 'mat-reading-b2-education',
    title: 'Active Seminars vs. Passive Lectures in Modern Universities',
    topic: 'Education',
    durationMinutes: 15,
    defaultAccent: 'en-GB',
    summary: 'Compare traditional lecture halls with peer-instruction classrooms where students debate concepts aloud.',
    lessonBody:
      'Walk into an introductory university course today and you may notice an unexpected hum of conversation. Rather than lecturing uninterrupted for ninety minutes, many instructors now assign short explanatory videos before class and devote live seminar time to structured peer debate.\n\nIn a peer-instruction model, the professor poses a challenging conceptual question, gives students two minutes to commit to an answer individually, and then asks neighbors to defend their reasoning to one another. Even when neither student initially feels certain, explaining evidence aloud exposes hidden misconceptions immediately—turning passive listeners into active analytical communicators.',
    keyExamples: [
      'Instructors devote live seminar time to structured peer debate.',
      'Explaining evidence aloud exposes hidden misconceptions immediately.',
    ],
    vocab: [
      ['devote', 'verb', 'To dedicate time, energy, or resources to a specific purpose.', 'She devotes twenty minutes every morning to reading English editorials.'],
      ['misconception', 'noun', 'A mistaken belief or wrong understanding of an idea.', 'Discussing examples together clears up grammar misconceptions quickly.'],
    ],
    tf: [
      ['In peer instruction, students skip individual thinking and immediately copy a partner’s answer.', false, 'Students first commit to an answer individually for two minutes before discussing with neighbors.'],
      ['Defending an answer aloud helps uncover unclear reasoning in real time.', true, 'The passage explicitly says explaining evidence aloud exposes hidden misconceptions immediately.'],
    ],
    mcqs: [
      ['How is classroom time used differently in the peer-instruction model?', ['Explanations happen beforehand via short videos so live time focuses on debate and problem solving', 'Students watch silent documentaries for ninety minutes', 'Professors forbid students from speaking to neighbors', 'Only final exam scores count toward learning'], 0, 'Pre-assigned videos free live class time for active conceptual questions and discussion.'],
      ['What must students do right before discussing a question with neighbors?', ['Commit to an individual answer for two minutes', 'Leave the room for lunch', 'Write a five-page essay', 'Ask the dean for hints'], 0, 'The professor gives students two minutes to commit individually first.'],
    ],
  },
  {
    id: 'mat-reading-b2-03',
    title: 'Why Right-to-Repair Laws Are Reshaping Consumer Electronics',
    topic: 'Technology',
    durationMinutes: 15,
    summary: 'Analyze the policy debate over glued batteries, diagnostic manuals, and sustainable electronics repair.',
    lessonBody:
      'For decades, replacing a worn battery or cracked screen on an appliance was straightforward: a few standard screws granted access to modular components sold at corner repair counters. Gradually, sleek smartphones and sealed laptops began relying on industrial adhesives, proprietary screws, and software locks that rejected third-party replacement parts—turning minor faults into premature electronics waste.\n\nIn response, consumer advocates and lawmakers across Europe and North America have enacted "right-to-repair" rules requiring manufacturers to supply spare parts, diagnostic schematics, and standard fasteners for years after sale. Manufacturers once warned that open repair might compromise safety, yet early evidence shows clear guides actually extend device lifespans without harming quality.',
    keyExamples: ['Proprietary screws and glue turned minor faults into e-waste.', 'Right-to-repair laws require spare parts and schematics.'],
    vocab: [
      ['proprietary', 'adjective', 'Owned exclusively by one company and incompatible with standard tools.', 'Proprietary screws block independent shops from opening laptops.'],
      ['premature', 'adjective', 'Happening too soon before the expected end.', 'Sealed batteries cause premature disposal of otherwise healthy phones.'],
    ],
    tf: [
      ['Manufacturers initially welcomed right-to-repair rules with zero objections.', false, 'Manufacturers warned open repair might compromise safety before early evidence proved otherwise.'],
      ['Right-to-repair rules push companies to provide spare parts and repair schematics.', true, 'Lawmakers require spare parts, diagnostic schematics, and standard fasteners.'],
    ],
    mcqs: [
      ['Which design trend increased electronic waste?', ['Industrial glue, proprietary screws, and software part locks', 'Standard metal screws and replaceable batteries', 'Printed instruction booklets', 'Bigger screen sizes'], 0, 'Adhesives, proprietary screws, and part locks turned small repairs into premature waste.'],
      ['What do early outcomes under right-to-repair laws show?', ['Clear repair guides extend device lifespans safely', 'Phones catch fire instantly', 'Every repair shop closed down', 'Prices doubled overnight'], 0, 'Early evidence shows open guides extend lifespans without harming quality.'],
    ],
  },
  {
    id: 'mat-reading-b2-04',
    title: 'Open-Source Software Powers Everyday Infrastructure Silently',
    topic: 'Technology',
    durationMinutes: 15,
    summary: 'Discover how volunteer-maintained public codebases support hospitals, airlines, and web servers.',
    lessonBody:
      'When consumers use banking apps, hospital monitors, or flight booking portals, they naturally assume those polished systems were built entirely behind locked corporate walls. Surprisingly, nearly every major digital platform rests on shared open-source building blocks maintained openly by global developer communities.\n\nOpen-source licenses allow engineers anywhere to inspect code for bugs, propose security patches, and adapt tools freely rather than reinventing core cryptography or networking software from scratch. However, recent security audits highlighted a fragile vulnerability: several critical libraries supporting Fortune 500 websites were quietly maintained by one overworked volunteer in their spare evenings, prompting major tech firms to finally fund ongoing maintenance fellowships.',
    keyExamples: ['Modern apps rely heavily on shared open-source libraries.', 'Overworked solo maintainers prompted corporate maintenance grants.'],
    vocab: [
      ['cryptography', 'noun', 'The practice of encoding data securely so only authorized users read it.', 'Modern web browsers rely on peer-reviewed open cryptography.'],
      ['vulnerability', 'noun', 'A weak point that leaves a system exposed to failure or attack.', 'Audits uncovered a hidden vulnerability in unmaintained code.'],
    ],
    tf: [
      ['Major banking and airline platforms use zero open-source software.', false, 'Nearly every major platform rests on shared open-source building blocks.'],
      ['Some critical software libraries were maintained by a single unpaid volunteer.', true, 'Audits revealed critical libraries maintained by one overworked volunteer.'],
    ],
    mcqs: [
      ['Why do engineers inspect and reuse open-source code?', ['To catch bugs collaboratively and avoid reinventing core tools', 'To hide errors from coworkers', 'Because private code cannot run online', 'To slow down web browsers'], 0, 'Open licenses allow engineers to inspect bugs, patch security, and share reliable foundations.'],
      ['How did tech firms respond to fragile volunteer-run libraries?', ['By funding ongoing maintenance fellowships', 'By banning all open-source software', 'By deleting public repositories', 'By charging volunteers fees'], 0, 'Firms began funding ongoing maintenance fellowships.'],
    ],
  },
  {
    id: 'mat-reading-b2-05',
    title: 'Precision Irrigation Sensors Help Farms Cut Water Use',
    topic: 'Technology',
    durationMinutes: 14,
    summary: 'See how soil-moisture probes and satellite maps keep crops thriving with far less groundwater.',
    lessonBody:
      'Agriculture accounts for roughly seventy percent of global freshwater withdrawals, yet traditional overhead sprinklers often water entire fields on a fixed calendar—drenching damp clay valleys while leaving sandy hilltops parched. Much of that sprayed water evaporates in afternoon winds before roots can absorb a drop.\n\nPrecision irrigation replaces guesswork with targeted telemetry. Solar-powered soil probes embedded at root depth measure exact moisture tension and radio readings to a grower’s tablet alongside local evaporation forecasts. Drip valves then release water drop by drop only into dry zones at dusk, maintaining or even boosting orchard harvests while cutting total water draw by up to thirty percent.',
    keyExamples: ['Traditional sprinklers waste water through afternoon evaporation.', 'Drip valves target dry root zones using live soil readings.'],
    vocab: [
      ['parched', 'adjective', 'Extremely dry and needing water urgently.', 'Sandy hilltops remained parched even after heavy spraying.'],
      ['withdrawal', 'noun', 'The act of taking water or resources out of a supply.', 'Agriculture represents most global freshwater withdrawals.'],
    ],
    tf: [
      ['Traditional calendar-based sprinklers often overwater wet spots while under-watering dry hills.', true, 'Fixed schedules drench damp valleys while sandy hilltops stay parched.'],
      ['Precision drip systems usually spray water high into windy afternoon air.', false, 'Drip valves release water drop by drop near roots at dusk.'],
    ],
    mcqs: [
      ['How much water draw can precision irrigation save while keeping yields strong?', ['Up to thirty percent', 'Exactly ninety-nine percent', 'Zero percent', 'Two percent'], 0, 'Precision drip irrigation can cut total water draw by up to thirty percent.'],
      ['What guides when drip valves open?', ['Root-depth soil probes and evaporation forecasts', 'Calendar holidays only', 'Moonlight brightness', 'Random timers'], 0, 'Solar probes measure soil moisture tension alongside evaporation forecasts.'],
    ],
  },
  {
    id: 'mat-reading-b2-06',
    title: 'Algorithmic Pricing & Dynamic Surge Fees in Everyday Life',
    topic: 'Technology',
    durationMinutes: 15,
    summary: 'Examine how real-time demand models change prices for rideshares, concerts, and hotel rooms.',
    lessonBody:
      'Once upon a time, the price printed on a concert poster or train timetable stayed fixed for months regardless of rainstorms or sold-out stadiums. Today, automated pricing algorithms scan weather shifts, remaining inventory, and browsing demand every few seconds to raise or lower quotes dynamically.\n\nEconomists argue dynamic pricing balances scarce supply during peak spikes—encouraging extra rideshare drivers onto rainy downtown streets when travelers desperately need rides. Critics counter that opaque surge pricing punishes commuters who lack flexible schedules and leaves buyers uncertain what a fair baseline price actually is, sparking calls for clearer price caps during emergencies.',
    keyExamples: ['Automated models adjust quotes dynamically with demand.', 'Critics warn opaque surges hurt travelers with rigid schedules.'],
    vocab: [
      ['opaque', 'adjective', 'Unclear, hidden, and difficult to inspect or understand.', 'Consumers dislike opaque pricing formulas that jump unexpectedly.'],
      ['scarce', 'adjective', 'Available only in small quantities compared to demand.', 'Prices rise sharply when downtown rides become scarce.'],
    ],
    tf: [
      ['Economists say surge pricing never affects how many drivers come out during storms.', false, 'Supporters argue higher fares encourage extra drivers onto rainy streets.'],
      ['Critics advocate clearer rules or caps during emergency spikes.', true, 'Concerns over opaque surges have sparked calls for emergency price caps.'],
    ],
    mcqs: [
      ['What signals do pricing algorithms monitor continuously?', ['Weather, remaining inventory, and live demand', 'Customer birthdays only', 'Paper newspaper ads', 'Road paint thickness'], 0, 'Algorithms scan weather shifts, inventory, and browsing demand every few seconds.'],
      ['Who do critics say suffers most from sudden surge fees?', ['Commuters without flexible travel schedules', 'Algorithms themselves', 'Hotel owners on sunny days', 'Musicians'], 0, 'Opaque surge pricing penalizes commuters who cannot wait for prices to drop.'],
    ],
  },
  {
    id: 'mat-reading-b2-07',
    title: 'How Solid-State Batteries Aim to Transform Electric Cars',
    topic: 'Technology',
    durationMinutes: 15,
    summary: 'Compare liquid-electrolyte lithium batteries against dense next-generation solid-state cells.',
    lessonBody:
      'Modern electric vehicles owe their success to lithium-ion batteries, yet liquid electrolytes inside today’s battery packs impose stubborn physical trade-offs. They are heavy, lose range noticeably in freezing winters, and can overheat if punctured in severe collisions.\n\nMaterials engineers are racing to commercialize solid-state batteries, replacing flammable liquid solvents with ultra-thin ceramic or polymer separators. Because solid electrolytes pack more energy into smaller volumes and resist extreme heat, future packs could charge from ten to eighty percent in roughly twelve minutes while doubling safety margins—though scaling factory uniformity without microscopic cracks remains a formidable engineering hurdle.',
    keyExamples: ['Solid separators replace flammable liquid electrolytes.', 'Scaling crack-free ceramic layers in factories remains challenging.'],
    vocab: [
      ['flammable', 'adjective', 'Easily catching fire and burning rapidly.', 'Replacing flammable liquids improves battery crash safety.'],
      ['formidable', 'adjective', 'Impressive and difficult to overcome.', 'Manufacturing ceramic electrolytes at scale is a formidable task.'],
    ],
    tf: [
      ['Current lithium-ion packs perform identically in freezing winters and mild spring weather.', false, 'Liquid-electrolyte packs lose range noticeably in freezing winters.'],
      ['Microscopic cracks during mass production remain a key obstacle for solid-state cells.', true, 'Scaling uniformity without microscopic cracks remains a formidable hurdle.'],
    ],
    mcqs: [
      ['What replaces the liquid electrolyte in solid-state batteries?', ['Thin ceramic or polymer separators', 'Salt water solutions', 'Pressed wood fiber', 'Liquid nitrogen'], 0, 'Engineers replace liquid solvents with ceramic or polymer separators.'],
      ['What fast-charging target could solid-state packs reach?', ['Ten to eighty percent in roughly twelve minutes', 'One hundred percent in two days', 'Five percent per hour', 'Two minutes with no charger'], 0, 'Future packs could charge from ten to eighty percent in roughly twelve minutes.'],
    ],
  },
  {
    id: 'mat-reading-b2-08',
    title: 'Why the Placebo Effect Works Even When Patients Know',
    topic: 'Science',
    durationMinutes: 15,
    summary: 'Explore surprising clinical trials showing sugar pills can relieve pain through trust and ritual.',
    lessonBody:
      'In medical testing, researchers routinely compare active medicines against inert sugar pills—placebos—to verify whether a new treatment truly outperforms psychological expectation. Remarkably, patients given placebos frequently experience measurable drops in migraine pain, nausea, and blood pressure, accompanied by real endorphin release inside the brain.\n\nEven stranger, recent clinical trials tested "open-label placebos," telling participants openly that their capsules contained zero active medicine while explaining how healing rituals condition the nervous system. Surprisingly, many patients with chronic back pain still reported genuine relief, proving that supportive care and bodily expectation trigger authentic biochemical responses.',
    keyExamples: ['Placebos can trigger genuine endorphin release in the brain.', 'Even "open-label" placebos provided relief in clinical trials.'],
    vocab: [
      ['inert', 'adjective', 'Having no active chemical or medical effect on its own.', 'Placebos are chemically inert sugar capsules.'],
      ['authentic', 'adjective', 'Real and genuine rather than imaginary.', 'Healing expectations trigger authentic biochemical responses.'],
    ],
    tf: [
      ['Placebo relief is purely imaginary and causes zero chemical change in the brain.', false, 'Placebo responses are accompanied by real endorphin release inside the brain.'],
      ['In open-label trials, patients knew their pills had no active drug.', true, 'Researchers told participants openly that capsules contained zero active medicine.'],
    ],
    mcqs: [
      ['Why are placebos normally used in drug studies?', ['As a baseline to test whether active drugs outperform expectation', 'To save pharmacy shelf space', 'To replace all surgery', 'Because sugar cures infections directly'], 0, 'Researchers compare active medicines against inert placebos to measure true drug effects.'],
      ['What do open-label placebo results demonstrate?', ['Medical rituals and supportive care shape real bodily responses', 'Patients never listen to doctors', 'Every pill contains hidden painkillers', 'Back pain disappears without any care'], 0, 'Supportive care and conditioned expectations trigger authentic biochemical relief.'],
    ],
  },
  {
    id: 'mat-reading-b2-09',
    title: 'CRISPR Gene Editing: Precision Scissors for Biology',
    topic: 'Science',
    durationMinutes: 16,
    summary: 'Understand how a bacterial defense against viruses became a revolutionary tool for crop and disease science.',
    lessonBody:
      'Long before biotechnology laboratories existed, humble ocean and soil bacteria fought off invading viruses using an ingenious molecular memory system called CRISPR. Whenever a bacterium survived a viral attack, it stored a snippet of the invader’s DNA and programmed a specialized enzyme to slice that exact genetic match if the virus returned.\n\nScientists realized they could swap that bacterial guide snippet for any chosen DNA sequence—turning nature’s immune shield into programmable molecular scissors. Today researchers are using CRISPR to breed drought-tolerant rice and design targeted therapies for inherited blood disorders, while ethicists debate clear international limits on editing human embryos.',
    keyExamples: ['Bacteria originally evolved CRISPR to defend against viruses.', 'Programmable guide RNA directs enzymes to exact DNA sequences.'],
    vocab: [
      ['ingenious', 'adjective', 'Cleverly designed and remarkably effective.', 'Bacterial immune memory proved an ingenious scientific inspiration.'],
      ['inherited', 'adjective', 'Passed down genetically from parents to children.', 'CRISPR therapies show promise for inherited blood conditions.'],
    ],
    tf: [
      ['Scientists invented CRISPR completely from scratch without any natural model.', false, 'It originated in bacteria as an immune defense against viruses.'],
      ['CRISPR applications include both agricultural crops and medical therapies.', true, 'The text mentions drought-tolerant rice and therapies for blood disorders.'],
    ],
    mcqs: [
      ['What role does the stored genetic snippet play in CRISPR?', ['It guides the enzyme to match and cut a target DNA sequence', 'It heats up test tubes', 'It turns bacteria bright green', 'It blocks microscope lenses'], 0, 'The guide snippet directs the cutting enzyme to the exact matching DNA sequence.'],
      ['What active debate accompanies CRISPR breakthroughs?', ['Ethical boundaries around editing human embryos', 'Whether rice needs sunlight', 'Why viruses live in oceans', 'Whether microscopes need electricity'], 0, 'Ethicists debate clear international limits on editing human embryos.'],
    ],
  },
  {
    id: 'mat-reading-b2-10',
    title: 'How Sleep Cleans Metabolic Waste from the Brain',
    topic: 'Science',
    durationMinutes: 15,
    summary: 'Examine the brain’s nightly glymphatic flush that clears protein buildup during deep rest.',
    lessonBody:
      'Throughout every waking hour, billions of active neurons burn energy and leave behind microscopic metabolic debris, including sticky proteins linked to age-related memory decline. Unlike muscles or skin, the brain lacks conventional lymphatic vessels inside its delicate tissue.\n\nNeuroscientists discovered that during deep slow-wave sleep, brain support cells shrink slightly, widening fluid channels between neurons by nearly sixty percent. Cerebrospinal fluid then pulses gently through those opened channels—washing accumulated cellular waste out toward the bloodstream. Skipping deep sleep nights in a row leaves that cleaning shift unfinished, helping explain why chronic sleep loss clouds focus and long-term brain health.',
    keyExamples: ['Fluid channels between neurons widen by sixty percent during deep sleep.', 'Nightly flushing washes away sticky metabolic proteins.'],
    vocab: [
      ['debris', 'noun', 'Scattered leftover waste or fragments.', 'Active cells generate metabolic debris throughout the day.'],
      ['chronic', 'adjective', 'Continuing over a long period of time.', 'Chronic sleep loss impairs both alertness and long-term health.'],
    ],
    tf: [
      ['Brain fluid channels narrow tightly during deep slow-wave sleep.', false, 'Support cells shrink slightly, widening channels by nearly sixty percent.'],
      ['Pulsing cerebrospinal fluid helps flush protein waste during sleep.', true, 'Cerebrospinal fluid washes accumulated cellular waste out toward the bloodstream.'],
    ],
    mcqs: [
      ['When does the brain’s cleaning flush work hardest?', ['During deep slow-wave sleep', 'While driving in rush hour', 'Immediately after strong espresso', 'During rapid texting'], 0, 'Channels widen dramatically during deep slow-wave sleep.'],
      ['How much wider do channels expand between sleeping neurons?', ['Nearly sixty percent', 'About two percent', 'Ten times wider', 'They stay unchanged'], 0, 'Support cells shrink slightly, widening fluid channels by nearly sixty percent.'],
    ],
  },
  {
    id: 'mat-reading-b2-11',
    title: 'How Urban Heat Islands Turn City Blocks into Ovens',
    topic: 'Science',
    durationMinutes: 15,
    summary: 'See why dark asphalt and dense concrete trap summer heat long after nearby farms cool down.',
    lessonBody:
      'Step off a train into a dense downtown plaza on a July evening and you may feel waves of warmth radiating upward from the pavement well past midnight. Weather stations consistently record summer night temperatures three to five degrees Celsius hotter in city centers than in wooded suburbs just ten kilometers away.\n\nThis urban heat island effect happens because dark asphalt roads and flat tar roofs absorb solar radiation all afternoon, releasing stored heat slowly overnight while tall buildings block cooling breezes. Painting roofs reflective white, replacing concrete plazas with permeable soil, and planting connected shade canopies rapidly restore cooler nighttime temperatures.',
    keyExamples: ['City centers stay three to five degrees warmer after sunset.', 'Reflective roofs and street trees rapidly lower block heat.'],
    vocab: [
      ['radiate', 'verb', 'To send out heat or light in waves from a surface.', 'Dark pavement continues to radiate trapped heat after dark.'],
      ['permeable', 'adjective', 'Allowing water or air to pass through pores.', 'Permeable soil cools neighborhoods far better than sealed asphalt.'],
    ],
    tf: [
      ['Urban heat islands vanish instantly the moment the sun sets.', false, 'Dark pavement and roofs release stored heat slowly long past midnight.'],
      ['Tall closely packed buildings can block natural cooling breezes.', true, 'Tall buildings block cooling breezes while dark surfaces store warmth.'],
    ],
    mcqs: [
      ['How much warmer can city centers be on summer nights compared to nearby woods?', ['Three to five degrees Celsius', 'Twenty-five degrees Celsius', 'Half a degree', 'Cities are always cooler'], 0, 'Summer night temperatures run three to five degrees Celsius hotter downtown.'],
      ['Which three cooling fixes does the passage recommend?', ['Reflective white roofs, permeable soil, and connected shade canopies', 'Taller glass skyscrapers and wider highways', 'Black tar parking lots', 'Closing park fountains'], 0, 'It recommends reflective roofs, permeable soil, and shade canopies.'],
    ],
  },
  {
    id: 'mat-reading-b2-12',
    title: 'Ice Cores Reveal Eighty Thousand Years of Earth’s Air',
    topic: 'Science',
    durationMinutes: 15,
    summary: 'Learn how deep Antarctic ice drills trap ancient air bubbles like frozen climate capsules.',
    lessonBody:
      'High on the silent interior plateau of Antarctica, snow never melts—it piles year upon year, gradually crushing lower layers into dense blue glacial ice. As loose snow compresses into solid ice hundreds of meters deep, tiny pockets of ancient atmosphere seal shut forever.\n\nClimate scientists extract cylindrical ice cores kilometers long and slice them inside sub-zero laboratories. By crushing each layer in a vacuum chamber and measuring trapped greenhouse gases and volcanic dust, researchers reconstruct exact temperature and carbon cycles stretching back hundreds of millennia—providing an unbroken physical archive against which modern atmospheric shifts can be measured.',
    keyExamples: ['Antarctic snow compresses into ice trapping ancient air bubbles.', 'Ice cores preserve unbroken atmospheric records for millennia.'],
    vocab: [
      ['extract', 'verb', 'To carefully pull or remove something out from inside.', 'Drilling teams extract long ice cylinders from deep glaciers.'],
      ['archive', 'noun', 'A preserved collection of historical records or physical evidence.', 'Polar ice acts as an unbroken archive of ancient skies.'],
    ],
    tf: [
      ['Summer sunshine melts Antarctic plateau snow completely every January.', false, 'On the high interior plateau, snow never melts and compresses layer upon layer.'],
      ['Scientists measure ancient gases by releasing air trapped inside sliced ice cores.', true, 'Crushing layers in a vacuum chamber releases preserved bubbles for measurement.'],
    ],
    mcqs: [
      ['How do ancient air pockets become sealed inside glaciers?', ['Weight from new snow compresses lower layers into solid ice', 'Scientists pump bubbles into frozen lakes', 'Fish blow air under shelves', 'Volcanoes freeze nitrogen'], 0, 'Piling snow gradually crushes lower layers into solid ice, sealing air pockets.'],
      ['What can scientists learn from ice core dust and bubbles?', ['Past temperatures, greenhouse gases, and volcanic events', 'Future stock market prices', 'Deep ocean whale songs', 'Ancient road maps'], 0, 'They reconstruct past temperatures, greenhouse gases, and volcanic dust cycles.'],
    ],
  },
  {
    id: 'mat-reading-b2-13',
    title: 'Confirmation Bias: Why We Notice Evidence That Agrees With Us',
    topic: 'Psychology',
    durationMinutes: 15,
    summary: 'Spot how selective attention protects favorite beliefs—and how red-teaming sharpens thinking.',
    lessonBody:
      'Suppose two sports fans watch the exact same controversial foul replay on television. Both see identical frames, yet one walks away convinced the referee cheated while the other swears the call was textbook fair. Psychologists explain this split through confirmation bias.\n\nOnce we lean toward an opinion, our attention quietly acts like a selective spotlight: we remember data supporting our side vividly while dismissing counter-arguments as flawed outliers. Experienced analysts fight confirmation bias by appointing a "devil’s advocate" or writing down the strongest honest case against their own favorite proposal before making irreversible investments.',
    keyExamples: ['Selective attention makes supporting facts seem stronger.', 'Writing the best case against your own view curbs bias.'],
    vocab: [
      ['controversial', 'adjective', 'Causing strong public disagreement or debate.', 'Two viewers interpreted the controversial call oppositely.'],
      ['outlier', 'noun', 'A data point or event that sits far outside the main pattern.', 'Biased readers dismiss conflicting evidence as mere outliers.'],
    ],
    tf: [
      ['Confirmation bias only affects uneducated people who dislike reading.', false, 'Even experienced analysts must actively guard against confirmation bias.'],
      ['Arguing the strongest counter-case before deciding helps weaken personal bias.', true, 'Writing the strongest honest case against a proposal checks blind spots.'],
    ],
    mcqs: [
      ['What is confirmation bias compared to in the passage?', ['A selective spotlight on supporting evidence', 'A broken television antenna', 'Forgetting names quickly', 'Memorizing numbers backwards'], 0, 'Our attention acts like a selective spotlight favoring what we already believe.'],
      ['What strategy do experienced analysts use against confirmation bias?', ['Appointing a devil’s advocate or steelmanning the counter-case', 'Ignoring all outside data', 'Deciding within two seconds', 'Only asking close friends who agree'], 0, 'They appoint a devil’s advocate or write down the strongest opposing case.'],
    ],
  },
  {
    id: 'mat-reading-b2-14',
    title: 'Flow State: Finding the Sweet Spot Between Boredom and Panic',
    topic: 'Psychology',
    durationMinutes: 15,
    summary: 'Explore Mihaly Csikszentmihalyi’s psychology of deep focus where hours vanish effortlessly.',
    lessonBody:
      'Every musician, rock climber, and programmer recognizes that rare afternoon when self-consciousness disappears and two hours pass like fifteen minutes. Psychologist Mihaly Csikszentmihalyi termed this absorbing focus "flow."\n\nResearch shows flow rarely happens during effortless scrolling on a sofa; instead, it strikes when a task’s difficulty sits just slightly above your current comfort skill level—hard enough to demand total attention, yet achievable with steady feedback. Too easy breeds restless boredom; impossibly hard triggers anxious paralysis. Turning off notifications and tackling clear, calibrated challenges invites flow far more reliably than passive rest.',
    keyExamples: ['Flow emerges when challenge slightly stretches current skill.', 'Passive screen scrolling rarely produces deep absorbing flow.'],
    vocab: [
      ['absorbing', 'adjective', 'Holding your complete interest and attention.', 'Painting or coding can become deeply absorbing activities.'],
      ['calibrated', 'adjective', 'Carefully adjusted to the right level or scale.', 'Calibrated reading passages stretch vocabulary without overwhelming learners.'],
    ],
    tf: [
      ['People reach flow state most reliably while passively scrolling social feeds.', false, 'Flow rarely happens during effortless scrolling; it requires calibrated challenge.'],
      ['Tasks far above your current skill level tend to cause anxiety rather than flow.', true, 'Impossibly hard tasks trigger anxious paralysis instead of flow.'],
    ],
    mcqs: [
      ['Where does the "sweet spot" for flow sit?', ['Just slightly above your current skill level', 'At zero difficulty', 'Ten levels beyond what you know', 'Only while sleeping'], 0, 'It strikes when difficulty sits just slightly above current skill.'],
      ['What helps invite flow during study or creative work?', ['Turning off notifications and setting clear challenges', 'Checking email every two minutes', 'Picking tasks far too easy', 'Multitasking five shows at once'], 0, 'Turning off notifications and tackling calibrated challenges invites flow.'],
    ],
  },
  {
    id: 'mat-reading-b2-15',
    title: 'Growth Mindset Praise: Rewarding Strategy Over Natural Talent',
    topic: 'Psychology',
    durationMinutes: 14,
    summary: 'Learn why praising children for "smartness" can ironically make them avoid harder puzzles.',
    lessonBody:
      'Tell a child "You solved that puzzle so fast—you are a natural genius!" and you might expect lasting confidence. Yet Stanford experiments led by Carol Dweck revealed an ironic downside to talent-focused praise: students praised for innate intelligence often chose easier follow-up tasks because failing a harder puzzle felt like losing their "genius" label.\n\nConversely, students praised for specific strategies—"You tried three different angles until that pattern clicked"—tackled tougher challenges eagerly and recovered faster from early mistakes. Treating mistakes as diagnostic clues rather than permanent verdicts transforms frustration into resilient learning.',
    keyExamples: ['Praising innate "genius" makes failure feel threatening.', 'Praising strategy and persistence encourages tackling hard challenges.'],
    vocab: [
      ['innate', 'adjective', 'Inborn or existing naturally from birth.', 'Believing success comes only from innate talent discourages effort.'],
      ['resilient', 'adjective', 'Able to bounce back quickly after setbacks or mistakes.', 'Strategy-focused feedback builds resilient learners.'],
    ],
    tf: [
      ['Students praised as "natural geniuses" always choose the hardest possible next test.', false, 'They often chose easier follow-up tasks to protect their genius label.'],
      ['Highlighting specific effort and problem-solving tactics builds persistence.', true, 'Students praised for strategies tackled tougher challenges eagerly.'],
    ],
    mcqs: [
      ['Why did talent-praised students avoid harder puzzles?', ['Failing threatened their label as "smart"', 'Harder puzzles offered zero points', 'They ran out of pencils', 'Teachers banned harder levels'], 0, 'Failing a harder puzzle felt like losing their "genius" identity.'],
      ['Which feedback statement promotes a growth mindset?', ['"Trying three different methods helped you crack that step."', '"You barely studied and still got lucky."', '"You are just naturally gifted at everything."', '"Never attempt problems you might miss."'], 0, 'Praising specific strategies and adjustment encourages resilient effort.'],
    ],
  },
  {
    id: 'mat-reading-b2-16',
    title: 'The Bystander Effect & Why Clear Action Prompts Help',
    topic: 'Psychology',
    durationMinutes: 15,
    summary: 'Understand why crowds sometimes freeze during emergencies—and how pointing to one person breaks the spell.',
    lessonBody:
      'Common sense suggests that collapsing on a crowded city sidewalk is far safer than tripping on an empty country lane: more witnesses must mean quicker rescue. Surprisingly, social psychologists discovered that emergencies in large crowds often trigger slower responses—a pattern called the bystander effect.\n\nWhen dozens of strangers stand nearby, each assumes someone better qualified will step forward (diffusion of responsibility) and watches others’ calm faces for clues. First-aid instructors teach a simple antidote: never shout "Somebody call an ambulance!" Instead, point directly at one individual—"You in the blue jacket, call 911 right now!"—breaking group paralysis instantly.',
    keyExamples: ['Crowds often delay action due to diffused responsibility.', 'Pointing to one specific bystander ends group hesitation.'],
    vocab: [
      ['diffusion', 'noun', 'Spreading out thinly across many people or places.', 'Diffusion of responsibility makes each viewer feel less accountable.'],
      ['antidote', 'noun', 'A practical cure or effective countermeasure against a problem.', 'Assigning one clear person is the antidote to crowd hesitation.'],
    ],
    tf: [
      ['A larger crowd always guarantees someone acts instantly without hesitation.', false, 'Large crowds often slow response due to diffusion of responsibility.'],
      ['Singling out one person by clothing or eye contact speeds emergency action.', true, 'Pointing directly at one individual breaks group paralysis immediately.'],
    ],
    mcqs: [
      ['Why do onlookers in a crowd often hesitate?', ['Each assumes someone else will step in and checks others’ calm reactions', 'Crowds dislike hospitals', 'Phones lose signal in groups', 'Lawyers forbid helping strangers'], 0, 'Diffusion of responsibility and looking at calm neighbors delay action.'],
      ['What should you say in an emergency instead of "Somebody help"?', ['Assign one specific person directly ("You in the blue jacket, call 911")', 'Whisper quietly so no one panics', 'Wait five minutes to see who runs first', 'Leave the scene immediately'], 0, 'Pointing directly to one person ends group paralysis.'],
    ],
  },
  {
    id: 'mat-reading-b2-17',
    title: 'Sunk Cost Fallacy: Knowing When to Walk Away Early',
    topic: 'Psychology',
    durationMinutes: 15,
    summary: 'Examine why past money or hours spent tempt us to stay stuck in bad movies, projects, and plans.',
    lessonBody:
      'Imagine buying a non-refundable ticket for a cold outdoor concert, only to wake up with a fever in pouring rain. Even though sitting soaked for three hours will make you miserable, you feel tempted to go anyway simply because "I already paid forty dollars!" Economists call this trap the sunk cost fallacy.\n\nWhether in terrible movies, failing software projects, or unfulfilling hobbies, money and time already spent are gone forever regardless of what you choose next. Rational decision makers ignore past unrecoverable costs and ask one forward-looking question: "Starting cleanly from today, which option gives me the better next two hours?"',
    keyExamples: ['Past non-refundable costs cannot be recovered by suffering more.', 'Ask which choice improves your future starting from right now.'],
    vocab: [
      ['non-refundable', 'adjective', 'Impossible to get paid back once spent.', 'Non-refundable tickets often trigger the sunk cost trap.'],
      ['rational', 'adjective', 'Guided by clear logic and forward-looking reason.', 'Rational choices weigh future benefits rather than past losses.'],
    ],
    tf: [
      ['Attending a miserable rainy concert recovers the money you spent on the ticket.', false, 'Money already spent is gone forever whether you suffer at the concert or rest home.'],
      ['Good decisions focus on future outcomes from today onward.', true, 'Ask cleanly which option gives you the better future starting from today.'],
    ],
    mcqs: [
      ['What defines a "sunk cost"?', ['Time or money already spent that cannot be recovered', 'A discount coupon for next week', 'A loan with low interest', 'Money saved in a jar'], 0, 'Money and time already spent that cannot be recovered are sunk costs.'],
      ['Which question helps defeat the sunk cost fallacy?', ['"Starting fresh today, which choice leads to a better outcome ahead?"', '"How can I force myself to suffer for what I paid?"', '"What did this cost five years ago?"', '"Who sold me the ticket?"'], 0, 'Ignore past unrecoverable costs and focus forward from today.'],
    ],
  },
  {
    id: 'mat-reading-b2-18',
    title: 'Interleaving: Why Mixing Practice Beats Repeating One Drill',
    topic: 'Education',
    durationMinutes: 15,
    summary: 'Discover why rotating math problems or verb tenses feels harder in practice yet boosts exam accuracy.',
    lessonBody:
      'Traditional workbooks teach one skill in a neat block: twenty past-tense sentences in a row, followed by twenty future-tense drills. That "blocked practice" feels smooth because once you solve line one, your hand repeats the same pattern nineteen times on autopilot.\n\nCognitive researchers tested an alternative called interleaving—shuffling different problem types or verb tenses together in mixed sets. While students initially score lower during messy practice and feel slightly frustrated, on surprise cumulative exams a week later they dramatically outperform blocked-practice peers. Mixed practice forces the brain to pause and diagnose WHICH rule fits each cue, the exact skill real conversations demand.',
    keyExamples: ['Blocked drills let learners solve twenty lines on autopilot.', 'Interleaving trains learners to select the right rule per context.'],
    vocab: [
      ['autopilot', 'noun', 'Repeating an action mechanically without active thought.', 'Repetitive drills let students answer on autopilot.'],
      ['diagnose', 'verb', 'To identify the exact nature of a problem or requirement.', 'Mixed sets force your brain to diagnose which tense fits.'],
    ],
    tf: [
      ['Blocked practice always produces higher scores on surprise exams a week later.', false, 'Interleaving students dramatically outperform blocked-practice peers on later exams.'],
      ['Interleaving feels harder during practice because you cannot rely on autopilot.', true, 'Students must pause and diagnose which rule applies to each fresh item.'],
    ],
    mcqs: [
      ['Why does blocked practice feel deceptively easy?', ['You repeat the same formula nineteen times without choosing which rule fits', 'Answers are printed upside down', 'Questions have no grammar rules', 'Teachers give extra hints'], 0, 'After solving line one, students repeat the same pattern on autopilot.'],
      ['What real-world skill does interleaving strengthen?', ['Recognizing which rule or strategy fits an unexpected cue', 'Typing faster on keyboards', 'Memorizing page numbers', 'Writing neater handwriting'], 0, 'Real conversations demand diagnosing which rule fits each new situation.'],
    ],
  },
  {
    id: 'mat-reading-b2-19',
    title: 'How Graded Readers Build Vocabulary Without Dictionary Fatigue',
    topic: 'Education',
    durationMinutes: 14,
    summary: 'Learn Stephen Krashen’s comprehensible input rule: why 95% known words unlock effortless reading.',
    lessonBody:
      'Ambitious language learners frequently buy classic novels written for native adults, only to abandon chapter one after looking up fifteen unfamiliar words on a single page. Stopping every third sentence turns pleasure reading into an exhausting translation chore.\n\nSecond-language acquisition researchers champion extensive reading with "graded readers"—engaging stories rewritten cleanly so readers already understand roughly ninety-five to ninety-eight percent of words on the page. When only one or two words per paragraph are new, your brain infers meanings seamlessly from context, absorbs natural grammar rhythms unconsciously, and finishes whole books that make native prose enjoyable months later.',
    keyExamples: ['Looking up fifteen words a page destroys reading flow.', 'Understanding 95–98% of words lets you infer new terms naturally.'],
    vocab: [
      ['exhaustive', 'adjective', 'Complete and thorough, though sometimes tiring.', 'Avoid exhaustive dictionary checks on every sentence.'],
      ['infer', 'verb', 'To work out meaning logically from surrounding clues.', 'Learners infer unfamiliar words quickly when context is clear.'],
    ],
    tf: [
      ['Reading books where half the words are unknown is the fastest path for beginners.', false, 'Stopping every third sentence turns reading into an exhausting chore.'],
      ['Graded readers allow learners to absorb natural phrasing smoothly.', true, 'When 95–98% of words are familiar, brains absorb grammar rhythms naturally.'],
    ],
    mcqs: [
      ['What percentage of words should ideally be familiar during extensive reading?', ['Roughly ninety-five to ninety-eight percent', 'About twenty percent', 'Fifty percent maximum', 'Zero percent'], 0, 'Understanding 95–98% of words allows smooth guessing from context.'],
      ['Why do learners often quit native classic novels too early?', ['Heavy dictionary lookups break story flow and cause fatigue', 'Classic novels lack page numbers', 'Dictionaries are too light', 'Print is always microscopic'], 0, 'Looking up fifteen words per page turns pleasure reading into a chore.'],
    ],
  },
  {
    id: 'mat-reading-b2-20',
    title: 'Project-Based Learning Bridges Classroom Theory and Real Civic Needs',
    topic: 'Education',
    durationMinutes: 15,
    summary: 'See how high school students redesign local bus maps and pitch real proposals to city councils.',
    lessonBody:
      'In a traditional geography exam, students memorize map symbols on Friday and forget half of them by Monday afternoon. Across progressive high schools, project-based learning (PBL) flips that script by anchoring multi-week units inside authentic community problems.\n\nInstead of hypothetical worksheets, geometry and civics students might survey confused bus riders outside town hall, calculate transfer wait times, redesign clearer multilingual signage, and present costed prototypes directly to city transit directors. When an audience beyond the teacher genuinely relies on their clarity, students revise drafts willingly—learning teamwork, public persuasion, and quantitative precision together.',
    keyExamples: ['Authentic civic audiences motivate deeper revision than worksheets.', 'Students combine math, design, and public speaking in real projects.'],
    vocab: [
      ['prototype', 'noun', 'An early sample model built to test a design or idea.', 'Students presented redesigned signage prototypes to transit leaders.'],
      ['quantitative', 'adjective', 'Relating to measured numbers, amounts, and statistics.', 'Surveys provided quantitative data on bus delays.'],
    ],
    tf: [
      ['In the described PBL unit, only the classroom teacher ever reads student work.', false, 'Students present proposals directly to real city transit directors and riders.'],
      ['Having a real audience encourages students to revise their work carefully.', true, 'When real listeners rely on their clarity, students revise drafts willingly.'],
    ],
    mcqs: [
      ['What subjects did the bus-signage project combine?', ['Geometry, civics, survey analysis, and communication', 'Chemistry and ballet only', 'Ancient Latin poetry', 'Swimming and carpentry'], 0, 'Students surveyed riders, calculated wait times, redesigned signs, and pitched proposals.'],
      ['Why do students often forget memorized exam facts quickly?', ['They have no real context or purpose beyond Friday’s test', 'Maps change every night', 'Teachers erase chalkboards', 'Students dislike bus rides'], 0, 'Disconnected memorization without authentic use fades rapidly.'],
    ],
  },
  {
    id: 'mat-reading-b2-21',
    title: 'Why Finland Replaced Rigid School Inspections with Teacher Trust',
    topic: 'Education',
    durationMinutes: 15,
    summary: 'Examine how master’s-level training and collaborative lesson design transformed classroom outcomes.',
    lessonBody:
      'When international education rankings began spotlighting Finland’s steady student reading and math performance, observers rushed to look for secret standardized tests or marathon homework schedules. Instead, they discovered shorter school days, minimal homework, and zero national ranking tables pitting schools against one another.\n\nRather than policing teachers through surprise inspections, Finland invested heavily in selective university teacher training, requiring master’s degrees focused on educational research and early learning intervention. Experienced teachers share preparation hours weekly to support struggling learners early—proving that high professional autonomy paired with rigorous preparation outperforms punitive testing.',
    keyExamples: ['Finland avoided punitive national school league tables.', 'Selective master’s training and early help drive strong equity.'],
    vocab: [
      ['autonomy', 'noun', 'Freedom to make independent professional judgments.', 'Trusted teachers enjoy broad autonomy over classroom pacing.'],
      ['punitive', 'adjective', 'Intended to punish or penalize rather than support.', 'Punitive rankings often narrow curriculum to test prep.'],
    ],
    tf: [
      ['Finland relies heavily on marathon daily homework and fierce school rankings.', false, 'It uses shorter school days, minimal homework, and zero national ranking tables.'],
      ['Teachers collaborate weekly to catch learning difficulties early.', true, 'Experienced teachers share preparation hours to support struggling learners early.'],
    ],
    mcqs: [
      ['What academic degree is required for Finnish teachers?', ['A selective master’s degree', 'No university training', 'A weekend online badge', 'A business finance diploma'], 0, 'Finland requires selective master’s degrees grounded in educational research.'],
      ['What did surprised international observers find instead of constant testing?', ['High teacher trust, shorter days, and collaborative early support', 'Sixteen-hour school schedules', 'Mandatory Sunday exams', 'Zero recess breaks'], 0, 'They found shorter days, minimal homework, and trust in well-trained teachers.'],
    ],
  },
  {
    id: 'mat-reading-b2-22',
    title: 'The 15-Minute City: Designing Walkable Daily Neighborhoods',
    topic: 'Society',
    durationMinutes: 15,
    summary: 'Explore urban planner Carlos Moreno’s vision of placing work, groceries, parks, and clinics nearby.',
    lessonBody:
      'Across sprawling twentieth-century suburbs, daily errands quietly turned into mandatory highway commutes: housing stood in one isolated zone, offices clustered ten kilometers away, and supermarkets anchored vast asphalt parking lots. Urbanist Carlos Moreno popularized an alternative blueprint known as the "15-minute city."\n\nThe concept does not ban cars or trap residents inside borders; rather, it ensures every neighborhood contains safe bike paths, schools, clinics, fresh markets, and green pocket parks within a fifteen-minute walk or bicycle ride. Converting single-use schoolyards into evening community plazas lets neighborhoods deliver richer social connection while slashing transport emissions.',
    keyExamples: ['The 15-minute city places daily essentials within an easy walk or bike ride.', 'Multi-use civic spaces enliven neighborhoods day and night.'],
    vocab: [
      ['sprawling', 'adjective', 'Spreading out widely in an unplanned way over a large area.', 'Sprawling suburbs force residents to drive for every errand.'],
      ['slash', 'verb', 'To cut or reduce dramatically.', 'Walkable streets slash household fuel spending and emissions.'],
    ],
    tf: [
      ['The 15-minute city model makes it illegal for residents to leave their neighborhood.', false, 'The passage explicitly clarifies it does not ban cars or trap residents inside borders.'],
      ['Reopening schoolyards as evening plazas helps neighborhoods use space efficiently.', true, 'Converting single-use spaces enriches community life and saves land.'],
    ],
    mcqs: [
      ['What created mandatory driving in twentieth-century suburbs?', ['Separating housing, offices, and shops into distant zones', 'Lack of walking shoes', 'Too many neighborhood bakeries', 'Short city blocks'], 0, 'Zoning housing far from offices and shops forced long daily commutes.'],
      ['How are daily services arranged in Carlos Moreno’s model?', ['Within a fifteen-minute walk or bike ride from home', 'Underground beneath highways', 'Only in one central downtown tower', 'At highway rest stops'], 0, 'Markets, schools, clinics, and parks sit within a 15-minute walk or bike ride.'],
    ],
  },
  {
    id: 'mat-reading-b2-23',
    title: 'Participatory Budgeting Lets Residents Decide Local Spending',
    topic: 'Society',
    durationMinutes: 15,
    summary: 'See how cities invite ordinary citizens to propose and vote on neighborhood park and transit upgrades.',
    lessonBody:
      'Many residents feel disconnected from city hall taxes, noticing potholes or dark crosswalks without ever knowing how budget priorities get chosen behind closed doors. Beginning in Porto Alegre, Brazil, and spreading to over three thousand cities worldwide, participatory budgeting flips that dynamic directly.\n\nCities set aside a portion of capital funds and invite residents—even teenagers—to brainstorm proposals, refine cost estimates alongside civil engineers, and vote publicly on winning projects. Whether funding brighter park lighting, accessible library ramps, or shaded bus shelters, citizens gain transparent ownership over civic improvements and trust in local democracy rises measurably.',
    keyExamples: ['Citizens propose and vote directly on real neighborhood upgrades.', 'Working with city engineers turns ideas into realistic budgets.'],
    vocab: [
      ['transparent', 'adjective', 'Open and honest so everyone can see how decisions work.', 'Public voting makes municipal spending transparent.'],
      ['ramps', 'noun', 'Sloped walkways helping wheelchairs and strollers enter buildings easily.', 'Residents voted to build accessible ramps at the library.'],
    ],
    tf: [
      ['Only elected mayors are allowed to vote in participatory budgeting.', false, 'Ordinary residents—and in some cities even teenagers—vote publicly on projects.'],
      ['Participatory budgeting began in Brazil and spread globally.', true, 'It started in Porto Alegre, Brazil, and spread to over three thousand cities.'],
    ],
    mcqs: [
      ['Who helps residents estimate realistic project costs before voting?', ['Civil engineers', 'Movie directors', 'Bank tellers', 'Supermarket clerks'], 0, 'Residents refine cost estimates alongside civil engineers.'],
      ['What civic benefit follows participatory budgeting?', ['Greater transparency and higher trust in local democracy', 'Zero road repairs forever', 'Ending all public parks', 'Secret tax rules'], 0, 'Citizens gain transparent ownership and trust rises measurably.'],
    ],
  },
  {
    id: 'mat-reading-b2-24',
    title: 'Why Preserving Endangered Languages Protects Ecological Knowledge',
    topic: 'Society',
    durationMinutes: 16,
    summary: 'Understand why losing an indigenous tongue often erases centuries of medicinal plant and climate wisdom.',
    lessonBody:
      'Roughly seven thousand languages are spoken across Earth today, yet linguists warn that nearly half face silence within this century as younger generations shift toward dominant global tongues for schooling and employment. When a language vanishes, humanity loses far more than grammar rules or poetry.\n\nIndigenous vocabularies frequently encode detailed ecological wisdom refined over millennia—distinguishing dozens of seasonal ice formations, soil microbes, or medicinal rainforest bark compounds that modern science has not yet cataloged. Recording elders’ stories in bilingual digital archives and funding heritage immersion preschools helps communities safeguard both cultural identity and irreplaceable biodiversity knowledge.',
    keyExamples: ['Nearly half of Earth’s seven thousand languages face endangerment.', 'Local languages encode detailed plant and climate knowledge.'],
    vocab: [
      ['encode', 'verb', 'To express and store complex meaning inside words or symbols.', 'Traditional plant names encode crucial medicinal uses.'],
      ['irreplaceable', 'adjective', 'Impossible to bring back or copy once lost.', 'Each spoken tradition holds irreplaceable human wisdom.'],
    ],
    tf: [
      ['Losing a local language affects only old poetry with no practical scientific loss.', false, 'Local vocabularies encode ecological and medicinal knowledge not yet cataloged by science.'],
      ['Bilingual archives and immersion preschools help revitalize endangered tongues.', true, 'Recording elders and funding immersion preschools help safeguard languages.'],
    ],
    mcqs: [
      ['About how many languages are currently spoken globally?', ['Roughly seven thousand', 'About five hundred', 'Two hundred thousand', 'Fifty'], 0, 'Roughly seven thousand languages are spoken across Earth today.'],
      ['Why do ecologists care about language preservation?', ['Indigenous terms describe rare plants, ice patterns, and ecosystems', 'All languages use identical alphabets', 'Plants understand only Latin', 'Preserving tongues lowers ocean tides'], 0, 'Vocabularies encode detailed seasonal, medicinal, and environmental observations.'],
    ],
  },
  {
    id: 'mat-reading-b2-25',
    title: 'How Fair-Trade Cooperatives Strengthen Rural Coffee Growers',
    topic: 'Society',
    durationMinutes: 14,
    summary: 'Follow how farmer-owned cooperatives stabilize income and fund clean water beyond volatile prices.',
    lessonBody:
      'Coffee may be a multibillion-dollar daily ritual across city cafes, yet individual smallholder farmers picking ripe cherries on steep mountain slopes often face severe price swings. When global commodity futures plunge overnight, isolated growers may sell harvests below production cost.\n\nJoining farmer-owned fair-trade cooperatives shifts negotiating power back toward growers. Cooperatives pool harvests to secure guaranteed minimum floor prices, eliminate middleman markups, and invest an extra social premium directly into community clinics, clean water pipes, and organic shade-farming training—turning morning espresso habits into steadier rural livelihoods.',
    keyExamples: ['Volatile commodity markets squeeze isolated smallholders.', 'Cooperatives guarantee floor prices and fund local clinics.'],
    vocab: [
      ['volatile', 'adjective', 'Changing suddenly and unpredictably, especially prices.', 'Volatile market prices make yearly farm planning risky.'],
      ['premium', 'noun', 'An extra sum paid above the standard price for social benefit.', 'Co-ops invested the fair-trade premium into a village school.'],
    ],
    tf: [
      ['Smallholder coffee farmers never experience price drops on global markets.', false, 'Global commodity swings often push harvests below production cost.'],
      ['Cooperatives pool farmers’ harvests to negotiate stronger terms.', true, 'Farmer-owned co-ops secure guaranteed minimum floor prices together.'],
    ],
    mcqs: [
      ['How are extra fair-trade social premiums commonly invested?', ['Community clinics, clean water, and farming training', 'Downtown skyscraper billboards', 'Luxury yachts', 'Video game arcades'], 0, 'Premiums fund clinics, clean water pipes, and organic shade-farming training.'],
      ['What problem do cooperatives solve for isolated growers?', ['Weak bargaining power against sudden market drops', 'Lack of sunshine on mountains', 'Too many espresso machines', 'Cold cafe milk'], 0, 'Pooling harvests secures minimum prices and removes middleman markups.'],
    ],
  },
  {
    id: 'mat-reading-b2-26',
    title: 'Vertical Farms Bring Fresh Greens into City Warehouses',
    topic: 'Environment',
    durationMinutes: 15,
    summary: 'Weigh the water savings and high electricity demands of indoor LED hydroponic towers.',
    lessonBody:
      'Traditional lettuce travels thousands of refrigerated kilometers from sunny winter valleys to northern supermarkets, losing crispness and nutrients along the highway. Inside converted industrial warehouses, vertical farms stack dozens of hydroponic trays floor to ceiling under precisely tuned pink-and-white LED lights.\n\nCirculating nutrient-rich mist directly across bare plant roots uses up to ninety-five percent less water than open fields and eliminates weather washouts or chemical pesticides. Still, lighting and cooling stacked trays consume substantial electricity—meaning vertical farms thrive best for fast-growing leafy herbs near renewable grids rather than replacing wheat or cornfields.',
    keyExamples: ['Vertical hydroponic trays use ninety-five percent less water.', 'High LED electricity needs suit herbs better than grain crops.'],
    vocab: [
      ['hydroponic', 'adjective', 'Growing plants in mineral water solutions without soil.', 'Hydroponic trays recycle every drop of nutrient water.'],
      ['substantial', 'adjective', 'Large in amount, value, or importance.', 'Indoor climate control requires substantial electrical power.'],
    ],
    tf: [
      ['Vertical farms easily produce all global wheat and corn cheaper than sunny fields.', false, 'High electricity needs suit fast leafy greens rather than staple grains like wheat or corn.'],
      ['Indoor farms avoid soil runoff and eliminate chemical pesticides.', true, 'Closed warehouses prevent weather washouts and need no chemical pesticides.'],
    ],
    mcqs: [
      ['How much less water do vertical hydroponic farms use than open fields?', ['Up to ninety-five percent less', 'Ten percent less', 'Double the water', 'Exactly the same'], 0, 'They use up to ninety-five percent less water than open fields.'],
      ['What is the biggest operational cost limitation for vertical farms?', ['Electricity needed for LED lighting and cooling', 'Hiring tractor drivers', 'Buying soil fertilizer', 'Snowstorms on roofs'], 0, 'Lighting and cooling stacked trays consume substantial electricity.'],
    ],
  },
  {
    id: 'mat-reading-b2-27',
    title: 'Rewilding Rivers: Removing Old Dams Restores Salmon Runs',
    topic: 'Environment',
    durationMinutes: 15,
    summary: 'Watch ecosystems rebound within months after aging, unused river dams come down.',
    lessonBody:
      'Over the past century, tens of thousands of small concrete dams were built across rivers to power forgotten grain mills or log floats. Today, hundreds stand silted up and unused—yet they continue blocking migrating salmon from cool gravel spawning beds while warming stagnant upstream reservoirs.\n\nWhen conservation groups and towns dismantle obsolete dams carefully, river recovery unfolds at breathtaking speed. Cool rushing currents flush trapped mud downstream, oxygen levels climb, insects return to cobble banks, and wild salmon swim upstream into ancestral creeks within the very first autumn—reminding engineers how rapidly nature heals once barriers lift.',
    keyExamples: ['Unused dams block salmon and warm stagnant water.', 'Removing obsolete dams sparks rapid ecosystem recovery.'],
    vocab: [
      ['obsolete', 'adjective', 'Out of date and no longer serving a useful purpose.', 'Towns removed obsolete mill dams safely.'],
      ['stagnant', 'adjective', 'Still and not flowing, often becoming warm and stale.', 'Stagnant reservoirs hold less oxygen for cold-water fish.'],
    ],
    tf: [
      ['It takes at least fifty years before any fish return after an old dam is removed.', false, 'Wild salmon often swim upstream within the very first autumn.'],
      ['Many small historic dams remain standing even though their mills closed long ago.', true, 'Hundreds stand unused yet continue blocking migrating fish.'],
    ],
    mcqs: [
      ['How do old unused dams harm river fish?', ['They block spawning routes and warm stagnant water', 'They make water flow too fast downward', 'They freeze river bottoms solid', 'They add extra oxygen'], 0, 'They block migrating salmon from spawning beds and warm stagnant pools.'],
      ['What happens quickly once an obsolete dam is dismantled?', ['Cool currents return, oxygen climbs, and salmon swim upstream', 'Rivers dry up permanently', 'Concrete grows back', 'All insects leave'], 0, 'Currents flush mud, oxygen rises, and fish return rapidly.'],
    ],
  },
  {
    id: 'mat-reading-b2-28',
    title: 'Microplastics in Laundry & How Simple Filters Catch Fibers',
    topic: 'Environment',
    durationMinutes: 14,
    summary: 'Learn how synthetic fleece jackets shed tiny plastic threads—and how washing filters trap them.',
    lessonBody:
      'Every time a polyester fleece pullover or stretchy yoga pair spins inside a home washing machine, thousands of invisible synthetic microfibers break off into soapy rinse water. Wastewater treatment plants capture most solids, yet vast numbers of microscopic threads still slip out into rivers and oceans where shellfish mistake them for plankton.\n\nFortunately, engineers and lawmakers found an uncomplicated fix. Fitting a fine mesh microfiber filter onto a washing machine drain—already mandatory in new machines in several countries—captures up to ninety percent of shed plastic fibers before water ever leaves the laundry room.',
    keyExamples: ['Washing synthetic fabrics sheds invisible microfibers into drains.', 'Built-in laundry filters trap up to ninety percent of fibers.'],
    vocab: [
      ['synthetic', 'adjective', 'Manufactured chemically from plastics rather than natural wool or cotton.', 'Polyester and nylon are common synthetic clothing fibers.'],
      ['mandatory', 'adjective', 'Required by law or official rule.', 'Built-in lint filters are becoming mandatory in new washers.'],
    ],
    tf: [
      ['Only natural cotton shirts shed synthetic microplastic fibers in the wash.', false, 'Synthetic fabrics like polyester fleece and stretchy nylon shed plastic microfibers.'],
      ['Simple drain filters can catch up to ninety percent of shed washing fibers.', true, 'Fine mesh filters trap up to ninety percent of fibers before water drains.'],
    ],
    mcqs: [
      ['Why are microfibers harmful once they reach oceans?', ['Marine shellfish and fish mistake them for plankton food', 'They turn waves purple', 'They melt boat propellers', 'They freeze sea salt'], 0, 'Shellfish mistake microscopic fibers for plankton.'],
      ['Where can up to ninety percent of fibers be stopped cheaply?', ['Inside a fine mesh filter on the washing machine drain', 'By banning all winter coats', 'In ocean nets after ten years', 'Using hotter iron steam'], 0, 'A fine mesh microfiber filter on the washer drain traps them early.'],
    ],
  },
  {
    id: 'mat-reading-b2-29',
    title: 'Why Digital Minimalism Reclaims Deep Focus in Busy Lives',
    topic: 'Everyday Life',
    durationMinutes: 14,
    summary: 'Discover Cal Newport’s practical thirty-day reset for breaking compulsive phone-checking loops.',
    lessonBody:
      'Most smartphone owners never intentionally chose to check notifications eighty times a day; apps are engineered with glowing red badges and infinite feeds designed to hijack spare seconds. Over time, constant micro-checks fracture sustained attention, making even reading a twenty-page chapter or finishing dinner undisturbed feel restless.\n\nComputer scientist Cal Newport proposes "digital minimalism"—declaring a thirty-day break from optional scrolling apps while keeping genuinely useful tools like maps and messaging. Afterward, users reintroduce only technologies serving clear personal values, often leaving phones charging in the hallway overnight and rediscovering unhurried hobbies.',
    keyExamples: ['Infinite feeds are engineered to capture spare attention.', 'Keep useful tools while cutting mindless background scrolling.'],
    vocab: [
      ['compulsive', 'adjective', 'Driven by a strong automatic urge that feels hard to control.', 'Compulsive feed checking fragments quiet reading time.'],
      ['sustained', 'adjective', 'Continuing steadily without constant interruption.', 'Deep hobbies require thirty minutes of sustained focus.'],
    ],
    tf: [
      ['Digital minimalism demands throwing away every phone and computer permanently.', false, 'It keeps genuinely useful tools like maps and messaging while cutting optional scrolling.'],
      ['Leaving phones charging outside bedrooms helps restore calm mornings and evenings.', true, 'Charging phones in the hallway helps users reclaim unhurried time.'],
    ],
    mcqs: [
      ['How long is the suggested break from optional apps in digital minimalism?', ['Thirty days', 'One hour', 'Five years', 'Two days'], 0, 'Cal Newport proposes a thirty-day break from optional scrolling apps.'],
      ['What makes smartphone feeds difficult to put down?', ['Glowing badges and infinite feeds engineered to hijack attention', 'Slow screens', 'Expensive text messages', 'Short batteries'], 0, 'Apps use red badges and infinite feeds engineered to hijack spare seconds.'],
    ],
  },
  {
    id: 'mat-reading-b2-30',
    title: 'How Circadian Meal Timing Affects Energy and Sleep Quality',
    topic: 'Everyday Life',
    durationMinutes: 14,
    summary: 'Explore research on aligning breakfast, daylight, and lighter dinners with your internal clock.',
    lessonBody:
      'Health advice usually obsesses over WHAT sits on your plate—protein, fiber, or vitamins—while ignoring WHEN you eat. Chronobiology researchers studying human metabolism discovered that our digestive organs follow strict twenty-four-hour circadian clocks just like our sleep centers.\n\nEating a substantial breakfast in morning daylight aligns insulin sensitivity when the body handles carbohydrates most efficiently. By contrast, consuming heavy, late-night takeout meals at eleven PM forces your stomach to digest while core body temperature should be dropping for deep sleep. Finishing dinner two to three hours before bedtime noticeably improves overnight rest and morning alertness.',
    keyExamples: ['Digestive organs follow daily circadian rhythms like sleep.', 'Finishing dinner two to three hours before bed deepens rest.'],
    vocab: [
      ['metabolism', 'noun', 'The chemical processes inside your body that turn food into energy.', 'Human metabolism runs most efficiently during daylight hours.'],
      ['align', 'verb', 'To bring two schedules or rhythms into matching harmony.', 'Morning sunlight helps align your internal clock cleanly.'],
    ],
    tf: [
      ['The human body digests heavy meals identically at eight AM and eleven PM.', false, 'Insulin sensitivity and digestion run more efficiently in morning daylight than late at night.'],
      ['Leaving two to three hours between dinner and sleep improves overnight rest.', true, 'Finishing dinner two to three hours before bed improves sleep and morning energy.'],
    ],
    mcqs: [
      ['What field studies twenty-four-hour biological rhythms in the body?', ['Chronobiology', 'Astronomy', 'Geology', 'Cartography'], 0, 'Chronobiology researchers study circadian biological clocks.'],
      ['Why can an eleven PM takeout meal disturb sleep?', ['Digesting heavy food clashes with falling nighttime body temperature', 'Plates make loud noises', 'Water evaporates at night', 'Sleep needs zero oxygen'], 0, 'Late meals force digestion while core temperature should drop for deep sleep.'],
    ],
  },
];

export const B2_READINGS: SeedMaterialInput[] = expandReadingSpecs('B2', B2_SPECS);
