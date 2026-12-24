// Export the inline vector that ships with the desktop. No screenshot or bitmap input.
const fs = require('node:fs')
const path = require('node:path')
const [driver, output, scratch] = process.argv.slice(2)
const {chromium} = require(driver)
const ui = path.resolve(__dirname, '../../engine/studio')
const read = name => fs.readFileSync(path.join(ui, name), 'utf8')
const write = (name, data) => fs.writeFileSync(path.join(output, name), data)

// Windows accepts one PNG stream per icon size.
function windowsIcon(images) {
  const table = Buffer.alloc(6 + 16 * images.length)
  table.writeUInt16LE(1, 2)
  table.writeUInt16LE(images.length, 4)
  let offset = table.length
  images.forEach((png, i) => {
    const pos = 6 + 16 * i
    const size = png.readUInt32BE(16)
    table[pos] = table[pos + 1] = size === 256 ? 0 : size
    table.writeUInt16LE(1, pos + 4)
    table.writeUInt16LE(32, pos + 6)
    table.writeUInt32LE(png.length, pos + 8)
    table.writeUInt32LE(offset, pos + 12)
    offset += png.length
  })
  return Buffer.concat([table, ...images])
}

async function exportLogo() {
  const browser = await chromium.launch({channel:'msedge', headless:true})
  try {
    const page = await browser.newPage()
    await page.addStyleTag({content:read('cast.css')})
    const {svg, background} = await page.evaluate(html => {
      const doc = new DOMParser().parseFromString(html,'text/html')
      const mark = doc.querySelector('.brand svg')
      mark.removeAttribute('aria-hidden')
      mark.setAttribute('width','4096')
      mark.setAttribute('height','4096')
      const header = document.createElement('header')
      header.className = 'top'
      document.body.appendChild(header)
      const svg = new XMLSerializer().serializeToString(mark)
      return {svg, background:getComputedStyle(header).backgroundColor}
    }, read('cast.html'))
    fs.mkdirSync(output, {recursive:true})
    write('星茫.svg', svg.replaceAll('><path','>\n  <path').replace('></svg>', '>\n</svg>') + '\n')
    async function render(size, dark=false) {
      const data = await page.evaluate(async ({svg, size, bg}) => {
        const image = new Image()
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.height = canvas.width = size
        const g = canvas.getContext('2d')
        if(bg) {
          g.fillStyle = bg
          g.fillRect(0,0,size,size)
        }
        g.drawImage(image,0,0,size,size)
        return canvas.toDataURL('image/png').split(',')[1]
      }, {svg, size, bg:dark && background})
      return Buffer.from(data, 'base64')
    }
    write('星茫-透明底-4096.png', await render(4096))
    write('星茫-深色底-4096.png', await render(4096,true))
    const icons = []
    for(const px of [16,20,24,32,40,48,64,96,128,256]) icons.push(await render(px))
    write('星茫.ico', windowsIcon(icons))
    fs.writeFileSync(path.join(scratch,'logo-preview.png'), await render(256,true))
    console.log('Exported Xingmang SVG, 4096px PNGs, and Windows icons.', background)
  } finally {
    await browser.close()
  }
}
exportLogo().catch(e => { console.error(e); process.exitCode = 1 })
