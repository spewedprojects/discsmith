import type { FieldPath } from '../types';

export type MiniDiagramKey = 'old' | 'flange' | 'ctfLtf' | 'rim' | 'crosses' | 'standoff' | 'discMount' | 'freehub';

export interface FieldHelpEntry {
  title: string;
  what: string;
  measure?: string;
  typical?: string;
  diagram?: MiniDiagramKey;
}

export const MINI_SVGS: Record<MiniDiagramKey, string> = {
  old: `<svg viewBox="0 0 260 88" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="88" fill="#fff"/>
    <rect x="35" y="38" width="190" height="12" rx="2" fill="#cbd5e1" stroke="#334155"/>
    <rect x="78" y="16" width="8" height="56" rx="1" fill="#93c5fd" stroke="#1d4ed8"/>
    <rect x="158" y="16" width="8" height="56" rx="1" fill="#fca5a5" stroke="#dc2626"/>
    <line x1="35" y1="10" x2="35" y2="78" stroke="#0f172a" stroke-width="2"/>
    <line x1="225" y1="10" x2="225" y2="78" stroke="#0f172a" stroke-width="2"/>
    <line x1="35" y1="78" x2="225" y2="78" stroke="#1d4ed8" stroke-width="2"/>
    <text x="130" y="74" text-anchor="middle" font-family="monospace" font-size="9.5" font-weight="700" fill="#1d4ed8">OLD (locknut outer to outer)</text>
    <text x="35" y="9" text-anchor="middle" font-family="sans-serif" font-size="7.5" fill="#475569">L locknut</text>
    <text x="225" y="9" text-anchor="middle" font-family="sans-serif" font-size="7.5" fill="#475569">R locknut</text>
  </svg>`,
  flange: `<svg viewBox="0 0 260 88" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="88" fill="#fff"/>
    <circle cx="62" cy="44" r="30" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2"/>
    <circle cx="62" cy="44" r="24" fill="none" stroke="#dc2626" stroke-width="1.4" stroke-dasharray="3,2"/>
    <circle cx="62" cy="20" r="2.2" fill="#0f172a"/><circle cx="86" cy="44" r="2.2" fill="#0f172a"/>
    <circle cx="62" cy="68" r="2.2" fill="#0f172a"/><circle cx="38" cy="44" r="2.2" fill="#0f172a"/>
    <circle cx="62" cy="44" r="9" fill="#94a3b8" stroke="#334155"/>
    <line x1="38" y1="44" x2="86" y2="44" stroke="#dc2626" stroke-width="1.5"/>
    <text x="62" y="83" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="700" fill="#dc2626">PCD = spoke-hole circle Ø</text>
    <rect x="165" y="16" width="12" height="56" rx="1" fill="#dbeafe" stroke="#1d4ed8" stroke-width="1.5"/>
    <rect x="145" y="38" width="52" height="12" fill="#cbd5e1" stroke="#334155"/>
    <line x1="165" y1="10" x2="177" y2="10" stroke="#0f766e" stroke-width="2"/>
    <text x="200" y="13" font-family="monospace" font-size="8" font-weight="700" fill="#0f766e">Thickness</text>
    <text x="171" y="83" text-anchor="middle" font-family="sans-serif" font-size="8" fill="#475569">Side view of flange</text>
  </svg>`,
  ctfLtf: `<svg viewBox="0 0 260 88" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="88" fill="#fff"/>
    <line x1="130" y1="8" x2="130" y2="74" stroke="#94a3b8" stroke-dasharray="3,2"/>
    <text x="130" y="9" text-anchor="middle" font-family="sans-serif" font-size="7.5" fill="#64748b">Hub centre</text>
    <rect x="30" y="34" width="200" height="12" rx="2" fill="#e2e8f0" stroke="#334155"/>
    <rect x="76" y="18" width="8" height="44" fill="#93c5fd" stroke="#1d4ed8"/>
    <rect x="162" y="18" width="8" height="44" fill="#fca5a5" stroke="#dc2626"/>
    <line x1="30" y1="66" x2="80" y2="66" stroke="#475569" stroke-width="1.8"/>
    <text x="55" y="79" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="700" fill="#475569">LTF_L</text>
    <line x1="80" y1="66" x2="130" y2="66" stroke="#1d4ed8" stroke-width="2"/>
    <text x="105" y="79" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="700" fill="#1d4ed8">CTF_L</text>
    <line x1="130" y1="66" x2="166" y2="66" stroke="#dc2626" stroke-width="2"/>
    <text x="148" y="79" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="700" fill="#dc2626">CTF_R</text>
    <line x1="166" y1="66" x2="230" y2="66" stroke="#475569" stroke-width="1.8"/>
    <text x="198" y="79" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="700" fill="#475569">LTF_R</text>
  </svg>`,
  rim: `<svg viewBox="0 0 260 92" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="92" fill="#fff"/>
    <path d="M 92 14 L 168 14 L 158 64 Q 130 74 102 64 Z" fill="#f1f5f9" stroke="#334155" stroke-width="1.8"/>
    <line x1="104" y1="48" x2="156" y2="48" stroke="#1d4ed8" stroke-width="1.8"/>
    <text x="130" y="43" text-anchor="middle" font-family="monospace" font-size="8" font-weight="700" fill="#1d4ed8">Width at R</text>
    <line x1="78" y1="14" x2="78" y2="69" stroke="#334155" stroke-width="1.6"/>
    <text x="73" y="44" text-anchor="end" font-family="monospace" font-size="8" font-weight="700" fill="#334155">Depth</text>
    <line x1="176" y1="48" x2="176" y2="69" stroke="#0f766e" stroke-width="1.8"/>
    <text x="181" y="61" font-family="monospace" font-size="8" font-weight="700" fill="#0f766e">Overlap</text>
    <line x1="104" y1="48" x2="82" y2="88" stroke="#2563eb" stroke-width="2.5"/>
    <line x1="156" y1="48" x2="178" y2="88" stroke="#dc2626" stroke-width="2.5"/>
    <circle cx="130" cy="65" r="3" fill="#d97706"/>
    <text x="130" y="85" text-anchor="middle" font-family="sans-serif" font-size="7.5" fill="#b45309">Spoke nipple (ERD)</text>
  </svg>`,
  crosses: `<svg viewBox="0 0 260 88" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="88" fill="#fff"/>
    <circle cx="48" cy="44" r="34" fill="none" stroke="#94a3b8" stroke-width="2"/>
    <circle cx="48" cy="44" r="8" fill="#dbeafe" stroke="#1d4ed8"/>
    <line x1="48" y1="36" x2="48" y2="10" stroke="#1d4ed8" stroke-width="1.4"/>
    <line x1="55" y1="44" x2="82" y2="44" stroke="#1d4ed8" stroke-width="1.4"/>
    <line x1="48" y1="52" x2="48" y2="78" stroke="#1d4ed8" stroke-width="1.4"/>
    <line x1="41" y1="44" x2="14" y2="44" stroke="#1d4ed8" stroke-width="1.4"/>
    <text x="48" y="86" text-anchor="middle" font-family="monospace" font-size="7.5" font-weight="700" fill="#1d4ed8">0x (radial)</text>
    <circle cx="135" cy="44" r="34" fill="none" stroke="#94a3b8" stroke-width="2"/>
    <circle cx="135" cy="44" r="8" fill="#dbeafe" stroke="#1d4ed8"/>
    <line x1="135" y1="36" x2="162" y2="23" stroke="#1d4ed8" stroke-width="1.4"/>
    <line x1="142" y1="40" x2="112" y2="23" stroke="#dc2626" stroke-width="1.4"/>
    <text x="135" y="86" text-anchor="middle" font-family="monospace" font-size="7.5" font-weight="700" fill="#1d4ed8">2x (crosses 2)</text>
    <circle cx="218" cy="44" r="34" fill="none" stroke="#94a3b8" stroke-width="2"/>
    <circle cx="218" cy="44" r="8" fill="#dbeafe" stroke="#1d4ed8"/>
    <line x1="212" y1="38" x2="251" y2="44" stroke="#1d4ed8" stroke-width="1.4"/>
    <line x1="224" y1="38" x2="185" y2="44" stroke="#dc2626" stroke-width="1.4"/>
    <text x="218" y="86" text-anchor="middle" font-family="monospace" font-size="7.5" font-weight="700" fill="#1d4ed8">3x (tangential)</text>
  </svg>`,
  standoff: `<svg viewBox="0 0 260 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="80" fill="#fff"/>
    <rect x="62" y="16" width="12" height="52" fill="#bfdbfe" stroke="#1d4ed8" stroke-width="1.5"/>
    <line x1="68" y1="10" x2="68" y2="74" stroke="#1d4ed8" stroke-dasharray="3,2"/>
    <line x1="106" y1="12" x2="165" y2="72" stroke="#0f766e" stroke-width="3"/>
    <line x1="68" y1="24" x2="106" y2="24" stroke="#d97706" stroke-width="2"/>
    <text x="87" y="19" text-anchor="middle" font-family="monospace" font-size="8" font-weight="700" fill="#b45309">Standoff</text>
    <text x="155" y="28" font-family="sans-serif" font-size="8.5" fill="#0f766e">Plastic cover</text>
    <text x="155" y="39" font-family="sans-serif" font-size="7.5" fill="#475569">0 = rests at flange</text>
    <text x="155" y="49" font-family="sans-serif" font-size="7.5" fill="#475569">centre; + = pushed out</text>
  </svg>`,
  discMount: `<svg viewBox="0 0 260 86" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="86" fill="#fff"/>
    <circle cx="66" cy="43" r="24" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/>
    <circle cx="66" cy="21" r="2.2" fill="#0f172a"/><circle cx="85" cy="32" r="2.2" fill="#0f172a"/>
    <circle cx="85" cy="54" r="2.2" fill="#0f172a"/><circle cx="66" cy="65" r="2.2" fill="#0f172a"/>
    <circle cx="47" cy="54" r="2.2" fill="#0f172a"/><circle cx="47" cy="32" r="2.2" fill="#0f172a"/>
    <text x="66" y="81" text-anchor="middle" font-family="monospace" font-size="8" font-weight="700" fill="#b45309">ISO 6-Bolt (44mm BCD)</text>
    <circle cx="192" cy="43" r="21" fill="#dbeafe" stroke="#1d4ed8" stroke-width="2" stroke-dasharray="3,2"/>
    <circle cx="192" cy="43" r="14" fill="#e2e8f0" stroke="#334155" stroke-width="1.5"/>
    <text x="192" y="81" text-anchor="middle" font-family="monospace" font-size="8" font-weight="700" fill="#1d4ed8">Centerlock (35mm spline)</text>
  </svg>`,
  freehub: `<svg viewBox="0 0 260 80" xmlns="http://www.w3.org/2000/svg">
    <rect width="260" height="80" fill="#fff"/>
    <line x1="215" y1="12" x2="215" y2="68" stroke="#0f172a" stroke-width="2"/>
    <polygon points="105,18 205,42 205,54 105,54" fill="rgba(15,118,110,0.22)" stroke="#0f766e" stroke-width="1.6"/>
    <line x1="105" y1="62" x2="215" y2="62" stroke="#0f766e" stroke-width="1.8"/>
    <text x="160" y="75" text-anchor="middle" font-family="monospace" font-size="8" font-weight="700" fill="#0f766e">Inboard cog from R locknut</text>
    <text x="215" y="10" text-anchor="middle" font-family="sans-serif" font-size="7.5" fill="#334155">R locknut</text>
  </svg>`
};

/**
 * Strictly typed dictionary keyed by `FieldPath`.
 * Missing ANY field tooltip is a TypeScript compile error!
 */
export const FIELD_HELP: Record<FieldPath, FieldHelpEntry> = {
  'brakeType': {
    title: 'Brake System (Disc vs. Rim)',
    what: 'Choose how your bike stops. Disc brakes have a metal rotor bolted to the left side of the hub; rim brakes squeeze rubber pads against the outer edge of the rim.',
    measure: 'Metal disc near the hub = Disc Brake. Smooth flat braking strip on the rim edge = Rim Brake.'
  },
  'hub.discMount': {
    title: 'Disc Rotor Mount (6-Bolt vs. Centerlock)',
    what: 'How the metal brake rotor attaches to the Left side of your hub. Selecting one lets DiscSmith suggest a standard rotor plane (~15.4 mm normal / ~20.4 mm Boost) and minimum hub cutout radius.',
    measure: '6 small Torx bolts in a ring = 6-Bolt. One large splined lockring = Centerlock.',
    diagram: 'discMount'
  },
  'hub.centerlockLockring': {
    title: 'Centerlock Lockring Style',
    what: 'Internal lockrings tighten with a cassette tool (smaller ~31 mm OD); External lockrings tighten with a bottom-bracket wrench (larger ~44 mm OD, needed for thicker thru-axles).',
    diagram: 'discMount'
  },
  'hub.flangeEntryMode': {
    title: 'Direct CTF vs. From LTF',
    what: 'Choose whichever measurement is easier to take! "From LTF" lets you measure straight from each outer axle locknut/end-cap inward to the flange with calipers, and DiscSmith derives CTF = OLD/2 − LTF automatically.',
    diagram: 'ctfLtf'
  },
  'rim.wheelSizeBSD': {
    title: 'Wheel Size (ISO 5775 Bead Seat Diameter)',
    what: 'Standard tire/rim size printed on the tire sidewall: 622 = 700c/29", 584 = 650b/27.5", 559 = 26". Combined with Rim Depth, DiscSmith can suggest standard-estimate Inner Rim Diameter and ERD (verify with calipers!).'
  },
  'cone.directMode': {
    title: 'Direct R / h Override',
    what: 'Normally DiscSmith derives outer radius R and cone height h from your rim and hub measurements. Turn this on only if you already know R and h directly.'
  },
  'rim.rimDepth': {
    title: 'Rim Depth (Profile Height)',
    what: 'How tall the wheel rim is from the outer edge (where the tire sits) straight down to the inner point closest to the hub.',
    measure: 'Hold a ruler across the side of the rim from the outer lip (excluding tire) to the innermost rim nose.',
    typical: '20–30 mm (shallow), 40–60 mm (aero), 80 mm (TT).',
    diagram: 'rim'
  },
  'rim.innerRimDiameter': {
    title: 'Inner Rim Diameter (Measured)',
    what: 'Straight-line width of the empty circle inside the rim — from the inner spoke-facing edge straight across through the axle to the opposite inner edge. Sets where the plastic disc starts overlapping the rim.',
    measure: 'Measure across the very inside edge of the rim (not the tire) twice at 90° and average.',
    typical: '700c rims: ~583 mm (25 mm deep) down to ~473 mm (80 mm deep).',
    diagram: 'rim'
  },
  'rim.rimWidthAtContact': {
    title: 'Rim Width Where Cover Touches (Required)',
    what: 'Outside left-to-right width of the rim right at the spot where both plastic covers rest. Cannot be safely guessed from rim depth because aero rims vary dramatically.',
    measure: 'Pinch calipers across the outer left and right rim sidewalls at radius R.',
    typical: '21–28 mm (road/gravel), 28–35 mm (MTB).',
    diagram: 'rim'
  },
  'rim.rimOverlap': {
    title: 'Cover Overlap onto Rim',
    what: 'How many millimeters the plastic disc climbs onto the flat side of the rim past its inner edge. Formula: R = InnerRimDia/2 + Overlap.',
    measure: 'Choose how much flat rim surface the disc should overlap (stay off the brake track on rim-brake wheels).',
    typical: '5–10 mm (never larger than rim depth).'
  },
  'rim.rimLateralOffset': {
    title: 'Rim Lateral Body Offset',
    what: 'How far the entire rim body is shifted left or right compared to the hub locknut midpoint. Almost every normal bike wheel is 0 (centered).',
    measure: 'Enter 0 for a normal centered wheel; positive shifts toward Right (chain/DS) side.'
  },
  'rim.spokeBedOffset': {
    title: 'Spoke-Bed Drilling Offset (Required)',
    what: 'On asymmetric rims, spoke holes are drilled 2–3 mm off-center to balance spoke tension without shifting the outer rim sidewalls. Cannot be auto-estimated — enter 0 for symmetric rims.',
    measure: 'Check rim spec or measure from rim center to spoke nipple line.',
    diagram: 'rim'
  },
  'rim.erd': {
    title: 'ERD — Effective Rim Diameter',
    what: 'Circle diameter across the rim where the spoke ends (nipple tops) seat. Needed for exact 3D spokes and Rinard spoke length calculation.',
    measure: 'Use the two-spoke method shown in Tab 7 (Measuring Guide).',
    typical: 'Usually 4–8 mm larger than Inner Rim Diameter.',
    diagram: 'rim'
  },
  'rim.rimBrakeTrackHeight': {
    title: 'Rim Brake Track Height',
    what: 'Width of the smooth braking band near the tire edge where rim brake pads rub. Disc covers must stop before reaching this strip.',
    typical: '9–12 mm.'
  },
  'hub.old': {
    title: 'OLD — Over-Locknut Dimension',
    what: 'Total outer width of your hub between the two outermost nuts/end-caps resting inside the frame or fork dropouts.',
    measure: 'Remove wheel and measure flat face of Left end-cap to flat face of Right end-cap.',
    typical: 'Front: 100 / 110 Boost. Rear: 130 / 135 / 142 / 148 Boost.',
    diagram: 'old'
  },
  'hub.flangeThickness': {
    title: 'Flange Thickness',
    what: 'A "flange" is the flat metal ring sticking out from each side of the hub with holes for spokes. Flange thickness is how thick that metal ring is side-to-side.',
    measure: 'Pinch calipers across the flat edge of the spoke-hole ring (enter 0 for simple centerline model).',
    typical: '2.5–4.0 mm.',
    diagram: 'flange'
  },
  'hub.spokeHoleDiameter': {
    title: 'Hub Spoke-Hole Diameter (Optional)',
    what: 'Diameter of each small drilled hole in the hub flange. When entered, DiscSmith subtracts d_hole / 2 from the theoretical Rinard spoke length to match the inside edge where the spoke elbow actually seats.',
    typical: '2.4–2.7 mm (enter 0 to skip deduction).',
    diagram: 'flange'
  },
  'hub.ctfLeft': {
    title: 'Left CTF — Centre-to-Flange (Non-Drive Side)',
    what: 'Side-to-side distance from hub midpoint to the center of the LEFT spoke-hole ring (brake side).',
    measure: 'Or switch to "From LTF" mode to measure directly from the Left locknut face.',
    typical: '30–38 mm.',
    diagram: 'ctfLtf'
  },
  'hub.ctfRight': {
    title: 'Right CTF — Centre-to-Flange (Drive Side)',
    what: 'Side-to-side distance from hub midpoint to the center of the RIGHT spoke-hole ring (chain/cassette side). Shorter on rear hubs to make room for gears.',
    typical: '17–24 mm (rear), 22–34 mm (front).',
    diagram: 'ctfLtf'
  },
  'hub.ltfLeft': {
    title: 'Left LTF — Locknut-to-Flange (Non-Drive Side)',
    what: 'Distance from the Left outer locknut face inward to the middle of the Left flange. DiscSmith converts it to CTF = OLD/2 − LTF automatically.',
    typical: '30–40 mm.',
    diagram: 'ctfLtf'
  },
  'hub.ltfRight': {
    title: 'Right LTF — Locknut-to-Flange (Drive Side)',
    what: 'Distance from the Right outer locknut face inward to the middle of the Right flange. DiscSmith converts it to CTF = OLD/2 − LTF automatically.',
    typical: '45–56 mm (rear geared hubs).',
    diagram: 'ctfLtf'
  },
  'hub.standoffLeft': {
    title: 'Left Flange-to-Cover Standoff',
    what: 'Extra side-to-side gap between the Left hub flange centerline and the inside face of your Left plastic cover (e.g. to clear spoke elbows or spacer washers).',
    measure: 'Enter 0 if resting at flange centerline; +3 to +6 mm to push outward.',
    diagram: 'standoff'
  },
  'hub.standoffRight': {
    title: 'Right Flange-to-Cover Standoff',
    what: 'Extra side-to-side gap outward from the Right flange centerline to clear spoke elbows. Avoid pushing too far or it may touch the cassette!',
    diagram: 'standoff'
  },
  'hub.pcdLeft': {
    title: 'Left Flange PCD — Pitch Circle Diameter',
    what: 'Diameter of the imaginary circle passing through the CENTERS of all spoke holes on the Left hub flange — NOT the outer edge of the flange.',
    measure: 'Measure center-to-center between two opposite spoke holes on the Left flange.',
    typical: '38–62 mm (high-flange track hubs: 60–68 mm).',
    diagram: 'flange'
  },
  'hub.pcdRight': {
    title: 'Right Flange PCD — Pitch Circle Diameter',
    what: 'Diameter of the circle passing through the CENTERS of all spoke holes on the Right (chain/cassette) flange. Often larger on rear hubs than the Left flange.',
    typical: '45–65 mm.',
    diagram: 'flange'
  },
  'cone.left.r': {
    title: 'Left Centre Hole Radius (r_L)',
    what: 'Half the diameter of the center cutout hole in your Left plastic disc so it fits cleanly around the hub, axle, or disc rotor.',
    typical: '35–95 mm.'
  },
  'cone.right.r': {
    title: 'Right Centre Hole Radius (r_R)',
    what: 'Half the diameter of the center cutout hole in your Right (chain side) plastic disc.',
    typical: '35–90 mm.'
  },
  'cone.left.directR': {
    title: 'Direct Outer Radius R_L',
    what: 'Manual override for Left cover outer 3D radius (axle center to outer disc edge).'
  },
  'cone.right.directR': {
    title: 'Direct Outer Radius R_R',
    what: 'Manual override for Right cover outer 3D radius.'
  },
  'cone.left.directH': {
    title: 'Direct Cone Height h_L',
    what: 'Manual override for Left cone axial height (depth from rim seating plane to center hole plane).'
  },
  'cone.right.directH': {
    title: 'Direct Cone Height h_R',
    what: 'Manual override for Right cone axial height.'
  },
  'spokes.count': {
    title: 'Total Spoke Count (N)',
    what: 'Total number of spokes across BOTH sides combined (half Left, half Right). The 3D wheel updates live on every keystroke as soon as you type ≥ 2!',
    typical: '20, 24, 28, 32, or 36.'
  },
  'spokes.spokeDiameter': {
    title: 'Spoke Diameter',
    what: 'Thickness of one metal spoke shaft. Used to check 3D spoke-to-cover and spoke-to-screw clearances.',
    typical: '2.0 mm (14G) or 1.8 mm (15G).'
  },
  'spokes.crossesLeft': {
    title: 'Left Crosses per Side',
    what: 'Follow one Left spoke from hub to rim: how many OTHER Left spokes does it cross? 0 = straight out (radial); 2 or 3 = angled pattern.',
    typical: '0x, 2x, or 3x.',
    diagram: 'crosses'
  },
  'spokes.crossesRight': {
    title: 'Right Crosses per Side',
    what: 'Same crossing count on the Right (chain/cassette) side. Rear drive sides usually use 2x or 3x to handle pedaling torque.',
    typical: '2x or 3x.',
    diagram: 'crosses'
  },
  'spokes.lacingStyle': {
    title: 'Spoke Head Lacing Style',
    what: '"Heads-in" (round head sits on inside face of flange) bends the spoke shaft slightly outboard toward the cover; "Heads-out" angles it inward. Most wheels alternate both.',
    measure: 'Check whether round spoke heads alternate inside and outside around each flange.'
  },
  'clearance.minSafetyMargin': {
    title: 'Minimum Safety Margin',
    what: 'Extra gap required between the moving plastic cover and spokes, rotor, caliper, or cassette before export is allowed.',
    typical: '1.0–2.0 mm (0 for strict touch check).'
  },
  'clearance.rotor.diameter': {
    title: 'Brake Rotor Diameter',
    what: 'Full outer width of the metal disc brake rotor on the Left hub side (usually stamped on the rotor face).',
    typical: '140, 160, 180, or 203 mm.'
  },
  'clearance.rotor.innerFaceFromLeftLocknut': {
    title: 'Rotor Inner Face from Left Locknut',
    what: 'Distance inward from the Left axle end-cap/locknut face to the spoke-facing side of the metal brake rotor.',
    typical: '~15.4 mm (standard QR/142 TA) or ~20.4 mm (Boost 110/148).'
  },
  'clearance.caliper.innerRadius': {
    title: 'Caliper Inner Radius',
    what: 'Radial distance from wheel axle center to the innermost edge of the brake caliper housing.',
    typical: '50–65 mm.'
  },
  'clearance.caliper.outerRadius': {
    title: 'Caliper Outer Radius',
    what: 'Radial distance from wheel axle center to the outermost edge of the brake caliper housing.',
    typical: '80–100 mm.'
  },
  'clearance.caliper.inboardFaceFromLeftLocknut': {
    title: 'Caliper Inboard Face from L Locknut (Required)',
    what: 'Inward distance from the Left locknut/dropout plane to the side of the caliper body closest to the spokes. Non-derivable — depends on frame/fork mount and caliper brand.',
    typical: '24–30 mm.'
  },
  'clearance.cassette.freehubStandard': {
    title: 'Freehub Standard (Opt-In Estimate)',
    what: 'Select your cassette body spline (HG Road, HG MTB, Micro Spline, XD, or XDR) to suggest a nominal inboard cassette plane — always labeled as a Standard Estimate to verify with calipers!',
    diagram: 'freehub'
  },
  'clearance.cassette.largestCogTeeth': {
    title: 'Largest Cassette Cog Teeth (Helper)',
    what: 'Tooth count of your biggest climbing gear. Click "Estimate Ø from Teeth" to compute approximate tip-to-tip diameter from 12.7 mm chain pitch.',
    typical: '28T–34T (road), 42T–51T (gravel/MTB).'
  },
  'clearance.cassette.largestCogDiameter': {
    title: 'Largest Cog Outer Diameter',
    what: 'Tip-to-tip diameter of your biggest rear gear cog.',
    typical: '~116 mm (28T), ~142 mm (34T), ~209 mm (51T).'
  },
  'clearance.cassette.inboardFaceFromRightLocknut': {
    title: 'Cassette Inboard Face from R Locknut',
    what: 'Distance inward from the Right axle locknut face to the spoke-facing back of your largest cog.',
    typical: '38–44 mm.',
    diagram: 'freehub'
  },
  'clearance.cassette.derailleurClearanceMargin': {
    title: 'Derailleur Low-Gear Margin',
    what: 'Extra inward clearance reserved so the rear derailleur cage never clips the cover in easiest gear (enter 0 for single-speed). Wheelbuilder recommends ≥ 5 mm total gap.',
    typical: '2–5 mm.'
  },
  'clearance.valve.angleDeg': {
    title: 'Valve Angular Position',
    what: 'Clock angle for the tire valve cutout (0° = 12 o’clock, 180° = 6 o’clock). Place the butt seam opposite the valve.',
    typical: '0 deg.'
  },
  'clearance.valve.holeCenterRadius': {
    title: 'Valve Hole Center Radius',
    what: 'Distance from axle center out to the center of the pump-access cutout window (must stay inside inner rim radius).',
    typical: 'InnerRimDia/2 − 20 to 35 mm.'
  },
  'clearance.valve.holeDiameter': {
    title: 'Valve Access Hole Diameter',
    what: 'Diameter of the circular window so your fingers and pump head fit onto the tire valve.',
    typical: '18–32 mm.'
  },
  'clearance.valve.accessSide': {
    title: 'Valve Cutout Side',
    what: 'Standard AeroJacket style cuts the valve hole on ONE side (Left/NDS) and marks an alignment crosshair on the opposite side.'
  },
  'clearance.attachmentHoles.enabled': {
    title: 'Spoke-Aligned Attachment Holes',
    what: 'Adds small zip-tie or clip holes aligned directly to actual crossed spoke trajectories at your chosen radius.'
  },
  'clearance.attachmentHoles.radius': {
    title: 'Attachment Hole Radius',
    what: 'Distance from axle center where zip-tie/clip holes are placed (solves exact crossed spoke angle at this radius).'
  },
  'clearance.attachmentHoles.holeDiameter': {
    title: 'Attachment Hole Diameter',
    what: 'Size of each small hole for zip-ties or snap clips.',
    typical: '3–4 mm.'
  },
  'clearance.attachmentHoles.everyNthSpoke': {
    title: 'Every Nth Spoke per Side',
    what: '1 = tie every spoke per side; 2 = every second spoke; 3 = every third spoke.'
  },
  'clearance.attachmentHoles.pattern': {
    title: 'Attachment Hole Pattern',
    what: '"Flanking Pair" puts two holes straddling each spoke; "Single Hole" places one hole centered on the spoke line.'
  },
  'clearance.attachmentHoles.flankOffset': {
    title: 'Flanking Offset Each Side of Spoke',
    what: 'Perpendicular distance left and right of the spoke centerline for flanking zip-tie holes.',
    typical: '3–5 mm.'
  },
  'seam.angleDeg': {
    title: 'Seam Wheel Angle',
    what: 'Where on the wheel clock face the single cone slit sits (best placed opposite the valve, e.g., 180°).'
  },
  'seam.stripType': {
    title: 'Backing Strip Shape',
    what: 'Edges butt together with 0 mm overlap. "Conformal Curved" matches the cone curve with zero wrinkling; "Straight Rect" is easy to cut with a straightedge on shallow cones.'
  },
  'seam.stripWidth': {
    title: 'Backing Strip Width',
    what: 'Width of the backing patch strip spanning behind the butt joint.',
    typical: '22–35 mm.'
  },
  'seam.holeEdgeOffset': {
    title: 'Hole Offset from Cut Edge',
    what: 'Distance back from the cut slit edge to each row of paired fastener holes (prevents edge tear-out).',
    typical: '5–8 mm.'
  },
  'seam.holeCountPerSide': {
    title: 'Paired Holes per Seam',
    what: 'Number of fastener pairs spaced evenly along the radial seam line.',
    typical: '4–6 pairs.'
  },
  'seam.holeDiameter': {
    title: 'Seam Fastener Hole Diameter',
    what: 'Hole diameter along the butt seam and backing strip.',
    typical: '3–5 mm.'
  },
  'seam.innerInset': {
    title: 'Strip Inner Inset from p',
    what: 'Gap keeping the backing strip back from the inner hub cutout edge p.',
    typical: '5–15 mm.'
  },
  'seam.outerInset': {
    title: 'Strip Outer Inset from P',
    what: 'Gap keeping the backing strip back from the outer rim edge P.',
    typical: '5–15 mm.'
  },
  'chicagoScrews.enabled': {
    title: 'Chicago Screws (Two-Piece Binding Posts)',
    what: 'Hollow barrel screws that clamp Left and Right covers together between spokes. Never use Loctite on plastic covers!'
  },
  'chicagoScrews.barrelLengths': {
    title: 'Available Barrel Lengths',
    what: 'Comma-separated barrel lengths you can source (e.g. 15, 20, 25, 30, 35, 40 mm). DiscSmith solves the exact fit radius x where innerGap(x) + 2×sheetThickness equals each barrel length.'
  },
  'chicagoScrews.headDiameter': {
    title: 'Screw Head Diameter',
    what: 'Outer cap diameter of each Chicago screw (used to check rim/valve/seam clearance).',
    typical: '9–12 mm.'
  },
  'chicagoScrews.barrelDiameter': {
    title: 'Screw Barrel Diameter',
    what: 'Outer diameter of the hollow post passing through both covers.',
    typical: '4–6 mm.'
  },
  'chicagoScrews.count': {
    title: 'Number of Chicago Screws',
    what: 'Total clamping screws placed evenly around the wheel for static balance.',
    typical: '4–8 screws.'
  },
  'chicagoScrews.rimEdgeMargin': {
    title: 'Margin Inside Inner Rim',
    what: 'Clearance kept between each screw head edge and the inner rim wall.',
    typical: '5–10 mm.'
  },
  'chicagoScrews.holeClearanceExtra': {
    title: 'Drill Clearance Over Barrel',
    what: 'Extra clearance added to barrel diameter so posts slide in cleanly without cracking plastic.',
    typical: '0.3–0.5 mm.'
  },
  'sheet.width': {
    title: 'Sheet Width',
    what: 'Width of the flat stock sheet.',
    typical: '1219 mm (standard 4 ft sheet).'
  },
  'sheet.height': {
    title: 'Sheet Height',
    what: 'Length of the flat stock sheet.',
    typical: '2438 mm (standard 8 ft sheet).'
  },
  'sheet.thickness': {
    title: 'Sheet Thickness',
    what: 'Thickness of the polypropylene sheet (affects Chicago screw grip = gap + 2×thickness and axial brake/cassette clearance).',
    typical: '1.0 mm polypropylene.'
  },
  'sheet.material': {
    title: 'Sheet Material',
    what: 'Label printed on exports and saved in project JSON (e.g. Polypropylene, ABS, Coroplast).'
  },
  'sheet.cuttingGap': {
    title: 'Cutting Gap (Kerf / Spacing)',
    what: 'Minimum gap between nested pieces on the sheet so your knife, CNC bit, or laser kerf never touches adjacent parts.',
    typical: '5–10 mm (knife), 2–5 mm (laser/CNC).'
  },
  'sheet.edgeMargin': {
    title: 'Sheet Edge Margin',
    what: 'Unused safety border left around the outside edges of the sheet.',
    typical: '10–15 mm.'
  },
  'export.scope': {
    title: 'Export Target',
    what: 'Export one wheel cover (+ matching backing strip) or the entire nested sheet layout.'
  },
  'export.pdfOpts': {
    title: '1:1 Tiled PDF Settings',
    what: 'Slices oversized wheel patterns onto overlapping A4/Letter/A3 pages. Page 1 always contains a 100.0 × 100.0 mm calibration square to confirm 100% print scale before taping!'
  },
  'quickFill.baseline': {
    title: 'Quick-Fill Best-Guess Baseline',
    what: 'Loads a complete, realistic, collision-free set of starting measurements for your chosen wheel size (700c/29", 650b/27.5", or 26") across EVERY field — hub, rim, spokes, brakes, cassette, valve, seam, and Chicago screws — so you can tweak from real numbers instead of starting from blank.',
    measure: 'Every loaded field is clearly flagged "Estimate" (never hidden). Edit any field with your caliper measurement to flip it to "Measured", or click Undo (Ctrl+Z) to revert in one step.'
  }
};
