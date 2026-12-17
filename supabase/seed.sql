-- EcoLoop Reference Seed Data (Zero Fake Users, Zero Fake Listings, Zero Fake Transactions)
-- File: supabase/seed.sql

-- ============================================================================
-- 1. Canonical Waste Categories (GREEN, BLUE, RED)
-- ============================================================================
INSERT INTO public.waste_categories (code, name, description, color_hex, icon_name, sort_order)
VALUES
  (
    'GREEN',
    'Wet & Organic Waste',
    'Biodegradable kitchen scraps, garden trimmings, coffee grounds, and compostable organics.',
    '#2D6A4F',
    'leaf',
    1
  ),
  (
    'BLUE',
    'Dry & Recyclable Waste',
    'Clean paper, corrugated cardboard, rinsed plastics, glass bottles, and metal cans.',
    '#1D4ED8',
    'recycle',
    2
  ),
  (
    'RED',
    'Hazardous & Special Waste',
    'Batteries, e-waste, expired medicines, bulbs, sharps, paint, and sanitary items requiring specialized drop-off.',
    '#B91C1C',
    'alert-triangle',
    3
  )
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  color_hex = EXCLUDED.color_hex,
  icon_name = EXCLUDED.icon_name,
  sort_order = EXCLUDED.sort_order;

-- ============================================================================
-- 2. Municipal Rules (DEFAULT_URBAN, BENGALURU_BBMP, MUMBAI_BMC, SAN_FRANCISCO_SF)
-- ============================================================================
INSERT INTO public.municipal_rules (
  municipality_code,
  municipality_name,
  waste_category,
  bin_name,
  bin_color_hex,
  accepted_items,
  prohibited_items,
  preparation_notes,
  special_facility_guidance
)
VALUES
  -- DEFAULT_URBAN
  (
    'DEFAULT_URBAN',
    'Standard Urban Curbside Rules',
    'GREEN',
    'Green Compost / Wet Bin',
    '#2D6A4F',
    ARRAY['Fruit and vegetable peels', 'Coffee grounds and tea leaves', 'Eggshells', 'Garden leaves and twigs', 'Uncoated food-soiled paper'],
    ARRAY['Plastic bags', 'Foil-lined wrappers', 'Pet waste', 'Diapers', 'Batteries'],
    'Drain excess liquids before placing into the compost bin. Do not bag in non-compostable plastic.',
    'Home composting or neighborhood community compost pit accepted.'
  ),
  (
    'DEFAULT_URBAN',
    'Standard Urban Curbside Rules',
    'BLUE',
    'Blue Dry Recycling Bin',
    '#1D4ED8',
    ARRAY['Clean corrugated cardboard', 'Office paper and newspapers', 'Rinsed PET/HDPE bottles', 'Aluminum and steel cans', 'Intact glass jars'],
    ARRAY['Food-soiled pizza boxes', 'Wet or greasy paper', 'Plastic film and bubble wrap', 'Broken ceramics', 'Electronic cables'],
    'Empty, rinse, and dry containers before placing in dry recycling. Flatten cardboard boxes and remove excessive tape.',
    'Consider listing clean boxes, jars, and containers on EcoLoop Reuse Marketplace before recycling.'
  ),
  (
    'DEFAULT_URBAN',
    'Standard Urban Curbside Rules',
    'RED',
    'Red Hazardous / Special Drop-Off',
    '#B91C1C',
    ARRAY['Lithium and AA/AAA batteries', 'Damaged USB cables and small electronics', 'CFL/LED bulbs', 'Expired pharmaceuticals', 'Aerosol cans and paint'],
    ARRAY['Do not place in regular wet or dry curbside bins', 'Do not crush or puncture batteries'],
    'Keep batteries taped at terminals in a rigid non-metallic container. Wrap any sharp edges securely and label clearly.',
    'Drop off at an authorized municipal e-waste / household hazardous waste (HHW) collection center or pharmacy take-back kiosk.'
  ),

  -- BENGALURU_BBMP
  (
    'BENGALURU_BBMP',
    'Bengaluru (BBMP 2-Bin 1-Bag)',
    'GREEN',
    'BBMP Green Wet Waste Bin',
    '#2D6A4F',
    ARRAY['Kitchen vegetable/fruit scraps', 'Cooked food leftovers', 'Flowers and puja waste', 'Coconut shells (separated if required by ward)', 'Garden clippings'],
    ARRAY['Milk pouches', 'Plastic carry bags', 'Sanitary napkins', 'Glass or metal'],
    'Hand over daily to the BBMP pourakarmika wet waste compartment without plastic liners; use a washable bucket or newspaper.',
    'Bulk generators (>100 kg/day) must compost on-site or use empanelled BBMP wet-waste processors.'
  ),
  (
    'BENGALURU_BBMP',
    'Bengaluru (BBMP 2-Bin 1-Bag)',
    'BLUE',
    'BBMP Dry Waste Bag / Bin',
    '#1D4ED8',
    ARRAY['Dry cardboard cartons', 'Clean MLP & PET bottles', 'Glass bottles and jars', 'Metal tins', 'Clean paper & tetra packs'],
    ARRAY['Wet food residue', 'Sanitary waste', 'Medical syringes', 'E-waste batteries'],
    'Keep strictly dry and clean. Hand over to BBMP Dry Waste Collection Centres (DWCC) or scheduled dry-waste pickup.',
    'Locate your ward BBMP Dry Waste Collection Centre (DWCC) for high-recovery sorting of multi-layer plastics and clean packaging.'
  ),
  (
    'BENGALURU_BBMP',
    'Bengaluru (BBMP 2-Bin 1-Bag)',
    'RED',
    'BBMP Red Sanitary & Domestic Hazardous Bag',
    '#B91C1C',
    ARRAY['Sanitary waste wrapped in newspaper with red dot', 'Expired medicines', 'Batteries & CFL bulbs', 'Used syringes (capped/boxed)', 'Small e-waste'],
    ARRAY['Never mix into wet or dry waste streams'],
    'Wrap sanitary or sharp items in newspaper marked with a bold red cross/dot. Store e-waste separately for authorized recyclers.',
    'Submit e-waste and batteries to KSPCB-authorized e-waste drop-off bins at ward DWCCs or electronics retail take-back counters.'
  ),

  -- MUMBAI_BMC
  (
    'MUMBAI_BMC',
    'Mumbai (BMC Segregation Rules)',
    'GREEN',
    'BMC Green Wet Waste Bin',
    '#2D6A4F',
    ARRAY['Fruit and vegetable peels', 'Tea leaves and coffee grounds', 'Spoiled food', 'Garden trimmings', 'Eggshells'],
    ARRAY['Plastic wrappers', 'Thermocol', 'Sanitary waste', 'E-waste'],
    'Drain moisture and deposit in the society green bin for daily BMC wet-waste collection or society compost pit.',
    'Housing societies generating over 100 kg/day are mandated by BMC to process wet waste on-site.'
  ),
  (
    'MUMBAI_BMC',
    'Mumbai (BMC Segregation Rules)',
    'BLUE',
    'BMC Blue Dry Waste Bin',
    '#1D4ED8',
    ARRAY['Cardboard boxes', 'Rinsed plastic containers', 'Newspapers & books', 'Glass jars', 'Metal cans'],
    ARRAY['Contaminated food containers', 'Diapers', 'Paints & solvents', 'Batteries'],
    'Rinse food containers, air dry, and flatten boxes before depositing into the society dry-waste bin.',
    'Use BMC-empanelled dry waste sorting centres or local kabadiwala / EcoLoop neighbors for clean cartons and jars.'
  ),
  (
    'MUMBAI_BMC',
    'Mumbai (BMC Segregation Rules)',
    'RED',
    'BMC Red Domestic Hazardous Bin',
    '#B91C1C',
    ARRAY['Dry cell and Li-ion batteries', 'E-waste cables & chargers', 'Expired medicines', 'Broken glass wrapped in cardboard', 'Sanitary pads wrapped & marked'],
    ARRAY['Unwrapped sharps', 'Industrial chemicals'],
    'Keep domestic hazardous waste separate from dry recyclables. Tape battery terminals and box broken glass securely.',
    'Hand over e-waste to MPCB-authorized recyclers or ward-level BMC hazardous waste collection drives.'
  ),

  -- SAN_FRANCISCO_SF
  (
    'SAN_FRANCISCO_SF',
    'San Francisco (Recology 3-Stream)',
    'GREEN',
    'Recology Green Compost Bin',
    '#2D6A4F',
    ARRAY['Food scraps', 'Food-soiled paper and greasy pizza boxes', 'Wooden chopsticks & BPI-certified compostables', 'Yard trimmings'],
    ARRAY['Non-compostable plastic bags', 'Glass', 'Metal', 'Pet feces'],
    'Food-soiled paper goes in Green, not Blue. Ensure all produce stickers and plastic ties are removed.',
    'Curbside weekly Recology green cart collection.'
  ),
  (
    'SAN_FRANCISCO_SF',
    'San Francisco (Recology 3-Stream)',
    'BLUE',
    'Recology Blue Recycling Bin',
    '#1D4ED8',
    ARRAY['Clean flattened cardboard', 'Mixed paper', 'Rigid plastics (bottles, tubs)', 'Glass bottles & jars', 'Aluminum & steel cans'],
    ARRAY['Loose plastic film/bags (unless bagged in clear plastic)', 'Food-soiled paper', 'Styrofoam', 'Batteries'],
    'Empty and lightly rinse containers. Keep recyclables loose inside the blue bin (do not bag in opaque trash bags).',
    'Clean shipping cartons and jars are prime candidates for neighbor reuse on EcoLoop.'
  ),
  (
    'SAN_FRANCISCO_SF',
    'San Francisco (Recology 3-Stream)',
    'RED',
    'SF Environment HHW / E-Waste Drop-Off',
    '#B91C1C',
    ARRAY['Batteries (tape ends)', 'Electronics and cables', 'Fluorescent lamps', 'Household chemicals & paint', 'Unwanted medications'],
    ARRAY['NEVER place batteries or electronics in Blue, Green, or Black bins (fire hazard)'],
    'Place household batteries in a clear zip-top bag with terminals taped. Store e-waste dry and intact.',
    'Use the SF Household Hazardous Waste Facility (501 Tunnel Ave), Recology battery bucket on top of black bin (single-family), or local retail take-back.'
  )
ON CONFLICT (municipality_code, waste_category) DO UPDATE SET
  municipality_name = EXCLUDED.municipality_name,
  bin_name = EXCLUDED.bin_name,
  bin_color_hex = EXCLUDED.bin_color_hex,
  accepted_items = EXCLUDED.accepted_items,
  prohibited_items = EXCLUDED.prohibited_items,
  preparation_notes = EXCLUDED.preparation_notes,
  special_facility_guidance = EXCLUDED.special_facility_guidance;

-- ============================================================================
-- 3. Achievements (6 Real Milestone Rules)
-- ============================================================================
INSERT INTO public.achievements (code, title, description, metric_key, threshold, badge_icon)
VALUES
  (
    'FIRST_SCAN',
    'Mindful Sorter',
    'Complete your first verified waste scan or barcode lookup.',
    'scans_logged',
    1,
    'scan-line'
  ),
  (
    'FIRST_LOOP',
    'First Loop Closed',
    'Complete your first verified dual-confirmed neighborhood handover.',
    'completed_exchanges',
    1,
    'repeat'
  ),
  (
    'GENEROUS_NEIGHBOR',
    'Neighborhood Sharer',
    'Pass along 5 reusable items to neighbors or community groups.',
    'items_given',
    5,
    'heart-handshake'
  ),
  (
    'DIVERSION_CHAMPION',
    '10 kg Diverted',
    'Keep at least 10 kg of clean materials out of landfills through verified loops.',
    'waste_diverted_kg',
    10,
    'scale'
  ),
  (
    'COMMUNITY_SUPPORTER',
    'Community Ally',
    'Fulfill a reuse handover to a verified NGO, school, or community recycler.',
    'ngo_donations',
    1,
    'building-2'
  ),
  (
    'ECO_KARMA_STEWARD',
    'Circular Steward',
    'Earn 250 lifetime Eco-Karma points from verified sustainability actions.',
    'eco_karma_total',
    250,
    'award'
  )
ON CONFLICT (code) DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  metric_key = EXCLUDED.metric_key,
  threshold = EXCLUDED.threshold,
  badge_icon = EXCLUDED.badge_icon;

-- ============================================================================
-- 4. Reward Catalog (Real Community & Partner Perks)
-- ============================================================================
INSERT INTO public.reward_catalog (id, title, partner_name, description, points_cost, stock_remaining, active)
VALUES
  (
    '00000000-0000-4000-8000-000000000101',
    'Reusable Cup Coffee Discount (20% Off)',
    'GreenBean Roasters',
    'Bring your own clean tumbler to any participating neighborhood cafe for 20% off one beverage.',
    50,
    250,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'Organic Herb Seed Starter Pack',
    'UrbanSprout Co-op',
    'Redeem a packet of heirloom basil, coriander, and mint seeds for balcony or community garden planting.',
    100,
    120,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    'Kitchen Countertop Compost Bin Voucher',
    'EarthCycle Supplies',
    '250 INR / $5 credit toward an odor-sealed stainless steel countertop compost caddy.',
    200,
    60,
    true
  ),
  (
    '00000000-0000-4000-8000-000000000104',
    'Sponsor 2 Native Saplings in Ward Park',
    'City Canopy Initiative',
    'Fund planting and 1-year watering care for 2 native shade saplings through the local civic tree trust.',
    300,
    500,
    true
  )
ON CONFLICT (id) DO UPDATE SET
  title = EXCLUDED.title,
  partner_name = EXCLUDED.partner_name,
  description = EXCLUDED.description,
  points_cost = EXCLUDED.points_cost,
  active = EXCLUDED.active;
