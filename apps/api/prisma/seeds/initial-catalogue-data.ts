import { CategorySeedItem } from './categories.js';
import { ServiceSeedItem } from './services.js';

/**
 * Approved Initial Service Categories (Stage 8.4.5)
 * Source of truth: docs/catalog/SERVICE_CATALOGUE_FINAL.md & Section 2
 */
export const approvedInitialCategories: CategorySeedItem[] = [
  {
    slug: 'cleaning',
    name: 'Cleaning & Housekeeping',
    description:
      'Comprehensive residential cleaning, kitchen degreasing, bathroom disinfection, and general domestic upkeep.',
    displayOrder: 1,
    isActive: true,
  },
  {
    slug: 'plumbing',
    name: 'Plumbing Solutions',
    description:
      'Fixture repair, drain unclogging, sanitary fittings maintenance, and water supply diagnostics.',
    displayOrder: 2,
    isActive: true,
  },
  {
    slug: 'electrical',
    name: 'Electrical & Wiring',
    description:
      'Fan mounting, switchboard repair, MCB troubleshooting, and residential wiring solutions.',
    displayOrder: 3,
    isActive: true,
  },
  {
    slug: 'appliance-repair',
    name: 'Appliance Care & Repair',
    description:
      'Deep jet service, diagnostic inspection, and preventive maintenance for primary home appliances.',
    displayOrder: 4,
    isActive: true,
  },
  {
    slug: 'carpentry',
    name: 'Carpentry & Furniture',
    description:
      'Door lock installation, hinge and drawer realignment, woodwork repairs, and flat-pack furniture assembly.',
    displayOrder: 5,
    isActive: true,
  },
  {
    slug: 'painting',
    name: 'Home Painting & Wall Care',
    description:
      'Interior accent wall painting, moisture inspection, and localized plaster/seepage patch treatment.',
    displayOrder: 6,
    isActive: true,
  },
];

/**
 * 20 Initial MVP Services (Stage 8.4.5)
 * Source of truth: docs/catalog/SERVICE_CATALOGUE_FINAL.md
 * Exact descriptions, estimated durations, and minimum durations.
 * Rate/pricing is unapproved: zero pricing records created.
 * All 20 services are active bookable offerings in the approved starting catalogue.
 */
export const approvedInitialServices: ServiceSeedItem[] = [
  // 1. Cleaning & Housekeeping (cleaning)
  {
    categorySlug: 'cleaning',
    slug: 'full-home-deep-cleaning',
    name: 'Full Home Deep Cleaning',
    shortDescription:
      'Thorough mechanized floor scrubbing, dusting, balcony wash, window glass cleaning, and cobweb removal.',
    description:
      'Complete dry and wet vacuuming of living rooms, bedrooms, and common corridors. Mechanized single-disc machine or heavy-duty manual scrubbing of tile/marble floors. Balcony floor wash and railing wipe-down. High-reach cobweb extraction and ceiling fan blade dry wipe. Exterior cabinet wipedown, door frame dusting, and window glass streak-free cleaning.',
    estimatedDurationMinutes: 240,
    minimumDurationMinutes: 180,
    isActive: true,
  },
  {
    categorySlug: 'cleaning',
    slug: 'bathroom-deep-clean',
    name: 'Bathroom Deep Clean',
    shortDescription:
      'Specialized hard-water stain removal, tile descaling, WC sanitization, and chrome fitting buffing.',
    description:
      'Acid-free descaling of wall tiles and shower glass partitions. Heavy-duty bowl disinfection and rim descaling of Western/Indian toilets. Buffing and limescale removal from chrome taps, showers, and faucets. Mirror cleaning, drain trap hair extraction, and exhaust fan blade wipedown.',
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 60,
    isActive: true,
  },
  {
    categorySlug: 'cleaning',
    slug: 'kitchen-degreasing',
    name: 'Kitchen Degreasing',
    shortDescription:
      'Oil-stain removal, chimney surface degreasing, countertop sanitization, and exterior cabinet scrub.',
    description:
      'Degreasing of cooktop, burner surrounds, and back-splash tiles. Outer surface degreasing and baffle-filter wash of electric kitchen chimney. Sink descaling, tap buffing, and countertop sanitization. Wiping and degreasing of exterior cabinet surfaces, handles, and kitchen window sills.',
    estimatedDurationMinutes: 120,
    minimumDurationMinutes: 90,
    isActive: true,
  },
  {
    categorySlug: 'cleaning',
    slug: 'hourly-housekeeper-assistant',
    name: 'Hourly Housekeeper Assistant',
    shortDescription:
      'Flexible residential domestic help for sweeping, mopping, utensil washing, and household organization.',
    description:
      'Ad-hoc household tasks specified directly by the customer on arrival. Brooming and mopping floors, washing kitchen utensils and dishware. Folding laundered clothes, changing bed linens, and tidying general living areas. Vegetable cutting and food preparation assistance (strictly non-cooking).',
    estimatedDurationMinutes: 120,
    minimumDurationMinutes: 60,
    isActive: true,
  },

  // 2. Plumbing Solutions (plumbing)
  {
    categorySlug: 'plumbing',
    slug: 'tap-mixer-replacement',
    name: 'Tap & Mixer Replacement',
    shortDescription:
      'Professional installation or replacement of bib taps, pillar taps, sink mixers, or shower mixers.',
    description:
      'Isolation of water inlet control valve. Dismantling damaged tap or wall mixer unit without damaging wall tile threads. Application of high-grade PTFE Teflon thread seal tape. Mounting and tightening new tap/mixer fixture; alignment and leak pressure testing.',
    estimatedDurationMinutes: 45,
    minimumDurationMinutes: 30,
    isActive: true,
  },
  {
    categorySlug: 'plumbing',
    slug: 'drain-sink-unclogging',
    name: 'Drain & Sink Unclogging',
    shortDescription:
      'Clearing blocked kitchen sinks, bathroom washbasins, or bathroom floor traps using specialized tools.',
    description:
      'Bottle trap dismantling, sediment clearing, and gasket inspection. Insertion of mechanical drain snake cable to clear localized pipe obstructions. Flushing line with warm water/drain cleaner and testing high-volume drainage flow. Re-assembling trap assembly and checking for post-clearance joint leaks.',
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 45,
    isActive: true,
  },
  {
    categorySlug: 'plumbing',
    slug: 'flush-tank-repair',
    name: 'Flush Tank Repair',
    shortDescription:
      'Troubleshooting continuous water leakage, broken handles, or faulty siphon valves in toilet cisterns.',
    description:
      'Cistern lid removal and mechanical diagnostic of inlet ball-cock and outlet flush valve. Replacement of damaged siphon washer, flapper valve, or ball-valve linkage. Calibration of float mechanism to prevent overflow into the overflow pipe. Verification of refill cycle and leak-free shut-off.',
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 45,
    isActive: true,
  },
  {
    categorySlug: 'plumbing',
    slug: 'plumbing-inspection',
    name: 'Plumbing Inspection',
    shortDescription:
      'Comprehensive diagnostic visit for mysterious leaks, low water pressure, or pre-renovation assessment.',
    description:
      'Systematic visual and pressure check of visible piping joints, valves, and water meters. Diagnosis of overhead water tank float valve, pressure pump anomalies, or concealed seepage origins. Written verbal and itemized diagnosis with recommendations for corrective works.',
    estimatedDurationMinutes: 45,
    minimumDurationMinutes: 30,
    isActive: true,
  },

  // 3. Electrical & Wiring (electrical)
  {
    categorySlug: 'electrical',
    slug: 'ceiling-fan-fitting',
    name: 'Ceiling Fan Fitting',
    shortDescription:
      'Safe assembly, ceiling hook mounting, electrical connection, and speed regulator balancing.',
    description:
      'Assembly of fan blades, motor housing, and downrod. Attachment to ceiling hook with heavy-duty split pin and safety locknut. Phase, neutral, and earth wiring connection to ceiling rose. Speed calibration with wall regulator and blade balancing to eliminate wobble.',
    estimatedDurationMinutes: 45,
    minimumDurationMinutes: 30,
    isActive: true,
  },
  {
    categorySlug: 'electrical',
    slug: 'switch-socket-replacement',
    name: 'Switch & Socket Replacement',
    shortDescription:
      'Safe disconnection and replacement of up to 2 damaged or sparking modular/non-modular switches or sockets.',
    description:
      'Circuit isolation at the sub-distribution board. Removal of switchboard faceplate, testing for zero live current with multimeter/neon tester. Replacement of up to 2 defective switch or 5A/15A socket modules. Terminal screw tightening, earthing verification, and faceplate refitting.',
    estimatedDurationMinutes: 30,
    minimumDurationMinutes: 30,
    isActive: true,
  },
  {
    categorySlug: 'electrical',
    slug: 'mcb-fuse-diagnosis',
    name: 'MCB Fuse Diagnosis',
    shortDescription:
      'Diagnostic troubleshooting of frequently tripping miniature circuit breakers, neutral faults, or short circuits.',
    description:
      'Distribution board inspection and load calculation across individual branch circuits. Insulation resistance and continuity testing to locate short circuits or earth leakage. Isolation of faulty branch circuit and labor for replacing 1 single-pole MCB.',
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 45,
    isActive: true,
  },
  {
    categorySlug: 'electrical',
    slug: 'general-rewiring',
    name: 'General Rewiring',
    shortDescription:
      'Flexible hourly electrical labor for pulling new wire conduits, multi-point installations, or chandelier mounting.',
    description:
      'Pulling single-core FRLS copper wires through existing PVC wall conduits. Fixing external surface casing-capping strips. Wiring multiple lighting fixtures, decorative pendant lights, or heavy appliances. Structured troubleshooting of distributed electrical wiring across multiple rooms.',
    estimatedDurationMinutes: 120,
    minimumDurationMinutes: 60,
    isActive: true,
  },

  // 4. Appliance Care & Repair (appliance-repair)
  {
    categorySlug: 'appliance-repair',
    slug: 'split-ac-jet-service',
    name: 'Split AC Jet Service',
    shortDescription:
      'High-pressure jet pump deep cleaning of indoor evaporator coil, blower wheel, drain tray, and outdoor condenser.',
    description:
      'Pre-service operational cooling and airflow temperature check. Indoor unit front cover dismantling and installation of waterproof servicing jacket. High-pressure water jet spray on cooling coil fins, blower fan, and water drain tray. High-pressure outdoor condenser coil cleaning to remove dirt crust. Filter sanitization, reassembly, and post-service temperature differential verification.',
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 45,
    isActive: true,
  },
  {
    categorySlug: 'appliance-repair',
    slug: 'washing-machine-diagnosis',
    name: 'Washing Machine Diagnosis',
    shortDescription:
      'Expert fault diagnosis for front load or top load washing machines (spin issues, drainage failures, noise, PCB errors).',
    description:
      'Diagnostic scan of error codes on digital display. Inspection of inlet solenoid valve, water pressure switch, and door latch interlock. Inspection of drain pump motor, drive belt, drum bearings, and shock absorbers. Written itemization of required spare parts and repair quote.',
    estimatedDurationMinutes: 45,
    minimumDurationMinutes: 30,
    isActive: true,
  },
  {
    categorySlug: 'appliance-repair',
    slug: 'refrigerator-inspection',
    name: 'Refrigerator Inspection',
    shortDescription:
      'Diagnostic check for cooling loss, continuous compressor hum, defrost timer failure, or gas leaks in single/double door fridges.',
    description:
      'Compressor start relay, OLP (overload protector), and capacitor testing. Evaporator coil frost inspection and defrost thermostat / bi-metal sensor check. Condenser fan and door gasket magnetic seal tightness verification. Refrigerant system pressure check for cooling degradation.',
    estimatedDurationMinutes: 45,
    minimumDurationMinutes: 30,
    isActive: true,
  },

  // 5. Carpentry & Furniture (carpentry)
  {
    categorySlug: 'carpentry',
    slug: 'door-lock-fitting',
    name: 'Door Lock Fitting',
    shortDescription:
      'Professional chiseling, alignment, and installation of mortise handles, cylindrical locks, or deadbolts on wooden doors.',
    description:
      'Door edge marking and chiseling mortise slot to exact lock body dimensions. Drilling spindle and keyhole/cylinder access holes through the door face. Striker plate chiseling on the door frame with precise latch alignment. Mounting lock body, cylinder, handle plates, and verifying smooth throw without binding.',
    estimatedDurationMinutes: 60,
    minimumDurationMinutes: 45,
    isActive: true,
  },
  {
    categorySlug: 'carpentry',
    slug: 'hinge-drawer-repair',
    name: 'Hinge & Drawer Repair',
    shortDescription:
      'Realignment of sagging cabinet doors, tightening loose hinge screw holes with wood dowels, or drawer channel repair.',
    description:
      'Inspection of hydraulic auto-close or butt hinges. Filling stripped screw holes with hardwood plugs and high-strength wood adhesive. Realignment of cabinet shutter gaps and vertical flushness. Lubrication and leveling of telescopic drawer slides.',
    estimatedDurationMinutes: 45,
    minimumDurationMinutes: 30,
    isActive: true,
  },
  {
    categorySlug: 'carpentry',
    slug: 'furniture-assembly',
    name: 'Furniture Assembly',
    shortDescription:
      'Flexible assembly of flat-pack modular furniture (beds, wardrobes, study desks, shoe racks) per manufacturer schematics.',
    description:
      'Unboxing flat-pack panels and hardware inventory check against manufacturer manual. Precision cam-lock, dowel, and screw assembly of carcass and interior shelves. Shutter hinge mounting, drawer insertion, and back-panel tacking. Leveling on floor and safety wall-anchor fastening.',
    estimatedDurationMinutes: 120,
    minimumDurationMinutes: 60,
    isActive: true,
  },

  // 6. Home Painting & Wall Care (painting)
  {
    categorySlug: 'painting',
    slug: 'single-room-accent-wall',
    name: 'Single Room Accent Wall Painting',
    shortDescription:
      'Two coats of premium emulsion painting on a single feature/accent wall (up to 120 sq. ft.) with edge masking and floor protection.',
    description:
      'Floor drop-sheet laying and precision masking tape application on adjacent walls, ceiling, and baseboards. Surface sanding, localized minor nail-hole putty touch-up. Application of first coat of premium interior emulsion with roller. Drying interval, surface touch-up, and application of uniform second finish coat. Removal of masking tape, cleanup of paint splatters, and inspection.',
    estimatedDurationMinutes: 180,
    minimumDurationMinutes: 120,
    isActive: true,
  },
  {
    categorySlug: 'painting',
    slug: 'water-seepage-inspection-patch',
    name: 'Water Seepage Inspection & Minor Patch',
    shortDescription:
      'Diagnostic assessment of wall moisture origin plus scraping, waterproof barrier primer, and waterproof putty application on a minor patch (up to 10 sq. ft.).',
    description:
      'Moisture check and visual trace of adjacent plumbing or external wall sources. Scraping blistered paint, loose plaster, and efflorescence salt deposits on a damaged patch up to 10 sq. ft. Application of specialized waterproof penetration primer/barrier coat. Application of 2 coats of polymer-modified waterproof putty; leveling and fine sanding. Comprehensive verbal diagnostic report indicating if upstream plumbing repair is required.',
    estimatedDurationMinutes: 120,
    minimumDurationMinutes: 60,
    isActive: true,
  },
];
