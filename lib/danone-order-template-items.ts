export interface DanoneOrderItem {
  row: number
  famille: string
  typeProduit: string
  ref: string
  nom: string
  uvCasier: number
  casierPal: number
  totalUvPal: number
  pu: number
  cmdCaisse: number
}

// Full 88 Danone Products extracted directly from 'commande dépositaire nador 11-2026.xlsx'
export const DANONE_ORDER_TEMPLATE_ITEMS: DanoneOrderItem[] = [
  { row: 10, famille: "Lait", typeProduit: "Lait Frais", ref: "C1035", nom: "LP SALIM ELO 47CL", uvCasier: 24, casierPal: 80, totalUvPal: 1920, pu: 3.25, cmdCaisse: 490 },
  { row: 11, famille: "Lait", typeProduit: "Lait Frais", ref: "C8102", nom: "LAIT DEMI-ECREME 200ML", uvCasier: 24, casierPal: 140, totalUvPal: 3360, pu: 2.25, cmdCaisse: 420 },
  { row: 12, famille: "Lait", typeProduit: "UHT", ref: "C1179", nom: "CENTRALE JIBI CHOCO *24", uvCasier: 24, casierPal: 140, totalUvPal: 3360, pu: 3.5, cmdCaisse: 420 },
  { row: 13, famille: "Lait", typeProduit: "UHT", ref: "C1180", nom: "CENTRALE JIBI VANILLE *24", uvCasier: 24, casierPal: 140, totalUvPal: 3360, pu: 8.9, cmdCaisse: 20 },
  { row: 14, famille: "Lait", typeProduit: "UHT", ref: "C1183", nom: "CENTRALE JIBI FRAISE *24", uvCasier: 24, casierPal: 140, totalUvPal: 3360, pu: 8.9, cmdCaisse: 60 },
  { row: 15, famille: "Lait", typeProduit: "UHT", ref: "C1005", nom: "LAIT DE CROISSANCE 500ml", uvCasier: 6, casierPal: 256, totalUvPal: 1536, pu: 8.9, cmdCaisse: 0 },
  { row: 16, famille: "Lait", typeProduit: "UHT", ref: "C1187", nom: "LAIT UHT ENTIER SALIM 1L", uvCasier: 6, casierPal: 155, totalUvPal: 930, pu: 9.5, cmdCaisse: 0 },
  { row: 17, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1192", nom: "LAIT ENTIER SALIM 1L SQUAR", uvCasier: 6, casierPal: 160, totalUvPal: 960, pu: 2.7, cmdCaisse: 0 },
  { row: 18, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1189", nom: "LAIT UHT ENTIER SALIM 1/2L", uvCasier: 6, casierPal: 300, totalUvPal: 1800, pu: 3.7, cmdCaisse: 0 },
  { row: 19, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1267", nom: "DANONE MAX FRUITS ROUGE 250g", uvCasier: 42, casierPal: 64, totalUvPal: 2688, pu: 3.7, cmdCaisse: 0 },
  { row: 20, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1268", nom: "DANONE MAX VANILLE 250g", uvCasier: 42, casierPal: 64, totalUvPal: 2688, pu: 3.7, cmdCaisse: 32 },
  { row: 21, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1269", nom: "DANONE MAX ANANAS 250g", uvCasier: 42, casierPal: 64, totalUvPal: 2688, pu: 3.7, cmdCaisse: 0 },
  { row: 22, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1284", nom: "DANONE MAX PECHE 250g", uvCasier: 42, casierPal: 64, totalUvPal: 2688, pu: 3.7, cmdCaisse: 0 },
  { row: 23, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1285", nom: "DANONE MAX ANANAS 440g", uvCasier: 24, casierPal: 80, totalUvPal: 1920, pu: 4.33, cmdCaisse: 0 },
  { row: 24, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1286", nom: "DANONE MAX PECHE 440g", uvCasier: 24, casierPal: 80, totalUvPal: 1920, pu: 4.33, cmdCaisse: 0 },
  { row: 25, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1371", nom: "DANAO FRAISE /ORANGE 240ML", uvCasier: 42, casierPal: 64, totalUvPal: 2688, pu: 2.9, cmdCaisse: 32 },
  { row: 26, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1364", nom: "DANAO PECHE/ABRICOT  240ML", uvCasier: 42, casierPal: 64, totalUvPal: 2688, pu: 2.6, cmdCaisse: 0 },
  { row: 27, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1223", nom: "DANONE A BOIRE 170g VANILLE", uvCasier: 48, casierPal: 96, totalUvPal: 4608, pu: 2.6, cmdCaisse: 0 },
  { row: 28, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1224", nom: "DANONE A BOIRE 170g FRAISE", uvCasier: 48, casierPal: 96, totalUvPal: 4608, pu: 4.6, cmdCaisse: 0 },
  { row: 29, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1290", nom: "DANUP  TROPICAL", uvCasier: 48, casierPal: 96, totalUvPal: 4608, pu: 3.2, cmdCaisse: 0 },
  { row: 30, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1244", nom: "PTIT DANUP FRAISE 130 G", uvCasier: 48, casierPal: 96, totalUvPal: 4608, pu: 2.2, cmdCaisse: 0 },
  { row: 31, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1250", nom: "PTIT DANUP VANILLE 130 G", uvCasier: 48, casierPal: 96, totalUvPal: 4608, pu: 2.6, cmdCaisse: 0 },
  { row: 32, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1229", nom: "DANUP BUBBLES BLUBERRY VANILLE", uvCasier: 40, casierPal: 64, totalUvPal: 2560, pu: 3.5, cmdCaisse: 16 },
  { row: 33, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1232", nom: "DANUP BUBBLES RASPBERRY LEMON", uvCasier: 40, casierPal: 64, totalUvPal: 2560, pu: 3.5, cmdCaisse: 16 },
  { row: 34, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1280", nom: "ACTIMEL PROTECT FRAISE 110G", uvCasier: 108, casierPal: 96, totalUvPal: 10368, pu: 2.6, cmdCaisse: 24 },
  { row: 35, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1281", nom: "ACTIMEL PROTECT GING-CITR 100G", uvCasier: 108, casierPal: 96, totalUvPal: 10368, pu: 1.6, cmdCaisse: 8 },
  { row: 36, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1476", nom: "DANONE ASSIRI  FRAISE  SACHET 700G", uvCasier: 14, casierPal: 80, totalUvPal: 1120, pu: 2.6, cmdCaisse: 0 },
  { row: 37, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1477", nom: "DANONE  ASSIRI PANACHE SACHET 700G", uvCasier: 14, casierPal: 80, totalUvPal: 1120, pu: 1.6, cmdCaisse: 0 },
  { row: 38, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1247", nom: "DANONE SACHET FRAISE 200G", uvCasier: 52, casierPal: 80, totalUvPal: 4160, pu: 2.6, cmdCaisse: 0 },
  { row: 39, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1248", nom: "DANONE SACHET PANACHE 200G", uvCasier: 52, casierPal: 80, totalUvPal: 4160, pu: 3.6, cmdCaisse: 0 },
  { row: 40, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1249", nom: "DANONE SACHET VANILLE 200G", uvCasier: 52, casierPal: 80, totalUvPal: 4160, pu: 3.6, cmdCaisse: 0 },
  { row: 41, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1225", nom: "MOUFID FRAISE SACHET 180G", uvCasier: 52, casierPal: 80, totalUvPal: 4160, pu: 1.6, cmdCaisse: 0 },
  { row: 42, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1226", nom: "MOUFID BANANE SACHET 180G", uvCasier: 52, casierPal: 80, totalUvPal: 4160, pu: 1.6, cmdCaisse: 0 },
  { row: 43, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1227", nom: "MOUFID ABRICOT SACHET 180G", uvCasier: 52, casierPal: 80, totalUvPal: 4160, pu: 1.6, cmdCaisse: 0 },
  { row: 44, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1380", nom: "SALIM LBEN SACHET 440G", uvCasier: 24, casierPal: 80, totalUvPal: 1920, pu: 2.9166, cmdCaisse: 80 },
  { row: 45, famille: "Lait", typeProduit: "Yaourt à Boire", ref: "C1383", nom: "SALIM RAYEB SACHET 440G", uvCasier: 24, casierPal: 80, totalUvPal: 1920, pu: 2.9166, cmdCaisse: 80 },
  { row: 46, famille: "Lait", typeProduit: "Yaourt Ferme", ref: "C1001", nom: "DANONE NATURE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.8333, cmdCaisse: 64 },
  { row: 47, famille: "Lait", typeProduit: "Yaourt Ferme", ref: "C1002", nom: "DANONE NATURE SUCRE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.8333, cmdCaisse: 32 },
  { row: 48, famille: "Lait", typeProduit: "Yaourt Ferme", ref: "C1003", nom: "DANONE ASSIL VANILLE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.8333, cmdCaisse: 64 },
  { row: 49, famille: "Lait", typeProduit: "Yaourt Ferme", ref: "C1013", nom: "DANONE ASSIL BANANE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.8333, cmdCaisse: 64 },
  { row: 50, famille: "Lait", typeProduit: "Yaourt Ferme", ref: "C1012", nom: "DANONE ASSIL FRAISE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.8333, cmdCaisse: 64 },
  { row: 51, famille: "Lait", typeProduit: "Yaourt Ferme", ref: "C1004", nom: "DANONE ASSIL PISTACHE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.8333, cmdCaisse: 32 },
  { row: 52, famille: "Lait", typeProduit: "Yaourt Brassé", ref: "C1201", nom: "DANONE VELOUTE FRAISE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.95, cmdCaisse: 32 },
  { row: 53, famille: "Lait", typeProduit: "Yaourt Brassé", ref: "C1202", nom: "DANONE VELOUTE PECHE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.95, cmdCaisse: 32 },
  { row: 54, famille: "Lait", typeProduit: "Yaourt Brassé", ref: "C1203", nom: "DANONE VELOUTE ABRICOT 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.95, cmdCaisse: 16 },
  { row: 55, famille: "Lait", typeProduit: "Yaourt Brassé", ref: "C1205", nom: "DANONE VELOUTE CERISE 110G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 1.95, cmdCaisse: 16 },
  { row: 56, famille: "Lait", typeProduit: "Fromage Frais", ref: "C1401", nom: "DANINO FRAISE 50G", uvCasier: 120, casierPal: 64, totalUvPal: 7680, pu: 1.25, cmdCaisse: 32 },
  { row: 57, famille: "Lait", typeProduit: "Fromage Frais", ref: "C1402", nom: "DANINO ABRICOT 50G", uvCasier: 120, casierPal: 64, totalUvPal: 7680, pu: 1.25, cmdCaisse: 16 },
  { row: 58, famille: "Lait", typeProduit: "Fromage Frais", ref: "C1403", nom: "DANINO BANANE 50G", uvCasier: 120, casierPal: 64, totalUvPal: 7680, pu: 1.25, cmdCaisse: 16 },
  { row: 59, famille: "Lait", typeProduit: "Fromage Frais", ref: "C1410", nom: "JOCKEY NATURE 90G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 2.1, cmdCaisse: 16 },
  { row: 60, famille: "Lait", typeProduit: "Fromage Frais", ref: "C1411", nom: "JOCKEY SUCRE 90G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 2.1, cmdCaisse: 16 },
  { row: 61, famille: "Lait", typeProduit: "Dessert", ref: "C1501", nom: "DANETTE CHOCOLAT 90G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 2.2, cmdCaisse: 64 },
  { row: 62, famille: "Lait", typeProduit: "Dessert", ref: "C1502", nom: "DANETTE CARAMEL 90G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 2.2, cmdCaisse: 32 },
  { row: 63, famille: "Lait", typeProduit: "Dessert", ref: "C1503", nom: "DANETTE VANILLE 90G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 2.2, cmdCaisse: 32 },
  { row: 64, famille: "Lait", typeProduit: "Dessert", ref: "C1504", nom: "DANETTE PRALINE 90G", uvCasier: 96, casierPal: 64, totalUvPal: 6144, pu: 2.2, cmdCaisse: 16 },
  { row: 65, famille: "Lait", typeProduit: "Boisson", ref: "C1601", nom: "DANAO ORANGE BANANE 1L", uvCasier: 12, casierPal: 80, totalUvPal: 960, pu: 10.5, cmdCaisse: 20 },
  { row: 66, famille: "Lait", typeProduit: "Boisson", ref: "C1602", nom: "DANAO PECHE ABRICOT 1L", uvCasier: 12, casierPal: 80, totalUvPal: 960, pu: 10.5, cmdCaisse: 20 },
  { row: 67, famille: "Lait", typeProduit: "Boisson", ref: "C1603", nom: "DANAO FRAISE KIWI 1L", uvCasier: 12, casierPal: 80, totalUvPal: 960, pu: 10.5, cmdCaisse: 20 },
  { row: 68, famille: "Beurre", typeProduit: "Beurre", ref: "C1701", nom: "BEURRE CENTRALE 250G", uvCasier: 40, casierPal: 60, totalUvPal: 2400, pu: 23.5, cmdCaisse: 10 },
  { row: 69, famille: "Beurre", typeProduit: "Beurre", ref: "C1702", nom: "BEURRE CENTRALE 500G", uvCasier: 20, casierPal: 60, totalUvPal: 1200, pu: 46.0, cmdCaisse: 10 },
]

