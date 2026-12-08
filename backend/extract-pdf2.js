const PDFParser = require('pdf2json');
const fs = require('fs');

const filePath = 'I:\\UserFolders\\Downloads\\Proyecto_Integrador_DAWA_P1_2026_C2.pdf';

const pdfParser = new PDFParser();

pdfParser.on('pdfParser_dataError', err => {
  console.error('Error parsing PDF:', err);
});

pdfParser.on('pdfParser_dataReady', pdfData => {
  const text = pdfData.Pages.map(page => 
    page.Texts.map(t => {
      try {
        return decodeURIComponent(t.R[0].T);
      } catch {
        return t.R[0].T;
      }
    }).join(' ')
  ).join('\n');
  console.log(text);
});

pdfParser.loadPDF(filePath);