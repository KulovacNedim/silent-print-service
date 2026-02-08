// Converts the existing PNG to ICO format for NSIS
// ICO format: header + directory entry + PNG data (PNG-in-ICO)
// Run: node scripts/create-ico.js

const fs = require('fs');
const path = require('path');

const pngPath = path.join(__dirname, '..', 'assets', 'icon.png');
const icoPath = path.join(__dirname, '..', 'assets', 'icon.ico');
const pngData = fs.readFileSync(pngPath);

// ICO header: 6 bytes
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);     // reserved
header.writeUInt16LE(1, 2);     // type: 1 = ICO
header.writeUInt16LE(1, 4);     // number of images

// Directory entry: 16 bytes
const entry = Buffer.alloc(16);
entry[0] = 0;                   // width (0 = 256)
entry[1] = 0;                   // height (0 = 256)
entry[2] = 0;                   // color palette
entry[3] = 0;                   // reserved
entry.writeUInt16LE(1, 4);      // color planes
entry.writeUInt16LE(32, 6);     // bits per pixel
entry.writeUInt32LE(pngData.length, 8);  // image size
entry.writeUInt32LE(22, 12);    // offset to image data (6 + 16 = 22)

const ico = Buffer.concat([header, entry, pngData]);
fs.writeFileSync(icoPath, ico);
console.log(`Created ${icoPath} (${ico.length} bytes)`);
