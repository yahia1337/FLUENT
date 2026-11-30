import { SeedMaterialInput } from '../curriculumSeed';
import { CompactReadingSpec, expandReadingSpecs } from './a1Readings';

const C2_SPECS: CompactReadingSpec[] = [
  {
    id: 'mat-reading-c2-science',
    title: 'Bioluminescence & Deep-Sea Chemical Communication',
    topic: 'Science',
    durationMinutes: 22,
    defaultAccent: 'en-GB',
    summary: 'Examine high-level scientific prose exploring how abyssal organisms evolved biochemical light for signaling, camouflage, and predation.',
    lessonBody:
      'Below two hundred meters, sunlight attenuates into perpetual twilight, yet the mesopelagic ocean is anything but dark. Nearly three-quarters of deep-water organisms synthesize their own light through an exquisitely efficient oxidation reaction between a substrate called luciferin and an enzyme, luciferase—converting chemical energy into cold photons with negligible thermal waste.\n\nFar from serving a single evolutionary purpose, bioluminescence constitutes a versatile visual lexicon. Hatchetfish emit calibrated ventral glows matching faint downwelling starlight, erasing their silhouettes from upward-gazing predators in a feat known as counter-illumination. Elsewhere, gelatinous siphonophores deploy rhythmic blue-green pulses not as beacons, but as startle decoys that buy milliseconds of escape in an unforgivingly sparse abyss.',
    keyExamples: [
      'Converting chemical energy into cold photons with negligible thermal waste.',
      'Bioluminescence constitutes a versatile visual lexicon.',
    ],
    vocab: [
      ['attenuates', 'verb', 'Gradually weakens or decreases in intensity or strength.', 'Sunlight attenuates rapidly as ocean depth increases.'],
      ['negligible', 'adjective', 'So small or insignificant as to be barely worth measuring.', 'The reaction releases photons with negligible heat waste.'],
      ['lexicon', 'noun', 'A complete vocabulary or system of meaningful signals.', 'Flashes of light form an intricate visual lexicon in the deep ocean.'],
    ],
    tf: [
      ['Bioluminescent reactions in deep-sea organisms lose most of their energy as wasted heat.', false, 'The passage describes an "exquisitely efficient" reaction producing cold photons with negligible thermal waste.'],
      ['Counter-illumination helps hatchetfish hide their dark outlines from predators swimming below them.', true, 'Ventral glows match faint downwelling light, erasing their silhouettes from upward-gazing predators.'],
    ],
    mcqs: [
      ['Why does the author refer to bioluminescence as "a versatile visual lexicon"?', ['Different marine species use light patterns for distinct functions like camouflage and defense', 'Deep-sea fish literally spell English words with photons', 'Only one single species in the ocean can glow', 'Light travels faster in water than in air'], 0, 'The passage illustrates multiple distinct signaling strategies—counter-illumination camouflage and decoy pulses.'],
      ['What triggers cold photon emission in most mesopelagic organisms?', ['An oxidation reaction between luciferin and the enzyme luciferase', 'Reflected moonlight bouncing off volcanic vents', 'Friction from rapid swimming at the surface', 'External electrical currents from deep-sea cables'], 0, 'The reaction oxidizes luciferin using the enzyme luciferase.'],
    ],
  },
  {
    id: 'mat-reading-c2-02',
    title: 'Post-Quantum Cryptography & Preparing Digital Trust Ahead of Time',
    topic: 'Technology',
    durationMinutes: 21,
    summary: 'Analyze lattice-based mathematical defenses against "harvest now, decrypt later" quantum threats.',
    lessonBody:
      'While fault-tolerant quantum computers capable of factoring vast prime numbers remain years away, security architects warn against complacency: state secrets, genomic records, and diplomatic cables encrypted today are vulnerable to "harvest now, decrypt later" interception. Adversaries quietly archive encrypted traffic in hopes future quantum hardware will retroactively unlock decades of confidential archives.\n\nStandard public-key encryption leans on the asymmetry of multiplying large primes or solving discrete logarithms—problems trivial for Peter Shor’s quantum algorithm once scalable qubits arrive. Consequently, cryptographers have standardized post-quantum algorithms rooted in multidimensional lattice geometry, whose shortest-vector puzzles appear stubbornly intractable even to quantum superposition, initiating the most sweeping cryptographic migration in internet history.',
    keyExamples: ['Adversaries archive encrypted traffic awaiting future quantum decryption.', 'Lattice-based cryptography resists known quantum factoring shortcuts.'],
    vocab: [
      ['retroactively', 'adverb', 'Applying backward in time to records created earlier.', 'Archived secrets risk being decrypted retroactively years later.'],
      ['intractable', 'adjective', 'Extremely resistant to mathematical solution or control.', 'Lattice vector problems remain intractable even for quantum gates.'],
    ],
    tf: [
      ['Organizations can safely wait until large quantum computers go on sale before upgrading encryption.', false, '"Harvest now, decrypt later" means traffic intercepted today could be unlocked retroactively later.'],
      ['Lattice geometry offers mathematical problems thought resistant to Shor’s algorithm.', true, 'Shortest-vector lattice puzzles remain stubbornly hard even for quantum superposition.'],
    ],
    mcqs: [
      ['What makes "harvest now, decrypt later" dangerous before quantum computers mature?', ['Long-lived diplomatic or medical secrets intercepted today can be unlocked in future decades', 'Quantum laptops drain battery instantly', 'Current web browsers store passwords unencrypted', 'Undersea cables melt rapidly'], 0, 'Encrypted secrets captured now retain sensitivity decades later when future hardware arrives.'],
      ['What mathematical foundation replaces prime factoring in post-quantum standards?', ['Multidimensional lattice geometry', 'Simple alphabetic substitution', 'Shorter four-digit PINs', 'Roman numeral tables'], 0, 'Standardized post-quantum algorithms rely on multidimensional lattice geometry.'],
    ],
  },
  {
    id: 'mat-reading-c2-03',
    title: 'Moravec’s Paradox: Why Robotics Masters Chess Easier Than Folding Towels',
    topic: 'Technology',
    durationMinutes: 20,
    summary: 'Explore why abstract symbolic reasoning demands far less evolutionary compute than sensorimotor grace.',
    lessonBody:
      'Early artificial intelligence pioneers confidently predicted that automating grandmaster chess or formal calculus would follow long after robotic housekeepers effortlessly cleared breakfast dishes. Yet Hans Moravec observed the inverse pattern in the 1980s: high-level analytical reasoning requires comparatively little computation, whereas a toddler’s effortless grasp of a crumpled linen napkin conceals staggering sensorimotor complexity.\n\nHundreds of millions of years of natural selection optimized vertebrate vision, tactile proprioception, and real-time balance unconsciously inside animal nervous systems—skills we dismiss as "common sense" precisely because they operate beneath conscious introspection. Consequently, modern robotics still struggles gracefully folding limp laundry or navigating cluttered kitchens even while silicon chips out-calculate human mathematicians effortlessly.',
    keyExamples: ['Abstract calculation proved easier to formalize than toddler motor grace.', 'Unconscious millions of years of evolution disguise physical manipulation’s difficulty.'],
    vocab: [
      ['proprioception', 'noun', 'Internal bodily awareness of limb position and muscle force.', 'Tactile feedback and proprioception guide delicate human grasps.'],
      ['introspection', 'noun', 'Inward examination of one’s own conscious thoughts.', 'Skills operating beneath conscious introspection often look misleadingly simple.'],
    ],
    tf: [
      ['Moravec observed that folding soft laundry requires less sensory nuance than playing chess.', false, 'He observed the reverse: abstract reasoning is computationally lighter than sensorimotor dexterity.'],
      ['Humans undervalue physical dexterity because evolution automated it unconsciously.', true, 'Skills operating beneath introspection seem deceptively effortless.'],
    ],
    mcqs: [
      ['Why did early AI predictions get robotics timelines backwards?', ['They mistook conscious analytical difficulty for computational complexity', 'Chessboards weighed too much for early arms', 'Laundry factories forbade software', 'Toddlers memorize calculus automatically'], 0, 'Abstract math feels hard consciously yet is structurally cleaner than millions of years of sensorimotor tuning.'],
      ['What poses persistent difficulty for modern robotic hands?', ['Deformable objects like limp towels and unpredictable cluttered rooms', 'Adding six-digit numbers', 'Following fixed chess rules', 'Sorting uniform steel bolts on flat belts'], 0, 'Folding limp laundry and navigating cluttered homes remain deeply challenging.'],
    ],
  },
  {
    id: 'mat-reading-c2-04',
    title: 'Conway’s Law: Why Software Mirrors Organizational Politics',
    topic: 'Technology',
    durationMinutes: 20,
    summary: 'Assess Melvin Conway’s timeless observation that system architectures reproduce team communication lines.',
    lessonBody:
      'In 1967, programmer Melvin Conway formulated an aphorism that still humbles software executives today: "Organizations which design systems are constrained to produce designs which are copies of the communication structures of these organizations." Put bluntly, if four separate committees design a compiler or mobile checkout flow in isolated silos, the resulting software inevitably exhibits four awkward seams.\n\nBecause cross-team negotiation costs social friction, engineers quietly draw technical interfaces precisely along bureaucratic borders rather than user elegance. Recognizing Conway’s Law, forward-looking architects practice the "Inverse Conway Maneuver"—reorganizing cross-functional squads around customer journeys FIRST so coherent software modularity emerges organically from natural daily dialogue.',
    keyExamples: ['Divided team silos imprint clunky seams directly onto software.', 'Realigning team boundaries first produces cleaner technical architecture.'],
    vocab: [
      ['aphorism', 'noun', 'A concise, memorable observation expressing a general truth.', 'Conway’s aphorism remains central to modern systems engineering.'],
      ['silo', 'noun', 'An isolated organizational unit that rarely communicates horizontally.', 'Departmental silos yield fragmented user experiences.'],
    ],
    tf: [
      ['Technical architecture always forms completely independently of how teams communicate.', false, 'Conway’s Law states system designs mirror organizational communication structures.'],
      ['The Inverse Conway Maneuver reshapes teams around desired product boundaries first.', true, 'Organizing cross-functional squads around user journeys encourages coherent modularity.'],
    ],
    mcqs: [
      ['Why do isolated committees tend to build disjointed software seams?', ['Engineers shape interfaces along team communication borders to minimize social friction', 'Compilers forbid four modules', 'Designers refuse to draw diagrams', 'Computers slow down after meetings'], 0, 'Cross-team negotiation friction leads interfaces to mirror org charts.'],
      ['What is the "Inverse Conway Maneuver"?', ['Structuring cross-functional teams to encourage the software modularity you want', 'Banning all team communication entirely', 'Writing an app with one giant file', 'Replacing software engineers with marketers'], 0, 'Aligning team boundaries around user journeys fosters natural modularity.'],
    ],
  },
  {
    id: 'mat-reading-c2-05',
    title: 'Model Collapse & Synthetic Data Inbreeding in Generative AI',
    topic: 'Technology',
    durationMinutes: 21,
    summary: 'Evaluate why training future AI systems on machine-generated outputs erodes rare human nuance.',
    lessonBody:
      'As synthetic text, images, and audio flood public web pages at exponential velocity, machine-learning theorists warn of an insidious feedback loop dubbed "model collapse." Like photocopying a photocopy across successive generations, models trained recursively on earlier models’ statistical outputs progressively discard the eccentric, minority details residing in the "tails" of human expression.\n\nBecause probabilistic generators gravitate toward high-probability mainstream phrasing, recursive self-training amplifies bland consensus until quirky historical idioms, rare dialects, and surprising creative leaps vanish into homogenized prose. Preserving diverse, provenance-verified human archives—alongside curated real-world empirical datasets—has therefore emerged as an urgent safeguard against intellectual inbreeding.',
    keyExamples: ['Recursive training on synthetic output erodes rare edge-case richness.', 'Provenance-verified human datasets guard against homogenized prose.'],
    vocab: [
      ['insidious', 'adjective', 'Advancing subtly and gradually while causing serious harm.', 'Model collapse unfolds as an insidious drift toward bland repetition.'],
      ['homogenized', 'adjective', 'Blended into uniform sameness with distinctive character erased.', 'Recursive outputs flatten vivid dialect into homogenized boilerplate.'],
    ],
    tf: [
      ['Training models exclusively on prior AI outputs sharpens rare dialects and creative originality.', false, 'Recursive training discards tail-end eccentricities and homogenizes expression.'],
      ['Verifying human origin and empirical datasets helps prevent gradual model degradation.', true, 'Provenance-verified human archives safeguard nuance against collapse.'],
    ],
    mcqs: [
      ['What analogy illustrates "model collapse" in the passage?', ['Photocopying a photocopy repeatedly until detail degrades', 'Planting diverse wildflowers', 'Tuning a grand piano', 'Polishing marble'], 0, 'Like repeated photocopying, recursive synthetic training blurs tail-end richness.'],
      ['Which part of human data vanishes fastest under recursive training?', ['Rare dialects, quirky idioms, and minority creative expressions in the statistical tails', 'Common pronouns', 'Alphabet letters', 'Basic punctuation'], 0, 'Probabilistic averaging discards rare tail-end nuance first.'],
    ],
  },
  {
    id: 'mat-reading-c2-06',
    title: 'Holographic Principles & Speculative Frontiers of Quantum Gravity',
    topic: 'Science',
    durationMinutes: 22,
    summary: 'Follow theoretical physics reasoning uniting black hole entropy with lower-dimensional boundary encoding.',
    lessonBody:
      'Reconciling Einstein’s smooth relativistic spacetime with the discrete probabilistic jitter of quantum mechanics remains theoretical physics’ grandest unfinished bridge. Surprisingly, clues toward unification emerged not from particle accelerators, but from paradoxes lurking around black hole event horizons.\n\nIn the 1970s, Jacob Bekenstein and Stephen Hawking calculated that a black hole’s thermodynamic entropy scales not with its three-dimensional interior volume, as ordinary gases do, but strictly with the two-dimensional surface area of its horizon. Expanding that insight, Juan Maldacena’s holographic duality conjectures that a gravitational universe inside a curved volume can be mathematically equivalent to a non-gravitational quantum field encoded entirely along its distant boundary—much as a flat glass hologram projects convincing three-dimensional depth.',
    keyExamples: ['Black hole entropy scales with horizon area rather than interior volume.', 'Holographic duality maps bulk gravity onto boundary quantum fields.'],
    vocab: [
      ['reconcile', 'verb', 'To bring two seemingly conflicting theories into consistent agreement.', 'Quantum gravity aims to reconcile general relativity with quantum fields.'],
      ['duality', 'noun', 'A deep mathematical equivalence linking two contrasting physical descriptions.', 'Gauge-gravity duality translates complex black holes into boundary equations.'],
    ],
    tf: [
      ['A black hole’s entropy scales strictly with its interior 3D volume just like warm room air.', false, 'Bekenstein and Hawking showed black hole entropy scales with 2D horizon surface area.'],
      ['Maldacena’s conjecture links a gravitational volume to a non-gravitational boundary theory.', true, 'Holographic duality equates interior gravity with a boundary quantum field.'],
    ],
    mcqs: [
      ['What physical feature first hinted at the holographic nature of gravity?', ['Black hole entropy scaling with surface area rather than volume', 'Planetary orbits around Mars', 'Ocean tide cycles', 'Sound waves in copper'], 0, 'Horizon-area entropy scaling pointed physicists toward boundary encoding.'],
      ['Why is this correspondence called "holographic"?', ['A lower-dimensional boundary encodes the full physics of a higher-dimensional volume', 'Black holes glow with laser pointers', 'Spacecraft project movie screens', 'Telescopes use glass lenses'], 0, 'Just like a 2D hologram encodes 3D depth, a boundary field encodes bulk gravity.'],
    ],
  },
  {
    id: 'mat-reading-c2-07',
    title: 'Epigenetic Plasticity: How Experience Tunes Gene Expression Without Mutating DNA',
    topic: 'Science',
    durationMinutes: 21,
    summary: 'Distinguish permanent nucleotide sequences from reversible chemical tags shaped by environment and diet.',
    lessonBody:
      'If an organism’s DNA sequence resembles the unchanging musical score printed inside an orchestra folder, epigenetics represents the penciled conductor markings—fortissimo, mute, skip this bar—that govern which passages actually sound aloud inside each cell. Every skin neuron and heart muscle fiber in your body shares identical genomic letters, yet performs wildly divergent duties thanks to stable epigenetic scaffolding.\n\nChemical methyl groups and histone acetyl tags physically wind DNA spools tighter or looser, silencing dormant genes while exposing active promoters to transcription machinery. Intriguingly, nutrition, winter cold, and chronic stress subtly remodel certain reversible tags across lifespans—demolishing naive "nature versus nurture" binaries in favor of continuous molecular dialogue between genome and environment.',
    keyExamples: ['Genetically identical cells specialize through selective epigenetic bookmarks.', 'Reversible chemical tags bridge environmental experience and genetic readout.'],
    vocab: [
      ['divergent', 'adjective', 'Branching apart toward widely different forms or functions.', 'Identical DNA produces divergent heart and brain cells via epigenetics.'],
      ['binary', 'noun / adjective', 'A rigid split dividing complex reality into just two opposing categories.', 'Modern biology rejects simplistic nature-versus-nurture binaries.'],
    ],
    tf: [
      ['Epigenetic changes work by permanently rewriting nucleotide base letters in DNA.', false, 'Epigenetics tunes gene expression via chemical tags without altering the underlying DNA sequence.'],
      ['Tightly wound DNA spools silence genes by hiding them from transcription enzymes.', true, 'Methyl and histone modifications tighten or loosen chromatin accessibility.'],
    ],
    mcqs: [
      ['What metaphor distinguishes DNA sequence from epigenetic regulation?', ['Printed orchestral sheet music versus penciled conductor markings', 'A brick wall versus wet sand', 'A dictionary versus a road map', 'An engine versus gasoline'], 0, 'DNA is the unchanging score while epigenetic tags act as performance markings.'],
      ['How do methyl and histone tags influence gene activity?', ['By winding DNA tighter or looser to hide or expose promoters', 'By deleting chromosomes daily', 'By heating cell membranes', 'By importing outside bacteria'], 0, 'They physically regulate whether transcription machinery can read specific genes.'],
    ],
  },
  {
    id: 'mat-reading-c2-08',
    title: 'Convergent Evolution & Nature’s Recurring Engineering Solutions',
    topic: 'Science',
    durationMinutes: 20,
    summary: 'Examine how unrelated lineages independently invented camera eyes, echolocation, and crab shapes.',
    lessonBody:
      'Trace the evolutionary family trees of bats and toothed whales backward and their last common ancestor lived long before sonar existed—yet both lineages sculpted remarkably parallel acoustic bio-sonar from mismatched mammalian anatomy. Similarly, camera-style eyes with focusing lenses evolved independently in vertebrates and cephalopod octopuses, while unrelated crustacean lineages repeatedly morphed into squat crab body plans ("carcinization").\n\nSuch striking convergent evolution tempers extreme portrayals of life’s history as pure historical accident. Although random mutations supply raw variation, unforgiving physical constraints—optics, hydrodynamics, and acoustic physics—funnel utterly distant organisms repeatedly toward optimal geometries, hinting that alien biospheres elsewhere might echo recognizable functional blueprints.',
    keyExamples: ['Distant lineages independently evolved camera eyes and bio-sonar.', 'Physical laws funnel random variation toward recurring functional forms.'],
    vocab: [
      ['temper', 'verb', 'To soften or balance an extreme claim with realistic qualification.', 'Convergent patterns temper claims that evolution is sheer chance alone.'],
      ['unforgiving', 'adjective', 'Imposing strict physical limits with zero room for error.', 'Unforgiving aerodynamics shapes swift wings across birds, bats, and insects.'],
    ],
    tf: [
      ['Octopuses inherited their camera eyes directly from ancient terrestrial mammals.', false, 'Vertebrates and cephalopods evolved camera eyes completely independently.'],
      ['Repeated evolution of crab-like body forms is termed carcinization.', true, 'Unrelated crustaceans repeatedly morphed into crab plans, called carcinization.'],
    ],
    mcqs: [
      ['What drives utterly unrelated species toward strikingly similar shapes and senses?', ['Shared physical constraints like optics, fluid mechanics, and acoustics', 'Interbreeding across oceans', 'Identical ancestral fossils', 'Human selective breeding'], 0, 'Physical laws funnel random mutations toward reliable optimal designs.'],
      ['What philosophical implication does the author draw from convergence?', ['Evolution mixes contingency with physical constraint, possibly across other worlds too', 'Mutation plays zero role in biology', 'Only crabs survive climate shifts', 'Eyes evolved only once'], 0, 'Physics constrains outcomes enough that distant biospheres might echo similar designs.'],
    ],
  },
  {
    id: 'mat-reading-c2-09',
    title: 'Atmospheric Rivers: Skyborn Streams That Both Feed and Flood Continents',
    topic: 'Science',
    durationMinutes: 20,
    summary: 'Analyze narrow tropical moisture corridors carrying more water than the Amazon River overhead.',
    lessonBody:
      'High above mid-latitude oceans, narrow winding filaments of warm tropical vapor—barely five hundred kilometers wide yet stretching thousands of miles—surge poleward like invisible skyborn rivers. A single potent atmospheric river transports liquid moisture equivalent to twenty-five Mississippi Rivers flowing overhead.\n\nWhen these vapor plumes collide with coastal mountain ranges such as the Sierra Nevada or the Scottish Highlands, forced upward cooling wrings out torrential rain and heavy mountain snowpack. Remarkably, benign atmospheric rivers supply up to half of California’s vital annual reservoir recharge, whereas stalled, overly warm plumes unleash catastrophic mudslides and winter flooding—illustrating a razor-thin meteorological line between drought salvation and hazard.',
    keyExamples: ['Narrow skyborne vapor filaments rival mighty surface rivers in volume.', 'Coastal mountains wring out snowpack—or floods—from arriving plumes.'],
    vocab: [
      ['filament', 'noun', 'A long, slender thread-like stream or strand.', 'Satellite vapor maps reveal narrow moisture filaments spanning oceans.'],
      ['benign', 'adjective', 'Gentle and harmless, or even quietly beneficial.', 'Benign winter storms replenish dry mountain reservoirs gently.'],
    ],
    tf: [
      ['Atmospheric rivers carry negligible moisture compared to major land rivers.', false, 'A single strong plume transports moisture equivalent to twenty-five Mississippi Rivers.'],
      ['Moderate atmospheric rivers provide vital annual snowpack and reservoir water.', true, 'Benign plumes supply up to half of California’s annual water recharge.'],
    ],
    mcqs: [
      ['What triggers heavy precipitation when an atmospheric river strikes land?', ['Coastal mountains force moist air upward to cool and condense rapidly', 'Flat deserts absorb vapor instantly', 'City streetlights heat the clouds', 'Ocean salt freezes skyward'], 0, 'Collision with mountain ranges forces upward cooling that wrings out rain and snow.'],
      ['Why are atmospheric rivers described as double-edged?', ['Moderate ones break droughts while stalled warm ones cause severe floods', 'They freeze oceans solid', 'They blow only in summer', 'They block solar panels permanently'], 0, 'They walk a thin line between essential water supply and destructive flooding.'],
    ],
  },
  {
    id: 'mat-reading-c2-10',
    title: 'Paleogenetics & Reconstructing Lost Human Migrations From Ancient Bones',
    topic: 'Science',
    durationMinutes: 21,
    summary: 'See how extracting microscopic DNA from inner-ear petrous bones rewrote prehistory.',
    lessonBody:
      'For over a century, archaeologists reconstructed prehistoric human migrations primarily from stone arrowheads, pottery rims, and burial postures—leaving perpetual ambiguity over whether cultural styles traveled via wandering merchants or wholesale population replacement. Ancient DNA (aDNA) sequencing shattered that methodological ceiling.\n\nEarlier attempts failed because warm soil microbes flooded porous bones with bacterial contamination. Once paleogeneticists targeted the dense petrous bone protecting the inner ear—and used clean-room extraction to sequence battered fragments—history turned unexpectedly intricate. Rather than neat isolated branches, ancient Eurasia resembled a braided river of Denisovan, Neanderthal, and ancestral human intermingling whose genetic echoes linger quietly inside modern immunity and high-altitude adaptation.',
    keyExamples: ['Dense inner-ear petrous bones shield ancient DNA from microbial decay.', 'Ancient genetics replaced tidy family trees with braided population mixing.'],
    vocab: [
      ['ambiguity', 'noun', 'Uncertainty allowing two or more conflicting historical interpretations.', 'Pottery styles alone left ambiguity about migration versus trade.'],
      ['braided', 'adjective', 'Intertwining and rejoining repeatedly like woven strands.', 'Human ancestry resembles a braided stream rather than isolated twigs.'],
    ],
    tf: [
      ['Pottery and stone tools always prove conclusively whether populations migrated or traded ideas.', false, 'Artifacts left ambiguity between traveling merchants and wholesale population replacement.'],
      ['Dense petrous ear bones preserve prehistoric DNA far better than porous limb bones.', true, 'Paleogeneticists target dense inner-ear bones resistant to contamination.'],
    ],
    mcqs: [
      ['What contamination hurdle slowed early ancient DNA research?', ['Soil bacteria overwhelmed degraded genetic fragments in porous bones', 'Museums banned microscopes', 'DNA dissolves in clean rooms', 'Ice cores contained no humans'], 0, 'Soil microbes flooded porous bones with contaminating bacterial DNA.'],
      ['How did paleogenetics reshape the visual metaphor of human ancestry?', ['From clean isolated branches to an intertwined braided river', 'To a single straight line', 'To disconnected dots', 'To identical clones'], 0, 'Ancient populations mixed repeatedly like a braided river, leaving adaptive genes today.'],
    ],
  },
  {
    id: 'mat-reading-c2-11',
    title: 'Epistemic Humility: Why Superforecasters Outperform Pundits',
    topic: 'Psychology',
    durationMinutes: 20,
    summary: 'Examine Philip Tetlock’s tournament findings contrasting "hedgehogs" with probabilistic "foxes."',
    lessonBody:
      'Television debate panels routinely reward bold, theatrical certainty: the commentator who thumps the desk declaring an inevitable economic crash or landslide victory sounds far more authoritative than someone muttering "roughly sixty-two percent, pending quarterly data." Yet Philip Tetlock’s multi-decade forecasting tournaments revealed an inverse correlation between public confidence and predictive accuracy.\n\nBorrowing Isaiah Berlin’s taxonomy, Tetlock distinguished rigid "hedgehogs"—thinkers viewing history through one sweeping ideological lens—from agile "foxes" who synthesize messy, contradictory clues, attach explicit probabilities, and update beliefs incrementally as fresh evidence trickles in. Remarkably, disciplined amateur "superforecasters" exercising epistemic humility routinely outpredicted intelligence analysts holding classified briefings.',
    keyExamples: ['Theatrical pundit certainty often masks weak forecasting accuracy.', 'Probabilistic "foxes" beat rigid "hedgehogs" by updating steadily.'],
    vocab: [
      ['epistemic', 'adjective', 'Relating to how we justify knowledge and measure uncertainty.', 'Epistemic humility keeps forecasters open to disconfirming evidence.'],
      ['incremental', 'adjective', 'Changing step by step in small measured adjustments.', 'Superforecasters make calm incremental probability updates.'],
    ],
    tf: [
      ['Classified intelligence briefings automatically guarantee better predictions than open public reasoning.', false, 'Disciplined amateur superforecasters routinely outpredicted analysts with classified access.'],
      ['Fox-style thinkers blend diverse clues and adjust probabilities gradually.', true, 'Agile foxes synthesize conflicting evidence and update incrementally.'],
    ],
    mcqs: [
      ['What media bias favors "hedgehogs" despite weaker accuracy?', ['Bold theatrical certainty appears more authoritative on television than nuanced odds', 'Networks ban percentages', 'Foxes refuse microphones', 'Forecasters never speak English'], 0, 'Media panels reward confident sweeping narratives over calibrated uncertainty.'],
      ['Which habit defines superforecasters in Tetlock’s tournaments?', ['Attaching explicit probabilities and updating beliefs smoothly on new data', 'Sticking stubbornly to one grand theory', 'Guessing 100% or 0% only', 'Ignoring contradictory clues'], 0, 'They synthesize diverse sources, use explicit odds, and update incrementally.'],
    ],
  },
  {
    id: 'mat-reading-c2-12',
    title: 'Moral Licensing: When One Virtuous Choice Nudges Subsequent Slippage',
    topic: 'Psychology',
    durationMinutes: 20,
    summary: 'Explore why hitting the gym or buying organic soap subtly excuses later indulgence or shortcuts.',
    lessonBody:
      'Behavioral economists once assumed ethical habits reinforced themselves in one tidy upward spiral: doing good deeds makes you feel virtuous, prompting even kinder future behavior. Subtle laboratory experiments uncovered a wry counterweight termed "moral licensing."\n\nWhen participants recalled a generous donation or selected an eco-friendly household product first, they felt a temporary surplus in their internal moral bank account—and ironically grew slightly MORE likely minutes later to cheat subtly on a puzzle or splurge on junk food. Rather than abandoning small positive habits, behavioral coaches advise framing healthy choices around ongoing identity ("I’m someone who values stewardship") instead of transactional scorecards ("I earned a pass today").',
    keyExamples: ['Feeling virtuous can unconsciously authorize subsequent corner-cutting.', 'Identity framing curbs transactional moral scorekeeping.'],
    vocab: [
      ['wry', 'adjective', 'Dryly humorous or mildly ironic about human quirks.', 'Psychologists observe moral licensing with wry fascination.'],
      ['transactional', 'adjective', 'Treated like a short-term trade balancing debits and credits.', 'Transactional mindset turns good deeds into permission slips.'],
    ],
    tf: [
      ['Doing a generous deed always makes people less likely to indulge immediately afterward.', false, 'Moral licensing makes people slightly more tempted to cut corners or splurge right after.'],
      ['Viewing habits as core personal identity weakens moral licensing.', true, 'Identity framing avoids transactional "I earned a pass" scorecards.'],
    ],
    mcqs: [
      ['How does the passage describe the mechanism behind moral licensing?', ['A temporary surplus in an internal moral bank account', 'Complete memory loss', 'Peer pressure from strangers', 'Lack of sleep'], 0, 'One virtuous act feels like credit deposited in an internal moral ledger.'],
      ['What mindset shift reduces moral licensing slippage?', ['Framing actions around steady identity rather than earned passes', 'Avoiding all generous acts', 'Keeping spreadsheets of calories', 'Shopping exclusively at night'], 0, 'Identity framing ("I care about stewardship") prevents transactional pass-seeking.'],
    ],
  },
  {
    id: 'mat-reading-c2-13',
    title: 'Terror Management & How Mortality Salience Shapes Cultural Loyalty',
    topic: 'Psychology',
    durationMinutes: 21,
    summary: 'Consider existential psychology findings on how subtle reminders of finitude stiffen group defenses.',
    lessonBody:
      'Human beings enjoy extraordinary foresight—yet that gift carries a uniquely heavy existential burden: we alone grasp clearly that our lives are fragile and finite. Building on anthropologist Ernest Becker, social psychologists developed Terror Management Theory (TMT) to investigate how people buffer subconscious anxiety about mortality.\n\nIn hundreds of subtle trials, reminding participants briefly of death—even passing a funeral parlor or answering two neutral questions about aging—reliably nudged them to cling more defensively to cherished cultural norms, judge outsiders more harshly, and pursue lasting symbolic legacies. Conversely, secure self-compassion and humor markedly soften these reflexive worldview defenses, illuminating how existential calm fosters pluralistic tolerance.',
    keyExamples: ['Subtle reminders of mortality heighten defensive tribal loyalty.', 'Self-compassion and calm security soften reactive defensiveness.'],
    vocab: [
      ['finitude', 'noun', 'The fact of having clear boundaries and a limited lifespan.', 'Awareness of human finitude shapes deep cultural rituals.'],
      ['pluralistic', 'adjective', 'Welcoming peaceful coexistence among diverse beliefs and groups.', 'Psychological security supports pluralistic openness across differences.'],
    ],
    tf: [
      ['Reminders of mortality typically make study participants warmer toward unfamiliar outgroups.', false, 'Mortality salience reliably nudges people to defend in-group norms and judge outsiders harshly.'],
      ['Humor and secure self-compassion reduce defensive worldview reactions.', true, 'Both soften reflexive defenses and support pluralistic tolerance.'],
    ],
    mcqs: [
      ['Whose anthropological work inspired Terror Management Theory?', ['Ernest Becker', 'Melvin Conway', 'Richard Feynman', 'John Sweller'], 0, 'Social psychologists built TMT upon Ernest Becker’s writings.'],
      ['What happens in experiments when mortality is subtly brought to mind?', ['Participants cling tighter to cultural norms and judge outsiders more strictly', 'Participants forget their native language', 'Participants donate all clothing immediately', 'Participants fall asleep within seconds'], 0, 'Brief mortality salience sharpens cultural defense and symbolic legacy seeking.'],
    ],
  },
  {
    id: 'mat-reading-c2-14',
    title: 'Memory Reconsolidation: Why Recalling Past Events Quietly Rewrites Them',
    topic: 'Psychology',
    durationMinutes: 21,
    summary: 'Examine neuroscience showing human memories act less like immutable video files than editable drafts.',
    lessonBody:
      'Eyewitnesses in courtrooms regularly testify with unshakable certainty—"I see that blue jacket as clearly as a photograph!"—yet modern neurobiology has dismantled the archive-video metaphor of human memory. Every time you retrieve an old episode from storage, the underlying neural trace temporarily destabilizes into a malleable, editable state before re-saving—a process termed reconsolidation.\n\nDuring that brief reopened window, present emotions, leading interview questions, and fresh hindsight quietly splice themselves into the memory before it locks back down. While unsettling for legal certainty, reconsolidation also opens remarkable clinical hope: therapists increasingly leverage gentle guided recall to soften traumatic emotional charge without erasing factual history.',
    keyExamples: ['Each act of recall briefly renders memories malleable and editable.', 'Clinical therapies harness reconsolidation to calm painful emotional echoes.'],
    vocab: [
      ['immutable', 'adjective', 'Unchanging and impossible to alter over time.', 'Human memory is reconstructive rather than an immutable video tape.'],
      ['splice', 'verb', 'To weave or join new fragments smoothly into an existing strand.', 'Leading questions can splice false details into reopened memories.'],
    ],
    tf: [
      ['Confident eyewitness memory functions identically to an uneditable digital recording.', false, 'Recalling a memory destabilizes it into an editable state where fresh details can splice in.'],
      ['Reconsolidation windows allow clinicians to gently reduce traumatic emotional intensity.', true, 'Therapists use guided recall during reconsolidation to soften painful charge.'],
    ],
    mcqs: [
      ['When is an old memory most open to subtle alteration?', ['Immediately upon being retrieved and recalled before re-saving', 'Only while completely forgotten for fifty years', 'Before birth', 'Only inside digital cameras'], 0, 'Retrieving a memory destabilizes it temporarily during reconsolidation.'],
      ['What dual implication does reconsolidation hold?', ['Cautious skepticism for eyewitness certainty alongside therapeutic trauma relief', 'Complete elimination of court trials', 'Automatic photographic recall', 'Total erasure of childhood facts'], 0, 'It warns against blind eyewitness trust while aiding gentle clinical therapy.'],
    ],
  },
  {
    id: 'mat-reading-c2-15',
    title: 'Constructed Emotion Theory: Challenging Universal Facial Blueprints',
    topic: 'Psychology',
    durationMinutes: 20,
    summary: 'Evaluate Lisa Feldman Barrett’s argument that brains predict emotions from context and language.',
    lessonBody:
      'Classical psychology long assumed emotions like anger, sadness, or fear lived inside dedicated brain circuits like pre-wired alarm buttons, producing uniform facial scowls across every culture on Earth. Neuroscientist Lisa Feldman Barrett’s Theory of Constructed Emotion upends that neat essentialist view.\n\nAnalyzing thousands of brain scans and cross-cultural field studies, Barrett contends that a furrowed brow or racing pulse carries zero fixed single meaning in isolation: the same pounding heartbeat means exhilarating anticipation onstage or creeping dread in a dark alley. Drawing upon past life experience and learned vocabulary, your brain actively constructs emotional categories on the fly—suggesting richer emotional language ("granular" nuance) measurably sharpens self-regulation.',
    keyExamples: ['Physical sensations take emotional meaning from context and prediction.', 'Richer emotional vocabulary improves nuanced self-regulation.'],
    vocab: [
      ['essentialist', 'adjective', 'Assuming fixed, universal inner essences define every category.', 'Cross-cultural data challenges strict essentialist views of emotion circuits.'],
      ['granular', 'adjective', 'Finely detailed with clear distinctions between closely related states.', 'Granular emotional terms distinguish mild frustration from deep grief.'],
    ],
    tf: [
      ['Barrett argues a racing heart always corresponds exclusively to one single fixed emotion.', false, 'The same pounding heartbeat can mean anticipation onstage or dread in an alley depending on context.'],
      ['Developing finer vocabulary for feelings helps people regulate stress more flexibly.', true, 'Granular emotional language measurably sharpens emotional self-regulation.'],
    ],
    mcqs: [
      ['How does the Theory of Constructed Emotion explain feelings?', ['Brains actively predict and categorize bodily sensations using context and words', 'Dedicated single neurons fire identical faces worldwide', 'Facial muscles work completely independently of the brain', 'Language has zero impact on emotion'], 0, 'Brains actively construct emotions by interpreting sensations via past context and language.'],
      ['What practical skill boosts emotional regulation in Barrett’s framework?', ['Building granular vocabulary that distinguishes subtle shades of feeling', 'Memorizing scowl diagrams', 'Suppressing heartbeats consciously', 'Avoiding all nouns'], 0, 'Richer granular emotion terms improve nuanced regulation.'],
    ],
  },
  {
    id: 'mat-reading-c2-16',
    title: 'Oracy in Classrooms: Elevating Spoken Reasoning Beside Literacy',
    topic: 'Education',
    durationMinutes: 20,
    summary: 'Examine Cambridge initiatives placing structured exploratory talk on equal footing with reading and arithmetic.',
    lessonBody:
      'While curricula rightly celebrate literacy and numeracy as foundational pillars, spoken fluency—oracy—has historically been treated as an incidental byproduct, or worse, suppressed behind injunctions to "work quietly." Educational researchers led by Neil Mercer at Cambridge argue this neglect widens civic inequity: children raised around rich table debate arrive at school fluent in exploratory reasoning, whereas quieter peers rarely receive explicit coaching in how to weigh evidence aloud.\n\nCrucially, teaching oracy means far more than polished podium speeches. Classroom "talk rules"—inviting classmates to build upon an earlier claim, challenge reasoning respectfully without attacking speakers, and ask clarifying probes—raise not only spoken confidence, but measurable math and science scores alike.',
    keyExamples: ['Oracy extends well beyond rehearsed public speaking to exploratory thinking.', 'Structured classroom talk norms lift math and science comprehension too.'],
    vocab: [
      ['incidental', 'adjective', 'Happening casually as a minor side effect rather than planned instruction.', 'Spoken reasoning deserves explicit coaching rather than incidental luck.'],
      ['injunction', 'noun', 'An authoritative command or persistent instruction.', 'Endless injunctions to stay silent miss chances for peer reasoning.'],
    ],
    tf: [
      ['Teaching classroom oracy consists solely of memorizing dramatic stage speeches.', false, 'It centers on exploratory talk—building on ideas, questioning evidence, and probing claims.'],
      ['Structured peer dialogue improves measurable performance in math and science as well.', true, 'Classroom talk rules boost math and science scores alongside spoken confidence.'],
    ],
    mcqs: [
      ['How does neglecting spoken coaching widen social inequity?', ['Students lacking home debate practice miss explicit instruction in exploratory reasoning', 'Loud classrooms break desks', 'Books disappear from libraries', 'Writing becomes unnecessary'], 0, 'Without explicit school coaching, only students with debate-rich homes master academic talk.'],
      ['What defines productive classroom "talk rules"?', ['Building on peers’ claims, respectful disagreement, and clarifying probes', 'Speaking as quickly as possible', 'Interrupting to win points', 'Reciting dictionary entries'], 0, 'Talk rules guide learners to elaborate, respectfully challenge reasons, and probe ideas.'],
    ],
  },
  {
    id: 'mat-reading-c2-17',
    title: 'Bloom’s Two-Sigma Problem & Ethical Guardrails for Adaptive Tutors',
    topic: 'Education',
    durationMinutes: 21,
    summary: 'Revisit Benjamin Bloom’s classic 1984 mastery benchmark in light of modern adaptive learning software.',
    lessonBody:
      'In 1984, educational psychologist Benjamin Bloom documented a benchmark that still challenges school reformers: students receiving personalized one-on-one mastery tutoring performed two standard deviations better—outscoring ninety-eight percent of peers taught inside conventional thirty-student lecture rooms. Yet hiring one dedicated human tutor per pupil remained fiscally impossible at public scale.\n\nModern adaptive software promises to narrow Bloom’s "two-sigma gap" by diagnosing exact misconceptions live and adjusting hint scaffolding moment by moment. Still, thoughtful educators caution against mistaking algorithmic pacing for authentic mentorship. Effective systems liberate classroom teachers from repetitive worksheet grading so human mentors can invest saved hours in empathy, Socratic coaching, and social belonging.',
    keyExamples: ['One-on-one mastery tutoring historically lifted learners two standard deviations.', 'Adaptive tools should free human teachers for deeper mentorship, not replace them.'],
    vocab: [
      ['fiscally', 'adverb', 'Relating to public budgets and financial feasibility.', 'Universal human one-on-one tutoring proved fiscally out of reach.'],
      ['scaffolding', 'noun', 'Temporary tailored hints supporting learners until they work independently.', 'Adaptive software calibrates hint scaffolding to each error pattern.'],
    ],
    tf: [
      ['Benjamin Bloom argued conventional thirty-student lectures outperformed individual mastery tutoring.', false, 'He found one-on-one mastery tutoring outperformed conventional lectures by two standard deviations.'],
      ['The ideal role of adaptive tools is freeing teachers for empathy and Socratic coaching.', true, 'Software relieves routine grading so human mentors focus on coaching and belonging.'],
    ],
    mcqs: [
      ['What is "Bloom’s Two-Sigma Problem"?', ['Matching one-on-one tutoring’s huge gains affordably inside group classrooms', 'Memorizing Greek math symbols', 'Grading essays in under two seconds', 'Doubling class sizes to sixty'], 0, 'The challenge is delivering personalized mastery gains without one-on-one tutor budgets.'],
      ['What human need cannot be outsourced to adaptive pacing algorithms?', ['Empathy, Socratic dialogue, and genuine social belonging', 'Checking multiple-choice keys', 'Sorting alphabetical rosters', 'Timing quizzes'], 0, 'Empathy, mentorship, and belonging remain uniquely human strengths.'],
    ],
  },
  {
    id: 'mat-reading-c2-18',
    title: 'Beyond Rote Grammar: Usage-Based Construction in Second Languages',
    topic: 'Education',
    durationMinutes: 20,
    summary: 'Examine usage-based linguistics on how multi-word chunks and social frequency shape fluency.',
    lessonBody:
      'Traditional grammar syllabi slice English cleanly like an anatomy textbook—isolating conditional verbs in week four, passive participles in week eight, and prepositions on scattered worksheets. Usage-based linguistics, pioneered by researchers like Nick Ellis and Adele Goldberg, questions whether human minds actually store living language inside neat abstract grammar drawers.\n\nInstead, evidence suggests speakers internalize thousands of overlapping "constructions"—semi-fixed frames spanning single words, idioms, and conversational templates ("the more X, the more Y"; "I wouldn’t go that far") whose probabilities update subtly with every real conversation heard. Treating grammar and vocabulary as one continuous spectrum encourages learning authentic multi-word phrases inside living discourse rather than sterile isolated drills.',
    keyExamples: ['Living fluency relies heavily on overlapping multi-word construction frames.', 'Grammar and vocabulary operate along a unified usage continuum.'],
    vocab: [
      ['sterile', 'adjective', 'Lifeless, artificial, and disconnected from authentic reality.', 'Sterile isolated drills rarely transfer into spontaneous conversation.'],
      ['continuum', 'noun', 'A smooth unbroken range connecting two related extremes.', 'Usage theory places words and grammar on a single continuum.'],
    ],
    tf: [
      ['Usage-based linguistics insists vocabulary and grammar live in totally separate compartments.', false, 'It treats grammar and vocabulary as one continuous spectrum of constructions.'],
      ['Frequent exposure to real conversation subtly tunes phrase probabilities in memory.', true, 'Probabilities of frames update steadily with every real conversation heard.'],
    ],
    mcqs: [
      ['What is a "construction" in usage-based linguistics?', ['Any learned form-meaning pairing from single words to multi-word templates', 'A brick bridge blueprint', 'A spelling mistake', 'A silent vowel'], 0, 'Speakers store overlapping single words, idioms, and flexible syntactic frames.'],
      ['What pedagogical shift follows from this theory?', ['Practicing authentic multi-word phrases inside meaningful discourse', 'Banning conversation until year five', 'Memorizing irregular verbs alphabetically only', 'Eliminating listening audio'], 0, 'It favors rich exposure and practicing multi-word frames in real context.'],
    ],
  },
  {
    id: 'mat-reading-c2-19',
    title: 'Academic Gatekeeping vs. Plain-English Clarity in Scholarship',
    topic: 'Education',
    durationMinutes: 20,
    summary: 'Critique inflated academic prose and defend precision without impenetrable jargon.',
    lessonBody:
      'Leaf through certain humanities or social-science journals and you may encounter sentences stretched past seventy words, encrusted with Latinate nominalizations and passive evasions—"ontological recalibrations of spatialized praxis." Defenders occasionally plead that complex ideas require daunting prose; critics reply that obscurantism far more often disguises thin argument behind velvet academic curtains.\n\nWriting scholar Helen Sword’s studies of "stylish academic writing" prove clarity and intellectual rigor are allies, not rivals. The finest thinkers—from Darwin to Hannah Arendt—preserve exact technical terms where genuine precision demands them, while anchoring abstractions with crisp active verbs, concrete illustrations, and rhythmic cadence that invite curious readers across disciplines inside.',
    keyExamples: ['Dense nominalizations often mask weak claims rather than deep insight.', 'Rigorous scholarship thrives on active verbs and disciplined clarity.'],
    vocab: [
      ['obscurantism', 'noun', 'Deliberately making writing vague or hard to understand to impress readers.', 'Stylish writers reject obscurantism in favor of lucid precision.'],
      ['nominalization', 'noun', 'Turning a vivid action verb into a heavy abstract noun (e.g., "utilize" -> "utilization").', 'Cutting bloated nominalizations restores punchy prose.'],
    ],
    tf: [
      ['Helen Sword’s research claims true scholars must never use any technical terms at all.', false, 'Great thinkers keep exact technical terms where needed while pairing them with active verbs and clarity.'],
      ['Thick academic jargon sometimes conceals shallow reasoning rather than profound thought.', true, 'Critics note obscurantism frequently disguises thin arguments.'],
    ],
    mcqs: [
      ['What stylistic habit weighs down much academic prose?', ['Stringing heavy nominalizations and passive evasions together', 'Using short active verbs', 'Including vivid real examples', 'Writing clear topic sentences'], 0, 'Seventy-word chains of nominalizations and passive evasions obscure meaning.'],
      ['How do exemplary thinkers balance precision and readability?', ['Retaining necessary exact terms while grounding ideas in active verbs and concrete examples', 'Replacing paragraphs with bullet emojis', 'Eliminating all nuance', 'Translating everything into slang'], 0, 'They keep essential technical terms while anchoring prose with concrete examples and active verbs.'],
    ],
  },
  {
    id: 'mat-reading-c2-20',
    title: 'Tragedy of the Commons Revisited: Elinor Ostrom’s Polycentric Governance',
    topic: 'Society',
    durationMinutes: 21,
    summary: 'Examine Nobel laureate Elinor Ostrom’s field proof that local communities sustainably manage shared pastures and fisheries.',
    lessonBody:
      'In 1968, Garrett Hardin’s influential essay "The Tragedy of the Commons" painted a bleak inevitability: left unpoliced, self-interested herders will relentlessly overgraze shared pastures until ruin engulfs everyone—leaving society only two cold remedies, privatization or distant state coercion. Decades of painstaking fieldwork by Nobel laureate Elinor Ostrom overturned that fatalistic binary.\n\nStudying Alpine meadows, Japanese mountain forests, and Spanish irrigation canals functioning smoothly for centuries, Ostrom demonstrated that local users routinely craft durable self-governance rules without privatization or central bureaucrats. Successful commons pair clear user boundaries, proportional cost-sharing, accessible conflict resolution, and graduated sanctions—revealing how nested "polycentric" trust solves collective dilemmas.',
    keyExamples: ['Hardin assumed shared pastures inevitably collapse without state or private control.', 'Ostrom documented centuries-old community rules sustaining shared resources.'],
    vocab: [
      ['fatalistic', 'adjective', 'Resignedly believing negative outcomes are completely unavoidable.', 'Ostrom challenged Hardin’s fatalistic view of shared resources.'],
      ['sanction', 'noun', 'A measured penalty applied when agreed community rules are broken.', 'Graduated sanctions deter rule-breaking gently before escalating.'],
    ],
    tf: [
      ['Elinor Ostrom found that every community-managed forest collapsed within ten years.', false, 'She documented Alpine, Japanese, and Spanish commons thriving for centuries.'],
      ['Clear boundaries and graduated local penalties help sustain shared resources.', true, 'Successful commons combine clear boundaries, fair rules, and graduated sanctions.'],
    ],
    mcqs: [
      ['What two rigid solutions did Hardin believe were the only exits from overgrazing?', ['Full privatization or distant state coercion', 'Community festivals or silence', 'Planting cacti or closing roads', 'Lottery tickets'], 0, 'Hardin saw only privatization or top-down state control.'],
      ['What did Ostrom’s polycentric fieldwork reveal?', ['Local resource users often design durable rules and resolve disputes sustainably', 'Only distant kings protect irrigation canals', 'Herding communities never talk to neighbors', 'Forests regrow without rain'], 0, 'Communities sustained shared resources for centuries through clear rules and trust.'],
    ],
  },
  {
    id: 'mat-reading-c2-21',
    title: 'Invisible Infrastructure: Why Care Labor Underpins Modern Economies',
    topic: 'Society',
    durationMinutes: 20,
    summary: 'Analyze feminist economic critiques of GDP blind spots regarding unpaid childcare, eldercare, and household resilience.',
    lessonBody:
      'Conventional Gross Domestic Product (GDP) tallies market transactions faithfully—counting bridge repairs, software subscriptions, and restaurant meals—while rendering vast realms of indispensable human maintenance economically invisible. As feminist economists frequently point out with dry irony, if a parent stays home soothing an ill toddler or tending an aging grandparent, GDP registers zero; hire an agency next door for the identical hour, and measured national output climbs.\n\nAlthough unpaid domestic care constitutes the quiet bedrock enabling every paid shift in hospitals, factories, and laboratories, ignoring its scale distorts public policy. Incorporating satellite "time-use" accounts reveals how paid and unpaid care ecosystems interlock, guiding smarter investments in parental leave, community clinics, and dignified eldercare.',
    keyExamples: ['Standard GDP metrics omit vast indispensable unpaid care work.', 'Time-use surveys make care infrastructure visible to policymakers.'],
    vocab: [
      ['indispensable', 'adjective', 'Absolutely essential and impossible to function without.', 'Childcare and eldercare form indispensable economic bedrock.'],
      ['distort', 'verb', 'To twist measurement or perception away from balanced reality.', 'Ignoring unpaid care distorts how budgets evaluate social value.'],
    ],
    tf: [
      ['Standard GDP calculations directly measure the economic value of unpaid family eldercare.', false, 'Unpaid family care registers zero in conventional GDP transactions.'],
      ['Time-use surveys help policymakers account for unpaid care alongside paid markets.', true, 'Satellite time-use accounts illuminate how paid and unpaid care interlock.'],
    ],
    mcqs: [
      ['What ironic quirk of GDP measurement does the passage highlight?', ['Identical care counts toward GDP only when purchased via a market transaction', 'Restaurant meals are excluded from GDP', 'Bridges cost zero dollars in budgets', 'Hospitals do not employ nurses'], 0, 'Family care registers zero while paid agency care for the same hour raises GDP.'],
      ['Why do economists advocate tracking "time-use" alongside GDP?', ['To design smarter parental leave, clinics, and eldercare policy', 'To abolish clocks', 'To stop counting bridge repairs', 'To charge taxes on bedtime stories'], 0, 'Seeing how paid and unpaid care interlock guides balanced public investment.'],
    ],
  },
  {
    id: 'mat-reading-c2-22',
    title: 'Algorithmic Accountability & Redlining Risks in Automated Credit Scoring',
    topic: 'Society',
    durationMinutes: 21,
    summary: 'Evaluate how historical data bias sneaks into machine-learning loan and hiring models.',
    lessonBody:
      'Proponents of automated underwriting rightly note that human loan officers carry conscious and unconscious prejudices—making purely statistical scoring models sound refreshingly objective on paper. Yet computer scientists and civil-rights auditors caution that deleting explicit race or gender columns from training tables barely scratches the surface of algorithmic fairness.\n\nRich behavioral datasets bristle with subtle proxies: zip codes, commute distances, browser fonts, and university names quietly reconstruct sensitive demographics behind opaque mathematical weights. When algorithms train uncritically on decades of skewed historical approvals, machines faithfully automate yesterday’s exclusion under a shiny veneer of neutral math—necessitating independent bias audits, counterfactual testing, and enforceable rights to meaningful explanation.',
    keyExamples: ['Removing explicit demographic columns fails when proxy variables remain.', 'Independent audits and counterfactual tests guard against automated discrimination.'],
    vocab: [
      ['proxy', 'noun', 'An indirect variable that stands in closely for a hidden trait.', 'Zip codes frequently act as statistical proxies for income or race.'],
      ['veneer', 'noun', 'An attractive surface layer disguising less polished reality beneath.', 'Neutral-looking equations can mask biased history behind a mathematical veneer.'],
    ],
    tf: [
      ['Deleting race and gender columns guarantees a machine-learning model is completely bias-free.', false, 'Proxy variables like zip codes or schools silently reconstruct demographic patterns.'],
      ['Biased historical lending records can teach models to repeat past exclusions.', true, 'Training uncritically on skewed historical approvals automates old bias.'],
    ],
    mcqs: [
      ['Why can an automated model discriminate even without seeing race or gender fields?', ['Correlated proxy features like zip codes and school names mirror historical gaps', 'Computers dislike numbers', 'Human officers override every math model', 'Banks ignore zip codes'], 0, 'Rich datasets contain proxies that silently encode demographic patterns.'],
      ['Which safeguards does the author propose for high-stakes scoring?', ['Independent bias audits, counterfactual testing, and clear explanations', 'Using even more secret variables', 'Returning purely to unmonitored gut instincts', 'Hiding training rules permanently'], 0, 'Audits, counterfactual checks, and rights to explanation keep models accountable.'],
    ],
  },
  {
    id: 'mat-reading-c2-23',
    title: 'Urban Commons & Vienna’s Century-Old Social Housing Model',
    topic: 'Society',
    durationMinutes: 20,
    summary: 'Examine why broad middle-income eligibility kept Austria’s public housing desirable and well-maintained.',
    lessonBody:
      'Across many Western cities, public housing carries deep social stigma—relegated hastily to isolated concrete fringes and starved of maintenance funds because only the poorest residents qualify, eroding political support for upkeep. Vienna pursued a radically different path since the 1920s that still leaves visitors astonished.\n\nRoughly sixty percent of Vienna’s residents live in city-owned Gemeindebauten or limited-profit cooperative flats featuring sunny interior courtyards, childcare rooms, and architectural competitions—open comfortably to both working clerks and middle-class professionals. Because broad mixed-income eligibility anchors wide voter investment, maintenance budgets remain robust, rents stay remarkably predictable, and neighborhoods avoid sharp class segregation.',
    keyExamples: ['Broad eligibility prevented social stigma and political neglect.', 'Mixed-income cooperatives keep maintenance standards high across Vienna.'],
    vocab: [
      ['stigma', 'noun', 'Unfair social shame or negative label attached to a group or place.', 'Broad access spared Vienna’s public flats from social stigma.'],
      ['segregation', 'noun', 'Dividing neighborhoods sharply by income, class, or background.', 'Mixed-income blocks prevent stark geographic class segregation.'],
    ],
    tf: [
      ['Vienna restricts public apartments strictly to households below extreme poverty lines.', false, 'Wide middle-income eligibility houses roughly sixty percent of Vienna’s residents.'],
      ['Broad resident participation helps protect maintenance funding politically.', true, 'Wide voter investment keeps maintenance budgets steady and quality high.'],
    ],
    mcqs: [
      ['Why did narrowly targeted public housing struggle in many other cities?', ['Isolating only lowest-income residents eroded broad political funding support', 'Concrete buildings dissolve in rain', 'Cities forgot how to build courtyards', 'Nobody wanted elevators'], 0, 'When only the poorest qualify, political support and maintenance funds often dry up.'],
      ['What share of Vienna’s population lives in municipal or limited-profit housing?', ['Roughly sixty percent', 'Under five percent', 'Ninety-nine percent', 'Twelve percent'], 0, 'Approximately sixty percent of residents live in Gemeindebauten or co-op housing.'],
    ],
  },
  {
    id: 'mat-reading-c2-24',
    title: 'Tipping Elements & Non-Linear Thresholds in Earth’s Climate System',
    topic: 'Environment',
    durationMinutes: 21,
    summary: 'Contrast gradual linear warming curves with abrupt self-reinforcing feedbacks in permafrost and ice.',
    lessonBody:
      'Human intuition comfortably projects future change along smooth straight lines: two degrees of warming sounds neatly twice as consequential as one degree. Complex planetary systems rarely obey such polite linearity. Paleoclimate records demonstrate that Earth harbors sensitive "tipping elements"—such as Arctic permafrost, boreal forests, and Atlantic ocean circulation—capable of crossing self-reinforcing thresholds.\n\nOnce Arctic sea ice retreats past critical bounds, dark exposed ocean water absorbs far more solar radiation than bright reflective ice, accelerating local heating automatically; similarly, thawing permafrost wakes dormant microbes that exhale trapped methane and carbon dioxide. Preventing irreversible cascades demands focusing intensely on near-term emission curbs well below sensitive tipping thresholds.',
    keyExamples: ['Planetary feedbacks can accelerate abruptly once thresholds pass.', 'Dark exposed Arctic water absorbs heat far faster than bright ice.'],
    vocab: [
      ['linearity', 'noun', 'Progressing in steady, proportional straight-line steps.', 'Earth’s climate system defies comfortable human assumptions of linearity.'],
      ['cascade', 'noun', 'A chain reaction in which one shift triggers successive follow-on shifts.', 'Early emission cuts aim to avert irreversible tipping cascades.'],
    ],
    tf: [
      ['Arctic sea-ice retreat slows warming down because dark ocean reflects more sunlight than white ice.', false, 'Dark ocean absorbs far more solar energy than bright reflective ice, accelerating heating.'],
      ['Thawing permafrost can release additional greenhouse gases via microbial activity.', true, 'Warming wakes dormant microbes that release trapped methane and carbon dioxide.'],
    ],
    mcqs: [
      ['Why does linear climate intuition mislead planners?', ['Self-reinforcing feedbacks can accelerate changes abruptly past thresholds', 'Thermometers break above thirty degrees', 'Permafrost only exists in deserts', 'Oceans never circulate globally'], 0, 'Crossing tipping elements activates amplifying feedbacks rather than neat straight lines.'],
      ['What happens to dormant permafrost microbes as frozen ground thaws?', ['They decompose organic matter and release methane and carbon dioxide', 'They freeze ice faster', 'They turn soil into sand', 'They absorb ocean salt'], 0, 'Waking microbes emit trapped carbon dioxide and methane, amplifying warming.'],
    ],
  },
  {
    id: 'mat-reading-c2-25',
    title: 'Beyond Carbon Tunnel Vision: Protecting Whole Biosphere Integrity',
    topic: 'Environment',
    durationMinutes: 20,
    summary: 'Critique single-species monoculture tree offsets that harm native grasslands and biodiversity.',
    lessonBody:
      'Urgent climate pledges have sparked a global rush toward corporate carbon offsets, frequently culminating in sweeping promises to plant a billion trees overnight. While restoring native mixed woodlands is invaluable, ecologists warn against "carbon tunnel vision"—evaluating rich ecosystems exclusively as crude carbon-tonnage warehouses.\n\nBulldozing ancient biodiverse savanna grasslands to plant uniform rows of fast-growing non-native eucalyptus trees may look tidy on a spreadsheet while devastating native wildflowers, depleting deep groundwater tables, and turning landscapes into flammable tinderboxes. Genuine ecological restoration respects biome authenticity: safeguarding peatlands, native prairies, and diverse old-growth canopies rather than treating nature as interchangeable monoculture timber.',
    keyExamples: ['Evaluating nature solely by carbon tonnage risks damaging intact biomes.', 'Monoculture tree plantations on native prairies harm water and wildlife.'],
    vocab: [
      ['monoculture', 'noun', 'Growing a single uniform crop or tree species over wide land.', 'Eucalyptus monocultures offer scant habitat for native birds.'],
      ['tinderbox', 'noun', 'Dry, uniform vegetation primed to burn rapidly in wildfires.', 'Dense non-native tree rows can become extreme wildfire tinderboxes.'],
    ],
    tf: [
      ['Planting non-native fast-growing eucalyptus over ancient grasslands always boosts biodiversity.', false, 'It devastates native wildflowers, drains groundwater, and raises fire danger.'],
      ['Protecting native peatlands and prairies matters alongside mixed forest restoration.', true, 'True restoration respects biome authenticity across peatlands, prairies, and forests.'],
    ],
    mcqs: [
      ['What does "carbon tunnel vision" refer to?', ['Reducing complex living ecosystems to single-number carbon offset metrics', 'Digging subway tunnels cleanly', 'Measuring coal dust in mines', 'Installing black roofs'], 0, 'It treats nuanced ecosystems strictly as carbon-tonnage spreadsheets.'],
      ['Why can planting uniform exotic trees on savannas backfire?', ['It destroys native prairie biodiversity, drains water, and increases fire risk', 'Grasslands never absorb carbon', 'Eucalyptus roots purify rivers instantly', 'Savannas need shade to prevent snow'], 0, 'Monocultures displace wildlife, deplete groundwater, and fuel severe fires.'],
    ],
  },
  {
    id: 'mat-reading-c2-26',
    title: 'Ocean Alkalinity & Shellfish Vulnerability Under Acidification',
    topic: 'Environment',
    durationMinutes: 21,
    summary: 'Trace marine carbonate chemistry linking atmospheric CO2 absorption to fragile larval shells.',
    lessonBody:
      'Roughly a quarter of human-emitted carbon dioxide dissolves steadily into surface seas—sparing the atmosphere even faster warming, yet quietly altering fundamental seawater chemistry. When dissolved CO2 reacts with water molecules, it forms weak carbonic acid, shedding hydrogen ions that bind up free carbonate ions across upper marine layers.\n\nAlthough "ocean acidification" sounds dramatic, oceans remain mildly alkaline overall; the perilous pinch falls squarely on carbonate availability. Microscopic pteropods ("sea butterflies"), baby oysters, and reef-building corals expend vastly higher metabolic energy scraping scarce carbonate ions to construct calcium carbonate shells—threatening foundational marine food webs from cold polar currents to tropical lagoons.',
    keyExamples: ['Dissolved CO2 lowers available carbonate ions needed for shell building.', 'Tiny sea butterflies and larval oysters expend extra energy to calcify.'],
    vocab: [
      ['alkaline', 'adjective', 'Having a pH above seven; chemically basic rather than acidic.', 'Seawater stays mildly alkaline even as its pH shifts downward.'],
      ['perilous', 'adjective', 'Exposed to serious underlying risk or danger.', 'Scarcer carbonate creates a perilous squeeze for larval shellfish.'],
    ],
    tf: [
      ['Ocean acidification means seawater has literally turned as sour as battery acid.', false, 'The passage clarifies oceans remain mildly alkaline overall while losing free carbonate ions.'],
      ['Baby oysters and corals must spend more energy building shells when carbonate drops.', true, 'Reduced carbonate availability forces organisms to expend extra metabolic energy calcifying.'],
    ],
    mcqs: [
      ['About what share of human CO2 emissions dissolves into the oceans?', ['Roughly one quarter', 'Ninety-five percent', 'Less than one percent', 'Zero percent'], 0, 'Roughly a quarter of emitted CO2 dissolves into surface seas.'],
      ['What exact chemical bottleneck hurts sea butterflies and corals?', ['Hydrogen ions bind up scarce carbonate ions needed for shells', 'Salt evaporates into space', 'Oxygen doubles overnight', 'Water freezes at twenty degrees'], 0, 'Carbonic acid sheds hydrogen ions that reduce free carbonate ions.'],
    ],
  },
  {
    id: 'mat-reading-c2-27',
    title: 'Right to Disconnect & Legal Boundaries Around Always-On Work',
    topic: 'Everyday Life',
    durationMinutes: 19,
    summary: 'Examine European labor laws protecting off-hours mental recovery against subtle chat expectations.',
    lessonBody:
      'Smartphones erased physical factory whistles long ago—yet in many white-collar teams, they quietly installed an invisible leash vibrating on bedside tables at ten PM. Even when managers never overtly command immediate night replies, subtle cultural signals—seeing colleagues fire off midnight emails—cultivate anxious "telepressure" that erodes genuine weekend restoration.\n\nLed by France in 2017 and echoed across Ireland, Belgium, and Australia, "right to disconnect" statutes formalize an employee’s legal protection against penalties for ignoring routine after-hours messages. Far from stifling urgent emergency coordination, clear off-hour norms actually sharpen daytime priority-setting, reminding organizations that constant availability often masks poor daytime planning.',
    keyExamples: ['Silent midnight messages breed anxious "telepressure" even without orders.', 'Formal disconnect laws protect off-hours recovery and clarify daytime focus.'],
    vocab: [
      ['overtly', 'adverb', 'Openly and directly stated without disguise.', 'Workers feel pressure even when bosses never overtly demand replies.'],
      ['stifle', 'verb', 'To restrain or suppress healthy activity or progress.', 'Disconnect rules improve focus without stifling true emergencies.'],
    ],
    tf: [
      ['Right-to-disconnect laws make it illegal for hospitals or emergency crews to communicate at night.', false, 'They shield workers from penalties for ignoring routine non-urgent messages, not emergencies.'],
      ['Seeing coworkers send late-night emails creates subtle "telepressure" to stay alert.', true, 'Subtle cultural cues breed anxious telepressure that harms recovery.'],
    ],
    mcqs: [
      ['Which country pioneered early statutory "right to disconnect" protections in 2017?', ['France', 'Brazil', 'Japan', 'Norway'], 0, 'France led with legislation in 2017, followed by Ireland, Belgium, and Australia.'],
      ['How do clear disconnect rules improve daytime workplace culture?', ['They encourage better daytime planning instead of relying on late-night catch-up', 'They ban email servers permanently', 'They shorten lunch to ten minutes', 'They remove all meetings'], 0, 'Clear off-hours boundaries reveal and fix weak daytime prioritization.'],
    ],
  },
  {
    id: 'mat-reading-c2-28',
    title: 'Slow Travel & The Ethics of Attention in Modern Tourism',
    topic: 'Everyday Life',
    durationMinutes: 20,
    summary: 'Reflect on trading whirlwind checklist sightseeing for unhurried regional immersion.',
    lessonBody:
      'Industrialized bucket-list tourism treats cities like scenic conveyor belts: check off four cathedrals before noon, snap identical sunset angles over crowded balconies, and board an evening flight barely remembering the name of the street bakery downstairs. Philosopher Alain de Botton and modern "slow travel" advocates question what frantic itinerary-chasing genuinely nourishes.\n\nSpending an entire unhurried week in a single mid-sized town—shopping at the same morning cheese stall, learning three polite phrases with a tram driver, and letting rainy afternoons unfold inside neighborhood cafés—exchanges trophy photographs for genuine curiosity. Staying longer lowers per-day transport emissions while directing visitor spending smoothly into everyday community life beyond postcard hotspots.',
    keyExamples: ['Whirlwind checklists turn diverse cities into blurred backdrops.', 'Unhurried stays deepen local connection while cutting transit strain.'],
    vocab: [
      ['whirlwind', 'adjective', 'Rushed, frantic, and crammed into far too short a time.', 'Whirlwind five-country tours often leave travelers exhausted.'],
      ['itinerary', 'noun', 'A detailed planned route and schedule for a journey.', 'Loosening a rigid itinerary leaves room for unplanned discoveries.'],
    ],
    tf: [
      ['Slow travel advocates say visitors should pack at least six cities into a single weekend.', false, 'Slow travel favors lingering unhurriedly in one place over whirlwind checklists.'],
      ['Staying longer in one town lowers daily travel emissions and spreads spending beyond tourist traps.', true, 'Longer stays cut per-day transport emissions and support neighborhood shops.'],
    ],
    mcqs: [
      ['What critique does the essay level against "bucket-list" sightseeing?', ['Rushing through landmarks produces trophy photos with shallow memory or connection', 'Cathedrals open too early', 'Airports serve bad coffee', 'Maps contain wrong street names'], 0, 'Frantic checklists trade genuine curiosity and presence for shallow photo trophies.'],
      ['How does slow travel benefit host towns?', ['Directs spending into ordinary neighborhood businesses instead of crowded hotspots', 'Doubles daily flight traffic', 'Closes local bakeries', 'Prevents tourists from speaking'], 0, 'Staying longer supports everyday community bakeries and shops smoothly.'],
    ],
  },
  {
    id: 'mat-reading-c2-29',
    title: 'Acoustic Ecology & The Disappearing Quiet of Natural Landscapes',
    topic: 'Everyday Life',
    durationMinutes: 20,
    summary: 'Explore Gordon Hempton’s quest to preserve rare noise-free sanctuaries from distant aviation hum.',
    lessonBody:
      'Stand atop a remote mountain ridge today and close your eyes: even miles from any paved highway, an unbroken interval of natural silence lasting fifteen minutes without an overhead jet contrail or distant engine whine has grown vanishingly rare. Acoustic ecologist Gordon Hempton spent decades mapping Earth’s dwindling "One Square Inch of Silence" refuges.\n\nUnlike dramatic industrial spills, chronic low-frequency background noise creeps subtly across ecosystems—forcing songbirds to shout at exhausting higher pitches and elevating baseline stress hormones in human hikers alike. Designing quieter aircraft climb corridors and establishing formal acoustic protection zones inside national parks restores a sensory commons we seldom miss until true stillness returns.',
    keyExamples: ['Even deep wilderness rarely stays free of engine hum for fifteen minutes.', 'Noise corridors mask songbird calls and elevate hiker stress silently.'],
    vocab: [
      ['dwindling', 'adjective', 'Steadily shrinking toward very small remaining numbers.', 'Conservationists map dwindling pockets of natural wilderness silence.'],
      ['commons', 'noun', 'A shared public resource belonging to everyone equally.', 'Natural quiet is a fragile sensory commons worth protecting.'],
    ],
    tf: [
      ['Modern mountain wildernesses routinely remain totally free of aircraft noise for whole days.', false, 'Even fifteen unbroken minutes without distant jet or engine sound has become rare.'],
      ['Low-frequency human noise forces wild songbirds to alter their vocal pitch.', true, 'Chronic background noise forces songbirds to shout at higher pitches.'],
    ],
    mcqs: [
      ['Who pioneered mapping "One Square Inch of Silence" refuges?', ['Acoustic ecologist Gordon Hempton', 'Economist Elinor Ostrom', 'Chemist Kikunae Ikeda', 'Neuroscientist Lisa Feldman Barrett'], 0, 'Acoustic ecologist Gordon Hempton mapped shrinking noise-free sanctuaries.'],
      ['What practical steps help restore natural quiet in parks?', ['Rerouting noisy flight corridors and creating acoustic protection zones', 'Banning hiking boots', 'Playing loud recorded music', 'Cutting down pine trees'], 0, 'Quieter climb corridors and formal acoustic zones preserve natural soundscapes.'],
    ],
  },
  {
    id: 'mat-reading-c2-30',
    title: 'On Translation: Why Every Rendering Between Tongues Is an Act of Choice',
    topic: 'Everyday Life',
    durationMinutes: 21,
    summary: 'Reflect on why literal machine accuracy still misses cadence, irony, and cultural resonance.',
    lessonBody:
      'Naive technology forecasts repeatedly proclaim that flawless neural translation renders human literary translators obsolete—as though languages differed merely by swapping colored beads along identical strings. Any bilingual reader who has loved a joke, poem, or proverb in two tongues knows better: every word carries cultural echoes, syllable music, and social register that resist one-to-one mapping.\n\nTranslating a dry British understatement or an intimate Japanese seasonal greeting forces disciplined creative compromise: preserve literal dictionary equivalence and the living pulse dies on arrival; adapt the idiom naturally and the flavor alters subtly. Great translation therefore resembles musical interpretation—never sterile copying, always an empathetic bridge between distinct human worlds.',
    keyExamples: ['Languages differ in cadence and cultural resonance, not mere word swaps.', 'Great translation balances dictionary fidelity with living tone and rhythm.'],
    vocab: [
      ['register', 'noun', 'The level of formality, intimacy, or tone chosen in speech.', 'Matching subtle social register separates great translators from machines.'],
      ['equivalence', 'noun', 'Having equal literal meaning across two different languages.', 'Rigid literal equivalence often flattens humor and poetic cadence.'],
    ],
    tf: [
      ['Every English idiom has an exact word-for-word twin in every other world language.', false, 'Words carry cultural echoes, rhythm, and social register resisting one-to-one mapping.'],
      ['The essay compares skilled literary translation to musical interpretation.', true, 'Great translation resembles musical interpretation bridging distinct worlds.'],
    ],
    mcqs: [
      ['What flawed assumption undermines naive claims that machines solved all translation?', ['Treating languages as identical structures needing simple word-for-word swaps', 'Believing translators read too slowly', 'Thinking poems have no verbs', 'Assuming dictionaries lack nouns'], 0, 'Languages are not identical strings where swapping colored beads preserves music and tone.'],
      ['What dilemma faces every human translator?', ['Balancing literal accuracy against preserving living cadence, humor, and tone', 'Choosing paper size', 'Counting capital letters', 'Translating numbers backwards'], 0, 'Strict literalness kills the pulse, while natural adaptation gently shifts flavor.'],
    ],
  },
];

export const C2_READINGS: SeedMaterialInput[] = expandReadingSpecs('C2', C2_SPECS);
