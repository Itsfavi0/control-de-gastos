// Genera los iconos PNG (tres barras sobre fondo verde azulado) sin dependencias.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const len = Buffer.alloc(4)
  const crc = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function png(size) {
  const bars = [[0.24, 0.52], [0.44, 0.36], [0.64, 0.24]]
  const rows = []
  for (let y = 0; y < size; y++) {
    const row = Buffer.alloc(1 + size * 3)
    for (let x = 0; x < size; x++) {
      const inBar = bars.some(([left, top]) =>
        x >= left * size && x < (left + 0.12) * size && y >= top * size && y < 0.76 * size)
      row.set(inBar ? [255, 255, 255] : [15, 118, 110], 1 + x * 3)
    }
    rows.push(row)
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header.set([8, 2], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))])
}

for (const size of [180, 192, 512]) writeFileSync(`public/icon-${size}.png`, png(size))
