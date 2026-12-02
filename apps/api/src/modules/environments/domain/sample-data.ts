// Realistic sample data for the sandbox and sample-data training (ONB-06):
// Douala and Yaoundé customers, refrigeration, HVAC, electrical and solar
// work, in FCFA. Pure data: the application layer writes it into a sandbox
// organization only. Phone numbers use the 699 00 xx xx range reserved here
// for samples; sandbox messages are never sent anyway.
import type { SampleDataset } from "./sample-data.types.js";
export type { SampleCustomer, SampleDataset, SampleEquipment, SampleJob, SampleLine } from "./sample-data.types.js";

const fcfa = (amount: number) => amount * 100;

export function sampleDataset(): SampleDataset {
  return {
    customers: [
      { key: "hotel", name: "Hôtel La Falaise (exemple)", phone: "237699000101", company: "Hôtel La Falaise", address: "Bonanjo, Douala", notes: "Chambre froide et climatisation des chambres." },
      { key: "clinic", name: "Clinique Mbanya (exemple)", phone: "237699000102", company: "Clinique Mbanya", address: "Bastos, Yaoundé", notes: "Groupe électrogène et réfrigérateurs à vaccins." },
      { key: "awa", name: "Awa Ngono (exemple)", phone: "237699000103", company: null, address: "Bonamoussadi, Douala", notes: null },
      { key: "bakery", name: "Boulangerie Saker (exemple)", phone: "237699000104", company: "Boulangerie Saker", address: "Akwa, Douala", notes: "Fours et vitrines réfrigérées." },
      { key: "school", name: "Collège Libermann (exemple)", phone: "237699000105", company: "Collège Libermann", address: "Bali, Douala", notes: "Installation solaire du bloc administratif." },
    ],
    equipment: [
      { customerKey: "hotel", type: "Chambre froide", make: "Tecumseh", model: "CAJ4519Y", capacity: "12 m³", serialNumber: "SAMPLE-CF-001" },
      { customerKey: "hotel", type: "Climatiseur split", make: "LG", model: "S4-Q12JA3WF", capacity: "12 000 BTU", serialNumber: "SAMPLE-AC-014" },
      { customerKey: "clinic", type: "Réfrigérateur à vaccins", make: "Vestfrost", model: "MK 304", capacity: "105 L", serialNumber: "SAMPLE-VF-002" },
      { customerKey: "bakery", type: "Vitrine réfrigérée", make: "Liebherr", model: "FKv 4143", capacity: "350 L", serialNumber: "SAMPLE-VR-003" },
      { customerKey: "school", type: "Onduleur solaire", make: "Victron", model: "MultiPlus-II 48/5000", capacity: "5 kVA", serialNumber: "SAMPLE-SOL-004" },
    ],
    jobs: [
      {
        key: "coldroom", customerKey: "hotel", title: "Chambre froide ne descend pas en température", description: "Température bloquée à 9 °C. Vérifier la charge de gaz et le ventilateur de l'évaporateur.",
        status: "in_progress", serviceCategory: "refrigeration", town: "Douala", scheduledInDays: 0, assignToTechnician: true,
        lines: [{ description: "Diagnostic chambre froide", quantity: 1, unitPrice: fcfa(15000), unitCost: 0 }, { description: "Recharge gaz R404A (kg)", quantity: 3, unitPrice: fcfa(18000), unitCost: fcfa(11000) }],
        invoice: null, estimate: true,
      },
      {
        key: "ac", customerKey: "hotel", title: "Entretien des climatiseurs (8 chambres)", description: "Nettoyage filtres et contrôle des pressions.",
        status: "scheduled", serviceCategory: "hvac", town: "Douala", scheduledInDays: 2, assignToTechnician: true,
        lines: [{ description: "Entretien split (par unité)", quantity: 8, unitPrice: fcfa(10000), unitCost: 0 }],
        invoice: null, estimate: false,
      },
      {
        key: "vaccine", customerKey: "clinic", title: "Alarme température réfrigérateur à vaccins", description: "L'alarme sonne la nuit. Contrôler le thermostat.",
        status: "completed", serviceCategory: "refrigeration", town: "Yaoundé", scheduledInDays: -3, assignToTechnician: true,
        lines: [{ description: "Remplacement thermostat", quantity: 1, unitPrice: fcfa(35000), unitCost: fcfa(21000) }, { description: "Main-d'œuvre", quantity: 1, unitPrice: fcfa(12000), unitCost: 0 }],
        invoice: { status: "paid", paidCash: true }, estimate: false,
      },
      {
        key: "fridge", customerKey: "awa", title: "Réfrigérateur domestique ne refroidit plus", description: "Compresseur qui claque. Possible relais de démarrage.",
        status: "completed", serviceCategory: "refrigeration", town: "Douala", scheduledInDays: -6, assignToTechnician: true,
        lines: [{ description: "Relais de démarrage", quantity: 1, unitPrice: fcfa(8000), unitCost: fcfa(4500) }, { description: "Main-d'œuvre", quantity: 1, unitPrice: fcfa(7000), unitCost: 0 }],
        invoice: { status: "sent", paidCash: false }, estimate: false,
      },
      {
        key: "display", customerKey: "bakery", title: "Vitrine réfrigérée : givre sur l'évaporateur", description: "Dégivrage manuel tous les deux jours.",
        status: "lead", serviceCategory: "refrigeration", town: "Douala", scheduledInDays: null, assignToTechnician: false,
        lines: [], invoice: null, estimate: true,
      },
      {
        key: "solar", customerKey: "school", title: "Batteries solaires se déchargent trop vite", description: "Autonomie tombée à 2 h. Test de capacité des batteries.",
        status: "scheduled", serviceCategory: "solar", town: "Douala", scheduledInDays: 5, assignToTechnician: false,
        lines: [{ description: "Test de capacité batteries", quantity: 1, unitPrice: fcfa(25000), unitCost: 0 }],
        invoice: null, estimate: false,
      },
      {
        key: "generator", customerKey: "clinic", title: "Inverseur de source du groupe électrogène", description: "Le basculement automatique ne se fait plus.",
        status: "canceled", serviceCategory: "electrical", town: "Yaoundé", scheduledInDays: -10, assignToTechnician: false,
        lines: [], invoice: null, estimate: false,
      },
    ],
  };
}
