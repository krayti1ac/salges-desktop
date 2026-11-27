import sys
import json
import os
import openpyxl

def main():
    if len(sys.argv) < 3:
        print("Usage: python export_commande_excel.py <input_json_file> <output_xlsx_file>")
        sys.exit(1)

    input_json_path = sys.argv[1]
    output_excel_path = sys.argv[2]

    with open(input_json_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    # Base template
    template_candidates = [
        r'E:\SALGES\commande dépositaire   nador 11-2026.xlsx',
        os.path.join(os.path.dirname(__file__), '..', '..', 'commande dépositaire   nador 11-2026.xlsx'),
    ]
    template_path = None
    for p in template_candidates:
        if os.path.exists(p):
            template_path = p
            break

    if not template_path:
        raise FileNotFoundError("Excel template 'commande dépositaire   nador 11-2026.xlsx' not found!")

    wb = openpyxl.load_workbook(template_path)
    ws = wb['2'] if '2' in wb.sheetnames else wb.active

    # Header data
    depositaire = data.get('depositaire', 'NADOR')
    date_cmd = data.get('date', '')
    cmd_no = data.get('cmdNumber', '')

    if depositaire:
        ws['C4'] = depositaire
        ws['D4'] = depositaire
    if date_cmd:
        ws['C5'] = date_cmd
    if cmd_no:
        ws['A1'] = f"Bon de Commande N° {cmd_no}"

    # Map lines by reference (normalized uppercase)
    lines_map = {}
    for line in data.get('lines', []):
        ref = str(line.get('reference', '')).strip().upper()
        if ref:
            lines_map[ref] = line

    # Populate rows 10 to 135
    for r in range(10, 136):
        ref_cell = ws.cell(r, 3).value  # Col C
        if ref_cell:
            ref_str = str(ref_cell).strip().upper()
            if ref_str in lines_map:
                l = lines_map[ref_str]
                qty_carton = l.get('qtCarton', 0)
                if (qty_carton is None or qty_carton == 0) and l.get('qt', 0) > 0 and l.get('uvCasier', 0) > 0:
                    qty_carton = int(l.get('qt', 0) / l.get('uvCasier', 1))
                ws.cell(r, 10).value = qty_carton  # Col J: Commande (en caisse/pack)
                if l.get('pu'):
                    ws.cell(r, 8).value = float(l.get('pu'))  # Col H: PU
            else:
                ws.cell(r, 10).value = None  # Clear unused items

    # Emballages section (rows 137 to 144)
    emb = data.get('emballages', {})
    if 'tetraBas' in emb and emb['tetraBas'] is not None:
        ws.cell(137, 10).value = emb['tetraBas']
    if 'tetraHaut' in emb and emb['tetraHaut'] is not None:
        ws.cell(138, 10).value = emb['tetraHaut']
    if 'casierLait' in emb and emb['casierLait'] is not None:
        ws.cell(139, 10).value = emb['casierLait']
    if 'casierBleu' in emb and emb['casierBleu'] is not None:
        ws.cell(140, 10).value = emb['casierBleu']
    if 'caisseBleuCiel' in emb and emb['caisseBleuCiel'] is not None:
        ws.cell(141, 10).value = emb['caisseBleuCiel']
    if 'carton' in emb and emb['carton'] is not None:
        ws.cell(142, 10).value = emb['carton']
    if 'totalPalettes' in emb and emb['totalPalettes'] is not None:
        ws.cell(144, 10).value = emb['totalPalettes']

    wb.save(output_excel_path)
    print(f"SUCCESS: {output_excel_path}")

if __name__ == '__main__':
    main()

