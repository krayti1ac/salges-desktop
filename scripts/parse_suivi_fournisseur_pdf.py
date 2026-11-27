import sys
import os
import re
import json
import fitz

def clean_amount(val_str):
    if not val_str:
        return 0.0
    s = str(val_str).replace('`', '').replace(' ', '').replace('\xa0', '').replace(',', '.')
    m = re.search(r'[-+]?\d*\.?\d+', s)
    if m:
        try:
            return float(m.group(0))
        except:
            return 0.0
    return 0.0

def parse_date(d_str):
    if not d_str:
        return ''
    s = re.sub(r'\D', '', str(d_str))
    if len(s) == 6:
        dd = s[0:2]
        mm = s[2:4]
        yy = s[4:6]
        return f"20{yy}-{mm}-{dd}"
    return str(d_str).strip()

def clean_cheque_ref(obs_str):
    if not obs_str:
        return "SANS_REF"
    obs = str(obs_str).replace('\n', ' ').strip()
    
    # Try to find pattern like BP_2101583 or BP 2101583 or CHQ N°...
    # Example: Réglé par CHQ N°BP_2101583
    m = re.search(r'(BP[_\s]?\d{6,10}|ATW[_\s]?\d{6,10}|BMCE[_\s]?\d{6,10}|CHQ[_\s]?\d{6,10}|\b\d{7,10}\b)', obs, re.IGNORECASE)
    if m:
        ref = m.group(1).strip().replace(' ', '_')
        if not ref.startswith('CHQ') and not ref.startswith('BP') and not ref.startswith('ATW'):
            ref = f"CHQ_{ref}"
        return ref
        
    m2 = re.search(r'N[°o]?\s*([A-Za-z0-9_]+)', obs, re.IGNORECASE)
    if m2:
        return m2.group(1).strip()
        
    return obs[:30]

def parse_suivi_pdf(pdf_path):
    doc = fitz.open(pdf_path)
    invoices = []
    
    current_depositaire = "AAJJA~4358 /NADOR"
    current_periode = "Mois septembre-2026"
    
    for page_idx, page in enumerate(doc):
        text = page.get_text("text")
        m_dep = re.search(r'Suivi client\s*:\s*([^\n\r]+)', text)
        if m_dep:
            current_depositaire = m_dep.group(1).strip()
            
        m_per = re.search(r'P[ée]riode\s*:\s*([^\n\r]+)', text)
        if m_per:
            current_periode = m_per.group(1).strip()
            
        tables = page.find_tables()
        if not tables.tables:
            continue
            
        table = tables.tables[0]
        data = table.extract()
        
        for row in data:
            if not row or len(row) < 5:
                continue
            date_col = row[0]
            fac_col = row[1]
            mt_fact_col = row[2]
            paiement_col = row[3]
            obs_col = row[4]
            
            # Skip header or summary rows
            if not date_col:
                continue
            date_str = str(date_col).strip()
            if 'Date' in date_str or 'SOUS-TOTAL' in date_str or 'Solde' in date_str or 'Suivi' in date_str:
                continue
                
            clean_d = parse_date(date_str)
            if not clean_d or len(clean_d) < 8 or not clean_d.startswith('20'):
                continue
                
            fac_raw = str(fac_col or '').strip().replace('\n', ' ')
            # Extract year and invoice number
            # e.g. "4358 2026 009205248 AAJJA"
            m_fac = re.search(r'(\d{4})\s+(\d{4})\s+(\d{7,10})', fac_raw)
            if m_fac:
                client_code = m_fac.group(1)
                year = m_fac.group(2)
                fac_num = m_fac.group(3)
                formatted_fac = f"{year[-2:]}/{fac_num}"
            else:
                fac_num = fac_raw
                formatted_fac = fac_raw
                client_code = "4358"
                year = "2026"
                
            mt_facture = clean_amount(mt_fact_col)
            if mt_facture <= 0:
                continue
                
            paiement_str = str(paiement_col or '').strip()
            is_inclus = 'inclus' in paiement_str.lower()
            mt_paiement = 0.0 if is_inclus else clean_amount(paiement_str)
            
            obs_str = str(obs_col or '').strip().replace('\n', ' ')
            mode = "CHÈQUE"
            if 'vrm' in obs_str.lower() or 'vers' in obs_str.lower():
                mode = "VERSEMENT"
            elif 'esp' in obs_str.lower():
                mode = "ESPÈCES"
                
            ref_paiement = clean_cheque_ref(obs_str)
            banque = "Banque Populaire (BP)" if 'BP' in ref_paiement or 'BP' in obs_str else "Banque"
            
            invoices.append({
                'id': f"fac-{len(invoices)+1}",
                'dateOperation': clean_d,
                'rawDate': date_str,
                'clientCode': client_code,
                'annee': year,
                'factureNumero': fac_num,
                'factureFormatee': formatted_fac,
                'montantFacture': mt_facture,
                'paiementInclus': is_inclus,
                'montantPaiement': mt_paiement,
                'modePaiement': mode,
                'refPaiement': ref_paiement,
                'banque': banque,
                'observations': obs_str,
                'statut': 'Réglée'
            })
            
    # Group payments by refPaiement
    payments_map = {}
    for inv in invoices:
        ref = inv['refPaiement']
        if ref not in payments_map:
            payments_map[ref] = {
                'id': f"pmt-{len(payments_map)+1}",
                'refPaiement': ref,
                'mode': inv['modePaiement'],
                'banque': inv['banque'],
                'dateOperation': inv['dateOperation'],
                'totalFactures': 0.0,
                'invoicesCount': 0,
                'factures': [],
                'montantPaiementReleve': 0.0
            }
        payments_map[ref]['totalFactures'] = round(payments_map[ref]['totalFactures'] + inv['montantFacture'], 2)
        payments_map[ref]['invoicesCount'] += 1
        payments_map[ref]['factures'].append(inv['factureFormatee'])
        if inv['montantPaiement'] > 0:
            payments_map[ref]['montantPaiementReleve'] = round(payments_map[ref]['montantPaiementReleve'] + inv['montantPaiement'], 2)
            
    # Calculate difference between invoice totals and payment totals
    payments_list = list(payments_map.values())
    for p in payments_list:
        diff = round(p['totalFactures'] - p['montantPaiementReleve'], 2)
        p['ecart'] = diff
        p['statut'] = 'Égal (Rapproché)' if abs(diff) < 0.01 else f"Écart: {diff:+.2f} DH"
        
    total_fac = round(sum(i['montantFacture'] for i in invoices), 2)
    total_pmt = round(sum(p['montantPaiementReleve'] for p in payments_list), 2)
    
    result = {
        'success': True,
        'depositaire': current_depositaire,
        'periode': current_periode,
        'fournisseur': 'CENTRALE DANONE',
        'totalFacturesCount': len(invoices),
        'totalMontantFacture': total_fac,
        'totalMontantPaiement': total_pmt,
        'soldeCloture': round(total_fac - total_pmt, 2),
        'paymentsCount': len(payments_list),
        'payments': payments_list,
        'invoices': invoices
    }
    return result

if __name__ == '__main__':
    if len(sys.argv) > 1:
        pdf_file = sys.argv[1]
    else:
        pdf_file = r'E:\SALGES\Suivi clt 4358_mois 09-26.pdf'
        
    data = parse_suivi_pdf(pdf_file)
    print(json.dumps(data, ensure_ascii=False, indent=2))

