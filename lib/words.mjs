const small=['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
function underHundred(n) {
  return n<20?small[n]:tens[Math.floor(n/10)]+(n%10?'-'+small[n%10]:'');
}
function words(amount) {
  if (amount===0n) return small[0];
  const parts=[];
  const groups=[[1000000000000000n,'Padma'],[10000000000000n,'Neel'],[100000000000n,'Kharab'],[1000000000n,'Arab'],[10000000n,'Crore'],[100000n,'Lakh'],[1000n,'Thousand'],[100n,'Hundred']];
  for (const [value,label] of groups) {
    const count=amount/value;
    if (count) parts.push((count<100n?underHundred(Number(count)):words(count))+' '+label);
    amount%=value;
  }
  if (amount) parts.push(underHundred(Number(amount)));
  return parts.join(' ');
}
export function amountWords(value) {
  const [whole,paise]=value.split('.');
  return 'Rupees '+words(BigInt(whole))+(Number(paise)?' and '+underHundred(Number(paise))+' Paise':'')+' Only';
}
