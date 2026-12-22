// Only use the document API. The streaming reader imports unzipper.
import Workbook from 'exceljs/lib/doc/workbook.js';
import yauzl from 'yauzl';
import { calculate, plain } from '../public/estimate.mjs';

const MAX_INPUT=1_500_000;
const MAX_UNPACKED=12_000_000;

function validateArchive(buffer) {
  return new Promise((resolve,reject)=>{
    yauzl.fromBuffer(buffer,{lazyEntries:true,validateEntrySizes:true},(error,zip)=>{
      if (error) { reject(error); return; }
      let total=0;
      zip.on('error',reject);
      zip.on('end',resolve);
      zip.on('entry',entry=>{
        total+=entry.uncompressedSize;
        if (total>MAX_UNPACKED || zip.entryCount>100 || /(?:vbaProject|activeX|embeddings|externalLinks)/i.test(entry.fileName) || entry.isEncrypted()) {
          zip.close(); reject(new Error('Workbook is too large or contains unsupported active content.')); return;
        }
        zip.openReadStream(entry,(error,stream)=>{
          if (error) { zip.close(); reject(error); return; }
          stream.on('error',error=>{zip.close(); reject(error);});
          stream.on('end',()=>zip.readEntry());
          stream.resume();
        });
      });
      zip.readEntry();
    });
  });
}
export async function previewWorkbook(encoded) {
  if (typeof encoded!=='string'||encoded.length>MAX_INPUT*4/3+4||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Choose an XLSX workbook under 1.5 MB.');
  const input=Buffer.from(encoded,'base64');
  if (input.length>MAX_INPUT) throw new Error('Choose an XLSX workbook under 1.5 MB.');
  await validateArchive(input);
  const book=new Workbook();
  await book.xlsx.load(input,{ignoreNodes:['mergeCells','hyperlinks','dataValidations','conditionalFormatting','drawing']});
  const sheet=book.worksheets[0];
  if (!sheet||!sheet.rowCount) throw new Error('The first sheet is empty.');
  if (sheet.rowCount>1001||sheet.columnCount>50) throw new Error('Use a workbook with up to 1,001 rows and 50 columns on the first sheet.');
  const rows=[];
  let ignored=0;
  for (let i=1;i<=sheet.rowCount;i++) {
    const values=[];
    for (let j=1;j<=sheet.columnCount;j++) {
      const cell=sheet.getCell(i,j);
      const value=cell.value;
      if (cell.isMerged&&cell.master.address!==cell.address) values.push('');
      else if (value&&typeof value==='object'&&('formula' in value||'sharedFormula' in value)) { ignored++; values.push(''); }
      else if (value instanceof Date) values.push(value.toISOString().slice(0,10));
      else values.push(cell.text.slice(0,1500));
    }
    rows.push(values);
  }
  return {rows,ignored};
}
export async function exportWorkbook(doc) {
  const book=new Workbook();
  const sheet=book.addWorksheet('Estimate',{views:[{state:'frozen',ySplit:1}]});
  const result=calculate(doc);
  sheet.addRow(doc.columns.map(c=>c.label)).font={bold:true};
  for (const row of result.rows) sheet.addRow(doc.columns.map(c=>row.display[c.id]??''));
  sheet.addRow([]);
  sheet.addRow(['Customer',doc.customer]);
  sheet.addRow(['Grand total (INR)',plain(result.grand,2)]).font={bold:true};
  doc.columns.forEach((c,i)=>{sheet.getColumn(i+1).width=Math.max(12,Math.min(45,c.label.length+5));});
  return Buffer.from(await book.xlsx.writeBuffer());
}
