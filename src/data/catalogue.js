/**
 * Catalogue — Fitting Room (HackTheFashion Global'26, Team Pangeran Benawa)
 *
 * All garment photos are openly licensed stock (Unsplash License), stored in
 * public/assets/. See ATTRIBUTION.md. No photo of the team member is used.
 *
 * Size charts are "fits body" measurements in cm: the body measurement each
 * size is designed for. The Fit Verdict Engine compares the shopper's body
 * measurements against these numbers (see ../fitEngine.js).
 */

export const CREDIT_COST_PER_GARMENT = 1
export const CREDIT_BUDGET = 100

export const MODELS = [
  {
    id: 'maya',
    name: 'Maya',
    gender: 'women',
    note: 'Full-length, facing camera — best for tops, dresses and outerwear.',
    image: 'assets/models/maya.jpg'
  },
  {
    id: 'daniel',
    name: 'Daniel',
    gender: 'men',
    note: 'Full-length, facing camera — best for shirts, blazers and outerwear.',
    image: 'assets/models/daniel.jpg'
  },
  {
    id: 'theo',
    name: 'Theo',
    gender: 'men',
    note: 'Seated full-body pose — best for tops and outerwear.',
    image: 'assets/models/theo.jpg'
  }
]

export const GARMENTS = [
  {
    id: 'white-tee',
    name: 'Classic White Tee',
    category: 'Tops',
    price: 24,
    currency: 'USD',
    fabric: '100% organic cotton, 180 gsm',
    fit: 'fitted',
    wearsPerMonth: 4,
    image: 'assets/garments/white-tee.jpg',
    blurb: 'The everyday staple. Pre-shrunk, side-seamed, no logos.',
    crop: [0.3, 0.2, 0.7, 0.92],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 82, waist: 66, length: 60 },
      S: { chest: 86, waist: 70, length: 62 },
      M: { chest: 90, waist: 74, length: 64 },
      L: { chest: 96, waist: 80, length: 66 },
      XL: { chest: 102, waist: 86, length: 68 }
    }
  },
  {
    id: 'sage-tee',
    name: 'Sage Everyday Tee',
    category: 'Tops',
    price: 29,
    currency: 'USD',
    fabric: 'Organic cotton / recycled polyester',
    fit: 'relaxed',
    wearsPerMonth: 4,
    image: 'assets/garments/sage-tee.jpg',
    blurb: 'Relaxed shoulders, garment-dyed sage. Pairs with everything.',
    crop: [0.15, 0.0, 0.85, 1.0],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 84, waist: 68, length: 61 },
      S: { chest: 88, waist: 72, length: 63 },
      M: { chest: 92, waist: 76, length: 65 },
      L: { chest: 98, waist: 82, length: 67 },
      XL: { chest: 104, waist: 88, length: 69 }
    }
  },
  {
    id: 'white-shirt',
    name: 'Classic White Shirt',
    category: 'Tops',
    price: 55,
    currency: 'USD',
    fabric: 'Poplin cotton, wrinkle-resistant finish',
    fit: 'fitted',
    wearsPerMonth: 3,
    image: 'assets/garments/white-shirt.jpg',
    blurb: 'A sharp collar, clean placket. Office to dinner without a change.',
    crop: [0.02, 0.28, 0.68, 1.0],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 82, waist: 66, length: 62 },
      S: { chest: 86, waist: 70, length: 64 },
      M: { chest: 90, waist: 74, length: 66 },
      L: { chest: 96, waist: 80, length: 68 },
      XL: { chest: 102, waist: 86, length: 70 }
    }
  },
  {
    id: 'grey-hoodie',
    name: 'Everyday Grey Hoodie',
    category: 'Tops',
    price: 45,
    currency: 'USD',
    fabric: 'Brushed fleece, 320 gsm',
    fit: 'oversized',
    wearsPerMonth: 5,
    image: 'assets/garments/grey-hoodie.jpg',
    blurb: 'Heavy, soft, kangaroo pocket. Cut roomy on purpose.',
    crop: [0.15, 0.05, 0.85, 0.88],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 88, waist: 72, length: 62 },
      S: { chest: 92, waist: 76, length: 64 },
      M: { chest: 96, waist: 80, length: 66 },
      L: { chest: 102, waist: 86, length: 68 },
      XL: { chest: 108, waist: 92, length: 70 }
    }
  },
  {
    id: 'crochet-poncho',
    name: 'Cream Crochet Poncho',
    category: 'Tops',
    price: 62,
    currency: 'USD',
    fabric: 'Hand-crochet cotton, fringed hem',
    fit: 'relaxed',
    wearsPerMonth: 2,
    image: 'assets/garments/crochet-poncho.jpg',
    blurb: 'One-size drape with a handmade finish. Layer it, don’t fight it.',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 90, waist: 74, length: 58 },
      S: { chest: 94, waist: 78, length: 60 },
      M: { chest: 98, waist: 82, length: 62 },
      L: { chest: 104, waist: 88, length: 64 },
      XL: { chest: 110, waist: 94, length: 66 }
    }
  },
  {
    id: 'denim-trucker',
    name: 'Indigo Denim Trucker Jacket',
    category: 'Outerwear',
    price: 89,
    currency: 'USD',
    fabric: '14 oz Japanese selvedge denim',
    fit: 'fitted',
    wearsPerMonth: 3,
    image: 'assets/garments/denim-trucker.jpg',
    blurb: 'The classic trucker: button front, chest pockets, ages beautifully.',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 84, waist: 68, length: 58 },
      S: { chest: 88, waist: 72, length: 60 },
      M: { chest: 92, waist: 76, length: 62 },
      L: { chest: 98, waist: 82, length: 64 },
      XL: { chest: 104, waist: 88, length: 66 }
    }
  },
  {
    id: 'sky-wool-coat',
    name: 'Sky Blue Wool Coat',
    category: 'Outerwear',
    price: 139,
    currency: 'USD',
    fabric: '80% wool / 20% recycled cashmere',
    fit: 'relaxed',
    wearsPerMonth: 2,
    image: 'assets/garments/sky-wool-coat.jpg',
    blurb: 'A long, soft coat in sky blue. Made to be worn over everything.',
    crop: [0.32, 0.58, 0.68, 0.82],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 86, waist: 70, length: 96 },
      S: { chest: 90, waist: 74, length: 98 },
      M: { chest: 94, waist: 78, length: 100 },
      L: { chest: 100, waist: 84, length: 102 },
      XL: { chest: 106, waist: 90, length: 104 }
    }
  },
  {
    id: 'navy-blazer',
    name: 'Navy Tailored Blazer',
    category: 'Outerwear',
    price: 120,
    currency: 'USD',
    fabric: 'Half-canvassed wool, two-button',
    fit: 'fitted',
    wearsPerMonth: 2,
    image: 'assets/garments/navy-blazer.jpg',
    blurb: 'Sharp shoulders, clean lapel. The one blazer that fits like tailoring.',
    crop: [0.16, 0.02, 0.84, 0.36],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 84, waist: 68, length: 66 },
      S: { chest: 88, waist: 72, length: 68 },
      M: { chest: 92, waist: 76, length: 70 },
      L: { chest: 98, waist: 82, length: 72 },
      XL: { chest: 104, waist: 88, length: 74 }
    }
  },
  {
    id: 'floral-midi-dress',
    name: 'Floral Midi Dress',
    category: 'Dresses',
    price: 68,
    currency: 'USD',
    fabric: 'Viscose crepe, lined bodice',
    fit: 'fitted',
    wearsPerMonth: 2,
    image: 'assets/garments/floral-midi-dress.jpg',
    blurb: 'Red ground, scattered florals, full skirt. Spins well.',
    crop: [0.28, 0.57, 0.72, 0.88],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 80, waist: 62, hips: 86, length: 108 },
      S: { chest: 84, waist: 66, hips: 90, length: 110 },
      M: { chest: 88, waist: 70, hips: 94, length: 112 },
      L: { chest: 94, waist: 76, hips: 100, length: 114 },
      XL: { chest: 100, waist: 82, hips: 106, length: 116 }
    }
  },
  {
    id: 'burgundy-gown',
    // Renamed 11 Dec 2026 (bug hunt): the photo actually shows a deep
    // purple off-the-shoulder fitted dress, not a burgundy satin gown.
    // The id/filename stay for saved-look compatibility.
    name: 'Purple Off-Shoulder Evening Dress',
    category: 'Dresses',
    price: 79,
    currency: 'USD',
    fabric: 'Stretch knit, fully lined',
    fit: 'fitted',
    wearsPerMonth: 1,
    image: 'assets/garments/burgundy-gown.jpg',
    blurb: 'Deep purple, off the shoulder, fitted through the waist — for evenings that matter.',
    // Demo-Mode composite crop: fractions [x0, y0, x1, y1] of the photo
    // used for the simulated preview (cuts the model's arms at the sides).
    // See src/demoMode.js. Photos without a person need no crop.
    crop: [0.36, 0.58, 0.64, 1.0],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { chest: 80, waist: 62, hips: 86, length: 108 },
      S: { chest: 84, waist: 66, hips: 90, length: 110 },
      M: { chest: 88, waist: 70, hips: 94, length: 112 },
      L: { chest: 94, waist: 76, hips: 100, length: 114 },
      XL: { chest: 100, waist: 82, hips: 106, length: 116 }
    }
  },
  {
    id: 'light-jeans',
    name: 'Light-Wash Skinny Jeans',
    category: 'Bottoms',
    price: 59,
    currency: 'USD',
    fabric: '98% cotton / 2% elastane, light wash',
    fit: 'fitted',
    wearsPerMonth: 4,
    image: 'assets/garments/light-jeans.jpg',
    blurb: 'A clean light wash with just enough stretch to sit comfortably.',
    crop: [0.12, 0.15, 0.58, 1.0],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { waist: 62, hips: 86, length: 76 },
      S: { waist: 66, hips: 90, length: 77 },
      M: { waist: 70, hips: 94, length: 78 },
      L: { waist: 76, hips: 100, length: 79 },
      XL: { waist: 82, hips: 106, length: 80 }
    }
  },
  {
    id: 'blush-trousers',
    name: 'Blush Tapered Trousers',
    category: 'Bottoms',
    price: 49,
    currency: 'USD',
    fabric: 'Tencel twill, elastic waist',
    fit: 'relaxed',
    wearsPerMonth: 3,
    image: 'assets/garments/blush-trousers.jpg',
    blurb: 'Soft blush, tapered leg, pockets that actually fit a phone.',
    crop: [0.15, 0.25, 0.85, 0.85],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    chart: {
      XS: { waist: 64, hips: 88, length: 92 },
      S: { waist: 68, hips: 92, length: 94 },
      M: { waist: 72, hips: 96, length: 96 },
      L: { waist: 78, hips: 102, length: 98 },
      XL: { waist: 84, hips: 108, length: 100 }
    }
  }
]

export const CATEGORIES = ['All', 'Tops', 'Bottoms', 'Dresses', 'Outerwear']

export function garmentById(id) {
  return GARMENTS.find((g) => g.id === id) || null
}

export function modelById(id) {
  return MODELS.find((m) => m.id === id) || null
}
