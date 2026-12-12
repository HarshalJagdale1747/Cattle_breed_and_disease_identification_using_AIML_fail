/*
  Cattle Disease Knowledge Base (CowHealth-6K classes + raw folder aliases)
  Shared across Disease Detection pages and Information page.
*/
const DISEASES = [
  {
    id: "healthy_cow",
    name: "Healthy Cow",
    aliases: ["healthy_cow", "healthycows_1", "healthycows_2", "healthy"],
    emoji: "✅",
    category: "Normal Health Status",
    severity: "Low / Normal",
    severityLevel: "safe",
    contagious: "Not Contagious",
    incubation: "N/A",
    affectedArea: "Whole Body (Normal)",
    vetUrgency: "Routine Checkup",
    recovery: "Healthy Baseline",
    riskScore: 10,
    blurb: "No visible signs of Lumpy Skin Disease, Mastitis, or Foot-and-Mouth Disease detected in the image.",
    symptoms: [
      "Smooth, uniform coat without raised skin nodules or lesions",
      "Clear eyes and nostrils with normal alertness and posture",
      "Healthy udder symmetry with no visible redness or swelling",
      "Normal hooves and mouth with no blisters or excessive drooling",
    ],
    advisory: "No immediate treatment required. Maintain clean housing, balanced nutrition, clean drinking water, and scheduled FMD/LSD vaccinations.",
    prevention: "Follow routine deworming, keep sheds dry and fly-free, and perform daily visual checks during milking.",
  },
  {
    id: "lumpy_skin_disease",
    name: "Lumpy Skin Disease (LSD)",
    aliases: ["lumpy_skin_disease", "lumpycows-1", "lumpycows-2", "lumpy skin disease", "lsd"],
    emoji: "🦠",
    category: "Viral Poxvirus Infection",
    severity: "High",
    severityLevel: "high",
    contagious: "High (Vector-borne)",
    incubation: "4–14 days",
    affectedArea: "Skin, Lymph Nodes, Mucosa",
    vetUrgency: "Immediate Vet Visit",
    recovery: "2–6 weeks (with care)",
    riskScore: 86,
    blurb: "Viral disease caused by Capripoxvirus, characterized by firm raised skin nodules across the body, fever, and reduced milk yield.",
    symptoms: [
      "Firm, round raised nodules (2–5 cm) on head, neck, limbs, and udder",
      "High fever (40–41.5°C) with sharp drop in milk production",
      "Enlarged superficial lymph nodes and nasal/ocular discharge",
      "Nodules may ulcerate and form scabs susceptible to secondary infection",
    ],
    advisory: "Isolate the affected animal immediately from the herd. Contact a veterinarian for supportive anti-inflammatory care, wound antiseptics, and antibiotics if secondary infection occurs.",
    prevention: "Control biting flies, mosquitoes, and ticks using approved repellents; disinfect sheds; vaccinate healthy herd members per local veterinary guidelines.",
  },
  {
    id: "foot_and_mouth_disease",
    name: "Foot-and-Mouth Disease (FMD)",
    aliases: ["foot_and_mouth_disease", "foot-and-mouth", "foot and mouth disease", "fmd"],
    emoji: "⚠️",
    category: "Highly Contagious Viral Disease",
    severity: "Critical",
    severityLevel: "critical",
    contagious: "Extremely High",
    incubation: "2–14 days",
    affectedArea: "Mouth, Tongue, Hooves, Teats",
    vetUrgency: "Emergency Quarantine",
    recovery: "2–3 weeks (supportive)",
    riskScore: 94,
    blurb: "Acute, highly contagious viral infection causing painful vesicles (blisters) in the mouth and between the hooves, leading to lameness and salivation.",
    symptoms: [
      "Excessive stringy drooling (salivation) and lip smacking",
      "Painful blisters or ulcers on tongue, gums, lips, and dental pad",
      "Blisters around the coronary band and interdigital cleft causing lameness",
      "Sudden fever, reluctance to eat, and severe drop in milk output",
    ],
    advisory: "Quarantine the animal and restrict farm movement immediately. Alert local veterinary authorities. Wash mouth lesions with mild potassium permanganate solution and apply antiseptic hoof care under vet supervision.",
    prevention: "Strict biosecurity, footbaths at shed entrances, disinfecting equipment/vehicles, and biannual FMD vaccination.",
  },
  {
    id: "mastitis",
    name: "Mastitis",
    aliases: ["mastitis"],
    emoji: "🩺",
    category: "Bacterial Udder Inflammation",
    severity: "Moderate to High",
    severityLevel: "medium",
    contagious: "Moderate (Milking Spread)",
    incubation: "1–5 days",
    affectedArea: "Udder & Teats",
    vetUrgency: "Prompt Vet Review",
    recovery: "5–14 days (treated)",
    riskScore: 76,
    blurb: "Inflammation of the mammary gland usually caused by bacterial infection entering through the teat canal, affecting milk quality and udder health.",
    symptoms: [
      "Swollen, hot, hard, or painful udder quarters",
      "Clots, flakes, watery consistency, or blood tinges in milk",
      "Redness or lesions on teats and reluctance during milking",
      "Mild to high fever and reduced appetite in acute clinical cases",
    ],
    advisory: "Discard milk from affected quarters (do not mix with herd milk). Apply gentle warm compresses, milk affected quarters last, and consult a veterinarian for intramammary antibiotic therapy.",
    prevention: "Practice pre- and post-milking teat dipping, wash hands and milking equipment thoroughly, and keep bedding clean and dry.",
  },
];

window.DISEASES = DISEASES;

window.findDiseaseInfo = function (predictedName) {
  if (!predictedName) return null;
  const clean = String(predictedName)
    .replace(/^Disease:\s*/i, "")
    .replace(/^Uncertain\s*\((.*?)\?\)$/i, "$1")
    .trim()
    .toLowerCase();

  let found = DISEASES.find(
    (d) =>
      d.id === clean ||
      d.name.toLowerCase() === clean ||
      d.aliases.includes(clean)
  );
  if (!found) {
    if (clean.includes("healthy")) found = DISEASES[0];
    else if (clean.includes("lumpy")) found = DISEASES[1];
    else if (clean.includes("foot") || clean.includes("fmd")) found = DISEASES[2];
    else if (clean.includes("mastitis")) found = DISEASES[3];
  }
  return found || null;
};
