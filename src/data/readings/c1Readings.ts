import { SeedMaterialInput } from '../curriculumSeed';
import { CompactReadingSpec, expandReadingSpecs } from './a1Readings';

const C1_SPECS: CompactReadingSpec[] = [
  {
    id: 'mat-reading-editorial',
    title: 'Critical Reading: Civic Spaces & Public Libraries',
    topic: 'Society',
    durationMinutes: 20,
    defaultAccent: 'en-US',
    summary: 'Analyze tone, implicit claims, and rhetorical contrast in an editorial passage on modern urban reading rooms.',
    lessonBody:
      'For decades, municipal planners treated public libraries as quiet warehouses for physical ink—essential perhaps, yet peripheral to economic life. That assumption has quietly collapsed. Across dense cities, the contemporary reading room now operates as one of the last non-commercial civic sanctuaries: a space where solitary concentration coexists with language exchanges, neighborhood workshops, and intergenerational mentorship.\n\nCrucially, its enduring value lies not in nostalgia for bound paper, but in architectural frictionlessness—anyone may cross the threshold without a receipt.',
    keyExamples: [
      'Rhetorical pivot: "That assumption has quietly collapsed." signals a shift from outdated consensus to the author\'s thesis.',
      'Metaphor analysis: "without a receipt" underscores unconditional public access.',
    ],
    vocab: [
      ['peripheral', 'adjective', 'On the outer edge; of secondary or marginal importance.', 'Planners once saw libraries as peripheral rather than central to city life.'],
      ['sanctuary', 'noun', 'A safe, welcoming refuge protected from everyday pressures.', 'Public reading rooms serve as non-commercial civic sanctuaries.'],
      ['frictionlessness', 'noun', 'The quality of having zero barriers, fees, or bureaucratic obstacles.', 'Architectural frictionlessness invites every resident inside equally.'],
    ],
    tf: [
      ['The author argues that public libraries remain valuable mainly because people miss paper books.', false, 'The author states value lies NOT in nostalgia for bound paper, but in unconditional, non-commercial civic access.'],
      ['Modern urban libraries blend quiet individual study with community workshops and mentorship.', true, 'The passage describes solitary concentration coexisting with language exchanges, workshops, and mentorship.'],
    ],
    mcqs: [
      ['According to the passage, what is the primary modern value of public libraries?', ['Unconditional, non-commercial access to shared learning and focus', 'Preserving rare bound manuscripts away from the public', 'Generating direct municipal retail revenue', 'Replacing digital tools with silent paper archives'], 0, 'The author emphasizes "non-commercial civic sanctuaries" and entering "without a receipt."'],
      ['In context, "peripheral to economic life" most closely means:', ['Of secondary or marginal importance', 'Central and indispensable', 'Financially overfunded', 'Legally restricted'], 0, '"Peripheral" refers to being on the outer edge rather than at the core.'],
    ],
  },
  {
    id: 'mat-reading-c1-02',
    title: 'Zero-Knowledge Proofs: Proving Secrets Without Revealing Data',
    topic: 'Technology',
    durationMinutes: 18,
    summary: 'Examine cryptographic protocols that verify age, credentials, or solvency without exposing private records.',
    lessonBody:
      'Conventional identity verification routinely demands gross over-disclosure: handing over a driver’s license to enter a venue exposes your home address, exact birth date, and document number simply to confirm you are over twenty-one. Zero-knowledge proofs (ZKPs) offer a striking mathematical alternative by separating proof of a claim from disclosure of underlying evidence.\n\nIn a zero-knowledge protocol, a prover convinces a skeptical verifier that a specific statement is true—say, holding sufficient bank funds or holding a valid national credential—through interactive or succinct cryptographic challenges without transmitting a single byte of raw personal data. As privacy regulations tighten globally, ZKPs are shifting from abstract mathematics into practical digital wallets and healthcare audits.',
    keyExamples: ['Conventional ID checks expose far more data than necessary.', 'Zero-knowledge protocols verify claims without revealing raw inputs.'],
    vocab: [
      ['over-disclosure', 'noun', 'Revealing more private personal information than a situation strictly requires.', 'Checking a full passport just to confirm age creates needless over-disclosure.'],
      ['succinct', 'adjective', 'Briefly and clearly expressed without wasted steps.', 'Modern cryptographic proofs remain compact and succinct to verify.'],
    ],
    tf: [
      ['Zero-knowledge proofs require transmitting your entire unencrypted ID file to the verifier.', false, 'They verify a claim mathematically without transmitting raw personal data.'],
      ['Showing a full driver’s license reveals extra details beyond age.', true, 'Handing over a license exposes home address and document number as well.'],
    ],
    mcqs: [
      ['What core problem do zero-knowledge proofs solve in digital identity?', ['Proving eligibility without exposing sensitive personal records', 'Making passwords shorter than four letters', 'Eliminating the need for mathematics in security', 'Sharing addresses publicly'], 0, 'ZKPs separate verifying a claim from revealing underlying personal data.'],
      ['Where are ZKPs moving from theory into practice?', ['Digital identity wallets and privacy-preserving healthcare audits', 'Manual paper ledgers', 'Television weather broadcasts', 'Mechanical doorbells'], 0, 'They are moving into practical digital wallets and healthcare audits.'],
    ],
  },
  {
    id: 'mat-reading-c1-03',
    title: 'Automation Paradox: Why Reliable Autopilot Demands Sharper Pilots',
    topic: 'Technology',
    durationMinutes: 19,
    summary: 'Analyze cognitive research on skill atrophy when human operators monitor highly automated systems.',
    lessonBody:
      'Intuition suggests that automating ninety-five percent of routine flight or surgical workflow should effortlessly make human oversight easier. Yet human-factors researcher Lisanne Bainbridge identified a troubling contradiction four decades ago: the "ironies of automation."\n\nWhen automated software handles routine tasks reliably for months, human supervisors slip into passive vigilance—an exhausting state of watching flat green dashboards where nothing happens. Paradoxically, the rare moments automation finally hands back control are the hardest, fastest emergencies, precisely when the operator’s manual muscle memory has rusted from disuse. High-reliability aviation and energy grids therefore pair smart automation with mandatory hands-on simulator drills.',
    keyExamples: ['Passive monitoring erodes the manual skill needed during rare crises.', 'High-reliability industries counter skill rust with hands-on drills.'],
    vocab: [
      ['atrophy', 'noun / verb', 'Gradual weakening of skill or muscle from lack of regular practice.', 'Manual flying skills risk atrophy under constant autopilot.'],
      ['vigilance', 'noun', 'Careful, continuous watchfulness for potential danger.', 'Sustaining passive vigilance for hours quickly fatigues human attention.'],
    ],
    tf: [
      ['Higher automation completely eliminates the need for manual emergency training.', false, 'Rare handoffs happen during tough emergencies, making hands-on drills essential.'],
      ['Long stretches of quiet dashboard monitoring exhaust human attention.', true, 'Passive vigilance over flat dashboards is described as exhausting.'],
    ],
    mcqs: [
      ['What lies at the heart of Bainbridge’s "ironies of automation"?', ['Automation leaves humans the hardest rare crises while eroding daily practice', 'Computers refuse to run without coffee', 'Pilots prefer paper maps to radar', 'Software improves only when disconnected'], 0, 'Automation handles easy routine work and hands off extreme emergencies to rusty supervisors.'],
      ['How do aviation leaders mitigate this paradox?', ['By pairing automation with mandatory hands-on simulator drills', 'By removing all cockpit displays', 'By banning cockpit automation entirely', 'By lengthening flight hours'], 0, 'They pair automation with mandatory hands-on simulator drills.'],
    ],
  },
  {
    id: 'mat-reading-c1-04',
    title: 'Edge Computing & Why Latency Matters for Autonomous Robotics',
    topic: 'Technology',
    durationMinutes: 18,
    summary: 'Compare centralized cloud servers against on-device edge inference for split-second physical control.',
    lessonBody:
      'For the first decade of modern cloud computing, tech architects funneled sensor streams upward to colossal distant data centers for heavy analysis before beaming instructions back to user devices. That round-trip suffices for streaming cinema or sorting email, yet falls dangerously short when milliseconds dictate physical safety.\n\nA factory robotic arm or autonomous sidewalk delivery rover cannot afford a two-hundred-millisecond network hiccup while a distant server weighs whether a pedestrian stepped ahead of it. Edge computing resolves this bottleneck by running compact neural models directly on specialized local chips mounted inside the machine itself—preserving split-second autonomy even if cellular towers drop out.',
    keyExamples: ['Cloud round-trips work for video yet lag for split-second safety.', 'Edge processors run inference locally without network dependency.'],
    vocab: [
      ['latency', 'noun', 'The delay between sending an input signal and receiving a response.', 'Collision avoidance requires ultra-low latency on local chips.'],
      ['colossal', 'adjective', 'Extremely large or massive in scale.', 'Cloud companies operate colossal remote server farms.'],
    ],
    tf: [
      ['Cloud round-trip delays rarely matter for fast-moving factory robots.', false, 'A two-hundred-millisecond network hiccup can jeopardize physical safety.'],
      ['Edge inference keeps devices responsive even when cellular connectivity drops.', true, 'Running compact models locally preserves autonomy if networks fail.'],
    ],
    mcqs: [
      ['Why is distant cloud processing unsuitable for immediate obstacle avoidance?', ['Round-trip transmission latency is too slow and fragile', 'Cloud servers cannot store images', 'Factory arms have no cameras', 'Email blocks video traffic'], 0, 'A 200ms round-trip or signal drop is unsafe for real-time robotics.'],
      ['Where does edge computing execute its decision models?', ['Directly on specialized local chips inside the device', 'Via postal mail carriers', 'On paper punch cards', 'In transatlantic cables only'], 0, 'It runs compact models directly on local chips mounted inside the machine.'],
    ],
  },
  {
    id: 'mat-reading-c1-05',
    title: 'Digital Twins: Simulating Bridges and Factories Before Failure',
    topic: 'Technology',
    durationMinutes: 18,
    summary: 'Discover how live sensor-fed virtual replicas spot structural fatigue long before concrete cracks.',
    lessonBody:
      'Historically, civil engineers inspected suspension bridges on fixed five-year calendars, climbing steel cables visually to catch rust after damage had already taken hold. Today, major ports, wind turbines, and transit tunnels increasingly deploy "digital twins"—dynamic virtual replicas continuously synchronized with real physical structures.\n\nHundreds of strain gauges, thermal cameras, and vibration monitors stream real-world load stress straight into a physics simulation running parallel to the physical bridge. Engineers can test how an upcoming hurricane or freight surge will stress aging bolts virtually, scheduling targeted midnight maintenance long before cracks propagate.',
    keyExamples: ['Digital twins synchronize virtual physics models with live sensors.', 'Predictive simulations catch structural fatigue before visible cracks.'],
    vocab: [
      ['propagate', 'verb', 'To spread or multiply steadily outward through a structure.', 'Catching vibration spikes stops tiny cracks from propagating.'],
      ['synchronized', 'adjective', 'Updated in exact matching time with another system.', 'Sensor feeds keep the virtual model synchronized with reality.'],
    ],
    tf: [
      ['A digital twin is merely a static architectural blueprint drawn once before construction.', false, 'It is a dynamic virtual replica continuously synchronized with live structural sensors.'],
      ['Engineers use digital twins to simulate extreme weather loads safely.', true, 'They test how hurricanes or freight surges stress bolts virtually.'],
    ],
    mcqs: [
      ['How does a digital twin improve upon five-year visual bridge inspections?', ['It tracks live structural stress continuously to schedule early maintenance', 'It replaces steel cables with holograms', 'It bans heavy trucks permanently', 'It paints concrete automatically'], 0, 'Live sensors allow engineers to spot fatigue and test future loads early.'],
      ['What streams data into the virtual model?', ['Strain gauges, thermal cameras, and vibration monitors', 'Social media check-ins', 'Radio music stations', 'Ticket booth sales'], 0, 'Hundreds of strain, thermal, and vibration sensors feed live measurements.'],
    ],
  },
  {
    id: 'mat-reading-c1-06',
    title: 'Jevons Paradox: Why Efficient Engines Often Increase Fuel Use',
    topic: 'Technology',
    durationMinutes: 18,
    summary: 'Examine why making lighting, chips, or travel cheaper frequently triggers surging overall consumption.',
    lessonBody:
      'In 1865, English economist William Stanley Jevons observed an outcome that startled Victorian industrialists: when James Watt’s improved steam engine burned far less coal per unit of power, Britain’s total coal consumption did not fall—it skyrocketed. Cheaper, more efficient steam suddenly made iron smelting, railways, and textile mills profitable across thousands of new factories.\n\nModern energy economists still wrestle with Jevons Paradox today. When ultra-efficient LED bulbs slashed lighting costs by ninety percent, cities illuminated facades and billboards all night; similarly, fuel-sipping cars often tempt commuters to live farther from downtowns. Efficiency engineering alone rarely cuts total resource demand unless paired with clear pricing or usage caps.',
    keyExamples: ['Lower energy cost per unit often stimulates vastly wider usage.', 'Efficiency gains work best alongside clear resource limits.'],
    vocab: [
      ['skyrocket', 'verb', 'To rise suddenly and dramatically.', 'Cheaper steam power caused total coal demand to skyrocket.'],
      ['wrestle with', 'phrasal verb', 'To struggle thoughtfully to solve a difficult problem.', 'Planners still wrestle with rebound demand after efficiency upgrades.'],
    ],
    tf: [
      ['Watt’s more efficient steam engine reduced Britain’s total coal usage dramatically.', false, 'Jevons observed total coal consumption skyrocketed as steam became cheaper.'],
      ['Ultra-cheap LED lighting sometimes encourages illuminating more spaces longer.', true, 'Cities lit building facades and billboards longer once lighting grew cheap.'],
    ],
    mcqs: [
      ['What does Jevons Paradox predict when a resource becomes cheaper to use per task?', ['Total overall consumption often rises rather than falls', 'People stop using the technology entirely', 'Factories close overnight', 'Prices stay frozen forever'], 0, 'Lower cost per unit encourages wider adoption and higher total use.'],
      ['What policy pairing helps efficiency truly reduce total demand?', ['Clear resource pricing or usage caps alongside technology gains', 'Making bulbs twice as dim', 'Closing all railways', 'Banning scientific measurement'], 0, 'Efficiency engineering works best when paired with clear pricing or caps.'],
    ],
  },
  {
    id: 'mat-reading-c1-07',
    title: 'Mycorrhizal Ecology & Forest Carbon Dynamics Beneath Soil',
    topic: 'Science',
    durationMinutes: 19,
    summary: 'Evaluate nuanced scientific debates over how soil fungi store—and sometimes release—terrestrial carbon.',
    lessonBody:
      'Popular nature writing frequently romanticizes underground mycorrhizal networks as harmonious forest charities, yet microbial ecologists caution against overly rosy simplifications. Fungal partners are shrewd evolutionary traders: when soil nitrogen grows plentiful near polluted highways, certain fungi hoard resources or turn mildly parasitic rather than generously subsidizing struggling seedlings.\n\nNonetheless, the carbon accounting stakes remain immense. Global fungal filaments lock billions of metric tons of plant-fixed carbon into recalcitrant soil aggregates that resist rapid decay. Disentangling exactly which fungal species stabilize carbon under warming summers is reshaping forestry from timber extraction toward holistic soil stewardship.',
    keyExamples: ['Ecologists caution against romanticizing fungi as pure altruism.', 'Soil fungal networks lock billions of tons of carbon underground.'],
    vocab: [
      ['shrewd', 'adjective', 'Sharp, calculating, and focused on self-advantage.', 'Fungi behave like shrewd biological traders depending on nutrient ratios.'],
      ['recalcitrant', 'adjective', 'Stubbornly resistant to breaking down or decaying.', 'Certain fungal compounds form recalcitrant carbon pockets in soil.'],
    ],
    tf: [
      ['Microbial ecologists agree fungal networks always act purely out of selfless charity.', false, 'Ecologists warn fungi can hoard resources or turn parasitic depending on nutrient balance.'],
      ['Some fungal compounds help stabilize carbon in soil against quick decay.', true, 'Filaments lock carbon into recalcitrant soil aggregates resisting rapid decay.'],
    ],
    mcqs: [
      ['Why do ecologists critique overly rosy nature metaphors about "mother trees"?', ['Fungal partnerships shift based on resource availability and self-interest', 'Trees have zero roots in forests', 'Fungi only grow on plastic roofs', 'Carbon never enters soil'], 0, 'Scientists note fungi act like shrewd traders and may hoard resources when conditions shift.'],
      ['How is this research shifting modern forestry?', ['Toward holistic soil stewardship rather than simple timber extraction', 'Toward paving forest floors', 'Toward removing all fungi with bleach', 'Toward planting single-species rows only'], 0, 'Understanding fungal carbon storage shifts forestry toward soil stewardship.'],
    ],
  },
  {
    id: 'mat-reading-c1-08',
    title: 'The Microbiome-Gut-Brain Axis in Modern Neuroscience',
    topic: 'Science',
    durationMinutes: 19,
    summary: 'Examine bidirectional biochemical signaling between intestinal bacteria, the vagus nerve, and mood.',
    lessonBody:
      'For most of medical history, neurology treated the skull as an isolated fortress sealed behind the blood-brain barrier, utterly separate from everyday digestion below. Over the past fifteen years, converging animal and human studies have upended that tidy division by mapping the microbiome-gut-brain axis.\n\nTrillions of commensal microbes lining the human colon ferment dietary fiber into short-chain fatty acids and synthesize precursors to serotonin and GABA—communicating rapidly upward via the vagus nerve and immune messengers. While commercial probiotic hype routinely outpaces clinical evidence, controlled dietary trials confirm that fiber-diverse whole foods subtly modulate stress reactivity and sleep resilience.',
    keyExamples: ['Neuroscience no longer treats the brain as isolated from gut ecology.', 'Evidence favors fiber diversity over exaggerated commercial pills.'],
    vocab: [
      ['bidirectional', 'adjective', 'Operating or communicating in both directions.', 'The vagus nerve carries bidirectional signals between gut and brain.'],
      ['outpace', 'verb', 'To move or grow noticeably faster than something else.', 'Commercial probiotic marketing often outpaces rigorous human trials.'],
    ],
    tf: [
      ['The passage claims every commercial probiotic pill guarantees instant mood cures.', false, 'It warns commercial probiotic hype routinely outpaces clinical evidence.'],
      ['Gut microbes produce chemical messengers and fatty acids from dietary fiber.', true, 'Microbes ferment fiber into short-chain fatty acids and neurotransmitter precursors.'],
    ],
    mcqs: [
      ['Which nerve serves as a direct communication highway in this axis?', ['The vagus nerve', 'The optic nerve', 'The sciatic nerve', 'The auditory nerve'], 0, 'The text specifically cites upward signaling via the vagus nerve.'],
      ['What balanced conclusion does the author reach regarding diet vs. hype?', ['Fiber-diverse whole foods show real promise while supplement claims require caution', 'Brain barriers do not exist', 'Bacteria live only in stomach acid', 'Fiber blocks serotonin completely'], 0, 'Controlled trials support fiber-diverse foods while warning against exaggerated pill hype.'],
    ],
  },
  {
    id: 'mat-reading-c1-09',
    title: 'Why Replication Crises Strengthened Empirical Psychology & Medicine',
    topic: 'Science',
    durationMinutes: 19,
    summary: 'Trace how failed retests reformed statistical rigor, pre-registration, and open scientific data.',
    lessonBody:
      'In the early 2010s, a wave of high-profile replication projects shocked behavioral science: dozens of celebrated textbook findings failed to reappear when independent laboratories repeated the exact same experiments with larger samples. Rather than proving science broken, that sobering reckoning exposed structural incentives that quietly rewarded flashy, underpowered surprises over patient verification.\n\nJournals had favored neat, statistically lucky outcomes while relegating null results to dusty file drawers. In response, the scientific community pioneered pre-registration—requiring teams to publish exact hypotheses and analysis plans publicly BEFORE collecting data—alongside open datasets and multi-lab collaborations, steadily raising credibility across medicine and psychology alike.',
    keyExamples: ['Incentives favoring flashy results once hid null findings.', 'Pre-registration locks analysis plans before data collection begins.'],
    vocab: [
      ['relegate', 'verb', 'To push aside to an inferior or forgotten position.', 'Journals previously relegated null studies to unpublished drawers.'],
      ['reckoning', 'noun', 'A moment of honest evaluation forcing overdue change.', 'The replication reckoning reformed how labs share raw data.'],
    ],
    tf: [
      ['The author concludes failed replications proved scientific inquiry itself is pointless.', false, 'Rather than proving science broken, the reckoning improved transparency and rigor.'],
      ['Pre-registration commits researchers to their analysis plan before seeing results.', true, 'Teams publish hypotheses and analysis plans publicly before collecting data.'],
    ],
    mcqs: [
      ['What flawed incentive contributed to weak earlier studies?', ['Publishing flashy surprising results while hiding null findings', 'Using samples that were too large', 'Sharing raw spreadsheets publicly', 'Testing hypotheses twice'], 0, 'Journals favored flashy surprises while burying null results.'],
      ['How does pre-registration protect statistical honesty?', ['By recording hypotheses and test plans before data arrives', 'By deleting outliers secretly', 'By banning peer review', 'By shortening experiments to one person'], 0, 'Publishing plans beforehand prevents changing rules to fit lucky noise later.'],
    ],
  },
  {
    id: 'mat-reading-c1-10',
    title: 'Exoplanet Atmospheres Under the James Webb Infrared Gaze',
    topic: 'Science',
    durationMinutes: 19,
    summary: 'Learn how transmission spectroscopy reads distant alien skies across trillions of miles.',
    lessonBody:
      'Spotting a rocky planet orbiting a distant star is akin to picking out a firefly buzzing beside a stadium floodlight miles away. Yet astronomers go far beyond merely detecting presence—they dissect what alien skies are made of without ever launching a probe beyond our solar neighborhood.\n\nWhenever an exoplanet passes across the face of its host star, a sliver of starlight filters gently through the planet’s upper atmosphere before reaching the James Webb Space Telescope’s gold-coated mirrors. Because carbon dioxide, water vapor, and methane each absorb distinct infrared wavelengths like chemical barcodes, spectroscopists decode atmospheric chemistry across light-years, separating dusty hot worlds from potentially temperate oceans.',
    keyExamples: ['Starlight passing an exoplanet rim carries chemical absorption barcodes.', 'Infrared spectroscopy probes alien skies without leaving solar orbit.'],
    vocab: [
      ['sliver', 'noun', 'A very thin, narrow slice or small fraction of something.', 'A thin sliver of starlight filters through the exoplanet rim.'],
      ['temperate', 'adjective', 'Moderate in temperature; neither scorching nor permanently frozen.', 'Astronomers search rocky worlds in temperate orbital zones.'],
    ],
    tf: [
      ['Astronomers must physically fly spacecraft to an exoplanet to sample its gases.', false, 'Telescopes analyze filtered starlight across light-years using infrared spectroscopy.'],
      ['Different atmospheric molecules leave unique dark barcode patterns in infrared light.', true, 'Carbon dioxide, water vapor, and methane each absorb distinct infrared wavelengths.'],
    ],
    mcqs: [
      ['When does the James Webb telescope capture an exoplanet’s atmospheric signature?', ['As the planet passes in front of its host star', 'Only during eclipses on Earth', 'When asteroids strike Jupiter', 'When stars explode'], 0, 'Starlight filters through the planet’s atmosphere during transit across the star.'],
      ['What are molecular infrared absorption bands compared to?', ['Chemical barcodes', 'Stadium loudspeakers', 'Metal anchors', 'Ocean waves'], 0, 'Each gas absorbs distinct wavelengths like chemical barcodes.'],
    ],
  },
  {
    id: 'mat-reading-c1-11',
    title: 'Thermal Inertia & Why Oceans Buffer Planetary Warming',
    topic: 'Science',
    durationMinutes: 18,
    summary: 'Explore why deep seas absorb over ninety percent of excess heat—and commit climate trends for decades.',
    lessonBody:
      'Public climate debates frequently fixate on annual global surface air temperature records, yet the atmosphere holds only a slender fraction of Earth’s excess thermal energy. Over ninety percent of additional heat trapped by greenhouse gases over recent decades has quietly sunk into the world’s oceans.\n\nBecause water possesses an extraordinarily high specific heat capacity compared to rock or air, oceans act like a vast planetary flywheel—absorbing immense heat while rising only fractions of a degree at first. Yet this thermal inertia cuts both ways: just as a heavy iron pot stays warm long after you lower the stove burner, deep ocean heat guarantees lingering sea-level expansion and marine heatwaves for decades even after emissions fall.',
    keyExamples: ['Oceans absorb over ninety percent of planetary excess heat.', 'High heat capacity delays both warming onset and subsequent cooling.'],
    vocab: [
      ['slender', 'adjective', 'Very small or thin in proportion.', 'Surface air holds only a slender share of trapped thermal energy.'],
      ['lingering', 'adjective', 'Lasting slowly long after the main cause stops.', 'Deep ocean warmth causes lingering sea-level rise.'],
    ],
    tf: [
      ['Earth’s atmosphere holds roughly ninety percent of global warming’s excess heat.', false, 'Over ninety percent has gone into the oceans, while air holds a slender fraction.'],
      ['Thermal inertia means deep oceans take decades to cool back down once warmed.', true, 'Like a heavy pot staying hot, deep ocean warmth lingers for decades.'],
    ],
    mcqs: [
      ['Why is the ocean compared to a "planetary flywheel"?', ['Water absorbs huge thermal energy slowly and releases it gradually', 'Waves spin turbines automatically', 'Oceans freeze completely every night', 'Salt prevents sunlight from warming air'], 0, 'Water’s high specific heat capacity buffers rapid swings and stores heat long-term.'],
      ['What is the downside of oceanic thermal inertia?', ['Committed sea-level rise and marine heatwaves persist even as emissions fall', 'Land temperatures drop to freezing instantly', 'Air loses all oxygen', 'Clouds disappear permanently'], 0, 'Stored ocean heat drives lingering sea-level expansion and marine heatwaves.'],
    ],
  },
  {
    id: 'mat-reading-c1-12',
    title: 'Paradox of Choice: Why Abundant Menus Can Lower Satisfaction',
    topic: 'Psychology',
    durationMinutes: 18,
    summary: 'Analyze psychologist Barry Schwartz’s critique of hyper-choice and buyer regret in consumer life.',
    lessonBody:
      'Standard economic theory treats expanded consumer choice as an unalloyed good: more streaming titles, salad dressings, and retirement plans must let every buyer pinpoint their exact ideal. Yet psychologist Barry Schwartz demonstrated in classic jam-tasting experiments that beyond a modest threshold, sheer abundance often backfires.\n\nPresented with twenty-four jam varieties instead of six, shoppers paused to sample more jars yet bought far fewer—paralyzed by comparison fatigue and terrified of choosing wrong. Worse still, even after picking a good option out of fifty alternatives, "maximizers" remain haunted by imagined missed perfection in the forty-nine paths not taken, whereas "satisficers" select a solid fit and move forward contentedly.',
    keyExamples: ['Beyond a modest threshold, excess choice triggers paralysis and regret.', 'Satisficers enjoy better peace of mind than anxious maximizers.'],
    vocab: [
      ['unalloyed', 'adjective', 'Complete, pure, and without downsides.', 'Choice is not an unalloyed blessing once options multiply endlessly.'],
      ['threshold', 'noun', 'A boundary point beyond which behavior changes noticeably.', 'Above a modest threshold, extra options reduce actual purchases.'],
    ],
    tf: [
      ['Shoppers faced with twenty-four jams bought far more jars than those offered six.', false, 'Shoppers offered twenty-four sampled more yet bought far fewer jars.'],
      ['People who accept "good enough" often feel happier afterward than relentless maximizers.', true, 'Satisficers move on contentedly while maximizers brood over missed options.'],
    ],
    mcqs: [
      ['Why did twenty-four jam flavors reduce final sales?', ['Comparison fatigue and fear of picking sub-optimally paralyzed buyers', 'Twenty-four jams were expired', 'Six jams cost half as much', 'Shoppers disliked fruit completely'], 0, 'Excess options caused comparison fatigue and fear of choosing wrong.'],
      ['How does a "satisficer" differ from a "maximizer"?', ['A satisficer picks a good-fitting option without obsessing over every unpicked choice', 'A satisficer refuses to buy anything ever', 'A maximizer always picks randomly in one second', 'A satisficer compares fifty brands for days'], 0, 'Satisficers pick a solid fit and move on instead of agonizing over 49 rejected alternatives.'],
    ],
  },
  {
    id: 'mat-reading-c1-13',
    title: 'Cognitive Load Theory: Designing Clear Lessons Without Clutter',
    topic: 'Psychology',
    durationMinutes: 18,
    summary: 'Understand John Sweller’s working-memory limits and why busy slides actively sabotage comprehension.',
    lessonBody:
      'Well-meaning instructors often decorate presentation slides with spinning animations, sidebars of trivia, background photos, and dense verbatim bullet points—hoping lively visuals keep students awake. Cognitive Load Theory, developed by educational psychologist John Sweller, reveals why such cluttered abundance reliably sabotages learning.\n\nHuman working memory holds only three or four unfamiliar chunks simultaneously while trying to integrate new grammar or math into long-term schemas. When a slide forces eyes to decode decorative trivia while listening to spoken explanation, "extraneous cognitive load" crowds out genuine comprehension. Stripping decorative noise, pairing concise spoken narration with clean diagrams, and breaking complex steps into worked examples doubles transfer.',
    keyExamples: ['Working memory handles only a handful of new chunks simultaneously.', 'Eliminating decorative clutter frees bandwidth for deep learning.'],
    vocab: [
      ['sabotage', 'verb', 'To undermine or weaken something unintentionally or deliberately.', 'Busy animations sabotage focus on core explanations.'],
      ['extraneous', 'adjective', 'Irrelevant and unnecessary to the central task.', 'Cut extraneous background graphics from study slides.'],
    ],
    tf: [
      ['Adding spinning icons and bonus trivia sidebars always deepens conceptual memory.', false, 'Such clutter creates extraneous load that crowds out working memory.'],
      ['Worked examples alongside clean diagrams reduce wasted mental effort.', true, 'Clean visuals and worked examples free memory for schema building.'],
    ],
    mcqs: [
      ['What cognitive bottleneck limits how much a slide should show at once?', ['Human working memory holds only three to four new chunks at a time', 'Students cannot read dark ink', 'Screens flicker above ten words', 'Long-term memory is full by age twelve'], 0, 'Working memory holds only three or four unfamiliar chunks simultaneously.'],
      ['What is "extraneous cognitive load"?', ['Wasted mental effort spent filtering irrelevant decoration or clutter', 'Difficulty inherent in advanced calculus', 'Physical tiredness from walking', 'Sleeping eight hours'], 0, 'Extraneous load comes from distracting trivia and visual clutter.'],
    ],
  },
  {
    id: 'mat-reading-c1-14',
    title: 'Affective Forecasting: Why We Misjudge Future Joy and Regret',
    topic: 'Psychology',
    durationMinutes: 18,
    summary: 'Examine Gilbert and Wilson’s research on focalism, hedonic adaptation, and resilience.',
    lessonBody:
      'Ask college students how devastated they will feel six months after missing their dream job, or how euphoric they will remain a year after buying a luxury convertible, and their predictions almost always overshoot reality dramatically. Psychologists Daniel Gilbert and Timothy Wilson label these systematic errors in predicting emotional futures "affective forecasting."\n\nTwo biases skew our crystal ball. First, "focalism" traps us into zooming solely on one dramatic change while forgetting that rainy Tuesdays, friendly coffees, and daily deadlines continue shaping ordinary mood. Second, our psychological immune system adapts remarkably fast—meaning both sudden promotions and frustrating rejections fade back toward baseline happiness sooner than we expect.',
    keyExamples: ['Both future highs and lows fade faster than we predict.', 'Focalism ignores ordinary daily life continuing around one event.'],
    vocab: [
      ['euphoric', 'adjective', 'Intensely happy and excited.', 'People overestimate how long a euphoric purchase lasts.'],
      ['skew', 'verb', 'To bend or distort accuracy away from truth.', 'Focalism skews how intensely we imagine future setbacks.'],
    ],
    tf: [
      ['People usually underestimate how quickly they adapt after setbacks.', false, 'Our psychological immune system adapts faster than we expect.'],
      ['Focusing narrowly on a single event while ignoring daily life is called focalism.', true, 'Focalism zooms on one change and forgets ordinary Tuesdays still shape mood.'],
    ],
    mcqs: [
      ['What error do people routinely make when predicting emotional reactions?', ['Overestimating both intensity and duration of future joy or misery', 'Refusing to imagine the future at all', 'Predicting zero emotion for anything', 'Confusing winter and summer weather'], 0, 'Predictions almost always overshoot both intensity and duration.'],
      ['What softens setbacks sooner than anticipated?', ['Everyday routines and our psychological immune system’s adaptation', 'Forgetting how to read', 'Moving to another planet', 'Ignoring all friends'], 0, 'Ongoing daily rhythms and rapid psychological adaptation return mood toward baseline.'],
    ],
  },
  {
    id: 'mat-reading-c1-15',
    title: 'Illusion of Explanatory Depth: How Confidence Crumbles Under "How?"',
    topic: 'Psychology',
    durationMinutes: 18,
    summary: 'See why people think they understand bicycles, taxes, or AI—until asked to sketch step-by-step mechanics.',
    lessonBody:
      'How confident are you that you understand how a zipper locks teeth, how a flush toilet refills, or how central banks curb inflation? Before being tested, most adults rate their grasp surprisingly high—until Yale researchers Frank Keil and Leonid Rozenblit asked participants to write out step-by-step mechanical explanations.\n\nWithin two sentences, confident voices faltered as glaring knowledge gaps surfaced—a humbling phenomenon named the "illusion of explanatory depth." Simply knowing an object’s visible parts or holding strong political opinions tricks us into mistaking familiarity for causal understanding. Curiously, asking heated debaters "how precisely would that policy operate step by step?" melts rigid polarization faster than arguing slogans.',
    keyExamples: ['Familiarity with daily tools masquerades as deep causal mastery.', 'Asking "how exactly does it work?" softens rigid political heat.'],
    vocab: [
      ['falter', 'verb', 'To hesitate, stumble, or lose confidence mid-explanation.', 'Participants faltered once asked for step-by-step mechanics.'],
      ['polarization', 'noun', 'Sharp division of groups into extreme opposing camps.', 'Explaining real mechanisms lowers heated ideological polarization.'],
    ],
    tf: [
      ['Participants in Yale tests easily explained every mechanical step of zippers and toilets.', false, 'Confident voices faltered within sentences as glaring gaps surfaced.'],
      ['Asking how a policy operates mechanically can calm overly rigid arguments.', true, 'Step-by-step causal questions melt rigid polarization faster than slogan debates.'],
    ],
    mcqs: [
      ['What tricks us into overrating how well we understand complex systems?', ['Visual familiarity or strong opinions masking missing step-by-step logic', 'Reading too many engineering manuals', 'Asking mechanics too many questions', 'Drawing detailed diagrams'], 0, 'Knowing outer parts or holding opinions masquerades as causal understanding.'],
      ['How did Yale researchers expose the illusion of explanatory depth?', ['By asking people to write detailed step-by-step explanations', 'By giving impossible spelling tests', 'By hiding bicycle tires', 'By measuring running speed'], 0, 'They asked participants to explain step-by-step mechanics on paper.'],
    ],
  },
  {
    id: 'mat-reading-c1-16',
    title: 'Why Goodhart’s Law Corrupts High-Stakes School Metrics',
    topic: 'Education',
    durationMinutes: 19,
    summary: 'Analyze how turning standardized test scores into rigid institutional targets distorts real education.',
    lessonBody:
      'Economist Charles Goodhart famously warned in 1975: "When a measure becomes a target, it ceases to be a good measure." Although originally phrased for monetary policy, Goodhart’s Law illuminates one of modern schooling’s thorniest dilemmas.\n\nStandardized literacy exams work reasonably well as low-stakes diagnostic thermometers showing which districts need extra reading coaches. Once funding bonuses or principal firings hinge strictly on passing scores, however, schools inevitably optimize for the metric rather than underlying education—cutting art, science labs, and rich literature discussions to drill narrow test-taking shortcuts for borderline students. Genuine educational assessment therefore pairs light, sampled diagnostics with qualitative portfolios and classroom observation.',
    keyExamples: ['Measures lose diagnostic accuracy once turned into high-stakes targets.', 'Narrow test-drilling crowds out labs, arts, and deep reading.'],
    vocab: [
      ['hinge on', 'phrasal verb', 'To depend completely upon one condition or factor.', 'Bonuses should not hinge exclusively on one narrow exam score.'],
      ['qualitative', 'adjective', 'Evaluated by descriptive depth and quality rather than raw counts.', 'Qualitative portfolios capture writing growth scores miss.'],
    ],
    tf: [
      ['Goodhart argued metrics become even more reliable once huge bonuses depend on them.', false, 'He warned that when a measure becomes a target, it ceases to be a good measure.'],
      ['Narrow test prep can squeeze out science labs and creative arts.', true, 'Schools optimize for test scores by cutting art, labs, and rich discussion.'],
    ],
    mcqs: [
      ['What metaphor describes low-stakes standardized tests used properly?', ['Diagnostic thermometers spotting where extra support is needed', 'Weapons for firing staff immediately', 'Art gallery frames', 'Bank vaults'], 0, 'They serve well as diagnostic thermometers for directing extra coaching.'],
      ['What balances quantitative metrics against Goodhart’s distortion?', ['Light sampled diagnostics paired with portfolios and observation', 'Testing every student daily for four hours', 'Eliminating teachers entirely', 'Publishing weekly rankings of seven-year-olds'], 0, 'Pairing light sampled tests with qualitative portfolios preserves real learning.'],
    ],
  },
  {
    id: 'mat-reading-c1-17',
    title: 'Socratic Seminars & Productive Struggle in Language Mastery',
    topic: 'Education',
    durationMinutes: 18,
    summary: 'Examine how teacher restraint and open student inquiry cultivate genuine rhetorical agility.',
    lessonBody:
      'Step into a conventional grammar classroom and the instructor typically carries eighty percent of the talking time—defining rules, rescuing hesitant speakers within two seconds of silence, and judging every answer immediately as "correct" or "incorrect." While tidy and predictable, teacher-dominated scripts leave learners surprisingly fragile outside textbooks.\n\nIn a Socratic language seminar, the instructor deliberately steps back into facilitator mode after posing an ambiguous, text-grounded dilemma. Waiting out five full seconds of uncomfortable silence signals patience: learners must formulate evidence-backed arguments, politely challenge peers’ interpretations, and paraphrase complex views live. That productive struggle transforms memorized vocabulary into authentic conversational agility.',
    keyExamples: ['Over-rescuing hesitant speakers keeps learners dependent.', 'Patient silence and peer inquiry turn static words into live agility.'],
    vocab: [
      ['restraint', 'noun', 'Deliberately holding back from stepping in too quickly.', 'Teacher restraint gives quiet learners space to think aloud.'],
      ['ambiguous', 'adjective', 'Open to more than one thoughtful interpretation.', 'Ambiguous ethical dilemmas spark spirited seminar debate.'],
    ],
    tf: [
      ['Socratic facilitators immediately supply the right answer whenever a student pauses two seconds.', false, 'They wait through five seconds of silence so learners formulate arguments themselves.'],
      ['Teacher-centered scripts often leave students less prepared for unpredictable real talk.', true, 'Teacher-dominated scripts leave learners fragile outside predictable textbooks.'],
    ],
    mcqs: [
      ['What happens when an instructor tolerates five seconds of thoughtful silence?', ['Students step up to build evidence-based arguments and question peers', 'The class falls asleep instantly', 'Everyone forgets English completely', 'Only the teacher speaks for an hour'], 0, 'Patient wait time signals students to formulate arguments and engage peers.'],
      ['What is the payoff of "productive struggle"?', ['Memorized words evolve into genuine conversational agility', 'Students never make mistakes again', 'Books become shorter', 'Exams disappear'], 0, 'Struggling to articulate and paraphrase ideas builds real communicative agility.'],
    ],
  },
  {
    id: 'mat-reading-c1-18',
    title: 'Why Corpus Linguistics Revolutionized Learner Dictionaries',
    topic: 'Education',
    durationMinutes: 18,
    summary: 'Discover how scanning billions of real spoken and written words replaced stale textbook intuition.',
    lessonBody:
      'Older English grammar guides were frequently authored from armchairs: well-educated grammarians invented tidy example sentences demonstrating how people "ought" to speak rather than documenting how fluent speakers actually communicate in offices, kitchens, and journals.\n\nCorpus linguistics overturned that armchair tradition by assembling vast searchable databases—corpora—containing billions of authentic transcripts, novels, podcasts, and emails. Analyzing real usage patterns revealed surprises textbooks missed: learners struggle less with rare single words than with habitual collocations ("make a decision" vs. "do a decision") and subtle spoken discourse markers like "actually" or "to be fair." Modern learner dictionaries now prioritize frequency and authentic phrasing over dusty prescription.',
    keyExamples: ['Older manuals relied on invented intuition over real transcripts.', 'Billion-word corpora exposed crucial natural collocations and discourse cues.'],
    vocab: [
      ['prescription', 'noun', 'Rigid rules stating how language should ideally be used.', 'Corpora shifted dictionaries from rigid prescription toward real usage.'],
      ['collocation', 'noun', 'Words that naturally and habitually appear together in fluent speech.', '"Heavy rain" is a standard English collocation, not "strong rain."'],
    ],
    tf: [
      ['Corpus dictionaries rely solely on one grammarian’s personal memories of old poetry.', false, 'They analyze searchable billion-word databases of real speech and writing.'],
      ['Studying natural word pairings matters as much as memorizing rare isolated words.', true, 'Corpora showed learners need habitual collocations and spoken markers.'],
    ],
    mcqs: [
      ['What is a linguistic "corpus"?', ['A large searchable collection of authentic spoken and written texts', 'A dead ancient language', 'A pocket flashcard ring', 'A pronunciation microphone'], 0, 'Corpora are vast searchable databases of authentic transcripts, books, and media.'],
      ['Which phrase illustrates a collocation challenge highlighted by corpus data?', ['Knowing "make a decision" rather than "do a decision"', 'Alphabetizing vowels', 'Counting page margins', 'Translating Roman numerals'], 0, 'Corpora revealed errors center on habitual collocations like "make a decision."'],
    ],
  },
  {
    id: 'mat-reading-c1-19',
    title: 'Dual Coding: Pairing Crisp Visual Diagrams With Verbal Notes',
    topic: 'Education',
    durationMinutes: 18,
    summary: 'Examine Allan Paivio’s dual-channel memory insight for retaining technical processes and stories.',
    lessonBody:
      'When learners revise for tough biology or history exams, most rely strictly on a single medium: re-reading paragraphs of prose or rewriting bulleted definitions word for word. Yet cognitive psychologist Allan Paivio demonstrated that human memory encodes knowledge along two partially independent channels—one verbal, one visuospatial.\n\nDual coding occurs when students actively translate dense prose into simple spatial sketches, timelines, or cause-and-effect flowcharts alongside concise verbal captions—and then practice explaining those diagrams back into fresh sentences. Crucially, the magic lies not in artistic perfection, but in structural translation: converting linear words into spatial relationships doubles retrieval cues when recall matters later.',
    keyExamples: ['Memory processes verbal text and spatial diagrams along distinct tracks.', 'Translating words into flowcharts creates dual retrieval pathways.'],
    vocab: [
      ['visuospatial', 'adjective', 'Relating to visual perception and spatial arrangement.', 'Sketches tap into the brain’s visuospatial memory channel.'],
      ['linear', 'adjective', 'Arranged sequentially along a single straight line.', 'Text flows in linear sentences whereas diagrams map simultaneous links.'],
    ],
    tf: [
      ['Dual coding only works for professional illustrators who draw realistic portraits.', false, 'The passage notes magic lies in structural translation, not artistic perfection.'],
      ['Turning paragraphs into simple timelines or flowcharts adds a second retrieval cue.', true, 'Converting linear words into spatial sketches doubles memory retrieval pathways.'],
    ],
    mcqs: [
      ['What are the two memory channels identified in dual coding?', ['Verbal and visuospatial', 'Loud and quiet', 'Fast and slow', 'Morning and evening'], 0, 'Paivio showed memory encodes through verbal and visuospatial channels.'],
      ['Why does translating text into a simple diagram improve exam recall?', ['Structural translation builds two linked retrieval pathways instead of one', 'Colored ink smells stronger', 'Diagrams replace reading entirely', 'Drawing takes zero brain effort'], 0, 'Converting linear prose into spatial relationships creates double retrieval cues.'],
    ],
  },
  {
    id: 'mat-reading-c1-20',
    title: 'The Economics of Attention & Why Friction Protects Deliberate Reading',
    topic: 'Society',
    durationMinutes: 19,
    summary: 'Reflect on how algorithmic feeds monetize outrage and why slow subscription essays are rebounding.',
    lessonBody:
      'In an era where news feeds arrive instantaneously and cost zero dollars upfront, it is tempting to celebrate total frictionlessness as pure progress. Yet Herbert Simon’s oft-quoted observation grows sharper every year: "A wealth of information creates a poverty of attention." When platforms monetize eyeballs via advertising auctions, engagement algorithms systematically elevate brief, emotionally polarizing clips over patient nuance.\n\nIntriguingly, a counter-movement is gaining traction among exhausted readers. Long-form newsletters, ad-free print quarterlies, and quiet weekend audio essays are flourishing—suggesting many readers willingly pay modest subscriptions specifically to restore intentional friction, editorial pacing, and room to think slowly.',
    keyExamples: ['Free ad-driven feeds systematically reward emotional reactivity.', 'Ad-free newsletters signal growing appetite for deliberate pacing.'],
    vocab: [
      ['monetize', 'verb', 'To convert attention, content, or assets into financial revenue.', 'Ad networks monetize every second spent scrolling.'],
      ['traction', 'noun', 'Growing public support, momentum, or real-world success.', 'Independent slow-journalism newsletters are gaining real traction.'],
    ],
    tf: [
      ['Ad-supported engagement feeds naturally promote slow, unemotional academic balance.', false, 'They systematically elevate brief, emotionally polarizing content over patient nuance.'],
      ['Many readers are willing to pay modest fees to avoid ad-driven distraction.', true, 'Ad-free newsletters and quarterlies flourish as readers seek intentional pacing.'],
    ],
    mcqs: [
      ['What did Herbert Simon mean by "a wealth of information creates a poverty of attention"?', ['Endless incoming content spreads limited human focus ever thinner', 'Libraries ran out of money for books', 'Information costs too much to print', 'People prefer silence over all media'], 0, 'Abundant information competes relentlessly for scarce human attention.'],
      ['Why are ad-free long-form publications rebounding?', ['Readers crave deliberate pacing and relief from outrage feeds', 'Nobody uses smartphones anymore', 'Print paper became free', 'Videos stopped loading'], 0, 'Readers value editorial pacing and space to reflect deeply.'],
    ],
  },
  {
    id: 'mat-reading-c1-21',
    title: 'Housing Zoning Reform & Missing Middle Neighborhood Architecture',
    topic: 'Society',
    durationMinutes: 19,
    summary: 'Explore why duplexes, courtyard apartments, and corner shops were outlawed—and why cities miss them.',
    lessonBody:
      'Stroll through any pre-1940 streetcar suburb and you will notice an effortless architectural mix: detached family houses sit harmoniously beside two-story brick duplexes, cozy courtyard fourplexes, and corner flats perched above bakeries. Yet mid-century zoning codes abruptly outlawed this "missing middle" housing across vast swathes of North American cities, reserving most residential land strictly for single-family detached lots while funneling dense towers solely onto noisy arterial roads.\n\nEconomists link that artificial scarcity directly to soaring urban rents and forced car dependency. Cities experimenting with legalizing gentle fourplex infill near transit report broader housing options for young teachers and aging seniors alike without overwhelming neighborhood scale.',
    keyExamples: ['Mid-century zoning banned duplexes and courtyard apartments across wide zones.', 'Legalizing gentle infill expands affordable options near transit.'],
    vocab: [
      ['swathes', 'noun', 'Broad stretches or wide areas of land.', 'Single-family rules covered vast swathes of city land.'],
      ['infill', 'noun', 'Building modest new homes on unused or underused city lots.', 'Gentle courtyard infill fits cleanly beside older houses.'],
    ],
    tf: [
      ['Pre-1940 neighborhoods strictly banned duplexes and upstairs bakery apartments.', false, 'Older streetcar neighborhoods blended detached houses, duplexes, and shop-top flats naturally.'],
      ['Missing-middle reforms allow modest multi-unit buildings without giant skyscrapers.', true, 'Legalizing gentle fourplex infill broadens housing while fitting neighborhood scale.'],
    ],
    mcqs: [
      ['What does "missing middle" housing refer to?', ['Duplexes, courtyard fourplexes, and low-rise flats between single houses and high-rises', 'Empty office towers downtown', 'Rural farms outside city limits', 'Underground subway tunnels'], 0, 'It refers to medium-density homes like duplexes and small courtyard apartments.'],
      ['Who benefits directly from legalizing gentle infill near transit?', ['Young teachers, nurses, and aging seniors seeking walkable homes', 'Only highway builders', 'Parking lot chains', 'Suburban lawnmower firms'], 0, 'Broadening neighborhood options serves young workers and seniors near transit.'],
    ],
  },
  {
    id: 'mat-reading-c1-22',
    title: 'How Sovereign Wealth Funds Turn Resource Booms into Lasting Security',
    topic: 'Society',
    durationMinutes: 19,
    summary: 'Compare short-lived commodity windfalls against Norway’s disciplined long-term public investment model.',
    lessonBody:
      'History is littered with nations that discovered sudden oil, mineral, or gas riches only to watch temporary booms ignite inflation, crush local manufacturing ("Dutch disease"), and leave behind empty treasuries once wells depleted. Norway followed an unusually disciplined counter-strategy after striking North Sea oil.\n\nInstead of spending every barrel’s revenue in annual budgets, parliament channeled surplus royalties into an independent sovereign wealth fund invested transparently in global equities and bonds—capping yearly government withdrawals strictly at roughly three percent, the fund’s expected real return. Decades later, that compounding cushion safeguards public pensions and universities long after peak petroleum fades.',
    keyExamples: ['Spending windfalls immediately can crowd out local industry.', 'Capping annual draws at real investment return preserves wealth across generations.'],
    vocab: [
      ['windfall', 'noun', 'A sudden large amount of unexpected money or resources.', 'Disciplined savings turned a resource windfall into permanent endowment.'],
      ['deplete', 'verb', 'To use up a natural supply until very little remains.', 'Oil reserves eventually deplete even in rich basins.'],
    ],
    tf: [
      ['Norway spent one hundred percent of its annual oil income right away every year.', false, 'It channeled surplus revenue into a global investment fund and capped yearly draws.'],
      ['Sudden resource booms can accidentally weaken domestic manufacturing via "Dutch disease."', true, 'Unchecked commodity booms ignite inflation and crush local manufacturing.'],
    ],
    mcqs: [
      ['At roughly what annual percentage are Norway’s fund withdrawals capped?', ['Around three percent—its expected real return', 'Fifty percent annually', 'Zero forever', 'Twenty-five percent'], 0, 'Yearly withdrawals are capped around three percent, preserving principal.'],
      ['What long-term public assets does the fund protect after oil declines?', ['Public pensions and universities', 'Private yacht clubs', 'Short-term election flyers', 'Abandoned oil rigs'], 0, 'The compounding cushion safeguards pensions and universities.'],
    ],
  },
  {
    id: 'mat-reading-c1-23',
    title: 'Why "Shifting Baseline Syndrome" Blinds Us to Ecological Loss',
    topic: 'Environment',
    durationMinutes: 19,
    summary: 'Examine marine biologist Daniel Pauly’s warning about generational amnesia in nature conservation.',
    lessonBody:
      'In 1995, fisheries scientist Daniel Pauly coined "shifting baseline syndrome" to diagnose a subtle blind spot in environmental policy. Each generation instinctively treats the state of nature observed during its own childhood as the normal baseline of a "healthy" ocean or forest.\n\nA coastal angler in 1950 might recall reefs teeming with giant cod, whereas her granddaughter in 2025 celebrates catching three small snapper as a "thriving bay"—never realizing ninety percent of historical abundance vanished before she was born. Recovering dusty ship logs, oral elder histories, and archaeological shell middens prevents conservation targets from quietly lowering decade by decade.',
    keyExamples: ['Each generation mistakes its own childhood nature for pristine normality.', 'Historical records prevent conservation goals from shrinking silently.'],
    vocab: [
      ['teeming', 'adjective', 'Crowded and bursting with abundant life.', 'Older logbooks described estuaries teeming with huge fish.'],
      ['amnesia', 'noun', 'Loss of memory over past conditions or events.', 'Generational ecological amnesia lowers restoration ambition.'],
    ],
    tf: [
      ['Shifting baseline syndrome occurs when people demand nature be cleaner than prehistoric times.', false, 'It occurs when each generation assumes its own degraded childhood environment is normal.'],
      ['Old ship logs and oral histories help scientists reconstruct true historical abundance.', true, 'Historical logs and elder stories prevent conservation targets from quietly lowering.'],
    ],
    mcqs: [
      ['Who coined the term "shifting baseline syndrome"?', ['Fisheries scientist Daniel Pauly', 'Economist Charles Goodhart', 'Physicist Richard Feynman', 'Psychologist Carol Dweck'], 0, 'Fisheries scientist Daniel Pauly coined it in 1995.'],
      ['Why is a shifting baseline dangerous for restoration policy?', ['Targets slowly shrink to preserve already depleted ecosystems', 'Fish grow too big too fast', 'Ship logs cost millions', 'Oceans overflow'], 0, 'Measuring against recent scarcity makes severe historical loss look normal.'],
    ],
  },
  {
    id: 'mat-reading-c1-24',
    title: 'Agrivoltaics: Pairing Solar Panels With Shade-Loving Crops Below',
    topic: 'Environment',
    durationMinutes: 18,
    summary: 'See how elevated solar arrays protect lettuce and berries from scorching heat while boosting electricity.',
    lessonBody:
      'Rapid solar expansion has occasionally sparked friction in rural regions when flat photovoltaic arrays pave over prime farmland. Agrivoltaics resolves this apparent land tug-of-war by raising solar panels three meters overhead on wide-spaced stilts so tractors and grazing sheep pass effortlessly underneath.\n\nRemarkably, the partnership proves mutually beneficial rather than merely tolerable. Dappled afternoon shade protects moisture-sensitive crops like spinach, peppers, and berries from scorching heatwaves—cutting irrigation needs by twenty percent—while cool plant transpiration below lowers solar panel temperatures, lifting electrical conversion efficiency on blazing August afternoons.',
    keyExamples: ['Dual-use elevated solar farms harvest crops and power on one acre.', 'Plant cooling underneath boosts panel electrical efficiency in summer heat.'],
    vocab: [
      ['dappled', 'adjective', 'Marked with soft shifting patches of light and shadow.', 'Dappled shade keeps tender greens from wilting in July.'],
      ['transpiration', 'noun', 'Water vapor released gently into air through plant leaves.', 'Cool plant transpiration lowers scorching solar panel temperatures.'],
    ],
    tf: [
      ['Elevated solar panels always kill every crop planted underneath them.', false, 'Dappled shade boosts shade-tolerant greens and reduces irrigation needs.'],
      ['Cooler air rising from plants below actually improves solar panel output.', true, 'Plant transpiration cools panels, lifting electrical conversion efficiency in August heat.'],
    ],
    mcqs: [
      ['What land-use conflict does agrivoltaics resolve?', ['Competition between solar power farms and productive farmland', 'Conflict between boats and bridges', 'Traffic jams downtown', 'Indoor warehouse lighting'], 0, 'Raising arrays lets farmers harvest crops and solar electricity on the same land.'],
      ['How much irrigation water can dappled panel shade save crops?', ['Around twenty percent', 'Zero percent', 'Ninety-nine percent', 'Double the water'], 0, 'Shading moisture-sensitive crops cuts irrigation needs by twenty percent.'],
    ],
  },
  {
    id: 'mat-reading-c1-25',
    title: 'Green Hydrogen: Promises & Thermodynamics in Heavy Industry',
    topic: 'Environment',
    durationMinutes: 19,
    summary: 'Distinguish where renewable hydrogen shines (steel, shipping) from sectors better served by batteries.',
    lessonBody:
      'Hailed periodically as a universal miracle fuel, "green hydrogen"—split cleanly from pure water using renewable electricity in electrolyzers—demands sober engineering realism alongside enthusiasm. Converting clean electricity into hydrogen gas, compressing it to extreme pressures, and burning or running fuel cells wastes roughly half to two-thirds of original energy through thermodynamic conversion losses.\n\nConsequently, plugging green hydrogen into commuter sedans makes dismal sense when direct batteries transfer over eighty percent of grid energy straight to wheels. Instead, hydrogen shines where batteries fail due to crippling weight: high-temperature steelmaking, ammonia fertilizer production, and ocean-crossing cargo vessels requiring dense chemical fuel.',
    keyExamples: ['Thermodynamic conversion losses waste significant electricity in hydrogen.', 'Save green hydrogen for steel, fertilizer, and heavy shipping—not cars.'],
    vocab: [
      ['sober', 'adjective', 'Realistic, calm, and unexaggerated in assessment.', 'Hydrogen strategy requires sober thermodynamic math.'],
      ['crippling', 'adjective', 'So severe or heavy as to make normal operation impossible.', 'Heavy batteries impose crippling weight penalties on cargo ships.'],
    ],
    tf: [
      ['Hydrogen fuel-cell commuter cars are far more energy-efficient than direct battery electric cars.', false, 'Conversion losses waste half to two-thirds of energy, while direct batteries transfer over eighty percent.'],
      ['Steelmaking and long-distance shipping are ideal targets for green hydrogen.', true, 'Hydrogen shines in high-heat steelmaking, fertilizer, and ocean shipping.'],
    ],
    mcqs: [
      ['Why is green hydrogen poorly suited to regular commuter cars?', ['Conversion and compression losses waste up to two-thirds of initial renewable electricity', 'Water cannot be split with solar power', 'Cars lack room for steering wheels', 'Batteries weigh zero grams'], 0, 'Thermodynamic losses make direct batteries vastly more efficient for light vehicles.'],
      ['Which heavy sectors struggle to electrify via batteries alone?', ['Steelmaking, ammonia fertilizer, and transoceanic shipping', 'Home LED lamps and laptops', 'City scooters', 'Kitchen blenders'], 0, 'High-heat industry, fertilizer, and heavy shipping benefit from chemical fuel density.'],
    ],
  },
  {
    id: 'mat-reading-c1-26',
    title: 'Circular Architecture: Designing Buildings as Future Material Banks',
    topic: 'Environment',
    durationMinutes: 19,
    summary: 'Discover how reversible bolts and material passports keep steel beams out of demolition rubble.',
    lessonBody:
      'When commercial office towers become outdated after forty years, wrecking balls routinely smash welded concrete and glued interiors into mixed landfill rubble—wasting enormous embodied carbon locked into steel beams and timber joists. Circular architects increasingly treat every new building not as permanent monument, but as a temporary "material bank."\n\nBy fastening cross-laminated timber beams with standardized dry bolts rather than permanent epoxies, and issuing a digital "material passport" recording every girder’s exact alloy and load rating, future builders can unbolt an entire structure intact. Reusing intact beams slashes demolition emissions while turning aging cities into rich urban mines.',
    keyExamples: ['Welded demolition wastes enormous embodied carbon in rubble.', 'Bolted joints and digital passports let future crews reuse beams intact.'],
    vocab: [
      ['embodied', 'adjective', 'Locked into the manufacturing, transport, and creation of a material.', 'Steel girders carry high embodied carbon from smelting.'],
      ['intact', 'adjective', 'Whole and undamaged after being moved or disassembled.', 'Bolted timber joints unfasten intact for reuse elsewhere.'],
    ],
    tf: [
      ['Circular architecture relies on pouring heavy permanent glues over every timber joint.', false, 'It uses dry standardized bolts rather than permanent epoxies so beams unfasten cleanly.'],
      ['A digital material passport logs structural details to help future recyclers reuse parts.', true, 'Recording alloy and load ratings lets future builders unbolt and reuse girders.'],
    ],
    mcqs: [
      ['What is meant by calling a building a "material bank"?', ['Its beams and parts remain cataloged and recoverable for future construction', 'Architects store gold inside concrete walls', 'Banks own every skyscraper', 'Demolition crews burn wood for cash'], 0, 'Recorded, bolted materials can be unfastened intact and reused decades later.'],
      ['How do circular architects avoid mixed demolition rubble?', ['Using dry bolts instead of permanent welds and glues', 'Building exclusively out of glass', 'Never repairing roofs', 'Banning tall buildings'], 0, 'Standardized dry bolts replace permanent adhesives and welds.'],
    ],
  },
  {
    id: 'mat-reading-c1-27',
    title: 'Why Restorative Commutes Matter More Than Speed Alone',
    topic: 'Everyday Life',
    durationMinutes: 17,
    summary: 'Examine research on how psychological transition time between work and home lowers family burnout.',
    lessonBody:
      'During early pandemic lockdowns, many newly remote employees cheered trading sixty-minute subway rides for a ten-second walk from desk chair to living room sofa. Months later, however, psychologists noticed a curious side effect: blurred role boundaries and rising evening exhaustion.\n\nSurprisingly, commute satisfaction studies reveal that people dislike stressful gridlock—not travel itself. An unhurried twenty-minute walk, bike ride, or quiet train chapter acts as a crucial psychological airlock, giving the mind space to shed workplace worries before greeting family at dinner. Building a deliberate "fake commute"—a short brisk evening loop around the park—restores that restorative boundary effortlessly.',
    keyExamples: ['Zero-second desk-to-sofa transitions often blur work and rest.', 'A short evening walk serves as a calming psychological airlock.'],
    vocab: [
      ['gridlock', 'noun', 'Severe traffic congestion where vehicles cannot move.', 'Stressful gridlock—not quiet transit time—causes burnout.'],
      ['restorative', 'adjective', 'Gradually bringing back calm energy and mental balance.', 'A breezy park walk creates a restorative evening boundary.'],
    ],
    tf: [
      ['Eliminating commute time completely always prevents evening work stress.', false, 'Zero-second transitions often blurred boundaries and raised evening exhaustion.'],
      ['A deliberate twenty-minute walk after logging off can mimic a helpful commute boundary.', true, 'A short "fake commute" acts as an airlock to shed work worries.'],
    ],
    mcqs: [
      ['What is a quiet commute compared to psychologically?', ['An airlock separating work stress from home presence', 'A race track', 'A noisy alarm bell', 'A financial tax'], 0, 'It acts as a psychological airlock to shed workplace worries before dinner.'],
      ['What specific element of commuting do surveys show people actually hate?', ['Unpredictable gridlock stress rather than gentle transit time', 'Sitting near windows', 'Walking past trees', 'Reading paperback books'], 0, 'People dislike stressful gridlock, while calm walks or reading rides restore energy.'],
    ],
  },
  {
    id: 'mat-reading-c1-28',
    title: 'Culinary Umami & How Fermentation Unlocks Savory Depth',
    topic: 'Everyday Life',
    durationMinutes: 18,
    summary: 'Explore the food science of glutamates in aged cheese, miso, roasted tomatoes, and mushrooms.',
    lessonBody:
      'Ask home cooks why slow-simmered sauces taste deeply satisfying while quick steamed vegetables sometimes feel thin, and they often reach blindly for extra table salt. Food chemists point instead toward "umami"—the fifth basic taste alongside sweet, sour, salty, and bitter, identified by Japanese chemist Kikunae Ikeda in 1908.\n\nUmami receptors on our tongue light up when free amino acids called glutamates meet nucleotides—molecules locked inside raw proteins until aging, slow roasting, or microbial fermentation breaks chains open. Blending browned mushrooms with tomato paste, a spoon of miso, or aged parmesan creates savory synergy, letting cooks slash added sodium while making weekday soups taste slow-crafted.',
    keyExamples: ['Fermentation and slow roasting release savory free glutamates.', 'Combining umami ingredients creates depth with far less salt.'],
    vocab: [
      ['synergy', 'noun', 'Combined interaction producing an effect stronger than separate parts.', 'Tomatoes and aged cheese achieve delicious flavor synergy.'],
      ['fermentation', 'noun', 'Slow breakdown of food molecules by beneficial microbes or yeast.', 'Miso paste gains rich savory depth through fermentation.'],
    ],
    tf: [
      ['Umami was discovered only five years ago inside modern fast-food restaurants.', false, 'Chemist Kikunae Ikeda identified umami in 1908.'],
      ['Layering umami ingredients lets cooks reduce table salt without losing flavor.', true, 'Savory synergy lets cooks slash added sodium while keeping dishes rich.'],
    ],
    mcqs: [
      ['What chemical process unlocks glutamates from raw proteins?', ['Aging, slow roasting, or microbial fermentation', 'Freezing food solid', 'Boiling plain distilled water', 'Rinsing dishes in vinegar'], 0, 'Aging, roasting, and fermentation break protein chains to free glutamates.'],
      ['Who identified umami in 1908?', ['Japanese chemist Kikunae Ikeda', 'Psychologist Daniel Gilbert', 'Physicist Richard Feynman', 'Urbanist Carlos Moreno'], 0, 'Japanese chemist Kikunae Ikeda identified umami in 1908.'],
    ],
  },
  {
    id: 'mat-reading-c1-29',
    title: 'Why Chronotypes Mean Night Owls Aren’t Simply Undisciplined',
    topic: 'Everyday Life',
    durationMinutes: 18,
    summary: 'Examine biological genetics behind morning larks and evening owls in rigid 9-to-5 schedules.',
    lessonBody:
      'Cultural proverbs endlessly flatter the "early bird," quietly shaming people who hit peak clarity at ten at night as lazy procrastinators. Sleep geneticists studying human chronotypes paint a far fairer biological picture: nearly half of our preferred sleep-wake phase is written into inherited clock genes rather than moral character.\n\nIn ancestral human bands, staggered chronotypes likely kept campfire lookouts naturally staggered across dark nights. Today, however, uniform eight-AM factory bells and first-period exams inflict chronic "social jetlag" on late-phase owls—forcing them to perform complex analysis during their biological night. Flexible core collaboration hours let both larks and owls contribute at peak sharpness.',
    keyExamples: ['Chronotypes reflect inherited circadian genetics, not moral laziness.', 'Flexible core work hours reduce exhausting social jetlag for owls.'],
    vocab: [
      ['staggered', 'adjective', 'Arranged at overlapping different times rather than all at once.', 'Staggered sleep cycles naturally kept ancient camps guarded.'],
      ['inflict', 'verb', 'To impose something unpleasant or harmful onto someone.', 'Rigid 7 AM bells inflict chronic jetlag on teenage night owls.'],
    ],
    tf: [
      ['Every adult can effortlessly train themselves into a 5 AM lark if they have strong character.', false, 'Nearly half of sleep-wake phase stems from inherited circadian genetics.'],
      ['Staggered sleep schedules likely protected early human communities at night.', true, 'Varied chronotypes kept campfire lookouts naturally staggered.'],
    ],
    mcqs: [
      ['What is meant by "social jetlag"?', ['Mismatch between a person’s biological clock and rigid early schedules', 'Flying across oceans every weekend', 'Forgetting passport deadlines', 'Drinking decaf coffee'], 0, 'Forcing late chronotypes onto early schedules creates chronic circadian mismatch.'],
      ['What workplace reform accommodates differing chronotypes cleanly?', ['Flexible schedules built around shared core collaboration hours', 'Banning night lighting', 'Requiring 5 AM meetings daily', 'Replacing desks with beds'], 0, 'Core overlap hours let both early and late chronotypes work at peak alertness.'],
    ],
  },
  {
    id: 'mat-reading-c1-30',
    title: 'The Quiet Craft of Maintenance Over Constant Reinvention',
    topic: 'Everyday Life',
    durationMinutes: 18,
    summary: 'Reflect on why oiling hinges, mending coats, and tending friendships quietly outshine novelty culture.',
    lessonBody:
      'Modern media worships dramatic disruption—the gleaming new phone release, the radical kitchen remodel, the brand-new productivity app promising instant transformation. By comparison, maintenance feels invisible and unglamorous: tightening a loose bicycle spoke, darning a wool sweater cuff, or checking in steadily on an old friend.\n\nYet historians of technology Lee Vinsel and Andrew Russell remind us that ninety percent of civilization runs not on flashy launches, but on patient repair and stewardship. Cultivating quiet care for everyday belongings and long-term relationships yields a grounded contentment that constant novelty shopping endlessly promises yet rarely delivers.',
    keyExamples: ['Culture celebrates shiny launches while overlooking patient upkeep.', 'Caring steadily for tools and friendships builds lasting contentment.'],
    vocab: [
      ['unglamorous', 'adjective', 'Practical and valuable without looking flashy or exciting.', 'Maintenance is unglamorous work that keeps bridges and homes safe.'],
      ['stewardship', 'noun', 'Responsible, long-term care for something entrusted to you.', 'Good stewardship extends the life of tools and relationships.'],
    ],
    tf: [
      ['Historians argue flashy inventions run ninety percent of daily society without upkeep.', false, 'Vinsel and Russell argue ninety percent runs on patient repair and stewardship.'],
      ['Caring for existing belongings and friendships offers deeper satisfaction than constant novelty.', true, 'Cultivating quiet care yields grounded contentment novelty rarely delivers.'],
    ],
    mcqs: [
      ['What contrast does the author draw between disruption and maintenance?', ['Disruption grabs headlines while patient maintenance sustains real life', 'Maintenance costs ten times more than demolition', 'Nobody repairs bicycles anymore', 'Apps never need updates'], 0, 'Media worships launches while unglamorous upkeep sustains civilization and happiness.'],
      ['Which everyday examples illustrate quiet stewardship?', ['Tightening bike spokes, mending wool cuffs, and checking on old friends', 'Buying new smartphones monthly', 'Demolishing historic libraries', 'Collecting unopened boxes'], 0, 'These concrete acts show care for belongings and relationships.'],
    ],
  },
];

export const C1_READINGS: SeedMaterialInput[] = expandReadingSpecs('C1', C1_SPECS);
