/* ==========================================================================
   breakingBread — single source of truth
   Everything the site displays (menu, prices, contact) lives in this file.
   Edit here and both index.html and order.html update automatically.
   ========================================================================== */

const BB_CONFIG = {
  // ⚠️ PLACEHOLDER — deliberately not a valid number, so this public repo and
  // the GitHub Pages demo don't carry a real one. The live copy of the
  // site has the real number; keep it out of version control.
  // Format: country code + number, digits only, no "+" and no spaces.
  // A Singapore number 9123 4567 becomes 6591234567.
  whatsapp: '6500000000',

  instagram: 'HW_BREAKSBREAD',
  email: '', // optional — leave '' to hide the email link in the footer

  // Minimum days' notice for an order. Blocks earlier dates on the pick-up picker.
  leadTimeDays: 3,

  // Days the bakery does NOT do pick-ups. 0 = Sunday, 1 = Monday … 6 = Saturday.
  // Example: [1, 2] would close Mondays and Tuesdays. Empty = open every day.
  closedDays: [],

  // Breaks with no orders at all, first to last day inclusive (YYYY-MM-DD).
  // Those days can't be picked, and a note shows under the pick-up date until
  // the break is over. Past breaks can stay here; they simply stop showing.
  blackouts: [
    { from: '2026-12-14', to: '2026-12-25' }
  ],

  // Optional order-logging endpoint. Leave '' and orders go via WhatsApp only.
  sheetUrl: '',

  currency: '$'
};

/* --------------------------------------------------------------------------
   MENU
   Each category has:
     bases   — the flour choice (a radio; price is per loaf)
     addons  — the fillings/seeds (checkboxes), with `max` picks allowed.
               Leave it as [] for a loaf with nothing to choose but the flour.
     surcharge on an add-on is added per loaf
     photos  — optional; shown inside the opened loaf on the order page

   A single base can opt out of add-ins with `addons: false`, narrow the list
   with `addonOnly: ['id', …]`, or override addonMax / addonMin / addonHint.
   -------------------------------------------------------------------------- */

const BB_MENU = [
  {
    id: 'daily-base',
    name: 'Daily Base',
    tagline: 'The everyday loaf. Unbleached flour, open crumb, blistered crust, nothing to hide behind.',
    blurb: 'Our plainest bake, and the hardest to get right.',
    image: 'assets/img/daily-base.jpg',
    bases: [
      { id: 'classic', name: 'Unbleached breadflour', price: 10 },
      { id: 'wholewheat', name: 'Whole Wheat', price: 12 }
    ],
    addons: []
  },

  {
    id: 'ancient-grain',
    name: 'Ancient Grain Sourdough',
    tagline: 'A deeply satisfying sourdough steeped in heritage grain flavour — bringing together a harmonious balance of deep, earthy malt and sweet, toasted-nut warmth with a rich, velvety crumb.',
    blurb: '',
    image: 'assets/img/ancient-grain.jpg',
    photos: [
      { src: 'assets/img/ancient-grain.jpg', alt: 'Two whole Ancient Grain Sourdough loaves, stencilled in flour and crusted with oats' },
      { src: 'assets/img/ancient-grain-crumb.jpg', alt: 'Sliced Ancient Grain Sourdough showing the open, velvety crumb' }
    ],
    bases: [
      { id: 'breadflour-wholewheat', name: 'Unbleached breadflour + stone-milled Whole Wheat flour', price: 14 }
    ],
    addonLabel: 'Choose your grain',
    addonHint: 'Pick 1.',
    addonMax: 1,
    addonMin: 1,
    addons: [
      { id: 'rye', name: 'Rye' },
      { id: 'spelt', name: 'Spelt' },
      { id: 'rye-spelt', name: 'Rye & Spelt' }
    ]
  },

  {
    id: 'pillow-soft',
    name: 'Pillow Soft Sourdough',
    tagline: 'This bread bridges traditional French levain technique with a plush, delicate, paper-thin crust and a cottony, airy crumb.',
    blurb: '',
    image: 'assets/img/pillow-soft.jpg',
    bases: [
      { id: 'unbleached', name: 'Unbleached breadflour', price: 12 }
    ],
    addonLabel: 'Choose your topping',
    addonHint: 'Pick 1.',
    addonMax: 1,
    addonMin: 1,
    addons: [
      { id: 'sesame', name: 'White & black sesame seeds' },
      { id: 'everything', name: 'Everything bagel seasoning' },
      { id: 'plain', name: 'No toppings' }
    ]
  },

  {
    id: 'seeded-power',
    name: 'Seeded Power',
    tagline: 'Toasted seeds through the crumb and crusted over the top.',
    blurb: 'Nutty and toasty, and substantial enough to eat on its own.',
    image: 'assets/img/seeded-power.jpg',
    bases: [
      { id: 'classic', name: 'Unbleached breadflour', price: 12, addons: true },
      { id: 'wholewheat', name: 'Whole Wheat mix', price: 14, addons: true }
    ],
    addonLabel: 'Choose your seeds',
    addonHint: 'Up to 3.',
    addonMax: 3,
    addonMin: 0,
    addons: [
      { id: 'sunflower', name: 'Sunflower seeds' },
      { id: 'pumpkin', name: 'Pumpkin seeds' },
      { id: 'sesame', name: 'Sesame seeds' },
      { id: 'flax', name: 'Flaxseeds' }
    ]
  },

  {
    id: 'simply-nutty',
    name: 'Simply Nutty',
    tagline: 'Whole nuts, folded in late so they stay in big, generous pieces.',
    blurb: 'Rich and faintly sweet without a gram of sugar in the dough.',
    image: 'assets/img/simply-nutty.jpg',
    bases: [
      { id: 'classic', name: 'Unbleached breadflour', price: 18, addons: true },
      { id: 'wholewheat', name: 'Whole Wheat mix', price: 20, addons: true }
    ],
    addonLabel: 'Choose your nut',
    addonHint: 'Pick 1.',
    addonMax: 1,
    addonMin: 1,
    addons: [
      { id: 'pistachio', name: 'Pistachio' },
      { id: 'walnut', name: 'Walnut' }
    ]
  },

  {
    id: 'something-savoury',
    name: 'Something Savoury',
    tagline: 'A whole meal in a loaf. Best eaten warm, straight off the board.',
    blurb: 'Cheese pockets, cured meat, a slow heat from the jalapeño if you want it.',
    image: 'assets/img/something-savoury.jpg',
    bases: [
      { id: 'classic', name: 'Unbleached breadflour', price: 18, addons: true },
      { id: 'wholewheat', name: 'Whole Wheat mix', price: 20, addons: true }
    ],
    addonLabel: 'Choose your fillings',
    addonHint: 'Up to 2.',
    addonMax: 2,
    addonMin: 1,
    addons: [
      { id: 'cheese', name: 'Cheese' },
      { id: 'olive', name: 'Olive' },
      { id: 'jalapeno', name: 'Jalapeño' },
      { id: 'tuna', name: 'Tuna' },
      { id: 'porkfloss', name: 'Pork Floss' },
      { id: 'ham', name: 'Ham', surcharge: 1 },
      { id: 'bacon', name: 'Bacon bits', surcharge: 1 }
    ]
  },

  {
    id: 'sweetly-crafted',
    name: 'Sweetly Crafted',
    tagline: 'Fruit and chocolate against a proper sour tang.',
    blurb: 'Sweet enough for breakfast, sharp enough that it never turns into cake.',
    image: 'assets/img/sweetly-crafted.jpg',
    bases: [
      { id: 'classic', name: 'Unbleached breadflour', price: 18, addons: true },
      { id: 'wholewheat', name: 'Whole Wheat mix', price: 20, addons: true }
    ],
    addonLabel: 'Choose your fillings',
    addonHint: 'Up to 2.',
    addonMax: 2,
    addonMin: 1,
    addons: [
      { id: 'choc', name: 'Premium choc' },
      { id: 'cranberries', name: 'Cranberries' },
      { id: 'blueberries', name: 'Blueberries' },
      { id: 'raisins', name: 'Raisins' }
    ]
  },

  {
    id: 'bespoke-bakes',
    name: 'Bespoke Bakes',
    tagline: 'Laminated with premium French butter. Croissant, reimagined as sourdough.',
    blurb: 'Days of work per batch. Flaky, shattering layers over a wild-yeast crumb.',
    image: 'assets/img/bespoke-bakes.jpg',
    featured: true,
    bases: [
      { id: 'croissant', name: 'Croissant sourdough', price: 22, addons: true },
      { id: 'croissant-petite', name: 'Croissant sourdough (petite)', price: 12, addons: true, minQty: 2, note: 'Min. 2 loaves' }
    ],
    addonLabel: 'Choose your filling',
    addonHint: 'Pick 1.',
    addonMax: 1,
    addonMin: 1,
    addons: [
      { id: 'pistachio', name: 'Pistachio' },
      { id: 'choc', name: 'Premium choc' },
      { id: 'darkchoc-pistachio', name: 'Dark chocolate + Pistachio bits', surcharge: 1 },
      { id: 'raisins', name: 'Raisins' },
      { id: 'cranberries', name: 'Cranberries' },
      { id: 'gourmet-ham', name: 'Gourmet Ham', surcharge: 2 }
    ]
  }
];

/* Shared helpers ---------------------------------------------------------- */

const BB = {
  money(n) {
    return BB_CONFIG.currency + (Number.isInteger(n) ? n : n.toFixed(2));
  },

  category(id) {
    return BB_MENU.find(c => c.id === id);
  },

  /** Cheapest base price in a category — used for "from $10" labels. */
  fromPrice(cat) {
    return Math.min(...cat.bases.map(b => b.price));
  },

  /** False when the loaf only has one price, so "from" would be misleading. */
  hasPriceRange(cat) {
    return cat.bases.some(b => b.price !== cat.bases[0].price)
      || cat.addons.some(a => a.surcharge);
  }
};
