import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildMdfWhatsAppReportMessage,
  buildResponsableMdfWhatsAppUrl,
  resolveMdfMapsLink,
} from '../lib/mdf-whatsapp.ts'

test('buildMdfWhatsAppReportMessage matches exact Danone MDF WhatsApp specification in Desktop', () => {
  const msg = buildMdfWhatsAppReportMessage({
    refClient: '5597',
    clientNom: 'zeg25 MOHAMED EL BOUTOUBI',
    codeFrigo: 'EVR06501500352',
    serialFrigo: '111504278',
    typePanne: 'RESSORT PORTE',
    gpsLink: 'https://maps.app.goo.gl/MqEzRUvKL82zJbDu6',
    clientTel: '0624361995',
    vendeurNom: 'MDF',
    vendeurTel: '0654051029',
  })

  const expected = [
    '( 5597 ) zeg25 MOHAMED EL BOUTOUBI / EVR06501500352:*111504278*',
    '',
    '▫  🔧  *RESSORT PORTE*',
    '▫ 🌍  https://maps.app.goo.gl/MqEzRUvKL82zJbDu6  ☎ 0624361995',
    '▫ 🚛  MDF 📱0654051029',
  ].join('\n')

  assert.equal(msg, expected)
})

test('resolveMdfMapsLink and buildResponsableMdfWhatsAppUrl strictly target office responsible', () => {
  assert.equal(buildResponsableMdfWhatsAppUrl('', 'msg'), null)
  assert.equal(
    buildResponsableMdfWhatsAppUrl('0654051029', 'msg'),
    'https://wa.me/212654051029?text=msg'
  )
  assert.equal(
    resolveMdfMapsLink({ latitude: 35.1741, longitude: -2.9287 }),
    'https://www.google.com/maps?q=35.1741,-2.9287'
  )
})
