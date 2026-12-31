import analgesicImg from '../assets/images/med_analgesic_pack_1798706987822.jpg';
import antibioticImg from '../assets/images/med_antibiotic_pack_1798706988338.jpg';
import cardiacImg from '../assets/images/med_cardiac_pack_1798706987714.jpg';
import diabetesImg from '../assets/images/med_diabetes_pack_1798706987817.jpg';
import gastroImg from '../assets/images/med_gastro_capsules_1798707000852.jpg';
import bottleImg from '../assets/images/med_general_bottle_1798707001811.jpg';
import type { PublicMedicineRow } from '../types/models';

export function getMedicineProductImage(med: Pick<PublicMedicineRow, 'medicine_name' | 'generic_name' | 'category_name' | 'dosage_form'>): string {
  const name = `${med.medicine_name} ${med.generic_name}`.toLowerCase();
  const cat = (med.category_name || '').toLowerCase();
  const form = (med.dosage_form || '').toLowerCase();

  if (form.includes('syrup') || form.includes('liquid') || form.includes('suspension') || form.includes('drop')) {
    return bottleImg;
  }
  if (name.includes('panto') || name.includes('omepra') || name.includes('rabepra') || name.includes('gastro') || form.includes('capsule')) {
    return gastroImg;
  }
  if (cat.includes('antibiotic') || name.includes('amoxi') || name.includes('azithro') || name.includes('cefix')) {
    return antibioticImg;
  }
  if (cat.includes('cardiac') || name.includes('telmi') || name.includes('atorva') || name.includes('amlodip')) {
    return cardiacImg;
  }
  if (cat.includes('diabet') || name.includes('metformin') || name.includes('glimep')) {
    return diabetesImg;
  }
  if (cat.includes('analgesic') || cat.includes('fever') || name.includes('paracetamol') || name.includes('ibuprofen')) {
    return analgesicImg;
  }
  return analgesicImg;
}
