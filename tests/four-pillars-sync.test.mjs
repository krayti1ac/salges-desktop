import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

test('computeSellerClotureLiveSnapshot reconciles credit sale, cash & cheque QUITTANCE, exchanges, and casiers', async () => {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'salges-4pillars-'))
  const prevRoot = process.env.SALGES_ROOT_DIR
  process.env.SALGES_ROOT_DIR = tmpRoot

  try {
    const todayISO = new Date().toISOString().slice(0, 10)
    const nowIso = `${todayISO}T11:30:00.000Z`

    await fs.writeFile(
      path.join(tmpRoot, 'shared-truck-inventory.json'),
      JSON.stringify({
        updatedAt: nowIso,
        sellers: {
          '315': {
            sellerCode: '315',
            sellerName: 'RACHID EL GOUMRI',
            tourneeCode: '315',
            vehicule: '14-A-315',
            lastLoadNumber: 'F15-315',
            loadDateISO: todayISO,
            updatedAt: nowIso,
            items: [
              {
                code: '1010',
                ref: 'C1035',
                designation: 'LP SALIM ELO 47CL',
                pu: 5,
                packagingQty: 12,
                category: 'LAIT',
                stockMatin: 100,
                stock: 80,
                soldQty: 20,
                returnedHealthyQty: 0,
                damagedChangeQty: 2,
              },
            ],
          },
        },
      })
    )

    await fs.writeFile(
      path.join(tmpRoot, 'shared-pos-sales.json'),
      JSON.stringify([
        {
          id: 'BL315-001',
          saleId: 'sale-315-1',
          sellerCode: '315',
          clientId: 'c-1001',
          clientCode: '1001',
          client: 'EPICERIE RIF',
          paymentMode: 'CREDIT',
          items: [{ code: '1010', ref: 'C1035', designation: 'LP SALIM ELO 47CL', prix: 5, qte: 20, total: 100 }],
          grossTotal: 100,
          exchangeTotal: 10,
          total: 90,
          received: 20,
          balanceDue: 70,
          casiersDelivered: 5,
          casiersReturned: 3,
          createdAt: nowIso,
        },
      ])
    )

    await fs.writeFile(
      path.join(tmpRoot, 'shared-pos-operations.json'),
      JSON.stringify([
        {
          id: 'REC-315-1',
          opType: 'QUITTANCE',
          sellerCode: '315',
          clientCode: '1001',
          clientName: 'EPICERIE RIF',
          category: 'ESPECE',
          amount: 150,
          date: todayISO,
          createdAt: nowIso,
          payload: { paymentMethod: 'ESPECE', previousBalance: 200, newBalance: 50 },
        },
        {
          id: 'REC-315-2',
          opType: 'QUITTANCE',
          sellerCode: '315',
          clientCode: '1002',
          clientName: 'HANOUT NADOR',
          category: 'CHEQ/EFF',
          amount: 300,
          date: todayISO,
          createdAt: nowIso,
          payload: { paymentMethod: 'CHEQ/EFF', checkNumber: 'CHQ-9988', previousBalance: 300, newBalance: 0 },
        },
      ])
    )

    const { computeSellerClotureLiveSnapshot } = await import('../lib/operational-loop-service.ts')
    const snap = await computeSellerClotureLiveSnapshot('315', todayISO)

    assert.equal(snap.hasLiveData, true)
    assert.equal(snap.recouvrementsEspece, 150)
    assert.equal(snap.recouvrementsCheque, 300)
    assert.equal(snap.ventesEspeceAttendu, 170) // 20 cash partial + 150 cash quittance
    assert.equal(snap.ventesCheque, 300)
    assert.equal(snap.ventesCredit, 70)
    assert.equal(snap.exchangesTotalDH, 10)
    assert.equal(snap.casiersLivresPos, 5)
    assert.equal(snap.casiersRendusPos, 3)
    assert.equal(snap.casiersSoldeNetPos, 2)
    assert.equal(snap.chequesList.length, 1)
    assert.equal(snap.chequesList[0].numero, 'CHQ-9988')
  } finally {
    if (prevRoot === undefined) delete process.env.SALGES_ROOT_DIR
    else process.env.SALGES_ROOT_DIR = prevRoot
    await fs.rm(tmpRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {})
  }
})
