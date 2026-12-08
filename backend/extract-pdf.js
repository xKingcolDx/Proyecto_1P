const pdfParse = require('pdf-parse');
const fs = require('fs');

const filePath = 'I:\\UserFolders\\Downloads\\Proyecto_Integrador_DAWA_P1_2026_C2.pdf';

try {
  const dataBuffer = fs.readFileSync(filePath);
  pdfParse(dataBuffer).then(data => {
    console.log(data.text);
  }).catch(err => {
    console.error('Error parsing PDF:', err);
  });
} catch (err) {
  console.error('Error reading file:', err);
}